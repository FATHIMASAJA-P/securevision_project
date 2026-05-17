from django.db import models
from django.contrib.auth.models import AbstractUser
from django.utils import timezone


# ─── Custom User with Roles ───────────────────────────────────────────────────
class User(AbstractUser):
    ROLE_CHOICES = [
        ('admin', 'Admin'),
        ('security_officer', 'Security Officer'),
        ('viewer', 'Viewer'),
    ]
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='viewer')
    phone = models.CharField(max_length=15, blank=True)
    otp = models.CharField(max_length=6, blank=True, null=True)
    otp_created_at = models.DateTimeField(null=True, blank=True)
    is_verified = models.BooleanField(default=False)
    avatar = models.ImageField(upload_to='avatars/', blank=True, null=True)

    def __str__(self):
        return f"{self.username} ({self.role})"

    def is_otp_valid(self):
        if not self.otp or not self.otp_created_at:
            return False
        return (timezone.now() - self.otp_created_at).seconds < 600  # 10 min


# ─── Camera ───────────────────────────────────────────────────────────────────
class Camera(models.Model):
    STATUS_CHOICES = [('active', 'Active'), ('inactive', 'Inactive'), ('error', 'Error')]
    name = models.CharField(max_length=100)
    location = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=STATUS_CHOICES, default='active')
    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='cameras')
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.name} – {self.location}"


# ─── Video Upload ─────────────────────────────────────────────────────────────
class VideoUpload(models.Model):
    STATUS_CHOICES = [
        ('uploaded', 'Uploaded'),
        ('processing', 'Processing'),
        ('completed', 'Completed'),
        ('failed', 'Failed'),
    ]
    title = models.CharField(max_length=200)
    file = models.FileField(upload_to='videos/')
    thumbnail = models.ImageField(upload_to='thumbnails/', blank=True, null=True)
    camera = models.ForeignKey(Camera, on_delete=models.SET_NULL, null=True, blank=True, related_name='videos')
    uploaded_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='videos')
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default='uploaded')
    duration = models.FloatField(null=True, blank=True, help_text='Duration in seconds')
    file_size = models.BigIntegerField(null=True, blank=True, help_text='Size in bytes')
    uploaded_at = models.DateTimeField(auto_now_add=True)
    processed_at = models.DateTimeField(null=True, blank=True)

    def __str__(self):
        return self.title

    class Meta:
        ordering = ['-uploaded_at']


# ─── Detection Alert ──────────────────────────────────────────────────────────
class Alert(models.Model):
    SEVERITY_CHOICES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('critical', 'Critical'),
    ]
    TYPE_CHOICES = [
        ('violence', 'Violence Detected'),
        ('intrusion', 'Unauthorized Intrusion'),
        ('crowd', 'Crowd Gathering'),
        ('motion', 'Suspicious Motion'),
        ('object', 'Suspicious Object'),
        ('other', 'Other'),
    ]
    video = models.ForeignKey(VideoUpload, on_delete=models.CASCADE, related_name='alerts')
    alert_type = models.CharField(max_length=20, choices=TYPE_CHOICES)
    severity = models.CharField(max_length=10, choices=SEVERITY_CHOICES, default='medium')
    description = models.TextField()
    confidence = models.FloatField(default=0.0, help_text='Detection confidence 0-1')
    frame_number = models.IntegerField(null=True, blank=True)
    timestamp_in_video = models.FloatField(null=True, blank=True, help_text='Seconds into video')
    snapshot = models.ImageField(upload_to='alert_snapshots/', blank=True, null=True)
    is_read = models.BooleanField(default=False)
    is_false_positive = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"[{self.severity.upper()}] {self.alert_type} – {self.video.title}"

    class Meta:
        ordering = ['-created_at']


# ─── Detection Result (per-frame YOLO output) ─────────────────────────────────
class DetectionResult(models.Model):
    video = models.ForeignKey(VideoUpload, on_delete=models.CASCADE, related_name='detections')
    frame_number = models.IntegerField()
    timestamp = models.FloatField()
    label = models.CharField(max_length=100)
    confidence = models.FloatField()
    bbox_x1 = models.FloatField()
    bbox_y1 = models.FloatField()
    bbox_x2 = models.FloatField()
    bbox_y2 = models.FloatField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.label} @ frame {self.frame_number} ({self.confidence:.2f})"

    class Meta:
        ordering = ['frame_number']


# ─── Audit Log ────────────────────────────────────────────────────────────────
class AuditLog(models.Model):
    user = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True)
    action = models.CharField(max_length=200)
    details = models.TextField(blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    timestamp = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.user} – {self.action} at {self.timestamp}"

    class Meta:
        ordering = ['-timestamp']
