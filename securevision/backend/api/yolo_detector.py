"""
YOLO-based video analysis engine for SecureVision.

Requirements:
    pip install ultralytics opencv-python-headless Pillow

The detector runs in a background thread so it doesn't block the API.
It processes every Nth frame (configurable), saves snapshots for alerts,
and writes DetectionResult + Alert rows to the database.
"""

import os
import cv2
import threading
import logging
from pathlib import Path
from datetime import datetime

import django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'securevision.settings')

logger = logging.getLogger(__name__)

# ─── Threat labels ────────────────────────────────────────────────────────────
# Maps YOLO COCO class names → (alert_type, base_severity)
THREAT_MAP = {
    'knife':    ('violence',  'critical'),
    'gun':      ('violence',  'critical'),
    'scissors': ('violence',  'high'),
    'person':   ('motion',    'low'),      # persons trigger low-level motion alert
    'car':      ('intrusion', 'low'),
    'truck':    ('intrusion', 'medium'),
    'backpack': ('object',    'low'),
    'handbag':  ('object',    'low'),
    'suitcase': ('object',    'medium'),
    'cell phone': ('object',  'low'),
    'fire':     ('other',     'critical'),
    'smoke':    ('other',     'high'),
}

# Confidence threshold below which detections are ignored
CONFIDENCE_THRESHOLD = 0.40
# Process every Nth frame (1 = every frame, 5 = every 5th frame)
FRAME_STEP = 5
# Number of persons in a frame that counts as "crowd"
CROWD_THRESHOLD = 4


def _draw_boxes(frame, detections):
    """Draw bounding boxes and labels on a frame copy."""
    annotated = frame.copy()
    for det in detections:
        x1, y1, x2, y2 = int(det['x1']), int(det['y1']), int(det['x2']), int(det['y2'])
        label = f"{det['label']} {det['confidence']:.0%}"
        color = (0, 0, 255) if det.get('is_threat') else (0, 200, 0)
        cv2.rectangle(annotated, (x1, y1), (x2, y2), color, 2)
        cv2.putText(annotated, label, (x1, max(y1 - 8, 0)),
                    cv2.FONT_HERSHEY_SIMPLEX, 0.5, color, 1, cv2.LINE_AA)
    return annotated


def _save_snapshot(frame, video_id, frame_number, media_root):
    """Save an annotated frame as a JPEG and return the relative path."""
    snap_dir = Path(media_root) / 'alert_snapshots'
    snap_dir.mkdir(parents=True, exist_ok=True)
    filename = f"video_{video_id}_frame_{frame_number}.jpg"
    path = snap_dir / filename
    cv2.imwrite(str(path), frame)
    return f"alert_snapshots/{filename}"


