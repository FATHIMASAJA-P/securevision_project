import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, AlertTriangle, RefreshCw, Clock, Camera, User, HardDrive } from 'lucide-react';
import { formatDistanceToNow, format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../utils/api';

const mediaBase = process.env.REACT_APP_MEDIA_URL || 'http://localhost:8000';

function SeverityBadge({ severity }) {
  const map = { critical: 'badge-critical', high: 'badge-high', medium: 'badge-medium', low: 'badge-low' };
  return <span className={`badge ${map[severity] || 'badge-info'}`}>{severity}</span>;
}

function AlertCard({ alert, onMarkRead }) {
  const snap = alert.snapshot ? `${mediaBase}/${alert.snapshot}` : null;
  return (
    <div style={{
      background: 'var(--bg-secondary)', border: `1px solid var(--border)`,
      borderRadius: 10, overflow: 'hidden',
      borderLeft: `3px solid ${alert.is_read ? 'var(--border)' : 'var(--accent)'}`,
    }}>
      {snap && <img src={snap} alt="snapshot" style={{ width: '100%', height: 160, objectFit: 'cover' }} />}
      <div style={{ padding: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
          <SeverityBadge severity={alert.severity} />
          <span style={{ fontSize: 13, fontWeight: 600, textTransform: 'capitalize' }}>
            {alert.alert_type.replace('_', ' ')}
          </span>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>{alert.description}</p>
        <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'var(--text-muted)', marginBottom: 10 }}>
          {alert.timestamp_in_video != null && <span>⏱ {alert.timestamp_in_video.toFixed(1)}s</span>}
          {alert.frame_number && <span>Frame #{alert.frame_number}</span>}
          <span>Confidence: {(alert.confidence * 100).toFixed(0)}%</span>
        </div>
        {/* Confidence bar */}
        <div className="conf-bar" style={{ marginBottom: 10 }}>
          <div className="conf-fill" style={{
            width: `${alert.confidence * 100}%`,
            background: alert.confidence > 0.8 ? 'var(--danger)' : alert.confidence > 0.6 ? 'var(--warning)' : 'var(--success)'
          }} />
        </div>
        {!alert.is_read && (
          <button className="btn btn-secondary btn-sm" onClick={() => onMarkRead(alert.id)}>Mark as read</button>
        )}
      </div>
    </div>
  );
}

export default function VideoDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [video, setVideo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('alerts');

  const fetchVideo = async () => {
    try {
      const { data } = await api.get(`/videos/${id}/`);
      setVideo(data);
    } catch { toast.error('Video not found'); navigate('/videos'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchVideo(); }, [id]);

  // Auto-refresh while processing
  useEffect(() => {
    if (video?.status === 'processing') {
      const t = setInterval(fetchVideo, 4000);
      return () => clearInterval(t);
    }
  }, [video?.status]);

  const handleMarkRead = async (alertId) => {
    await api.post(`/alerts/${alertId}/read/`);
    setVideo(v => ({
      ...v,
      alerts: v.alerts.map(a => a.id === alertId ? { ...a, is_read: true } : a)
    }));
  };

  const handleReanalyse = async () => {
    await api.post(`/videos/${id}/reanalyse/`);
    toast.success('Re-analysis started!');
    fetchVideo();
  };

  if (loading) return <div className="loading-screen" style={{ height: 400 }}><div className="spinner" /></div>;
  if (!video) return null;

  const statusColors = { uploaded: 'var(--accent)', processing: 'var(--warning)', completed: 'var(--success)', failed: 'var(--danger)' };

  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <button className="btn btn-secondary btn-sm" onClick={() => navigate('/videos')}>
          <ArrowLeft size={14} /> Back to Videos
        </button>
      </div>

      <div className="page-header">
        <div>
          <div className="page-title">{video.title}</div>
          <div style={{ display: 'flex', gap: 10, marginTop: 6, alignItems: 'center' }}>
            <span style={{
              background: `${statusColors[video.status]}20`, color: statusColors[video.status],
              padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600
            }}>{video.status}</span>
            {video.alerts_count > 0 && (
              <span style={{ background: 'var(--danger-glow)', color: 'var(--danger)', padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600 }}>
                <AlertTriangle size={10} style={{ display: 'inline', marginRight: 4 }} />
                {video.alerts_count} Alert{video.alerts_count > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
        <button className="btn btn-secondary" onClick={handleReanalyse}>
          <RefreshCw size={14} /> Re-analyse
        </button>
      </div>

      {/* Meta */}
      <div className="grid-4" style={{ marginBottom: 24 }}>
        {[
          { icon: User, label: 'Uploaded by', value: video.uploaded_by_name },
          { icon: Clock, label: 'Duration', value: video.duration ? `${Math.round(video.duration)}s` : 'N/A' },
          { icon: HardDrive, label: 'File size', value: video.file_size ? `${(video.file_size / 1024 / 1024).toFixed(1)} MB` : 'N/A' },
          { icon: Clock, label: 'Uploaded', value: formatDistanceToNow(new Date(video.uploaded_at), { addSuffix: true }) },
        ].map(({ icon: Icon, label, value }) => (
          <div key={label} className="card card-sm" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: 'var(--accent-glow)', display: 'grid', placeItems: 'center' }}>
              <Icon size={16} color="var(--accent)" />
            </div>
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 2 }}>{label}</div>
              <div style={{ fontSize: 14, fontWeight: 600 }}>{value}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Processing indicator */}
      {video.status === 'processing' && (
        <div style={{
          background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)',
          borderRadius: 10, padding: 16, marginBottom: 20,
          display: 'flex', alignItems: 'center', gap: 12
        }}>
          <div className="spinner" style={{ width: 20, height: 20, borderTopColor: 'var(--warning)' }} />
          <span style={{ color: 'var(--warning)', fontWeight: 500 }}>
            YOLO analysis in progress… page refreshes automatically.
          </span>
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
        {[
          { id: 'alerts', label: `Alerts (${video.alerts?.length || 0})` },
          { id: 'detections', label: 'Raw Detections' },
          { id: 'video', label: 'Video Player' },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
            padding: '10px 18px', border: 'none', background: 'none', cursor: 'pointer',
            color: activeTab === tab.id ? 'var(--accent)' : 'var(--text-secondary)',
            borderBottom: activeTab === tab.id ? '2px solid var(--accent)' : '2px solid transparent',
            fontSize: 14, fontWeight: 500, marginBottom: -1,
          }}>{tab.label}</button>
        ))}
      </div>

      {/* Tab content */}
      {activeTab === 'alerts' && (
        video.alerts?.length === 0 ? (
          <div className="empty-state">
            <AlertTriangle size={40} />
            <p>{video.status === 'completed' ? 'No threats detected – all clear!' : 'Alerts will appear after analysis.'}</p>
          </div>
        ) : (
          <div className="grid-3">
            {video.alerts?.map(a => <AlertCard key={a.id} alert={a} onMarkRead={handleMarkRead} />)}
          </div>
        )
      )}

      {activeTab === 'detections' && <DetectionsTab videoId={id} />}

      {activeTab === 'video' && (
        <div className="card" style={{ textAlign: 'center' }}>
          <video
            controls
            style={{ maxWidth: '100%', borderRadius: 8 }}
            src={`${mediaBase}/${video.file}`}
          >
            Your browser does not support video playback.
          </video>
        </div>
      )}
    </div>
  );
}

function DetectionsTab({ videoId }) {
  const [detections, setDetections] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/videos/${videoId}/detections/`)
      .then(r => setDetections(r.data.results || r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [videoId]);

  if (loading) return <div className="loading-screen" style={{ height: 200 }}><div className="spinner" /></div>;

  return (
    <div className="card" style={{ padding: 0 }}>
      <div className="table-container">
        <table>
          <thead>
            <tr>
              <th>Frame</th>
              <th>Timestamp</th>
              <th>Label</th>
              <th>Confidence</th>
              <th>Bounding Box</th>
            </tr>
          </thead>
          <tbody>
            {detections.length === 0 ? (
              <tr><td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 40 }}>No detections yet</td></tr>
            ) : detections.map(d => (
              <tr key={d.id}>
                <td style={{ fontFamily: 'Space Mono, monospace', fontSize: 13 }}>#{d.frame_number}</td>
                <td>{d.timestamp.toFixed(2)}s</td>
                <td><span className="badge badge-info">{d.label}</span></td>
                <td>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div className="conf-bar" style={{ width: 60 }}>
                      <div className="conf-fill" style={{ width: `${d.confidence * 100}%`, background: 'var(--accent)' }} />
                    </div>
                    <span style={{ fontSize: 12 }}>{(d.confidence * 100).toFixed(0)}%</span>
                  </div>
                </td>
                <td style={{ fontSize: 12, color: 'var(--text-muted)', fontFamily: 'Space Mono, monospace' }}>
                  ({Math.round(d.bbox_x1)},{Math.round(d.bbox_y1)}) → ({Math.round(d.bbox_x2)},{Math.round(d.bbox_y2)})
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
