import React, { useState } from 'react';
import Modal from './common/Modal';
import { Shield, User, RefreshCw, LogOut, Check, Save, Lock, ArrowLeft, Key } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const SettingsModal = ({ isOpen, onClose, isAdmin = false }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isAdminUser = isAdmin || user?.role === 'admin' || user?.role === 'hr';

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Change Password state
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [passwordData, setPasswordData] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [passwordMsg, setPasswordMsg] = useState({ type: '', text: '' });
  const [isSavingPassword, setIsSavingPassword] = useState(false);

  // Change Email (Username) state
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [emailData, setEmailData] = useState({ newEmail: '', currentPassword: '' });
  const [emailMsg, setEmailMsg] = useState({ type: '', text: '' });
  const [isSavingEmail, setIsSavingEmail] = useState(false);

  const handleSave = (e) => {
    e.preventDefault();
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 900);
  };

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
      maxWidth="580px"
      title={
        showPasswordForm ? "Change Password" : 
        showEmailForm ? "Change Username / Email" : 
        "Portal Workspace Settings"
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
              <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Key size={14} /> Current Password
              </label>
              <input
                type="password"
                className="input-field"
                placeholder="Enter current password"
                value={passwordData.currentPassword}
                onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Lock size={14} /> New Password
              </label>
              <input
                type="password"
                className="input-field"
                placeholder="Enter new password (min 6 chars)"
                value={passwordData.newPassword}
                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                required
              />
            </div>

            <div className="form-group" style={{ marginBottom: '0' }}>
              <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Lock size={14} /> Confirm New Password
              </label>
              <input
                type="password"
                className="input-field"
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
              <label style={{ fontSize: '0.85rem', color: '#cbd5e1', fontWeight: 600, marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Key size={14} /> Current Password (to confirm)
              </label>
              <input
                type="password"
                className="input-field"
                placeholder="Enter your current password"
                value={emailData.currentPassword}
                onChange={(e) => setEmailData({ ...emailData, currentPassword: e.target.value })}
                required
                id="settings-email-password"
              />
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
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {/* ══════════════════════════════════════════════════════════════════
              GENERAL WORKSPACE SETTINGS FORM
              ══════════════════════════════════════════════════════════════════ */}
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {savedSuccess && (
                <div style={{
                  padding: '0.75rem 1rem',
                  background: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid #10b981',
                  borderRadius: '12px',
                  color: '#34d399',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontWeight: '600',
                  fontSize: '0.9rem'
                }}>
                  <Check size={18} /> Settings applied successfully!
                </div>
              )}

              {/* 1. Account Summary Card */}
              <div style={{
                background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.8) 0%, rgba(15, 23, 42, 0.95) 100%)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '16px',
                padding: '1.1rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '1rem',
                boxShadow: '0 8px 24px rgba(0,0,0,0.3)'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                  {(() => {
                    const rawAccountName = user?.fullName || user?.name || '';
                    const accountDisplayName = (isAdminUser && (!rawAccountName || /^(codethrive\s*admin|admin)$/i.test(rawAccountName.trim())))
                      ? 'CodeThrive Infotech'
                      : (rawAccountName || 'CodeThrive Infotech');
                    return (
                      <>
                        <div style={{
                          width: '44px',
                          height: '44px',
                          borderRadius: '50%',
                          background: 'linear-gradient(135deg, #6366f1, #3b82f6)',
                          color: '#ffffff',
                          fontWeight: 800,
                          fontSize: '1.1rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}>
                          {accountDisplayName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.95rem', color: '#f8fafc' }}>
                            {accountDisplayName}
                          </div>
                          <div style={{ fontSize: '0.785rem', color: '#94a3b8', display: 'flex', alignItems: 'center', gap: '0.4rem', marginTop: '0.1rem' }}>
                            <span>{user?.email || 'user@codethrive.com'}</span>
                            <span>&bull;</span>
                            <span style={{ color: '#60a5fa', fontWeight: 600, textTransform: 'uppercase', fontSize: '0.7rem' }}>
                              {user?.role || (isAdmin ? 'ADMIN' : 'EMPLOYEE')}
                            </span>
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>

                <button
                  type="button"
                  className="btn-outline-glass"
                  onClick={() => {
                    resetModalState();
                    navigate(isAdmin ? '/admin/profile' : '/employee/profile');
                  }}
                  style={{ fontSize: '0.8rem', padding: '0.45rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}
                >
                  <User size={15} /> My Profile
                </button>
              </div>

              {/* 3. Workspace Data Sync */}
              <div>
                <h4 style={{ margin: '0 0 0.6rem 0', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#34d399', fontWeight: 700 }}>
                  <RefreshCw size={16} /> Workspace Data Sync
                </h4>
                <div style={{
                  background: 'rgba(15, 23, 42, 0.5)',
                  border: '1px solid rgba(255, 255, 255, 0.08)',
                  borderRadius: '12px',
                  padding: '0.85rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem'
                }}>
                  <div>
                    <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#f8fafc' }}>
                      Re-sync Local Workspace
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>
                      Force refresh tasks, attendance, and payroll records
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn-outline-glass"
                    onClick={handleRefreshWorkspace}
                    style={{ fontSize: '0.8rem', padding: '0.45rem 0.85rem', display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}
                  >
                    <RefreshCw size={15} className={isRefreshing ? 'spin' : ''} /> Sync Now
                  </button>
                </div>
              </div>

              {/* 4. Session & Security */}
              <div>
                <h4 style={{ margin: '0 0 0.6rem 0', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#ef4444', fontWeight: 700 }}>
                  <Shield size={16} /> Account Security & Session
                </h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                  <button
                    type="button"
                    className="btn-outline-glass"
                    onClick={() => { setShowEmailForm(true); setEmailMsg({ type: '', text: '' }); }}
                    style={{ padding: '0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', borderColor: 'rgba(99,102,241,0.4)', color: '#a5b4fc' }}
                    id="settings-change-email-btn"
                  >
                    <User size={16} /> Change Username
                  </button>

                  <button
                    type="button"
                    className="btn-outline-glass"
                    onClick={() => { setShowPasswordForm(true); setPasswordMsg({ type: '', text: '' }); }}
                    style={{ padding: '0.75rem', fontSize: '0.85rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem' }}
                    id="settings-change-password-btn"
                  >
                    <Lock size={16} /> Change Password
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    style={{
                      padding: '0.75rem',
                      borderRadius: '12px',
                      border: '1px solid rgba(239, 68, 68, 0.4)',
                      background: 'rgba(239, 68, 68, 0.12)',
                      color: '#f87171',
                      fontWeight: 700,
                      fontSize: '0.85rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '0.5rem',
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <LogOut size={16} /> Sign Out
                  </button>
                </div>
              </div>

              {/* Footer Buttons */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.8rem', marginTop: '0.75rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '1rem' }}>
                <button type="button" className="btn-outline-glass" onClick={resetModalState}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary-glow" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Save size={16} /> Save Settings
                </button>
              </div>

            </form>
        </div>
      )}
    </Modal>
  );
};

export default SettingsModal;
