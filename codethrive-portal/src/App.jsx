import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AnimatePresence, motion } from 'framer-motion';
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
import './App.css';

// Lazy loading all pages to significantly improve initial load performance
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Login = lazy(() => import('./pages/Auth/Login'));
const AdminLogin = lazy(() => import('./pages/Auth/AdminLogin'));
const Register = lazy(() => import('./pages/Auth/Register'));
const ForgotPassword = lazy(() => import('./pages/Auth/ForgotPassword'));
const CreateCredentials = lazy(() => import('./pages/Auth/CreateCredentials'));

const Attendance = lazy(() => import('./pages/Attendance'));
const Timesheet = lazy(() => import('./pages/Timesheet'));
const Team = lazy(() => import('./pages/Team'));
const Projects = lazy(() => import('./pages/Projects'));
const Payroll = lazy(() => import('./pages/Payroll'));
const Performance = lazy(() => import('./pages/Performance'));
const Admin = lazy(() => import('./pages/Admin'));
const AdminTasks = lazy(() => import('./pages/AdminTasks'));
const AdminReports = lazy(() => import('./pages/AdminReports'));
const AdminPayroll = lazy(() => import('./pages/AdminPayroll'));
const AdminDocuments = lazy(() => import('./pages/AdminDocuments'));
const AdminAttendance = lazy(() => import('./pages/AdminAttendance'));
const Employees = lazy(() => import('./pages/Employees'));
const EmployeeDetail = lazy(() => import('./pages/EmployeeDetail'));
const MyProfile = lazy(() => import('./pages/MyProfile'));
const MyTasks = lazy(() => import('./pages/MyTasks'));
const DailyReports = lazy(() => import('./pages/DailyReports'));
const Meetings = lazy(() => import('./pages/Meetings'));
const Leave = lazy(() => import('./pages/Leave'));
const AdminLeave = lazy(() => import('./pages/AdminLeave'));
const Documents = lazy(() => import('./pages/Documents'));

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

  // Account status check (default to active for local/demo users)
  const status = String(user.status || 'active').toLowerCase();
  if (status === 'inactive' || status === 'rejected') {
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

  useEffect(() => {
    prefetchEmployeeRoutes();
  }, []);

  return (
    <div className="app-container">
      <Sidebar />
      <div className="main-wrapper">
        <Topbar />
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
  const isRegister = location.pathname.includes('/register');
  return (
    <div className="auth-split-container">
      <div className="auth-split-image">
        <div className="auth-overlay"></div>
        <img src="/auth-bg.png" alt="Premium Modern Architecture" loading="lazy" decoding="async" />
        <div className="auth-quote">
          <div className="auth-brand-pill">
            <span className="auth-brand-dot"></span>
            <span>CodeThrive Infotech &bull; IT Services &amp; Software Solutions</span>
          </div>
          <h2>
            Innovate. Deliver. <span className="auth-quote-accent">Thrive.</span>
          </h2>
          <p>
            Unified enterprise workspace for team attendance, project delivery, daily reporting, and payroll management.
          </p>
          <div className="auth-feature-pills">
            <span>Attendance &amp; Leave</span>
            <span>Task &amp; Report Tracking</span>
            <span>Payroll &amp; Document Vault</span>
          </div>
        </div>
      </div>
      <div className={`auth-split-content ${isRegister ? 'auth-split-content--register' : ''}`}>
        <AnimatePresence>
          <PageTransition key={location.pathname}>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </PageTransition>
        </AnimatePresence>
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
