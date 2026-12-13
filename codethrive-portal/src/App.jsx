import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Sidebar from './components/Sidebar';
import Topbar from './components/Topbar';
import AdminSidebar from './components/AdminSidebar';
import AdminTopbar from './components/AdminTopbar';
import SplashScreen from './components/SplashScreen';
import PageTransition from './components/PageTransition';
import TeamsCallWidget from './components/TeamsCallWidget';
import ScrollToTop from './components/ScrollToTop';
import PortalAlertHost from './components/common/PortalAlertHost';
import { prefetchEmployeeRoutes, prefetchAdminRoutes } from './utils/fastCache';
import { ShieldAlert, Lock } from 'lucide-react';
import './App.css';

import Login from './pages/Auth/Login';
import AdminLogin from './pages/Auth/AdminLogin';
import Register from './pages/Auth/Register';
import ForgotPassword from './pages/Auth/ForgotPassword';
import CreateCredentials from './pages/Auth/CreateCredentials';

const isChunkLoadError = (err) => {
  const msg = String(err?.message || err || '');
  return (
    msg.includes('Failed to fetch dynamically imported module') ||
    msg.includes('Importing a module script failed') ||
    msg.includes('error loading dynamically imported module') ||
    msg.includes('Unable to preload CSS') ||
    msg.includes('ChunkLoadError')
  );
};

const cacheBustReload = () => {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set('v', String(Date.now()));
    window.location.replace(url.toString());
  } catch {
    window.location.reload();
  }
};

// Automatically recover from stale chunk 404s right after a fresh deployment
const lazyWithRetry = (importFn) =>
  lazy(async () => {
    try {
      const mod = await importFn();
      try { sessionStorage.removeItem('cti_chunk_retry'); } catch {}
      return mod;
    } catch (err) {
      if (isChunkLoadError(err) && typeof window !== 'undefined') {
        try {
          const lastRetry = Number(sessionStorage.getItem('cti_chunk_retry') || 0);
          if (Date.now() - lastRetry > 10000) {
            sessionStorage.setItem('cti_chunk_retry', String(Date.now()));
            cacheBustReload();
            return new Promise(() => {});
          }
        } catch {}
      }
      throw err;
    }
  });

// Lazy loading heavy inner portal pages for fast initial boot
const Dashboard = lazyWithRetry(() => import('./pages/Dashboard'));

const Attendance = lazyWithRetry(() => import('./pages/Attendance'));
const Timesheet = lazyWithRetry(() => import('./pages/Timesheet'));
const Team = lazyWithRetry(() => import('./pages/Team'));
const Projects = lazyWithRetry(() => import('./pages/Projects'));
const Payroll = lazyWithRetry(() => import('./pages/Payroll'));
const Performance = lazyWithRetry(() => import('./pages/Performance'));
const Admin = lazyWithRetry(() => import('./pages/Admin'));
const AdminTasks = lazyWithRetry(() => import('./pages/AdminTasks'));
const AdminReports = lazyWithRetry(() => import('./pages/AdminReports'));
const AdminPayroll = lazyWithRetry(() => import('./pages/AdminPayroll'));
const AdminDocuments = lazyWithRetry(() => import('./pages/AdminDocuments'));
const AdminAttendance = lazyWithRetry(() => import('./pages/AdminAttendance'));
const Employees = lazyWithRetry(() => import('./pages/Employees'));
const EmployeeDetail = lazyWithRetry(() => import('./pages/EmployeeDetail'));
const MyProfile = lazyWithRetry(() => import('./pages/MyProfile'));
const MyTasks = lazyWithRetry(() => import('./pages/MyTasks'));
const DailyReports = lazyWithRetry(() => import('./pages/DailyReports'));
const Meetings = lazyWithRetry(() => import('./pages/Meetings'));
const Leave = lazyWithRetry(() => import('./pages/Leave'));
const AdminLeave = lazyWithRetry(() => import('./pages/AdminLeave'));
const Documents = lazyWithRetry(() => import('./pages/Documents'));

