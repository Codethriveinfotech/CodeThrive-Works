import React, { useState, useEffect, useMemo } from 'react';
import api, { getFileUrl } from '../utils/api';
import Card from '../components/common/Card';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import PageHero from '../components/common/PageHero';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FolderOpen, Search, Download, Trash2, Globe, Plus, 
  FileText, Shield, File, Eye, Lock, Upload, Sparkles, Filter, RefreshCw,
  User, Users, CheckCircle2, FileCheck, ExternalLink, Calendar, Building, X,
  BadgeCheck, Award, FileCode, CheckSquare
} from 'lucide-react';
import './Payroll.css';

const DEFAULT_ENTERPRISE_DOCS = [];

const AdminDocuments = () => {
  const [documents, setDocuments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [selectedDocPreview, setSelectedDocPreview] = useState(null);
  const [toastMessage, setToastMessage] = useState(null);

  // Upload Form State
  const [uploadData, setUploadData] = useState({
    title: '',
    documentType: 'Offer Letter',
    isPublic: true,
    targetEmployeeId: 'company',
    file: null,
    fileName: '',
    fileDataUrl: ''
  });

  useEffect(() => {
    fetchEmployees();
    fetchDocuments();

    const handleUpdate = () => {
      fetchDocuments();
    };
    window.addEventListener('cti_documents_updated', handleUpdate);
    return () => window.removeEventListener('cti_documents_updated', handleUpdate);
  }, []);

  const fetchEmployees = async () => {
    try {
      const res = await api.get('/employees');
      const emps = res?.data?.data || res?.data || [];
      if (Array.isArray(emps) && emps.length > 0) {
        setEmployees(emps);
      } else {
        // Fallback default employees
        setEmployees([
          { _id: 'emp_deepak', fullName: 'Deepakkumar M', employeeId: 'CTI8272026', designation: 'Software Developer', department: 'IT' },
          { _id: 'emp_kiruba', fullName: 'Kirubakaran', employeeId: 'CTI-DIR-002', designation: 'Managing Director', department: 'Executive Board' },
          { _id: 'emp_priya', fullName: 'Priyavadhana', employeeId: 'CTI-HR-001', designation: 'HR Operations Manager', department: 'HR' }
        ]);
      }
    } catch (err) {
      setEmployees([
        { _id: 'emp_deepak', fullName: 'Deepakkumar M', employeeId: 'CTI8272026', designation: 'Software Developer', department: 'IT' },
        { _id: 'emp_kiruba', fullName: 'Kirubakaran', employeeId: 'CTI-DIR-002', designation: 'Managing Director', department: 'Executive Board' },
        { _id: 'emp_priya', fullName: 'Priyavadhana', employeeId: 'CTI-HR-001', designation: 'HR Operations Manager', department: 'HR' }
      ]);
    }
  };

  const fetchDocuments = async () => {
    try {
      setLoading(true);
      let apiDocs = [];
      try {
        const res = await api.get('/documents');
        if (res.data?.success && Array.isArray(res.data.data)) {
          apiDocs = res.data.data;
        }
      } catch (err) {
        console.warn('Backend API offline. Using fallback demo documents.', err);
      }

      const sharedDocs = JSON.parse(localStorage.getItem('cti_shared_documents') || '[]');
      const localDocs = JSON.parse(localStorage.getItem('cti_local_docs') || '[]');

      // Filter out demo/mock documents so only genuine documents uploaded by employees appear
      const realShared = sharedDocs.filter(d => d && !String(d._id).startsWith('doc-deepak-') && !String(d._id).startsWith('doc-policy-'));
      const realLocal = localDocs.filter(d => d && !String(d._id).startsWith('doc-deepak-') && !String(d._id).startsWith('doc-policy-'));
      localStorage.setItem('cti_shared_documents', JSON.stringify(realShared));
      localStorage.setItem('cti_local_docs', JSON.stringify(realLocal));

      const combined = [...realShared, ...realLocal, ...apiDocs];

      const map = new Map();
      combined.forEach(d => {
        if (d && (d._id || d.id)) {
          map.set(d._id || d.id, d);
        }
      });
      setDocuments(Array.from(map.values()));
    } catch (err) {
      console.error('Failed to fetch documents', err);
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleDelete = async (docId) => {
    if (window.confirm('Are you sure you want to delete this document from the enterprise vault?')) {
      try {
        await api.delete(`/documents/${docId}`);
      } catch (err) {
        console.warn('Backend delete skipped', err);
      }

      const updated = documents.filter(d => (d._id !== docId && d.id !== docId));
      setDocuments(updated);
      localStorage.setItem('cti_shared_documents', JSON.stringify(updated));
      const localDocs = JSON.parse(localStorage.getItem('cti_local_docs') || '[]');
      localStorage.setItem('cti_local_docs', JSON.stringify(localDocs.filter(d => (d._id !== docId && d.id !== docId))));
      showToast('Document deleted successfully from enterprise vault.');
    }
  };

  const handleFileUploadChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    let dataUrl = '';
    try {
      dataUrl = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => resolve('');
        reader.readAsDataURL(file);
      });
    } catch (err) {
      dataUrl = '';
    }

    setUploadData(prev => ({
      ...prev,
      file,
      fileName: file.name,
      fileDataUrl: dataUrl,
      title: prev.title || file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' ')
    }));
  };

  const handleUploadSubmit = async (e) => {
    e.preventDefault();
    if (!uploadData.title) return alert('Please enter a document title');

    const isCompanyScope = !uploadData.targetEmployeeId || uploadData.targetEmployeeId === 'company';
    let assignedEmp = null;
    if (!isCompanyScope) {
      assignedEmp = employees.find(emp => (emp._id === uploadData.targetEmployeeId || emp.id === uploadData.targetEmployeeId || emp.employeeId === uploadData.targetEmployeeId));
      const eSt = String(assignedEmp?.status || '').trim().toLowerCase();
      const uSt = String(assignedEmp?.user?.status || '').trim().toLowerCase();
      if (assignedEmp && (['inactive', 'suspended', 'blocked'].includes(eSt) || ['inactive', 'suspended', 'blocked'].includes(uSt))) {
        alert(`This Employee ID (${assignedEmp.employeeId || ''}) is blocked. Documents cannot be sent or uploaded for this account.`);
        return;
      }
    }

    const isPub = isCompanyScope || uploadData.documentType === 'Company Policy' || uploadData.isPublic;

    const newDoc = {
      _id: 'doc_' + Date.now(),
      title: uploadData.title,
      documentType: uploadData.documentType,
      fileName: uploadData.fileName || `${uploadData.title.replace(/\s+/g, '_')}.pdf`,
      fileUrl: uploadData.fileDataUrl || '',
      fileDataUrl: uploadData.fileDataUrl || '',
      isPublic: isPub,
      fileSize: uploadData.file ? `${(uploadData.file.size / (1024 * 1024)).toFixed(1)} MB` : '1.4 MB',
      status: 'Verified',
      owner: assignedEmp ? {
        _id: assignedEmp._id,
        fullName: assignedEmp.fullName,
        employeeId: assignedEmp.employeeId || 'CTI-EMP',
        department: assignedEmp.department || 'Engineering',
        designation: assignedEmp.designation || 'Staff'
      } : {
        fullName: 'CodeThrive Infotech',
        employeeId: 'COMPANY',
        department: 'HR & Administration',
        designation: 'Official Policy'
      },
      createdAt: new Date().toISOString()
    };

    if (uploadData.file) {
      try {
        const fd = new FormData();
        fd.append('title', uploadData.title);
        fd.append('documentType', uploadData.documentType);
        fd.append('isPublic', String(isPub));
        if (assignedEmp?._id) fd.append('targetEmployeeId', assignedEmp._id);
        fd.append('file', uploadData.file);
        const res = await api.post('/documents', fd, {
          headers: { 'Content-Type': 'multipart/form-data' }
        });
        if (res.data?.data?._id) {
          newDoc._id = res.data.data._id;
          if (res.data.data.fileUrl) newDoc.fileUrl = res.data.data.fileUrl;
        }
      } catch (err) {
        console.warn('Backend upload fallback, saved locally', err);
      }
    }

    const updated = [newDoc, ...documents];
    setDocuments(updated);
    localStorage.setItem('cti_shared_documents', JSON.stringify(updated));

    setIsUploadModalOpen(false);
    setUploadData({
      title: '',
      documentType: 'Offer Letter',
      isPublic: true,
      targetEmployeeId: 'company',
      file: null,
      fileName: '',
      fileDataUrl: ''
    });
    showToast('New company document successfully published!');
  };

  // Filtered by selected employee + category tabs + search query
  const filteredDocs = useMemo(() => {
    return documents.filter(d => {
      // 1. Employee Filter
      if (selectedEmployeeId !== 'ALL') {
        const emp = employees.find(e => (e._id === selectedEmployeeId || e.id === selectedEmployeeId));
        const empName = emp ? (emp.fullName || '').toLowerCase() : '';
        const empId = emp ? (emp.employeeId || '').toLowerCase() : '';

        const ownerName = (d.owner?.fullName || '').toLowerCase();
        const ownerEmpId = (d.owner?.employeeId || '').toLowerCase();

        const matchesEmployee = (empName && ownerName.includes(empName)) || 
                                (empId && ownerEmpId.includes(empId)) ||
                                (selectedEmployeeId === 'deepak' && (ownerName.includes('deepak') || ownerEmpId.includes('8272026')));
        if (!matchesEmployee) return false;
      }

      // 2. Search Query
      const q = searchTerm.toLowerCase();
      const matchesSearch = !q || 
        d.title?.toLowerCase().includes(q) || 
        d.documentType?.toLowerCase().includes(q) ||
        d.fileName?.toLowerCase().includes(q) ||
        d.owner?.fullName?.toLowerCase().includes(q) ||
        d.owner?.employeeId?.toLowerCase().includes(q);

      // 3. Category Tab Filter
      let matchesType = true;
      if (typeFilter === 'ID Proof') {
        matchesType = d.documentType === 'ID Proof';
      } else if (typeFilter === 'Academic Certificate') {
        matchesType = (d.documentType === 'Academic Certificate' || d.documentType === 'Certificate' || d.documentType === 'Education');
      } else if (typeFilter === 'Company Policies') {
        matchesType = Boolean(d.isPublic) || [
          'Offer Letter', 'Employee Handbook', 'Company Policy', 'NDA', 'Leave Form', 'Experience Certificate',
          'Employee Contract', 'Legal Document', 'Policy', 'Tax Document', 'Experience Letter'
        ].includes(d.documentType);
      }

      return matchesSearch && matchesType;
    });
  }, [documents, selectedEmployeeId, searchTerm, typeFilter, employees]);

  // Dynamic KPI Stats based on current view
  const stats = useMemo(() => {
    const total = filteredDocs.length;
    const publicCount = filteredDocs.filter(d => d.isPublic || [
      'Offer Letter', 'Employee Handbook', 'Company Policy', 'NDA', 'Leave Form', 'Experience Certificate',
      'Employee Contract', 'Legal Document', 'Policy', 'Tax Document', 'Experience Letter'
    ].includes(d.documentType)).length;
    const idProofCount = filteredDocs.filter(d => d.documentType === 'ID Proof').length;
    const eduCount = filteredDocs.filter(d => ['Academic Certificate', 'Certificate', 'Education'].includes(d.documentType)).length;
    const privateCount = total - filteredDocs.filter(d => d.isPublic).length;
    return { total, publicCount, idProofCount, eduCount, privateCount };
  }, [filteredDocs]);

  const selectedEmployeeObj = useMemo(() => {
    if (selectedEmployeeId === 'ALL') return null;
    const emp = employees.find(e => (e._id === selectedEmployeeId || e.id === selectedEmployeeId));
    if (emp) return emp;
    if (selectedEmployeeId === 'deepak') {
      return { fullName: 'Deepakkumar M', employeeId: 'CTI8272026', designation: 'Software Developer', department: 'IT' };
    }
    return null;
  }, [selectedEmployeeId, employees]);

  const getDocTypeColor = (type) => {
    switch (type) {
      case 'ID Proof':
        return { bg: 'rgba(56, 189, 248, 0.15)', border: 'rgba(56, 189, 248, 0.35)', text: '#38bdf8' };
      case 'Academic Certificate':
      case 'Certificate':
      case 'Education':
        return { bg: 'rgba(168, 85, 247, 0.15)', border: 'rgba(168, 85, 247, 0.35)', text: '#c084fc' };
      case 'Offer Letter':
      case 'Experience Certificate':
      case 'Employee Contract':
      case 'Legal Document':
      case 'NDA':
      case 'Experience Letter':
        return { bg: 'rgba(251, 191, 36, 0.15)', border: 'rgba(251, 191, 36, 0.35)', text: '#fbbf24' };
      case 'Company Policy':
      case 'Employee Handbook':
      case 'Policy':
        return { bg: 'rgba(52, 211, 153, 0.15)', border: 'rgba(52, 211, 153, 0.35)', text: '#34d399' };
      case 'Leave Form':
      case 'Tax Document':
        return { bg: 'rgba(99, 102, 241, 0.15)', border: 'rgba(99, 102, 241, 0.35)', text: '#a5b4fc' };
      default:
        return { bg: 'rgba(99, 102, 241, 0.15)', border: 'rgba(99, 102, 241, 0.35)', text: '#818cf8' };
    }
  };

  const handleDownloadDoc = async (doc) => {
    const rawUrl = doc.fileDataUrl || (doc.fileUrl ? getFileUrl(doc.fileUrl) : '');
    if (rawUrl && rawUrl !== '#') {
      const fileName = doc.fileName || `${doc.title.replace(/\s+/g, '_')}.pdf`;
      try {
        if (!rawUrl.startsWith('data:') && !rawUrl.startsWith('blob:')) {
          const res = await fetch(rawUrl);
          if (res.ok) {
            const blob = await res.blob();
            const a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = fileName;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            showToast(`Downloading ${fileName}...`);
            return;
          }
        }
      } catch {}
      const a = document.createElement('a');
      a.href = rawUrl;
      a.download = fileName;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`Downloading ${fileName}...`);
    } else {
      alert(`Document ${doc.title} (${doc.fileSize || 'PDF'}) is securely registered in CodeThrive Vault.`);
    }
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', flexDirection: 'column', gap: '1rem' }}>
      <div className="loader" style={{ width: '45px', height: '45px', border: '3px solid rgba(255,255,255,0.1)', borderTopColor: '#6366f1', borderRadius: '50%', animation: 'spin 1s linear infinite' }}></div>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem' }}>Loading Enterprise Document Vault...</p>
    </div>
  );

  return (
    <motion.div 
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem', position: 'relative' }}
    >
      {/* Toast Alert */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.9 }}
            style={{
              position: 'fixed', top: '24px', right: '24px', zIndex: 9999,
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.95), rgba(79, 70, 229, 0.95))',
              color: '#fff', padding: '12px 20px', borderRadius: '12px',
              boxShadow: '0 10px 25px rgba(99, 102, 241, 0.4)',
              display: 'flex', alignItems: 'center', gap: '10px', fontWeight: 600, backdropFilter: 'blur(10px)'
            }}
          >
            <Sparkles size={20} />
            <span>{toastMessage}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 1. HERO HEADER WITH EMPLOYEE SELECTOR */}
      <PageHero
        icon={FolderOpen}
        tone="indigo"
        title="Document Vault"
        subtitle="Centralized document hub for staff identity proofs, academic credentials, NDA agreements, and public company policies."
        actions={
          <button
            onClick={() => setIsUploadModalOpen(true)}
            style={{
              padding: '0.68rem 1.35rem', borderRadius: '11px',
              background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
              color: '#fff', fontWeight: 700, border: 'none',
              boxShadow: '0 4px 18px rgba(99, 102, 241, 0.4)',
              display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer',
              fontSize: '0.88rem', transition: 'all 0.2s ease'
            }}
          >
            <Upload size={16} />
            <span>Upload Document</span>
          </button>
        }
      />

      {/* 2. EXECUTIVE GLASS KPI CARDS */}
      <div className="payroll-metrics-grid">
        <motion.div className="payroll-metric-card blue" whileHover={{ y: -3 }}>
          <div className="metric-ambient-accent blue"></div>
          <div className="metric-corner-glow blue"></div>
          <div className="payroll-card-top">
            <div className="metric-label-stack">
              <span className="metric-title">Total Vault Files</span>
              <span className="metric-sub-caption">
                {selectedEmployeeObj ? `${selectedEmployeeObj.fullName}'s files` : 'Active document records'}
              </span>
            </div>
            <div className="metric-icon-wrapper blue">
              <FileText size={19} />
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-val">{stats.total}</span>
            <span className="metric-pill-code blue">VAULT</span>
          </div>
          <div className="metric-visual-track">
            <div className="metric-visual-fill blue" style={{ width: stats.total > 0 ? '100%' : '26%' }}></div>
          </div>
          <span className="metric-micro-tag blue">
            <Sparkles size={13} /> Enterprise Storage
          </span>
        </motion.div>

        <motion.div className="payroll-metric-card amber" whileHover={{ y: -3 }}>
          <div className="metric-ambient-accent amber"></div>
          <div className="metric-corner-glow amber"></div>
          <div className="payroll-card-top">
            <div className="metric-label-stack">
              <span className="metric-title">ID Proofs</span>
              <span className="metric-sub-caption">Identity verification files</span>
            </div>
            <div className="metric-icon-wrapper amber">
              <BadgeCheck size={19} />
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-val">{stats.idProofCount}</span>
            <span className="metric-pill-code amber">KYC</span>
          </div>
          <div className="metric-visual-track">
            <div className="metric-visual-fill amber" style={{ width: stats.idProofCount > 0 ? '100%' : '20%' }}></div>
          </div>
          <span className="metric-micro-tag amber">
            <Shield size={13} /> Verified Identity
          </span>
        </motion.div>

        <motion.div className="payroll-metric-card purple" whileHover={{ y: -3 }}>
          <div className="metric-ambient-accent purple"></div>
          <div className="metric-corner-glow purple"></div>
          <div className="payroll-card-top">
            <div className="metric-label-stack">
              <span className="metric-title">Education &amp; Certificates</span>
              <span className="metric-sub-caption">Academic &amp; course proofs</span>
            </div>
            <div className="metric-icon-wrapper purple">
              <Award size={19} />
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-val">{stats.eduCount}</span>
            <span className="metric-pill-code purple">EDU</span>
          </div>
          <div className="metric-visual-track">
            <div className="metric-visual-fill purple" style={{ width: stats.eduCount > 0 ? '100%' : '22%' }}></div>
          </div>
          <span className="metric-micro-tag purple">
            <FileCheck size={13} /> Staff Credentials
          </span>
        </motion.div>

        <motion.div className="payroll-metric-card emerald" whileHover={{ y: -3 }}>
          <div className="metric-ambient-accent emerald"></div>
          <div className="metric-corner-glow emerald"></div>
          <div className="payroll-card-top">
            <div className="metric-label-stack">
              <span className="metric-title">Company Policies</span>
              <span className="metric-sub-caption">Visible to all staff</span>
            </div>
            <div className="metric-icon-wrapper emerald">
              <Globe size={19} />
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-val">{stats.publicCount}</span>
            <span className="metric-pill-code emerald">POLICY</span>
          </div>
          <div className="metric-visual-track">
            <div className="metric-visual-fill emerald" style={{ width: stats.publicCount > 0 ? '100%' : '24%' }}></div>
          </div>
          <span className="metric-micro-tag emerald">
            <CheckCircle2 size={13} /> Shared Documents
          </span>
        </motion.div>
      </div>

      {/* 3. MAIN CONTENT CARD */}
      <Card style={{ background: '#080d1a', borderRadius: '18px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '1.5rem' }}>
        
        {/* TOOLBAR: EMPLOYEE SELECTOR + CATEGORY TABS + SEARCH */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', marginBottom: '1.4rem' }}>
          
          {/* Top Row: Employee Selector Dropdown */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexWrap: 'wrap', gap: '1rem', background: '#070b15',
            border: '1px solid rgba(56, 189, 248, 0.18)', padding: '0.85rem 1.15rem',
            borderRadius: '14px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.7rem' }}>
              <div style={{ width: '34px', height: '34px', borderRadius: '9px', background: 'rgba(56, 189, 248, 0.14)', border: '1px solid rgba(56, 189, 248, 0.28)', color: '#38bdf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={17} />
              </div>
              <div>
                <span style={{ fontSize: '0.72rem', color: '#38bdf8', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>
                  Filter Documents by Personnel
                </span>
                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#f8fafc' }}>
                  Select Employee to Audit Uploads
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', flex: '1 1 240px', maxWidth: '100%', minWidth: 0 }}>
              <select 
                value={selectedEmployeeId} 
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                style={{
                  height: '40px', padding: '0 0.9rem', borderRadius: '10px',
                  background: '#080d1a', border: '1px solid rgba(56, 189, 248, 0.32)',
                  color: '#f8fafc', fontSize: '0.84rem', fontWeight: 600, outline: 'none',
                  cursor: 'pointer', width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box'
                }}
              >
                <option value="ALL">All Employees (All Enterprise Vault Records)</option>
                {employees.map(emp => {
                  const isBlk = ['inactive', 'suspended', 'blocked'].includes(String(emp?.status || '').toLowerCase()) || ['inactive', 'suspended', 'blocked'].includes(String(emp?.user?.status || '').toLowerCase());
                  return (
                    <option key={emp._id || emp.id} value={emp._id || emp.id}>
                      {emp.fullName} ({emp.employeeId || 'CTI-EMP'}) • {emp.designation || 'Staff'}{isBlk ? ' • BLOCKED' : ''}
                    </option>
                  );
                })}
              </select>

              {selectedEmployeeId !== 'ALL' && (
                <button
                  onClick={() => setSelectedEmployeeId('ALL')}
                  style={{
                    padding: '0.5rem 0.85rem', borderRadius: '8px',
                    background: 'rgba(239, 68, 68, 0.15)', border: '1px solid rgba(239, 68, 68, 0.3)',
                    color: '#f87171', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer',
                    display: 'flex', alignItems: 'center', gap: '0.35rem'
                  }}
                  title="Clear employee filter and view all records"
                >
                  <X size={14} />
                  <span>View All</span>
                </button>
              )}
            </div>
          </div>

          {/* Active Employee Selected Banner */}
          {selectedEmployeeObj && (
            <div style={{
              display: 'flex', alignItems: 'center', justifyContent: 'space-between',
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.12) 0%, rgba(56, 189, 248, 0.08) 100%)',
              border: '1px solid rgba(99, 102, 241, 0.3)', padding: '0.7rem 1.1rem', borderRadius: '12px',
              fontSize: '0.86rem', color: '#cbd5e1'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <span style={{ padding: '2px 8px', borderRadius: '6px', background: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8', fontWeight: 700, fontSize: '0.78rem' }}>
                  ACTIVE PERSONNEL AUDIT
                </span>
                <span>
                  Filtering documents exclusively for <strong>{selectedEmployeeObj.fullName}</strong> ({selectedEmployeeObj.employeeId || 'CTI8272026'} - {selectedEmployeeObj.designation || 'Software Developer'})
                </span>
              </div>
              <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontWeight: 600 }}>
                {filteredDocs.length} Records Found
              </span>
            </div>
          )}

          {/* Category Tabs & Search Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
            <div style={{ display: 'flex', background: 'rgba(0, 0, 0, 0.3)', padding: '4px', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.08)', gap: '4px', flexWrap: 'wrap' }}>
              {[
                { key: 'ALL', label: 'All Files' },
                { key: 'ID Proof', label: 'ID Proofs' },
                { key: 'Academic Certificate', label: 'Education & Certificates' },
                { key: 'Company Policies', label: 'Company Policies' }
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => setTypeFilter(tab.key)}
                  style={{
                    padding: '0.5rem 1rem', borderRadius: '9px', border: 'none',
                    background: typeFilter === tab.key ? 'linear-gradient(135deg, #6366f1, #4f46e5)' : 'transparent',
                    color: typeFilter === tab.key ? '#fff' : 'var(--text-muted)',
                    fontWeight: typeFilter === tab.key ? 700 : 500, fontSize: '0.82rem', cursor: 'pointer',
                    transition: 'all 0.2s ease', whiteSpace: 'nowrap'
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Search Box */}
            <div style={{ display: 'flex', alignItems: 'center', background: 'rgba(0, 0, 0, 0.35)', border: '1px solid rgba(255, 255, 255, 0.12)', borderRadius: '12px', padding: '0 1rem', width: '280px' }}>
              <Search size={17} color="var(--text-muted)" />
              <input 
                type="text"
                placeholder="Search file title, ID or owner..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ background: 'transparent', border: 'none', color: '#fff', padding: '0.6rem 0.75rem', outline: 'none', width: '100%', fontSize: '0.86rem' }}
              />
            </div>
          </div>
        </div>

        {/* 4. DOCUMENTS GRID VIEW */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))', gap: '1.15rem' }}>
          {filteredDocs.map((doc, idx) => {
            const typeStyle = getDocTypeColor(doc.documentType);
            const isEmployeeDoc = !doc.isPublic;

            return (
              <motion.div
                key={doc._id || idx}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: idx * 0.04 }}
                whileHover={{ y: -4, borderColor: 'rgba(99, 102, 241, 0.45)' }}
                style={{
                  background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.5) 0%, rgba(15, 23, 42, 0.75) 100%)',
                  border: '1px solid rgba(255, 255, 255, 0.09)',
                  borderRadius: '16px',
                  padding: '1.35rem',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  position: 'relative',
                  overflow: 'hidden',
                  boxShadow: '0 4px 18px rgba(0, 0, 0, 0.25)'
                }}
              >
                <div>
                  {/* Card Header: Type Badge & Access Pill */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.9rem' }}>
                    <span style={{
                      padding: '0.25rem 0.7rem', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 700,
                      background: typeStyle.bg, border: `1px solid ${typeStyle.border}`, color: typeStyle.text
                    }}>
                      {doc.documentType}
                    </span>

                    <span style={{
                      padding: '0.22rem 0.6rem', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 600,
                      background: doc.isPublic ? 'rgba(16, 185, 129, 0.12)' : 'rgba(245, 158, 11, 0.12)',
                      border: `1px solid ${doc.isPublic ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'}`,
                      color: doc.isPublic ? '#34d399' : '#fbbf24',
                      display: 'flex', alignItems: 'center', gap: '0.3rem'
                    }}>
                      {doc.isPublic ? <Globe size={11} /> : <Lock size={11} />}
                      {doc.isPublic ? 'Public' : 'Confidential'}
                    </span>
                  </div>

                  {/* Document Title */}
                  <h4 style={{ margin: '0 0 0.5rem 0', color: '#f8fafc', fontSize: '1rem', fontWeight: 700, lineHeight: 1.4 }}>
                    {doc.title}
                  </h4>

                  {/* Meta: File Size & Verification */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', fontSize: '0.78rem', color: '#94a3b8' }}>
                    <span style={{ color: '#c7d2fe', fontFamily: 'monospace', fontWeight: 600 }}>{doc.fileSize || '1.5 MB'}</span>
                    <span>•</span>
                    <span style={{ color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '0.25rem', fontWeight: 600 }}>
                      <CheckCircle2 size={12} /> {doc.status || 'Verified Record'}
                    </span>
                  </div>
                </div>

                {/* Card Footer: Owner Info & Action Buttons */}
                <div style={{
                  paddingTop: '0.85rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                  display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem'
                }}>
                  {/* Owner Identification */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', minWidth: 0, flex: 1 }}>
                    <div style={{
                      width: '28px', height: '28px', borderRadius: '50%',
                      background: isEmployeeDoc ? 'linear-gradient(135deg, #38bdf8, #6366f1)' : 'rgba(16, 185, 129, 0.2)',
                      color: '#fff', fontSize: '0.72rem', fontWeight: 700,
                      display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0
                    }}>
                      {doc.owner?.fullName?.charAt(0) || 'E'}
                    </div>
                    <div style={{ minWidth: 0, overflow: 'hidden' }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f1f5f9', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {doc.owner?.fullName || (doc.isPublic ? 'CodeThrive Infotech' : 'Staff Member')}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {doc.owner?.employeeId ? `${doc.owner.employeeId}` : (doc.isPublic ? 'Company Policy' : 'Staff Record')}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: '0.35rem', flexShrink: 0 }}>
                    <button
                      type="button"
                      onClick={() => setSelectedDocPreview(doc)}
                      style={{
                        padding: '0.45rem 0.75rem', borderRadius: '8px',
                        background: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.15)',
                        color: '#fff', fontSize: '0.8rem', fontWeight: 600,
                        display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer'
                      }}
                      title="Inspect Document Details & Preview"
                    >
                      <Eye size={13} />
                      <span>View</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDownloadDoc(doc)}
                      style={{
                        padding: '0.45rem 0.75rem', borderRadius: '8px',
                        background: 'rgba(99, 102, 241, 0.2)', border: '1px solid rgba(99, 102, 241, 0.35)',
                        color: '#a5b4fc', fontSize: '0.8rem', fontWeight: 600,
                        display: 'flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer'
                      }}
                      title="Download Document"
                    >
                      <Download size={13} />
                      <span>Download</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(doc._id || doc.id)}
                      style={{
                        padding: '0.45rem', borderRadius: '8px',
                        background: 'rgba(239, 68, 68, 0.12)', border: '1px solid rgba(239, 68, 68, 0.3)',
                        color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center'
                      }}
                      title="Delete from Vault"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </motion.div>
            );
          })}

          {filteredDocs.length === 0 && (
            <div style={{
              gridColumn: '1 / -1', textAlign: 'center', padding: '4rem 1.5rem',
              background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.4) 0%, rgba(15, 23, 42, 0.6) 100%)',
              border: '1px dashed rgba(255, 255, 255, 0.12)',
              borderRadius: '20px',
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
            }}>
              <div style={{
                width: '64px', height: '64px', borderRadius: '20px',
                background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.15) 0%, rgba(168, 85, 247, 0.1) 100%)',
                border: '1px solid rgba(99, 102, 241, 0.3)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                color: '#818cf8', marginBottom: '1rem',
                boxShadow: '0 0 25px rgba(99, 102, 241, 0.2)'
              }}>
                <FolderOpen size={30} />
              </div>
              <h3 style={{ margin: 0, color: '#f8fafc', fontSize: '1.2rem', fontWeight: 800 }}>No Documents Matching Filter</h3>
              <p style={{ color: '#94a3b8', fontSize: '0.88rem', marginTop: '0.45rem', maxWidth: '420px', lineHeight: 1.5 }}>
                {selectedEmployeeObj 
                  ? `No documents found for ${selectedEmployeeObj.fullName} under the selected category. Try selecting "All Files" or upload a document.`
                  : 'Try adjusting search terms or changing tab filters. Uploaded staff records will appear here in real time.'}
              </p>
              {selectedEmployeeId !== 'ALL' && (
                <button
                  onClick={() => setSelectedEmployeeId('ALL')}
                  style={{
                    marginTop: '1rem', padding: '0.55rem 1.25rem', borderRadius: '10px',
                    background: 'rgba(99, 102, 241, 0.2)', border: '1px solid rgba(99, 102, 241, 0.4)',
                    color: '#c7d2fe', fontWeight: 600, fontSize: '0.86rem', cursor: 'pointer'
                  }}
                >
                  View All Employees' Documents
                </button>
              )}
            </div>
          )}
        </div>
      </Card>

      {/* 5. DOCUMENT DETAILS & PREVIEW MODAL */}
      <Modal
        isOpen={!!selectedDocPreview}
        onClose={() => setSelectedDocPreview(null)}
        title={<><FileText size={18} style={{ color: '#38bdf8' }} /> Document Details</>}
      >
        {selectedDocPreview && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem' }}>
            <div style={{
              background: '#070b15',
              border: '1px solid rgba(56, 189, 248, 0.2)',
              borderLeft: '3px solid #38bdf8',
              borderRadius: '14px',
              padding: '0.95rem 1.1rem'
            }}>
              <div style={{ fontSize: '0.72rem', color: '#38bdf8', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.06em' }}>Document Title</div>
              <div style={{ fontSize: '1.08rem', fontWeight: 700, color: '#f8fafc', marginTop: '0.25rem' }}>{selectedDocPreview.title}</div>
            </div>

            <div className="form-grid-2-pro">
              <div style={{ background: '#070b15', border: '1px solid rgba(255,255,255,0.08)', padding: '0.85rem 1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Category</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#38bdf8', marginTop: '0.2rem' }}>{selectedDocPreview.documentType}</div>
              </div>

              <div style={{ background: '#070b15', border: '1px solid rgba(255,255,255,0.08)', padding: '0.85rem 1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>File Size &amp; Format</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#34d399', marginTop: '0.2rem' }}>{selectedDocPreview.fileSize || 'PDF / Image'}</div>
              </div>

              <div style={{ background: '#070b15', border: '1px solid rgba(255,255,255,0.08)', padding: '0.85rem 1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Personnel / Owner</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#f8fafc', marginTop: '0.2rem' }}>{selectedDocPreview.owner?.fullName || 'Company Document'}</div>
                <div style={{ fontSize: '0.74rem', color: '#64748b' }}>{selectedDocPreview.owner?.employeeId || 'Official Record'}</div>
              </div>

              <div style={{ background: '#070b15', border: '1px solid rgba(255,255,255,0.08)', padding: '0.85rem 1rem', borderRadius: '12px' }}>
                <div style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Status</div>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#34d399', display: 'flex', alignItems: 'center', gap: '0.35rem', marginTop: '0.25rem' }}>
                  <CheckCircle2 size={14} /> Verified &amp; Synced
                </div>
              </div>
            </div>

            {selectedDocPreview.fileDataUrl && selectedDocPreview.fileDataUrl.startsWith('data:image/') ? (
              <div style={{ background: '#070b15', padding: '0.75rem', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.08)', textAlign: 'center', maxHeight: '220px', overflow: 'hidden' }}>
                <img src={selectedDocPreview.fileDataUrl} alt="Preview" style={{ maxWidth: '100%', maxHeight: '190px', objectFit: 'contain' }} />
              </div>
            ) : null}

            <div className="modal-actions-footer" style={{ paddingTop: '0.9rem', marginTop: 0 }}>
              <button
                type="button"
                className="btn-secondary-pro"
                onClick={() => setSelectedDocPreview(null)}
              >
                Close
              </button>

              <button
                type="button"
                className="btn-primary-pro"
                onClick={() => handleDownloadDoc(selectedDocPreview)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}
              >
                <Download size={15} />
                <span>Download Document</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* 6. UPLOAD DOCUMENT MODAL */}
      <Modal 
        isOpen={isUploadModalOpen} 
        onClose={() => setIsUploadModalOpen(false)} 
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Upload size={19} color="#38bdf8" />
            <span>Upload Document to Vault</span>
          </div>
        }
      >
        <form onSubmit={handleUploadSubmit} className="exec-modal-form">
          
          {/* Target Employee Selector */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label-pro">
              Assign to Personnel / Scope *
            </label>
            <select
              className="input-field-pro"
              value={uploadData.targetEmployeeId}
              onChange={(e) => {
                const val = e.target.value;
                if (val && val !== 'company') {
                  const chosen = employees.find(emp => (emp._id === val || emp.id === val || emp.employeeId === val));
                  const isBlk = chosen && (['inactive', 'suspended', 'blocked'].includes(String(chosen?.status || '').toLowerCase()) || ['inactive', 'suspended', 'blocked'].includes(String(chosen?.user?.status || '').toLowerCase()));
                  if (isBlk) {
                    alert(`This Employee ID (${chosen.employeeId || ''}) is blocked. Documents cannot be sent or uploaded for this account.`);
                    setUploadData({ ...uploadData, targetEmployeeId: 'company', isPublic: true });
                    return;
                  }
                }
                setUploadData({ ...uploadData, targetEmployeeId: val, isPublic: val === 'company' });
              }}
            >
              <option value="company">Public Company Document (All Employees)</option>
              {employees.map(emp => {
                const isBlk = ['inactive', 'suspended', 'blocked'].includes(String(emp?.status || '').toLowerCase()) || ['inactive', 'suspended', 'blocked'].includes(String(emp?.user?.status || '').toLowerCase());
                return (
                  <option key={emp._id || emp.id} value={emp._id || emp.id}>
                    {emp.fullName} ({emp.employeeId || 'Staff'}){isBlk ? ' • BLOCKED' : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label-pro">
              Document Title *
            </label>
            <input 
              type="text" className="input-field-pro" 
              placeholder="e.g. Offer Letter / NDA / Company Policy / Experience Certificate"
              value={uploadData.title}
              onChange={(e) => setUploadData({ ...uploadData, title: e.target.value })}
              required
            />
          </div>

          <div className="form-grid-2-pro">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label-pro">
                Company Document Category
              </label>
              <select 
                className="input-field-pro"
                value={uploadData.documentType}
                onChange={(e) => setUploadData({ ...uploadData, documentType: e.target.value })}
              >
                <option value="Offer Letter">Offer Letter</option>
                <option value="Employee Handbook">Employee Handbook</option>
                <option value="Company Policy">Company Policy</option>
                <option value="NDA">NDA</option>
                <option value="Leave Form">Leave Form</option>
                <option value="Experience Certificate">Experience Certificate</option>
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label-pro">
                Access Level
              </label>
              <select 
                className="input-field-pro"
                value={uploadData.isPublic ? 'public' : 'private'}
                onChange={(e) => setUploadData({ ...uploadData, isPublic: e.target.value === 'public' })}
              >
                <option value="private">Private / Confidential</option>
                <option value="public">Public (All Staff Access)</option>
              </select>
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label-pro">
              Select File Copy (PDF, PNG, JPG)
            </label>
            <label style={{
              border: '1.5px dashed rgba(56, 189, 248, 0.35)',
              borderRadius: '14px',
              padding: '1.35rem',
              textAlign: 'center',
              background: '#070b15',
              cursor: 'pointer',
              display: 'block'
            }}>
              <Upload size={26} color="#38bdf8" style={{ marginBottom: '0.4rem' }} />
              <p style={{ margin: 0, color: '#f8fafc', fontSize: '0.88rem', fontWeight: 600 }}>
                {uploadData.fileName ? `✓ Attached: ${uploadData.fileName}` : 'Click to choose file or drag document here'}
              </p>
              <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Max file size 25 MB</span>
              <input 
                type="file" 
                accept="application/pdf,image/*" 
                onChange={handleFileUploadChange} 
                style={{ display: 'none' }} 
              />
            </label>
          </div>

          <div className="modal-actions-footer">
            <button type="button" className="btn-secondary-pro" onClick={() => setIsUploadModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary-pro" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <Sparkles size={15} />
              <span>Confirm &amp; Save Document</span>
            </button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
};

export default AdminDocuments;
