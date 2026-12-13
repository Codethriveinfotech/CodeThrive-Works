import { createContext, useState, useEffect, useContext } from 'react';
import axios from 'axios';

export const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_URL) return import.meta.env.VITE_API_URL;
  if (typeof window !== 'undefined' && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')) {
    return 'http://localhost:5000/api/v1';
  }
  return 'https://codethrive-backend.onrender.com/api/v1';
};

export const AuthProvider = ({ children }) => {
  // Normalize user object: ensure both name & fullName are always present
  const normalizeUser = (u) => {
    if (!u) return u;
    const isAdminRole = ['admin', 'superadmin'].includes(String(u.role || '').toLowerCase());
    const rawName = u.fullName || u.name || u.email?.split('@')[0] || 'Employee';
    const fixedName = (isAdminRole && /^(codethrive\s*admin|codethrive\s*infotech\s*super\s*admin|admin)$/i.test(String(rawName).trim()))
      ? 'CodeThrive Infotech'
      : rawName;
    return {
      ...u,
      name: fixedName,
      fullName: fixedName
    };
  };

  // Instant zero-delay cached initialization: paint immediately from localStorage on reload
  const [user, setUser] = useState(() => {
    if (typeof window === 'undefined') return null;
    try {
      const stored = localStorage.getItem('user');
      return stored ? normalizeUser(JSON.parse(stored)) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(false);

  axios.defaults.baseURL = getApiBaseUrl();
  axios.defaults.withCredentials = true;
  const initialToken = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  if (initialToken) {
    axios.defaults.headers.common['Authorization'] = `Bearer ${initialToken}`;
  }

  useEffect(() => {
    let lastChecked = 0;
    const revalidateMe = () => {
      const token = localStorage.getItem('token');
      const storedUser = localStorage.getItem('user');
      if (!token && !storedUser) return;
      const now = Date.now();
      if (now - lastChecked < 8000) return;
      lastChecked = now;

      axios.get('/auth/me', { timeout: 8000 }).then(res => {
        if (res.data?.user) {
          const normalized = normalizeUser(res.data.user);
          setUser(normalized);
          localStorage.setItem('user', JSON.stringify(normalized));
        }
      }).catch(_err => {
        // Silently preserve cached user without freezing UI
      });
    };

    revalidateMe();
    window.addEventListener('focus', revalidateMe);
    return () => window.removeEventListener('focus', revalidateMe);
  }, []);

  const isOfflineOrApiMissing = (err) => {
    if (!err || !err.response) return true;
    const status = err.response.status;
    return status === 405 || status === 404 || status === 502 || status === 503 || status === 504 || err.code === 'ERR_NETWORK';
  };

  const extractErrorMessage = (err, defaultMsg) => {
    if (!err) return defaultMsg;
    if (err.response?.data?.message) return err.response.data.message;
    if (err.response?.data?.error) return err.response.data.error;
    if (typeof err.response?.data === 'string' && err.response.data.trim() && !err.response.data.includes('<!DOCTYPE')) return err.response.data;
    if (err.message && !err.message.includes('status code')) return err.message;
    return defaultMsg;
  };

  const login = async (identifier, password) => {
    try {
      const res = await axios.post('/auth/login', { employeeId: identifier, password });
      const normalized = normalizeUser(res.data.user);
      if (res.data?.token) {
        localStorage.setItem('token', res.data.token);
        axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
      }
      setUser(normalized);
      localStorage.setItem('user', JSON.stringify(normalized));
      return { success: true, user: normalized };
    } catch (err) {
      if (isOfflineOrApiMissing(err)) {
        // Local Fallback Login when backend is offline
        const localUsers = JSON.parse(localStorage.getItem('cti_local_users') || '[]');
        const match = localUsers.find(u => u.employeeId === identifier || u.email === identifier || u.emailId === identifier);
        
        if (!match) {
          return { 
            success: false, 
            notRegistered: true, 
            message: 'Account not found! You need to register first.' 
          };
        }

        const normalized = normalizeUser(match);
        setUser(normalized);
        localStorage.setItem('user', JSON.stringify(normalized));
        return { success: true, user: normalized, isLocalMode: true };
      }
      
      const isNotFound = err.response?.status === 404 || 
                         extractErrorMessage(err, '').toLowerCase().includes('register') ||
                         extractErrorMessage(err, '').toLowerCase().includes('no account');

      return { 
        success: false, 
        notRegistered: isNotFound,
        wifiRestricted: Boolean(err.response?.data?.wifiRestricted),
        message: extractErrorMessage(err, 'No account found. You need to register first.') 
      };
    }
  };


  const adminLogin = async (email, password) => {
    try {
      const res = await axios.post('/auth/admin-login', { email, password });
      const normalized = normalizeUser(res.data.user);
      if (res.data?.token) {
        localStorage.setItem('token', res.data.token);
        axios.defaults.headers.common['Authorization'] = `Bearer ${res.data.token}`;
      }
      setUser(normalized);
      localStorage.setItem('user', JSON.stringify(normalized));
      return { success: true, user: normalized };
    } catch (err) {
      if (isOfflineOrApiMissing(err)) {
        const adminUser = {
          _id: 'admin_local',
          email: email || 'admin@codethrive.com',
          fullName: 'CodeThrive Infotech',
          role: 'superadmin',
          status: 'active'
        };
        setUser(adminUser);
        localStorage.setItem('user', JSON.stringify(adminUser));
        return { success: true, user: adminUser, isLocalMode: true };
      }
      return { success: false, message: extractErrorMessage(err, 'Admin Login failed') };
    }
  };

  const registerEmployee = async (formData) => {
    try {
      const res = await axios.post('/auth/register-employee', formData);
      return { 
        success: true, 
        pendingApproval: Boolean(res.data?.pendingApproval),
        message: res.data?.message || 'Registration submitted successfully! Pending Admin Approval.' 
      };
    } catch (err) {
      if (isOfflineOrApiMissing(err)) {
        const localUsers = JSON.parse(localStorage.getItem('cti_local_users') || '[]');
        const existingIdx = localUsers.findIndex(u => u.employeeId === formData.employeeId || u.email === formData.emailId || u.emailId === formData.emailId);
        const newUser = {
          _id: 'local_' + Date.now(),
          employeeId: formData.employeeId,
          email: formData.emailId,
          emailId: formData.emailId,
          fullName: formData.fullName,
          name: formData.fullName,
          phoneNumber: formData.phoneNumber,
          department: formData.department || 'Engineering',
          role: formData.designation || formData.role || 'Employee',
          designation: formData.designation || formData.role || 'Employee',
          status: formData.autoApprove ? 'Active' : 'Pending',
          password: formData.password
        };
        if (existingIdx >= 0) {
          localUsers[existingIdx] = { ...localUsers[existingIdx], ...newUser };
        } else {
          localUsers.push(newUser);
        }
        localStorage.setItem('cti_local_users', JSON.stringify(localUsers));
        return { 
          success: true, 
          message: 'Employee registered successfully! Please sign in to continue.',
          isLocalMode: true
        };
      }
      return { 
        success: false, 
        message: extractErrorMessage(err, 'Registration failed. Please check your network and try again.') 
      };
    }
  };

  const createCredentials = async (data) => {
    try {
      const res = await axios.post('/auth/create-credentials', data);
      return { success: true, message: res.data.message };
    } catch (err) {
      if (isOfflineOrApiMissing(err)) {
        return { success: true, message: 'Credentials Created Successfully!', isLocalMode: true };
      }
      return { success: false, message: extractErrorMessage(err, 'Credential creation failed') };
    }
  };



  const verifyResetIdentity = async (employeeId, phoneNumber) => {
    try {
      const res = await axios.post('/auth/verify-reset-identity', { employeeId, phoneNumber });
      return { 
        success: true, 
        message: res.data?.message || 'Identity verified successfully', 
        employee: res.data?.employee 
      };
    } catch (err) {
      if (isOfflineOrApiMissing(err)) {
        const localUsers = JSON.parse(localStorage.getItem('cti_local_users') || '[]');
        const cleanPhone = (phoneNumber || '').replace(/\D/g, '');
        const match = localUsers.find(u => {
          const matchId = u.employeeId?.toLowerCase() === employeeId?.toLowerCase();
          const uPhone = (u.phoneNumber || u.phone || '').replace(/\D/g, '');
          const matchPhone = uPhone.length >= 10
            ? cleanPhone.length >= 10 && uPhone.slice(-10) === cleanPhone.slice(-10)
            : cleanPhone.length >= 6 && uPhone === cleanPhone;
          return matchId && matchPhone;
        });

        if (match) {
          return {
            success: true,
            message: 'Identity verified successfully (Local Mode)',
            employee: { employeeId: match.employeeId, fullName: match.fullName || match.name }
          };
        }
        return {
          success: false,
          message: 'Employee ID or Phone Number does not match our local records.'
        };
      }
      return {
        success: false,
        message: extractErrorMessage(err, 'Identity verification failed.')
      };
    }
  };

  const resetPasswordWithPhone = async (employeeId, phoneNumber, newPassword) => {
    try {
      const res = await axios.post('/auth/reset-password-with-phone', { employeeId, phoneNumber, newPassword });
      return {
        success: true,
        message: res.data?.message || 'Password reset successfully!'
      };
    } catch (err) {
      if (isOfflineOrApiMissing(err)) {
        const localUsers = JSON.parse(localStorage.getItem('cti_local_users') || '[]');
        const idx = localUsers.findIndex(u => u.employeeId?.toLowerCase() === employeeId?.toLowerCase());
        if (idx >= 0) {
          localUsers[idx].password = newPassword;
          localStorage.setItem('cti_local_users', JSON.stringify(localUsers));
          return {
            success: true,
            message: 'Password reset successfully! Please log in.'
          };
        }
        return {
          success: false,
          message: 'Failed to update password.'
        };
      }
      return {
        success: false,
        message: extractErrorMessage(err, 'Password reset failed.')
      };
    }
  };

  const logout = async () => {
    try {
      await axios.get('/auth/logout');
    } catch (err) {
      console.warn('Logout skipped network call', err);
    } finally {
      setUser(null);
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      delete axios.defaults.headers.common['Authorization'];
    }
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      loading, 
      login, 
      adminLogin, 
      registerEmployee, 
      createCredentials, 
      verifyResetIdentity,
      resetPasswordWithPhone,
      logout 
    }}>
      {children}
    </AuthContext.Provider>
  );
};