const Toast = ({ message, show }) => {
  return (
    <div className={`toast-container ${show ? 'show' : ''}`}>
      <div className="toast-icon">✓</div>
      <div className="toast-message">{message}</div>
    </div>
  );
};

const PageLoader = () => (
  <div 
    style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '4rem 0', flexDirection: 'column' }}
  >
    <div className="loader-small" style={{ width: '30px', height: '30px', borderColor: 'var(--primary)', borderTopColor: 'transparent', animation: 'spin 0.6s linear infinite' }}></div>
  </div>
);

// Error Boundary to prevent blank screen crashes with instant recovery
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("UI Render Error Caught:", error, errorInfo);
    if (isChunkLoadError(error) && typeof window !== 'undefined') {
      try {
        const lastRetry = Number(sessionStorage.getItem('cti_chunk_retry') || 0);
        if (Date.now() - lastRetry > 10000) {
          sessionStorage.setItem('cti_chunk_retry', String(Date.now()));
          cacheBustReload();
        }
      } catch {}
    }
  }

  componentDidUpdate(prevProps) {
    if (this.state.hasError && prevProps.children !== this.props.children) {
      this.setState({ hasError: false, error: null });
    }
  }

  handleReload = () => {
    try {
      sessionStorage.clear();
      localStorage.removeItem('cti_dash_stats');
      localStorage.removeItem('cti_dash_tasks');
      localStorage.removeItem('codethrive_session');
    } catch (e) {}
    this.setState({ hasError: false, error: null });
    window.location.href = window.location.pathname + '?refresh=' + Date.now();
  };

  handleHardReset = () => {
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch (e) {}
    window.location.href = '/employee/dashboard?reset=' + Date.now();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '75vh', padding: '2rem', textAlign: 'center', color: '#fff' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '16px', background: 'rgba(56, 189, 248, 0.1)', border: '1px solid rgba(56, 189, 248, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '1.25rem' }}>
            <span style={{ fontSize: '1.75rem' }}>⚡</span>
          </div>
          <h2 style={{ fontSize: '1.8rem', fontWeight: 700, marginBottom: '0.5rem', color: '#38bdf8' }}>Application Workspace Ready</h2>
          <p style={{ color: 'rgba(255,255,255,0.7)', maxWidth: '520px', marginBottom: '1.75rem', lineHeight: 1.5, fontSize: '0.95rem' }}>
            We updated your view to the latest version. Click below to refresh your workspace seamlessly.
          </p>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', justifyContent: 'center' }}>
            <button 
              className="btn btn-primary"
              onClick={this.handleReload}
              style={{ padding: '0.65rem 1.6rem', borderRadius: '10px', cursor: 'pointer', fontWeight: 600, background: 'linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%)', boxShadow: '0 4px 14px rgba(79, 70, 229, 0.4)' }}
            >
              Reload Workspace
            </button>
            <button 
              className="btn btn-outline"
              onClick={this.handleHardReset}
              style={{ padding: '0.65rem 1.4rem', borderRadius: '10px', cursor: 'pointer', border: '1px solid rgba(255,255,255,0.2)', color: 'rgba(255,255,255,0.85)' }}
            >
              Clear Cache & Reset
            </button>
          </div>

          {this.state.error && (
            <details style={{ marginTop: '2rem', maxWidth: '640px', width: '100%', textAlign: 'left', background: 'rgba(15, 23, 42, 0.75)', border: '1px solid rgba(239, 68, 68, 0.25)', padding: '0.85rem 1.25rem', borderRadius: '10px' }}>
              <summary style={{ cursor: 'pointer', color: '#f87171', fontSize: '0.82rem', fontWeight: 600 }}>Diagnostics / Technical Details</summary>
              <pre style={{ color: '#fca5a5', fontSize: '0.72rem', overflowX: 'auto', whiteSpace: 'pre-wrap', marginTop: '0.5rem', padding: '0.5rem', background: 'rgba(0,0,0,0.4)', borderRadius: '6px' }}>
                {String(this.state.error?.stack || this.state.error?.message || this.state.error)}
              </pre>
            </details>
          )}
        </div>
      );
    }
    return this.props.children;
  }
}

