import React, { useEffect, useState } from 'react';
import { FileText, Search, Shield, LogIn, Upload, Trash2, Key, User } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import api from '../utils/api';
import toast from 'react-hot-toast';

// Map action keywords to icons and colors
const ACTION_META = (action = '') => {
  const a = action.toUpperCase();
  if (a.includes('LOGIN'))           return { icon: LogIn,   color: '#60a5fa', bg: 'rgba(96,165,250,0.12)' };
  if (a.includes('REGISTER'))        return { icon: User,    color: '#34d399', bg: 'rgba(52,211,153,0.12)' };
  if (a.includes('PASSWORD'))        return { icon: Key,     color: '#f59e0b', bg: 'rgba(245,158,11,0.12)' };
  if (a.includes('DELETE'))          return { icon: Trash2,  color: '#f87171', bg: 'rgba(248,113,113,0.12)' };
  if (a.includes('UPLOAD') || a.includes('VIDEO')) return { icon: Upload, color: '#a78bfa', bg: 'rgba(167,139,250,0.12)' };
  if (a.includes('CAMERA'))          return { icon: Shield,  color: '#38bdf8', bg: 'rgba(56,189,248,0.12)' };
  return { icon: FileText, color: 'var(--text-muted)', bg: 'var(--bg-secondary)' };
};

const KNOWN_ACTIONS = [
  'LOGIN', 'REGISTER', 'VERIFY_EMAIL', 'RESET_PASSWORD', 'CHANGE_PASSWORD',
  'UPLOAD_VIDEO', 'DELETE_VIDEO', 'CREATE_CAMERA', 'DELETE_CAMERA',
];

export default function AuditLogPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [actionFilter, setActionFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const PAGE_SIZE = 20;

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/audit-logs/?page=${page}`);
      const results = data.results || data;
      setLogs(results);
      if (data.count) setTotalPages(Math.ceil(data.count / PAGE_SIZE));
    } catch { toast.error('Failed to load audit logs'); }
    finally { setLoading(false); }
  };

  useEffect(() => { fetchLogs(); }, [page]);

  const filtered = logs.filter(log => {
    const matchSearch =
      log.username?.toLowerCase().includes(search.toLowerCase()) ||
      log.action?.toLowerCase().includes(search.toLowerCase()) ||
      log.details?.toLowerCase().includes(search.toLowerCase()) ||
      log.ip_address?.includes(search);
    const matchAction = !actionFilter || log.action?.toUpperCase().includes(actionFilter);
    return matchSearch && matchAction;
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Audit Logs</div>
          <div className="page-subtitle">Full security activity trail</div>
        </div>
      </div>

      {/* Filters */}
      <div className="filter-bar">
        <div style={{ position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
          <input
            className="form-input"
            style={{ paddingLeft: 36, maxWidth: 280 }}
            placeholder="Search user, action, IP…"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>
        <select className="form-input" value={actionFilter} onChange={e => setActionFilter(e.target.value)}>
          <option value="">All Actions</option>
          {KNOWN_ACTIONS.map(a => <option key={a} value={a}>{a.replace('_', ' ')}</option>)}
        </select>
      </div>

      {/* Log list */}
      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div className="loading-screen" style={{ height: 300 }}><div className="spinner" /></div>
        ) : filtered.length === 0 ? (
          <div className="empty-state"><FileText size={48} /><p>No logs found</p></div>
        ) : (
          filtered.map((log, idx) => {
            const { icon: Icon, color, bg } = ACTION_META(log.action);
            return (
              <div key={log.id} style={{
                display: 'flex', gap: 14, alignItems: 'flex-start',
                padding: '14px 20px',
                borderBottom: idx < filtered.length - 1 ? '1px solid var(--border)' : 'none',
                transition: 'background 0.15s',
              }}
                onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-card-hover)'}
                onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
              >
                {/* Icon */}
                <div style={{
                  width: 36, height: 36, borderRadius: 8, background: bg,
                  display: 'grid', placeItems: 'center', flexShrink: 0,
                }}>
                  <Icon size={16} color={color} />
                </div>

                {/* Content */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 3, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, fontSize: 13 }}>
                      {log.username || 'System'}
                    </span>
                    <span style={{
                      background: bg, color: color,
                      padding: '2px 8px', borderRadius: 12, fontSize: 11, fontWeight: 600,
                      fontFamily: 'Space Mono, monospace',
                    }}>
                      {log.action}
                    </span>
                  </div>
                  {log.details && (
                    <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginBottom: 4 }}>
                      {log.details}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 12, fontSize: 11, color: 'var(--text-muted)' }}>
                    {log.ip_address && (
                      <span style={{ fontFamily: 'Space Mono, monospace' }}>
                        🌐 {log.ip_address}
                      </span>
                    )}
                    <span title={format(new Date(log.timestamp), 'PPpp')}>
                      🕐 {formatDistanceToNow(new Date(log.timestamp), { addSuffix: true })}
                    </span>
                    <span style={{ color: 'var(--border-light)' }}>
                      {format(new Date(log.timestamp), 'dd MMM yyyy, HH:mm:ss')}
                    </span>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 12, marginTop: 20 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>
            ← Prev
          </button>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
            Page {page} of {totalPages}
          </span>
          <button className="btn btn-secondary btn-sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
