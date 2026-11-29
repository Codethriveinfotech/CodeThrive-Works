import React, { useState, useEffect, useMemo } from 'react';
import api from '../utils/api';
import Card from '../components/common/Card';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  FolderOpen, Search, Download, Trash2, Globe, Plus, 
  FileText, Shield, File, Eye, Lock, Upload, Sparkles, Filter, RefreshCw,
  User, Users, CheckCircle2, FileCheck, ExternalLink, Calendar, Building, X,
  BadgeCheck, Award, FileCode, CheckSquare
} from 'lucide-react';
import './Payroll.css';

const DEFAULT_ENTERPRISE_DOCS = [
  {
    _id: 'doc-deepak-01',
    title: 'Government Aadhaar & Photo ID Proof',
    documentType: 'ID Proof',
    fileName: 'Deepakkumar_M_Aadhaar_ID.pdf',
    fileUrl: '',
    isPublic: false,
    fileSize: '1.8 MB',
    status: 'Verified',
    owner: { 
      fullName: 'Deepakkumar M', 
      employeeId: 'CTI8272026', 
      department: 'IT',
      designation: 'Software Developer'
    },
    createdAt: new Date(Date.now() - 86400000 * 45).toISOString()
  },
  {
    _id: 'doc-deepak-02',
    title: 'B.E. Computer Science Degree Certificate (Anna University)',
    documentType: 'Academic Certificate',
    fileName: 'Deepakkumar_BE_CSE_Degree.pdf',
    fileUrl: '',
    isPublic: false,
    fileSize: '2.6 MB',
    status: 'Verified',
    owner: { 
      fullName: 'Deepakkumar M', 
      employeeId: 'CTI8272026', 
      department: 'IT',
      designation: 'Software Developer'
    },
    createdAt: new Date(Date.now() - 86400000 * 40).toISOString()
  },
  {
    _id: 'doc-deepak-03',
    title: 'CodeThrive Signed Employment Contract & Appointment Order',
    documentType: 'Employee Contract',
    fileName: 'CTI_Appointment_Order_Deepakkumar.pdf',
    fileUrl: '',
    isPublic: false,
    fileSize: '1.4 MB',
    status: 'Verified',
    owner: { 
      fullName: 'Deepakkumar M', 
      employeeId: 'CTI8272026', 
      department: 'IT',
      designation: 'Software Developer'
    },
    createdAt: new Date(Date.now() - 86400000 * 35).toISOString()
  },
  {
    _id: 'doc-deepak-04',
    title: 'Enterprise Confidentiality & Non-Disclosure Agreement (NDA 2026)',
    documentType: 'Legal Document',
    fileName: 'CTI_NDA_Deepakkumar_Signed.pdf',
    fileUrl: '',
    isPublic: false,
    fileSize: '1.2 MB',
    status: 'Verified',
    owner: { 
      fullName: 'Deepakkumar M', 
      employeeId: 'CTI8272026', 
      department: 'IT',
      designation: 'Software Developer'
    },
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString()
  },
  {
    _id: 'doc-policy-01',
    title: 'CodeThrive Infotech Employee Handbook & Workplace Code 2026',
    documentType: 'Company Policy',
    fileName: 'CodeThrive_Employee_Handbook_2026.pdf',
    fileUrl: '',
    isPublic: true,
    fileSize: '2.4 MB',
    status: 'Verified',
    owner: { 
      fullName: 'CodeThrive HR Team', 
      employeeId: 'CTI-HR-LEAD', 
      department: 'Human Resources',
      designation: 'HR Operations'
    },
    createdAt: new Date(Date.now() - 86400000 * 60).toISOString()
  },
  {
    _id: 'doc-policy-02',
    title: 'Enterprise Information Security & Remote Work Policy Protocol',
    documentType: 'Company Policy',
    fileName: 'InfoSec_Remote_Access_Protocol_2026.pdf',
    fileUrl: '',
    isPublic: true,
    fileSize: '1.5 MB',
    status: 'Verified',
    owner: { 
      fullName: 'IT Security Operations', 
      employeeId: 'CTI-SEC-01', 
      department: 'IT Infrastructure',
      designation: 'Security Officer'
    },
    createdAt: new Date(Date.now() - 86400000 * 50).toISOString()
  },
  {
    _id: 'doc-policy-03',
    title: 'Prevention of Sexual Harassment (PoSH) & Workplace Safety Guidelines',
    documentType: 'Legal Document',
    fileName: 'CodeThrive_PoSH_Guidelines.pdf',
    fileUrl: '',
    isPublic: true,
    fileSize: '1.1 MB',
    status: 'Verified',
    owner: { 
      fullName: 'Corporate Legal Cell', 
      employeeId: 'CTI-LEGAL-01', 
      department: 'Compliance',
      designation: 'Legal Counsel'
    },
    createdAt: new Date(Date.now() - 86400000 * 45).toISOString()
  }
];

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
    documentType: 'ID Proof',
    isPublic: false,
    targetEmployeeId: 'deepak',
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

      // Merge and sanitize
      let combined = [...sharedDocs, ...localDocs, ...apiDocs];
      if (combined.length === 0) {
        combined = DEFAULT_ENTERPRISE_DOCS;
        localStorage.setItem('cti_shared_documents', JSON.stringify(DEFAULT_ENTERPRISE_DOCS));
      }

      const map = new Map();
      combined.forEach(d => {
        if (d && (d._id || d.id)) {
          map.set(d._id || d.id, d);
        }
      });
      setDocuments(Array.from(map.values()));
    } catch (err) {
      console.error('Failed to fetch documents', err);
      setDocuments(DEFAULT_ENTERPRISE_DOCS);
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

  const handleUploadSubmit = (e) => {
    e.preventDefault();
    if (!uploadData.title) return alert('Please enter a document title');

    let assignedEmp = null;
    if (uploadData.targetEmployeeId && uploadData.targetEmployeeId !== 'company') {
      assignedEmp = employees.find(emp => (emp._id === uploadData.targetEmployeeId || emp.id === uploadData.targetEmployeeId || emp.employeeId === uploadData.targetEmployeeId));
      if (!assignedEmp && uploadData.targetEmployeeId === 'deepak') {
        assignedEmp = { fullName: 'Deepakkumar M', employeeId: 'CTI8272026', department: 'IT', designation: 'Software Developer' };
      }
    }

    const isPub = uploadData.targetEmployeeId === 'company' || uploadData.isPublic;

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
        fullName: assignedEmp.fullName,
        employeeId: assignedEmp.employeeId || 'CTI-EMP',
        department: assignedEmp.department || 'Engineering',
        designation: assignedEmp.designation || 'Staff'
      } : {
        fullName: 'CodeThrive Enterprise Admin',
        employeeId: 'CTI-ADMIN-01',
        department: 'Operations',
        designation: 'Enterprise Management'
      },
      createdAt: new Date().toISOString()
    };

    const updated = [newDoc, ...documents];
    setDocuments(updated);
    localStorage.setItem('cti_shared_documents', JSON.stringify(updated));

    setIsUploadModalOpen(false);
    setUploadData({
      title: '',
      documentType: 'ID Proof',
      isPublic: false,
      targetEmployeeId: 'deepak',
      file: null,
      fileName: '',
      fileDataUrl: ''
    });
    showToast('New document successfully published to employee vault!');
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
      if (typeFilter === 'PUBLIC') {
        matchesType = d.isPublic;
      } else if (typeFilter === 'PRIVATE') {
        matchesType = !d.isPublic;
      } else if (typeFilter === 'ID Proof') {
        matchesType = (d.documentType === 'ID Proof' || d.documentType === 'Tax Document');
      } else if (typeFilter === 'Academic Certificate') {
        matchesType = (d.documentType === 'Academic Certificate' || d.documentType === 'Education' || d.documentType === 'Training Material');
      } else if (typeFilter === 'Contracts') {
        matchesType = (d.documentType === 'Employee Contract' || d.documentType === 'Legal Document' || d.documentType === 'Company Policy');
      }

      return matchesSearch && matchesType;
    });
  }, [documents, selectedEmployeeId, searchTerm, typeFilter, employees]);

  // Dynamic KPI Stats based on current view
  const stats = useMemo(() => {
    const total = filteredDocs.length;
    const publicCount = filteredDocs.filter(d => d.isPublic).length;
    const privateCount = total - publicCount;
    return { total, publicCount, privateCount };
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
      case 'Education':
        return { bg: 'rgba(168, 85, 247, 0.15)', border: 'rgba(168, 85, 247, 0.35)', text: '#c084fc' };
      case 'Employee Contract':
      case 'Legal Document':
        return { bg: 'rgba(251, 191, 36, 0.15)', border: 'rgba(251, 191, 36, 0.35)', text: '#fbbf24' };
      case 'Company Policy':
        return { bg: 'rgba(52, 211, 153, 0.15)', border: 'rgba(52, 211, 153, 0.35)', text: '#34d399' };
      default:
        return { bg: 'rgba(99, 102, 241, 0.15)', border: 'rgba(99, 102, 241, 0.35)', text: '#818cf8' };
    }
  };

  const handleDownloadDoc = (doc) => {
    if (doc.fileDataUrl || doc.fileUrl) {
      const a = document.createElement('a');
      a.href = doc.fileDataUrl || doc.fileUrl;
      a.download = doc.fileName || `${doc.title.replace(/\s+/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`Downloading ${doc.fileName || doc.title}...`);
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
      <div style={{
        background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.85) 0%, rgba(15, 23, 42, 0.95) 100%), radial-gradient(ellipse at 80% 20%, rgba(99, 102, 241, 0.18) 0%, transparent 60%)',
        borderRadius: '20px', padding: '1.8rem 2.2rem',
        border: '1px solid rgba(255, 255, 255, 0.12)', backdropFilter: 'blur(20px)',
        boxShadow: '0 12px 32px -8px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.12)',
        position: 'relative', overflow: 'hidden',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem'
      }}>
        {/* Top Shimmer line */}
        <div style={{
          position: 'absolute', top: 0, left: 0, right: 0, height: '3px',
          background: 'linear-gradient(90deg, #6366f1, #38bdf8, #a855f7, #34d399, #6366f1)'
        }} />

        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.4rem' }}>
            <div style={{
              width: '48px', height: '48px', borderRadius: '14px',
              background: 'linear-gradient(135deg, rgba(99, 102, 241, 0.25) 0%, rgba(168, 85, 247, 0.2) 100%)',
              border: '1.5px solid rgba(99, 102, 241, 0.45)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 20px rgba(99, 102, 241, 0.35)', color: '#818cf8'
            }}>
              <FolderOpen size={26} />
            </div>
            <div>
              <h1 style={{ fontSize: '1.9rem', fontWeight: 800, margin: 0, color: '#f8fafc', letterSpacing: '-0.02em' }}>
                Document Vault
              </h1>
              <span style={{ fontSize: '0.85rem', color: '#94a3b8', fontWeight: 500 }}>
                Enterprise Files, Employee Records & Policy Repository
              </span>
            </div>
          </div>
          <p style={{ color: '#94a3b8', margin: '0.35rem 0 0 0', fontSize: '0.88rem', maxWidth: '640px', lineHeight: 1.5 }}>
            Centralized document hub for staff identity proofs, academic credentials, NDA agreements, and public company compliance policies.
          </p>
        </div>

        {/* Header Right Actions */}
        <div style={{ display: 'flex', gap: '0.9rem', alignItems: 'center', flexWrap: 'wrap', position: 'relative', zIndex: 1 }}>
          <button 
            onClick={() => setIsUploadModalOpen(true)}
            style={{
              padding: '0.75rem 1.4rem', borderRadius: '12px',
              background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
              color: '#fff', fontWeight: 700, border: 'none',
              boxShadow: '0 4px 20px rgba(99, 102, 241, 0.45)',
              display: 'flex', alignItems: 'center', gap: '0.55rem', cursor: 'pointer',
              fontSize: '0.9rem', transition: 'all 0.25s ease'
            }}
          >
            <Upload size={17} />
            <span>Upload Document</span>
          </button>
        </div>
      </div>

      {/* 2. DYNAMIC KPI STATS */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem' }}>
        {/* Card 1: Total Vault Files */}
        <motion.div 
          whileHover={{ y: -3 }} 
          style={{ 
            background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.9) 100%)', 
            border: '1px solid rgba(99, 102, 241, 0.25)', 
            padding: '1.25rem 1.4rem', 
            borderRadius: '16px', 
            backdropFilter: 'blur(16px)',
            boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.4)',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem'
          }}
        >
          <div style={{
            position: 'absolute', top: '-25px', right: '-25px', width: '90px', height: '90px',
            borderRadius: '50%', background: 'rgba(99, 102, 241, 0.35)', filter: 'blur(28px)', pointerEvents: 'none'
          }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
            <span style={{ color: '#94a3b8', fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Total Vault Files</span>
            <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(99, 102, 241, 0.15)', border: '1px solid rgba(99, 102, 241, 0.35)', color: '#818cf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <FileText size={17} />
            </div>
          </div>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#f8fafc', fontFamily: 'ui-monospace, monospace', lineHeight: 1 }}>
              {stats.total}
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#c7d2fe', marginTop: '0.35rem' }}>
              {selectedEmployeeObj ? `${selectedEmployeeObj.fullName}'s Documents` : 'Active Document Records'}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', color: '#94a3b8', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '0.65rem', position: 'relative', zIndex: 1 }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#818cf8', display: 'inline-block' }} />
            <span>Enterprise repository • Synced in Real Time</span>
          </div>
        </motion.div>

        {/* Card 2: Public Company Policies */}
        <motion.div 
          whileHover={{ y: -3 }} 
          style={{ 
            background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.9) 100%)', 
            border: '1px solid rgba(16, 185, 129, 0.25)', 
            padding: '1.25rem 1.4rem', 
            borderRadius: '16px', 
            backdropFilter: 'blur(16px)',
            boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.4)',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem'
          }}
        >
          <div style={{
            position: 'absolute', top: '-25px', right: '-25px', width: '90px', height: '90px',
            borderRadius: '50%', background: 'rgba(52, 211, 153, 0.35)', filter: 'blur(28px)', pointerEvents: 'none'
          }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
            <span style={{ color: '#94a3b8', fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Public Company Policies</span>
            <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.15)', border: '1px solid rgba(16, 185, 129, 0.35)', color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Globe size={17} />
            </div>
          </div>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#34d399', fontFamily: 'ui-monospace, monospace', lineHeight: 1 }}>
              {stats.publicCount}
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#a7f3d0', marginTop: '0.35rem' }}>Visible to All Staff</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', color: '#94a3b8', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '0.65rem', position: 'relative', zIndex: 1 }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#34d399', display: 'inline-block' }} />
            <span>Open staff handbook & compliance</span>
          </div>
        </motion.div>

        {/* Card 3: Private Staff Contracts */}
        <motion.div 
          whileHover={{ y: -3 }} 
          style={{ 
            background: 'linear-gradient(135deg, rgba(30, 41, 59, 0.7) 0%, rgba(15, 23, 42, 0.9) 100%)', 
            border: '1px solid rgba(245, 158, 11, 0.25)', 
            padding: '1.25rem 1.4rem', 
            borderRadius: '16px', 
            backdropFilter: 'blur(16px)',
            boxShadow: '0 8px 24px -6px rgba(0, 0, 0, 0.4)',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.85rem'
          }}
        >
          <div style={{
            position: 'absolute', top: '-25px', right: '-25px', width: '90px', height: '90px',
            borderRadius: '50%', background: 'rgba(251, 191, 36, 0.35)', filter: 'blur(28px)', pointerEvents: 'none'
          }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', position: 'relative', zIndex: 1 }}>
            <span style={{ color: '#94a3b8', fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Private Staff Records</span>
            <div style={{ width: '34px', height: '34px', borderRadius: '10px', background: 'rgba(245, 158, 11, 0.15)', border: '1px solid rgba(245, 158, 11, 0.35)', color: '#fbbf24', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Lock size={17} />
            </div>
          </div>
          <div style={{ position: 'relative', zIndex: 1 }}>
            <div style={{ fontSize: '1.8rem', fontWeight: 800, color: '#fbbf24', fontFamily: 'ui-monospace, monospace', lineHeight: 1 }}>
              {stats.privateCount}
            </div>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#fde68a', marginTop: '0.35rem' }}>Confidential Access Only</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.75rem', color: '#94a3b8', borderTop: '1px solid rgba(255, 255, 255, 0.08)', paddingTop: '0.65rem', position: 'relative', zIndex: 1 }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#fbbf24', display: 'inline-block' }} />
            <span>Encrypted employee credentials & ID proofs</span>
          </div>
        </motion.div>
      </div>

      {/* 3. MAIN CONTENT CARD */}
      <Card style={{ background: 'rgba(15, 23, 42, 0.75)', borderRadius: '20px', border: '1px solid rgba(255, 255, 255, 0.08)', padding: '1.5rem', backdropFilter: 'blur(16px)' }}>
        
        {/* TOOLBAR: EMPLOYEE SELECTOR + CATEGORY TABS + SEARCH */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginBottom: '1.5rem' }}>
          
          {/* Top Row: Employee Selector Dropdown */}
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            flexWrap: 'wrap', gap: '1rem', background: 'rgba(0, 0, 0, 0.25)',
            border: '1px solid rgba(255, 255, 255, 0.08)', padding: '0.75rem 1.15rem',
            borderRadius: '14px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.2)', color: '#818cf8', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={17} />
              </div>
              <div>
                <span style={{ fontSize: '0.78rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>
                  Filter Documents by Personnel
                </span>
                <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#f8fafc' }}>
                  Select Employee to Audit Uploads
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <select 
                value={selectedEmployeeId} 
                onChange={(e) => setSelectedEmployeeId(e.target.value)}
                style={{
                  height: '40px', padding: '0 1rem', borderRadius: '10px',
                  background: 'rgba(15, 23, 42, 0.8)', border: '1px solid rgba(99, 102, 241, 0.4)',
                  color: '#fff', fontSize: '0.88rem', fontWeight: 600, outline: 'none',
                  cursor: 'pointer', minWidth: '280px', boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
                }}
              >
                <option value="ALL">👥 All Employees (All Enterprise Vault Records)</option>
                {employees.map(emp => (
                  <option key={emp._id || emp.id} value={emp._id || emp.id}>
                    👤 {emp.fullName} ({emp.employeeId || 'CTI-EMP'}) • {emp.designation || 'Staff'}
                  </option>
                ))}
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
                { key: 'Contracts', label: 'Contracts & Policies' },
                { key: 'PUBLIC', label: 'Public Policies' },
                { key: 'PRIVATE', label: 'Confidential Records' }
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
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: '1.25rem' }}>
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
                        {doc.owner?.fullName || 'Deepakkumar M'}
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
      {selectedDocPreview && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          background: 'rgba(0,0,0,0.8)', backdropFilter: 'blur(8px)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          zIndex: 9999, padding: '1rem'
        }}>
          <div style={{
            background: '#0f172a', border: '1px solid rgba(99,102,241,0.4)',
            borderRadius: '18px', padding: '1.75rem', maxWidth: '520px', width: '100%',
            boxShadow: '0 20px 50px rgba(0,0,0,0.65)', color: '#fff'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '1px solid rgba(255,255,255,0.08)', paddingBottom: '0.85rem' }}>
              <h3 style={{ margin: 0, fontSize: '1.15rem', color: '#818cf8', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <FileText size={20} />
                <span>Document Details</span>
              </h3>
              <button 
                onClick={() => setSelectedDocPreview(null)} 
                style={{ background: 'rgba(255,255,255,0.05)', border: 'none', color: '#94a3b8', borderRadius: '8px', padding: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div>
                <div style={{ fontSize: '0.74rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.04em' }}>Document Title</div>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#f8fafc', marginTop: '0.2rem' }}>{selectedDocPreview.title}</div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.75rem', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Category</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#38bdf8' }}>{selectedDocPreview.documentType}</div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.75rem', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>File Size & Format</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#34d399' }}>{selectedDocPreview.fileSize || '1.5 MB PDF'}</div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.75rem', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Personnel / Owner</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#f8fafc' }}>{selectedDocPreview.owner?.fullName || 'Staff Member'}</div>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>{selectedDocPreview.owner?.employeeId || 'ID: CTI8272026'}</div>
                </div>

                <div style={{ background: 'rgba(255,255,255,0.03)', padding: '0.75rem', borderRadius: '10px' }}>
                  <div style={{ fontSize: '0.74rem', color: '#94a3b8' }}>Status</div>
                  <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#34d399', display: 'flex', alignItems: 'center', gap: '0.3rem', marginTop: '0.2rem' }}>
                    <CheckCircle2 size={14} /> Verified & Synced
                  </div>
                </div>
              </div>

              {selectedDocPreview.fileDataUrl && selectedDocPreview.fileDataUrl.startsWith('data:image/') ? (
                <div style={{ background: '#020617', padding: '0.75rem', borderRadius: '10px', border: '1px solid rgba(255,255,255,0.1)', textAlign: 'center', maxHeight: '200px', overflow: 'hidden' }}>
                  <img src={selectedDocPreview.fileDataUrl} alt="Preview" style={{ maxWidth: '100%', maxHeight: '180px', objectFit: 'contain' }} />
                </div>
              ) : null}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.75rem', paddingTop: '0.85rem', borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                <button
                  type="button"
                  onClick={() => setSelectedDocPreview(null)}
                  style={{
                    padding: '0.55rem 1.25rem', borderRadius: '9px',
                    background: 'rgba(255,255,255,0.08)', border: 'none', color: '#cbd5e1',
                    fontSize: '0.88rem', fontWeight: 600, cursor: 'pointer'
                  }}
                >
                  Close
                </button>

                <button
                  type="button"
                  onClick={() => handleDownloadDoc(selectedDocPreview)}
                  style={{
                    padding: '0.55rem 1.4rem', borderRadius: '9px',
                    background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
                    border: 'none', color: '#fff', fontSize: '0.88rem', fontWeight: 700,
                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.45rem',
                    boxShadow: '0 4px 15px rgba(99,102,241,0.4)'
                  }}
                >
                  <Download size={15} />
                  <span>Download Document</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. UPLOAD DOCUMENT MODAL */}
      <Modal 
        isOpen={isUploadModalOpen} 
        onClose={() => setIsUploadModalOpen(false)} 
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Upload size={20} color="#818cf8" />
            <span>Upload Document to Vault</span>
          </div>
        }
      >
        <form onSubmit={handleUploadSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          
          {/* Target Employee Selector */}
          <div className="form-group">
            <label className="field-label" style={{ fontWeight: 700, color: '#e2e8f0', fontSize: '0.88rem', marginBottom: '6px', display: 'block' }}>
              Assign to Personnel / Scope *
            </label>
            <select
              className="input-box"
              value={uploadData.targetEmployeeId}
              onChange={(e) => setUploadData({ ...uploadData, targetEmployeeId: e.target.value })}
              style={{ height: '42px', fontSize: '0.9rem' }}
            >
              <option value="deepak">👤 Deepakkumar M (CTI8272026 - Software Developer)</option>
              {employees.filter(e => !e.fullName?.toLowerCase().includes('deepak')).map(emp => (
                <option key={emp._id || emp.id} value={emp._id || emp.id}>
                  👤 {emp.fullName} ({emp.employeeId || 'Staff'})
                </option>
              ))}
              <option value="company">🌐 Public Company Policy (All Employees)</option>
            </select>
          </div>

          <div className="form-group">
            <label className="field-label" style={{ fontWeight: 700, color: '#e2e8f0', fontSize: '0.88rem', marginBottom: '6px', display: 'block' }}>
              Document Title *
            </label>
            <input 
              type="text" className="input-box" 
              placeholder="e.g. Government ID Proof / Degree Certificate"
              value={uploadData.title}
              onChange={(e) => setUploadData({ ...uploadData, title: e.target.value })}
              required
              style={{ height: '42px', fontSize: '0.9rem' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label className="field-label" style={{ fontWeight: 700, color: '#e2e8f0', fontSize: '0.88rem', marginBottom: '6px', display: 'block' }}>
                Document Category
              </label>
              <select 
                className="input-box"
                value={uploadData.documentType}
                onChange={(e) => setUploadData({ ...uploadData, documentType: e.target.value })}
                style={{ height: '42px', fontSize: '0.88rem' }}
              >
                <option value="ID Proof">ID Proof (Aadhaar / Passport / Voter)</option>
                <option value="Academic Certificate">Academic Certificate / Degree</option>
                <option value="Employee Contract">Employee Contract / Appointment</option>
                <option value="Legal Document">Legal Document / NDA</option>
                <option value="Company Policy">Company Policy</option>
                <option value="Tax Document">Tax Document / Form 16</option>
              </select>
            </div>

            <div className="form-group">
              <label className="field-label" style={{ fontWeight: 700, color: '#e2e8f0', fontSize: '0.88rem', marginBottom: '6px', display: 'block' }}>
                Access Level
              </label>
              <select 
                className="input-box"
                value={uploadData.isPublic ? 'public' : 'private'}
                onChange={(e) => setUploadData({ ...uploadData, isPublic: e.target.value === 'public' })}
                style={{ height: '42px', fontSize: '0.88rem' }}
              >
                <option value="private">🔒 Private / Confidential</option>
                <option value="public">🌐 Public (All Staff Access)</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="field-label" style={{ fontWeight: 700, color: '#e2e8f0', fontSize: '0.88rem', marginBottom: '6px', display: 'block' }}>
              Select File Copy (PDF, PNG, JPG)
            </label>
            <label style={{
              border: '2px dashed rgba(99, 102, 241, 0.35)',
              borderRadius: '14px',
              padding: '1.5rem',
              textAlign: 'center',
              background: 'rgba(99, 102, 241, 0.05)',
              cursor: 'pointer',
              display: 'block'
            }}>
              <Upload size={28} color="#818cf8" style={{ marginBottom: '0.4rem' }} />
              <p style={{ margin: 0, color: '#e2e8f0', fontSize: '0.88rem', fontWeight: 600 }}>
                {uploadData.fileName ? `✓ Attached: ${uploadData.fileName}` : 'Click to choose file or drag document here'}
              </p>
              <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Max file size 25 MB</span>
              <input 
                type="file" 
                accept="application/pdf,image/*" 
                onChange={handleFileUploadChange} 
                style={{ display: 'none' }} 
              />
            </label>
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.85rem', marginTop: '0.5rem', paddingTop: '1rem', borderTop: '1px solid rgba(255, 255, 255, 0.08)' }}>
            <button type="button" className="btn btn-outline" onClick={() => setIsUploadModalOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.45rem' }}>
              <Sparkles size={16} />
              <span>Confirm & Save Document</span>
            </button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
};

export default AdminDocuments;
