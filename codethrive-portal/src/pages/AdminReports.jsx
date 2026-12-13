import React, { useState, useEffect, useMemo } from 'react';
import api, { getFileUrl } from '../utils/api';
import Card from '../components/common/Card';
import StatusBadge from '../components/common/StatusBadge';
import DataTable from '../components/common/DataTable';
import Modal from '../components/common/Modal';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { 
  FileText, Search, Calendar, Eye, Check, X, 
  Sparkles, Clock, CheckCircle2, AlertCircle, Download, Printer, Filter,
  FolderArchive, FileCode
} from 'lucide-react';
import { formatDate } from '../utils/dateUtils';
import { createOfficialCodeThriveDoc, exportOfficialWordDoc, getCorporateTableStyles } from '../utils/pdfLetterhead';
import PageHero from '../components/common/PageHero';
import './Admin.css';

const DEFAULT_DEMO_REPORTS = [];

const AdminReports = () => {
  const [reports, setReports] = useState(DEFAULT_DEMO_REPORTS);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [selectedMonth, setSelectedMonth] = useState('All');
  
  // Modal State
  const [selectedReport, setSelectedReport] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const exportDailyReportsPDF = async () => {
    try {
      const { doc, startY, finalizeDoc } = await createOfficialCodeThriveDoc({
        title: 'DAILY WORK REPORTS AUDIT STATEMENT',
        metaFields: [
          { label: 'Audit Scope', value: 'All Departments / Daily Activity' },
          { label: 'Selected Period', value: selectedMonth },
          { label: 'Total Reports', value: `${filteredReports.length} Submissions` },
          { label: 'Verification', value: 'Authorized Admin Audit' }
        ]
      });

      const tableColumn = ["Date", "Name", "Project", "File", "Status"];
      const tableRows = filteredReports.map(r => [
        r.date ? formatDate(r.date) : '-',
        r.employee?.fullName || 'Employee',
        r.projectTitle || '-',
        r.srcFileName || (r.srcFileUrl ? 'Attached' : 'None'),
        r.status || 'Approved'
      ]);

      const autoTableFn = typeof autoTable === 'function' ? autoTable : (autoTable.default || doc.autoTable);
      if (typeof autoTableFn === 'function') {
        autoTableFn(doc, {
          startY: startY,
          head: [tableColumn],
          body: tableRows,
          ...getCorporateTableStyles()
        });
      } else {
        throw new Error('PDF autoTable renderer could not be initialized');
      }

      finalizeDoc(`Daily_Work_Reports_${selectedMonth}.pdf`);
    } catch (e) {
      alert('Error exporting PDF: ' + e.message);
    }
  };

  const exportDailyReportsWord = () => {
    try {
      const tableColumn = ["Date", "Employee Name", "Project", "Work Summary", "SRC File", "Hours", "Status"];
      const tableRows = filteredReports.map(r => [
        r.date ? formatDate(r.date) : '-',
        r.employee?.fullName || 'Employee',
        r.projectTitle || '-',
        r.workSummary || r.summary || '-',
        r.srcFileName || (r.srcFileUrl ? 'Attached' : 'None'),
        `${r.hoursWorked || r.hoursLogged || 0} hrs`,
        r.status || 'Approved'
      ]);

      exportOfficialWordDoc({
        title: 'DAILY WORK REPORTS AUDIT STATEMENT',
        metaFields: [
          { label: 'Audit Scope', value: 'All Departments / Daily Activity' },
          { label: 'Selected Period', value: selectedMonth },
          { label: 'Total Reports', value: `${filteredReports.length} Submissions` },
          { label: 'Status Filter', value: statusFilter }
        ],
        tableHeaders: tableColumn,
        tableRows: tableRows,
        fileName: `Daily_Work_Reports_${selectedMonth}.doc`
      });
    } catch (e) {
      alert('Error exporting Word document: ' + e.message);
    }
  };

  const exportDailyReportsExcel = () => {
    try {
      const exportData = filteredReports.map(r => ({
        Date: r.date ? formatDate(r.date) : '-',
        'Employee Name': r.employee?.fullName || 'Employee',
        'Department': r.employee?.department || '-',
        'Project Title': r.projectTitle || '-',
        'Work Summary': r.workSummary || r.summary || '-',
        'SRC File': r.srcFileName || (r.srcFileUrl ? 'Yes' : 'No'),
        'Hours Logged': r.hoursWorked || r.hoursLogged || 0,
        Status: r.status || 'Approved'
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Daily Reports");
      XLSX.writeFile(workbook, `Daily_Work_Reports_${selectedMonth}.xlsx`);
    } catch (e) {
      alert('Error exporting Excel: ' + e.message);
    }
  };

  useEffect(() => {
    fetchReports();
    const handleSync = () => fetchReports();
    window.addEventListener('cti_reports_updated', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('cti_reports_updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const isSeedReport = (r) => {
    const text = ((r?.tasksWorked || '') + ' ' + (r?.workSummary || '') + ' ' + (r?.completedWork || '')).toLowerCase();
    if (text.includes('authentication api unit tests') || text.includes('polished dashboard dark-mode styling')) {
      return true;
    }
    return false;
  };

  const fetchReports = async () => {
    try {
      setLoading(true);
      const res = await api.get('/daily-reports');
      let allReps = (res.data?.success && Array.isArray(res.data.data)) ? res.data.data : [];
      try {
        const local = JSON.parse(localStorage.getItem('cti_daily_reports') || '[]');
        if (Array.isArray(local)) {
          local.forEach(lr => {
            if (!allReps.some(r => r._id === lr._id)) allReps.push(lr);
          });
        }
      } catch (e) {}
      setReports(allReps.filter(r => !isSeedReport(r)));
    } catch (err) {
      console.warn('API error fetching reports:', err);
      let localReps = [];
      try {
        localReps = JSON.parse(localStorage.getItem('cti_daily_reports') || '[]');
      } catch (e) {}
      setReports(localReps.filter(r => !isSeedReport(r)));
    } finally {
      setLoading(false);
    }
  };

  const handleView = (report) => {
    setSelectedReport(report);
    setIsModalOpen(true);
  };

  const handleReportAction = async (reportId, newStatus) => {
    try {
      await api.put(`/daily-reports/${reportId}/review`, { status: newStatus });
    } catch (err) {
      console.warn('Backend update failed, updating locally:', err);
    }
    setReports(prev => prev.map(r => r._id === reportId ? { ...r, status: newStatus } : r));
    if (selectedReport && selectedReport._id === reportId) {
      setSelectedReport(prev => ({ ...prev, status: newStatus }));
    }
    try {
      const stored = JSON.parse(localStorage.getItem('cti_daily_reports') || '[]');
      const updated = stored.map(r => r._id === reportId ? { ...r, status: newStatus } : r);
      localStorage.setItem('cti_daily_reports', JSON.stringify(updated));
      window.dispatchEvent(new CustomEvent('cti_reports_updated'));
    } catch (e) {}
    alert(`Report marked as ${newStatus}!`);
  };

  const filteredReports = useMemo(() => {
    if (!reports) return [];
    return reports.filter(r => {
      const q = searchTerm.toLowerCase();
      const matchesSearch = !q || 
        r.employee?.fullName?.toLowerCase().includes(q) || 
        r.employee?.department?.toLowerCase().includes(q) ||
        r.projectTitle?.toLowerCase().includes(q) ||
        r.workSummary?.toLowerCase().includes(q) ||
        r.summary?.toLowerCase().includes(q) ||
        r.srcFileName?.toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' 
        ? true 
        : statusFilter === 'SRC Deliverables'
          ? Boolean(r.srcFileUrl || r.srcFileName || (r.attachments && r.attachments.length > 0))
          : r.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [reports, searchTerm, statusFilter]);



  const totalReports = reports.length;
  const pendingReports = reports.filter(r => r.status === 'Pending').length;
  const approvedReports = reports.filter(r => r.status === 'Approved').length;
  const totalHours = reports.reduce((acc, r) => acc + (parseFloat(r.hoursLogged) || 0), 0);

  const columns = [
    { 
      header: 'Date', 
      accessor: 'date', 
      width: '130px',
      render: (row) => (
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontFamily: 'monospace', fontWeight: 600, color: '#818cf8' }}>
          <Calendar size={14} color="#818cf8" /> {formatDate(row.date)}
        </span>
      )
    },
    { 
      header: 'Name', 
      accessor: 'employee', 
      width: '210px',
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <div className="emp-avatar-big" style={{ width: '34px', height: '34px', fontSize: '0.85rem' }}>
            {row.employee?.fullName ? row.employee.fullName.charAt(0).toUpperCase() : 'E'}
          </div>
          <div>
            <span style={{ fontWeight: 700, color: '#ffffff', display: 'block', fontSize: '0.9rem' }}>{row.employee?.fullName}</span>
            <span style={{ fontSize: '0.75rem', color: '#94a3b8' }}>{row.employee?.department}</span>
          </div>
        </div>
      )
    },
    {
      header: 'Project / Tasks',
      accessor: 'projectTitle',
      render: (row) => (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
          <span style={{ fontWeight: 700, color: '#60a5fa', fontSize: '0.88rem' }}>
            {row.projectTitle || 'General Project'}
          </span>
          {row.tasksWorked && (
            <span style={{ fontSize: '0.75rem', color: '#c084fc', maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              Tasks: {row.tasksWorked}
            </span>
          )}
        </div>
      )
    },
    { 
      header: 'SRC File', 
      accessor: 'srcFileName', 
      width: '180px',
      render: (row) => {
        const fileUrl = row.srcFileUrl || (row.attachments && row.attachments[0]);
        const fileName = row.srcFileName || (fileUrl ? 'SRC File' : null);
        if (!fileUrl && !fileName) {
          return <span style={{ color: '#475569', fontSize: '0.8rem' }}>None</span>;
        }
        const fullUrl = fileUrl?.startsWith('http') ? fileUrl : `http://localhost:5000${fileUrl}`;

        return (
          <a
            href={fullUrl}
            target="_blank"
            rel="noopener noreferrer"
            download={fileName || 'source_code.zip'}
            className="admin-src-dl-pill"
            title={`Download ${fileName}`}
            onClick={(e) => e.stopPropagation()}
          >
            <FolderArchive size={13} color="#a855f7" />
            <span style={{ maxWidth: '120px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {fileName}
            </span>
            <Download size={12} color="#c084fc" />
          </a>
        );
      }
    },
    { 
      header: 'Status', 
      accessor: 'status', 
      width: '130px',
      render: (row) => <StatusBadge status={row.status} /> 
    },
    { 
      header: 'Actions & Approval', 
      accessor: 'actions', 
      width: '210px',
      render: (row) => (
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <button className="btn btn-outline" style={{ padding: '0.35rem 0.65rem' }} onClick={() => handleView(row)} title="View Details">
            <Eye size={14} /> Preview
          </button>

          {row.status === 'Pending' && (
            <>
              <button className="action-btn-approve" onClick={() => handleReportAction(row._id, 'Approved')} title="Approve Report">
                <Check size={14} /> Approve
              </button>
              <button className="action-btn-reject" onClick={() => handleReportAction(row._id, 'Rejected')} title="Reject Report">
                <X size={14} /> Reject
              </button>
            </>
          )}
        </div>
      )
    }
  ];


  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', flexDirection: 'column' }}>
        <div className="loader"></div>
        <p style={{ marginTop: '1rem', color: 'var(--text-muted)' }}>Loading Daily Reports Console...</p>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
      
      {/* 1. HERO HEADER */}
      <PageHero
        icon={FileText}
        tone="sky"
        title="Daily Work Reports Audit"
        subtitle="Audit & Review End-of-Day Work Reports Submitted by Employees with One-Click Approvals"
        actions={
          <button
            className="btn btn-primary"
            onClick={exportDailyReportsPDF}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.65rem 1.25rem', borderRadius: '10px', fontWeight: 700, fontSize: '0.88rem', boxShadow: '0 4px 18px rgba(14, 165, 233, 0.4)' }}
          >
            <Printer size={15} /> Download PDF
          </button>
        }
      />

      {/* 2. METRICS CARDS GRID */}
      <div className="metrics-grid">
        <div 
          className={`stat-card stat-card-indigo ${statusFilter === 'ALL' ? 'selected' : ''}`}
          onClick={() => setStatusFilter('ALL')}
          title="Click to view all reports"
        >
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-indigo">
              <FileText size={18} />
            </div>
            <span className="stat-tag tag-indigo">
              <span className="beacon-dot"></span> ALL REPORTS
            </span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{totalReports}</h3>
            <p className="stat-title">Total Submitted Reports</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">System Submissions</span>
            <span className="stat-active-pill pill-indigo">Total</span>
          </div>
        </div>

        <div 
          className={`stat-card stat-card-amber ${statusFilter === 'Pending' ? 'selected' : ''}`}
          onClick={() => setStatusFilter('Pending')}
          title="Click to filter Pending reports"
        >
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-amber">
              <AlertCircle size={18} />
            </div>
            <span className="stat-tag tag-amber">REVIEW REQ</span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{pendingReports}</h3>
            <p className="stat-title">Pending Approval</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Awaiting Lead Action</span>
            <span className="stat-active-pill pill-amber">Pending</span>
          </div>
        </div>

        <div 
          className={`stat-card stat-card-emerald ${statusFilter === 'Approved' ? 'selected' : ''}`}
          onClick={() => setStatusFilter('Approved')}
          title="Click to filter Approved reports"
        >
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-emerald">
              <CheckCircle2 size={18} />
            </div>
            <span className="stat-tag tag-emerald">VERIFIED</span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{approvedReports}</h3>
            <p className="stat-title">Approved Reports</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Lead Verified</span>
            <span className="stat-active-pill pill-emerald">Approved</span>
          </div>
        </div>

        <div 
          className="stat-card stat-card-cyan"
          title="Total Work Hours Logged"
        >
          <div className="stat-card-glow"></div>
          <div className="stat-card-top">
            <div className="stat-icon-wrapper icon-cyan">
              <Clock size={18} />
            </div>
            <span className="stat-tag tag-cyan">TIME TRACKED</span>
          </div>
          <div className="stat-card-body">
            <h3 className="stat-number">{totalHours.toFixed(1)}H</h3>
            <p className="stat-title">Total Hours Logged</p>
          </div>
          <div className="stat-card-footer">
            <span className="stat-subtext">Productive Time</span>
            <span className="stat-active-pill pill-cyan">Hours</span>
          </div>
        </div>
      </div>

      {/* 3. REPORTS TABLE */}
      <Card style={{ padding: 0 }}>
        <div className="admin-toolbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <Search size={16} color="#64748b" />
            <input 
              type="text" 
              placeholder="Search reports by employee or project..." 
              style={{ background: 'transparent', border: 'none', color: '#fff', outline: 'none', fontSize: '0.9rem', width: '300px' }}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.4rem', background: 'rgba(15, 23, 42, 0.8)', padding: '3px', borderRadius: '10px', flexWrap: 'wrap' }}>
            {['ALL', 'SRC Deliverables', 'Pending', 'Approved', 'Rejected'].map(st => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                style={{
                  background: statusFilter === st ? 'rgba(99, 102, 241, 0.25)' : 'transparent',
                  color: statusFilter === st ? (st === 'SRC Deliverables' ? '#d8b4fe' : '#818cf8') : '#94a3b8',
                  border: statusFilter === st ? (st === 'SRC Deliverables' ? '1px solid #a855f7' : '1px solid rgba(99, 102, 241, 0.4)') : 'none',
                  padding: '4px 10px', borderRadius: '6px', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer'
                }}
              >
                {st === 'SRC Deliverables' ? '📦 SRC Deliverables' : st}
              </button>
            ))}
          </div>

        </div>

        <DataTable columns={columns} data={filteredReports} searchable={false} itemsPerPage={10} />
      </Card>

      {/* REPORT PREVIEW MODAL */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={<><FileText size={18} style={{ color: '#38bdf8' }} /> Daily Work Report Details</>}
      >
        {selectedReport && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
            
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '0.9rem', borderBottom: '1px solid rgba(255, 255, 255, 0.08)', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <h3 style={{ margin: '0 0 0.25rem 0', color: '#f8fafc', fontSize: '1.12rem', fontWeight: 700 }}>{selectedReport.employee?.fullName}</h3>
                <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>{selectedReport.employee?.department} &bull; ID: <strong style={{ color: '#38bdf8' }}>{selectedReport.employee?.employeeId}</strong></span>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ display: 'block', fontWeight: 700, color: '#38bdf8', fontFamily: 'monospace', marginBottom: '4px', fontSize: '0.84rem' }}>Date: {formatDate(selectedReport.date)}</span>
                <StatusBadge status={selectedReport.status} />
              </div>
            </div>

            {/* Project Title & Status Banner */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#070b15', padding: '0.85rem 1.05rem', borderRadius: '14px', border: '1px solid rgba(255, 255, 255, 0.08)' }}>
              <div>
                <span style={{ fontSize: '0.71rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94a3b8', fontWeight: 700 }}>Project Title</span>
                <h4 style={{ margin: '0.2rem 0 0 0', color: '#38bdf8', fontWeight: 700, fontSize: '1.02rem' }}>
                  {selectedReport.projectTitle || 'General Project'}
                </h4>
              </div>
              <div style={{ textAlign: 'right' }}>
                <span style={{ fontSize: '0.71rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: '#94a3b8', fontWeight: 700, display: 'block', marginBottom: '4px' }}>Process Status</span>
                <StatusBadge status={selectedReport.progressStatus || 'Completed'} />
              </div>
            </div>

            {/* RECEIVED PROJECT SOURCE CODE (SRC) FILE CARD */}
            {(selectedReport.srcFileUrl || selectedReport.srcFileName || (selectedReport.attachments && selectedReport.attachments.length > 0)) ? (
              <div style={{
                background: '#070b15',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderLeft: '3px solid #38bdf8',
                borderRadius: '14px',
                padding: '1.05rem 1.15rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <FolderArchive size={17} color="#38bdf8" />
                    <span style={{ fontWeight: 700, color: '#38bdf8', fontSize: '0.78rem', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                      Received Project Source (SRC) File
                    </span>
                  </div>
                  {selectedReport.srcFileSize && (
                    <span style={{ fontSize: '0.74rem', background: 'rgba(56, 189, 248, 0.14)', border: '1px solid rgba(56, 189, 248, 0.28)', color: '#38bdf8', padding: '2px 9px', borderRadius: '6px', fontWeight: 700 }}>
                      {selectedReport.srcFileSize}
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <div style={{ width: '38px', height: '38px', borderRadius: '10px', background: 'rgba(56, 189, 248, 0.14)', border: '1px solid rgba(56, 189, 248, 0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <FileCode size={19} color="#38bdf8" />
                    </div>
                    <div>
                      <span style={{ display: 'block', fontWeight: 700, color: '#f8fafc', fontSize: '0.94rem' }}>
                        {selectedReport.srcFileName || 'project_source_archive.zip'}
                      </span>
                      <span style={{ fontSize: '0.74rem', color: '#94a3b8' }}>
                        Uploaded with daily worklog submission
                      </span>
                    </div>
                  </div>

                  <a
                    href={getFileUrl(selectedReport.srcFileUrl || selectedReport.attachments?.[0])}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={selectedReport.srcFileName || 'source_code.zip'}
                    className="btn-primary-pro"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      padding: '0.58rem 1.15rem',
                      fontSize: '0.84rem',
                      textDecoration: 'none'
                    }}
                  >
                    <Download size={15} /> Download Employee SRC
                  </a>
                </div>
              </div>
            ) : (
              <div style={{ padding: '0.8rem 1rem', background: '#070b15', borderRadius: '12px', border: '1px solid rgba(255, 255, 255, 0.06)', display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748b', fontSize: '0.84rem' }}>
                <FolderArchive size={15} /> No SRC file was attached with this report submission.
              </div>
            )}

            {/* Tasks Worked */}
            {selectedReport.tasksWorked && (
              <div>
                <h5 style={{ color: '#38bdf8', marginBottom: '0.45rem', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>
                  Tasks Worked On
                </h5>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem' }}>
                  {selectedReport.tasksWorked.split(',').map((t, idx) => (
                    <span key={idx} style={{ background: 'rgba(56, 189, 248, 0.1)', color: '#bae6fd', border: '1px solid rgba(56, 189, 248, 0.25)', padding: '3px 9px', borderRadius: '7px', fontSize: '0.8rem', fontWeight: 600 }}>
                      {t.trim()}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Work Summary */}
            <div>
              <h5 style={{ color: '#38bdf8', marginBottom: '0.45rem', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>Work Summary</h5>
              <div style={{ lineHeight: 1.65, padding: '1rem 1.15rem', background: '#070b15', borderRadius: '14px', border: '1px solid rgba(56, 189, 248, 0.18)', borderLeft: '3px solid #38bdf8', color: '#e2e8f0', fontSize: '0.9rem' }}>
                {selectedReport.workSummary || selectedReport.summary}
              </div>
            </div>

            {/* Issues Faced */}
            {selectedReport.issuesFaced && selectedReport.issuesFaced !== 'None' && (
              <div>
                <h5 style={{ color: '#f87171', marginBottom: '0.4rem', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>
                  Issues / Blockers Faced
                </h5>
                <div style={{ lineHeight: 1.55, padding: '0.85rem 1rem', background: 'rgba(239, 68, 68, 0.08)', borderRadius: '12px', border: '1px solid rgba(239, 68, 68, 0.28)', borderLeft: '3px solid #f87171', color: '#fca5a5', fontSize: '0.88rem' }}>
                  {selectedReport.issuesFaced}
                </div>
              </div>
            )}

            <div className="modal-actions-footer" style={{ justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.9rem', marginTop: 0 }}>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {(!selectedReport.status || selectedReport.status.toLowerCase() === 'pending' || selectedReport.status.toLowerCase() === 'submitted') && (
                  <>
                    <button className="action-btn-approve" onClick={() => handleReportAction(selectedReport._id, 'Approved')}>
                      <Check size={16} /> Approve Report
                    </button>
                    <button className="action-btn-reject" onClick={() => handleReportAction(selectedReport._id, 'Rejected')}>
                      <X size={16} /> Reject Report
                    </button>
                  </>
                )}
              </div>
              <button className="btn-secondary-pro" onClick={() => setIsModalOpen(false)}>Close</button>
            </div>


          </div>
        )}
      </Modal>
    </div>
  );
};

export default AdminReports;
