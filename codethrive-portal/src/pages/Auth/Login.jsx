import { useState, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, WifiOff, BadgeCheck, Lock, ArrowRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import LoginGreetingSplash from '../../components/LoginGreetingSplash';
import './Auth.css';

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({ employeeId: '', password: '' });
  const [error, setError] = useState('');
  const [isWifiError, setIsWifiError] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [greetingSplashData, setGreetingSplashData] = useState(null);
  const lastLogoTapRef = useRef(0);

  const handleLogoTouchEnd = (e) => {
    const now = Date.now();
    if (now - lastLogoTapRef.current < 350) {
      e.preventDefault();
      navigate('/admin/login');
    }
    lastLogoTapRef.current = now;
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError('');
    setIsWifiError(false);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setIsWifiError(false);
    
    if (!formData.employeeId.trim()) {
      setError('Employee ID is required');
      return;
    }
    if (!formData.password) {
      setError('Password is required');
      return;
    }

    setIsLoading(true);
    const result = await login(formData.employeeId, formData.password);
    setIsLoading(false);

    if (result.success) {
      const userObj = result.user;
      const empIdClean = (userObj?.employeeId || formData.employeeId.trim()).toUpperCase();
      const newRegKey = `cti_newly_registered_${empIdClean}`;

      // Welcome To CTI is ONLY for newly registered users on their first login
      const isNewRegistered = Boolean(
        localStorage.getItem(newRegKey) === 'true' || 
        userObj?.isNewRegisteredUser
      );

      if (isNewRegistered) {
        try {
          localStorage.removeItem(newRegKey);
          sessionStorage.setItem('cti_just_first_login', 'true');
        } catch (err) {}
      } else {
        try {
          sessionStorage.removeItem('cti_just_first_login');
        } catch (err) {}
      }

      // Trigger animated greeting splash: "Welcome To CTI" if new user, or Good Morning/Afternoon/Evening if existing user
      setGreetingSplashData({
        user: userObj,
        isFirstLogin: isNewRegistered
      });
    } else {
      setIsLoading(false);
      if (result.wifiRestricted) {
        setIsWifiError(true);
        setError(result.message || '🔒 CodeThrive Infotech Office Wi-Fi connect panuga. Office Wi-Fi connect panna mattum thaan Employee Portal login aagum.');
      } else if (result.notRegistered) {
        setIsWifiError(false);
        setError('No registered account found! You need to register first. Redirecting to Registration page...');
        setTimeout(() => {
          navigate('/employee/register');
        }, 1800);
      } else {
        setIsWifiError(false);
        setError(result.message || 'Login failed.');
      }
    }
  };

  return (
    <div className="auth-page login-page">
      {greetingSplashData && (
        <LoginGreetingSplash 
          user={greetingSplashData.user}
          isFirstLogin={greetingSplashData.isFirstLogin}
          onFinish={() => navigate('/employee/dashboard')}
        />
      )}
      {!greetingSplashData && (
        <div className="auth-card login-card">
          <div className="login-card-header">
            <div
              className="register-logo-badge login-logo-badge"
              onDoubleClick={() => navigate('/admin/login')}
              onTouchEnd={handleLogoTouchEnd}
              style={{ userSelect: 'none', touchAction: 'manipulation' }}
            >
              <img src="/logo.png" alt="CodeThrive Infotech Logo" draggable={false} />
            </div>
            <h2>CodeThrive Infotech</h2>
            <p>Welcome back! Sign in to access your portal.</p>
          </div>

          {error && (
            <div
              className={`auth-error-msg login-alert ${isWifiError ? 'login-alert--wifi' : ''}`}
            >
              <div className="login-alert-row">
                {isWifiError ? (
                  <WifiOff size={18} color="#f87171" style={{ flexShrink: 0 }} />
                ) : (
                  <AlertCircle size={17} color="#f87171" style={{ flexShrink: 0 }} />
                )}
                <span>{error}</span>
              </div>
              {!isWifiError && (
                <button
                  type="button"
                  className="login-alert-cta"
                  onClick={() => navigate('/employee/register')}
                >
                  Go to Registration Page
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleLogin} className="auth-form login-form" autoComplete="off">
            <div className="form-group">
              <label htmlFor="login-employee-id">Employee ID</label>
              <div className="reg-input-wrap">
                <BadgeCheck size={16} className="reg-input-icon" />
                <input
                  id="login-employee-id"
                  type="text"
                  name="employeeId"
                  autoComplete="off"
                  value={formData.employeeId}
                  onChange={handleChange}
                  className={`input-field reg-input ${error && !formData.employeeId ? 'input-error' : ''}`}
                  placeholder="Enter your Employee ID"
                />
              </div>
            </div>

            <div className="form-group relative-group">
              <label htmlFor="login-password">Password</label>
              <div className="password-input-wrapper reg-input-wrap">
                <Lock size={16} className="reg-input-icon" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  className={`input-field reg-input reg-input--pwd ${error && !formData.password ? 'input-error' : ''}`}
                  placeholder="Enter your password"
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
              <div className="login-forgot-row">
                <Link to="/employee/forgot-password" className="login-forgot-link">
                  Forgot Password?
                </Link>
              </div>
            </div>

            <button type="submit" className="btn btn-primary reg-submit-btn login-submit-btn" disabled={isLoading}>
              <span>{isLoading ? 'Signing In...' : 'Sign In'}</span>
              {!isLoading && <ArrowRight size={17} />}
            </button>
          </form>

          <div className="login-footer">
            <p className="login-register-line">
              New to CodeThrive Infotech? <Link to="/employee/register">Register here</Link>
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
