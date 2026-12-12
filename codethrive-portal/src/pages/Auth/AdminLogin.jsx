import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, ShieldCheck, Mail, Lock, ArrowRight, ArrowLeft, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import LoginGreetingSplash from '../../components/LoginGreetingSplash';
import { prefetchAdminRoutes } from '../../utils/fastCache';
import './Auth.css';

const AdminLogin = () => {
  const navigate = useNavigate();
  const { adminLogin } = useAuth();
  
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [greetingSplashData, setGreetingSplashData] = useState(null);

  // Preload admin pages into memory during idle time for instant, zero-delay navigation
  useEffect(() => {
    prefetchAdminRoutes();
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    
    if (!formData.email.trim()) {
      setError('Admin Email is required');
      return;
    }
    if (!formData.password) {
      setError('Password is required');
      return;
    }

    setIsLoading(true);
    const result = await adminLogin(formData.email, formData.password);

    if (result.success) {
      const userObj = result.user;
      const adminTrackingKey = `cti_has_logged_in_${userObj?.id || formData.email.trim()}`;
      const isFirst = Boolean(userObj?.isFirstLogin || !localStorage.getItem(adminTrackingKey));

      try {
        localStorage.setItem(adminTrackingKey, 'true');
      } catch (err) {}

      // Keep isLoading true and activate greeting splash
      setGreetingSplashData({
        user: userObj,
        isFirstLogin: isFirst
      });
    } else {
      setIsLoading(false);
      setError(result.message || 'Login failed.');
    }
  };

  return (
    <div className="auth-page login-page">
      {greetingSplashData && (
        <LoginGreetingSplash 
          user={greetingSplashData.user}
          isAdmin={true}
          isFirstLogin={false}
          customRedirectText="Entering CodeThrive Infotech Workspace..."
          onFinish={() => navigate('/admin/employees')}
        />
      )}
      {!greetingSplashData && (
        <div className="auth-card login-card admin-login-card">
          <div className="login-card-header">
            <div className="reset-icon-badge admin-shield-badge">
              <ShieldCheck size={28} color="#60a5fa" />
            </div>
            <h2>Admin Portal</h2>
            <p>Secure executive access for CodeThrive Infotech Administrators.</p>
          </div>

          {error && (
            <div className="auth-error-msg register-alert">
              <AlertCircle size={16} style={{ marginRight: '0.5rem', flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="auth-form login-form">
            <div className="form-group">
              <label htmlFor="admin-email">Admin Email</label>
              <div className="reg-input-wrap">
                <Mail size={16} className="reg-input-icon" />
                <input
                  id="admin-email"
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={`input-field reg-input ${error && !formData.email ? 'input-error' : ''}`}
                  placeholder="Enter admin email address"
                />
              </div>
            </div>

            <div className="form-group relative-group">
              <label htmlFor="admin-password">Password</label>
              <div className="password-input-wrapper reg-input-wrap">
                <Lock size={16} className="reg-input-icon" />
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  className={`input-field reg-input reg-input--pwd ${error && !formData.password ? 'input-error' : ''}`}
                  placeholder="Enter admin password"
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

            <button
              type="submit"
              className="btn btn-primary reg-submit-btn login-submit-btn"
              disabled={isLoading}
            >
              <span>{isLoading ? 'Authenticating...' : 'Secure Login'}</span>
              {!isLoading && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="login-footer">
            <Link to="/employee/login" className="reset-login-link">
              <ArrowLeft size={16} /> Back to Employee Portal
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminLogin;
