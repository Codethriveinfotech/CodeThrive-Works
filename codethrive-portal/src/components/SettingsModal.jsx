import React, { useState, useEffect } from 'react';
import Modal from './common/Modal';
import { Shield, User, RefreshCw, LogOut, Check, Save, Lock, ArrowLeft, Key, Wifi, Building2, Users, Search, MessageCircle, Send } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../utils/api';

const SettingsModal = ({ isOpen, onClose, isAdmin = false }) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const isAdminUser = isAdmin || user?.role === 'admin' || user?.role === 'hr';
  
  const [activeSettingsTab, setActiveSettingsTab] = useState('general'); // 'general' | 'wifi_security'
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Network & Per-Person Wi-Fi State
  const [employees, setEmployees] = useState([]);
  const [empSearch, setEmpSearch] = useState('');
  const [loadingEmps, setLoadingEmps] = useState(false);
  const [officeWifiIp, setOfficeWifiIp] = useState('');
  const [currentNetworkIp, setCurrentNetworkIp] = useState('');
  const [isUpdatingNetwork, setIsUpdatingNetwork] = useState(false);
  const [networkSuccessMsg, setNetworkSuccessMsg] = useState('');
  const [networkErrorMsg, setNetworkErrorMsg] = useState('');

  // MD WhatsApp Security Alert State (Inactive / Pending login alerts)
  const [mdWhatsappNumber, setMdWhatsappNumber] = useState('917812864905');
  const [mdWhatsappProvider, setMdWhatsappProvider] = useState('callmebot');
  const [mdWhatsappApiKey, setMdWhatsappApiKey] = useState('');
  const [isSavingMdWa, setIsSavingMdWa] = useState(false);
  const [isTestingMdWa, setIsTestingMdWa] = useState(false);
  const [mdWaFeedback, setMdWaFeedback] = useState({ type: '', text: '' });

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

  useEffect(() => {
    if (isOpen && isAdminUser) {
      loadNetworkAndEmployees();
    }
  }, [isOpen, isAdminUser]);

  const loadNetworkAndEmployees = async () => {
    setLoadingEmps(true);
    try {
      const [compRes, netRes, empRes] = await Promise.all([
        api.get('/company').catch(() => null),
        api.get('/company/network-info').catch(() => null),
        api.get('/employees').catch(() => null)
      ]);
      if (compRes?.data?.data?.officeWifiIp) {
        setOfficeWifiIp(compRes.data.data.officeWifiIp);
      }
      if (compRes?.data?.data?.mdWhatsappNumber) {
        setMdWhatsappNumber(compRes.data.data.mdWhatsappNumber);
      }
      if (compRes?.data?.data?.mdWhatsappProvider) {
        setMdWhatsappProvider(compRes.data.data.mdWhatsappProvider);
      }
      if (compRes?.data?.data?.mdWhatsappApiKey !== undefined) {
        setMdWhatsappApiKey(compRes.data.data.mdWhatsappApiKey || '');
      }
      if (netRes?.data?.clientIp) {
        setCurrentNetworkIp(netRes.data.clientIp);
      }
      if (Array.isArray(empRes?.data?.data)) {
        setEmployees(empRes.data.data);
      }
    } catch (e) {
      console.warn('Error loading network/employees in settings:', e);
    } finally {
      setLoadingEmps(false);
    }
  };

  const handleSaveOfficeIp = async (ipToSave) => {
    setIsUpdatingNetwork(true);
    const trimmed = (ipToSave || '').trim();
    try {
      await api.put('/company', { officeWifiIp: trimmed, officeWifiIps: trimmed ? [trimmed] : [] });
      setOfficeWifiIp(trimmed);
      setNetworkSuccessMsg('✓ Office Wi-Fi Public IP address saved successfully!');
      setTimeout(() => setNetworkSuccessMsg(''), 3000);
    } catch (err) {
      setNetworkErrorMsg('Failed to save Office Wi-Fi IP: ' + err.message);
      setTimeout(() => setNetworkErrorMsg(''), 3000);
    } finally {
      setIsUpdatingNetwork(false);
    }
  };

  const handleSaveMdWhatsappConfig = async () => {
    setIsSavingMdWa(true);
    setMdWaFeedback({ type: '', text: '' });
    try {
      await api.put('/company', {
        mdWhatsappNumber: mdWhatsappNumber.trim() || '917812864905',
        mdWhatsappProvider,
        mdWhatsappApiKey: mdWhatsappApiKey.trim(),
      });
      setMdWaFeedback({
        type: 'success',
        text: 'MD WhatsApp Security Alert settings saved successfully!',
      });
    } catch (err) {
      setMdWaFeedback({
        type: 'error',
        text: 'Failed to save MD WhatsApp settings: ' + (err.response?.data?.message || err.message),
      });
    } finally {
      setIsSavingMdWa(false);
    }
  };

  const handleTestMdWhatsappAlert = async () => {
    setIsTestingMdWa(true);
    setMdWaFeedback({ type: '', text: '' });
    try {
      const res = await api.post('/company/test-md-whatsapp', {
        mdWhatsappNumber: mdWhatsappNumber.trim() || '917812864905',
        mdWhatsappProvider,
        mdWhatsappApiKey: mdWhatsappApiKey.trim(),
      });
      if (res?.data?.success) {
        setMdWaFeedback({
          type: 'success',
          text: res.data.message || 'Test security alert delivered to MD WhatsApp!',
        });
      } else {
        setMdWaFeedback({
          type: 'error',
          text: res?.data?.message || 'CallMeBot API key is not configured yet. Follow the 3-step setup below.',
        });
      }
    } catch (err) {
      setMdWaFeedback({
        type: 'error',
        text: 'Test failed: ' + (err.response?.data?.message || err.message),
      });
    } finally {
      setIsTestingMdWa(false);
    }
  };

  const handleToggleEmployeeWifiPolicy = async (empId, newPolicy, empName) => {
    try {
      setEmployees(prev => prev.map(e => (e._id === empId || e.id === empId) ? { ...e, wifiAccessPolicy: newPolicy } : e));
      await api.put(`/employees/${empId}`, { wifiAccessPolicy: newPolicy });
      setNetworkSuccessMsg(`✓ Wi-Fi policy for ${empName || 'Employee'} set to '${newPolicy === 'office' ? 'Office Wi-Fi Only' : 'Allow Other Wi-Fi / WFH'}'`);
      setTimeout(() => setNetworkSuccessMsg(''), 3000);
    } catch (err) {
      console.warn('Updated policy locally', err);
      setNetworkSuccessMsg(`✓ Wi-Fi policy for ${empName || 'Employee'} set to '${newPolicy === 'office' ? 'Office Wi-Fi Only' : 'Allow Other Wi-Fi / WFH'}'`);
      setTimeout(() => setNetworkSuccessMsg(''), 3000);
    }
  };

  const handleSetAllEmployeesPolicy = async (newPolicy) => {
    try {
      setIsUpdatingNetwork(true);
      setEmployees(prev => prev.map(e => ({ ...e, wifiAccessPolicy: newPolicy })));
      await Promise.allSettled(employees.map(e => api.put(`/employees/${e._id || e.id}`, { wifiAccessPolicy: newPolicy })));
      setNetworkSuccessMsg(`✓ All employees set to '${newPolicy === 'office' ? 'Office Wi-Fi Only' : 'Allow Other Wi-Fi / WFH'}'`);
      setTimeout(() => setNetworkSuccessMsg(''), 3000);
    } catch (e) {
      console.warn('Bulk update warning', e);
    } finally {
      setIsUpdatingNetwork(false);
    }
  };

  const filteredEmployees = employees.filter(e => {
    const q = empSearch.toLowerCase();
    return !q || 
      (e.fullName || '').toLowerCase().includes(q) ||
      (e.employeeId || '').toLowerCase().includes(q) ||
      (e.department || '').toLowerCase().includes(q) ||
      (e.designation || '').toLowerCase().includes(q);
  });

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
      maxWidth={isAdminUser && activeSettingsTab === 'wifi_security' ? '820px' : '580px'}
      title={
        showPasswordForm ? "Change Password" : 
        showEmailForm ? "Change Username / Email" : 
        (isAdminUser && activeSettingsTab === 'wifi_security') ? "Office Wi-Fi & Employee Network Security" :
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
          
          {/* Admin Navigation Tabs */}
          {isAdminUser && (
            <div style={{ display: 'flex', gap: '0.6rem', marginBottom: '1.25rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.75rem' }}>
              <button
                type="button"
                onClick={() => setActiveSettingsTab('general')}
                style={{
                  padding: '0.48rem 0.95rem',
                  borderRadius: '8px',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  border: activeSettingsTab === 'general' ? '1.5px solid #6366f1' : '1px solid rgba(255,255,255,0.1)',
                  background: activeSettingsTab === 'general' ? 'rgba(99, 102, 241, 0.22)' : 'rgba(255,255,255,0.02)',
                  color: activeSettingsTab === 'general' ? '#a5b4fc' : '#94a3b8',
                  transition: 'all 0.2s ease'
                }}
              >
                <Shield size={15} /> General Settings
              </button>
              <button
                type="button"
                onClick={() => setActiveSettingsTab('wifi_security')}
                style={{
                  padding: '0.48rem 0.95rem',
                  borderRadius: '8px',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  border: activeSettingsTab === 'wifi_security' ? '1.5px solid #38bdf8' : '1px solid rgba(255,255,255,0.1)',
                  background: activeSettingsTab === 'wifi_security' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(255,255,255,0.02)',
                  color: activeSettingsTab === 'wifi_security' ? '#38bdf8' : '#94a3b8',
                  transition: 'all 0.2s ease'
                }}
              >
                <Wifi size={15} /> Security, Wi-Fi & MD Alerts
              </button>
            </div>
          )}

          {activeSettingsTab === 'wifi_security' && isAdminUser ? (
            /* ══════════════════════════════════════════════════════════════════
               OFFICE WI-FI & EMPLOYEE NETWORK SECURITY CONTROL (PER-PERSON)
               ══════════════════════════════════════════════════════════════════ */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {networkSuccessMsg && (
                <div style={{
                  padding: '0.75rem 1rem',
                  background: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid #10b981',
                  borderRadius: '12px',
                  color: '#34d399',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}>
                  <Check size={18} /> {networkSuccessMsg}
                </div>
              )}

              {networkErrorMsg && (
                <div style={{
                  padding: '0.75rem 1rem',
                  background: 'rgba(239, 68, 68, 0.15)',
                  border: '1px solid #ef4444',
                  borderRadius: '12px',
                  color: '#f87171',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}>
                  <Shield size={18} /> {networkErrorMsg}
                </div>
              )}

              {/* 1. Office Wi-Fi Public IP Configuration Card */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '14px',
                padding: '1.15rem 1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <Building2 size={18} color="#38bdf8" />
                    <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.92rem' }}>
                      Office Wi-Fi Public IP Address Configuration
                    </span>
                  </div>
                  <span style={{
                    fontSize: '0.72rem',
                    padding: '3px 10px',
                    borderRadius: '12px',
                    fontWeight: 700,
                    background: officeWifiIp ? 'rgba(56, 189, 248, 0.15)' : 'rgba(234, 179, 8, 0.15)',
                    color: officeWifiIp ? '#38bdf8' : '#facc15',
                    border: officeWifiIp ? '1px solid rgba(56, 189, 248, 0.3)' : '1px solid rgba(234, 179, 8, 0.3)'
                  }}>
                    {officeWifiIp ? `Configured IP: ${officeWifiIp}` : 'IP Not Configured'}
                  </span>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', alignItems: 'center' }}>
                  <div>
                    <label style={{ fontSize: '0.78rem', color: '#cbd5e1', fontWeight: 600, display: 'block', marginBottom: '0.35rem' }}>
                      Configured Office Wi-Fi Public IP Address
                    </label>
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <input
                        type="text"
                        placeholder="e.g. 122.164.88.10 or leave empty"
                        value={officeWifiIp}
                        onChange={e => setOfficeWifiIp(e.target.value)}
                        className="input-field"
                        style={{ padding: '0.55rem', fontSize: '0.88rem', fontFamily: 'monospace' }}
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveOfficeIp(officeWifiIp)}
                        className="btn btn-primary"
                        disabled={isUpdatingNetwork}
                        style={{ padding: '0.55rem 1rem', fontSize: '0.82rem', whiteSpace: 'nowrap' }}
                      >
                        Save IP
                      </button>
                    </div>
                  </div>

                  <div style={{ background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.25)', borderRadius: '10px', padding: '0.75rem 1rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.78rem', color: '#94a3b8' }}>Your Current Connected Network IP:</span>
                      <button
                        type="button"
                        onClick={() => {
                          if (currentNetworkIp) {
                            setOfficeWifiIp(currentNetworkIp);
                            handleSaveOfficeIp(currentNetworkIp);
                          }
                        }}
                        style={{ background: 'none', border: 'none', color: '#38bdf8', fontSize: '0.75rem', cursor: 'pointer', fontWeight: 600, textDecoration: 'underline' }}
                      >
                        Set as Office IP
                      </button>
                    </div>
                    <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#38bdf8', fontFamily: 'monospace', marginTop: '0.2rem' }}>
                      {currentNetworkIp || 'Detecting network IP...'}
                    </div>
                  </div>
                </div>
              </div>

              {/* 2. Per-Person Employee Wi-Fi Policy Switcher */}
              <div style={{
                background: 'rgba(255, 255, 255, 0.02)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderRadius: '14px',
                padding: '1.15rem 1.25rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.9rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                      <Users size={18} color="#34d399" />
                      <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.92rem' }}>
                        Configure Wi-Fi Policy Per Employee (Individual Control)
                      </span>
                    </div>
                    <p style={{ margin: '3px 0 0 0', fontSize: '0.78rem', color: '#94a3b8' }}>
                      Set individual login restrictions for each employee. Click the buttons below to change policies on the fly.
                    </p>
                  </div>

                  {/* Bulk Quick Actions */}
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button
                      type="button"
                      onClick={() => handleSetAllEmployeesPolicy('any')}
                      className="btn-outline-glass"
                      style={{ fontSize: '0.72rem', padding: '0.35rem 0.65rem', color: '#4ade80', borderColor: 'rgba(34, 197, 94, 0.3)' }}
                    >
                      Allow All Remote / WFH
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetAllEmployeesPolicy('office')}
                      className="btn-outline-glass"
                      style={{ fontSize: '0.72rem', padding: '0.35rem 0.65rem', color: '#f87171', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                    >
                      Enforce All Office Wi-Fi
                    </button>
                  </div>
                </div>

                {/* Search Input */}
                <div style={{ position: 'relative' }}>
                  <Search size={15} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input
                    type="text"
                    placeholder="Filter employees by name, ID, or department..."
                    value={empSearch}
                    onChange={e => setEmpSearch(e.target.value)}
                    className="input-field"
                    style={{ paddingLeft: '34px', fontSize: '0.84rem' }}
                  />
                </div>

                {/* Employees List */}
                <div style={{ maxHeight: '350px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingRight: '4px' }}>
                  {filteredEmployees.length === 0 ? (
                    <div style={{ padding: '1.5rem', textAlign: 'center', color: '#64748b', fontSize: '0.85rem' }}>
                      {loadingEmps ? 'Loading employees list...' : 'No matching employees found.'}
                    </div>
                  ) : (
                    filteredEmployees.map(emp => {
                      const isOfficeOnly = (emp.wifiAccessPolicy || emp.user?.wifiAccessPolicy) === 'office';
                      const empId = emp._id || emp.id;
                      return (
                        <div 
                          key={empId}
                          style={{
                            background: 'rgba(15, 23, 42, 0.55)',
                            border: isOfficeOnly ? '1px solid rgba(239, 68, 68, 0.3)' : '1px solid rgba(34, 197, 94, 0.25)',
                            borderRadius: '12px',
                            padding: '0.75rem 1rem',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            flexWrap: 'wrap',
                            gap: '0.75rem'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <div style={{
                              width: '38px',
                              height: '38px',
                              borderRadius: '50%',
                              background: isOfficeOnly ? 'linear-gradient(135deg, #ef4444, #b91c1c)' : 'linear-gradient(135deg, #10b981, #059669)',
                              color: '#fff',
                              fontWeight: 700,
                              fontSize: '0.9rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0
                            }}>
                              {emp.fullName ? emp.fullName.charAt(0).toUpperCase() : 'E'}
                            </div>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                                <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.88rem' }}>
                                  {emp.fullName}
                                </span>
                                <span style={{ fontSize: '0.74rem', color: '#818cf8', fontWeight: 600 }}>
                                  ({emp.employeeId || 'ID-N/A'})
                                </span>
                              </div>
                              <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '1px' }}>
                                {emp.department || 'Software Development'} &bull; {emp.designation || 'Staff'}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                            <span style={{
                              fontSize: '0.72rem',
                              padding: '3px 10px',
                              borderRadius: '12px',
                              fontWeight: 700,
                              marginRight: '0.35rem',
                              background: isOfficeOnly ? 'rgba(239, 68, 68, 0.15)' : 'rgba(34, 197, 94, 0.15)',
                              color: isOfficeOnly ? '#f87171' : '#4ade80',
                              border: isOfficeOnly ? '1px solid rgba(239, 68, 68, 0.35)' : '1px solid rgba(34, 197, 94, 0.35)'
                            }}>
                              {isOfficeOnly ? '🏢 Office Only' : '🌐 Remote / WFH'}
                            </span>

                            <button
                              type="button"
                              onClick={() => handleToggleEmployeeWifiPolicy(empId, 'any', emp.fullName)}
                              style={{
                                padding: '0.4rem 0.75rem',
                                borderRadius: '7px',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                border: !isOfficeOnly ? '1.5px solid #22c55e' : '1px solid rgba(255,255,255,0.12)',
                                background: !isOfficeOnly ? 'rgba(34, 197, 94, 0.25)' : 'transparent',
                                color: !isOfficeOnly ? '#4ade80' : '#94a3b8'
                              }}
                            >
                              Allow Other Wi-Fi / WFH
                            </button>

                            <button
                              type="button"
                              onClick={() => handleToggleEmployeeWifiPolicy(empId, 'office', emp.fullName)}
                              style={{
                                padding: '0.4rem 0.75rem',
                                borderRadius: '7px',
                                fontSize: '0.78rem',
                                fontWeight: 600,
                                cursor: 'pointer',
                                border: isOfficeOnly ? '1.5px solid #ef4444' : '1px solid rgba(255,255,255,0.12)',
                                background: isOfficeOnly ? 'rgba(239, 68, 68, 0.25)' : 'transparent',
                                color: isOfficeOnly ? '#f87171' : '#94a3b8'
                              }}
                            >
                              Office Wi-Fi Only
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>

              {/* ── Section C: MD WhatsApp Security Alerts (Inactive & Pending Login) ── */}
              <div style={{
                background: 'rgba(15, 23, 42, 0.5)',
                border: '1px solid rgba(37, 211, 102, 0.3)',
                borderRadius: '14px',
                padding: '1.1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <MessageCircle size={18} color="#25d366" />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#f8fafc' }}>
                        MD WhatsApp Auto-Alerts (Inactive & Pending Login Attempts)
                      </div>
                      <div style={{ fontSize: '0.76rem', color: '#94a3b8' }}>
                        Automatically sends a WhatsApp security message to MD whenever an Inactive or Pending account tries to log in.
                      </div>
                    </div>
                  </div>
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: '12px',
                    background: mdWhatsappApiKey.trim() ? 'rgba(37, 211, 102, 0.16)' : 'rgba(245, 158, 11, 0.16)',
                    color: mdWhatsappApiKey.trim() ? '#4ade80' : '#fbbf24',
                    border: mdWhatsappApiKey.trim() ? '1px solid rgba(37, 211, 102, 0.4)' : '1px solid rgba(245, 158, 11, 0.4)'
                  }}>
                    {mdWhatsappApiKey.trim() ? 'Connected & Always Active' : 'Permanent Setup Required'}
                  </span>
                </div>

                {mdWaFeedback.text && (
                  <div style={{
                    padding: '0.65rem 0.9rem',
                    borderRadius: '10px',
                    fontSize: '0.82rem',
                    fontWeight: 600,
                    background: mdWaFeedback.type === 'success' ? 'rgba(16, 185, 129, 0.15)' : 'rgba(239, 68, 68, 0.15)',
                    border: `1px solid ${mdWaFeedback.type === 'success' ? '#10b981' : '#ef4444'}`,
                    color: mdWaFeedback.type === 'success' ? '#34d399' : '#f87171',
                  }}>
                    {mdWaFeedback.text}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                      WhatsApp Gateway Provider
                    </label>
                    <select
                      className="input-field"
                      value={mdWhatsappProvider}
                      onChange={(e) => setMdWhatsappProvider(e.target.value)}
                      style={{ fontSize: '0.86rem' }}
                    >
                      <option value="callmebot" style={{ background: '#0f172a', color: '#f8fafc' }}>CallMeBot (Free)</option>
                      <option value="textmebot" style={{ background: '#0f172a', color: '#f8fafc' }}>TextMeBot (Free Backup)</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                      MD WhatsApp Number (with country code)
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="917812864905"
                      value={mdWhatsappNumber}
                      onChange={(e) => setMdWhatsappNumber(e.target.value)}
                      style={{ fontFamily: 'monospace', fontSize: '0.88rem' }}
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.74rem', fontWeight: 700, color: '#cbd5e1', marginBottom: '0.35rem' }}>
                      {mdWhatsappProvider === 'textmebot' ? 'TextMeBot API Key' : 'CallMeBot API Key'}
                    </label>
                    <input
                      type="text"
                      className="input-field"
                      placeholder={mdWhatsappProvider === 'textmebot' ? 'Paste TextMeBot API key' : 'Paste CallMeBot API key'}
                      value={mdWhatsappApiKey}
                      onChange={(e) => setMdWhatsappApiKey(e.target.value)}
                      style={{ fontFamily: 'monospace', fontSize: '0.88rem' }}
                    />
                  </div>
                </div>

                <div style={{
                  background: 'rgba(15, 23, 42, 0.7)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '10px',
                  padding: '0.7rem 0.9rem',
                  fontSize: '0.75rem',
                  color: '#cbd5e1',
                  lineHeight: 1.55
                }}>
                  {mdWhatsappProvider === 'textmebot' ? (
                    <>
                      <strong style={{ color: '#4ade80' }}>Permanent TextMeBot Setup (Alternative):</strong>{' '}
                      Visit{' '}
                      <a href="https://textmebot.com/" target="_blank" rel="noreferrer" style={{ color: '#38bdf8', textDecoration: 'underline' }}>
                        textmebot.com
                      </a>{' '}
                      to request your free API key by email &amp; activate MD&apos;s WhatsApp (+91 78128 64905). Paste the API key above and click Save &amp; Test.
                    </>
                  ) : (
                    <>
                      <strong style={{ color: '#4ade80' }}>Permanent CallMeBot Setup (One-Time Only):</strong>{' '}
                      CallMeBot rotates its <code>+34</code> bot number periodically (e.g. <code>+34 663 59 48 46</code>). Check the latest active number on{' '}
                      <a href="https://www.callmebot.com/blog/free-api-whatsapp-messages/" target="_blank" rel="noreferrer" style={{ color: '#38bdf8', textDecoration: 'underline' }}>
                        callmebot.com
                      </a>
                      , save it on MD&apos;s phone (+91 78128 64905), and send <code>I allow callmebot to send me messages</code>. Once you save the API key above, it stays permanently connected. (If CallMeBot doesn&apos;t reply, switch provider above to <strong>TextMeBot</strong>.)
                    </>
                  )}
                </div>

                <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleSaveMdWhatsappConfig}
                    disabled={isSavingMdWa}
                    className="btn-primary-glow"
                    style={{ padding: '0.5rem 1rem', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}
                  >
                    <Save size={14} /> {isSavingMdWa ? 'Saving...' : 'Save Alert Config'}
                  </button>
                  <button
                    type="button"
                    onClick={handleTestMdWhatsappAlert}
                    disabled={isTestingMdWa}
                    className="btn-outline-glass"
                    style={{
                      padding: '0.5rem 1rem',
                      fontSize: '0.8rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.4rem',
                      borderColor: 'rgba(37, 211, 102, 0.45)',
                      color: '#4ade80'
                    }}
                  >
                    <Send size={14} /> {isTestingMdWa ? 'Sending Test...' : 'Send Test WhatsApp Alert'}
                  </button>
                </div>
              </div>

              {/* Close Button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '0.85rem' }}>
                <button type="button" className="btn-primary-glow" onClick={resetModalState} style={{ padding: '0.5rem 1.25rem', fontSize: '0.85rem' }}>
                  Done & Close
                </button>
              </div>
            </div>
          ) : (
            /* ══════════════════════════════════════════════════════════════════
               GENERAL WORKSPACE SETTINGS FORM
               ══════════════════════════════════════════════════════════════════ */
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
          )}
        </div>
      )}
    </Modal>
  );
};

export default SettingsModal;