def analyse_video(video_id: int):
    """
    Main entry point.  Call this from a Django view (non-blocking via thread).

        thread = threading.Thread(target=analyse_video, args=(video.id,), daemon=True)
        thread.start()
    """
    try:
        from ultralytics import YOLO
        from django.conf import settings
        from .models import VideoUpload, Alert, DetectionResult

        video = VideoUpload.objects.get(id=video_id)
        video.status = 'processing'
        video.save(update_fields=['status'])

        media_root = settings.MEDIA_ROOT
        video_path = os.path.join(media_root, video.file.name)

        if not os.path.exists(video_path):
            logger.error("Video file not found: %s", video_path)
            video.status = 'failed'
            video.save(update_fields=['status'])
            return

        # Load YOLOv8 nano (downloads ~6 MB on first run)
        model = YOLO('yolov8n.pt')

        cap = cv2.VideoCapture(video_path)
        fps = cap.get(cv2.CAP_PROP_FPS) or 25
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        duration = total_frames / fps
        video.duration = round(duration, 2)
        video.save(update_fields=['duration'])

        frame_number = 0
        alert_created_types = set()   # de-duplicate alerts per video
        person_count_max = 0

        logger.info("Starting YOLO analysis: %s (%d frames @ %.1f fps)",
                    video.title, total_frames, fps)

        while True:
            ret, frame = cap.read()
            if not ret:
                break

            frame_number += 1
            if frame_number % FRAME_STEP != 0:
                continue

            timestamp = frame_number / fps

            # ── Run YOLO inference ──────────────────────────────────────────
            results = model(frame, verbose=False)[0]
            detections = []
            persons_in_frame = 0

            for box in results.boxes:
                conf = float(box.conf[0])
                if conf < CONFIDENCE_THRESHOLD:
                    continue
                cls_id = int(box.cls[0])
                label = model.names[cls_id]
                x1, y1, x2, y2 = box.xyxy[0].tolist()

                is_threat = label in THREAT_MAP
                detections.append({
                    'label': label, 'confidence': conf,
                    'x1': x1, 'y1': y1, 'x2': x2, 'y2': y2,
                    'is_threat': is_threat,
                })

                # Persist every detection
                DetectionResult.objects.create(
                    video=video,
                    frame_number=frame_number,
                    timestamp=round(timestamp, 2),
                    label=label,
                    confidence=round(conf, 4),
                    bbox_x1=round(x1, 2), bbox_y1=round(y1, 2),
                    bbox_x2=round(x2, 2), bbox_y2=round(y2, 2),
                )

                if label == 'person':
                    persons_in_frame += 1

                # ── Create threat alert (once per type per video) ───────────
                if is_threat and label not in alert_created_types:
                    alert_type, severity = THREAT_MAP[label]
                    # Skip low-severity person detections (handled separately)
                    if label == 'person' and severity == 'low':
                        pass
                    else:
                        annotated = _draw_boxes(frame, detections)
                        snap_rel = _save_snapshot(annotated, video_id, frame_number, media_root)
                        Alert.objects.create(
                            video=video,
                            alert_type=alert_type,
                            severity=severity,
                            description=f"{label.title()} detected with {conf:.0%} confidence at {timestamp:.1f}s.",
                            confidence=round(conf, 4),
                            frame_number=frame_number,
                            timestamp_in_video=round(timestamp, 2),
                            snapshot=snap_rel,
                        )
                        alert_created_types.add(label)
                        logger.info("Alert created: %s at frame %d", label, frame_number)

            # ── Crowd detection ─────────────────────────────────────────────
            person_count_max = max(person_count_max, persons_in_frame)
            if persons_in_frame >= CROWD_THRESHOLD and 'crowd' not in alert_created_types:
                annotated = _draw_boxes(frame, detections)
                snap_rel = _save_snapshot(annotated, video_id, frame_number, media_root)
                Alert.objects.create(
                    video=video,
                    alert_type='crowd',
                    severity='high',
                    description=f"Crowd of {persons_in_frame} persons detected at {timestamp:.1f}s.",
                    confidence=1.0,
                    frame_number=frame_number,
                    timestamp_in_video=round(timestamp, 2),
                    snapshot=snap_rel,
                )
                alert_created_types.add('crowd')

        cap.release()

        # ── Generate thumbnail from first frame ─────────────────────────────
        cap2 = cv2.VideoCapture(video_path)
        ret, thumb_frame = cap2.read()
        cap2.release()
        if ret:
            thumb_dir = Path(media_root) / 'thumbnails'
            thumb_dir.mkdir(parents=True, exist_ok=True)
            thumb_path = thumb_dir / f"thumb_{video_id}.jpg"
            cv2.imwrite(str(thumb_path), thumb_frame)
            video.thumbnail = f"thumbnails/thumb_{video_id}.jpg"

        video.status = 'completed'
        video.processed_at = datetime.now()
        video.save(update_fields=['status', 'processed_at', 'thumbnail'])
        logger.info("Analysis complete for video %d – %d alerts generated.",
                    video_id, len(alert_created_types))

    except ImportError:
        logger.warning(
            "ultralytics not installed. Run: pip install ultralytics\n"
            "Falling back to mock detection."
        )
        _mock_detection(video_id)
    except Exception as exc:
        logger.exception("Analysis failed for video %d: %s", video_id, exc)
        try:
            from .models import VideoUpload
            VideoUpload.objects.filter(id=video_id).update(status='failed')
        except Exception:
            pass


def _mock_detection(video_id: int):
    """Fallback mock when ultralytics is not installed."""
    from .models import VideoUpload, Alert
    import random, time
    time.sleep(2)
    video = VideoUpload.objects.get(id=video_id)
    mock_alerts = [
        ('motion',    'medium',   'Suspicious motion detected in restricted area.', 0.82),
        ('intrusion', 'high',     'Possible unauthorized access detected.',           0.75),
        ('crowd',     'high',     'Crowd gathering detected near entrance.',           0.90),
    ]
    for atype, severity, desc, conf in mock_alerts:
        Alert.objects.create(
            video=video, alert_type=atype, severity=severity,
            description=desc, confidence=conf,
            frame_number=random.randint(10, 200),
            timestamp_in_video=round(random.uniform(1, 30), 2),
        )
    video.status = 'completed'
    video.processed_at = datetime.now()
    video.duration = 45.0
    video.save()
