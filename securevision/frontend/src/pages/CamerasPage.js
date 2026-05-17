import React, { useEffect, useState } from 'react';
import { Camera, Plus, Trash2, Edit2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';

export default function CamerasPage() {
  const [cameras, setCameras] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: '', location: '', description: '', status: 'active' });

  const fetchCameras = async () => {
    try {
      const { data } = await api.get('/cameras/');
      setCameras(data.results || data);
    } catch { toast.error('Failed to load cameras'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchCameras(); }, []);

  const openAdd = () => { setEditing(null); setForm({ name: '', location: '', description: '', status: 'active' }); setShowModal(true); };
  const openEdit = (cam) => { setEditing(cam); setForm({ name: cam.name, location: cam.location, description: cam.description, status: cam.status }); setShowModal(true); };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      if (editing) {
        await api.patch(`/cameras/${editing.id}/`, form);
        toast.success('Camera updated');
      } else {
        await api.post('/cameras/', form);
        toast.success('Camera added');
      }
      setShowModal(false);
      fetchCameras();
    } catch { toast.error('Save failed'); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this camera?')) return;
    try { await api.delete(`/cameras/${id}/`); toast.success('Camera deleted'); fetchCameras(); }
    catch { toast.error('Delete failed'); }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Cameras</div>
          <div className="page-subtitle">Manage your CCTV camera network</div>
        </div>
        <button className="btn btn-primary" onClick={openAdd}><Plus size={15} /> Add Camera</button>
      </div>

      {loading ? (
        <div className="loading-screen" style={{ height: 300 }}><div className="spinner" /></div>
      ) : cameras.length === 0 ? (
        <div className="empty-state"><Camera size={48} /><p>No cameras added yet</p></div>
      ) : (
        <div className="grid-3">
          {cameras.map(cam => (
            <div key={cam.id} className="card" style={{ position: 'relative' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--accent-glow)', display: 'grid', placeItems: 'center' }}>
                  <Camera size={20} color="var(--accent)" />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 15 }}>{cam.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    <span className={`status-dot ${cam.status}`} />
                    {cam.status}
                  </div>
                </div>
              </div>
              <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
                📍 {cam.location}
              </div>
              {cam.description && (
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>{cam.description}</div>
              )}
              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 14 }}>
                Added by {cam.created_by_name}
              </div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button className="btn btn-secondary btn-sm" onClick={() => openEdit(cam)}><Edit2 size={12} /> Edit</button>
                <button className="btn btn-danger btn-sm" onClick={() => handleDelete(cam.id)}><Trash2 size={12} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={e => e.target === e.currentTarget && setShowModal(false)}>
          <div className="modal">
            <div className="modal-header">
              <span className="modal-title">{editing ? 'Edit Camera' : 'Add Camera'}</span>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>✕</button>
            </div>
            <form onSubmit={handleSave}>
              <div className="form-group">
                <label className="form-label">Camera Name *</label>
                <input className="form-input" placeholder="e.g. Main Entrance" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Location *</label>
                <input className="form-input" placeholder="e.g. Building A, Floor 2" value={form.location} onChange={e => setForm(f => ({ ...f, location: e.target.value }))} required />
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea className="form-input" rows={3} placeholder="Optional notes…" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Status</label>
                <select className="form-input" value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="error">Error</option>
                </select>
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editing ? 'Save Changes' : 'Add Camera'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
