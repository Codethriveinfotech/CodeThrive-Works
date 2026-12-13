import React, { useState, useEffect, useMemo } from 'react';
import api from '../utils/api';
import Card from '../components/common/Card';
import StatusBadge from '../components/common/StatusBadge';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import { 
  CheckSquare, Plus, Search, Edit, Trash2, Calendar, Clock, 
  Briefcase, AlertCircle, CheckCircle2, TrendingUp, Sparkles, Filter, FileText, AlignLeft, UserCheck, Eye 
} from 'lucide-react';
import { formatDate } from '../utils/dateUtils';
import DateInput from '../components/common/DateInput';
import PageHero from '../components/common/PageHero';
import './Admin.css';

const DEFAULT_DEMO_TASKS = [];

const DEFAULT_DEMO_EMPLOYEES = [];

const AdminTasks = () => {
  const [tasks, setTasks] = useState(DEFAULT_DEMO_TASKS);
  const [employees, setEmployees] = useState(DEFAULT_DEMO_EMPLOYEES);
  const [loading, setLoading] = useState(true);
  
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [readingTaskModal, setReadingTaskModal] = useState(null);
  
  const [formData, setFormData] = useState({
    _id: '',
    title: '',
    description: '',
    assignedTo: '',
    priority: 'Medium',
    dueDate: '',
    status: 'Assigned'
  });

  useEffect(() => {
    fetchData();

    const handleTaskSync = () => {
      fetchData(true);
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') fetchData(true);
    };

    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') fetchData(true);
    }, 8000);

    window.addEventListener('cti_tasks_updated', handleTaskSync);
    window.addEventListener('storage', handleTaskSync);
    window.addEventListener('focus', handleTaskSync);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('cti_tasks_updated', handleTaskSync);
      window.removeEventListener('storage', handleTaskSync);
      window.removeEventListener('focus', handleTaskSync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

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

  const fetchData = async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      let tasksData = [];
      let empsData = [];
      let apiSuccess = false;
      try {
        const [taskRes, empRes] = await Promise.all([
          api.get('/tasks'),
          api.get('/employees')
        ]);
        tasksData = (Array.isArray(taskRes.data?.data) ? taskRes.data.data : (Array.isArray(taskRes.data) ? taskRes.data : [])).filter(t => !isSeedTask(t));
        empsData = Array.isArray(empRes.data?.data) ? empRes.data.data : (Array.isArray(empRes.data) ? empRes.data : []);
        apiSuccess = true;
      } catch (err) {
        console.warn('API error fetching tasks:', err);
      }

      const sharedTasks = JSON.parse(localStorage.getItem('cti_shared_tasks') || '[]');
      const taskMap = new Map();
      // Backend tasks are authoritative
      tasksData.forEach(t => {
        if (t && (t._id || t.taskId) && !isSeedTask(t)) {
          taskMap.set(t._id || t.taskId, t);
        }
      });
      // Merge only offline/local tasks (or all if API offline)
      sharedTasks.forEach(t => {
        const key = t?._id || t?.taskId;
        if (!key || isSeedTask(t) || taskMap.has(key)) return;
        const isLocalOnly = String(t._id || '').startsWith('t_') || String(t._id || '').startsWith('task_');
        if (!apiSuccess || isLocalOnly) {
          taskMap.set(key, t);
        }
      });

      const finalTasks = Array.from(taskMap.values());
      setTasks(finalTasks);
      localStorage.setItem('cti_shared_tasks', JSON.stringify(finalTasks));
      if (empsData.length > 0) {
        setEmployees(empsData);
      } else {
        setEmployees([
          { _id: 'emp_deepak', fullName: 'Deepakkumar M', employeeId: 'CTI8272026', designation: 'Software Developer', department: 'IT' },
          { _id: 'emp_kiruba', fullName: 'Kirubakaran', employeeId: 'CTI-DIR-002', designation: 'Managing Director', department: 'Executive Board' },
          { _id: 'emp_priya', fullName: 'Priyavadhana', employeeId: 'CTI-HR-001', designation: 'HR Operations Manager', department: 'HR' }
        ]);
      }
    } catch (err) {
      console.warn('Tasks load fallback:', err);
      setTasks([]);
    } finally {
      setLoading(false);
    }
  };

  const openCreateModal = () => {
    setIsEditing(false);
    setFormData({
      _id: '',
      title: '',
      description: '',
      assignedTo: '',
      priority: 'Medium',
      dueDate: '',
      status: 'Assigned'
    });
    setIsModalOpen(true);
  };

  const openEditModal = (task) => {
    setIsEditing(true);
    setFormData({
      _id: task._id,
      title: task.title,
      description: task.description || '',
      assignedTo: typeof task.assignedTo === 'object' ? (task.assignedTo?._id || task.assignedTo?.id || '') : (task.assignedTo || ''),
      priority: task.priority || 'Medium',
      dueDate: task.dueDate ? new Date(task.dueDate).toISOString().split('T')[0] : '',
      status: task.status || 'Assigned'
    });
    setIsModalOpen(true);
  };

  const handleDelete = async (taskId) => {
    if (window.confirm('Are you sure you want to delete this task?')) {
      try {
        await api.delete(`/tasks/${taskId}`);
      } catch (err) {
        console.warn('Deleted locally');
      }
      const updated = tasks.filter(t => t._id !== taskId && t.taskId !== taskId);
      setTasks(updated);
      localStorage.setItem('cti_shared_tasks', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('cti_tasks_updated'));
      alert('Task deleted successfully.');
    }
  };

  const handleQuickStatusChange = async (row, newStatus) => {
    const progressPercentage = newStatus === 'Completed' ? 100 : (newStatus === 'In Progress' ? 50 : 0);
    try {
      await api.put(`/tasks/${row._id}`, { status: newStatus, progressPercentage });
    } catch (err) {
      console.warn('Task status updated locally:', err);
    }
    const updatedList = tasks.map(t => (t._id === row._id || t.taskId === row.taskId) ? { ...t, status: newStatus, progressPercentage } : t);
    setTasks(updatedList);
    localStorage.setItem('cti_shared_tasks', JSON.stringify(updatedList));
    window.dispatchEvent(new CustomEvent('cti_tasks_updated'));
  };

  const isEmpBlocked = (emp) => {
    const eSt = String(emp?.status || '').trim().toLowerCase();
    const uSt = String(emp?.user?.status || '').trim().toLowerCase();
    return ['inactive', 'suspended', 'blocked'].includes(eSt) || ['inactive', 'suspended', 'blocked'].includes(uSt);
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'assignedTo' && value) {
      const chosen = employees.find(emp => (emp._id === value || emp.id === value));
      if (chosen && isEmpBlocked(chosen)) {
        alert(`This Employee ID (${chosen.employeeId || ''}) is blocked. No tasks can be created or performed for this account.`);
        setFormData({ ...formData, assignedTo: '' });
        return;
      }
    }
    setFormData({ ...formData, [name]: value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const assignedEmp = employees.find(emp => (emp._id === formData.assignedTo || emp.id === formData.assignedTo));
    const empSt = String(assignedEmp?.status || '').trim().toLowerCase();
    const usrSt = String(assignedEmp?.user?.status || '').trim().toLowerCase();
    if (assignedEmp && (['inactive', 'suspended', 'blocked'].includes(empSt) || ['inactive', 'suspended', 'blocked'].includes(usrSt))) {
      alert(`This Employee ID (${assignedEmp.employeeId || ''}) is blocked. Tasks cannot be assigned or updated for this account.`);
      return;
    }
    setSubmitting(true);
    
    let updatedTasksList = [];
    if (isEditing) {
      let savedTask = {
        ...formData,
        assignedTo: assignedEmp || formData.assignedTo
      };
      try {
        const res = await api.put(`/tasks/${formData._id}`, {
          title: formData.title,
          description: formData.description,
          assignedTo: formData.assignedTo,
          priority: formData.priority,
          dueDate: formData.dueDate || null,
          status: formData.status
        });
        if (res?.data?.data) {
          savedTask = {
            ...res.data.data,
            assignedTo: (typeof res.data.data.assignedTo === 'object' && res.data.data.assignedTo) ? res.data.data.assignedTo : (assignedEmp || formData.assignedTo)
          };
        }
      } catch (err) {
        console.warn('Task updated locally:', err);
      }
      updatedTasksList = tasks.map(t => t._id === formData._id ? { ...t, ...savedTask } : t);
      setTasks(updatedTasksList);
    } else {
      let newTask = {
        _id: 't_' + Date.now(),
        taskId: 'TSK-' + Math.floor(100 + Math.random() * 900),
        ...formData,
        assignedTo: assignedEmp || { _id: formData.assignedTo, fullName: 'Employee', employeeId: '', designation: 'Staff' },
        progressPercentage: 0,
        createdAt: new Date().toISOString()
      };
      try {
        const res = await api.post('/tasks', {
          title: formData.title,
          description: formData.description,
          assignedTo: formData.assignedTo,
          priority: formData.priority,
          dueDate: formData.dueDate || undefined,
          status: formData.status || 'Assigned'
        });
        if (res?.data?.data) {
          newTask = {
            ...newTask,
            ...res.data.data,
            assignedTo: (typeof res.data.data.assignedTo === 'object' && res.data.data.assignedTo) ? res.data.data.assignedTo : (assignedEmp || newTask.assignedTo)
          };
        }
      } catch (err) {
        console.warn('Task saved locally:', err);
      }
      updatedTasksList = [newTask, ...tasks];
      setTasks(updatedTasksList);
    }

    localStorage.setItem('cti_shared_tasks', JSON.stringify(updatedTasksList));
    window.dispatchEvent(new CustomEvent('cti_tasks_updated'));
    
    setIsModalOpen(false);
    setSubmitting(false);
    alert(`Task ${isEditing ? 'updated' : 'created'} successfully! Assigned employee will see this instantly.`);
  };

  const resolveAssignee = (row) => {
    if (row?.assignedTo && typeof row.assignedTo === 'object' && row.assignedTo.fullName) {
      return row.assignedTo;
    }
    if (row?.assignedToDetails && row.assignedToDetails.fullName) {
      return row.assignedToDetails;
    }
    const targetId = typeof row?.assignedTo === 'object' ? (row.assignedTo?._id || row.assignedTo?.id) : row?.assignedTo;
    if (targetId) {
      const found = employees.find(e => e._id === targetId || e.id === targetId || e.employeeId === targetId);
      if (found) return found;
    }
    return null;
  };

  const filteredTasks = useMemo(() => {
    if (!tasks) return [];
    return tasks.filter(t => {
      const assignee = resolveAssignee(t);
      const q = searchTerm.toLowerCase();
      const matchesSearch = !q || 
        t.title?.toLowerCase().includes(q) || 
        assignee?.fullName?.toLowerCase().includes(q) ||
        assignee?.employeeId?.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [tasks, employees, searchTerm, statusFilter]);

  const totalTasks = tasks.length;
  const inProgressTasks = tasks.filter(t => t.status === 'In Progress').length;
  const completedTasks = tasks.filter(t => t.status === 'Completed').length;
  const urgentTasks = tasks.filter(t => t.priority === 'Urgent' || t.priority === 'High').length;

  const columns = [
    { 
      header: 'Task Objective', 
      accessor: 'title', 
      render: (row) => {
        const fullTitle = row.title || '';
        const fullDesc = row.description || '';
        const isLongTitle = fullTitle.length > 65;
        const isLongDesc = fullDesc.length > 135 || fullDesc.includes('\n');
        const isLongContent = isLongTitle || isLongDesc;
        const displayTitle = isLongTitle ? `${fullTitle.slice(0, 62)}...` : fullTitle;
        const displayDesc = isLongDesc ? `${fullDesc.slice(0, 130)}...` : fullDesc;

        return (
          <div style={{ minWidth: '220px', maxWidth: '380px' }}>
            <span style={{ fontWeight: 700, color: '#ffffff', fontSize: '0.92rem', display: 'block' }}>{displayTitle}</span>
            {displayDesc && (
              <span style={{ fontSize: '0.75rem', color: '#94a3b8', display: 'block', marginTop: '2px', lineHeight: 1.45 }}>
                {displayDesc}
              </span>
            )}
            {isLongContent && (
              <button
                type="button"
                onClick={() => setReadingTaskModal(row)}
                style={{
                  marginTop: '0.35rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.2rem 0.55rem',
                  borderRadius: '6px',
                  background: 'rgba(56, 189, 248, 0.12)',
                  border: '1px solid rgba(56, 189, 248, 0.35)',
                  color: '#38bdf8',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                <Eye size={12} />
                <span>Read More</span>
              </button>
            )}
          </div>
        );
      }
    },
    { 
      header: 'Assigned Employee', 
      accessor: 'assignedTo', 
      render: (row) => {
        const assignee = resolveAssignee(row);
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: '150px' }}>
            <div className="emp-avatar-big" style={{ width: '32px', height: '32px', fontSize: '0.85rem' }}>
              {assignee?.fullName ? assignee.fullName.charAt(0).toUpperCase() : 'E'}
            </div>
            <div>
              <span style={{ fontWeight: 600, color: '#ffffff', display: 'block', fontSize: '0.88rem', whiteSpace: 'nowrap' }}>{assignee?.fullName || 'Unassigned'}</span>
              <span style={{ fontSize: '0.72rem', color: '#818cf8', whiteSpace: 'nowrap' }}>{assignee?.employeeId || ''}</span>
            </div>
          </div>
        );
      }
    },
    { 
      header: 'Priority', 
      accessor: 'priority', 
      render: (row) => {
        const priorityStyles = {
          Urgent: { bg: 'rgba(239, 68, 68, 0.2)', color: '#f87171', border: 'rgba(239, 68, 68, 0.4)' },
          High: { bg: 'rgba(245, 158, 11, 0.2)', color: '#fbbf24', border: 'rgba(245, 158, 11, 0.4)' },
          Medium: { bg: 'rgba(59, 130, 246, 0.2)', color: '#60a5fa', border: 'rgba(59, 130, 246, 0.4)' },
          Low: { bg: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: 'rgba(16, 185, 129, 0.4)' }
        };
        const style = priorityStyles[row.priority] || priorityStyles.Medium;
        return (
          <span style={{ 
            background: style.bg, color: style.color, border: `1px solid ${style.border}`,
            padding: '2px 8px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 
          }}>
            {row.priority}
          </span>
        );
      }
    },
    { 
      header: 'Due Date', 
      accessor: 'dueDate', 
      render: (row) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', color: '#cbd5e1' }}>
          <Calendar size={14} color="#818cf8" /> {row.dueDate ? formatDate(row.dueDate) : 'No Date'}
        </span>
      )
    },
    { 
      header: 'Status', 
      accessor: 'status', 
      render: (row) => {
        const s = (row.status || 'Assigned').toLowerCase();
        const borderCol = s === 'completed' ? 'rgba(16, 185, 129, 0.45)' : s === 'in progress' ? 'rgba(245, 158, 11, 0.45)' : s === 'pending' ? 'rgba(249, 115, 22, 0.45)' : 'rgba(99, 102, 241, 0.45)';
        const textCol = s === 'completed' ? '#34d399' : s === 'in progress' ? '#fbbf24' : s === 'pending' ? '#fb923c' : '#a5b4fc';
        const bgCol = s === 'completed' ? 'rgba(16, 185, 129, 0.14)' : s === 'in progress' ? 'rgba(245, 158, 11, 0.14)' : s === 'pending' ? 'rgba(249, 115, 22, 0.14)' : 'rgba(99, 102, 241, 0.14)';
        return (
          <select
            value={row.status || 'Assigned'}
            onChange={(e) => handleQuickStatusChange(row, e.target.value)}
            style={{
              background: bgCol,
              color: textCol,
              border: `1px solid ${borderCol}`,
              borderRadius: '8px',
              padding: '0.32rem 0.65rem',
              fontSize: '0.78rem',
              fontWeight: 700,
              cursor: 'pointer',
              outline: 'none'
            }}
          >
            <option value="Assigned" style={{ background: '#0f172a', color: '#a5b4fc' }}>Assigned</option>
            <option value="Pending" style={{ background: '#0f172a', color: '#fb923c' }}>Pending</option>
            <option value="In Progress" style={{ background: '#0f172a', color: '#fbbf24' }}>In Progress</option>
            <option value="Completed" style={{ background: '#0f172a', color: '#34d399' }}>Completed</option>
          </select>
        );
      }
    },
    { 
      header: 'Actions', 
      accessor: 'actions', 
      render: (row) => (
        <div style={{ display: 'flex', gap: '0.4rem' }}>
          <button className="btn btn-outline" style={{ padding: '0.35rem 0.6rem' }} onClick={() => openEditModal(row)} title="Edit Task"><Edit size={14} /></button>
          <button className="btn btn-outline" style={{ padding: '0.35rem 0.6rem', color: '#ef4444', borderColor: 'rgba(239,68,68,0.3)' }} onClick={() => handleDelete(row._id)} title="Delete Task"><Trash2 size={14} /></button>
        </div>
      )
    }
  ];

  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', flexDirection: 'column' }}>
        <div className="loader"></div>
        <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading Task Management Console...</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      
      {/* 1. HERO HEADER */}
      <PageHero
        icon={CheckSquare}
        tone="indigo"
        title="Task Management Console"
        subtitle="Create, Assign & Audit Employee Tasks with Priority Status & Due Date Tracking"
        actions={
          <button
            className="btn btn-primary"
            onClick={openCreateModal}
            style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.65rem 1.25rem', borderRadius: '10px', fontWeight: 700, fontSize: '0.88rem', boxShadow: '0 4px 18px rgba(99, 102, 241, 0.45)' }}
          >
            <Plus size={16} /> Create &amp; Assign Task
          </button>
        }
      />

      {/* 2. METRICS CARDS GRID */}
      <div className="metrics-grid">
        <div 
          className={`stat-card stat-card-indigo ${statusFilter === 'ALL' ? 'selected' : ''}`}
          onClick={() => setStatusFilter('ALL')}
          title="Click to view all tasks"
        >
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-indigo">
              <CheckSquare size={18} />
            </div>
            <span className="stat-tag tag-indigo">
              <span className="beacon-dot"></span> ALL TASKS
            </span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{totalTasks}</h3>
            <p className="stat-title">Total Tasks</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">System Workload</span>
            <span className="stat-active-pill pill-indigo">Active</span>
          </div>
        </div>

        <div 
          className={`stat-card stat-card-cyan ${statusFilter === 'In Progress' ? 'selected' : ''}`}
          onClick={() => setStatusFilter('In Progress')}
          title="Click to filter In Progress tasks"
        >
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-cyan">
              <Briefcase size={18} />
            </div>
            <span className="stat-tag tag-cyan">IN SPRINT</span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{inProgressTasks}</h3>
            <p className="stat-title">In Progress</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Active Execution</span>
            <span className="stat-active-pill pill-cyan">Running</span>
          </div>
        </div>

        <div 
          className={`stat-card stat-card-emerald ${statusFilter === 'Completed' ? 'selected' : ''}`}
          onClick={() => setStatusFilter('Completed')}
          title="Click to filter Completed tasks"
        >
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-emerald">
              <CheckCircle2 size={18} />
            </div>
            <span className="stat-tag tag-emerald">DELIVERED</span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{completedTasks}</h3>
            <p className="stat-title">Completed Tasks</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Verified Work</span>
            <span className="stat-active-pill pill-emerald">Done</span>
          </div>
        </div>

        <div 
          className="stat-card stat-card-amber"
          title="Urgent & High Priority Tasks"
        >
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-amber">
              <AlertCircle size={18} />
            </div>
            <span className="stat-tag tag-amber">ATTENTION</span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{urgentTasks}</h3>
            <p className="stat-title">Urgent / High Priority</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Critical Queue</span>
            <span className="stat-active-pill pill-amber">Urgent</span>
          </div>
        </div>
      </div>

      {/* 3. TASK TABLE WITH FILTERS */}
      <Card style={{ padding: 0 }}>
        <div className="admin-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', width: '100%' }}>
            <Search size={16} color="#64748b" />
            <input 
              type="text" 
              placeholder="Search tasks by title or assignee..." 
              style={{ background: 'transparent', border: 'none', color: '#fff', outline: 'none', fontSize: '0.9rem', width: '100%' }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', background: 'rgba(15, 23, 42, 0.8)', padding: '4px', borderRadius: '10px', overflowX: 'auto', maxWidth: '100%' }}>
            {['ALL', 'Assigned', 'Pending', 'In Progress', 'Completed'].map(st => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                style={{
                  background: statusFilter === st ? 'rgba(99, 102, 241, 0.25)' : 'transparent',
                  color: statusFilter === st ? '#818cf8' : '#94a3b8',
                  border: statusFilter === st ? '1px solid rgba(99, 102, 241, 0.4)' : 'none',
                  padding: '5px 12px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap'
                }}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <DataTable columns={columns} data={filteredTasks} searchable={false} itemsPerPage={10} />
      </Card>

      {/* CREATE / EDIT TASK MODAL */}
      <Modal 
        isOpen={isModalOpen} 
        onClose={() => setIsModalOpen(false)} 
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Sparkles size={19} color="#38bdf8" />
            <span>{isEditing ? 'Edit Task Details' : 'Create & Assign New Task'}</span>
          </div>
        }
      >
        <form onSubmit={handleSubmit} className="exec-modal-form">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label-pro" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <FileText size={14} color="#38bdf8" />
              <span>Task Title *</span>
            </label>
            <input type="text" className="input-field-pro" name="title" value={formData.title} onChange={handleChange} required placeholder="Enter concise task title..." />
          </div>
          
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label-pro" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <AlignLeft size={14} color="#38bdf8" />
              <span>Task Description &amp; Instructions</span>
            </label>
            <textarea className="input-field-pro" name="description" rows="3" value={formData.description} onChange={handleChange} placeholder="Provide detailed guidelines, key deliverables, and context for the employee..." style={{ resize: 'vertical', minHeight: '88px' }}></textarea>
          </div>
          
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label-pro" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <UserCheck size={14} color="#38bdf8" />
              <span>Assign To Employee *</span>
            </label>
            <select className="input-field-pro" name="assignedTo" value={formData.assignedTo} onChange={handleChange} required>
              <option value="">-- Choose Team Member --</option>
              {employees.map(emp => {
                const blocked = isEmpBlocked(emp);
                return (
                  <option key={emp._id} value={emp._id}>
                    {emp.fullName} ({emp.employeeId}) • {emp.department || 'Operations'}{blocked ? ' • BLOCKED' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="form-grid-2-pro">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label-pro" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <AlertCircle size={14} color="#38bdf8" />
                <span>Priority Level</span>
              </label>
              <select className="input-field-pro" name="priority" value={formData.priority} onChange={handleChange}>
                <option value="Low">Low Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="High">High Priority</option>
                <option value="Urgent">Urgent Priority</option>
              </select>
            </div>
            
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label-pro" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Calendar size={14} color="#38bdf8" />
                <span>Target Due Date</span>
              </label>
              <DateInput className="input-field-pro" name="dueDate" value={formData.dueDate} onChange={handleChange} />
            </div>
          </div>

          {isEditing && (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label-pro" style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <CheckCircle2 size={14} color="#38bdf8" />
                <span>Current Task Status</span>
              </label>
              <select className="input-field-pro" name="status" value={formData.status} onChange={handleChange}>
                <option value="Assigned">Assigned</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
              </select>
            </div>
          )}
          
          <div className="modal-actions-footer">
            <button 
              type="button" 
              className="btn-secondary-pro" 
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary-pro" 
              disabled={submitting}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
            >
              <Sparkles size={15} />
              <span>{submitting ? 'Saving...' : (isEditing ? 'Save Task Changes' : 'Assign Task Now')}</span>
            </button>
          </div>
        </form>
      </Modal>

      {/* Read Full Task Objective Modal */}
      {readingTaskModal && (
        <Modal
          isOpen={!!readingTaskModal}
          onClose={() => setReadingTaskModal(null)}
          maxWidth="600px"
          title={
            <span className="ct-dossier-title">
              <span className="ct-dossier-title-icon">
                <FileText size={16} />
              </span>
              <span>Task Objective Dossier</span>
            </span>
          }
        >
          <div className="ct-dossier-shell">
            <div className="ct-dossier-summary-grid">
              <div className="ct-dossier-kpi-card">
                <span className="ct-dossier-kpi-label">Assigned To</span>
                <div className="ct-dossier-kpi-value ct-dossier-duration-stack">
                  <span className="ct-dossier-main-val">
                    <UserCheck size={13} color="#38bdf8" />
                    <span>{resolveAssignee(readingTaskModal)?.fullName || 'Employee'}</span>
                  </span>
                  <span className="ct-dossier-sub-val">{resolveAssignee(readingTaskModal)?.employeeId || 'Team Member'}</span>
                </div>
              </div>

              <div className="ct-dossier-kpi-card">
                <span className="ct-dossier-kpi-label">Priority &amp; Status</span>
                <div className="ct-dossier-kpi-value" style={{ gap: '0.4rem', flexWrap: 'wrap' }}>
                  <StatusBadge status={readingTaskModal.priority || 'Medium'} />
                  <StatusBadge status={readingTaskModal.status || 'Assigned'} />
                </div>
              </div>

              <div className="ct-dossier-kpi-card">
                <span className="ct-dossier-kpi-label">Target Due Date</span>
                <div className="ct-dossier-kpi-value ct-dossier-duration-stack">
                  <span className="ct-dossier-main-val">
                    <Calendar size={13} color="#fbbf24" />
                    <span>{readingTaskModal.dueDate ? formatDate(readingTaskModal.dueDate) : 'No Due Date'}</span>
                  </span>
                  <span className="ct-dossier-sub-val">Schedule Deadline</span>
                </div>
              </div>
            </div>

            <div className="ct-dossier-letter-card">
              <div className="ct-dossier-letter-head">
                <span className="ct-dossier-box-label">
                  <FileText size={13} />
                  <span>Task Objective &amp; Instructions</span>
                </span>
                <span className="ct-dossier-applied-date">
                  <Calendar size={12} color="#38bdf8" />
                  <span>Assigned: {readingTaskModal.createdAt ? formatDate(readingTaskModal.createdAt) : 'Portal Record'}</span>
                </span>
              </div>
              <div className="ct-dossier-letter-body">
                <h4 style={{ margin: '0 0 0.55rem 0', fontSize: '1.06rem', fontWeight: 700, color: '#f8fafc', lineHeight: 1.4 }}>
                  {readingTaskModal.title}
                </h4>
                <p className="ct-dossier-box-text">
                  {readingTaskModal.description || 'No additional task description provided.'}
                </p>
              </div>
            </div>

            <div className="ct-dossier-footer">
              <span className="ct-dossier-footer-meta">
                Managed via CodeThrive Task Control
              </span>
              <button
                type="button"
                className="btn-secondary-pro"
                onClick={() => setReadingTaskModal(null)}
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default AdminTasks;
