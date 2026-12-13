import React, { useState } from 'react';
import Modal from './common/Modal';
import { Shield, User, RefreshCw, LogOut, Check, Lock, ArrowLeft, Key, Eye, EyeOff, ArrowRight, ArrowUpRight, Mail, ShieldCheck, Settings } from 'lucide-react';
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
      maxWidth="620px"
      className="ct-settings-modal"
      title={
        <span className="settings-title-wrap">
          <span className="settings-title-icon">
            {showPasswordForm ? <Lock size={16} /> : showEmailForm ? <Mail size={16} /> : <Settings size={16} />}
          </span>
          <span>
            {showPasswordForm ? "Change Password" : 
            showEmailForm ? "Change Username / Email" : 
            "Workspace Settings"}
          </span>
        </span>
      }
    >
      {showPasswordForm ? (
        <form onSubmit={handlePasswordSubmit} className="settings-subform" autoComplete="off">
          <button
            type="button"
            className="settings-back-btn"
            onClick={() => {
              setShowPasswordForm(false);
              setPasswordMsg({ type: '', text: '' });
            }}
          >
            <ArrowLeft size={14} /> Back to Settings
          </button>

          {passwordMsg.text && (
            <div className={`settings-alert ${passwordMsg.type === 'success' ? 'settings-alert--success' : 'settings-alert--error'}`}>
              {passwordMsg.type === 'success' ? <Check size={17} /> : <Shield size={17} />}
              <span>{passwordMsg.text}</span>
            </div>
          )}

          <div className="settings-form-card">
            <div className="settings-field">
              <label htmlFor="settings-current-pwd">Current Password</label>
              <div className="settings-input-wrap">
                <Key size={15} className="settings-input-icon" />
                <input
                  id="settings-current-pwd"
                  type={showCurrentPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="settings-input settings-input--pwd"
                  placeholder="Enter current password"
                  value={passwordData.currentPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                  required
                />
                <button
                  type="button"
                  className="settings-pwd-toggle"
                  onClick={() => setShowCurrentPwd(!showCurrentPwd)}
                  tabIndex="-1"
                  aria-label={showCurrentPwd ? 'Hide password' : 'Show password'}
                >
                  {showCurrentPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="settings-field">
              <label htmlFor="settings-new-pwd">New Password</label>
              <div className="settings-input-wrap">
                <Lock size={15} className="settings-input-icon" />
                <input
                  id="settings-new-pwd"
                  type={showNewPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="settings-input settings-input--pwd"
                  placeholder="Enter new password (min. 6 chars)"
                  value={passwordData.newPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                  required
                />
                <button
                  type="button"
                  className="settings-pwd-toggle"
                  onClick={() => setShowNewPwd(!showNewPwd)}
                  tabIndex="-1"
                  aria-label={showNewPwd ? 'Hide password' : 'Show password'}
                >
                  {showNewPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="settings-field">
              <label htmlFor="settings-confirm-pwd">Confirm New Password</label>
              <div className="settings-input-wrap">
                <ShieldCheck size={15} className="settings-input-icon" />
                <input
                  id="settings-confirm-pwd"
                  type={showNewPwd ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="settings-input"
                  placeholder="Re-enter new password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                  required
                />
              </div>
              {passwordData.confirmPassword && (
                <div
                  className="settings-pwd-match"
                  style={{ color: passwordData.newPassword === passwordData.confirmPassword ? '#34d399' : '#f87171' }}
                >
                  {passwordData.newPassword === passwordData.confirmPassword ? '✓ Passwords match' : '✗ Passwords do not match'}
                </div>
              )}
            </div>
          </div>

          <div className="settings-subform-footer">
            <button
              type="button"
              className="settings-close-btn"
              onClick={() => {
                setShowPasswordForm(false);
                setPasswordMsg({ type: '', text: '' });
              }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="settings-primary-btn"
              disabled={isSavingPassword}
            >
              {isSavingPassword ? (
                <>
                  <RefreshCw size={15} className="spin" /> Updating...
                </>
              ) : (
                <>
                  <span>Update Password</span> <ArrowRight size={15} />
                </>
              )}
            </button>
          </div>
        </form>
      ) : showEmailForm ? (
        /* ─── CHANGE EMAIL FORM ─── */
        <form onSubmit={handleEmailSubmit} className="settings-subform" autoComplete="off">
          <button
            type="button"
            className="settings-back-btn"
            onClick={() => { setShowEmailForm(false); setEmailMsg({ type: '', text: '' }); }}
          >
            <ArrowLeft size={14} /> Back to Settings
          </button>

          {emailMsg.text && (
            <div className={`settings-alert ${emailMsg.type === 'success' ? 'settings-alert--success' : 'settings-alert--error'}`}>
              {emailMsg.type === 'success' ? <Check size={17} /> : <Shield size={17} />}
              <span>{emailMsg.text}</span>
            </div>
          )}

          <div className="settings-form-card">
            <div className="settings-current-box">
              <Mail size={17} color="#60a5fa" style={{ flexShrink: 0 }} />
              <div>
                <span className="settings-current-label">Current Username / Email</span>
                <span className="settings-current-val">{user?.email || '—'}</span>
              </div>
            </div>

            <div className="settings-field">
              <label htmlFor="settings-new-email">New Email / Username</label>
              <div className="settings-input-wrap">
                <Mail size={15} className="settings-input-icon" />
                <input
                  id="settings-new-email"
                  type="email"
                  autoComplete="off"
                  className="settings-input"
                  placeholder="Enter new email address"
                  value={emailData.newEmail}
                  onChange={(e) => setEmailData({ ...emailData, newEmail: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="settings-field">
              <label htmlFor="settings-email-password">Current Password (to confirm)</label>
              <div className="settings-input-wrap">
                <Key size={15} className="settings-input-icon" />
                <input
                  id="settings-email-password"
                  type={showEmailPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="settings-input settings-input--pwd"
                  placeholder="Enter your current password"
                  value={emailData.currentPassword}
                  onChange={(e) => setEmailData({ ...emailData, currentPassword: e.target.value })}
                  required
                />
                <button
                  type="button"
                  className="settings-pwd-toggle"
                  onClick={() => setShowEmailPwd(!showEmailPwd)}
                  tabIndex="-1"
                  aria-label={showEmailPwd ? 'Hide password' : 'Show password'}
                >
                  {showEmailPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
          </div>

          <div className="settings-subform-footer">
            <button
              type="button"
              className="settings-close-btn"
              onClick={() => { setShowEmailForm(false); setEmailMsg({ type: '', text: '' }); }}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="settings-primary-btn"
              disabled={isSavingEmail}
            >
              {isSavingEmail ? (
                <>
                  <RefreshCw size={15} className="spin" /> Updating...
                </>
              ) : (
                <>
                  <span>Update Username</span> <ArrowRight size={15} />
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="settings-shell">
          {/* 1. Profile Hero Card */}
          <div className="settings-account-card">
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
                    <div className="settings-user-subline">
                      {user?.employeeId && (
                        <span className="settings-id-badge">ID: {user.employeeId}</span>
                      )}
                      <span title={user?.email || ''}>{user?.email || 'user@codethrive.com'}</span>
                    </div>
                  </div>
                </>
              );
            })()}
          </div>

          {/* 2. Symmetric 2x2 Quick Action Tiles */}
          <div className="settings-tiles-grid">
            <button
              type="button"
              className="settings-hub-card settings-hub-card--cyan"
              onClick={() => {
                resetModalState();
                navigate(isAdmin ? '/admin/profile' : '/employee/profile');
              }}
            >
              <div className="settings-hub-left">
                <div className="settings-tile-icon settings-tile-icon--cyan">
                  <User size={17} />
                </div>
                <div className="settings-row-text">
                  <div className="settings-tile-title">My Profile</div>
                  <div className="settings-tile-desc">Personal &amp; bank details</div>
                </div>
              </div>
              <div className="settings-hub-arrow">
                <ArrowUpRight size={15} />
              </div>
            </button>

            <button
              type="button"
              className="settings-hub-card settings-hub-card--emerald"
              onClick={handleRefreshWorkspace}
            >
              <div className="settings-hub-left">
                <div className="settings-tile-icon settings-tile-icon--emerald">
                  <RefreshCw size={17} className={isRefreshing ? 'spin' : ''} />
                </div>
                <div className="settings-row-text">
                  <div className="settings-tile-title">Sync Workspace</div>
                  <div className="settings-tile-desc">Refresh portal data cache</div>
                </div>
              </div>
              <div className="settings-hub-arrow">
                <RefreshCw size={14} className={isRefreshing ? 'spin' : ''} />
              </div>
            </button>

            <button
              type="button"
              className="settings-hub-card settings-hub-card--blue"
              onClick={() => { setShowEmailForm(true); setEmailMsg({ type: '', text: '' }); }}
              id="settings-change-email-btn"
            >
              <div className="settings-hub-left">
                <div className="settings-tile-icon settings-tile-icon--blue">
                  <Mail size={17} />
                </div>
                <div className="settings-row-text">
                  <div className="settings-tile-title">Change Username</div>
                  <div className="settings-tile-desc">Update login email</div>
                </div>
              </div>
              <div className="settings-hub-arrow">
                <ArrowUpRight size={15} />
              </div>
            </button>

            <button
              type="button"
              className="settings-hub-card settings-hub-card--indigo"
              onClick={() => { setShowPasswordForm(true); setPasswordMsg({ type: '', text: '' }); }}
              id="settings-change-password-btn"
            >
              <div className="settings-hub-left">
                <div className="settings-tile-icon settings-tile-icon--indigo">
                  <Lock size={17} />
                </div>
                <div className="settings-row-text">
                  <div className="settings-tile-title">Change Password</div>
                  <div className="settings-tile-desc">Update security credentials</div>
                </div>
              </div>
              <div className="settings-hub-arrow">
                <ArrowUpRight size={15} />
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