const normalizeRole = (role) => {
  if (!role) return 'employee';
  const r = String(role).toLowerCase().trim();
  if (r.includes('admin') || r.includes('superadmin')) return 'admin';
  if (r.includes('hr')) return 'hr';
  if (r.includes('lead') || r.includes('manager') || r.includes('head')) return 'teamlead';
  if (r.includes('intern')) return 'intern';
  return 'employee';
};

const ProtectedRoute = ({ allowedRoles, loginPath = '/employee/login' }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return <PageLoader />;
  }

  if (!user) {
    return <Navigate to={loginPath} replace />;
  }

  // Account status check: blocked/inactive/suspended/pending/rejected cannot enter portal
  const status = String(user.status || 'active').toLowerCase();
  if (['inactive', 'suspended', 'blocked', 'pending', 'rejected'].includes(status)) {
    return <Navigate to={loginPath} replace />;
  }

  const effectiveRole = normalizeRole(user.role);

  // Check if role is allowed
  const isAllowed = allowedRoles && (
    allowedRoles.includes(effectiveRole) || 
    allowedRoles.includes(user.role) || 
    allowedRoles.includes(String(user.role).toLowerCase())
  );

  if (!isAllowed) {
    if (['admin', 'superadmin', 'hr'].includes(effectiveRole)) {
      return <Navigate to="/admin/dashboard" replace />;
    }
    return <Navigate to="/employee/dashboard" replace />;
  }

  return (
    <ErrorBoundary>
      <Outlet />
    </ErrorBoundary>
  );
};


