import React, { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import api from '../utils/api';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import { useAuth } from '../context/AuthContext';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircle2, Clock, AlertCircle, Play, 
  Search, Filter, Calendar, RefreshCw, LayoutGrid, 
  List, ArrowUpRight, Sparkles, AlertTriangle, ChevronRight,
  Layers, CheckSquare, Edit3, Eye, X, SlidersHorizontal, Award, FileText
} from 'lucide-react';
import { formatDate } from '../utils/dateUtils';
import DailyQuoteBanner from '../components/common/DailyQuoteBanner';
import { getFastCache, setFastCache } from '../utils/fastCache';
import './MyTasks.css';

const MyTasks = () => {
  const { user } = useAuth();
  const location = useLocation();
  const cachedTasks = getFastCache('cti_my_tasks');
  const [tasks, setTasks] = useState(() => cachedTasks || []);
  const [loading, setLoading] = useState(() => !cachedTasks);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeChip, setActiveChip] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'

  // Modal State
  const [selectedTask, setSelectedTask] = useState(null);
  const [selectedTaskDetail, setSelectedTaskDetail] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [taskBreakdownType, setTaskBreakdownType] = useState(null);
  const [isBreakdownModalOpen, setIsBreakdownModalOpen] = useState(false);
  const [isUpdateModalOpen, setIsUpdateModalOpen] = useState(false);
  const [updateData, setUpdateData] = useState({
    progressPercentage: 0,
    status: '',
    comment: ''
  });

  useEffect(() => {
    fetchTasks();

    const handleTaskSync = () => {
      fetchTasks();
    };
    window.addEventListener('cti_tasks_updated', handleTaskSync);
    return () => window.removeEventListener('cti_tasks_updated', handleTaskSync);
  }, []);

  // Parse filter parameter from URL (e.g. /employee/tasks?filter=Pending)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const filterParam = params.get('filter');
    if (filterParam) {
      if (['Pending', 'Completed', 'In Progress', 'Urgent'].includes(filterParam)) {
        setActiveChip(filterParam);
      } else if (filterParam === 'Total' || filterParam === 'All') {
        setActiveChip('All');
      }
    }
  }, [location.search]);

  const isSeedTask = (t) => {
    const title = t?.title || '';
    if (title.includes('OAuth Authentication & JWT Refresh Tokens') ||
        title.includes('Glassmorphic Admin Dashboard Theme') ||
        title.includes('End-to-End API Integration Testing') ||
        title.includes('Implement Neon PostgreSQL Migration')) {
      return true;
    }
    return false;
  };

  const fetchTasks = async () => {
    try {
      if (!getFastCache('cti_my_tasks')) {
        setLoading(true);
      }
      const res = await api.get('/tasks/my-tasks').catch(() => ({ data: { data: [] } }));
      let fetched = (res.data?.data || []).filter(t => !isSeedTask(t));

      // Merge with shared enterprise tasks from Admin (matching this employee)
      const sharedTasks = JSON.parse(localStorage.getItem('cti_shared_tasks') || '[]');
      const myName = (user?.fullName || user?.name || '').toLowerCase();
      const myEmpId = (user?.employeeId || '').toLowerCase();
      const myUserId = (user?._id || user?.id || '').toLowerCase();

      const mySharedTasks = sharedTasks.filter(t => {
        if (!t || isSeedTask(t)) return false;
        const assigneeObj = (t.assignedTo && typeof t.assignedTo === 'object') ? t.assignedTo : (t.assignedToDetails || {});
        const assignedStrId = typeof t.assignedTo === 'string' ? t.assignedTo.toLowerCase() : '';
        const assignedName = (assigneeObj.fullName || assigneeObj.name || '').toLowerCase();
        const assignedId = (assigneeObj.employeeId || assigneeObj._id || assigneeObj.id || assignedStrId || '').toLowerCase();
        if (assignedId && myEmpId && (assignedId === myEmpId || myEmpId.includes(assignedId))) return true;
        if (assignedId && myUserId && assignedId === myUserId) return true;
        if (assignedName && myName && (assignedName.includes(myName) || myName.includes(assignedName))) return true;
        if ((myName.includes('deepak') || myEmpId.includes('8272026')) && (assignedName.includes('deepak') || assignedId.includes('8272026'))) return true;
        return false;
      });

      // Merge with any cached tasks stored locally for this employee
      const empIdKey = user?._id || user?.id || user?.employeeId;
      const cached = empIdKey ? (JSON.parse(localStorage.getItem(`cti_tasks_${empIdKey}`) || '[]')).filter(t => !isSeedTask(t)) : [];

      const allMerged = [...mySharedTasks, ...cached, ...fetched];
      const taskMap = new Map();
      allMerged.forEach(t => {
        if (t && (t._id || t.taskId) && !isSeedTask(t)) {
          taskMap.set(t._id || t.taskId, t);
        }
      });

      const finalClean = Array.from(taskMap.values());
      setTasks(finalClean);
      setFastCache('cti_my_tasks', finalClean);
    } catch (err) {
      console.warn('API fetch failed or offline, initializing tasks state', err);
      const sharedTasks = JSON.parse(localStorage.getItem('cti_shared_tasks') || '[]');
      const empIdKey = user?._id || user?.id || user?.employeeId;
      const cached = empIdKey ? (JSON.parse(localStorage.getItem(`cti_tasks_${empIdKey}`) || '[]')).filter(t => !isSeedTask(t)) : [];
      const allMerged = [...sharedTasks, ...cached];
      const taskMap = new Map();
      allMerged.forEach(t => {
        if (t && (t._id || t.taskId) && !isSeedTask(t)) {
          taskMap.set(t._id || t.taskId, t);
        }
      });
      setTasks(Array.from(taskMap.values()));
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchTasks();
  };

  const openViewDetailsModal = (task) => {
    setSelectedTaskDetail(task);
    setIsDetailModalOpen(true);
  };

  const openStatBreakdownModal = (type) => {
    setTaskBreakdownType(type);
    setIsBreakdownModalOpen(true);
  };

  const deriveStatusFromProgress = (pct) => {
    if (pct >= 100) return 'Completed';
    if (pct <= 0) return 'Pending';
    return 'In Progress';
  };

  const handleStatusSelectChange = (newStatus) => {
    setUpdateData(prev => {
      let nextPct = prev.progressPercentage;
      if (newStatus === 'Completed') nextPct = 100;
      else if (newStatus === 'Pending') nextPct = 0;
      else if (newStatus === 'In Progress' && (nextPct <= 0 || nextPct >= 100)) nextPct = 50;
      return { ...prev, status: newStatus, progressPercentage: nextPct };
    });
  };

  const handleProgressSliderChange = (rawPct) => {
    const clamped = Math.max(0, Math.min(100, Number(rawPct) || 0));
    setUpdateData(prev => ({
      ...prev,
      progressPercentage: clamped,
      status: deriveStatusFromProgress(clamped)
    }));
  };

  const openUpdateModal = (task) => {
    setSelectedTask(task);
    const rawStatus = task.status;
    const normalizedStatus = ['Pending', 'In Progress', 'Completed'].includes(rawStatus)
      ? rawStatus
      : (rawStatus === 'Approved' ? 'Completed' : (['Not Started', 'Blocked', 'On Hold'].includes(rawStatus) ? 'Pending' : 'In Progress'));
    setUpdateData({
      progressPercentage: task.progressPercentage || 0,
      status: normalizedStatus,
      comment: ''
    });
    setIsUpdateModalOpen(true);
  };

  const handleUpdateTask = async (e) => {
    e.preventDefault();
    if (!selectedTask) return;

    let apiTask = null;
    try {
      const res = await api.put(`/tasks/${selectedTask._id}/progress`, updateData).catch(() => null);
      apiTask = res?.data?.data || null;
    } catch (e) {}

    const updatedTask = {
      ...selectedTask,
      ...(apiTask || {}),
      progressPercentage: apiTask?.progressPercentage ?? updateData.progressPercentage,
      status: apiTask?.status || updateData.status,
      lastUpdated: new Date().toISOString()
    };

    setTasks(prev => prev.map(t => (t._id === selectedTask._id || t.taskId === selectedTask.taskId) ? updatedTask : t));

    // Update shared tasks storage so Admin sees the progress in real-time
    const sharedTasks = JSON.parse(localStorage.getItem('cti_shared_tasks') || '[]');
    const existsInShared = sharedTasks.some(t => t._id === selectedTask._id || t.taskId === selectedTask.taskId);
    const updatedShared = existsInShared
      ? sharedTasks.map(t => (t._id === selectedTask._id || t.taskId === selectedTask.taskId) ? updatedTask : t)
      : [updatedTask, ...sharedTasks];
    localStorage.setItem('cti_shared_tasks', JSON.stringify(updatedShared));

    const empIdKey = user?._id || user?.id || user?.employeeId;
    if (empIdKey) {
      const localCached = JSON.parse(localStorage.getItem(`cti_tasks_${empIdKey}`) || '[]');
      const existsInLocal = localCached.some(t => t._id === selectedTask._id || t.taskId === selectedTask.taskId);
      const updatedLocal = existsInLocal
        ? localCached.map(t => (t._id === selectedTask._id || t.taskId === selectedTask.taskId) ? updatedTask : t)
        : [updatedTask, ...localCached];
      localStorage.setItem(`cti_tasks_${empIdKey}`, JSON.stringify(updatedLocal));
    }

    window.dispatchEvent(new CustomEvent('cti_tasks_updated'));
    setIsUpdateModalOpen(false);
  };

  // Filter Logic
  const safeTasks = Array.isArray(tasks) ? tasks : [];

  const filteredTasks = safeTasks.filter(task => {
    const title = task?.title || '';
    const desc = task?.description || '';
    const id = task?.taskId || '';
    
    const matchesSearch = title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          desc.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          id.toLowerCase().includes(searchQuery.toLowerCase());
    
    // Status Filter Chip vs Dropdown
    let matchesStatus = true;
    if (activeChip === 'In Progress') {
      matchesStatus = task?.status === 'In Progress' || task?.status === 'Ready for Review';
    } else if (activeChip === 'Pending') {
      matchesStatus = task?.status === 'Pending' || task?.status === 'Not Started' || task?.status === 'Assigned' || task?.status === 'Blocked' || task?.status === 'On Hold';
    } else if (activeChip === 'Completed') {
      matchesStatus = task?.status === 'Completed' || task?.status === 'Approved';
    } else if (activeChip === 'Urgent') {
      matchesStatus = task?.priority === 'Urgent' || task?.priority === 'High';
    } else if (statusFilter !== 'All') {
      matchesStatus = task?.status === statusFilter;
    }

    const matchesPriority = priorityFilter === 'All' || task?.priority === priorityFilter;

    return matchesSearch && matchesStatus && matchesPriority;
  });

  // Metrics
  const totalTasks = safeTasks.length;
  const completedTasks = safeTasks.filter(t => t?.status === 'Completed' || t?.status === 'Approved').length;
  const inProgressTasks = safeTasks.filter(t => t?.status === 'In Progress' || t?.status === 'Ready for Review').length;
  const pendingTasks = safeTasks.filter(t => t?.status === 'Pending' || t?.status === 'Not Started' || t?.status === 'Assigned' || t?.status === 'Blocked' || t?.status === 'On Hold').length;
  const urgentTasks = safeTasks.filter(t => (t?.priority === 'Urgent' || t?.priority === 'High') && t?.status !== 'Completed').length;

  // Framer Motion Animation Variants
  const containerVariants = {
    hidden: { opacity: 0, y: 15 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4, staggerChildren: 0.08 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.3 } }
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', flexDirection: 'column', gap: '1rem' }}>
      <div className="loader-small" style={{ width: '42px', height: '42px', borderWidth: '3px' }}></div>
      <p style={{ color: '#94a3b8', fontSize: '0.95rem' }}>Loading Workspace Tasks...</p>
    </div>
  );

  const userNameDisplay = user?.fullName || user?.name || user?.email?.split('@')[0] || 'Employee';

  return (
    <motion.div 
      className="tasks-page-container"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* --------------------------------------------------------------------------
          1. HERO HEADER BANNER
         -------------------------------------------------------------------------- */}
      <div className="tasks-hero">
        <div className="tasks-hero-ambient" />
        <div className="hero-main-content">
          <h1 className="tasks-hero-title">
            <CheckSquare size={26} className="tasks-title-icon" /> My Tasks
          </h1>
          <p className="tasks-hero-subtitle">
            Track and complete your assigned deliverables with real-time status updates.
          </p>
          <DailyQuoteBanner variant="hero-quote" showBadge={false} />
        </div>

        <div className="hero-right-actions">
          <div className="tasks-assignee-card">
            <div className="assignee-avatar-frame">
              {user?.profilePhoto ? (
                <img src={user.profilePhoto} alt={userNameDisplay} className="assignee-avatar-img" />
              ) : (
                <span className="assignee-avatar-initials">{userNameDisplay.charAt(0).toUpperCase()}</span>
              )}
              <span className="assignee-status-dot" title="Active Lead"></span>
            </div>
            <div className="assignee-info">
              <span className="assignee-label">Assigned Lead</span>
              <span className="assignee-name">{userNameDisplay}</span>
              <span className="assignee-role">{user?.designation || 'Software Developer'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------------------
          2. STAT METRICS CARDS (RICH INTERACTIVE STATUS)
         -------------------------------------------------------------------------- */}
      <div className="task-stats-grid">
        <motion.div 
          className={`task-stat-card stat-total clickable ${activeChip === 'All' && statusFilter === 'All' ? 'active' : ''}`} 
          variants={itemVariants}
          onClick={() => { setActiveChip('All'); setStatusFilter('All'); openStatBreakdownModal('All'); }}
          title="Click to view all assigned tasks"
        >
          <div className="stat-card-top-row">
            <div className="stat-icon-wrapper total">
              <Layers size={22} />
            </div>
            <span className="stat-header-pill total">All Tasks</span>
            <div className="stat-action-icon">
              <ArrowUpRight size={15} />
            </div>
          </div>
          <div className="stat-body">
            <span className="stat-count">{totalTasks}</span>
            <div className="stat-title-group">
              <span className="stat-title">Total Assigned</span>
              <span className="stat-subtext">Project backlog scope</span>
            </div>
          </div>
          <div className="stat-card-footer">
            <span className="stat-status-pill total">
              <Sparkles size={11} /> {totalTasks > 0 ? `${totalTasks} Active Deliverables` : 'Zero Backlog • Ready'}
            </span>
          </div>
          <div className="stat-accent-bar total"></div>
        </motion.div>

        <motion.div 
          className={`task-stat-card stat-pending clickable ${activeChip === 'Pending' ? 'active' : ''}`} 
          variants={itemVariants}
          onClick={() => { setActiveChip('Pending'); setStatusFilter('All'); openStatBreakdownModal('Pending'); }}
          title="Click to view pending tasks"
        >
          <div className="stat-card-top-row">
            <div className="stat-icon-wrapper pending">
              <Clock size={22} />
            </div>
            <span className="stat-header-pill pending">Pending</span>
            <div className="stat-action-icon">
              <ArrowUpRight size={15} />
            </div>
          </div>
          <div className="stat-body">
            <span className="stat-count">{pendingTasks}</span>
            <div className="stat-title-group">
              <span className="stat-title">Pending Action</span>
              <span className="stat-subtext">Requires action or review</span>
            </div>
          </div>
          <div className="stat-card-footer">
            <span className={`stat-status-pill ${pendingTasks > 0 ? 'pending-warn' : 'pending-clear'}`}>
              {pendingTasks > 0 ? (
                <><AlertTriangle size={11} /> {pendingTasks} Needs Attention</>
              ) : (
                <><CheckCircle2 size={11} /> All Clear • 0 Pending</>
              )}
            </span>
          </div>
          <div className="stat-accent-bar pending"></div>
        </motion.div>

        <motion.div 
          className={`task-stat-card stat-progress clickable ${activeChip === 'In Progress' ? 'active' : ''}`} 
          variants={itemVariants}
          onClick={() => { setActiveChip('In Progress'); setStatusFilter('All'); openStatBreakdownModal('In Progress'); }}
          title="Click to view in-progress tasks"
        >
          <div className="stat-card-top-row">
            <div className="stat-icon-wrapper progress">
              <Play size={22} />
            </div>
            <span className="stat-header-pill progress">Live Sprint</span>
            <div className="stat-action-icon">
              <ArrowUpRight size={15} />
            </div>
          </div>
          <div className="stat-body">
            <span className="stat-count">{inProgressTasks}</span>
            <div className="stat-title-group">
              <span className="stat-title">In Progress</span>
              <span className="stat-subtext">Active ongoing execution</span>
            </div>
          </div>
          <div className="stat-card-footer">
            <span className={`stat-status-pill ${inProgressTasks > 0 ? 'progress-active' : 'progress-idle'}`}>
              <Clock size={11} /> {inProgressTasks > 0 ? `${inProgressTasks} Sprints Active` : 'Standby • No Blockers'}
            </span>
          </div>
          <div className="stat-accent-bar progress"></div>
        </motion.div>

        <motion.div 
          className={`task-stat-card stat-completed clickable ${activeChip === 'Completed' ? 'active' : ''}`} 
          variants={itemVariants}
          onClick={() => { setActiveChip('Completed'); setStatusFilter('All'); openStatBreakdownModal('Completed'); }}
          title="Click to view completed tasks"
        >
          <div className="stat-card-top-row">
            <div className="stat-icon-wrapper completed">
              <CheckCircle2 size={22} />
            </div>
            <span className="stat-header-pill completed">Verified</span>
            <div className="stat-action-icon">
              <ArrowUpRight size={15} />
            </div>
          </div>
          <div className="stat-body">
            <span className="stat-count">{completedTasks}</span>
            <div className="stat-title-group">
              <span className="stat-title">Completed</span>
              <span className="stat-subtext">Delivered & verified</span>
            </div>
          </div>
          <div className="stat-card-footer">
            <span className="stat-status-pill completed">
              <Award size={11} /> {completedTasks > 0 ? `${completedTasks} Verified Done` : '100% Quality Target'}
            </span>
          </div>
          <div className="stat-accent-bar completed"></div>
        </motion.div>
      </div>



      {/* --------------------------------------------------------------------------
          4. FILTER & SEARCH CONTROL TOOLBAR
         -------------------------------------------------------------------------- */}
      <motion.div className="task-controls-toolbar" variants={itemVariants}>
        <div className="toolbar-top-row">
          {/* Search Box */}
          <div className="search-box-custom">
            <Search size={18} className="search-icon" />
            <input 
              type="text"
              placeholder="Search by Task Title or details..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className="clear-btn" onClick={() => setSearchQuery('')}>
                <X size={14} />
              </button>
            )}
          </div>

          {/* Select Dropdowns */}
          <div className="dropdown-filters-group">
            <div className="custom-select-wrapper">
              <Filter size={15} />
              <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setActiveChip('All'); }}>
                <option value="All">All Statuses</option>
                <option value="Assigned">Assigned</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>

            <div className="custom-select-wrapper">
              <AlertTriangle size={15} />
              <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value)}>
                <option value="All">All Priorities</option>
                <option value="Urgent">Urgent</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Filter Chips / Quick Tabs */}
        <div className="filter-chips-row">
          <button 
            className={`filter-chip ${activeChip === 'All' && statusFilter === 'All' ? 'active' : ''}`}
            onClick={() => { setActiveChip('All'); setStatusFilter('All'); }}
          >
            All Tasks <span className="chip-count-badge">{totalTasks}</span>
          </button>
          <button 
            className={`filter-chip ${activeChip === 'In Progress' ? 'active' : ''}`}
            onClick={() => { setActiveChip('In Progress'); setStatusFilter('All'); }}
          >
            In Progress <span className="chip-count-badge">{inProgressTasks}</span>
          </button>
          <button 
            className={`filter-chip ${activeChip === 'Pending' ? 'active' : ''}`}
            onClick={() => { setActiveChip('Pending'); setStatusFilter('All'); }}
          >
            Pending <span className="chip-count-badge">{pendingTasks}</span>
          </button>
          <button 
            className={`filter-chip ${activeChip === 'Completed' ? 'active' : ''}`}
            onClick={() => { setActiveChip('Completed'); setStatusFilter('All'); }}
          >
            Completed <span className="chip-count-badge">{completedTasks}</span>
          </button>
        </div>
      </motion.div>

      {/* --------------------------------------------------------------------------
          5. TASKS LIST / GRID PRESENTATION OR MODERN EMPTY STATE
         -------------------------------------------------------------------------- */}
      {safeTasks.length === 0 ? (
        <motion.div className="tasks-empty-container" variants={itemVariants}>
          <div className="empty-graphic-ring">
            <CheckSquare size={48} />
          </div>
          <h2 className="tasks-empty-title">No Tasks Assigned Yet</h2>
          <p className="tasks-empty-desc">
            You currently have no tasks assigned in your queue. When project leads or administrators assign tasks to you, they will appear right here with full tracking capabilities.
          </p>
        </motion.div>
      ) : filteredTasks.length === 0 ? (
        <motion.div className="tasks-empty-container" variants={itemVariants}>
          <div className="empty-graphic-ring" style={{ color: '#fbbf24', borderColor: 'rgba(245, 158, 11, 0.3)' }}>
            <Search size={48} />
          </div>
          <h2 className="tasks-empty-title">No Tasks Match Filters</h2>
          <p className="tasks-empty-desc">
            No tasks matched your current search term or selected status/priority criteria.
          </p>
          <button 
            onClick={() => { setSearchQuery(''); setActiveChip('All'); setStatusFilter('All'); setPriorityFilter('All'); }} 
            className="btn btn-primary"
            style={{ padding: '0.7rem 1.5rem', borderRadius: '12px' }}
          >
            Reset All Filters
          </button>
        </motion.div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW */
        <div className="tasks-grid-view">
          <AnimatePresence>
            {filteredTasks.map(task => {
              const isCompletedTask = ['completed', 'approved'].includes(String(task.status || '').toLowerCase());
              const dueClass = isCompletedTask ? 'completed-due' : (new Date(task.dueDate) < new Date() ? 'overdue' : 'due');
              return (
              <motion.div 
                key={task._id} 
                className="task-card-modern"
                layout
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.25 }}
              >
                <div className="task-card-top">
                  <div className="task-card-header">
                    <h3 className="task-card-title">{task.title}</h3>
                    <div className="task-badges-right">
                      <StatusBadge status={task.priority} />
                      <StatusBadge status={task.status} />
                    </div>
                  </div>

                  <p className="task-card-description">
                    {task.description || 'No detailed instructions provided for this task.'}
                  </p>
                </div>

                <div className="task-card-progress">
                  <div className="progress-label-flex">
                    <span>Task Progress</span>
                    <span style={{ color: isCompletedTask ? '#34d399' : '#38bdf8', fontWeight: 700 }}>{task.progressPercentage || 0}%</span>
                  </div>
                  <div className="mini-track-bar">
                    <div 
                      className={`mini-track-fill ${isCompletedTask ? 'completed' : ''}`}
                      style={{ width: `${task.progressPercentage || 0}%` }}
                    />
                  </div>
                </div>

                <div className="task-card-bottom">
                  <div className="task-dates-group">
                    <div className="task-date-row">
                      <Calendar size={13} />
                      <span>Assigned: {task.createdAt ? formatDate(task.createdAt) : 'Today'}</span>
                    </div>
                    {task.dueDate && (
                      <div className={`task-date-row ${dueClass}`}>
                        <Clock size={13} />
                        <span>Due: {formatDate(task.dueDate)}</span>
                      </div>
                    )}
                  </div>

                  <div className="task-card-actions">
                    <button className="btn-view-task" onClick={() => openViewDetailsModal(task)}>
                      <Eye size={14} /> View
                    </button>
                    <button className="btn-update-task" onClick={() => openUpdateModal(task)}>
                      <Edit3 size={14} /> Update
                    </button>
                  </div>
                </div>
              </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      ) : (
        /* LIST VIEW */
        <div className="tasks-list-view">
          <AnimatePresence>
            {filteredTasks.map(task => {
              const isCompletedTask = ['completed', 'approved'].includes(String(task.status || '').toLowerCase());
              const dueClass = isCompletedTask ? 'completed-due' : (new Date(task.dueDate) < new Date() ? 'overdue' : 'due');
              return (
              <motion.div 
                key={task._id} 
                className="task-row-modern"
                layout
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
              >
                <div className="task-row-left">
                  <div className="task-row-info">
                    <div className="task-row-header-meta">
                      <StatusBadge status={task.priority} />
                      <StatusBadge status={task.status} />
                    </div>
                    <h3 className="task-row-title" style={{ cursor: 'pointer' }} onClick={() => openViewDetailsModal(task)}>{task.title}</h3>
                    <p className="task-row-desc">{task.description}</p>
                  </div>
                </div>

                <div className="task-row-right">
                  <div className="task-row-progress-box">
                    <div className="progress-label-flex">
                      <span>Progress</span>
                      <span style={{ color: isCompletedTask ? '#34d399' : '#38bdf8' }}>{task.progressPercentage || 0}%</span>
                    </div>
                    <div className="mini-track-bar">
                      <div className={`mini-track-fill ${isCompletedTask ? 'completed' : ''}`} style={{ width: `${task.progressPercentage || 0}%` }} />
                    </div>
                  </div>

                  <div className="task-dates-group">
                    {task.dueDate && (
                      <div className={`task-date-row ${dueClass}`}>
                        <Clock size={13} />
                        <span>{formatDate(task.dueDate)}</span>
                      </div>
                    )}
                  </div>

                  <div className="task-card-actions">
                    <button className="btn-view-task" onClick={() => openViewDetailsModal(task)}>
                      <Eye size={14} /> View
                    </button>
                    <button className="btn-update-task" onClick={() => openUpdateModal(task)}>
                      <Edit3 size={14} /> Update
                    </button>
                  </div>
                </div>
              </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* --------------------------------------------------------------------------
          6. STAT BREAKDOWN MODAL (ON STAT CARD CLICK)
         -------------------------------------------------------------------------- */}
      <Modal 
        isOpen={isBreakdownModalOpen}
        onClose={() => setIsBreakdownModalOpen(false)}
        title={
          taskBreakdownType === 'Pending' 
            ? `Pending Action Tasks (${pendingTasks})` 
            : (taskBreakdownType === 'In Progress' 
                ? `In Progress Tasks (${inProgressTasks})`
                : (taskBreakdownType === 'Completed'
                    ? `Completed Tasks (${completedTasks})`
                    : `Total Assigned Tasks (${totalTasks})`))
        }
      >
        <div className="mytask-breakdown-list">
          {filteredTasks.length === 0 ? (
            <div className="mytask-empty-state">
              <CheckCircle2 size={36} color="#38bdf8" style={{ opacity: 0.55 }} />
              <p>No tasks currently in this category.</p>
            </div>
          ) : (
            filteredTasks.map(task => (
              <div key={task._id} className="mytask-breakdown-card">
                <div className="mytask-breakdown-top">
                  <h4 className="mytask-breakdown-title">{task.title}</h4>
                  <div className="mytask-breakdown-badges">
                    <StatusBadge status={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>
                </div>
                <p className="mytask-breakdown-desc">
                  {task.description || 'No detailed instructions provided.'}
                </p>
                <div className="mytask-breakdown-footer">
                  <div className="mytask-breakdown-meta">
                    <span className="mytask-progress-chip">
                      Progress: <strong>{task.progressPercentage || 0}%</strong>
                    </span>
                    {task.dueDate && (
                      <span className="mytask-due-chip">
                        Due: <strong>{formatDate(task.dueDate)}</strong>
                      </span>
                    )}
                  </div>
                  <button
                    className="mytask-modal-outline-btn"
                    onClick={() => {
                      setIsBreakdownModalOpen(false);
                      openViewDetailsModal(task);
                    }}
                  >
                    <Eye size={14} /> Full Overview
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* --------------------------------------------------------------------------
          7. DEDICATED TASK DETAILS OVERVIEW MODAL
         -------------------------------------------------------------------------- */}
      {selectedTaskDetail && (
        <Modal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          title="Task Details"
        >
          <div className="mytask-detail-shell">
            <div className="mytask-detail-head">
              <h3 className="mytask-detail-title">{selectedTaskDetail.title}</h3>
              <div className="mytask-breakdown-badges">
                <StatusBadge status={selectedTaskDetail.priority} />
                <StatusBadge status={selectedTaskDetail.status} />
              </div>
            </div>

            <div className="mytask-detail-desc-box">
              <span className="mytask-detail-section-label">
                <FileText size={13} /> Task Description &amp; Instructions
              </span>
              <p className="mytask-detail-desc-text">
                {selectedTaskDetail.description || 'No detailed instructions specified for this deliverable.'}
              </p>
            </div>

            <div className="mytask-meta-grid">
              <div className="mytask-meta-card">
                <div className="mytask-meta-icon mytask-meta-icon--blue">
                  <Calendar size={16} />
                </div>
                <div>
                  <span className="mytask-meta-label">Assigned Date</span>
                  <strong className="mytask-meta-value">
                    {selectedTaskDetail.createdAt ? formatDate(selectedTaskDetail.createdAt) : 'Today'}
                  </strong>
                </div>
              </div>

              <div className="mytask-meta-card">
                <div className="mytask-meta-icon mytask-meta-icon--amber">
                  <Clock size={16} />
                </div>
                <div>
                  <span className="mytask-meta-label">Target Due Date</span>
                  <strong className={`mytask-meta-value ${['completed', 'approved'].includes(String(selectedTaskDetail.status || '').toLowerCase()) ? '' : 'mytask-meta-value--amber'}`}>
                    {selectedTaskDetail.dueDate ? formatDate(selectedTaskDetail.dueDate) : 'N/A'}
                  </strong>
                </div>
              </div>
            </div>

            <div className="mytask-progress-box">
              <div className="mytask-progress-row">
                <span className="mytask-progress-title">Current Progress Rate</span>
                <strong className="mytask-progress-pct">{selectedTaskDetail.progressPercentage || 0}%</strong>
              </div>
              <div className="mytask-progress-track">
                <div
                  className="mytask-progress-fill"
                  style={{ width: `${selectedTaskDetail.progressPercentage || 0}%` }}
                />
              </div>
            </div>

            <div className="mytask-modal-footer">
              <button
                type="button"
                className="mytask-modal-outline-btn mytask-modal-outline-btn--lg"
                onClick={() => setIsDetailModalOpen(false)}
              >
                Close
              </button>
              <button
                type="button"
                className="mytask-modal-primary-btn"
                onClick={() => {
                  setIsDetailModalOpen(false);
                  openUpdateModal(selectedTaskDetail);
                }}
              >
                <Edit3 size={15} /> Update Progress &amp; Status
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* --------------------------------------------------------------------------
          8. UPDATE PROGRESS MODAL
         -------------------------------------------------------------------------- */}
      {selectedTask && (
        <Modal 
          isOpen={isUpdateModalOpen} 
          onClose={() => setIsUpdateModalOpen(false)} 
          title="Update Task Progress"
        >
          <div className="task-modal-body">
            <div className="modal-task-summary">
              <h4 className="modal-task-title">{selectedTask.title}</h4>
              <p className="modal-task-desc">{selectedTask.description || 'No description provided.'}</p>
            </div>

            <form onSubmit={handleUpdateTask} style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="mytask-form-label">Update Task Status</label>
                <select 
                  className="input-field mytask-form-input" 
                  value={updateData.status} 
                  onChange={e => handleStatusSelectChange(e.target.value)} 
                  required
                >
                  <option value="Pending">Pending</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Completed">Completed</option>
                </select>
              </div>

              <div className="range-slider-box">
                <div className="range-slider-label">
                  <span>Completion Percentage</span>
                  <span style={{ color: '#38bdf8', fontWeight: '700' }}>{updateData.progressPercentage}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="100" 
                  step="5"
                  value={updateData.progressPercentage} 
                  onChange={e => handleProgressSliderChange(e.target.value)}
                  className="custom-range-slider"
                />
                <div className="progress-presets-row">
                  {[0, 25, 50, 75, 100].map(pct => (
                    <button
                      key={pct}
                      type="button"
                      className={`progress-preset-pill ${updateData.progressPercentage === pct ? 'active' : ''}`}
                      onClick={() => handleProgressSliderChange(pct)}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="mytask-form-label">Update Notes / Remarks (Optional)</label>
                <textarea 
                  className="input-field mytask-form-input" 
                  rows="3" 
                  placeholder="Describe your current work completed, test results, or blockers..."
                  value={updateData.comment} 
                  onChange={e => setUpdateData({...updateData, comment: e.target.value})}
                ></textarea>
              </div>

              <div className="mytask-modal-footer">
                <button type="button" className="mytask-modal-outline-btn mytask-modal-outline-btn--lg" onClick={() => setIsUpdateModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="mytask-modal-primary-btn">
                  Save &amp; Apply Update
                </button>
              </div>
            </form>
          </div>
        </Modal>
      )}
    </motion.div>
  );
};

export default MyTasks;
