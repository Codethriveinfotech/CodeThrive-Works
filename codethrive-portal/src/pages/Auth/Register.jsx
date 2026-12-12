import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle,
  User,
  BadgeCheck,
  Building2,
  Briefcase,
  Mail,
  Phone,
  Lock,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Auth.css';

const Register = () => {
  const navigate = useNavigate();
  const { registerEmployee } = useAuth();
  
  const [formData, setFormData] = useState({
    fullName: '',
    employeeId: '',
    department: '',
    designation: '',
    emailId: '',
    phoneNumber: '',
    password: '',
    confirmPassword: ''
  });
  
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [success, setSuccess] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
    if (e.target.name === 'password') {
      setPasswordError('');
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setPasswordError('');
    
    if (
      !formData.fullName.trim() || 
      !formData.employeeId.trim() || 
      !formData.department.trim() || 
      !formData.designation.trim() || 
      !formData.emailId.trim() || 
      !formData.phoneNumber.trim() || 
      !formData.password || 
      !formData.confirmPassword
    ) {
      setError('All mandatory fields must be filled.');
      return;
    }

    const pwd = formData.password;
    const hasMinLen = pwd.length >= 8;
    const hasLower = /[a-z]/.test(pwd);
    const hasUpper = /[A-Z]/.test(pwd);
    const hasNumber = /\d/.test(pwd);
    const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd);

    if (!hasMinLen || !hasLower || !hasUpper || !hasNumber || !hasSpecial) {
      setPasswordError('Password must be at least 8 characters and include uppercase, lowercase, numbers, and symbols (@$!%*?&#).');
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setError('Password and Confirm Password must match.');
      return;
    }

    setIsLoading(true);
    const result = await registerEmployee({
      ...formData,
      role: formData.designation.trim()
    });
    setIsLoading(false);

    if (result.success) {
      setSuccess(result.message);
      try {
        const empIdUpper = formData.employeeId.trim().toUpperCase();
        localStorage.setItem(`cti_newly_registered_${empIdUpper}`, 'true');
      } catch (err) {}
      setTimeout(() => navigate('/employee/login'), result.pendingApproval ? 4000 : 2500);
    } else {
      const msg = result.message || 'Registration failed. Please check your details and try again.';
      if (msg.toLowerCase().includes('password')) {
        setPasswordError(msg);
      } else {
        setError(msg);
      }
    }
  };

  return (
    <div className="auth-page register-page">
      <div className="auth-card register-card">
        <div className="register-card-header">
          <div className="register-logo-badge">
            <img src="/logo.png" alt="CodeThrive Infotech Logo" />
          </div>
          <div className="register-title-block">
            <span className="register-company-pill">CodeThrive Infotech</span>
            <h2>New Employee Registration</h2>
            <p>Enter your official details to create your portal account.</p>
          </div>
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

        <form onSubmit={handleRegister} className="auth-form registration-grid register-form-grid" autoComplete="off">
          <div className="form-group half-width">
            <label htmlFor="reg-full-name">Full Name <span className="req-star">*</span></label>
            <div className="reg-input-wrap">
              <User size={15} className="reg-input-icon" />
              <input
                id="reg-full-name"
                type="text"
                name="fullName"
                autoComplete="name"
                placeholder="Full Name"
                value={formData.fullName}
                onChange={handleChange}
                className="input-field reg-input"
                required
              />
            </div>
          </div>

          <div className="form-group half-width">
            <label htmlFor="reg-emp-id">Employee ID <span className="req-star">*</span></label>
            <div className="reg-input-wrap">
              <BadgeCheck size={15} className="reg-input-icon" />
              <input
                id="reg-emp-id"
                type="text"
                name="employeeId"
                autoComplete="off"
                placeholder="e.g. CTI-2026-001"
                value={formData.employeeId}
                onChange={handleChange}
                className="input-field reg-input"
                required
              />
            </div>
          </div>

          <div className="form-group half-width">
            <label htmlFor="reg-department">Department <span className="req-star">*</span></label>
            <div className="reg-input-wrap">
              <Building2 size={15} className="reg-input-icon" />
              <input
                id="reg-department"
                type="text"
                name="department"
                autoComplete="organization"
                placeholder="e.g. Engineering"
                value={formData.department}
                onChange={handleChange}
                className="input-field reg-input"
                required
              />
            </div>
          </div>

          <div className="form-group half-width">
            <label htmlFor="reg-designation">Designation <span className="req-star">*</span></label>
            <div className="reg-input-wrap">
              <Briefcase size={15} className="reg-input-icon" />
              <input
                id="reg-designation"
                type="text"
                name="designation"
                autoComplete="organization-title"
                placeholder="e.g. Software Developer"
                value={formData.designation}
                onChange={handleChange}
                className="input-field reg-input"
                required
              />
            </div>
          </div>

          <div className="form-group half-width">
            <label htmlFor="reg-email">Email ID <span className="req-star">*</span></label>
            <div className="reg-input-wrap">
              <Mail size={15} className="reg-input-icon" />
              <input
                id="reg-email"
                type="email"
                name="emailId"
                autoComplete="email"
                placeholder="name@codethrive.com"
                value={formData.emailId}
                onChange={handleChange}
                className="input-field reg-input"
                required
              />
            </div>
          </div>

          <div className="form-group half-width">
            <label htmlFor="reg-phone">Phone Number <span className="req-star">*</span></label>
            <div className="reg-input-wrap">
              <Phone size={15} className="reg-input-icon" />
              <input
                id="reg-phone"
                type="tel"
                name="phoneNumber"
                autoComplete="tel"
                placeholder="+91 98765 43210"
                value={formData.phoneNumber}
                onChange={handleChange}
                className="input-field reg-input"
                required
              />
            </div>
          </div>

          <div className="form-group half-width">
            <label htmlFor="reg-password">Create Password <span className="req-star">*</span></label>
            <div className="password-input-wrapper reg-input-wrap">
              <Lock size={15} className="reg-input-icon" />
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="new-password"
                placeholder="Min. 8 chars + symbol"
                value={formData.password}
                onChange={handleChange}
                onFocus={() => setPasswordError('')}
                className="input-field reg-input reg-input--pwd"
                required
              />
              <button
                type="button"
                className="pwd-toggle-btn"
                onClick={() => setShowPassword(!showPassword)}
                tabIndex="-1"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {passwordError && (
              <div className="password-field-warning">
                <AlertCircle size={13} style={{ marginTop: '2px', flexShrink: 0 }} />
                <span>
                  {passwordError.includes('(@$!%*?&#)') ? (
                    <>
                      {passwordError.replace('(@$!%*?&#)', '').trim()}{' '}
                      <span style={{ whiteSpace: 'nowrap' }}>(@$!%*?&#).</span>
                    </>
                  ) : (
                    passwordError
                  )}
                </span>
              </div>
            )}
          </div>

          <div className="form-group half-width">
            <label htmlFor="reg-confirm-password">Confirm Password <span className="req-star">*</span></label>
            <div className="password-input-wrapper reg-input-wrap">
              <ShieldCheck size={15} className="reg-input-icon" />
              <input
                id="reg-confirm-password"
                type={showConfirmPassword ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                placeholder="Re-enter password"
                value={formData.confirmPassword}
                onChange={handleChange}
                className="input-field reg-input reg-input--pwd"
                required
              />
              <button
                type="button"
                className="pwd-toggle-btn"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                tabIndex="-1"
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                title={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            {formData.confirmPassword && (
              <div className="reg-pwd-match" style={{ color: formData.password === formData.confirmPassword ? '#34d399' : '#f87171' }}>
                {formData.password === formData.confirmPassword ? '✓ Passwords match' : '✗ Passwords do not match'}
              </div>
            )}
          </div>

          <div className="full-width reg-submit-wrap">
            <button type="submit" className="btn btn-primary reg-submit-btn" disabled={isLoading || Boolean(success)}>
              <span>{isLoading ? 'Creating Account...' : 'Create Employee Account'}</span>
              {!isLoading && <ArrowRight size={16} />}
            </button>
          </div>
        </form>

        <div className="auth-footer register-footer">
          <p>Already have an account? <Link to="/employee/login">Sign In</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Register;
