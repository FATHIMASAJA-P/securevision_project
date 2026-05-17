import React, { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { Video, Bell, Camera, AlertTriangle, Activity, Shield } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const SEVERITY_COLORS = { critical: '#dc2626', high: '#ea580c', medium: '#ca8a04', low: '#16a34a' };

function StatCard({ icon: Icon, label, value, color = 'var(--accent)', sub }) {
  return (
    <div className="stat-card">
      <div className="stat-icon" style={{ background: `${color}20` }}>
        <Icon size={20} color={color} />
      </div>
      <div className="stat-label">{label}</div>
      <div className="stat-value" style={{ color }}>{value ?? '—'}</div>
      {sub && <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{sub}</div>}
    </div>
  );
}

function SeverityBadge({ severity }) {
  const map = { critical: 'badge-critical', high: 'badge-high', medium: 'badge-medium', low: 'badge-low' };
  return <span className={`badge ${map[severity] || 'badge-info'}`}>{severity}</span>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/')
      .then(r => setStats(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loading-screen" style={{ height: 400 }}><div className="spinner" /></div>;

  const pieData = [
    { name: 'Critical', value: stats?.critical_alerts || 0, color: '#dc2626' },
    { name: 'High', value: stats?.high_alerts || 0, color: '#ea580c' },
    { name: 'Medium', value: (stats?.total_alerts || 0) - (stats?.critical_alerts || 0) - (stats?.high_alerts || 0), color: '#ca8a04' },
  ].filter(d => d.value > 0);

  return (
    <div>
      <div className="page-header">
        <div>
          <div className="page-title">Dashboard</div>
          <div className="page-subtitle">Welcome back, {user?.first_name || user?.username}</div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid-4" style={{ marginBottom: 24 }}>
        <StatCard icon={Video} label="Total Videos" value={stats?.total_videos} color="var(--accent)" sub={`${stats?.processing_videos || 0} processing`} />
        <StatCard icon={Bell} label="Total Alerts" value={stats?.total_alerts} color="#f59e0b" sub={`${stats?.unread_alerts || 0} unread`} />
        <StatCard icon={Camera} label="Cameras" value={stats?.total_cameras} color="var(--success)" sub={`${stats?.active_cameras || 0} active`} />
        <StatCard icon={AlertTriangle} label="Critical" value={stats?.critical_alerts} color="var(--danger)" sub={`${stats?.high_alerts || 0} high severity`} />
      </div>

      <div className="grid-2" style={{ marginBottom: 24 }}>
        {/* Alert distribution pie */}
        <div className="card">
          <h3 style={{ marginBottom: 20, fontSize: 15, fontWeight: 600 }}>Alert Severity Distribution</h3>
          {pieData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={50} outerRadius={90}
                  dataKey="value" label={({ name, value }) => `${name}: ${value}`} labelLine={false}>
                  {pieData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                </Pie>
                <Tooltip contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 8 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="empty-state" style={{ padding: 40 }}>
              <Shield size={40} />
              <p>No alerts yet – system is clean</p>
            </div>
          )}
        </div>

        {/* Recent alerts */}
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '20px 20px 12px', borderBottom: '1px solid var(--border)' }}>
            <h3 style={{ fontSize: 15, fontWeight: 600 }}>Recent Alerts</h3>
          </div>
          {(stats?.recent_alerts || []).length === 0 ? (
            <div className="empty-state" style={{ padding: 40 }}>
              <Shield size={36} />
              <p>No recent alerts</p>
            </div>
          ) : (
            (stats.recent_alerts || []).map(alert => (
              <div key={alert.id} className="alert-item" style={{ padding: '12px 20px' }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <SeverityBadge severity={alert.severity} />
                    <span style={{ fontSize: 13, fontWeight: 500 }}>{alert.alert_type.replace('_', ' ')}</span>
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {alert.video_title} • {formatDistanceToNow(new Date(alert.created_at), { addSuffix: true })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
