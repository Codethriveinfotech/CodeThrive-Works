import React, { useState } from 'react';
import Modal from './common/Modal';
import { Shield, User, RefreshCw, LogOut, Check, Lock, ArrowLeft, Key, Eye, EyeOff, ArrowRight, ChevronRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';
import './SettingsModal.css';

const SettingsModal = ({ isOpen, onClose, isAdmin = false }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isAdminUser = isAdmin || user?.role === 'admin' || user?.role === 'hr';

  // Change Password state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordData, setPasswordData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [showCurrentPwd, setShowCurrentPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  // Change Email (Username) state
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailData, setEmailData] = useState({ newEmail: '', currentPassword: '' });
  const [showEmailPwd, setShowEmailPwd] = useState(false);
  const [emailMsg, setEmailMsg] = useState({ type: '', text: '' });
  const [isSavingEmail, setIsSavingEmail] = useState(false);

  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefreshWorkspace = () => {
    setIsRefreshing(true);
    window.dispatchEvent(new CustomEvent('cti_global_refresh'));
    setTimeout(() => {
      window.location.reload();
    }, 250);
  };

  const handleLogout = async () => {
    onClose();
    await logout();
    navigate(isAdmin ? '/admin/login' : '/employee/login', { replace: true });
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordMsg({ type: '', text: '' });

    if (!passwordData.currentPassword || !passwordData.newPassword || !passwordData.confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'Please fill in all password fields.' });
      return;
    }

    if (passwordData.newPassword !== passwordData.confirmPassword) {
      setPasswordMsg({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    if (passwordData.newPassword.length < 6) {
      setPasswordMsg({ type: 'error', text: 'New password must be at least 6 characters long.' });
      return;
    }

    try {
      setIsSavingPassword(true);
      await api.put('/auth/updatepassword', {
        currentPassword: passwordData.currentPassword,
        newPassword: passwordData.newPassword
      });

      setPasswordMsg({ type: 'success', text: 'Password updated successfully!' });
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });

      setTimeout(() => {
        setShowPasswordForm(false);
        setPasswordMsg({ type: '', text: '' });
      }, 1400);
    } catch (err) {
      setPasswordMsg({ 
        type: 'error', 
        text: err.response?.data?.message || 'Failed to update password. Please check your current password.' 
      });
    } finally {
      setIsSavingPassword(false);
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    setEmailMsg({ type: '', text: '' });

    if (!emailData.newEmail || !emailData.currentPassword) {
      setEmailMsg({ type: 'error', text: 'Please fill in all fields.' });
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailData.newEmail)) {
      setEmailMsg({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }
    try {
      setIsSavingEmail(true);
      const res = await api.put('/auth/update-email', {
        newEmail: emailData.newEmail,
        currentPassword: emailData.currentPassword,
      });
      // Update stored user token
      if (res.data?.token) {
        localStorage.setItem('token', res.data.token);
        const stored = JSON.parse(localStorage.getItem('user') || '{}');
        stored.email = emailData.newEmail;
        localStorage.setItem('user', JSON.stringify(stored));
      }
      setEmailMsg({ type: 'success', text: `Username updated to ${emailData.newEmail}` });
      setEmailData({ newEmail: '', currentPassword: '' });
      setTimeout(() => {
        setShowEmailForm(false);
        setEmailMsg({ type: '', text: '' });
        window.location.reload();
      }, 1600);
    } catch (err) {
      setEmailMsg({ type: 'error', text: err.response?.data?.message || 'Failed to update email.' });
    } finally {
      setIsSavingEmail(false);
    }
  };

  const resetModalState = () => {
    setShowPasswordForm(false);
    setShowEmailForm(false);
    setPasswordMsg({ type: '', text: '' });
    setEmailMsg({ type: '', text: '' });
    setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    setEmailData({ newEmail: '', currentPassword: '' });
    onClose();
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={resetModalState} 
      maxWidth="540px"
      title={
        showPasswordForm ? "Change Password" : 
        showEmailForm ? "Change Username / Email" : 
        "Workspace Settings"
      }
    >
      {showPasswordForm ? (
        <form onSubmit={handlePasswordSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          
          <button
            type="button"
            className="btn-outline-glass"
            onClick={() => {
              setShowPasswordForm(false);
              setPasswordMsg({ type: '', text: '' });
            }}
            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}
          >
            <ArrowLeft size={14} /> Back to Settings
          </button>

          {passwordMsg.text && (
            <div style={{
              padding: '0.75rem 1rem',
              background: passwordMsg.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
              border: `1px solid ${passwordMsg.type === 'success' ? '#10b981' : '#ef4444'}`,
              borderRadius: '12px',
              color: passwordMsg.type === 'success' ? '#34d399' : '#f87171',
              fontSize: '0.875rem',
              fontWeight: '600',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}>
              {passwordMsg.type === 'success' ? <Check size={18} /> : <Shield size={18} />}
              {passwordMsg.text}
            </div>
          )}

          <div style={{ background: 'rgba(15, 23, 42, 0.4)', padding: '1rem', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.84rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Key size={14} /> Current Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showCurrentPwd ? 'text' : 'password'}
                  className="input-field"
                  style={{ paddingRight: '2.6rem', background: '#0b1220', borderColor: 'rgba(148,163,184,0.18)', borderRadius: '10px', height: '42px' }}
                  placeholder="Enter current password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                  tabIndex="-1"
                  style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'transparent', color: '#94a3b8', display: 'inline-flex', padding: '4px' }}
                >
                  {showCurrentPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.84rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Lock size={14} /> New Password
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showNewPwd ? 'text' : 'password'}
                  className="input-field"
                  style={{ paddingRight: '2.6rem', background: '#0b1220', borderColor: 'rgba(148,163,184,0.18)', borderRadius: '10px', height: '42px' }}
                  placeholder="Enter new password (min 6 chars)"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowNewPwd(!showNewPwd)}
                  tabIndex="-1"
                  style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'transparent', color: '#94a3b8', display: 'inline-flex', padding: '4px' }}
                >
                  {showNewPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="form-group" style={{ marginBottom: '0' }}>
              <label style={{ fontSize: '0.84rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Lock size={14} /> Confirm New Password
              </label>
              <input
                type={showNewPwd ? 'text' : 'password'}
                className="input-field"
                style={{ background: '#0b1220', borderColor: 'rgba(148,163,184,0.18)', borderRadius: '10px', height: '42px' }}
                placeholder="Re-enter new password"
                value={passwordData.confirmPassword}
                onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                required
              />
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '0.5rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '1rem' }}>
            <button 
              type="button" 
              className="btn-outline-glass" 
              onClick={() => {
                setShowPasswordForm(false);
                setPasswordMsg({ type: '', text: '' });
              }}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary-glow" 
              disabled={isSavingPassword}
              style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}
            >
              {isSavingPassword ? (
                <>
                  <RefreshCw size={16} className="spin" /> Updating...
                </>
              ) : (
                <>
                  <Lock size={16} /> Update Password
                </>
              )}
            </button>
          </div>
        </form>
      ) : showEmailForm ? (
        /* ─── CHANGE EMAIL FORM ─── */
        <form onSubmit={handleEmailSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
          <button
            type="button"
            className="btn-outline-glass"
            onClick={() => { setShowEmailForm(false); setEmailMsg({ type: '', text: '' }); }}
            style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.2rem' }}
          >
            <ArrowLeft size={14} /> Back to Settings
          </button>

          {emailMsg.text && (
            <div style={{
              padding: '0.75rem 1rem',
              background: emailMsg.type === 'success' ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)',
              border: `1px solid ${emailMsg.type === 'success' ? '#10b981' : '#ef4444'}`,
              borderRadius: '12px',
              color: emailMsg.type === 'success' ? '#34d399' : '#f87171',
              fontSize: '0.875rem', fontWeight: '600',
              display: 'flex', alignItems: 'center', gap: '0.5rem'
            }}>
              {emailMsg.type === 'success' ? <Check size={18} /> : <Shield size={18} />}
              {emailMsg.text}
            </div>
          )}

          <div style={{ background: 'rgba(15,23,42,0.4)', padding: '1rem', borderRadius: '14px', border: '1px solid rgba(255,255,255,0.08)' }}>
            <div style={{ marginBottom: '1rem', padding: '0.65rem 0.9rem', background: 'rgba(99,102,241,0.1)', borderRadius: '10px', border: '1px solid rgba(99,102,241,0.2)' }}>
              <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.4)', marginBottom: '0.2rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Current Username / Email</div>
              <div style={{ fontSize: '0.9rem', fontWeight: 600, color: '#a5b4fc' }}>{user?.email || '—'}</div>
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <User size={14} /> New Email / Username
              </label>
              <input
                type="email"
                className="input-field"
                placeholder="Enter new email address"
                value={emailData.newEmail}
                onChange={(e) => setEmailData({ ...emailData, newEmail: e.target.value })}
                required
                id="settings-new-email"
              />
            </div>

            <div className="form-group" style={{ marginBottom: '0' }}>
              <label style={{ fontSize: '0.84rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Key size={14} /> Current Password (to confirm)
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  type={showEmailPwd ? 'text' : 'password'}
                  className="input-field"
                  style={{ paddingRight: '2.6rem', background: '#0b1220', borderColor: 'rgba(148,163,184,0.18)', borderRadius: '10px', height: '42px' }}
                  placeholder="Enter your current password"
                  value={emailData.currentPassword}
                  onChange={(e) => setEmailData({ ...emailData, currentPassword: e.target.value })}
                  required
                  id="settings-email-password"
                />
                <button
                  type="button"
                  onClick={() => setShowEmailPwd(!showEmailPwd)}
                  tabIndex="-1"
                  style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'transparent', color: '#94a3b8', display: 'inline-flex', padding: '4px' }}
                >
                  {showEmailPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
            <button type="button" className="btn-outline-glass" onClick={() => { setShowEmailForm(false); setEmailMsg({ type: '', text: '' }); }}>Cancel</button>
            <button type="submit" className="btn-primary-glow" disabled={isSavingEmail} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              {isSavingEmail ? <><RefreshCw size={16} className="spin" /> Updating...</> : <><Check size={16} /> Update Username</>}
            </button>
          </div>
        </form>
      ) : (
        <div className="settings-shell">
          {/* 1. Profile Header Card */}
          <div className="settings-account-card">
            <div className="settings-account-left">
              {(() => {
                const rawAccountName = user?.fullName || user?.name || '';
                const accountDisplayName = (isAdminUser && (!rawAccountName || /^(codethrive\s*admin|admin)$/i.test(rawAccountName.trim())))
                  ? 'CodeThrive Infotech'
                  : (rawAccountName || 'CodeThrive Infotech');
                return (
                  <>
                    <div className="settings-avatar">
                      {user?.profilePhoto ? (
                        <img src={user.profilePhoto} alt={accountDisplayName} />
                      ) : (
                        accountDisplayName.charAt(0).toUpperCase()
                      )}
                    </div>
                    <div className="settings-user-meta">
                      <div className="settings-user-title-row">
                        <span className="settings-user-name">{accountDisplayName}</span>
                        <span className="settings-role-pill">
                          {user?.role || (isAdmin ? 'ADMIN' : 'EMPLOYEE')}
                        </span>
                      </div>
                      <span className="settings-user-email" title={user?.email || ''}>
                        {user?.email || 'user@codethrive.com'}
                      </span>
                    </div>
                  </>
                );
              })()}
            </div>

            <button
              type="button"
              className="settings-profile-btn"
              onClick={() => {
                resetModalState();
                navigate(isAdmin ? '/admin/profile' : '/employee/profile');
              }}
            >
              <User size={14} /> View Profile <ArrowRight size={13} />
            </button>
          </div>

          {/* 2. Unified Grouped Settings List */}
          <div className="settings-group-card">
            <div className="settings-row">
              <div className="settings-row-left">
                <div className="settings-tile-icon settings-tile-icon--emerald">
                  <RefreshCw size={16} className={isRefreshing ? 'spin' : ''} />
                </div>
                <div className="settings-row-text">
                  <div className="settings-tile-title">Workspace Data Sync</div>
                  <div className="settings-tile-desc">Refresh tasks, attendance &amp; payroll records</div>
                </div>
              </div>
              <div className="settings-row-right">
                <button
                  type="button"
                  className="settings-sync-btn"
                  onClick={handleRefreshWorkspace}
                >
                  <RefreshCw size={13} className={isRefreshing ? 'spin' : ''} /> Sync Now
                </button>
              </div>
            </div>

            <button
              type="button"
              className="settings-row settings-row--clickable"
              onClick={() => { setShowEmailForm(true); setEmailMsg({ type: '', text: '' }); }}
              id="settings-change-email-btn"
            >
              <div className="settings-row-left">
                <div className="settings-tile-icon settings-tile-icon--blue">
                  <User size={16} />
                </div>
                <div className="settings-row-text">
                  <div className="settings-tile-title">Change Username</div>
                  <div className="settings-tile-desc">Update your portal login email</div>
                </div>
              </div>
              <div className="settings-row-right">
                <span className="settings-row-chip">Edit</span>
                <ChevronRight size={16} className="settings-action-chevron" />
              </div>
            </button>

            <button
              type="button"
              className="settings-row settings-row--clickable"
              onClick={() => { setShowPasswordForm(true); setPasswordMsg({ type: '', text: '' }); }}
              id="settings-change-password-btn"
            >
              <div className="settings-row-left">
                <div className="settings-tile-icon settings-tile-icon--indigo">
                  <Lock size={16} />
                </div>
                <div className="settings-row-text">
                  <div className="settings-tile-title">Change Password</div>
                  <div className="settings-tile-desc">Update your account security credentials</div>
                </div>
              </div>
              <div className="settings-row-right">
                <span className="settings-row-chip">Update</span>
                <ChevronRight size={16} className="settings-action-chevron" />
              </div>
            </button>
          </div>

          {/* 3. Balanced Minimal Footer */}
          <div className="settings-footer">
            <button type="button" className="settings-signout-btn" onClick={handleLogout}>
              <LogOut size={15} /> Sign Out
            </button>

            <button type="button" className="settings-close-btn" onClick={resetModalState}>
              Close
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default SettingsModal;
