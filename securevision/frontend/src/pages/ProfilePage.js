import React, { useState, useRef } from 'react';
import { User, Lock, Camera, Save, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';

const mediaBase = process.env.REACT_APP_MEDIA_URL || 'http://localhost:8000';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [profileForm, setProfileForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });
  const [pwdForm, setPwdForm] = useState({ old_password: '', new_password: '', confirm: '' });
  const [saving, setSaving] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(
    user?.avatar ? `${mediaBase}/${user.avatar}` : null
  );
  const [avatarFile, setAvatarFile] = useState(null);
  const fileRef = useRef();

  const handleAvatarChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  };

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(profileForm).forEach(([k, v]) => fd.append(k, v));
      if (avatarFile) fd.append('avatar', avatarFile);
      const { data } = await api.patch('/profile/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      updateUser(data);
      toast.success('Profile updated successfully!');
    } catch (err) {
      const errors = err.response?.data;
      if (errors) Object.values(errors).flat().forEach(m => toast.error(m));
      else toast.error('Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (pwdForm.new_password !== pwdForm.confirm) {
      toast.error('New passwords do not match');
      return;
    }
    setSaving(true);
    try {
      await api.post('/auth/change-password/', {
        old_password: pwdForm.old_password,
        new_password: pwdForm.new_password,
      });
      toast.success('Password changed! Please log in again.');
      setPwdForm({ old_password: '', new_password: '', confirm: '' });
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to change password');
    } finally {
      setSaving(false);
    }
  };

  const tabs = [
    { id: 'profile', label: 'Profile Info', icon: User },
    { id: 'password', label: 'Change Password', icon: Lock },
    { id: 'security', label: 'Security Info', icon: Shield },
  ];

  return (
    <div style={{ maxWidth: 700, margin: '0 auto' }}>
      <div className="page-header">
        <div>
          <div className="page-title">My Profile</div>
          <div className="page-subtitle">Manage your account settings</div>
        </div>
      </div>

      {/* Avatar section */}
      <div className="card" style={{ marginBottom: 20, display: 'flex', alignItems: 'center', gap: 20 }}>
        <div style={{ position: 'relative', flexShrink: 0 }}>
          <div style={{
            width: 80, height: 80, borderRadius: '50%',
            background: avatarPreview ? 'transparent' : 'var(--accent)',
            display: 'grid', placeItems: 'center', overflow: 'hidden',
            border: '3px solid var(--border-light)',
          }}>
            {avatarPreview
              ? <img src={avatarPreview} alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              : <span style={{ fontSize: 28, fontWeight: 700, color: '#fff' }}>
                  {user?.first_name?.[0] || user?.username?.[0]?.toUpperCase()}
                </span>
            }
          </div>
          <button
            onClick={() => fileRef.current.click()}
            style={{
              position: 'absolute', bottom: 0, right: 0,
              width: 26, height: 26, borderRadius: '50%',
              background: 'var(--accent)', border: '2px solid var(--bg-card)',
              display: 'grid', placeItems: 'center', cursor: 'pointer',
            }}
          >
            <Camera size={12} color="#fff" />
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleAvatarChange} style={{ display: 'none' }} />
        </div>
        <div>
          <div style={{ fontWeight: 600, fontSize: 18 }}>
            {user?.first_name ? `${user.first_name} ${user.last_name}` : user?.username}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 2 }}>@{user?.username}</div>
          <div style={{ marginTop: 6 }}>
            <span className="badge badge-info" style={{ textTransform: 'capitalize' }}>
              {user?.role?.replace('_', ' ')}
            </span>
            {user?.is_verified && (
              <span className="badge badge-success" style={{ marginLeft: 6 }}>✓ Verified</span>
            )}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 2, marginBottom: 20, borderBottom: '1px solid var(--border)' }}>
        {tabs.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setActiveTab(id)} style={{
            padding: '10px 18px', border: 'none', background: 'none', cursor: 'pointer',
            color: activeTab === id ? 'var(--accent)' : 'var(--text-secondary)',
            borderBottom: activeTab === id ? '2px solid var(--accent)' : '2px solid transparent',
            fontSize: 14, fontWeight: 500, marginBottom: -1,
            display: 'flex', alignItems: 'center', gap: 6,
          }}>
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {/* Profile Info Tab */}
      {activeTab === 'profile' && (
        <div className="card">
          <form onSubmit={handleProfileSave}>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">First Name</label>
                <input className="form-input" value={profileForm.first_name}
                  onChange={e => setProfileForm(f => ({ ...f, first_name: e.target.value }))}
                  placeholder="John" />
              </div>
              <div className="form-group">
                <label className="form-label">Last Name</label>
                <input className="form-input" value={profileForm.last_name}
                  onChange={e => setProfileForm(f => ({ ...f, last_name: e.target.value }))}
                  placeholder="Doe" />
              </div>
            </div>
            <div className="form-group">
              <label className="form-label">Email Address</label>
              <input className="form-input" type="email" value={profileForm.email}
                onChange={e => setProfileForm(f => ({ ...f, email: e.target.value }))}
                placeholder="john@example.com" />
            </div>
            <div className="form-group">
              <label className="form-label">Phone Number</label>
              <input className="form-input" value={profileForm.phone}
                onChange={e => setProfileForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="+91 9876543210" />
            </div>
            <div className="form-group">
              <label className="form-label">Username</label>
              <input className="form-input" value={user?.username} disabled
                style={{ opacity: 0.5, cursor: 'not-allowed' }} />
              <span className="form-error" style={{ color: 'var(--text-muted)' }}>Username cannot be changed</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Save size={14} /> {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Change Password Tab */}
      {activeTab === 'password' && (
        <div className="card">
          <form onSubmit={handlePasswordChange}>
            <div className="form-group">
              <label className="form-label">Current Password</label>
              <input className="form-input" type="password" placeholder="••••••••"
                value={pwdForm.old_password}
                onChange={e => setPwdForm(f => ({ ...f, old_password: e.target.value }))}
                required />
            </div>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input className="form-input" type="password" placeholder="••••••••"
                value={pwdForm.new_password}
                onChange={e => setPwdForm(f => ({ ...f, new_password: e.target.value }))}
                required />
            </div>
            <div className="form-group">
              <label className="form-label">Confirm New Password</label>
              <input className="form-input" type="password" placeholder="••••••••"
                value={pwdForm.confirm}
                onChange={e => setPwdForm(f => ({ ...f, confirm: e.target.value }))}
                required />
              {pwdForm.confirm && pwdForm.new_password !== pwdForm.confirm && (
                <span className="form-error">Passwords do not match</span>
              )}
            </div>

            {/* Password strength hints */}
            <div style={{
              background: 'var(--bg-secondary)', border: '1px solid var(--border)',
              borderRadius: 8, padding: 14, marginBottom: 20, fontSize: 12, color: 'var(--text-muted)'
            }}>
              <div style={{ fontWeight: 600, marginBottom: 6, color: 'var(--text-secondary)' }}>Password requirements:</div>
              {[
                ['At least 8 characters', pwdForm.new_password.length >= 8],
                ['Contains a number', /\d/.test(pwdForm.new_password)],
                ['Contains uppercase letter', /[A-Z]/.test(pwdForm.new_password)],
              ].map(([label, met]) => (
                <div key={label} style={{ color: met ? 'var(--success)' : 'var(--text-muted)', marginBottom: 3 }}>
                  {met ? '✓' : '○'} {label}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                <Lock size={14} /> {saving ? 'Changing…' : 'Change Password'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Security Info Tab */}
      {activeTab === 'security' && (
        <div className="card">
          <h3 style={{ marginBottom: 20, fontSize: 15, fontWeight: 600 }}>Account Security</h3>
          {[
            { label: 'Account Role', value: user?.role?.replace('_', ' '), highlight: true },
            { label: 'Email Verified', value: user?.is_verified ? '✓ Verified' : '✗ Not verified' },
            { label: 'Account Created', value: user?.date_joined ? new Date(user.date_joined).toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' }) : '—' },
            { label: 'Username', value: `@${user?.username}` },
          ].map(({ label, value, highlight }) => (
            <div key={label} style={{
              display: 'flex', justifyContent: 'space-between', alignItems: 'center',
              padding: '14px 0', borderBottom: '1px solid var(--border)',
            }}>
              <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{label}</span>
              <span style={{
                fontSize: 14, fontWeight: 600,
                textTransform: highlight ? 'capitalize' : 'none',
                color: highlight ? 'var(--accent)' : 'var(--text-primary)',
              }}>{value}</span>
            </div>
          ))}

          <div style={{
            marginTop: 24, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: 10, padding: 16,
          }}>
            <div style={{ fontWeight: 600, color: 'var(--danger)', marginBottom: 6, fontSize: 14 }}>
              Security Tips
            </div>
            <ul style={{ fontSize: 13, color: 'var(--text-secondary)', paddingLeft: 16, lineHeight: 1.8 }}>
              <li>Never share your password with anyone</li>
              <li>Use a strong, unique password</li>
              <li>Log out from shared devices</li>
              <li>Report suspicious activity immediately</li>
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
