import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  UserCheck,
  BadgeCheck,
  Phone,
  Lock,
  AlertCircle,
  CheckCircle
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Auth.css';

const ForgotPassword = () => {
  const navigate = useNavigate();
  const { verifyResetIdentity, resetPasswordWithPhone } = useAuth();

  const [step, setStep] = useState(1);
  const [employeeId, setEmployeeId] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [verifiedEmployee, setVerifiedEmployee] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Step 1: Verify Employee ID & Registered Mobile Number
  const handleVerify = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!employeeId.trim()) {
      setError('Please enter your Employee ID (e.g. CTI-2026-001)');
      return;
    }
    const digitsOnly = phoneNumber.replace(/\D/g, '');
    if (!digitsOnly || digitsOnly.length < 10) {
      setError('Please enter your valid 10-digit registered Mobile Number.');
      return;
    }

    setIsLoading(true);
    const result = await verifyResetIdentity(employeeId.trim(), phoneNumber.trim());
    setIsLoading(false);

    if (result.success) {
      setVerifiedEmployee(result.employee || { employeeId: employeeId.trim(), fullName: 'Employee' });
      setStep(2);
      setSuccess('Registered mobile verified! You can now set your new password.');
    } else {
      setError(result.message || 'Entered mobile number does not match the registered mobile number.');
    }
  };

  // Step 2: Reset Password
  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!newPassword) {
      setError('Please enter a new password');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please re-enter.');
      return;
    }

    setIsLoading(true);
    const result = await resetPasswordWithPhone(employeeId.trim(), phoneNumber.trim(), newPassword);
    setIsLoading(false);

    if (result.success) {
      setSuccess('Password updated successfully! Redirecting to login page...');
      setTimeout(() => {
        navigate('/employee/login');
      }, 2000);
    } else {
      setError(result.message || 'Failed to reset password. Please try again.');
    }
  };

  return (
    <div className="auth-page login-page">
      <div className="auth-card login-card reset-card">
        <div className="login-card-header reset-card-header">
          <div className={`reset-icon-badge ${step === 2 ? 'reset-icon-badge--verified' : ''}`}>
            {step === 1 ? (
              <ShieldCheck size={28} color="#60a5fa" />
            ) : (
              <KeyRound size={28} color="#34d399" />
            )}
          </div>
          <span className="reset-step-pill">
            {step === 1 ? 'Step 1 of 2 • Mobile Verification' : 'Step 2 of 2 • New Password'}
          </span>
          <h2>{step === 1 ? 'Reset Password' : 'Set New Password'}</h2>
          <p>
            {step === 1
              ? 'Enter your Employee ID and the exact mobile number you registered with.'
              : 'Your mobile number is verified. Create your new password below.'}
          </p>
        </div>

        {error && (
          <div className="auth-error-msg register-alert">
            <AlertCircle size={16} style={{ marginRight: '0.5rem', flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="auth-error-msg register-alert register-alert--success">
            <CheckCircle size={16} style={{ marginRight: '0.5rem', flexShrink: 0 }} />
            <span>{success}</span>
          </div>
        )}

        {step === 1 ? (
          <form onSubmit={handleVerify} className="auth-form login-form" autoComplete="off">
            <div className="form-group">
              <label htmlFor="reset-employee-id">Employee ID <span className="req-star">*</span></label>
              <div className="reg-input-wrap">
                <BadgeCheck size={16} className="reg-input-icon" />
                <input
                  id="reset-employee-id"
                  type="text"
                  autoComplete="off"
                  className="input-field reg-input"
                  placeholder="Enter your Employee ID"
                  value={employeeId}
                  onChange={(e) => {
                    setEmployeeId(e.target.value);
                    setError('');
                  }}
                  required
                  autoFocus
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="reset-phone">Registered Mobile Number <span className="req-star">*</span></label>
              <div className="reg-input-wrap">
                <Phone size={16} className="reg-input-icon" />
                <input
                  id="reset-phone"
                  type="tel"
                  autoComplete="tel"
                  className="input-field reg-input"
                  placeholder="Enter registered mobile number"
                  value={phoneNumber}
                  onChange={(e) => {
                    setPhoneNumber(e.target.value);
                    setError('');
                  }}
                  required
                />
              </div>
              <span className="reset-helper-note">
                Only the mobile number used during registration can reset this password.
              </span>
            </div>

            <button
              type="submit"
              className="btn btn-primary reg-submit-btn login-submit-btn"
              disabled={isLoading}
            >
              <span>{isLoading ? 'Verifying...' : 'Verify Mobile & Proceed'}</span>
              {!isLoading && <ArrowRight size={17} />}
            </button>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="auth-form login-form" autoComplete="off">
            {verifiedEmployee && (
              <div className="reset-verified-banner">
                <UserCheck size={19} color="#60a5fa" style={{ flexShrink: 0 }} />
                <div>
                  <span className="reset-verified-sub">Verified Account</span>
                  <strong>
                    {verifiedEmployee.fullName} ({verifiedEmployee.employeeId || employeeId})
                  </strong>
                </div>
              </div>
            )}

            <div className="form-group relative-group">
              <label htmlFor="reset-new-password">New Password <span className="req-star">*</span></label>
              <div className="password-input-wrapper reg-input-wrap">
                <Lock size={16} className="reg-input-icon" />
                <input
                  id="reset-new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="input-field reg-input reg-input--pwd"
                  placeholder="Enter new password (min. 6 chars)"
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value);
                    setError('');
                  }}
                  required
                  autoFocus
                />
                <button
                  type="button"
                  className="pwd-toggle-btn"
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex="-1"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="form-group relative-group">
              <label htmlFor="reset-confirm-password">Confirm New Password <span className="req-star">*</span></label>
              <div className="password-input-wrapper reg-input-wrap">
                <ShieldCheck size={16} className="reg-input-icon" />
                <input
                  id="reset-confirm-password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  className="input-field reg-input reg-input--pwd"
                  placeholder="Re-enter new password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setError('');
                  }}
                  required
                />
                <button
                  type="button"
                  className="pwd-toggle-btn"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  tabIndex="-1"
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {confirmPassword && (
                <div className="reg-pwd-match" style={{ color: newPassword === confirmPassword ? '#34d399' : '#f87171' }}>
                  {newPassword === confirmPassword ? '✓ Passwords match' : '✗ Passwords do not match'}
                </div>
              )}
            </div>

            <button
              type="submit"
              className="btn btn-primary reg-submit-btn login-submit-btn"
              disabled={isLoading || Boolean(success && success.includes('updated successfully'))}
            >
              <span>{isLoading ? 'Updating Password...' : 'Save New Password'}</span>
              {!isLoading && <ArrowRight size={17} />}
            </button>

            <button
              type="button"
              className="reset-back-step-btn"
              onClick={() => {
                setStep(1);
                setNewPassword('');
                setConfirmPassword('');
                setError('');
                setSuccess('');
              }}
            >
              Change Employee ID / Mobile
            </button>
          </form>
        )}

        <div className="login-footer">
          <Link to="/employee/login" className="reset-login-link">
            <ArrowLeft size={16} /> Back to Sign In
          </Link>
        </div>
      </div>
    </div>
  );
};

export default ForgotPassword;
