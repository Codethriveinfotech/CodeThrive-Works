import React, { useState, useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { 
  LayoutDashboard, CheckSquare, FileText, Banknote, 
  CalendarOff, UserCircle, LogOut, ChevronLeft, ChevronRight, FolderOpen, Clock 
} from 'lucide-react';
import ConfirmDialog from './common/ConfirmDialog';
import './Sidebar.css';

const Sidebar = () => {
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  useEffect(() => {
    if (collapsed) {
      document.body.classList.add('sidebar-collapsed');
    } else {
      document.body.classList.remove('sidebar-collapsed');
    }
    return () => document.body.classList.remove('sidebar-collapsed');
  }, [collapsed]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (document.body.classList.contains('mobile-sidebar-open')) {
        if (!e.target.closest('.sidebar') && !e.target.closest('.mobile-menu-toggle-btn')) {
          document.body.classList.remove('mobile-sidebar-open');
        }
      }
    };
    window.addEventListener('click', handleOutsideClick);
    return () => window.removeEventListener('click', handleOutsideClick);
  }, []);

  const handleNavClick = () => {
    document.body.classList.remove('mobile-sidebar-open');
  };

  const prefetchTarget = (path) => {
    try {
      if (path.includes('dashboard')) import('../pages/Dashboard').catch(() => {});
      else if (path.includes('tasks')) import('../pages/MyTasks').catch(() => {});
      else if (path.includes('reports')) import('../pages/DailyReports').catch(() => {});
      else if (path.includes('leave')) import('../pages/Leave').catch(() => {});
      else if (path.includes('attendance')) import('../pages/Attendance').catch(() => {});
      else if (path.includes('payslips')) import('../pages/Payroll').catch(() => {});
      else if (path.includes('documents')) import('../pages/Documents').catch(() => {});
      else if (path.includes('profile')) import('../pages/MyProfile').catch(() => {});
    } catch (e) {}
  };

  const navLinks = [
    { name: 'Dashboard', path: '/employee/dashboard', icon: <LayoutDashboard size={20} /> },
    { name: 'My Tasks', path: '/employee/tasks', icon: <CheckSquare size={20} /> },
    { name: 'Project Reports', path: '/employee/reports', icon: <FileText size={20} /> },
    { name: 'Leave', path: '/employee/leave', icon: <CalendarOff size={20} /> },
    { name: 'Attendance', path: '/employee/attendance', icon: <Clock size={20} /> },
    { name: 'Payslips', path: '/employee/payslips', icon: <Banknote size={20} /> },
    { name: 'Documents', path: '/employee/documents', icon: <FolderOpen size={20} /> },
    { name: 'My Profile', path: '/employee/profile', icon: <UserCircle size={20} /> },
  ];

  const handleLogout = () => {
    setShowLogoutConfirm(true);
  };

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-header">
        {!collapsed ? (
          <div className="logo-container" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <img src="/logo.png" alt="CodeThrive Infotech Logo" className="sidebar-logo-img" style={{ width: '44px', height: '44px', objectFit: 'contain', flexShrink: 0, filter: 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' }} />
            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', lineHeight: '1.2' }}>
              <span style={{ fontSize: '0.94rem', fontWeight: 900, color: '#ffffff', letterSpacing: '0.8px', textTransform: 'uppercase', textShadow: '0 0 12px rgba(255,255,255,0.2)' }}>CODETHRIVE</span>
              <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#38bdf8', letterSpacing: '1.5px', textTransform: 'uppercase', textShadow: '0 0 10px rgba(56,189,248,0.4)' }}>INFOTECH</span>
            </div>
          </div>
        ) : (
          <div className="logo-container collapsed-logo" style={{ display: 'flex', justifyContent: 'center', width: '100%' }}>
            <img src="/logo.png" alt="Logo" className="sidebar-logo-img small" style={{ width: '46px', height: '46px', objectFit: 'contain', filter: 'drop-shadow(0 0 8px rgba(99,102,241,0.5))' }} />
          </div>
        )}
        <button 
          className="collapse-btn" 
          onClick={() => setCollapsed(!collapsed)}
          title={collapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          aria-label="Toggle Sidebar"
        >
          {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section">
          {!collapsed && <span className="nav-section-title">EMPLOYEE PORTAL</span>}
          {navLinks.map((link) => (
            <NavLink 
              key={link.name} 
              to={link.path} 
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              title={collapsed ? link.name : ''}
              onClick={handleNavClick}
              onMouseEnter={() => prefetchTarget(link.path)}
              onTouchStart={() => prefetchTarget(link.path)}
              style={{ position: 'relative' }}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.div
                      layoutId="sidebar-active"
                      className="sidebar-active-bg"
                      initial={false}
                      transition={{ type: "spring", stiffness: 300, damping: 30 }}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        bottom: 0,
                        background: 'linear-gradient(90deg, rgba(99, 102, 241, 0.1) 0%, transparent 100%)',
                        borderLeft: '4px solid var(--primary)',
                        zIndex: 0,
                      }}
                    />
                  )}
                  <span style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                    {link.icon}
                    {!collapsed && <span>{link.name}</span>}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>

      <div className="sidebar-footer">
        <button className="nav-item logout-btn" onClick={handleLogout} title={collapsed ? "Logout" : ""}>
          <LogOut size={20} />
          {!collapsed && <span>Logout</span>}
        </button>
      </div>

      <ConfirmDialog
        isOpen={showLogoutConfirm}
        title="Confirm Logout"
        message="Are you sure you want to log out of your CodeThrive Infotech account?"
        confirmText="Log Out"
        cancelText="Cancel"
        confirmVariant="danger"
        onConfirm={() => {
          setShowLogoutConfirm(false);
          logout();
        }}
        onCancel={() => setShowLogoutConfirm(false)}
      />
    </aside>
  );
};

export default Sidebar;
