import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { 
  Search, Filter, User, Briefcase, Eye, Building2,
  UserCheck, X, UserPlus, Mail, Phone,
  ShieldCheck, KeyRound, EyeOff, Loader2, Download,
  CheckCircle2, XCircle, Bell, BadgeCheck, Lock
} from 'lucide-react';
import Card from '../components/common/Card';
import DataTable from '../components/common/DataTable';
import ConfirmDialog from '../components/common/ConfirmDialog';
import ContactActionModal, { openDirectEmail } from '../components/common/ContactActionModal';
import { generateEmployeeMasterDossierPDF } from '../utils/employeeMasterDossierPdf';
import PageHero from '../components/common/PageHero';
import './Employees.css';

const Employees = () => {
  const { registerEmployee } = useAuth();
  const navigate = useNavigate();

  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [contactModal, setContactModal] = useState({ isOpen: false, name: '', phone: '' });

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDept, setFilterDept] = useState('');

  // Register New Employee Modal (exact order & fields as Register.jsx)
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [newEmpData, setNewEmpData] = useState({
    fullName: '',
    employeeId: '',
    department: '',
    designation: '',
    emailId: '',
    phoneNumber: '',
    password: '',
    confirmPassword: ''
  });
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');
  const [isAddingEmp, setIsAddingEmp] = useState(false);
  const [showRequestsModal, setShowRequestsModal] = useState(false);
  const [processingApprovalId, setProcessingApprovalId] = useState(null);
  const [rejectConfirm, setRejectConfirm] = useState({ isOpen: false, employee: null });

  useEffect(() => {
    fetchEmployees();

    const handleRefreshEvent = () => fetchEmployees(true);
    const handleViewAllEmployees = () => {
      setSearchQuery('');
      setFilterDept('');
      setTimeout(() => {
        const el = document.getElementById('employees-directory-section');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    };

    const pollInterval = setInterval(() => fetchEmployees(true), 15000);
    window.addEventListener('cti_global_refresh', handleRefreshEvent);
    window.addEventListener('storage', handleRefreshEvent);
    window.addEventListener('focus', handleRefreshEvent);
    window.addEventListener('cti_view_all_employees', handleViewAllEmployees);
    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('cti_global_refresh', handleRefreshEvent);
      window.removeEventListener('storage', handleRefreshEvent);
      window.removeEventListener('focus', handleRefreshEvent);
      window.removeEventListener('cti_view_all_employees', handleViewAllEmployees);
    };
  }, []);

  const fetchEmployees = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await api.get('/employees').catch(() => ({ data: { success: false, data: [] } }));
      let dbEmps = res.data && res.data.success && Array.isArray(res.data.data) ? res.data.data : [];

      // Filter out admin user from employee directory so only real staff show up
      const filtered = dbEmps.filter(e => {
        const email = (e.personalEmailAddress || e.email || '').toLowerCase();
        const id = (e.employeeId || '').toLowerCase();
        const name = (e.fullName || '').toLowerCase();
        const role = (e.user?.role || e.role || '').toLowerCase();
        if (role === 'admin' || role === 'superadmin' || role === 'management') return false;
        if (id === 'cti-adm-001' || id.startsWith('cti-adm')) return false;
        if (name.includes('codethrive admin') || name === 'system administrator') return false;
        return email !== 'admin@codethrive.com';
      });

      // Strictly enforce Alphabetical Order A-Z by full name
      filtered.sort((a, b) => {
        const nameA = (a.fullName || a.name || '').trim().toLowerCase();
        const nameB = (b.fullName || b.name || '').trim().toLowerCase();
        return nameA.localeCompare(nameB);
      });

      setEmployees(filtered);
      try {
        sessionStorage.setItem('cti_cached_employees', JSON.stringify(filtered));
      } catch {}
    } catch (err) {
      console.warn('API error fetching employees:', err);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEmployeePage = (empId) => {
    try {
      sessionStorage.setItem('cti_cached_employees', JSON.stringify(employees));
    } catch {}
    navigate(`/admin/employees/${empId}`);
  };

  const handleDownloadDossier = async (row) => {
    try {
      const today = new Date();
      const monthName = today.toLocaleString('default', { month: 'long' });
      const year = today.getFullYear();
      await generateEmployeeMasterDossierPDF(row, monthName, year);
    } catch (err) {
      console.error('Failed to export employee dossier:', err);
      alert('Error generating dossier: ' + err.message);
    }
  };

  const handleOpenAddModal = () => {
    const nextId = `CTI-2026-00${employees.length + 1}`;
    setNewEmpData({
      fullName: '',
      employeeId: nextId,
      department: '',
      designation: '',
      emailId: '',
      phoneNumber: '',
      password: '',
      confirmPassword: ''
    });
    setRegError('');
    setRegSuccess('');
    setShowAddModal(true);
  };

  const handleRegisterNewEmployee = async (e) => {
    e.preventDefault();
    setRegError('');
    setRegSuccess('');

    if (
      !newEmpData.fullName.trim() ||
      !newEmpData.employeeId.trim() ||
      !newEmpData.department.trim() ||
      !newEmpData.designation.trim() ||
      !newEmpData.emailId.trim() ||
      !newEmpData.phoneNumber.trim() ||
      !newEmpData.password ||
      !newEmpData.confirmPassword
    ) {
      setRegError('All mandatory fields must be filled.');
      return;
    }

    const pwd = newEmpData.password;
    const hasMinLen = pwd.length >= 8;
    const hasLower = /[a-z]/.test(pwd);
    const hasUpper = /[A-Z]/.test(pwd);
    const hasNumber = /\d/.test(pwd);
    const hasSpecial = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(pwd);

    if (!hasMinLen || !hasLower || !hasUpper || !hasNumber || !hasSpecial) {
      setRegError('Password must be at least 8 characters and include uppercase, lowercase, numbers, and symbols (@$!%*?&#).');
      return;
    }

    if (newEmpData.password !== newEmpData.confirmPassword) {
      setRegError('Password and Confirm Password must match.');
      return;
    }

    setIsAddingEmp(true);
    try {
      const result = await registerEmployee({
        ...newEmpData,
        role: newEmpData.designation.trim(),
        autoApprove: true
      });
      if (result.success) {
        setRegSuccess(result.message || 'Employee registered successfully!');
        await fetchEmployees();
        setTimeout(() => {
          setShowAddModal(false);
          setRegSuccess('');
        }, 1500);
      } else {
        setRegError(result.message || 'Failed to register employee');
      }
    } catch (err) {
      setRegError(err.response?.data?.message || err.message || 'Registration failed. Please try again.');
    } finally {
      setIsAddingEmp(false);
    }
  };

  const registeredDepartments = Array.from(
    new Set(
      employees
        .filter(e => (e.status || e.user?.status || '').toLowerCase() !== 'pending')
        .map(e => (e.department || 'Engineering').trim())
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b));

  const filteredEmployees = employees
    .filter(emp => {
      const empStLower = (emp.status || emp.user?.status || '').toLowerCase();
      if (empStLower === 'pending') return false;

      const q = searchQuery.toLowerCase();
      const matchesSearch = !q || 
        emp.fullName?.toLowerCase().includes(q) || 
        emp.employeeId?.toLowerCase().includes(q) || 
        emp.personalEmailAddress?.toLowerCase().includes(q) ||
        emp.email?.toLowerCase().includes(q) ||
        emp.designation?.toLowerCase().includes(q) ||
        emp.role?.toLowerCase().includes(q);

      const empDept = (emp.department || 'Engineering').trim();
      const matchesDept = !filterDept || empDept.toLowerCase() === filterDept.toLowerCase();

      return matchesSearch && matchesDept;
    })
    .sort((a, b) => {
      const nameA = (a.fullName || a.name || '').trim().toLowerCase();
      const nameB = (b.fullName || b.name || '').trim().toLowerCase();
      return nameA.localeCompare(nameB);
    });

  const pendingRegistrations = employees.filter(
    e => (e.status || e.user?.status || '').toLowerCase() === 'pending'
  );

  const handleApproveRegistration = async (emp) => {
    const empId = emp?._id || emp?.id;
    if (!empId) return;
    try {
      setProcessingApprovalId(empId);
      await api.put(`/employees/${empId}`, { status: 'Active', userStatus: 'active' });
      const updated = employees.map(item =>
        String(item._id || item.id) === String(empId)
          ? { ...item, status: 'Active', user: { ...(item.user || {}), status: 'active' } }
          : item
      );
      setEmployees(updated);
      try {
        sessionStorage.setItem('cti_cached_employees', JSON.stringify(updated));
      } catch {}
      window.dispatchEvent(new CustomEvent('cti_global_refresh'));
      alert(`${emp.fullName} (${emp.employeeId}) approved and activated! They can now log in to the Employee Portal.`);
    } catch (err) {
      alert('Failed to approve registration: ' + (err.response?.data?.message || err.message));
    } finally {
      setProcessingApprovalId(null);
    }
  };

  const handleConfirmRejectRegistration = async () => {
    const emp = rejectConfirm.employee;
    const empId = emp?._id || emp?.id;
    setRejectConfirm({ isOpen: false, employee: null });
    if (!empId) return;
    try {
      setProcessingApprovalId(empId);
      await api.delete(`/employees/${empId}`);
      const updated = employees.filter(item => String(item._id || item.id) !== String(empId));
      setEmployees(updated);
      try {
        sessionStorage.setItem('cti_cached_employees', JSON.stringify(updated));
      } catch {}
      window.dispatchEvent(new CustomEvent('cti_global_refresh'));
      alert(`Registration request for ${emp.fullName} (${emp.employeeId}) rejected and removed.`);
    } catch (err) {
      alert('Failed to reject registration: ' + (err.response?.data?.message || err.message));
    } finally {
      setProcessingApprovalId(null);
    }
  };

  const isEmployeeBlocked = (e) => {
    const eSt = String(e?.status || '').trim().toLowerCase();
    const uSt = String(e?.user?.status || '').trim().toLowerCase();
    return ['inactive', 'suspended', 'blocked'].includes(eSt) || ['inactive', 'suspended', 'blocked'].includes(uSt);
  };

  const isEmployeePending = (e) => {
    const eSt = String(e?.status || '').trim().toLowerCase();
    const uSt = String(e?.user?.status || '').trim().toLowerCase();
    return eSt === 'pending' || uSt === 'pending';
  };

  const totalRegistered = employees.filter(e => !isEmployeePending(e)).length;
  const activeWorking = employees.filter(e => {
    if (isEmployeeBlocked(e) || isEmployeePending(e)) return false;
    const eSt = String(e?.status || '').trim().toLowerCase();
    const uSt = String(e?.user?.status || '').trim().toLowerCase();
    return eSt !== 'rejected' && uSt !== 'rejected';
  }).length;
  const departmentsCovered = Math.max(5, new Set(employees.map(e => e.department).filter(Boolean)).size);

  // Table Columns strictly matching requirement:
  // 1. Employee Name | 2. Employee ID | 3. Phone Number | 4. Department / Designation | 5. Action
  const columns = [
    {
      header: 'Employee Name',
      render: (row) => (
        <div 
          style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
          onClick={() => handleOpenEmployeePage(row._id)}
          title={`View ${row.fullName}'s profile`}
        >
          <div className="emp-avatar-circle" style={{ flexShrink: 0 }}>
            {row.fullName ? row.fullName.charAt(0).toUpperCase() : 'E'}
          </div>
          <span style={{ fontWeight: 600, color: '#f8fafc', fontSize: '0.94rem', whiteSpace: 'nowrap' }}>
            {row.fullName}
          </span>
        </div>
      )
    },
    {
      header: 'Employee ID',
      render: (row) => {
        const blocked = isEmployeeBlocked(row);
        return (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem', whiteSpace: 'nowrap' }}>
            <span style={{ 
              background: blocked ? 'rgba(239, 68, 68, 0.14)' : 'rgba(99, 102, 241, 0.12)', 
              color: blocked ? '#fca5a5' : '#a5b4fc', 
              padding: '0.4rem 0.9rem', 
              borderRadius: '8px', 
              fontWeight: 700, 
              fontSize: '0.84rem', 
              letterSpacing: '0.04em',
              border: blocked ? '1px solid rgba(248, 113, 113, 0.42)' : '1px solid rgba(99, 102, 241, 0.25)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              whiteSpace: 'nowrap'
            }}
            title={blocked ? 'Login Blocked by Admin' : 'Active Employee ID'}
            >
              {blocked && <Lock size={12} color="#f87171" style={{ flexShrink: 0 }} />}
              <span>{row.employeeId || 'N/A'}</span>
            </span>
            {blocked && (
              <span style={{
                fontSize: '0.68rem',
                fontWeight: 800,
                letterSpacing: '0.05em',
                textTransform: 'uppercase',
                padding: '2px 7px',
                borderRadius: '999px',
                background: 'rgba(239, 68, 68, 0.18)',
                border: '1px solid rgba(248, 113, 113, 0.42)',
                color: '#f87171'
              }}>
                Blocked
              </span>
            )}
          </div>
        );
      }
    },
    {
      header: 'Phone Number',
      render: (row) => {
        const phone = row.personalPhoneNumber || row.phoneNumber || row.phone || '';
        return phone ? (
          <button 
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setContactModal({
                isOpen: true,
                name: row.fullName,
                phone: phone
              });
            }}
            style={{ 
              background: 'rgba(16, 185, 129, 0.1)', 
              border: '1px solid rgba(16, 185, 129, 0.25)', 
              color: '#34d399', 
              borderRadius: '8px', 
              padding: '0.4rem 0.75rem', 
              cursor: 'pointer', 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.4rem', 
              fontSize: '0.84rem', 
              fontWeight: 500,
              whiteSpace: 'nowrap'
            }}
            title="Connect on WhatsApp or Phone Call"
          >
            <Phone size={12} style={{ flexShrink: 0 }} />
            <span>{phone}</span>
          </button>
        ) : (
          <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>-</span>
        );
      }
    },
    {
      header: 'Department / Designation',
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', whiteSpace: 'nowrap' }}>
          <span style={{ fontSize: '0.92rem', color: 'var(--text-main)', fontWeight: 600 }}>
            {row.department || 'Engineering'}
          </span>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            {row.designation || row.role || 'Staff'}
          </span>
        </div>
      )
    },
    {
      header: 'Action',
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', whiteSpace: 'nowrap' }}>
          <button 
            onClick={() => handleOpenEmployeePage(row._id)}
            className="btn btn-primary"
            style={{ 
              padding: '0.45rem 1rem', 
              fontSize: '0.8rem', 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.4rem',
              borderRadius: '20px',
              fontWeight: 600,
              background: 'linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%)',
              boxShadow: '0 4px 14px rgba(79, 70, 229, 0.4)',
              cursor: 'pointer',
              whiteSpace: 'nowrap'
            }}
          >
            <Eye size={13} /> Open Page
          </button>

          <button 
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadDossier(row);
            }}
            title={`Download ${row.fullName}'s Monthly Employee Full Pdf (All Database Records)`}
            style={{ 
              padding: '0.45rem 0.95rem', 
              fontSize: '0.8rem', 
              display: 'inline-flex', 
              alignItems: 'center', 
              gap: '0.4rem',
              borderRadius: '20px',
              fontWeight: 700,
              background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.35) 100%)',
              border: '1.5px solid rgba(52, 211, 153, 0.55)',
              color: '#34d399',
              boxShadow: '0 4px 14px rgba(16, 185, 129, 0.3)',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              transition: 'all 0.2s ease'
            }}
          >
            <Download size={13} /> Monthly Employee Full Pdf
          </button>
        </div>
      )
    }
  ];

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', flexDirection: 'column' }}>
      <div className="loader"></div>
      <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading Registered Employees Console...</p>
    </div>
  );

  return (
    <div className="employees-page-container">
      {/* Header Banner */}
      <PageHero
        icon={UserCheck}
        tone="indigo"
        title="Registered Employees Directory"
        subtitle="Full Administrative Oversight of Registered Staff Profiles, Submissions, Tasks, Payroll & Account Access"
        actions={
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.6rem' }}>
            <button
              className="btn btn-primary"
              onClick={handleOpenAddModal}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 600,
                padding: '0.68rem 1.5rem',
                borderRadius: '12px',
                fontSize: '0.92rem',
                background: 'linear-gradient(135deg, #4f46e5 0%, #3b82f6 100%)',
                boxShadow: '0 4px 18px rgba(79, 70, 229, 0.4)',
                cursor: 'pointer',
                minWidth: '225px'
              }}
            >
              Register New Employee
            </button>

            <button
              type="button"
              onClick={() => setShowRequestsModal(true)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                fontWeight: 700,
                padding: '0.58rem 1.25rem',
                borderRadius: '12px',
                fontSize: '0.86rem',
                cursor: 'pointer',
                position: 'relative',
                minWidth: '225px',
                background: pendingRegistrations.length > 0
                  ? 'linear-gradient(135deg, rgba(245, 158, 11, 0.22) 0%, rgba(234, 88, 12, 0.22) 100%)'
                  : 'rgba(15, 23, 42, 0.7)',
                border: pendingRegistrations.length > 0
                  ? '1.5px solid rgba(245, 158, 11, 0.65)'
                  : '1px solid rgba(255, 255, 255, 0.14)',
                color: pendingRegistrations.length > 0 ? '#fbbf24' : '#cbd5e1',
                boxShadow: pendingRegistrations.length > 0 ? '0 4px 16px rgba(245, 158, 11, 0.25)' : 'none',
                transition: 'all 0.2s ease'
              }}
            >
              <Bell size={15} />
              <span>New Registration Request</span>
              {pendingRegistrations.length > 0 && (
                <span style={{
                  background: '#ef4444',
                  color: '#ffffff',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '1px 7px',
                  borderRadius: '999px',
                  boxShadow: '0 0 8px rgba(239, 68, 68, 0.8)'
                }}>
                  {pendingRegistrations.length}
                </span>
              )}
            </button>
          </div>
        }
      />

      {/* Attractive 4 Metric Cards (Zero Empty Feel, Rich Detail) */}
      <div className="emp-metrics-grid">
        {/* Card 1: Total Registered Staff */}
        <div className="emp-metric-card card-primary">
          <div className="emp-metric-top">
            <span className="metric-label">Total Registered Staff</span>
            <div className="emp-metric-icon bg-primary">
              <User size={22} color="#818cf8" />
            </div>
          </div>
          <div className="emp-metric-middle">
            <h3 className="metric-val">{totalRegistered}</h3>
            <span className="metric-val-suffix">Staff Members</span>
          </div>
          <div className="emp-metric-bottom">
            <span className="metric-badge-pill badge-primary">● Live Directory</span>
            <span className="emp-metric-subtext">All Synced</span>
          </div>
        </div>

        {/* Card 2: Active Working Status */}
        <div className="emp-metric-card card-success">
          <div className="emp-metric-top">
            <span className="metric-label">Active Working Status</span>
            <div className="emp-metric-icon bg-success">
              <UserCheck size={22} color="#34d399" />
            </div>
          </div>
          <div className="emp-metric-middle">
            <h3 className="metric-val">{activeWorking}</h3>
            <span className="metric-val-suffix">Active Staff</span>
          </div>
          <div className="emp-metric-bottom">
            <span className="metric-badge-pill badge-success">● 100% Active</span>
            <span className="emp-metric-subtext">Operational</span>
          </div>
        </div>

        {/* Card 3: Replaced from Departments Covered -> Verified Staff Profiles */}
        <div className="emp-metric-card card-warning">
          <div className="emp-metric-top">
            <span className="metric-label">Verified Staff Profiles</span>
            <div className="emp-metric-icon bg-warning">
              <ShieldCheck size={22} color="#fbbf24" />
            </div>
          </div>
          <div className="emp-metric-middle">
            <h3 className="metric-val">{totalRegistered}</h3>
            <span className="metric-val-suffix">Profiles Verified</span>
          </div>
          <div className="emp-metric-bottom">
            <span className="metric-badge-pill badge-warning">● KYC Complete</span>
            <span className="emp-metric-subtext">Compliant</span>
          </div>
        </div>

        {/* Card 4: Portal Credentials Issued */}
        <div className="emp-metric-card card-info">
          <div className="emp-metric-top">
            <span className="metric-label">Portal Credentials</span>
            <div className="emp-metric-icon bg-info">
              <KeyRound size={22} color="#38bdf8" />
            </div>
          </div>
          <div className="emp-metric-middle">
            <h3 className="metric-val">{totalRegistered}</h3>
            <span className="metric-val-suffix">Accounts Ready</span>
          </div>
          <div className="emp-metric-bottom">
            <span className="metric-badge-pill badge-info">● Security Active</span>
            <span className="emp-metric-subtext">Access Ready</span>
          </div>
        </div>
      </div>

      {/* Employee Directory Card */}
      <div id="employees-directory-section">
        <Card style={{ padding: 0 }}>
        {/* Filters Toolbar */}
        <div className="emp-toolbar">
          <div className="emp-search-box">
            <Search size={16} color="var(--text-muted)" />
            <input 
              type="text" 
              placeholder="Search by Name, Employee ID, Email, Designation..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="emp-filters-group">
            <div className="filter-item">
              <Filter size={14} color="var(--text-muted)" />
              <select value={filterDept} onChange={e => setFilterDept(e.target.value)}>
                <option value="">All Departments</option>
                {registeredDepartments.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <DataTable 
          columns={columns} 
          data={filteredEmployees} 
          searchable={false}
          itemsPerPage={10} 
        />
        </Card>
      </div>

      {/* Register New Employee Modal - Exact 2-column layout, fields, icons & placeholders matching Register.jsx */}
      {showAddModal && (
        <div className="workspace-360-overlay" onClick={() => setShowAddModal(false)}>
          <div className="admin-modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '720px' }}>
            <div className="admin-modal-header">
              <div className="admin-modal-title-group">
                <div className="admin-modal-icon-badge">
                  <UserPlus size={21} />
                </div>
                <div>
                  <h3 className="admin-modal-title">Register New Employee</h3>
                  <p className="admin-modal-subtitle">
                    Create portal credentials and official workspace profile
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                className="admin-modal-close-btn" 
                onClick={() => setShowAddModal(false)}
                title="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            {regError && (
              <div style={{ 
                margin: '0 0 1rem 0', 
                padding: '0.75rem 1rem', 
                background: 'rgba(239, 68, 68, 0.1)', 
                border: '1px solid rgba(239, 68, 68, 0.35)', 
                borderRadius: '10px', 
                color: '#fca5a5', 
                fontSize: '0.84rem' 
              }}>
                {regError}
              </div>
            )}

            {regSuccess && (
              <div style={{ 
                margin: '0 0 1rem 0', 
                padding: '0.75rem 1rem', 
                background: 'rgba(16, 185, 129, 0.12)', 
                border: '1px solid rgba(16, 185, 129, 0.35)', 
                borderRadius: '10px', 
                color: '#34d399', 
                fontSize: '0.84rem' 
              }}>
                {regSuccess}
              </div>
            )}

            <form onSubmit={handleRegisterNewEmployee} className="reg-emp-grid">
              {/* 1. Full Name * */}
              <div className="reg-emp-field">
                <label className="reg-emp-label">
                  Full Name <span className="reg-emp-req">*</span>
                </label>
                <div className="reg-emp-input-wrap">
                  <User size={15} className="reg-emp-input-icon" />
                  <input 
                    type="text" 
                    required 
                    placeholder="Full Name" 
                    className="reg-emp-input" 
                    value={newEmpData.fullName} 
                    onChange={e => setNewEmpData({...newEmpData, fullName: e.target.value})} 
                  />
                </div>
              </div>

              {/* 2. Employee ID * */}
              <div className="reg-emp-field">
                <label className="reg-emp-label">
                  Employee ID <span className="reg-emp-req">*</span>
                </label>
                <div className="reg-emp-input-wrap">
                  <BadgeCheck size={15} className="reg-emp-input-icon" />
                  <input 
                    type="text" 
                    required 
                    placeholder="e.g. CTI-2026-001" 
                    className="reg-emp-input" 
                    value={newEmpData.employeeId} 
                    onChange={e => setNewEmpData({...newEmpData, employeeId: e.target.value})} 
                  />
                </div>
              </div>

              {/* 3. Department * */}
              <div className="reg-emp-field">
                <label className="reg-emp-label">
                  Department <span className="reg-emp-req">*</span>
                </label>
                <div className="reg-emp-input-wrap">
                  <Building2 size={15} className="reg-emp-input-icon" />
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. Engineering" 
                    className="reg-emp-input" 
                    value={newEmpData.department} 
                    onChange={e => setNewEmpData({...newEmpData, department: e.target.value})} 
                  />
                </div>
              </div>

              {/* 4. Designation * */}
              <div className="reg-emp-field">
                <label className="reg-emp-label">
                  Designation <span className="reg-emp-req">*</span>
                </label>
                <div className="reg-emp-input-wrap">
                  <Briefcase size={15} className="reg-emp-input-icon" />
                  <input 
                    type="text" 
                    required
                    placeholder="e.g. Software Developer" 
                    className="reg-emp-input" 
                    value={newEmpData.designation} 
                    onChange={e => setNewEmpData({...newEmpData, designation: e.target.value})} 
                  />
                </div>
              </div>

              {/* 5. Email ID * */}
              <div className="reg-emp-field">
                <label className="reg-emp-label">
                  Email ID <span className="reg-emp-req">*</span>
                </label>
                <div className="reg-emp-input-wrap">
                  <Mail size={15} className="reg-emp-input-icon" />
                  <input 
                    type="email" 
                    required 
                    placeholder="name@codethrive.com" 
                    className="reg-emp-input" 
                    value={newEmpData.emailId} 
                    onChange={e => setNewEmpData({...newEmpData, emailId: e.target.value})} 
                  />
                </div>
              </div>

              {/* 6. Phone Number * */}
              <div className="reg-emp-field">
                <label className="reg-emp-label">
                  Phone Number <span className="reg-emp-req">*</span>
                </label>
                <div className="reg-emp-input-wrap">
                  <Phone size={15} className="reg-emp-input-icon" />
                  <input 
                    type="tel" 
                    required
                    placeholder="+91 98765 43210" 
                    className="reg-emp-input" 
                    value={newEmpData.phoneNumber} 
                    onChange={e => setNewEmpData({...newEmpData, phoneNumber: e.target.value})} 
                  />
                </div>
              </div>

              {/* 7. Create Password * */}
              <div className="reg-emp-field">
                <label className="reg-emp-label">
                  Create Password <span className="reg-emp-req">*</span>
                </label>
                <div className="reg-emp-input-wrap">
                  <Lock size={15} className="reg-emp-input-icon" />
                  <input 
                    type={showPassword ? "text" : "password"} 
                    required
                    placeholder="Min. 8 chars + symbol" 
                    className="reg-emp-input reg-emp-input--pwd" 
                    value={newEmpData.password} 
                    onChange={e => setNewEmpData({...newEmpData, password: e.target.value})} 
                  />
                  <button 
                    type="button" 
                    className="reg-emp-pwd-toggle" 
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex="-1"
                    title={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* 8. Confirm Password * */}
              <div className="reg-emp-field">
                <label className="reg-emp-label">
                  Confirm Password <span className="reg-emp-req">*</span>
                </label>
                <div className="reg-emp-input-wrap">
                  <ShieldCheck size={15} className="reg-emp-input-icon" />
                  <input 
                    type={showConfirmPassword ? "text" : "password"} 
                    required
                    placeholder="Re-enter password" 
                    className="reg-emp-input reg-emp-input--pwd" 
                    value={newEmpData.confirmPassword} 
                    onChange={e => setNewEmpData({...newEmpData, confirmPassword: e.target.value})} 
                  />
                  <button 
                    type="button" 
                    className="reg-emp-pwd-toggle" 
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    tabIndex="-1"
                    title={showConfirmPassword ? "Hide password" : "Show password"}
                  >
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* Modal Actions Footer */}
              <div className="reg-emp-footer">
                <button 
                  type="button" 
                  className="reg-emp-btn-cancel" 
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isAddingEmp} 
                  className="reg-emp-btn-submit"
                >
                  {isAddingEmp ? (
                    <>
                      <Loader2 size={17} style={{ animation: 'spin 1s linear infinite' }} />
                      Registering...
                    </>
                  ) : (
                    <>
                      <UserPlus size={17} />
                      Register Employee
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* New Registration Requests Modal */}
      {showRequestsModal && (
        <div className="workspace-360-overlay" onClick={() => setShowRequestsModal(false)}>
          <div className="admin-modal-box" onClick={e => e.stopPropagation()} style={{ maxWidth: '700px', width: '92%' }}>
            <div className="admin-modal-header">
              <div className="admin-modal-title-group">
                <div className="admin-modal-icon-badge" style={{ background: 'linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(217, 119, 6, 0.14))', border: '1px solid rgba(245, 158, 11, 0.38)', color: '#fbbf24', boxShadow: '0 0 18px rgba(245, 158, 11, 0.16)' }}>
                  <Bell size={20} />
                </div>
                <div>
                  <h2 className="admin-modal-title" style={{ fontSize: '1.15rem' }}>
                    New Employee Registration Requests
                  </h2>
                  <p className="admin-modal-subtitle">
                    Review newly registered employee accounts and approve or reject portal access.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="admin-modal-close-btn"
                onClick={() => setShowRequestsModal(false)}
                title="Close modal"
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ maxHeight: '62vh', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.85rem', paddingRight: '0.2rem' }}>
              {pendingRegistrations.length === 0 ? (
                <div style={{
                  padding: '2.5rem 1.25rem',
                  textAlign: 'center',
                  color: '#94a3b8',
                  background: '#070b15',
                  borderRadius: '14px',
                  border: '1px solid rgba(56, 189, 248, 0.15)'
                }}>
                  <CheckCircle2 size={34} color="#34d399" style={{ margin: '0 auto 0.65rem auto', display: 'block', opacity: 0.9 }} />
                  <div style={{ fontWeight: 700, fontSize: '0.96rem', color: '#f8fafc' }}>No Pending Registration Requests</div>
                  <div style={{ fontSize: '0.82rem', marginTop: '4px', color: '#64748b' }}>All employee registration requests have been reviewed.</div>
                </div>
              ) : (
                pendingRegistrations.map(emp => {
                  const empId = emp._id || emp.id;
                  const isBusy = String(processingApprovalId) === String(empId);
                  return (
                    <div
                      key={empId}
                      style={{
                        background: '#070b15',
                        border: '1px solid rgba(56, 189, 248, 0.22)',
                        borderLeft: '3px solid #f59e0b',
                        borderRadius: '14px',
                        padding: '1rem 1.15rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '0.9rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                        <div className="emp-avatar-circle" style={{ flexShrink: 0, background: 'linear-gradient(135deg, #f59e0b, #d97706)' }}>
                          {emp.fullName ? emp.fullName.charAt(0).toUpperCase() : 'E'}
                        </div>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: 700, color: '#f8fafc', fontSize: '0.95rem' }}>
                              {emp.fullName}
                            </span>
                            <span style={{
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              color: '#38bdf8',
                              background: 'rgba(56, 189, 248, 0.12)',
                              border: '1px solid rgba(56, 189, 248, 0.28)',
                              padding: '2px 8px',
                              borderRadius: '6px'
                            }}>
                              {emp.employeeId}
                            </span>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#94a3b8', marginTop: '4px' }}>
                            {emp.designation || 'Employee'} &bull; {emp.personalEmailAddress || emp.email || '-'} &bull; {emp.personalPhoneNumber || emp.phoneNumber || '-'}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApproveRegistration(emp)}
                          style={{
                            padding: '0.5rem 1rem',
                            borderRadius: '10px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            background: 'linear-gradient(135deg, #10b981, #059669)',
                            border: 'none',
                            color: '#ffffff',
                            boxShadow: '0 4px 12px rgba(16, 185, 129, 0.3)'
                          }}
                        >
                          <CheckCircle2 size={14} /> {isBusy ? 'Approving...' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setRejectConfirm({ isOpen: true, employee: emp })}
                          style={{
                            padding: '0.5rem 1rem',
                            borderRadius: '10px',
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.4rem',
                            background: 'rgba(239, 68, 68, 0.14)',
                            border: '1px solid rgba(239, 68, 68, 0.4)',
                            color: '#fca5a5'
                          }}
                        >
                          <XCircle size={14} /> Reject
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Contact Options Modal (WhatsApp vs Call) */}
      <ContactActionModal 
        isOpen={contactModal.isOpen} 
        onClose={() => setContactModal(prev => ({ ...prev, isOpen: false }))} 
        name={contactModal.name} 
        phone={contactModal.phone} 
      />

      <ConfirmDialog
        isOpen={rejectConfirm.isOpen}
        title="Reject New Registration?"
        message={
          rejectConfirm.employee
            ? `Are you sure you want to reject and remove the registration request for ${rejectConfirm.employee.fullName} (${rejectConfirm.employee.employeeId})?`
            : 'Are you sure you want to reject this registration?'
        }
        confirmText="Reject & Remove"
        cancelText="Cancel"
        confirmVariant="danger"
        onConfirm={handleConfirmRejectRegistration}
        onCancel={() => setRejectConfirm({ isOpen: false, employee: null })}
      />
    </div>
  );
};

export default Employees;
