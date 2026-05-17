import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck, Eye } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import api from '../utils/api';

const mediaBase = process.env.REACT_APP_MEDIA_URL || 'http://localhost:8000';

const SEVERITY_MAP = {
  critical: 'badge-critical', high: 'badge-high', medium: 'badge-medium', low: 'badge-low'
};
const TYPE_ICONS = {
  violence: '🔴', intrusion: '🟠', crowd: '🟡', motion: '🔵', object: '🟣', other: '⚪'
};

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ severity: '', type: '', is_read: '' });
  const [total, setTotal] = useState(0);

  const fetchAlerts = async () => {
    const params = new URLSearchParams();
    if (filters.severity) params.set('severity', filters.severity);
    if (filters.type) params.set('type', filters.type);
    if (filters.is_read !== '') params.set('is_read', filters.is_read);
    try {
      const { data } = await api.get(`/alerts/?${params}`);
      setAlerts(data.results || data);
      setTotal(data.count || (data.results || data).length);
    } catch { toast.error('Failed to load alerts'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchAlerts(); }, [filters]);

  const markRead = async (id) => {
    await api.post(`/alerts/${id}/read/`);
    setAlerts(a => a.map(x => x.id === id ? { ...x, is_read: true } : x));
  };

  const markAllRead = async () => {
    await api.post('/alerts/read-all/');
    setAlerts(a => a.map(x => ({ ...x, is_read: true })));
    toast.success('All alerts marked as read');
  };

  const unread = alerts.filter(a => !a.is_read).length;

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Alerts</div>
          <div className="page-subtitle">{unread} unread of {total} total</div>
        </div>
        {unread > 0 && (
          <button className="btn btn-secondary" onClick={markAllRead}>
            <CheckCheck size={15} /> Mark All Read
          </button>
        )}
      </div>

      <div className="filter-bar">
        <select className="form-input" value={filters.severity} onChange={e => setFilters(f => ({ ...f, severity: e.target.value }))}>
          <option value="">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
        <select className="form-input" value={filters.type} onChange={e => setFilters(f => ({ ...f, type: e.target.value }))}>
          <option value="">All Types</option>
          <option value="violence">Violence</option>
          <option value="intrusion">Intrusion</option>
          <option value="crowd">Crowd</option>
          <option value="motion">Motion</option>
          <option value="object">Object</option>
          <option value="other">Other</option>
        </select>
        <select className="form-input" value={filters.is_read} onChange={e => setFilters(f => ({ ...f, is_read: e.target.value }))}>
          <option value="">All</option>
          <option value="false">Unread</option>
          <option value="true">Read</option>
        </select>
      </div>

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div className="loading-screen" style={{ height: 300 }}><div className="spinner" /></div>
        ) : alerts.length === 0 ? (
          <div className="empty-state">
            <Bell size={48} />
            <p>No alerts found</p>
          </div>
        ) : (
          alerts.map(alert => (
            <div key={alert.id} className={`alert-item ${!alert.is_read ? 'unread' : ''}`}>
              <div style={{ fontSize: 24, lineHeight: 1 }}>{TYPE_ICONS[alert.alert_type] || '⚪'}</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span className={`badge ${SEVERITY_MAP[alert.severity] || 'badge-info'}`}>{alert.severity}</span>
                  <span style={{ fontSize: 14, fontWeight: 600, textTransform: 'capitalize' }}>
                    {alert.alert_type.replace('_', ' ')}
                  </span>
                  {!alert.is_read && (
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: 'var(--accent)', display: 'inline-block' }} />
                  )}
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 6 }}>{alert.description}</p>
                <div style={{ display: 'flex', gap: 12, fontSize: 12, color: 'var(--text-muted)' }}>
                  <span>📹 {alert.video_title}</span>
                  {alert.timestamp_in_video != null && <span>⏱ {alert.timestamp_in_video.toFixed(1)}s</span>}
                  <span>Confidence: {(alert.confidence * 100).toFixed(0)}%</span>
                  <span>{formatDistanceToNow(new Date(alert.created_at), { addSuffix: true })}</span>
                </div>

                {/* Snapshot thumbnail */}
                {alert.snapshot && (
                  <img src={`${mediaBase}/${alert.snapshot}`} alt="snapshot"
                    style={{ marginTop: 10, height: 80, borderRadius: 6, border: '1px solid var(--border)' }} />
                )}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <Link to={`/videos/${alert.video}`} className="btn btn-secondary btn-sm">
                  <Eye size={12} /> View
                </Link>
                {!alert.is_read && (
                  <button className="btn btn-secondary btn-sm" onClick={() => markRead(alert.id)}>
                    <CheckCheck size={12} />
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
