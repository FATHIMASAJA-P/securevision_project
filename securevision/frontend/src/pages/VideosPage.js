import React, { useEffect, useState, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Video, Trash2, RefreshCw, AlertCircle, CheckCircle, Clock, Loader } from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import api from '../utils/api';

const STATUS_CONFIG = {
  uploaded:   { label: 'Uploaded',   color: 'var(--accent)',   icon: Clock },
  processing: { label: 'Processing', color: 'var(--warning)',  icon: Loader },
  completed:  { label: 'Completed',  color: 'var(--success)',  icon: CheckCircle },
  failed:     { label: 'Failed',     color: 'var(--danger)',   icon: AlertCircle },
};

function VideoCard({ video, onDelete, onReanalyse }) {
  const cfg = STATUS_CONFIG[video.status] || STATUS_CONFIG.uploaded;
  const Icon = cfg.icon;
  const mediaBase = process.env.REACT_APP_MEDIA_URL || 'http://localhost:8000';

  return (
    <div className="video-card">
      <div className="video-thumb">
        {video.thumbnail ? (
          <img src={`${mediaBase}/${video.thumbnail}`} alt={video.title} />
        ) : (
          <div className="no-thumb"><Video size={36} /></div>
        )}
        <div className="status-pill" style={{ background: `${cfg.color}20`, color: cfg.color }}>
          <Icon size={10} style={{ display: 'inline', marginRight: 4 }} />
          {cfg.label}
        </div>
        {video.alerts_count > 0 && (
          <div style={{
            position: 'absolute', top: 10, left: 10,
            background: 'rgba(239,68,68,0.9)', color: '#fff', padding: '3px 8px',
            borderRadius: 12, fontSize: 11, fontWeight: 700
          }}>
            {video.alerts_count} alert{video.alerts_count > 1 ? 's' : ''}
          </div>
        )}
      </div>
      <div className="video-info">
        <div className="video-title">{video.title}</div>
        <div className="video-meta">
          <span>{video.uploaded_by_name}</span>
          {video.duration && <span>{Math.round(video.duration)}s</span>}
          {video.file_size && <span>{(video.file_size / 1024 / 1024).toFixed(1)} MB</span>}
          <span>{formatDistanceToNow(new Date(video.uploaded_at), { addSuffix: true })}</span>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <Link to={`/videos/${video.id}`} className="btn btn-secondary btn-sm" style={{ flex: 1, justifyContent: 'center' }}>
            View Details
          </Link>
          {video.status === 'completed' && (
            <button className="btn btn-secondary btn-sm" onClick={() => onReanalyse(video.id)} title="Re-analyse">
              <RefreshCw size={13} />
            </button>
          )}
          <button className="btn btn-danger btn-sm" onClick={() => onDelete(video.id)} title="Delete">
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function VideosPage() {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [cameras, setCameras] = useState([]);
  const [form, setForm] = useState({ title: '', camera: '', file: null });
  const [statusFilter, setStatusFilter] = useState('');
  const fileRef = useRef();

  const fetchVideos = async () => {
    try {
      const params = statusFilter ? `?status=${statusFilter}` : '';
      const { data } = await api.get(`/videos/${params}`);
      setVideos(data.results || data);
    } catch { toast.error('Failed to load videos'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchVideos(); }, [statusFilter]);

  useEffect(() => {
    api.get('/cameras/').then(r => setCameras(r.data.results || r.data)).catch(() => {});
  }, []);

  // Auto-refresh for processing videos
  useEffect(() => {
    const hasProcessing = videos.some(v => v.status === 'processing');
    if (!hasProcessing) return;
    const timer = setInterval(fetchVideos, 5000);
    return () => clearInterval(timer);
  }, [videos]);

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!form.file) { toast.error('Please select a video file'); return; }
    setUploading(true);
    const fd = new FormData();
    fd.append('title', form.title || form.file.name);
    fd.append('file', form.file);
    if (form.camera) fd.append('camera', form.camera);
    try {
      await api.post('/videos/', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Video uploaded! YOLO analysis started.');
      setShowModal(false);
      setForm({ title: '', camera: '', file: null });
      fetchVideos();
    } catch (err) {
      toast.error('Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this video and all its alerts?')) return;
    try {
      await api.delete(`/videos/${id}/`);
      toast.success('Video deleted');
      setVideos(v => v.filter(x => x.id !== id));
    } catch { toast.error('Delete failed'); }
  };

  const handleReanalyse = async (id) => {
    try {
      await api.post(`/videos/${id}/reanalyse/`);
      toast.success('Re-analysis started!');
      fetchVideos();
    } catch { toast.error('Failed to start re-analysis'); }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('video/')) {
      setForm(f => ({ ...f, file, title: file.name.replace(/\.[^.]+$/, '') }));
      setShowModal(true);
    } else {
      toast.error('Please drop a video file');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Videos</div>
          <div className="page-subtitle">Upload and monitor CCTV footage</div>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Upload size={15} /> Upload Video
        </button>
      </div>

      {/* Drop zone */}
      <div
        className={`upload-zone ${dragOver ? 'drag-over' : ''}`}
        style={{ marginBottom: 24 }}
        onDragOver={e => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => setShowModal(true)}
      >
        <Upload size={32} color="var(--text-muted)" style={{ marginBottom: 12 }} />
        <p style={{ fontWeight: 500, marginBottom: 4 }}>Drop a video here or click to upload</p>
        <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>MP4, AVI, MOV, MKV supported</p>
      </div>

      {/* Filters */}
      <div className="filter-bar">
        <select className="form-input" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          <option value="uploaded">Uploaded</option>
          <option value="processing">Processing</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
      </div>

      {/* Video grid */}
      {loading ? (
        <div className="loading-screen" style={{ height: 300 }}><div className="spinner" /></div>
      ) : videos.length === 0 ? (
        <div className="empty-state">
          <Video size={48} />
          <p>No videos yet. Upload your first CCTV footage.</p>
        </div>
      ) : (
        <div className="grid-3">
          {videos.map(v => (
            <VideoCard key={v.id} video={v} onDelete={handleDelete} onReanalyse={handleReanalyse} />
          ))}
        </div>
      )}

      {/* Upload modal */}
      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">Upload Video</span>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>✕</button>
            </div>
            <form onSubmit={handleUpload}>
              <div className="form-group">
                <label className="form-label">Video File *</label>
                <input type="file" ref={fileRef} accept="video/*" onChange={e => {
                  const f = e.target.files[0];
                  setForm(x => ({ ...x, file: f, title: x.title || f?.name.replace(/\.[^.]+$/, '') }));
                }} style={{ display: 'none' }} />
                <button type="button" className="btn btn-secondary" style={{ width: '100%', justifyContent: 'center' }}
                  onClick={() => fileRef.current.click()}>
                  {form.file ? form.file.name : 'Choose file…'}
                </button>
              </div>
              <div className="form-group">
                <label className="form-label">Title</label>
                <input className="form-input" placeholder="Video title" value={form.title}
                  onChange={e => setForm(f => ({ ...f, title: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Camera (optional)</label>
                <select className="form-input" value={form.camera} onChange={e => setForm(f => ({ ...f, camera: e.target.value }))}>
                  <option value="">-- Select camera --</option>
                  {cameras.map(c => <option key={c.id} value={c.id}>{c.name} ({c.location})</option>)}
                </select>
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 4 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={uploading}>
                  {uploading ? <><Loader size={14} /> Uploading…</> : <><Upload size={14} /> Upload & Analyse</>}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
