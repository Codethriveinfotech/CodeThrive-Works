import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, CheckCircle } from 'lucide-react';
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
    <div className="auth-page" style={{ margin: '2rem 0' }}>
      <div className="auth-card card" style={{ maxWidth: '640px', padding: '2.5rem' }}>
        <div className="auth-logo-circle" style={{ width: '65px', height: '65px', borderRadius: '16px', overflow: 'hidden', border: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem auto' }}>
          <img src="/logo.png" alt="CodeThrive Infotech Logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>
        <div className="auth-header">
          <h2>New Employee Registration</h2>
          <p>Please register to create your account.</p>
        </div>

        {error && <div className="auth-error-msg">{error}</div>}
        {success && (
          <div className="auth-error-msg" style={{ background: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', borderColor: 'rgba(16, 185, 129, 0.3)' }}>
            <CheckCircle size={18} style={{ marginRight: '0.5rem', flexShrink: 0 }} />
            {success}
          </div>
        )}

        <form onSubmit={handleRegister} className="auth-form registration-grid">
          
          <div className="form-group full-width">
            <label>Full Name *</label>
            <input 
              type="text" 
              name="fullName" 
              placeholder=""
              value={formData.fullName} 
              onChange={handleChange} 
              className="input-field" 
              required 
            />
          </div>
          
          <div className="form-group full-width">
            <label>Employee ID *</label>
            <input 
              type="text" 
              name="employeeId" 
              placeholder=""
              value={formData.employeeId} 
              onChange={handleChange} 
              className="input-field" 
              required 
            />
          </div>

          <div className="form-group full-width">
            <label>Department *</label>
            <input 
              type="text" 
              name="department" 
              placeholder="" 
              value={formData.department} 
              onChange={handleChange} 
              className="input-field" 
              required 
            />
          </div>

          <div className="form-group full-width">
            <label>Designation *</label>
            <input 
              type="text" 
              name="designation" 
              placeholder="" 
              value={formData.designation} 
              onChange={handleChange} 
              className="input-field" 
              required 
            />
          </div>
          
          <div className="form-group full-width">
            <label>Email ID *</label>
            <input 
              type="email" 
              name="emailId" 
              placeholder=""
              value={formData.emailId} 
              onChange={handleChange} 
              className="input-field" 
              required 
            />
          </div>
          
          <div className="form-group full-width">
            <label>Phone Number *</label>
            <input 
              type="tel" 
              name="phoneNumber" 
              placeholder=""
              value={formData.phoneNumber} 
              onChange={handleChange} 
              className="input-field" 
              required 
            />
          </div>

          <div className="form-group half-width">
            <label>Create Password *</label>
            <div className="password-input-wrapper">
              <input 
                type={showPassword ? 'text' : 'password'} 
                name="password" 
                placeholder=""
                value={formData.password} 
                onChange={handleChange} 
                onFocus={() => setPasswordError('')}
                className="input-field" 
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
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {passwordError && (
              <div className="password-field-warning">
                <AlertCircle size={14} style={{ marginTop: '2px', flexShrink: 0 }} />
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
            <label>Confirm Password *</label>
            <div className="password-input-wrapper">
              <input 
                type={showConfirmPassword ? 'text' : 'password'} 
                name="confirmPassword" 
                placeholder=""
                value={formData.confirmPassword} 
                onChange={handleChange} 
                className="input-field" 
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
                {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {formData.confirmPassword && (
              <div style={{ marginTop: '0.35rem', fontSize: '0.75rem', fontWeight: 500 }}>
                {formData.password === formData.confirmPassword ? (
                  <span style={{ color: '#34d399' }}>✓ Passwords match</span>
                ) : (
                  <span style={{ color: '#f87171' }}>✗ Passwords do not match</span>
                )}
              </div>
            )}
          </div>
          
          <button type="submit" className="btn btn-primary w-100 full-width" disabled={isLoading || success} style={{ padding: '1rem', marginTop: '1.5rem', fontSize: '1rem' }}>
            {isLoading ? 'Registering...' : 'Register'}
          </button>
          
        </form>

        <div className="auth-footer" style={{ marginTop: '2rem' }}>
          <p>Already have an account? <Link to="/employee/login">Sign In</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Register;
