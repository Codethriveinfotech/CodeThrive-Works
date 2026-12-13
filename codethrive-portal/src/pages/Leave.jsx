import React, { useState, useEffect } from 'react';
import api from '../utils/api';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Calendar, PlusCircle, CheckCircle2, Clock, 
  AlertCircle, CalendarRange, Sparkles, Filter, 
  FileText, ArrowUpRight, Search, RefreshCw, UserCheck, ShieldCheck, MessageSquare, Eye, X
} from 'lucide-react';
import { formatDate } from '../utils/dateUtils';
import DateInput from '../components/common/DateInput';
import DailyQuoteBanner from '../components/common/DailyQuoteBanner';
import { getFastCache, setFastCache } from '../utils/fastCache';
import './Admin.css';
import './Leave.css';

const Leave = () => {
  const { user } = useAuth();
  const cachedLeave = getFastCache('cti_leave_data');
  const [data, setData] = useState(() => cachedLeave || { requests: [], casualLeaveBalance: 12, sickLeaveBalance: 12, paidLeaveBalance: 15, pendingRequests: 0 });
  const [loading, setLoading] = useState(() => !cachedLeave);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [readingReasonModal, setReadingReasonModal] = useState(null);
  const [submittedLeaveWhatsAppUrl, setSubmittedLeaveWhatsAppUrl] = useState(null);

  const initialFormState = {
    leaveType: 'Casual',
    customCategory: '',
    startDate: '',
    endDate: '',
    reason: ''
  };

  const [formData, setFormData] = useState(initialFormState);

  useEffect(() => {
    fetchLeaves();

    const handleLeaveSync = () => {
      fetchLeaves();
    };
    window.addEventListener('cti_leaves_updated', handleLeaveSync);
    return () => window.removeEventListener('cti_leaves_updated', handleLeaveSync);
  }, []);

  const fetchLeaves = async () => {
    try {
      if (!getFastCache('cti_leave_data')) {
        setLoading(true);
      }
      let apiRequests = [];
      let summaryData = {};
      try {
        const res = await api.get('/leaves/my-leaves');
        if (res.data?.data) {
          summaryData = res.data.data;
          apiRequests = res.data.data.requests || [];
        }
      } catch (err) {
        console.warn('Backend API offline or empty, using fallback leave data', err);
      }

      // Sync with cti_shared_leaves in localStorage (cleaning legacy demo items)
      const rawShared = JSON.parse(localStorage.getItem('cti_shared_leaves') || '[]');
      const localShared = rawShared.filter(l => {
        if (!l || !l._id) return false;
        const idStr = l._id.toString();
        if (idStr.startsWith('l-shared-') || idStr.startsWith('l-demo-') || idStr.startsWith('l-mock-')) return false;
        if (l.reason?.toLowerCase().includes('personal family commitments')) return false;
        if (l.startDate === '9/10/2026' || l.startDate === '2026-09-10') return false;
        return true;
      });
      localStorage.setItem('cti_shared_leaves', JSON.stringify(localShared));

      const myEmpId = user?.employeeId;
      const myUserId = user?._id || user?.id;
      const myEmail = (user?.email || '').toLowerCase();
      const myLocal = localShared.filter(l => {
        if (myEmpId && (l.employeeId === myEmpId || l.employee?.employeeId === myEmpId)) return true;
        if (myUserId && (l.employee?._id === myUserId || l.employee === myUserId)) return true;
        if (myEmail && (l.employee?.email?.toLowerCase() === myEmail || l.email?.toLowerCase() === myEmail)) return true;
        return false;
      });

      // Merge localShared and API requests
      const mergedMap = new Map();
      apiRequests.forEach(r => mergedMap.set(r._id, r));
      myLocal.forEach(r => mergedMap.set(r._id, r));

      const mergedRequests = Array.from(mergedMap.values());

      const finalLeaves = {
        ...summaryData,
        requests: mergedRequests
      };
      setData(finalLeaves);
      setFastCache('cti_leave_data', finalLeaves);
    } catch (err) {
      console.warn('Error fetching leaves', err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchLeaves();
  };

  const buildHRWhatsAppUrl = (leaveRecord) => {
    const hrPhone = '919489510499';

    const empName = user?.fullName || user?.name || 'Employee User';
    const empId = user?.employeeId || 'CTI-EMP-001';
    const empRole = user?.role || user?.designation || 'Software Engineer';

    const categoryTitle = leaveRecord.leaveType === 'Others'
      ? `Others (${leaveRecord.customCategory || 'Custom Reason'})`
      : `${leaveRecord.leaveType} Leave`;

    const daysCount = calcDays(leaveRecord.startDate, leaveRecord.endDate) || 1;

    const messageText =
`NEW LEAVE APPLICATION SUBMITTED

APPLICANT DETAILS:
Name: ${empName}
Employee ID: ${empId}
Role: ${empRole}

TIME-OFF DETAILS:
Leave Category: ${categoryTitle}
Start Date: ${leaveRecord.startDate}
End Date: ${leaveRecord.endDate}
Total Duration: ${daysCount} ${daysCount === 1 ? 'Day' : 'Days'}
Reason / Notes: ${leaveRecord.reason}`;

    return `https://api.whatsapp.com/send?phone=${hrPhone}&text=${encodeURIComponent(messageText)}`;
  };

  const handleApplyLeave = async (e) => {
    e.preventDefault();

    const finalCategory = formData.leaveType === 'Others' && formData.customCategory
      ? `Others (${formData.customCategory})`
      : formData.leaveType;

    // Open HR Mam WhatsApp synchronously inside submit handler before async await so browsers never block it
    const whatsappUrl = buildHRWhatsAppUrl(formData);
    try {
      window.open(whatsappUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {}
    setSubmittedLeaveWhatsAppUrl(whatsappUrl);

    const newLeaveObj = {
      _id: 'l-local-' + Date.now(),
      employee: {
        _id: user?._id || 'emp_1',
        fullName: user?.fullName || user?.name || 'Employee User',
        employeeId: user?.employeeId || 'CTI-EMP-001',
        email: user?.email || 'emp@codethrive.com',
        role: user?.role || 'Software Engineer'
      },
      employeeId: user?.employeeId || 'CTI-EMP-001',
      leaveType: finalCategory,
      startDate: formData.startDate,
      endDate: formData.endDate,
      reason: formData.reason,
      status: 'Pending',
      createdAt: new Date().toISOString()
    };

    // Save to cti_shared_leaves so Admin Portal instantly sees it
    try {
      const localShared = JSON.parse(localStorage.getItem('cti_shared_leaves') || '[]');
      const updatedShared = [newLeaveObj, ...localShared];
      localStorage.setItem('cti_shared_leaves', JSON.stringify(updatedShared));
      window.dispatchEvent(new CustomEvent('cti_leaves_updated', { detail: newLeaveObj }));
    } catch (err) {
      console.warn('LocalStorage error', err);
    }

    try {
      const res = await api.post('/leaves', { ...formData, leaveType: finalCategory });
      if (res.data?.data?._id) {
        newLeaveObj._id = res.data.data._id;
      }
    } catch (err) {
      console.warn('API call fallback for leave application', err);
    } finally {
      setData(prev => ({
        ...prev,
        pendingRequests: (prev.pendingRequests || 0) + 1,
        requests: [newLeaveObj, ...(prev.requests || [])]
      }));
      setIsModalOpen(false);
      setFormData(initialFormState);
    }
  };

  const safeRequests = Array.isArray(data.requests) ? data.requests : [];

  const filteredRequests = safeRequests.filter(req => {
    const matchesTab = activeTab === 'All' || req.status === activeTab || req.leaveType === activeTab;
    const matchesSearch = (req.reason || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (req.leaveType || '').toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  // Calculate day difference for preview & balances
  const calcDays = (start, end) => {
    if (!start || !end) return 0;
    const s = new Date(start);
    const e = new Date(end);
    const diff = Math.round((e - s) / (1000 * 60 * 60 * 24)) + 1;
    return diff > 0 ? diff : 0;
  };

  // Calculate dynamic monthly leaves & unpaid leave count (>2 days per month threshold)
  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();

  let currentMonthLeaveDays = 0;
  let explicitUnpaidDays = 0;

  safeRequests.forEach(req => {
    if (req.status === 'Rejected') return;
    const start = req.startDate ? new Date(req.startDate) : new Date();
    const end = req.endDate ? new Date(req.endDate) : start;
    const days = calcDays(start, end) || 1;

    if (start.getMonth() === currentMonth && start.getFullYear() === currentYear) {
      currentMonthLeaveDays += days;
    }
    if (req.leaveType === 'Unpaid') {
      explicitUnpaidDays += days;
    }
  });

  const monthlyExceededUnpaid = currentMonthLeaveDays > 2 ? (currentMonthLeaveDays - 2) : 0;
  const totalUnpaidDays = Math.max(monthlyExceededUnpaid, explicitUnpaidDays, data.unpaidLeaveDays || 0);

  const requestedDays = calcDays(formData.startDate, formData.endDate);

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', flexDirection: 'column', gap: '1rem' }}>
      <div className="loader-small" style={{ width: '42px', height: '42px', borderWidth: '3px' }}></div>
      <p style={{ color: '#94a3b8', fontSize: '0.95rem' }}>Loading Leave Workspace...</p>
    </div>
  );

  return (
    <motion.div 
      className="leave-workspace-container"
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
    >
      {/* --------------------------------------------------------------------------
          1. HERO HEADER
         -------------------------------------------------------------------------- */}
      <div className="leave-hero-banner">
        <div className="leave-hero-left">
          <h1 className="leave-hero-title">
            <CalendarRange size={26} className="leave-title-icon" /> Leave Management
          </h1>
          <p className="leave-hero-subtitle">
            Track casual and sick balances, monitor unpaid leaves (when monthly limit exceeds 2 days), and submit time-off requests seamlessly.
          </p>
          <DailyQuoteBanner variant="hero-quote" showBadge={false} />
        </div>

        <div className="leave-hero-right">
          <button className="leave-apply-btn" onClick={() => setIsModalOpen(true)}>
            <PlusCircle size={19} />
            <span>Apply for Leave</span>
          </button>
        </div>
      </div>

      {/* --------------------------------------------------------------------------
          2. LEAVE BALANCE METRIC CARDS (4 ANIMATED CARDS)
         -------------------------------------------------------------------------- */}
      {/* 2. LEAVE BALANCE METRIC CARDS (4 ANIMATED CARDS) */}
      <div className="leave-metrics-grid">
        {/* Card 1: Casual Leave */}
        <div className="stat-card stat-card-emerald" title="Casual Leave Balance">
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-emerald">
              <CheckCircle2 size={18} />
            </div>
            <span className="stat-tag tag-emerald">
              <span className="beacon-dot"></span> AVAILABLE
            </span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{data.casualLeaveBalance || 12} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>days</span></h3>
            <p className="stat-title">Casual Leave Balance</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Annual Quota: 12 Days</span>
            <span className="stat-active-pill pill-emerald">Casual</span>
          </div>
        </div>

        {/* Card 2: Sick Leave */}
        <div className="stat-card stat-card-amber" title="Sick Leave Balance">
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-amber">
              <AlertCircle size={18} />
            </div>
            <span className="stat-tag tag-amber">SICK LEAVE</span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{data.sickLeaveBalance !== undefined ? data.sickLeaveBalance : 12} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>days</span></h3>
            <p className="stat-title">Sick Leave Balance</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Annual Quota: 12 Days</span>
            <span className="stat-active-pill pill-amber">Sick</span>
          </div>
        </div>

        {/* Card 3: Unpaid Leave */}
        <div className="stat-card stat-card-red" title="Unpaid Leave">
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-red">
              <AlertCircle size={18} />
            </div>
            <span className="stat-tag tag-red">UNPAID</span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number" style={{ color: totalUnpaidDays > 0 ? '#f87171' : '#fff' }}>
              {totalUnpaidDays} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>{totalUnpaidDays === 1 ? 'day' : 'days'}</span>
            </h3>
            <p className="stat-title">Unpaid Leave</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">{currentMonthLeaveDays > 2 ? `Exceeded 2d limit (${currentMonthLeaveDays}d)` : 'Monthly limit: 2 days max'}</span>
            <span className="stat-active-pill pill-red">LWP</span>
          </div>
        </div>

        {/* Card 4: Pending Approvals */}
        <div className="stat-card stat-card-purple" title="Pending Approvals">
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-purple">
              <Clock size={18} />
            </div>
            <span className="stat-tag tag-purple">PENDING</span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{data.pendingRequests || 0} <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-muted)' }}>requests</span></h3>
            <p className="stat-title">Pending Approvals</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Awaiting Manager Review</span>
            <span className="stat-active-pill pill-purple">Review</span>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------------
          3. WORKSPACE TOOLBAR (SEARCH & TAB FILTERS)
         -------------------------------------------------------------------------- */}
      <div className="leave-toolbar-card">
        <div className="leave-search-box">
          <Search size={17} className="search-icon" />
          <input 
            type="text" 
            placeholder="Search leave requests by reason or type..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="leave-filter-tabs">
          <button 
            className={`tab-pill ${activeTab === 'All' ? 'active' : ''}`}
            onClick={() => setActiveTab('All')}
          >
            All Requests ({safeRequests.length})
          </button>
          <button 
            className={`tab-pill ${activeTab === 'Approved' ? 'active' : ''}`}
            onClick={() => setActiveTab('Approved')}
          >
            Approved
          </button>
          <button 
            className={`tab-pill ${activeTab === 'Pending' ? 'active' : ''}`}
            onClick={() => setActiveTab('Pending')}
          >
            Pending
          </button>
          <button 
            className={`tab-pill ${activeTab === 'Rejected' ? 'active' : ''}`}
            onClick={() => setActiveTab('Rejected')}
          >
            Rejected
          </button>
        </div>
      </div>

      {/* --------------------------------------------------------------------------
          4. LEAVE REQUESTS TABLE / LIST
         -------------------------------------------------------------------------- */}
      <div className="leave-table-card">
        {safeRequests.length === 0 ? (
          <div className="leave-empty-state">
            <div className="empty-icon-ring">
              <Calendar size={40} />
            </div>
            <h3>No Leave Requests Recorded</h3>
            <p>You haven't requested any time off yet. Click below to submit your first leave application.</p>
            <button className="btn-primary-glow" onClick={() => setIsModalOpen(true)}>
              <PlusCircle size={18} /> Apply for Leave
            </button>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="leave-empty-state">
            <p>No leave requests matched your filter parameters.</p>
            <button className="btn-outline-glass" onClick={() => { setActiveTab('All'); setSearchQuery(''); }}>Reset Filters</button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="leave-data-table">
              <thead>
                <tr>
                  <th>Leave Type</th>
                  <th>Duration & Dates</th>
                  <th>Days</th>
                  <th>Reason</th>
                  <th>Applied Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence>
                  {filteredRequests.map(req => {
                    const start = new Date(req.startDate);
                    const end = new Date(req.endDate);
                    const days = calcDays(req.startDate, req.endDate) || 1;
                    const appliedOn = req.createdAt ? formatDate(req.createdAt) : 'Today';

                    return (
                      <motion.tr 
                        key={req._id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        whileHover={{ background: 'rgba(255, 255, 255, 0.03)' }}
                      >
                        <td>
                          <span className={`leave-type-pill ${req.leaveType?.toLowerCase() || 'casual'}`}>
                            {req.leaveType} Leave
                          </span>
                        </td>
                        <td>
                          <div className="date-range-cell">
                            <span className="dates">{formatDate(req.startDate)} - {formatDate(req.endDate)}</span>
                          </div>
                        </td>
                        <td>
                          <span className="days-count-badge">{days} {days === 1 ? 'day' : 'days'}</span>
                        </td>
                        <td className="reason-cell">
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                            <span style={{ 
                              maxWidth: '180px', 
                              overflow: 'hidden', 
                              textOverflow: 'ellipsis', 
                              whiteSpace: 'nowrap',
                              color: '#cbd5e1',
                              fontSize: '0.84rem'
                            }}>
                              {req.reason}
                            </span>
                            {req.reason && (req.reason.length > 26 || req.reason.includes('\n')) && (
                              <button
                                type="button"
                                onClick={() => setReadingReasonModal(req)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '0.25rem',
                                  padding: '0.2rem 0.5rem',
                                  borderRadius: '6px',
                                  background: 'rgba(56, 189, 248, 0.12)',
                                  border: '1px solid rgba(56, 189, 248, 0.35)',
                                  color: '#38bdf8',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  transition: 'all 0.2s ease',
                                  flexShrink: 0
                                }}
                                title="Click to read full leave application reason"
                              >
                                <Eye size={12} />
                                <span>Read More</span>
                              </button>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="applied-date">{appliedOn}</span>
                        </td>
                        <td>
                          <StatusBadge status={req.status || 'Pending'} />
                        </td>
                      </motion.tr>
                    );
                  })}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* --------------------------------------------------------------------------
          5. APPLY FOR LEAVE MODAL
         -------------------------------------------------------------------------- */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title="Apply for Time-Off / Leave"
      >
        <form onSubmit={handleApplyLeave} className="exec-modal-form">
          <div className="form-group-pro">
            <label className="form-label-pro">Leave Category</label>
            <select 
              className="input-field-pro" 
              required 
              value={formData.leaveType} 
              onChange={e => setFormData({...formData, leaveType: e.target.value})}
            >
              <option value="Casual">Casual Leave (CL)</option>
              <option value="Sick">Sick Leave (SL)</option>
              <option value="Paid">Earned / Paid Leave (PL)</option>
              <option value="Unpaid">Unpaid Leave (LWP)</option>
              <option value="Others">Others (Specify Custom Type)</option>
            </select>
          </div>

          {formData.leaveType === 'Others' && (
            <div className="form-group-pro">
              <label className="form-label-pro">Specify Custom Leave Type / Reason *</label>
              <input 
                type="text" 
                className="input-field-pro" 
                required 
                placeholder="" 
                value={formData.customCategory || ''} 
                onChange={e => setFormData({...formData, customCategory: e.target.value})} 
              />
            </div>
          )}

          <div className="form-row-2col">
            <div className="form-group-pro">
              <label className="form-label-pro">Start Date</label>
              <DateInput 
                className="input-field-pro" 
                required 
                value={formData.startDate} 
                onChange={e => setFormData({...formData, startDate: e.target.value})} 
              />
            </div>
            <div className="form-group-pro">
              <label className="form-label-pro">End Date</label>
              <DateInput 
                className="input-field-pro" 
                required 
                value={formData.endDate} 
                onChange={e => setFormData({...formData, endDate: e.target.value})} 
              />
            </div>
          </div>

          {requestedDays > 0 && (
            <div className="duration-preview-box">
              <Clock size={15} color="#60a5fa" />
              <span>Calculated Leave Duration: <strong>{requestedDays} {requestedDays === 1 ? 'Business Day' : 'Business Days'}</strong></span>
            </div>
          )}

          <div className="form-group-pro">
            <label className="form-label-pro">Reason & Notes</label>
            <textarea 
              className="input-field-pro" 
              rows="3" 
              required 
              placeholder="State the reason for your time-off request..." 
              value={formData.reason} 
              onChange={e => setFormData({...formData, reason: e.target.value})}
            ></textarea>
          </div>

          <div className="modal-actions-footer">
            <button type="button" className="btn-outline-glass" onClick={() => setIsModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary-glow">
              Submit Leave Request
            </button>
          </div>
        </form>
      </Modal>

      {/* Read Full Leave Reason Modal */}
      <Modal
        isOpen={Boolean(readingReasonModal)}
        onClose={() => setReadingReasonModal(null)}
        maxWidth="590px"
        title={
          <span className="leave-reason-modal-title">
            <span className="leave-reason-title-icon">
              <FileText size={16} />
            </span>
            <span>Leave Application Dossier</span>
          </span>
        }
      >
        {readingReasonModal && (() => {
          const totalDays = calcDays(readingReasonModal.startDate, readingReasonModal.endDate) || 1;
          const startStr = formatDate(readingReasonModal.startDate);
          const endStr = formatDate(readingReasonModal.endDate);
          const dateLabel = startStr === endStr ? startStr : `${startStr} – ${endStr}`;
          const appliedLabel = readingReasonModal.createdAt
            ? formatDate(readingReasonModal.createdAt)
            : 'Portal Record';

          return (
            <div className="leave-reason-shell">
              <div className="leave-reason-summary-grid">
                <div className="leave-reason-kpi-card">
                  <span className="leave-reason-kpi-label">Leave Category</span>
                  <div className="leave-reason-kpi-value">
                    <span className={`leave-type-pill ${readingReasonModal.leaveType?.toLowerCase() || 'casual'}`}>
                      {readingReasonModal.leaveType} Leave
                    </span>
                  </div>
                </div>

                <div className="leave-reason-kpi-card">
                  <span className="leave-reason-kpi-label">Schedule &amp; Duration</span>
                  <div className="leave-reason-kpi-value leave-reason-duration-stack">
                    <span className="leave-reason-days-count">
                      <Clock size={13} color="#38bdf8" />
                      <span>{totalDays} {totalDays === 1 ? 'Business Day' : 'Business Days'}</span>
                    </span>
                    <span className="leave-reason-dates-sub">{dateLabel}</span>
                  </div>
                </div>

                <div className="leave-reason-kpi-card">
                  <span className="leave-reason-kpi-label">Approval Status</span>
                  <div className="leave-reason-kpi-value">
                    <StatusBadge status={readingReasonModal.status || 'Pending'} />
                  </div>
                </div>
              </div>

              <div className="leave-reason-letter-card">
                <div className="leave-reason-letter-head">
                  <span className="leave-reason-box-label">
                    <FileText size={13} />
                    <span>Official Leave Application</span>
                  </span>
                  <span className="leave-reason-applied-date">
                    <Calendar size={12} color="#38bdf8" />
                    <span>Applied: {appliedLabel}</span>
                  </span>
                </div>
                <div className="leave-reason-letter-body">
                  <p className="leave-reason-box-text">
                    {readingReasonModal.reason || 'No specific reason provided.'}
                  </p>
                </div>
              </div>

              <div className="leave-reason-footer">
                <span className="leave-reason-footer-meta">
                  Submitted via CodeThrive HR Portal
                </span>
                <button
                  type="button"
                  onClick={() => setReadingReasonModal(null)}
                  className="leave-reason-close-btn"
                >
                  Close
                </button>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* WhatsApp Sent / Direct Link Toast Banner */}
      {submittedLeaveWhatsAppUrl && (
        <div style={{
          position: 'fixed', bottom: '24px', right: '24px', zIndex: 9999,
          background: 'linear-gradient(135deg, #064e3b 0%, #065f46 100%)',
          border: '1px solid rgba(52, 211, 153, 0.4)',
          borderRadius: '14px', padding: '1rem 1.25rem',
          boxShadow: '0 12px 30px rgba(0,0,0,0.4)',
          display: 'flex', alignItems: 'center', gap: '1rem',
          maxWidth: '420px', color: '#fff'
        }}>
          <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <MessageSquare size={18} color="#fff" />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: '0.92rem', color: '#ecfdf5' }}>Leave Submitted to HR!</div>
            <div style={{ fontSize: '0.76rem', color: '#a7f3d0' }}>Priyavadhana (+91 94895 10499)</div>
          </div>
          <a
            href={submittedLeaveWhatsAppUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              padding: '0.45rem 0.85rem', borderRadius: '8px',
              background: '#25D366', color: '#fff', fontWeight: 700,
              fontSize: '0.8rem', textDecoration: 'none', display: 'inline-flex',
              alignItems: 'center', gap: '0.3rem', whiteSpace: 'nowrap'
            }}
          >
            <span>Open Chat</span>
            <ArrowUpRight size={14} />
          </a>
          <button
            onClick={() => setSubmittedLeaveWhatsAppUrl(null)}
            style={{ background: 'transparent', border: 'none', color: '#a7f3d0', cursor: 'pointer', padding: '4px' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

    </motion.div>
  );
};

export default Leave;
// Ultra-clean Executive Leave Workspace

