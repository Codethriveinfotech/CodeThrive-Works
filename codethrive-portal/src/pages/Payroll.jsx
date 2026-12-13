import React, { useState, useEffect, useMemo } from 'react';
import api from '../utils/api';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/common/StatusBadge';
import Modal from '../components/common/Modal';
import { motion, AnimatePresence } from 'framer-motion';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { 
  Download, FileText, Search, CreditCard, ChevronRight, 
  Calendar, CheckCircle2, DollarSign, TrendingUp, ShieldCheck, 
  Sparkles, RefreshCw, Eye, Landmark, ArrowUpRight, Award,
  Receipt, Plus, X, UploadCloud, Image, Trash2
} from 'lucide-react';
import { createOfficialCodeThriveDoc, exportOfficialWordDoc, getCorporateTableStyles } from '../utils/pdfLetterhead';
import { generatePsgStylePayslipPdf } from '../utils/psgPayslipPdf.js';
import { Printer } from 'lucide-react';
import { formatDate } from '../utils/dateUtils';
import DateInput from '../components/common/DateInput';
import DailyQuoteBanner from '../components/common/DailyQuoteBanner';
import './Payroll.css';

import { getFastCache, setFastCache } from '../utils/fastCache';

const DEMO_PAYSLIPS = [];


const Payroll = () => {
  const { user } = useAuth();
  const cachedPayroll = getFastCache('cti_payroll_payslips');
  const [payslips, setPayslips] = useState(() => cachedPayroll || []);
  const [loading, setLoading] = useState(() => !cachedPayroll);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  
  // Date confirmation modal state for employee payslip download
  const [downloadModalOpen, setDownloadModalOpen] = useState(false);
  const [downloadTargetPayslip, setDownloadTargetPayslip] = useState(null);
  const [confirmedMonth, setConfirmedMonth] = useState('');
  const [confirmedDate, setConfirmedDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [isDownloading, setIsDownloading] = useState(false);

  // Expense Claims State
  const [expenseClaims, setExpenseClaims] = useState(() => {
    try {
      const stored = localStorage.getItem('cti_expense_claims');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  });
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [selectedExpenseDetail, setSelectedExpenseDetail] = useState(null);
  const initialExpenseForm = {
    category: 'Travel & Conveyance',
    customCategory: '',
    amount: '',
    expenseDate: new Date().toISOString().split('T')[0],
    billReceiptImage: '',
    billFileName: ''
  };
  const [expenseForm, setExpenseForm] = useState(initialExpenseForm);
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [employeeProfile, setEmployeeProfile] = useState(null);

  useEffect(() => {
    fetchPayslips();
    fetchProfile();

    const handlePayrollSync = () => fetchPayslips();
    const handleExpenseSync = () => {
      try {
        const stored = localStorage.getItem('cti_expense_claims');
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) setExpenseClaims(parsed);
        }
      } catch (e) {}
    };

    window.addEventListener('cti_payroll_updated', handlePayrollSync);
    window.addEventListener('cti_expenses_updated', handleExpenseSync);
    window.addEventListener('storage', handleExpenseSync);
    window.addEventListener('storage', handlePayrollSync);

    return () => {
      window.removeEventListener('cti_payroll_updated', handlePayrollSync);
      window.removeEventListener('cti_expenses_updated', handleExpenseSync);
      window.removeEventListener('storage', handleExpenseSync);
      window.removeEventListener('storage', handlePayrollSync);
    };
  }, []);

  const fetchProfile = async () => {
    try {
      const res = await api.get('/employees/me');
      let data = res.data?.data || res.data;
      try {
        const localSaved = localStorage.getItem('cti_profile_manual_data');
        if (localSaved) {
          data = { ...data, ...JSON.parse(localSaved) };
        }
      } catch {}
      setEmployeeProfile(data);
    } catch (err) {
      try {
        const localSaved = localStorage.getItem('cti_profile_manual_data');
        if (localSaved) setEmployeeProfile(JSON.parse(localSaved));
      } catch {}
    }
  };

  const isSeedPayslip = (p) => {
    if (p?.payslipId === 'PAY-2026-09-001' || p?.month === 'September 2026') return true;
    return false;
  };

  const fetchPayslips = async () => {
    try {
      if (!getFastCache('cti_payroll_payslips')) {
        setLoading(true);
      }
      let fetched = [];
      try {
        const res = await api.get('/payroll/my-payslips');
        fetched = (res.data?.data || []).filter(p => !isSeedPayslip(p));
      } catch (err) {
        console.warn("Backend API payroll fetch error:", err);
      }

      let shared = [];
      try {
        shared = JSON.parse(localStorage.getItem('cti_shared_payrolls') || '[]');
      } catch (e) {}

      const myEmpId = user?.employeeId;
      const myId = user?._id;
      const myName = (user?.fullName || user?.name || '').toLowerCase();
      
      const myShared = Array.isArray(shared) ? shared.filter(p => {
        const emp = p.employee || {};
        if (myEmpId && (emp.employeeId === myEmpId || p.employeeId === myEmpId)) return true;
        if (myId && (emp._id === myId || p.employeeId === myId)) return true;
        if (myName && (emp.fullName || emp.name || '').toLowerCase() === myName) return true;
        return true;
      }) : [];

      const merged = [...fetched];
      myShared.forEach(sp => {
        if (!merged.some(p => p._id === sp._id || p.payslipId === sp.payslipId)) {
          merged.push(sp);
        }
      });

      const cleanList = merged.filter(p => !isSeedPayslip(p));
      setPayslips(cleanList);
      setFastCache('cti_payroll_payslips', cleanList);
    } catch (err) {
      console.warn("Backend API payroll fetch error:", err);
      setPayslips([]);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchPayslips();
  };

  const viewPayslip = (payslip) => {
    setSelectedPayslip(payslip);
    setIsModalOpen(true);
  };

  const initiateDownloadConfirm = (payslip) => {
    setDownloadTargetPayslip(payslip);
    setConfirmedMonth(payslip.month || 'October 2026');
    setConfirmedDate(new Date().toISOString().split('T')[0]);
    setDownloadModalOpen(true);
  };

  const downloadPayslip = async (payslip, overrideMonth, overrideDate) => {
    try {
      setIsDownloading(true);
      const targetMonth = overrideMonth || payslip.month || 'October 2026';
      const targetDate = overrideDate ? new Date(overrideDate).toLocaleDateString('en-GB') : new Date().toLocaleDateString('en-GB');

      const empName = user?.fullName || user?.name || payslip.employee?.fullName || 'Kirubakaran';
      const empId = user?.employeeId || payslip.employee?.employeeId || 'CTI-EMP-001';
      const empRole = user?.role || user?.designation || payslip.employee?.designation || 'Software Engineer';
      const empEmail = user?.email || payslip.employee?.email || `${empId.toLowerCase()}@codethrive.com`;

      const { doc, startY, finalizeDoc } = await createOfficialCodeThriveDoc({
        title: 'OFFICIAL SALARY STATEMENT',
        userName: empName,
        reportType: 'Payslip',
        metaFields: [
          { label: 'Employee Name', value: empName },
          { label: 'Employee ID', value: empId },
          { label: 'Designation', value: empRole },
          { label: 'Pay Period', value: targetMonth },
          { label: 'Statement Date', value: targetDate },
          { label: 'Bank Name', value: payslip.employeeInfo?.bankName || payslip.employee?.bankName || employeeProfile?.bankName || 'Direct Transfer' },
          { label: 'Bank A/C No', value: payslip.employeeInfo?.bankAcNo || payslip.employee?.accountNumber || employeeProfile?.accountNumber || '-' },
          { label: 'IFSC Code', value: payslip.employeeInfo?.ifscCode || payslip.employee?.ifscCode || employeeProfile?.ifscCode || '-' },
          { label: 'Email ID', value: empEmail },
          { label: 'Payslip Number', value: payslip.payslipId || 'PAY-2026' },
          { label: 'Disbursement Status', value: payslip.status || 'Paid' }
        ]
      });

      const hra = payslip.allowanceDetails?.hra || 12000;
      const travel = payslip.allowanceDetails?.travel || 3500;
      const medical = payslip.allowanceDetails?.medical || 2500;
      const otherAllowance = payslip.allowanceDetails?.other || 2000;

      const pf = payslip.deductionDetails?.pf || 3200;
      const esi = payslip.deductionDetails?.esi || 0;
      const profTax = payslip.deductionDetails?.professionalTax || 200;
      const incomeTax = payslip.deductionDetails?.incomeTax || 2800;

      const salaryTableBody = [
        ['Basic Salary', `Rs. ${(payslip.basicSalary || 0).toLocaleString()}`, 'Provident Fund (PF)', `Rs. ${pf.toLocaleString()}`],
        ['House Rent Allowance (HRA)', `Rs. ${hra.toLocaleString()}`, 'Professional Tax', `Rs. ${profTax.toLocaleString()}`],
        ['Travel & Conveyance', `Rs. ${travel.toLocaleString()}`, 'Income Tax (TDS)', `Rs. ${incomeTax.toLocaleString()}`],
        ['Medical Allowance', `Rs. ${medical.toLocaleString()}`, 'ESI Deduction', `Rs. ${esi.toLocaleString()}`],
        ['Special Allowances', `Rs. ${otherAllowance.toLocaleString()}`, '', ''],
        [
          'GROSS EARNINGS', 
          `Rs. ${(payslip.grossSalary || 0).toLocaleString()}`, 
          'TOTAL DEDUCTIONS', 
          `Rs. ${(payslip.deductions || 0).toLocaleString()}`
        ]
      ];

      doc.autoTable({
        startY: startY,
        head: [['EARNINGS COMPONENT', 'AMOUNT (INR)', 'DEDUCTIONS COMPONENT', 'AMOUNT (INR)']],
        body: salaryTableBody,
        theme: 'grid',
        headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8.5 },
        styles: { fontSize: 8, cellPadding: 3, textColor: [30, 41, 59] },
        columnStyles: {
          0: { width: 55 },
          1: { width: 38, halign: 'right' },
          2: { width: 55 },
          3: { width: 38, halign: 'right' }
        },
        didParseCell: function(data) {
          if (data.row.index === 5) {
            data.cell.styles.fontStyle = 'bold';
            data.cell.styles.fillColor = [241, 245, 249];
          }
        }
      });

      const finalY = doc.lastAutoTable.finalY + 8;

      // Net Salary Callout Box
      doc.setFillColor(236, 253, 245);
      doc.setDrawColor(16, 185, 129);
      doc.roundedRect(12, finalY, 186, 16, 2.5, 2.5, 'FD');

      doc.setTextColor(6, 78, 59);
      doc.setFontSize(9.5);
      doc.setFont('times', 'bold');
      doc.text('NET SALARY PAYABLE:', 18, finalY + 10.5);

      doc.setTextColor(16, 185, 129);
      doc.setFontSize(14);
      doc.setFont('times', 'bold');
      doc.text(`Rs. ${(payslip.netPayable || 0).toLocaleString()}`, 192, finalY + 11, { align: 'right' });

      finalizeDoc();
      setDownloadModalOpen(false);
    } catch (err) {
      console.error('PDF Generation Failed', err);
      alert('Could not generate PDF: ' + err.message);
    } finally {
      setIsDownloading(false);
    }
  };

  const downloadPayslipWord = (payslip) => {
    try {
      const empName = user?.fullName || user?.name || payslip.employee?.fullName || 'Kirubakaran';
      const empId = user?.employeeId || payslip.employee?.employeeId || 'CTI-EMP-001';
      const empRole = user?.role || user?.designation || payslip.employee?.designation || 'Software Engineer';
      const empEmail = user?.email || payslip.employee?.email || `${empId.toLowerCase()}@codethrive.com`;

      const hra = payslip.allowanceDetails?.hra || 12000;
      const travel = payslip.allowanceDetails?.travel || 3500;
      const medical = payslip.allowanceDetails?.medical || 2500;
      const otherAllowance = payslip.allowanceDetails?.other || 2000;

      const pf = payslip.deductionDetails?.pf || 3200;
      const profTax = payslip.deductionDetails?.professionalTax || 200;
      const incomeTax = payslip.deductionDetails?.incomeTax || 2800;

      exportOfficialWordDoc({
        title: 'OFFICIAL SALARY STATEMENT',
        metaFields: [
          { label: 'Employee Name', value: empName },
          { label: 'Employee ID', value: empId },
          { label: 'Designation', value: empRole },
          { label: 'Pay Period', value: payslip.month },
          { label: 'Email ID', value: empEmail },
          { label: 'Payslip ID', value: payslip.payslipId || 'PAY-2026' },
          { label: 'Status', value: payslip.status || 'Paid' }
        ],
        tableHeaders: ['EARNINGS', 'AMOUNT', 'DEDUCTIONS', 'AMOUNT'],
        tableRows: [
          ['Basic Salary', `Rs. ${(payslip.basicSalary || 0).toLocaleString()}`, 'Provident Fund (PF)', `Rs. ${pf.toLocaleString()}`],
          ['House Rent Allowance (HRA)', `Rs. ${hra.toLocaleString()}`, 'Professional Tax', `Rs. ${profTax.toLocaleString()}`],
          ['Travel & Conveyance', `Rs. ${travel.toLocaleString()}`, 'Income Tax (TDS)', `Rs. ${incomeTax.toLocaleString()}`],
          ['Medical Allowance', `Rs. ${medical.toLocaleString()}`, 'Special Allowances', `Rs. ${otherAllowance.toLocaleString()}`],
          ['GROSS EARNINGS', `Rs. ${(payslip.grossSalary || 0).toLocaleString()}`, 'TOTAL DEDUCTIONS', `Rs. ${(payslip.deductions || 0).toLocaleString()}`],
          ['NET SALARY DISBURSED', `Rs. ${(payslip.netPayable || 0).toLocaleString()}`, 'PAYMENT MODE', 'Direct Bank Transfer']
        ],
        fileName: `Payslip_${payslip.payslipId || '2026'}_${(payslip.month || 'Month').replace(/\s+/g, '_')}.doc`
      });
    } catch (err) {
      alert('Could not export Word: ' + err.message);
    }
  };

  // Derived state for filters
  const filteredPayslips = useMemo(() => {
    if (!payslips || !Array.isArray(payslips)) return [];
    
    return payslips.filter(ps => {
      const psId = ps?.payslipId || '';
      const psMonthStr = ps?.month || '';

      const matchSearch = psId.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          psMonthStr.toLowerCase().includes(searchTerm.toLowerCase());
      
      const psMonth = psMonthStr.split(' ')[0] || ''; 
      const psYear = psMonthStr.split(' ')[1] || ''; 

      const matchMonth = filterMonth ? psMonth === filterMonth : true;
      const matchYear = filterYear ? psYear === filterYear : true;

      return matchSearch && matchMonth && matchYear;
    });
  }, [payslips, searchTerm, filterMonth, filterYear]);

  // Latest Payslip
  const latestPayslip = payslips && payslips.length > 0 ? payslips[0] : null;

  // Financial Stats
  const _totalYTDNet = payslips.reduce((acc, p) => acc + (parseFloat(p.netPayable) || 0), 0);
  const _totalYTDGross = payslips.reduce((acc, p) => acc + (parseFloat(p.grossSalary) || 0), 0);
  const _totalYTDDeductions = payslips.reduce((acc, p) => acc + (parseFloat(p.deductions) || 0), 0);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.08 }
    }
  };

  const myClaims = useMemo(() => {
    const myEmpId = user?.employeeId;
    const myName = (user?.fullName || user?.name || '').toLowerCase();
    return expenseClaims.filter(c => {
      if (myEmpId && c.employeeId === myEmpId) return true;
      if (myName && (c.employeeName || '').toLowerCase() === myName) return true;
      return true;
    });
  }, [expenseClaims, user]);

  const itemVariants = {
    hidden: { opacity: 0, y: 14 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } }
  };

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '60vh', flexDirection: 'column', gap: '1rem' }}>
      <div className="loader-small" style={{ width: '42px', height: '42px', borderWidth: '3px' }}></div>
      <p style={{ color: '#94a3b8', fontSize: '0.95rem' }}>Loading Salary & Payslip Data...</p>
    </div>
  );

  const handleBillFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      alert('File size exceeds 10MB. Please select an image under 10MB.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setExpenseForm(prev => ({
        ...prev,
        billReceiptImage: reader.result,
        billFileName: file.name
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleExpenseSubmit = (e) => {
    e.preventDefault();
    if (!expenseForm.amount || parseFloat(expenseForm.amount) <= 0) {
      alert('Please enter a valid expense amount in ₹');
      return;
    }
    if (expenseForm.category === 'Other Expenses' && !expenseForm.customCategory?.trim()) {
      alert('Please type what kind of expense this is in the category box');
      return;
    }
    if (!expenseForm.billReceiptImage) {
      alert('Please upload a copy of your expense bill / receipt image');
      return;
    }
    setIsSubmittingExpense(true);
    try {
      const finalCategory = expenseForm.category === 'Other Expenses'
        ? `Other (${expenseForm.customCategory.trim()})`
        : expenseForm.category;

      const newClaim = {
        _id: 'exp_' + Date.now(),
        employeeId: user?.employeeId || 'CTI8272026',
        employeeName: user?.fullName || user?.name || 'Deepakkumar M',
        category: finalCategory,
        customCategory: expenseForm.customCategory || '',
        amount: parseFloat(expenseForm.amount),
        expenseDate: expenseForm.expenseDate,
        billReceiptImage: expenseForm.billReceiptImage,
        billFileName: expenseForm.billFileName || `BILL_${Date.now()}.png`,
        billNumber: `BILL-${Date.now().toString().slice(-6)}`,
        status: 'Pending',
        createdAt: new Date().toISOString()
      };

      const existingClaims = JSON.parse(localStorage.getItem('cti_expense_claims') || '[]');
      const updatedClaims = [newClaim, ...existingClaims];
      localStorage.setItem('cti_expense_claims', JSON.stringify(updatedClaims));
      setExpenseClaims(updatedClaims);
      window.dispatchEvent(new CustomEvent('cti_expenses_updated'));

      setIsExpenseModalOpen(false);
      setExpenseForm(initialExpenseForm);
      alert('Expense reimbursement claim submitted successfully! Bill receipt image has been attached.');
    } catch (err) {
      console.warn('Error submitting expense claim:', err);
      alert('Failed to submit expense claim. Please try again.');
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  const totalClaimedAmt = myClaims.reduce((acc, c) => acc + (c.amount || 0), 0);
  const approvedClaimedAmt = myClaims.filter(c => c.status === 'Approved').reduce((acc, c) => acc + (c.amount || 0), 0);
  const pendingClaimsCount = myClaims.filter(c => c.status === 'Pending').length;

  return (
    <motion.div 
      className="payroll-workspace-container"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* --------------------------------------------------------------------------
          1. HERO HEADER BANNER
         -------------------------------------------------------------------------- */}
      <motion.div className="payroll-hero-banner" variants={itemVariants}>
        <div className="hero-left-content">
          <h1 className="hero-main-title">My Payslips & Compensation</h1>
          <p className="hero-subtext">
            Access monthly itemized salary statements, tax deduction breakdowns, and download official PDF payslips.
          </p>
          <DailyQuoteBanner variant="hero-quote" showBadge={false} />
        </div>

        <div className="hero-right-actions">
          {latestPayslip ? (
            <button className="btn-primary-glow" onClick={() => downloadPayslip(latestPayslip)}>
              <Download size={18} />
              <span>Download Latest Slip ({latestPayslip.month})</span>
            </button>
          ) : (
            <div className="payroll-user-badge">
              <div className="payroll-avatar-circle">
                <Landmark size={20} />
              </div>
              <div className="payroll-badge-info">
                <span className="p-tag">DIRECT TRANSFER</span>
                <span className="p-name">{user?.fullName || user?.name || 'Employee'}</span>
                <span className="p-sub">{user?.designation || 'Software Developer'}</span>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* --------------------------------------------------------------------------
          2. FINANCIAL METRICS GRID (4 EXECUTIVE KPI CARDS)
         -------------------------------------------------------------------------- */}
      <div className="payroll-metrics-grid">
        <motion.div className="payroll-metric-card emerald" variants={itemVariants} whileHover={{ y: -3 }}>
          <div className="metric-ambient-accent emerald"></div>
          <div className="metric-corner-glow emerald"></div>
          <div className="payroll-card-top">
            <div className="metric-label-stack">
              <span className="metric-title">Total Disbursed (YTD)</span>
              <span className="metric-sub-caption">Net salary credited</span>
            </div>
            <div className="metric-icon-wrapper emerald">
              <Landmark size={19} />
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-val">₹{_totalYTDNet.toLocaleString()}</span>
            <span className="metric-pill-code emerald">YTD</span>
          </div>
          <div className="metric-visual-track">
            <div className="metric-visual-fill emerald" style={{ width: _totalYTDNet > 0 ? '100%' : '28%' }}></div>
          </div>
          <span className="metric-micro-tag emerald">
            <CheckCircle2 size={13} /> {_totalYTDNet > 0 ? 'Verified Direct Credits' : 'Disbursement Active'}
          </span>
        </motion.div>

        <motion.div className="payroll-metric-card blue" variants={itemVariants} whileHover={{ y: -3 }}>
          <div className="metric-ambient-accent blue"></div>
          <div className="metric-corner-glow blue"></div>
          <div className="payroll-card-top">
            <div className="metric-label-stack">
              <span className="metric-title">Gross Earnings</span>
              <span className="metric-sub-caption">Basic &amp; allowances</span>
            </div>
            <div className="metric-icon-wrapper blue">
              <TrendingUp size={19} />
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-val">₹{_totalYTDGross.toLocaleString()}</span>
            <span className="metric-pill-code blue">CTC</span>
          </div>
          <div className="metric-visual-track">
            <div className="metric-visual-fill blue" style={{ width: _totalYTDGross > 0 ? '100%' : '28%' }}></div>
          </div>
          <span className="metric-micro-tag blue">
            <Sparkles size={13} /> Standard Pay Scale
          </span>
        </motion.div>

        <motion.div className="payroll-metric-card amber" variants={itemVariants} whileHover={{ y: -3 }}>
          <div className="metric-ambient-accent amber"></div>
          <div className="metric-corner-glow amber"></div>
          <div className="payroll-card-top">
            <div className="metric-label-stack">
              <span className="metric-title">Statutory Deductions</span>
              <span className="metric-sub-caption">PF, PT &amp; TDS withholdings</span>
            </div>
            <div className="metric-icon-wrapper amber">
              <ShieldCheck size={19} />
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-val">₹{_totalYTDDeductions.toLocaleString()}</span>
            <span className="metric-pill-code amber">TAX</span>
          </div>
          <div className="metric-visual-track">
            <div className="metric-visual-fill amber" style={{ width: _totalYTDDeductions > 0 ? '65%' : '22%' }}></div>
          </div>
          <span className="metric-micro-tag amber">
            <ShieldCheck size={13} /> 100% PF &amp; TDS Compliant
          </span>
        </motion.div>

        <motion.div className="payroll-metric-card purple" variants={itemVariants} whileHover={{ y: -3 }}>
          <div className="metric-ambient-accent purple"></div>
          <div className="metric-corner-glow purple"></div>
          <div className="payroll-card-top">
            <div className="metric-label-stack">
              <span className="metric-title">Latest Statement</span>
              <span className="metric-sub-caption">Active payroll cycle</span>
            </div>
            <div className="metric-icon-wrapper purple">
              <FileText size={19} />
            </div>
          </div>
          <div className="metric-value-row">
            <span className="metric-val statement-month">
              {latestPayslip ? latestPayslip.month : new Date().toLocaleString('en', { month: 'long', year: 'numeric' })}
            </span>
          </div>
          <div className="metric-visual-track">
            <div className="metric-visual-fill purple" style={{ width: latestPayslip ? '100%' : '45%' }}></div>
          </div>
          <span className="metric-micro-tag purple">
            <Calendar size={13} /> {latestPayslip ? 'Statement Ready' : 'Current Pay Cycle'}
          </span>
        </motion.div>
      </div>

      {/* --------------------------------------------------------------------------
          3. PAYSLIPS FILTER TOOLBAR
         -------------------------------------------------------------------------- */}
      <motion.div className="payroll-toolbar-card" variants={itemVariants}>
        <div className="payroll-toolbar-left">
          <div className="payroll-search-box">
            <Search size={16} className="search-icon" />
            <input
              type="text"
              placeholder="Search payslips by ID or month..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="payroll-claim-cta-btn"
            onClick={() => setIsExpenseModalOpen(true)}
          >
            <Receipt size={15} />
            <span>Submit Expense Claim</span>
          </button>
        </div>

        <div className="payroll-filter-selects">
          <select className="select-input-glass" value={filterMonth} onChange={(e) => setFilterMonth(e.target.value)}>
            <option value="">All Months</option>
            <option value="January">January</option>
            <option value="February">February</option>
            <option value="March">March</option>
            <option value="April">April</option>
            <option value="May">May</option>
            <option value="June">June</option>
            <option value="July">July</option>
            <option value="August">August</option>
            <option value="September">September</option>
            <option value="October">October</option>
            <option value="November">November</option>
            <option value="December">December</option>
          </select>

          <select className="select-input-glass" value={filterYear} onChange={(e) => setFilterYear(e.target.value)}>
            <option value="">All Years</option>
            <option value="2026">2026</option>
            <option value="2025">2025</option>
            <option value="2024">2024</option>
          </select>
        </div>
      </motion.div>

      {/* --------------------------------------------------------------------------
          4. PAYSLIPS DATA TABLE & RICH EMPTY STATE
         -------------------------------------------------------------------------- */}
      <motion.div className="payroll-table-card" variants={itemVariants}>
        <div className="payroll-section-header">
          <div className="payroll-section-title-wrap">
            <div className="payroll-section-icon cyan">
              <FileText size={17} />
            </div>
            <div>
              <h3 className="payroll-section-heading">Monthly Salary Statements</h3>
              <p className="payroll-section-sub">Verified monthly payslips &amp; direct salary transfer records</p>
            </div>
          </div>
          <span className="payroll-count-pill">
            {filteredPayslips.length} {filteredPayslips.length === 1 ? 'Statement' : 'Statements'}
          </span>
        </div>

        {(!payslips || payslips.length === 0) ? (
          <motion.div
            className="payroll-rich-empty-card"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.35 }}
          >
            <div className="empty-ambient-glow" />
            <div className="empty-icon-ring-glow">
              <CreditCard size={34} className="empty-card-icon" />
            </div>
            <h3 className="empty-title">No Payslips Available Yet</h3>
            <p className="empty-desc">
              Your itemized monthly compensation statements and official PDF payslips will appear here automatically once processed by HR &amp; accounts.
            </p>
          </motion.div>
        ) : filteredPayslips.length === 0 ? (
          <div className="payroll-empty-state">
            <p>No payslips found matching your search parameters.</p>
            <button className="btn-outline-glass" onClick={() => { setSearchTerm(''); setFilterMonth(''); setFilterYear(''); }}>Reset Filters</button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="payroll-data-table">
              <thead>
                <tr>
                  <th>Payslip ID</th>
                  <th>Month &amp; Period</th>
                  <th>Basic Salary</th>
                  <th>Gross Salary</th>
                  <th>Deductions</th>
                  <th>Net Payable</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence>
                  {filteredPayslips.map(ps => (
                    <motion.tr
                      key={ps._id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      <td>
                        <span className="payslip-code-badge">{ps.payslipId}</span>
                      </td>
                      <td>
                        <span className="month-text">{ps.month}</span>
                      </td>
                      <td>₹{(ps.basicSalary || 0).toLocaleString()}</td>
                      <td>₹{(ps.grossSalary || 0).toLocaleString()}</td>
                      <td style={{ color: '#f87171' }}>- ₹{(ps.deductions || 0).toLocaleString()}</td>
                      <td>
                        <span className="net-salary-highlight">₹{(ps.netPayable || 0).toLocaleString()}</span>
                      </td>
                      <td>
                        <StatusBadge status={ps.status || 'Paid'} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="actions-cell-row">
                          <button className="action-btn-glass" title="View Detailed Breakup" onClick={() => viewPayslip(ps)}>
                            <FileText size={14} />
                            <span>View</span>
                          </button>
                          <button className="action-btn-glass" title="Download PDF" onClick={() => initiateDownloadConfirm(ps)}>
                            <Download size={14} />
                          </button>
                        </div>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* --------------------------------------------------------------------------
          4.5 EXPENSE REIMBURSEMENT CLAIMS & BILL SUBMISSION
         -------------------------------------------------------------------------- */}
      <motion.div className="payroll-table-card" variants={itemVariants}>
        <div className="payroll-section-header">
          <div className="payroll-section-title-wrap">
            <div className="payroll-section-icon indigo">
              <Receipt size={17} />
            </div>
            <div>
              <h3 className="payroll-section-heading">Expense Reimbursement Claims &amp; Bills</h3>
              <p className="payroll-section-sub">
                Official expense bills, travel allowances, or receipts submitted for HR reimbursement approval.
              </p>
            </div>
          </div>

          <div className="expense-summary-strip">
            <span>Total Claimed: <strong className="exp-val-blue">₹{totalClaimedAmt.toLocaleString()}</strong></span>
            <span className="exp-divider">|</span>
            <span>Approved: <strong className="exp-val-green">₹{approvedClaimedAmt.toLocaleString()}</strong></span>
            {pendingClaimsCount > 0 && (
              <>
                <span className="exp-divider">|</span>
                <span className="exp-val-amber">{pendingClaimsCount} Pending</span>
              </>
            )}
          </div>
        </div>

        {myClaims.length === 0 ? (
          <div className="payroll-empty-state">
            <div className="empty-icon-ring-glow small">
              <Receipt size={26} />
            </div>
            <h4 className="empty-sub-title">No Expense Claims Submitted</h4>
            <p className="empty-sub-desc">
              Have you incurred any work-related travel, client hospitality, software or internet expenses? Use the Submit Expense Claim button above to upload bills.
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="payroll-data-table">
              <thead>
                <tr>
                  <th>Bill / Ref No</th>
                  <th>Expense Date</th>
                  <th>Category</th>
                  <th>Amount (₹)</th>
                  <th>Bill Receipt Copy</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                <AnimatePresence>
                  {myClaims.map(claim => (
                    <motion.tr
                      key={claim._id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                    >
                      <td>
                        <span className="payslip-code-badge">
                          {claim.billNumber || claim._id?.slice(-8) || 'BILL-REF'}
                        </span>
                      </td>
                      <td>
                        <span className="month-text">{formatDate(claim.expenseDate)}</span>
                      </td>
                      <td>
                        <span className="expense-cat-pill">
                          {claim.category}
                        </span>
                      </td>
                      <td>
                        <span className="net-salary-highlight">
                          ₹{(claim.amount || 0).toLocaleString()}
                        </span>
                      </td>
                      <td>
                        {claim.billReceiptImage ? (
                          <button
                            type="button"
                            onClick={() => setSelectedExpenseDetail(claim)}
                            className="receipt-chip-btn"
                            title="Click to view uploaded bill receipt"
                          >
                            <img
                              src={claim.billReceiptImage}
                              alt="Receipt"
                              className="receipt-chip-thumb"
                            />
                            <span>{claim.billFileName || 'View Bill'}</span>
                          </button>
                        ) : (
                          <span className="payroll-muted-dash">No Bill Attached</span>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={claim.status || 'Pending'} />
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button
                          type="button"
                          onClick={() => setSelectedExpenseDetail(claim)}
                          className="action-btn-glass"
                        >
                          <Eye size={14} />
                          <span>View</span>
                        </button>
                      </td>
                    </motion.tr>
                  ))}
                </AnimatePresence>
              </tbody>
            </table>
          </div>
        )}
      </motion.div>

      {/* --------------------------------------------------------------------------
          5. DETAILED PAYSLIP BREAKDOWN MODAL
         -------------------------------------------------------------------------- */}
      {selectedPayslip && (
        <Modal 
          isOpen={isModalOpen} 
          onClose={() => setIsModalOpen(false)} 
          title={`Salary Statement • ${selectedPayslip.month}`}
        >
          <div className="doc-payslip-breakdown">
            {/* Header Header Info */}
            <div className="payslip-doc-header">
              <div>
                <h3 className="company-title">CodeThrive Infotech</h3>
                <p className="company-sub">Official Salary Statement • {selectedPayslip.month}</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <StatusBadge status={selectedPayslip.status} />
                <span className="doc-id-pill">ID: {selectedPayslip.payslipId}</span>
              </div>
            </div>

            {/* Employee Meta Grid */}
            <div className="employee-meta-grid">
              <div className="meta-col">
                <span className="m-label">Employee Name</span>
                <span className="m-val">{user?.name || 'Kirubakaran'}</span>
              </div>
              <div className="meta-col">
                <span className="m-label">Employee ID</span>
                <span className="m-val">{user?.employeeId || 'EMP-1002'}</span>
              </div>
              <div className="meta-col">
                <span className="m-label">Designation</span>
                <span className="m-val">{user?.designation || 'Software Engineer'}</span>
              </div>
              <div className="meta-col">
                <span className="m-label">Pay Period</span>
                <span className="m-val">{selectedPayslip.month}</span>
              </div>
            </div>

            {/* Earnings vs Deductions Breakdown Grid */}
            <div className="earnings-deductions-grid">
              {/* Earnings Column */}
              <div className="breakdown-card-col">
                <h4 className="col-header-title green">Earnings</h4>
                <div className="line-item-row">
                  <span>Basic Salary</span>
                  <span>₹{(selectedPayslip.basicSalary || 0).toLocaleString()}</span>
                </div>
                <div className="line-item-row">
                  <span>House Rent Allowance (HRA)</span>
                  <span>₹{(selectedPayslip.allowanceDetails?.hra || 12000).toLocaleString()}</span>
                </div>
                <div className="line-item-row">
                  <span>Conveyance / Travel Allowance</span>
                  <span>₹{(selectedPayslip.allowanceDetails?.travel || 3500).toLocaleString()}</span>
                </div>
                <div className="line-item-row">
                  <span>Medical Allowance</span>
                  <span>₹{(selectedPayslip.allowanceDetails?.medical || 2500).toLocaleString()}</span>
                </div>
                <div className="line-item-row">
                  <span>Special Allowances</span>
                  <span>₹{(selectedPayslip.allowanceDetails?.other || 2000).toLocaleString()}</span>
                </div>
                <div className="line-item-row total-row green">
                  <span>Gross Earnings</span>
                  <span>₹{(selectedPayslip.grossSalary || 0).toLocaleString()}</span>
                </div>
              </div>

              {/* Deductions Column */}
              <div className="breakdown-card-col">
                <h4 className="col-header-title red">Deductions</h4>
                <div className="line-item-row">
                  <span>Provident Fund (PF)</span>
                  <span>₹{(selectedPayslip.deductionDetails?.pf || 3200).toLocaleString()}</span>
                </div>
                <div className="line-item-row">
                  <span>Employee State Insurance (ESI)</span>
                  <span>₹{(selectedPayslip.deductionDetails?.esi || 0).toLocaleString()}</span>
                </div>
                <div className="line-item-row">
                  <span>Professional Tax</span>
                  <span>₹{(selectedPayslip.deductionDetails?.professionalTax || 200).toLocaleString()}</span>
                </div>
                <div className="line-item-row">
                  <span>Income Tax / TDS</span>
                  <span>₹{(selectedPayslip.deductionDetails?.incomeTax || 2800).toLocaleString()}</span>
                </div>
                <div className="line-item-row total-row red">
                  <span>Total Deductions</span>
                  <span>₹{(selectedPayslip.deductions || 0).toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Net Salary Payable Banner */}
            <div className="net-payable-banner">
              <div>
                <span className="net-label">Net Salary Payable</span>
                <span className="net-sub">Direct Credited to Salary Account</span>
              </div>
              <span className="net-amount">₹{(selectedPayslip.netPayable || 0).toLocaleString()}</span>
            </div>

            {/* Employee Bank Account Details */}
            <div style={{
              background: 'linear-gradient(135deg, rgba(15, 23, 42, 0.75), rgba(30, 41, 59, 0.6))',
              borderRadius: '14px',
              padding: '1.1rem 1.4rem',
              border: '1px solid rgba(59, 130, 246, 0.25)',
              marginTop: '1.2rem',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.8rem'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#60a5fa', fontWeight: 700, fontSize: '0.88rem' }}>
                <Landmark size={18} />
                <span>Salary Disbursement Bank Account Details</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.9rem', fontSize: '0.82rem' }}>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block', fontSize: '0.74rem', textTransform: 'uppercase' }}>Operating Bank</span>
                  <strong style={{ color: '#fff', fontSize: '0.9rem' }}>
                    {selectedPayslip.employeeInfo?.bankName || selectedPayslip.employee?.bankName || employeeProfile?.bankName || 'CodeThrive Salary Account'}
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block', fontSize: '0.74rem', textTransform: 'uppercase' }}>Bank Account Number</span>
                  <strong style={{ color: '#38bdf8', fontSize: '0.9rem', fontFamily: 'monospace' }}>
                    {selectedPayslip.employeeInfo?.bankAcNo || selectedPayslip.employee?.accountNumber || employeeProfile?.accountNumber || 'Not Provided'}
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block', fontSize: '0.74rem', textTransform: 'uppercase' }}>IFSC Code</span>
                  <strong style={{ color: '#34d399', fontSize: '0.9rem', fontFamily: 'monospace' }}>
                    {selectedPayslip.employeeInfo?.ifscCode || selectedPayslip.employee?.ifscCode || employeeProfile?.ifscCode || 'Not Provided'}
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#94a3b8', display: 'block', fontSize: '0.74rem', textTransform: 'uppercase' }}>Account Holder</span>
                  <strong style={{ color: '#fff', fontSize: '0.9rem' }}>
                    {selectedPayslip.employeeInfo?.accountHolderName || selectedPayslip.employee?.bankAccountHolderName || selectedPayslip.employee?.fullName || employeeProfile?.bankAccountHolderName || employeeProfile?.fullName || user?.fullName || 'Employee'}
                  </strong>
                </div>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="modal-actions-footer">
              <button className="btn-outline-glass" onClick={() => setIsModalOpen(false)}>
                Close
              </button>
              
              <button className="btn-primary-glow" onClick={() => initiateDownloadConfirm(selectedPayslip)} title="Confirm Date & Download PDF">
                <Download size={16} /> Download Official PDF
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* --------------------------------------------------------------------------
          6. PAYSLIP DATE CONFIRMATION MODAL
         -------------------------------------------------------------------------- */}
      {downloadTargetPayslip && (
        <Modal
          isOpen={downloadModalOpen}
          onClose={() => setDownloadModalOpen(false)}
          title="Confirm Pay Period & Download"
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.2rem', padding: '0.4rem 0' }}>
            <div style={{ background: 'rgba(59, 130, 246, 0.1)', border: '1px solid rgba(59, 130, 246, 0.25)', padding: '0.8rem 1rem', borderRadius: '12px', fontSize: '0.85rem', color: '#93c5fd', display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <Calendar size={18} color="#60a5fa" />
              <span>Confirm your salary pay period and statement issue date before downloading.</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
              <div className="form-group">
                <label style={{ fontSize: '0.825rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>
                  Pay Period / Month:
                </label>
                <input 
                  type="text" 
                  className="input-field"
                  value={confirmedMonth} 
                  onChange={e => setConfirmedMonth(e.target.value)}
                  placeholder=""
                />
              </div>

              <div className="form-group">
                <label style={{ fontSize: '0.825rem', color: '#94a3b8', marginBottom: '0.4rem', display: 'block' }}>
                  Statement Issue Date:
                </label>
                <DateInput 
                  className="input-field"
                  value={confirmedDate} 
                  onChange={e => setConfirmedDate(e.target.value)} 
                />
              </div>
            </div>

            <div style={{ background: 'rgba(255, 255, 255, 0.03)', border: '1px solid rgba(255, 255, 255, 0.08)', borderRadius: '10px', padding: '0.75rem 1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.85rem' }}>
              <div>
                <span style={{ color: '#94a3b8', display: 'block', fontSize: '0.75rem' }}>Payslip ID</span>
                <strong style={{ color: '#f8fafc' }}>{downloadTargetPayslip.payslipId || 'PAY-2026'}</strong>
              </div>
              <div>
                <span style={{ color: '#94a3b8', display: 'block', fontSize: '0.75rem' }}>Net Amount</span>
                <strong style={{ color: '#34d399' }}>₹{(downloadTargetPayslip.netPayable || 0).toLocaleString()}</strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
              <button 
                type="button" 
                className="btn-outline-glass" 
                onClick={() => setDownloadModalOpen(false)}
                disabled={isDownloading}
              >
                Cancel
              </button>
              <button 
                type="button" 
                className="btn-primary-glow"
                onClick={() => downloadPayslip(downloadTargetPayslip, confirmedMonth, confirmedDate)}
                disabled={isDownloading}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
              >
                <Download size={16} />
                {isDownloading ? 'Generating...' : 'Confirm & Download PDF'}
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Submit Expense Claim Modal */}
      {isExpenseModalOpen && (
        <Modal
          isOpen={isExpenseModalOpen}
          onClose={() => setIsExpenseModalOpen(false)}
          maxWidth="560px"
          title={
            <span className="payroll-modal-title">
              <span className="payroll-modal-icon">
                <Receipt size={16} />
              </span>
              <span>Submit Expense Claim &amp; Bill</span>
            </span>
          }
        >
          <form onSubmit={handleExpenseSubmit} className="exec-modal-form">
            <div className="form-grid-2-pro">
              <div>
                <label className="form-label-pro">Expense Category *</label>
                <select
                  className="input-field-pro"
                  required
                  value={expenseForm.category}
                  onChange={e => setExpenseForm({ ...expenseForm, category: e.target.value })}
                >
                  <option value="Travel & Conveyance">Travel &amp; Conveyance</option>
                  <option value="Client Meeting & Hospitality">Client Meeting &amp; Hospitality</option>
                  <option value="Food & Dining">Food &amp; Dining</option>
                  <option value="Internet & Telephone">Internet &amp; Telephone</option>
                  <option value="Software & Cloud Subscriptions">Software &amp; Cloud Subscriptions</option>
                  <option value="Office Supplies & Stationery">Office Supplies &amp; Stationery</option>
                  <option value="Medical & Health">Medical &amp; Health</option>
                  <option value="Other Expenses">Other Expenses</option>
                </select>
              </div>

              <div>
                <label className="form-label-pro">Expense Date *</label>
                <DateInput
                  className="input-field-pro"
                  required
                  value={expenseForm.expenseDate}
                  onChange={e => setExpenseForm({ ...expenseForm, expenseDate: e.target.value })}
                />
              </div>
            </div>

            {expenseForm.category === 'Other Expenses' && (
              <div>
                <label className="form-label-pro">Specify Other Expense Name *</label>
                <input
                  type="text"
                  className="input-field-pro"
                  required
                  placeholder="e.g. Server Hardware, Laptop Repair, Courier Charges..."
                  value={expenseForm.customCategory}
                  onChange={e => setExpenseForm({ ...expenseForm, customCategory: e.target.value })}
                />
              </div>
            )}

            <div>
              <label className="form-label-pro">Claim Amount (₹) *</label>
              <input
                type="number"
                className="input-field-pro"
                step="0.01"
                min="1"
                required
                placeholder="e.g. 1500"
                value={expenseForm.amount}
                onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })}
              />
            </div>

            <div>
              <label className="form-label-pro">Bill / Receipt Image Copy *</label>
              {!expenseForm.billReceiptImage ? (
                <label className="payroll-upload-dropzone">
                  <div className="payroll-upload-icon">
                    <Image size={22} />
                  </div>
                  <div className="payroll-upload-copy">
                    <strong>Click to Browse or Upload Bill Image</strong>
                    <span>Supports PNG, JPG, JPEG, WebP, PDF (Max 10MB)</span>
                  </div>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    onChange={handleBillFileUpload}
                    style={{ display: 'none' }}
                    required
                  />
                </label>
              ) : (
                <div className="payroll-upload-attached">
                  <div className="payroll-upload-preview">
                    {expenseForm.billReceiptImage.startsWith('data:image') ? (
                      <img src={expenseForm.billReceiptImage} alt="Receipt" className="payroll-upload-thumb" />
                    ) : (
                      <div className="payroll-upload-thumb pdf">
                        <FileText size={20} />
                      </div>
                    )}
                    <div className="payroll-upload-meta">
                      <strong>Bill Attached Successfully</strong>
                      <span>{expenseForm.billFileName || 'Receipt Image'}</span>
                    </div>
                  </div>
                  <div className="payroll-upload-actions">
                    <label className="action-btn-glass" style={{ cursor: 'pointer' }}>
                      Change
                      <input type="file" accept="image/*,application/pdf" onChange={handleBillFileUpload} style={{ display: 'none' }} />
                    </label>
                    <button
                      type="button"
                      className="payroll-remove-file-btn"
                      onClick={() => setExpenseForm(prev => ({ ...prev, billReceiptImage: '', billFileName: '' }))}
                    >
                      <Trash2 size={13} />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="modal-actions-footer">
              <button
                type="button"
                className="btn-outline-glass"
                onClick={() => setIsExpenseModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmittingExpense}
                className="btn-primary-glow"
              >
                <span>{isSubmittingExpense ? 'Submitting...' : 'Submit Claim'}</span>
              </button>
            </div>
          </form>
        </Modal>
      )}

      {/* Expense Detail Popup Modal */}
      <Modal
        isOpen={Boolean(selectedExpenseDetail)}
        onClose={() => setSelectedExpenseDetail(null)}
        maxWidth="500px"
        title={
          <span className="payroll-modal-title">
            <span className="payroll-modal-icon">
              <Receipt size={16} />
            </span>
            <span>Expense Claim Details</span>
          </span>
        }
      >
        {selectedExpenseDetail && (
          <div className="exec-modal-form">
            <div className="form-grid-2-pro">
              <div className="expense-detail-kpi">
                <span className="form-label-pro">Amount</span>
                <strong className="net-salary-highlight" style={{ fontSize: '1.15rem' }}>
                  ₹{(selectedExpenseDetail.amount || 0).toLocaleString()}
                </strong>
              </div>
              <div className="expense-detail-kpi">
                <span className="form-label-pro">Category</span>
                <strong style={{ fontSize: '0.9rem', color: '#38bdf8' }}>{selectedExpenseDetail.category}</strong>
              </div>
              <div className="expense-detail-kpi">
                <span className="form-label-pro">Bill / Ref No</span>
                <strong style={{ fontSize: '0.88rem', color: '#e2e8f0' }}>
                  {selectedExpenseDetail.billNumber || selectedExpenseDetail._id}
                </strong>
              </div>
              <div className="expense-detail-kpi">
                <span className="form-label-pro">Status</span>
                <div><StatusBadge status={selectedExpenseDetail.status || 'Pending'} /></div>
              </div>
            </div>

            {selectedExpenseDetail.billReceiptImage && (
              <div className="expense-receipt-viewer">
                <div className="expense-receipt-head">
                  <span>Attached Bill Receipt Copy</span>
                  <a
                    href={selectedExpenseDetail.billReceiptImage}
                    target="_blank"
                    rel="noreferrer"
                    download={selectedExpenseDetail.billFileName || 'Receipt.png'}
                    className="expense-receipt-dl"
                  >
                    <Download size={13} /> Open Full View
                  </a>
                </div>
                <div className="expense-receipt-frame">
                  <img src={selectedExpenseDetail.billReceiptImage} alt="Receipt Copy" />
                </div>
              </div>
            )}

            {selectedExpenseDetail.description && (
              <div className="expense-detail-kpi">
                <span className="form-label-pro">Notes / Remarks</span>
                <p style={{ margin: 0, color: '#e2e8f0', fontSize: '0.86rem', lineHeight: 1.5 }}>
                  {selectedExpenseDetail.description}
                </p>
              </div>
            )}

            <div className="modal-actions-footer">
              <button
                type="button"
                onClick={() => setSelectedExpenseDetail(null)}
                className="btn-primary-glow"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>

    </motion.div>
  );
};

export default Payroll;