const EmployeeLayout = () => {
  const location = useLocation();
  const { user } = useAuth();
  const [blockedAttemptToast, setBlockedAttemptToast] = useState(false);

  const isAccountBlocked = ['inactive', 'suspended', 'blocked'].includes(
    String(user?.status || '').toLowerCase()
  );

  useEffect(() => {
    prefetchEmployeeRoutes();
  }, []);

  useEffect(() => {
    const onBlockedAction = () => {
      setBlockedAttemptToast(true);
      setTimeout(() => setBlockedAttemptToast(false), 4000);
    };
    window.addEventListener('cti_blocked_action', onBlockedAction);
    return () => window.removeEventListener('cti_blocked_action', onBlockedAction);
  }, []);

  const blockedDateLabel = user?.blockedAt
    ? new Date(user.blockedAt).toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : null;

  const lastActiveLabel = user?.lastLogin
    ? new Date(user.lastLogin).toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
      })
    : null;

  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-wrapper">
        <Topbar />
        <main className="main-content">
          {isAccountBlocked && (
            <div
              role="alert"
              style={{
                margin: '0 0 1.15rem 0',
                padding: '1rem 1.25rem',
                background: 'linear-gradient(135deg, rgba(127, 29, 29, 0.32) 0%, rgba(15, 23, 42, 0.96) 100%)',
                border: '1px solid rgba(248, 113, 113, 0.42)',
                borderLeft: '4px solid #ef4444',
                borderRadius: '14px',
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'space-between',
                gap: '1rem',
                flexWrap: 'wrap',
                boxShadow: '0 10px 28px rgba(0, 0, 0, 0.35)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.85rem', flex: '1 1 320px' }}>
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '10px',
                    background: 'rgba(239, 68, 68, 0.16)',
                    border: '1px solid rgba(248, 113, 113, 0.38)',
                    color: '#f87171',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                    marginTop: '1px'
                  }}
                >
                  <ShieldAlert size={20} />
                </div>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: '#fecaca', fontSize: '0.96rem', letterSpacing: '-0.01em' }}>
                      Account Blocked by Admin{blockedDateLabel ? ` on ${blockedDateLabel}` : ''} — Read-Only Archive Mode
                    </strong>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        textTransform: 'uppercase',
                        letterSpacing: '0.06em',
                        padding: '2px 8px',
                        borderRadius: '999px',
                        background: 'rgba(239, 68, 68, 0.2)',
                        border: '1px solid rgba(248, 113, 113, 0.4)',
                        color: '#fca5a5',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                    >
                      <Lock size={10} /> Blocked
                    </span>
                  </div>
                  <p style={{ margin: '0.35rem 0 0 0', fontSize: '0.84rem', color: '#e2e8f0', lineHeight: 1.55 }}>
                    Your account has been blocked by Admin{blockedDateLabel ? ` on ${blockedDateLabel}` : ''}. All your records up to {blockedDateLabel || lastActiveLabel || 'this date'}
                    {lastActiveLabel && blockedDateLabel ? ` (last active: ${lastActiveLabel})` : ''} are preserved below for viewing, but new check-ins, reports, leave requests, and edits are disabled. Please contact HR / Admin to restore access.
                  </p>
                </div>
              </div>
            </div>
          )}

          {blockedAttemptToast && (
            <div
              style={{
                position: 'fixed',
                bottom: '24px',
                right: '24px',
                zIndex: 9999,
                background: '#0f172a',
                border: '1px solid rgba(248, 113, 113, 0.5)',
                borderLeft: '4px solid #ef4444',
                color: '#fecaca',
                padding: '0.85rem 1.15rem',
                borderRadius: '12px',
                boxShadow: '0 14px 35px rgba(0, 0, 0, 0.55)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.6rem',
                fontSize: '0.84rem',
                fontWeight: 600,
                maxWidth: '380px'
              }}
            >
              <Lock size={16} color="#f87171" style={{ flexShrink: 0 }} />
              <span>Your account is blocked by Admin. New actions &amp; updates are disabled.</span>
            </div>
          )}

          <ErrorBoundary>
            <PageTransition key={location.pathname}>
              <Suspense fallback={null}>
                <Outlet />
              </Suspense>
            </PageTransition>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};

const AdminLayout = () => {
  const location = useLocation();

  useEffect(() => {
    prefetchAdminRoutes();
  }, []);

  return (
    <div className="app-container">
      <AdminSidebar />
      <div className="main-wrapper">
        <AdminTopbar />
        <main className="main-content">
          <ErrorBoundary>
            <PageTransition key={location.pathname}>
              <Suspense fallback={null}>
                <Outlet />
              </Suspense>
            </PageTransition>
          </ErrorBoundary>
        </main>
      </div>
    </div>
  );
};


const AuthLayout = () => {
  const location = useLocation();
  return (
    <div className="auth-split-container">
      <div className="auth-split-image">
        <div className="auth-overlay"></div>
        <img src="/auth-bg.png" alt="CodeThrive Infotech Office Showcase" loading="eager" decoding="async" />
        <div className="auth-quote">
          <div className="auth-brand-pill">
            <span className="auth-brand-dot"></span>
            <span>CodeThrive Infotech &bull; IT Services &amp; Software Solutions</span>
          </div>
          <h2>
            Progress. Cultivate. <span className="auth-quote-accent">Innovate.</span>
          </h2>
          <p>
            Driving continuous progress, cultivating collaborative talent, and innovating intelligent digital solutions for tomorrow.
          </p>
        </div>
      </div>
      <div className="auth-split-content">
        <PageTransition key={location.pathname}>
          <Outlet />
        </PageTransition>
      </div>
    </div>
  );
};

function AppContent() {
  const { loading: authLoading } = useAuth();
  const [bootLoading, setBootLoading] = useState(true);
  const [isFading, setIsFading] = useState(false);
  const [toast, setToast] = useState({ show: false, message: '' });
  const toastTimerRef = useRef(null);

  const _showToast = (msg) => {
    setToast({ show: true, message: msg });
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToast(prev => ({ ...prev, show: false }));
    }, 3000);
  };

  useEffect(() => {
    // Show splash screen with logo & company animation for 3 seconds when website opens
    const fadeTimer = setTimeout(() => setIsFading(true), 2500);
    const removeTimer = setTimeout(() => setBootLoading(false), 3000);

    const savedTheme = localStorage.getItem('cti_theme') || 'dark';
    if (savedTheme === 'light') {
      document.body.classList.add('light-mode');
    } else {
      document.body.classList.remove('light-mode');
    }

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(removeTimer);
    };
  }, []);

  if (bootLoading || authLoading) {
    return <SplashScreen isFading={isFading} />;
  }

  return (
    <Router>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<Navigate to="/employee/login" replace />} />

        <Route element={<AuthLayout />}>
          <Route path="/employee/login" element={<Login />} />
          <Route path="/employee/register" element={<Register />} />
          <Route path="/employee/forgot-password" element={<ForgotPassword />} />
          <Route path="/employee/create-credentials" element={<CreateCredentials />} />
          
          <Route path="/admin/login" element={<AdminLogin />} />
        </Route>

        {/* Protected Employee Routes */}
        <Route element={<ProtectedRoute allowedRoles={['employee', 'teamlead', 'intern']} loginPath="/employee/login" defaultRedirect="/employee/dashboard" />}>
          <Route element={<EmployeeLayout />}>
            <Route path="/employee/dashboard" element={<Dashboard />} />
            <Route path="/employee/tasks" element={<MyTasks />} />
            <Route path="/employee/reports" element={<DailyReports />} />
            <Route path="/employee/payslips" element={<Payroll />} />
            <Route path="/employee/documents" element={<Documents />} />
            <Route path="/employee/company-profile" element={<Navigate to="/employee/profile" replace />} />
            <Route path="/employee/profile" element={<MyProfile />} />
            
            {/* Other legacy Employee routes (optional but kept for existing components) */}
            <Route path="/employee/attendance" element={<Attendance />} />
            <Route path="/employee/timesheet" element={<Timesheet />} />
            <Route path="/employee/team" element={<Team />} />
            <Route path="/employee/projects" element={<Projects />} />
            <Route path="/employee/performance" element={<Performance />} />
            <Route path="/employee/meetings" element={<Meetings />} />
            <Route path="/employee/leave" element={<Leave />} />
          </Route>
        </Route>

        {/* Protected Admin Routes */}
        <Route element={<ProtectedRoute allowedRoles={['superadmin', 'admin', 'hr']} loginPath="/admin/login" defaultRedirect="/admin/employees" />}>
          <Route element={<AdminLayout />}>
            <Route path="/admin" element={<Navigate to="/admin/employees" replace />} />
            <Route path="/admin/dashboard" element={<Navigate to="/admin/employees" replace />} />
            <Route path="/admin/employees" element={<Employees />} />
            <Route path="/admin/employees/:id" element={<EmployeeDetail />} />
            <Route path="/admin/tasks" element={<AdminTasks />} />
            <Route path="/admin/reports" element={<AdminReports />} />
            <Route path="/admin/leave" element={<AdminLeave />} />
            <Route path="/admin/payroll" element={<AdminPayroll />} />
            <Route path="/admin/documents" element={<AdminDocuments />} />
            <Route path="/admin/attendance" element={<AdminAttendance />} />
            <Route path="/admin/profile" element={<MyProfile />} />
          </Route>
        </Route>
        
        {/* Fallback for unknown routes */}
        <Route path="*" element={<Navigate to="/employee/login" replace />} />
      </Routes>
      <Toast message={toast.message} show={toast.show} />
      <TeamsCallWidget />
      <PortalAlertHost />
    </Router>
  );
}

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;
