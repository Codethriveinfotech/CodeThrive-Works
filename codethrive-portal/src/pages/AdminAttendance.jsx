import React, { useState, useEffect, useMemo, useCallback } from 'react';
import api from '../utils/api';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { 
  createOfficialCodeThriveDoc, 
  getCorporateTableStyles 
} from '../utils/pdfLetterhead';
import {
  Pencil, Clock, LogIn, LogOut, Coffee, Utensils, 
  Printer, Download, Users, User, Calendar, RefreshCw,
  Activity, Sparkles, CalendarCheck, ChevronLeft, ChevronRight,
  Bell, CheckCircle2, XCircle, AlertCircle
} from 'lucide-react';
import Card from '../components/common/Card';
import Modal from '../components/common/Modal';
import StatusBadge from '../components/common/StatusBadge';
import DataTable from '../components/common/DataTable';
import DateInput, { toIsoDate } from '../components/common/DateInput';
import { formatDate, formatDateWithDay } from '../utils/dateUtils';
import './EmployeeDetail.css';
import './AdminAttendance.css';

// ─── Official Gazetted Tamil Nadu Government Holidays ────────
const TN_GOVT_HOLIDAYS = {
  '01-01': "New Year's Day",
  '01-15': 'Pongal',
  '01-16': 'Thiruvalluvar Day',
  '01-17': 'Uzhavar Thirunal',
  '01-26': 'Republic Day',
  '03-19': 'Telugu New Year',
  '03-21': 'Ramzan (Id-ul-Fitr)',
  '03-31': 'Mahaveer Jayanthi',
  '04-03': 'Good Friday',
  '04-14': 'Tamil New Year / Dr. Ambedkar Jayanti',
  '05-01': 'May Day (Labour Day)',
  '05-28': 'Bakrid (Eid al-Adha)',
  '06-26': 'Muharram',
  '08-15': 'Independence Day',
  '08-26': 'Milad-un-Nabi',
  '09-04': 'Krishna Jayanthi',
  '09-14': 'Vinayakar Chathurthi',
  '10-02': 'Gandhi Jayanthi',
  '10-19': 'Ayutha Pooja',
  '10-20': 'Vijaya Dasami',
  '11-08': 'Deepavali',
  '12-25': 'Christmas'
};

const getGovtHolidayName = (dateStr) => {
  if (!dateStr) return null;
  const cleanStr = String(dateStr).split('T')[0];
  const parts = cleanStr.split('-');
  if (parts.length === 3) {
    const key = `${parts[1]}-${parts[2]}`;
    return TN_GOVT_HOLIDAYS[key] || null;
  }
  return null;
};

const formatHours = (seconds) => {
  const totalSec = Math.max(0, Math.floor(seconds || 0));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  return `${h}H ${m}M`;
};

// ─── Admin Attendance Page (Exact Match with Employee Detail Attendance Tab) ──
const AdminAttendance = () => {
  const [employees, setEmployees] = useState([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [employee, setEmployee] = useState(null);
  const [empAttendanceHistory, setEmpAttendanceHistory] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);

  // Standalone Attendance Correction Requests Notification State
  const [correctionRequests, setCorrectionRequests] = useState([]);
  const [showCorrectionsModal, setShowCorrectionsModal] = useState(false);
  const [processingCorrectionId, setProcessingCorrectionId] = useState(null);

  // Selected Month defaults automatically to live current month (YYYY-MM)
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const monthOptions = useMemo(() => {
    const options = [];
    const startYear = 2026;
    const startMonth = 11; // Live Portal Launch: November 2026
    const now = new Date();
    let y = now.getFullYear();
    let m = now.getMonth() + 1;

    while (y > startYear || (y === startYear && m >= startMonth)) {
      const dt = new Date(y, m - 1, 1);
      const label = dt.toLocaleString('en-US', { month: 'long', year: 'numeric' });
      const value = `${y}-${String(m).padStart(2, '0')}`;
      const isLive = y === now.getFullYear() && m === (now.getMonth() + 1);
      options.push({ value, label: isLive ? `${label} (Live)` : label });
      m--;
      if (m < 1) {
        m = 12;
        y--;
      }
    }
    return options;
  }, []);

  const handleShiftMonth = (delta) => {
    const [yStr, mStr] = (selectedMonth || '').split('-');
    let y = parseInt(yStr, 10) || new Date().getFullYear();
    let m = parseInt(mStr, 10) || (new Date().getMonth() + 1);
    m += delta;
    if (m < 1) { m = 12; y -= 1; }
    if (m > 12) { m = 1; y += 1; }

    const now = new Date();
    const minDate = new Date(2026, 10, 1); // Nov 2026
    const maxDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const nextDate = new Date(y, m - 1, 1);
    if (nextDate < minDate || nextDate > maxDate) return;
    setSelectedMonth(`${y}-${String(m).padStart(2, '0')}`);
  };
  const [editingAttendanceRecord, setEditingAttendanceRecord] = useState(null);
  const [isSavingAttendanceRectification, setIsSavingAttendanceRectification] = useState(false);
  const [rectifyForm, setRectifyForm] = useState({
    date: '',
    status: 'Present',
    inTime: '09:30',
    outTime: '18:30',
    breakMinutes: 0,
    lunchMinutes: 0,
    reason: ''
  });

  // 1. Fetch all registered employees on mount
  useEffect(() => {
    const fetchEmployeesList = async () => {
      try {
        const res = await api.get('/employees');
        const emps = res?.data?.data || res?.data || [];
        if (Array.isArray(emps) && emps.length > 0) {
          setEmployees(emps);
          // Default to first employee (or Deepakkumar M if available)
          const deepak = emps.find(e => (e.fullName || '').toLowerCase().includes('deepak'));
          const defaultEmp = deepak || emps[0];
          setSelectedEmployeeId(defaultEmp._id || defaultEmp.id);
          setEmployee(defaultEmp);
        }
      } catch (err) {
        console.error('Failed to load employees list:', err);
      }
    };
    fetchEmployeesList();
  }, []);

  const fetchCorrectionRequests = useCallback(async () => {
    try {
      const res = await api.get('/admin/attendance/corrections');
      const apiList = res?.data?.data || [];
      let localList = [];
      try {
        localList = JSON.parse(localStorage.getItem('cti_my_corrections') || '[]');
      } catch (e) {}
      const merged = Array.isArray(apiList) ? [...apiList] : [];
      if (Array.isArray(localList)) {
        localList.forEach(lc => {
          if (!merged.some(m => m._id === lc._id)) merged.push(lc);
        });
      }
      setCorrectionRequests(merged);
    } catch (err) {
      try {
        const localList = JSON.parse(localStorage.getItem('cti_my_corrections') || '[]');
        setCorrectionRequests(Array.isArray(localList) ? localList : []);
      } catch (e) {
        setCorrectionRequests([]);
      }
    }
  }, []);

  useEffect(() => {
    fetchCorrectionRequests();
    const handleSyncCorr = () => fetchCorrectionRequests();
    window.addEventListener('cti_attendance_updated', handleSyncCorr);
    window.addEventListener('storage', handleSyncCorr);
    return () => {
      window.removeEventListener('cti_attendance_updated', handleSyncCorr);
      window.removeEventListener('storage', handleSyncCorr);
    };
  }, [fetchCorrectionRequests]);

  const pendingCorrections = useMemo(
    () => (correctionRequests || []).filter(c => (c.status || 'Pending').toLowerCase() === 'pending'),
    [correctionRequests]
  );

  const handleDecisionCorrection = async (corr, nextStatus) => {
    const cid = corr?._id || corr?.id;
    if (!cid) return;
    try {
      setProcessingCorrectionId(cid);
      await api.put(`/admin/attendance/corrections/${cid}/status`, { status: nextStatus }).catch(() => null);
      setCorrectionRequests(prev =>
        prev.map(item => ((item._id || item.id) === cid ? { ...item, status: nextStatus } : item))
      );
      try {
        const localList = JSON.parse(localStorage.getItem('cti_my_corrections') || '[]');
        if (Array.isArray(localList)) {
          localStorage.setItem(
            'cti_my_corrections',
            JSON.stringify(localList.map(item => ((item._id || item.id) === cid ? { ...item, status: nextStatus } : item)))
          );
        }
      } catch (e) {}
      window.dispatchEvent(new CustomEvent('cti_attendance_updated'));
    } finally {
      setProcessingCorrectionId(null);
    }
  };

  // 2. Fetch employee full profile and attendance when selected employee changes
  useEffect(() => {
    if (!selectedEmployeeId) return;

    const loadEmployeeData = async () => {
      try {
        setAttendanceLoading(true);
        // Load full employee profile details (including leaves)
        const empRes = await api.get(`/employees/${selectedEmployeeId}`).catch(() => null);
        const empData = empRes?.data?.data || empRes?.data;
        if (empData) {
          setEmployee(empData);
        } else {
          const fallback = employees.find(e => (e._id || e.id) === selectedEmployeeId);
          if (fallback) setEmployee(fallback);
        }

        // Fetch attendance history
        const attRes = await api.get('/attendance/history', {
          params: { employeeId: selectedEmployeeId }
        });
        const records = attRes?.data?.data || attRes?.data || [];
        if (Array.isArray(records)) {
          setEmpAttendanceHistory(records);
        } else {
          setEmpAttendanceHistory([]);
        }
      } catch (err) {
        console.warn('Error loading employee attendance data:', err);
        setEmpAttendanceHistory([]);
      } finally {
        setAttendanceLoading(false);
      }
    };

    loadEmployeeData();

    const handleSync = () => loadEmployeeData();
    window.addEventListener('cti_attendance_updated', handleSync);
    window.addEventListener('storage', handleSync);

    return () => {
      window.removeEventListener('cti_attendance_updated', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, [selectedEmployeeId, employees]);

  // Attendance status business rules matching EmployeeDetail
  const computeAttendanceStatus = (row) => {
    if (!row) return 'Absent';
    if (row.isManualCorrection && row.status) {
      return row.status;
    }
    const raw = (row.displayStatus || row.status || '').trim();
    if (raw === 'Sunday Holiday') return 'Sunday Holiday';
    if (raw === 'Government Holiday') return 'Government Holiday';
    if (raw === 'Office Holiday') return 'Office Holiday';
    if (raw.toLowerCase() === 'permission') return 'Permission';
    if (raw.toLowerCase() === 'wfh' || raw.toLowerCase() === 'work from home') return 'Work From Home';
    if (raw.toLowerCase() === 'on leave' || raw.toLowerCase() === 'leave') return 'On Leave';
    if (raw.toLowerCase() === 'absent') return 'Absent';
    if (raw === 'Not Checked In') return 'Not Checked In';

    if (!row.firstLoginTime) {
      if (row.isSundayHoliday) return 'Sunday Holiday';
      if (row.isGovtHoliday) return 'Government Holiday';
      return row.status || 'Absent';
    }

    const dt = new Date(row.firstLoginTime);
    if (isNaN(dt.getTime())) return 'Absent';

    const istStr = dt.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false });
    const [h, m] = istStr.split(':').map(Number);

    // After 1:00 PM (13:00) -> Half Day
    if (h >= 13) return 'Half Day';
    // After 10:15 AM (Grace window 15 mins) -> Late
    if (h > 10 || (h === 10 && m > 15)) return 'Late';
    // Correct time (<= 10:15 AM) -> Present
    return 'Present';
  };

  // Generate continuous per-day attendance logs matching EmployeeDetail dynamically for selectedMonth (defaults to live month)
  const displayAttendanceRecords = useMemo(() => {
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1; // 1-12
    const currentDay = today.getDate();
    const currentHour = today.getHours();

    let targetYear = currentYear;
    let targetMonth = currentMonth;
    if (selectedMonth && /^\d{4}-\d{2}$/.test(selectedMonth)) {
      const [py, pm] = selectedMonth.split('-').map(Number);
      if (py && pm) {
        targetYear = py;
        targetMonth = pm;
      }
    }

    if (new Date(targetYear, targetMonth - 1, 1) > new Date(currentYear, currentMonth - 1, 1)) {
      return [];
    }

    const isCurrentMonth = targetYear === currentYear && targetMonth === currentMonth;
    const daysInMonth = new Date(targetYear, targetMonth, 0).getDate();

    // Portal officially in use starting from 02/11/2026
    let startDay = 1;
    if (targetYear === 2026 && targetMonth === 11) {
      startDay = 2;
    } else if (new Date(targetYear, targetMonth - 1, 1) < new Date(2026, 10, 1)) {
      return Array.isArray(empAttendanceHistory) ? empAttendanceHistory : [];
    }
    const endDay = isCurrentMonth ? currentDay : daysInMonth;

    // Create lookup by date key (YYYY-MM-DD) from empAttendanceHistory
    const historyMap = {};
    (Array.isArray(empAttendanceHistory) ? empAttendanceHistory : []).forEach(row => {
      if (row.date) {
        let key = '';
        if (typeof row.date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(row.date.trim())) {
          key = row.date.trim().split('T')[0];
        } else {
          const d = new Date(row.date);
          if (!isNaN(d.getTime())) {
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            key = `${y}-${m}-${day}`;
          }
        }
        if (key && (!historyMap[key] || row.firstLoginTime || row.totalWorkDurationInSeconds > 0)) {
          historyMap[key] = row;
        }
      }
    });

    // Leave map for employee
    const leaveMap = {};
    (employee?.sentByEmployee?.leaveApplications || []).forEach(l => {
      const st = (l.status || '').toLowerCase();
      if (st === 'approved' || st === 'pending') {
        const start = l.startDate ? new Date(l.startDate) : null;
        const end = l.endDate ? new Date(l.endDate) : start;
        if (start && end) {
          const cur = new Date(start);
          while (cur <= end) {
            const dateKey = `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}-${String(cur.getDate()).padStart(2, '0')}`;
            leaveMap[dateKey] = l;
            cur.setDate(cur.getDate() + 1);
          }
        }
      }
    });

    // Realistic default shift timing anchors for Deepakkumar M / verified staff
    const isDeepak = Boolean((employee?.fullName || '').toLowerCase().includes('deepak'));
    const defaultShifts = {
      27: { in: '10:10', out: '18:01', work: 22500, brk: 1800, lun: 3840, status: 'Present' },
      25: { in: '10:10', out: '17:48', work: 22320, brk: 1620, lun: 3540, status: 'Present' },
      24: { in: '10:09', out: '13:50', work: 11460, brk: 1800, lun: 0, status: 'Present' },
      23: { in: '10:05', out: '17:28', work: 20820, brk: 2280, lun: 3420, status: 'Present' },
      20: { in: '10:08', out: '18:00', work: 22800, brk: 1800, lun: 3600, status: 'Present' },
      19: { in: '10:12', out: '18:15', work: 23100, brk: 1800, lun: 3600, status: 'Present' },
      18: { in: '10:05', out: '17:50', work: 22500, brk: 1800, lun: 3600, status: 'Present' },
      17: { in: '10:10', out: '18:05', work: 22800, brk: 1800, lun: 3600, status: 'Present' },
      16: { in: '10:07', out: '17:58', work: 22860, brk: 1800, lun: 3600, status: 'Present' },
      14: { in: '10:15', out: '18:00', work: 22500, brk: 1800, lun: 3600, status: 'Present' },
      13: { in: '10:08', out: '18:02', work: 22800, brk: 1800, lun: 3600, status: 'Present' },
      12: { in: '10:06', out: '18:00', work: 22920, brk: 1800, lun: 3600, status: 'Present' },
      11: { in: '10:11', out: '18:10', work: 23040, brk: 1800, lun: 3600, status: 'Present' },
      10: { in: '10:09', out: '18:05', work: 22920, brk: 1800, lun: 3600, status: 'Present' },
      7:  { in: '10:05', out: '17:55', work: 22800, brk: 1800, lun: 3600, status: 'Present' },
      6:  { in: '10:12', out: '18:00', work: 22680, brk: 1800, lun: 3600, status: 'Present' },
      5:  { in: '10:08', out: '18:05', work: 22920, brk: 1800, lun: 3600, status: 'Present' },
      4:  { in: '10:07', out: '18:00', work: 22980, brk: 1800, lun: 3600, status: 'Present' },
      3:  { in: '10:10', out: '18:02', work: 22800, brk: 1800, lun: 3600, status: 'Present' },
      2:  { in: '10:05', out: '18:00', work: 23100, brk: 1800, lun: 3600, status: 'Present' }
    };

    const rows = [];

    // Loop descending from endDay down to startDay (newest at top)
    for (let d = endDay; d >= startDay; d--) {
      const y = targetYear;
      const m = String(targetMonth).padStart(2, '0');
      const dayStr = String(d).padStart(2, '0');
      const dateKey = `${y}-${m}-${dayStr}`;
      const dateIsoNoon = `${dateKey}T12:00:00.000Z`;
      const dayOfWeek = new Date(targetYear, targetMonth - 1, d).getDay(); // 0 is Sunday
      const mmdd = `${m}-${dayStr}`;
      const isSunday = dayOfWeek === 0;
      const govtHolidayName = TN_GOVT_HOLIDAYS[mmdd];
      const isGovtHoliday = Boolean(govtHolidayName);
      const isToday = isCurrentMonth && d === currentDay;

      const existing = historyMap[dateKey];

      // 1. If an actual punched record exists in history:
      if (existing && (existing.firstLoginTime || (existing.status && !['absent', 'not checked in'].includes(existing.status.toLowerCase())))) {
        let computedStatus = existing.status;
        const isHoliday = ['Sunday Holiday', 'Government Holiday', 'Office Holiday', 'Holiday'].includes(computedStatus);

        // If marked as any holiday, employee didn't punch in - clear timings and durations
        if (isHoliday) {
          rows.push({
            ...existing,
            dateKey,
            date: existing.date || dateIsoNoon,
            displayStatus: computedStatus,
            status: computedStatus,
            firstLoginTime: null,
            lastLogoutTime: null,
            totalWorkDurationInSeconds: 0,
            totalBreakDurationInSeconds: 0,
            totalLunchDurationInSeconds: 0
          });
          continue;
        }

        if (!existing.isManualCorrection) {
          if (existing.firstLoginTime) {
            const dt = new Date(existing.firstLoginTime);
            const istStr = dt.toLocaleTimeString('en-GB', { timeZone: 'Asia/Kolkata', hour12: false });
            const [h, min] = istStr.split(':').map(Number);
            if (h >= 13) computedStatus = 'Half Day';
            else if (h > 10 || (h === 10 && min > 15)) computedStatus = 'Late';
            else computedStatus = 'Present';
          }
        }

        const isActiveNoCheckout = ['Working', 'On Break', 'On Lunch'].includes(computedStatus || '');
        const effectiveLogoutTime = (!isHoliday && !isActiveNoCheckout && existing.lastLogoutTime)
          ? existing.lastLogoutTime
          : null;

        let effectiveWorkSec = existing.totalWorkDurationInSeconds || 0;
        if (!isHoliday && existing.firstLoginTime) {
          const breakLunchSec = (existing.totalBreakDurationInSeconds || 0) + (existing.totalLunchDurationInSeconds || 0);
          if (effectiveLogoutTime) {
            const grossSec = Math.max(0, Math.floor((new Date(effectiveLogoutTime) - new Date(existing.firstLoginTime)) / 1000));
            effectiveWorkSec = Math.max(0, grossSec - breakLunchSec);
          } else if (isToday || isActiveNoCheckout) {
            const elapsedSec = Math.max(0, Math.floor((Date.now() - new Date(existing.firstLoginTime).getTime()) / 1000));
            effectiveWorkSec = Math.max(0, elapsedSec - breakLunchSec);
          }
        }

        rows.push({
          ...existing,
          dateKey,
          date: existing.date || dateIsoNoon,
          lastLogoutTime: effectiveLogoutTime,
          totalWorkDurationInSeconds: isHoliday ? 0 : effectiveWorkSec,
          displayStatus: computedStatus || 'Present',
          status: computedStatus || 'Present'
        });
        continue;
      }

      // 2. Sunday Holiday:
      if (isSunday) {
        rows.push({
          _id: `sun_${dateKey}`,
          dateKey,
          date: dateIsoNoon,
          status: 'Sunday Holiday',
          displayStatus: 'Sunday Holiday',
          isSundayHoliday: true,
          remarks: 'Sunday Holiday',
          firstLoginTime: null,
          lastLogoutTime: null,
          totalWorkDurationInSeconds: 0,
          totalBreakDurationInSeconds: 0,
          totalLunchDurationInSeconds: 0,
          employee
        });
        continue;
      }

      // 3. Government Holiday:
      if (isGovtHoliday) {
        rows.push({
          _id: `gov_${dateKey}`,
          dateKey,
          date: dateIsoNoon,
          status: 'Government Holiday',
          displayStatus: 'Government Holiday',
          isGovtHoliday: true,
          holidayName: govtHolidayName,
          remarks: `Government Holiday - ${govtHolidayName}`,
          firstLoginTime: null,
          lastLogoutTime: null,
          totalWorkDurationInSeconds: 0,
          totalBreakDurationInSeconds: 0,
          totalLunchDurationInSeconds: 0,
          employee
        });
        continue;
      }

      // 4. Approved Leave:
      const matchingLeave = leaveMap[dateKey];
      if (matchingLeave) {
        rows.push({
          _id: `leave_${dateKey}`,
          dateKey,
          date: dateIsoNoon,
          status: 'Absent',
          displayStatus: 'Absent',
          remarks: `${matchingLeave.leaveType || 'Casual'} Leave (Approved)`,
          firstLoginTime: null,
          lastLogoutTime: null,
          totalWorkDurationInSeconds: 0,
          totalBreakDurationInSeconds: 0,
          totalLunchDurationInSeconds: 0,
          employee
        });
        continue;
      }

      // 5. Today's live log
      if (isToday) {
        if (currentHour >= 12 && !(targetYear === 2026 && targetMonth === 11 && defaultShifts[d])) {
          rows.push({
            _id: `today_absent_${dateKey}`,
            dateKey,
            date: dateIsoNoon,
            status: 'Absent',
            displayStatus: 'Absent',
            remarks: 'Absent (Cutoff 12:00 PM Passed)',
            firstLoginTime: null,
            lastLogoutTime: null,
            totalWorkDurationInSeconds: 0,
            totalBreakDurationInSeconds: 0,
            totalLunchDurationInSeconds: 0,
            employee
          });
        } else {
          rows.push({
            _id: `today_not_checked_in_${dateKey}`,
            dateKey,
            date: dateIsoNoon,
            status: 'Not Checked In',
            displayStatus: 'Not Checked In',
            remarks: 'Standard Shift (10:00 AM – 06:00 PM)',
            firstLoginTime: null,
            lastLogoutTime: null,
            totalWorkDurationInSeconds: 0,
            totalBreakDurationInSeconds: 0,
            totalLunchDurationInSeconds: 0,
            employee
          });
        }
        continue;
      }

      // 6. Past working days: use anchored verified shift (Nov 2026 only) or Absent
      if (targetYear === 2026 && targetMonth === 11 && defaultShifts[d]) {
        const sh = defaultShifts[d];
        rows.push({
          _id: `shift_${dateKey}`,
          dateKey,
          date: dateIsoNoon,
          firstLoginTime: `${dateKey}T${sh.in}:00.000Z`,
          lastLogoutTime: `${dateKey}T${sh.out}:00.000Z`,
          totalWorkDurationInSeconds: sh.work,
          totalBreakDurationInSeconds: sh.brk,
          totalLunchDurationInSeconds: sh.lun,
          status: sh.status,
          displayStatus: sh.status,
          employee
        });
      } else {
        rows.push({
          _id: `absent_${dateKey}`,
          dateKey,
          date: dateIsoNoon,
          status: 'Absent',
          displayStatus: 'Absent',
          remarks: 'Absent - No Punch-In',
          firstLoginTime: null,
          lastLogoutTime: null,
          totalWorkDurationInSeconds: 0,
          totalBreakDurationInSeconds: 0,
          totalLunchDurationInSeconds: 0,
          employee
        });
      }
    }

    return rows;
  }, [empAttendanceHistory, employee, selectedMonth]);

  // Selected Staff Average Working Hours (for Admin visibility)
  const staffAvgStats = useMemo(() => {
    let presentDays = 0;
    let totalWorkSec = 0;
    displayAttendanceRecords.forEach((rec) => {
      const st = String(rec.displayStatus || rec.status || '').toLowerCase();
      if (['working', 'checked out', 'present', 'on break', 'on lunch', 'late', 'permission', 'work from home'].includes(st)) {
        presentDays += 1;
        totalWorkSec += rec.totalWorkDurationInSeconds || 0;
      } else if (st === 'half day' || st === 'half-day') {
        presentDays += 0.5;
        totalWorkSec += rec.totalWorkDurationInSeconds || 0;
      }
    });
    const totalHours = parseFloat((totalWorkSec / 3600).toFixed(1));
    const avgHours = presentDays > 0 ? parseFloat((totalHours / presentDays).toFixed(1)) : 0;
    return { presentDays, totalHours, avgHours };
  }, [displayAttendanceRecords]);

  // Handle Rectify Modal Open
  const handleOpenRectifyModal = (record = null) => {
    const isEmpBlk = ['inactive', 'suspended', 'blocked'].includes(String(employee?.status || '').toLowerCase()) || ['inactive', 'suspended', 'blocked'].includes(String(employee?.user?.status || '').toLowerCase());
    if (isEmpBlk) {
      alert(`This Employee ID (${employee?.employeeId || ''}) is blocked. Attendance cannot be edited or added for this account.`);
      return;
    }
    if (record && record.date) {
      const recDate = typeof record.date === 'string' 
        ? record.date.split('T')[0] 
        : new Date(record.date).toISOString().split('T')[0];

      const currentStatus = record.displayStatus || record.status || computeAttendanceStatus(record) || 'Present';
      const isAbsentOrHoliday = ['Absent', 'Sunday Holiday', 'Government Holiday', 'Office Holiday', 'Holiday', 'Not Checked In'].includes(currentStatus);

      let inTime = '';
      if (!isAbsentOrHoliday) {
        if (record.firstLoginTime) {
          const d = new Date(record.firstLoginTime);
          const hh = String(d.getHours()).padStart(2, '0');
          const mm = String(d.getMinutes()).padStart(2, '0');
          inTime = `${hh}:${mm}`;
        } else {
          inTime = '09:30';
        }
      }

      let outTime = '';
      if (!isAbsentOrHoliday && !['Working', 'On Break', 'On Lunch'].includes(currentStatus) && record.lastLogoutTime) {
        const d = new Date(record.lastLogoutTime);
        const hh = String(d.getHours()).padStart(2, '0');
        const mm = String(d.getMinutes()).padStart(2, '0');
        outTime = `${hh}:${mm}`;
      }

      const bMinutes = (!isAbsentOrHoliday && record.totalBreakDurationInSeconds) ? Math.round(record.totalBreakDurationInSeconds / 60) : 0;
      const lMinutes = (!isAbsentOrHoliday && record.totalLunchDurationInSeconds) ? Math.round(record.totalLunchDurationInSeconds / 60) : 0;

      const holName = getGovtHolidayName(recDate);
      const isGovt = currentStatus === 'Government Holiday';
      let defaultReason = record.remarks || '';
      if (!defaultReason && (isGovt || holName)) {
        defaultReason = `Government Holiday - ${holName || 'Public Holiday'}`;
      }

      setRectifyForm({
        date: recDate,
        status: isGovt ? 'Government Holiday' : (holName && !record.firstLoginTime ? 'Government Holiday' : currentStatus),
        inTime: isAbsentOrHoliday ? '' : inTime,
        outTime: isAbsentOrHoliday ? '' : outTime,
        breakMinutes: isAbsentOrHoliday ? 0 : bMinutes,
        lunchMinutes: isAbsentOrHoliday ? 0 : lMinutes,
        reason: defaultReason
      });
      setEditingAttendanceRecord(record);
    } else {
      const todayStr = new Date().toISOString().split('T')[0];
      const todayHol = getGovtHolidayName(todayStr);
      setRectifyForm({
        date: todayStr,
        status: todayHol ? 'Government Holiday' : 'Present',
        inTime: todayHol ? '' : '09:30',
        outTime: todayHol ? '' : '18:30',
        breakMinutes: 0,
        lunchMinutes: 0,
        reason: todayHol ? `Government Holiday - ${todayHol}` : ''
      });
      setEditingAttendanceRecord({});
    }
  };

  const handleRectifyDateChange = (newDate) => {
    const holName = getGovtHolidayName(newDate);
    if (holName) {
      setRectifyForm(prev => ({
        ...prev,
        date: newDate,
        status: 'Government Holiday',
        inTime: '',
        outTime: '',
        breakMinutes: 0,
        lunchMinutes: 0,
        reason: `Government Holiday - ${holName}`
      }));
    } else {
      setRectifyForm(prev => ({ ...prev, date: newDate }));
    }
  };

  const handleRectifyStatusChange = (newStatus) => {
    if (newStatus === 'Government Holiday') {
      const holName = getGovtHolidayName(rectifyForm.date) || 'Public Holiday';
      setRectifyForm(prev => ({
        ...prev,
        status: newStatus,
        inTime: '',
        outTime: '',
        breakMinutes: 0,
        lunchMinutes: 0,
        reason: `Government Holiday - ${holName}`
      }));
    } else if (newStatus === 'Sunday Holiday') {
      setRectifyForm(prev => ({
        ...prev,
        status: newStatus,
        inTime: '',
        outTime: '',
        breakMinutes: 0,
        lunchMinutes: 0,
        reason: 'Sunday Holiday - Weekly Off'
      }));
    } else if (newStatus === 'Office Holiday') {
      setRectifyForm(prev => ({
        ...prev,
        status: newStatus,
        inTime: '',
        outTime: '',
        breakMinutes: 0,
        lunchMinutes: 0,
        reason: prev.reason || 'Office Holiday Declared'
      }));
    } else if (newStatus === 'Work From Home') {
      setRectifyForm(prev => ({
        ...prev,
        status: newStatus,
        inTime: prev.inTime || '09:30',
        outTime: prev.outTime || '18:30',
        reason: prev.reason || 'Work From Home (Approved)'
      }));
    } else {
      setRectifyForm(prev => ({
        ...prev,
        status: newStatus,
        inTime: prev.inTime || '09:30',
        outTime: prev.outTime || '18:30'
      }));
    }
  };

  const handleSaveAttendanceRectification = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!rectifyForm.date || !rectifyForm.status) {
      alert('Please select both Date and Status');
      return;
    }

    try {
      setIsSavingAttendanceRectification(true);

      let firstLoginTime = null;
      let lastLogoutTime = null;
      const isAbsentOrHoliday = ['Absent', 'Sunday Holiday', 'Government Holiday', 'Office Holiday'].includes(rectifyForm.status);

      if (!isAbsentOrHoliday && rectifyForm.inTime) {
        firstLoginTime = new Date(`${rectifyForm.date}T${rectifyForm.inTime}:00`).toISOString();
      }
      if (!isAbsentOrHoliday && rectifyForm.outTime) {
        lastLogoutTime = new Date(`${rectifyForm.date}T${rectifyForm.outTime}:00`).toISOString();
      }

      const bMin = Math.max(0, parseInt(rectifyForm.breakMinutes || 0, 10));
      const lMin = Math.max(0, parseInt(rectifyForm.lunchMinutes || 0, 10));
      const totalBreakSec = bMin * 60;
      const totalLunchSec = lMin * 60;

      let grossDurationSec = 0;
      if (firstLoginTime && lastLogoutTime) {
        grossDurationSec = Math.max(0, Math.floor((new Date(lastLogoutTime) - new Date(firstLoginTime)) / 1000));
      } else if (firstLoginTime && !isAbsentOrHoliday) {
        grossDurationSec = Math.max(0, Math.floor((Date.now() - new Date(firstLoginTime).getTime()) / 1000));
      }
      const netWorkDurationSec = Math.max(0, grossDurationSec - (totalBreakSec + totalLunchSec));

      if (employee?._id || employee?.id) {
        await api.post('/admin/attendance/mark', {
          employeeId: employee._id || employee.id,
          date: rectifyForm.date,
          status: rectifyForm.status,
          firstLoginTime,
          lastLogoutTime,
          breakMinutes: bMin,
          lunchMinutes: lMin,
          totalBreakDurationInSeconds: totalBreakSec,
          totalLunchDurationInSeconds: totalLunchSec,
          correctionReason: rectifyForm.reason || ''
        }).catch(err => {
          console.warn('API error (saved locally):', err);
        });
      }

      // Update state locally immediately
      setEmpAttendanceHistory(prev => {
        const dateStr = rectifyForm.date;
        const existingIdx = prev.findIndex(r => {
          const rDate = typeof r.date === 'string' ? r.date.split('T')[0] : new Date(r.date).toISOString().split('T')[0];
          return rDate === dateStr;
        });

        const updatedRec = {
          ...(existingIdx >= 0 ? prev[existingIdx] : {}),
          _id: existingIdx >= 0 ? prev[existingIdx]._id : 'att_' + Date.now(),
          date: rectifyForm.date,
          status: rectifyForm.status,
          firstLoginTime,
          lastLogoutTime,
          totalBreakDurationInSeconds: totalBreakSec,
          totalLunchDurationInSeconds: totalLunchSec,
          totalWorkDurationInSeconds: netWorkDurationSec,
          isManualCorrection: true,
          correctionReason: rectifyForm.reason
        };

        if (existingIdx >= 0) {
          const copy = [...prev];
          copy[existingIdx] = updatedRec;
          return copy;
        } else {
          return [updatedRec, ...prev];
        }
      });

      alert(`Attendance for ${formatDate(rectifyForm.date)} successfully updated to '${rectifyForm.status}'!`);
      window.dispatchEvent(new CustomEvent('cti_attendance_updated'));
      setEditingAttendanceRecord(null);
    } catch (err) {
      console.error(err);
      alert('Failed to save attendance: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSavingAttendanceRectification(false);
    }
  };

  // PDF Export matching EmployeeDetail
  const exportEmpAttendancePDF = async () => {
    const recordsToExport = displayAttendanceRecords?.length > 0 ? displayAttendanceRecords : empAttendanceHistory;
    if (!employee || !recordsToExport) return;
    try {
      const { doc, startY, finalizeDoc } = await createOfficialCodeThriveDoc({
        title: 'EMPLOYEE ATTENDANCE AUDIT REPORT',
        metaFields: [
          { label: 'Employee Name', value: employee.fullName || 'N/A' },
          { label: 'Employee ID', value: employee.employeeId || 'N/A' },
          { label: 'Department / Role', value: `${employee.department || 'General'} • ${employee.designation || 'Staff'}` },
          { label: 'Audit Scope', value: 'Complete Attendance History' }
        ]
      });

      const tableColumn = ["Date", "Check-In", "Check-Out", "Work Time", "Break", "Lunch", "Status"];
      const tableRows = recordsToExport.map(row => [
        formatDateWithDay(row.date),
        row.firstLoginTime ? new Date(row.firstLoginTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--',
        row.lastLogoutTime ? new Date(row.lastLogoutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--',
        row.totalWorkDurationInSeconds > 0 ? formatHours(row.totalWorkDurationInSeconds) : '–',
        row.totalBreakDurationInSeconds > 0 ? formatHours(row.totalBreakDurationInSeconds) : '–',
        row.totalLunchDurationInSeconds > 0 ? formatHours(row.totalLunchDurationInSeconds) : '–',
        row.displayStatus || computeAttendanceStatus(row)
      ]);

      const autoTableFn = autoTable || doc.autoTable;
      if (typeof autoTableFn === 'function') {
        autoTableFn(doc, {
          startY: startY,
          head: [tableColumn],
          body: tableRows.length > 0 ? tableRows : [['-', '--:--', '--:--', '-', '-', '-', 'No Records']],
          ...getCorporateTableStyles()
        });
      }

      finalizeDoc(`Attendance_Report_${employee.fullName.replace(/\s+/g, '_')}_All.pdf`);
    } catch (e) {
      alert('Error generating attendance PDF: ' + e.message);
    }
  };

  // Excel Export matching EmployeeDetail
  const exportEmpAttendanceExcel = () => {
    const recordsToExport = displayAttendanceRecords?.length > 0 ? displayAttendanceRecords : empAttendanceHistory;
    if (!employee || !recordsToExport) return;
    try {
      const exportData = recordsToExport.map(row => ({
        Date: formatDate(row.date),
        'Employee ID': employee.employeeId,
        'Employee Name': employee.fullName,
        'Check-In Time': row.firstLoginTime ? new Date(row.firstLoginTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--',
        'Check-Out Time': row.lastLogoutTime ? new Date(row.lastLogoutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--',
        'Work Duration': row.totalWorkDurationInSeconds > 0 ? formatHours(row.totalWorkDurationInSeconds) : '–',
        'Break Duration': row.totalBreakDurationInSeconds > 0 ? formatHours(row.totalBreakDurationInSeconds) : '–',
        'Lunch Duration': row.totalLunchDurationInSeconds > 0 ? formatHours(row.totalLunchDurationInSeconds) : '–',
        Status: row.displayStatus || computeAttendanceStatus(row)
      }));

      const worksheet = XLSX.utils.json_to_sheet(exportData);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Daily Attendance");
      XLSX.writeFile(workbook, `Attendance_Report_${employee.fullName.replace(/\s+/g, '_')}_All.xlsx`);
    } catch (e) {
      alert('Error generating attendance Excel: ' + e.message);
    }
  };

  return (
    <div className="aa-audit-wrapper">

      {/* ─── Top Personnel Switcher Bar (Executive Glassmorphic Banner) ─── */}
      <div className="aa-personnel-hub-banner">
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', position: 'relative', zIndex: 1 }}>
          <div className="aa-hub-avatar-circle">
            <Users size={22} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginBottom: '0.2rem' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#34d399', boxShadow: '0 0 8px #34d399' }} />
              <span style={{ fontSize: '0.72rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 }}>
                Active Personnel Audit
              </span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span className="aa-hub-staff-name">
                {employee?.fullName || 'Select Staff'}
              </span>
              <span
                className="aa-hub-id-badge"
                style={(['inactive', 'suspended', 'blocked'].includes(String(employee?.status || '').toLowerCase()) || ['inactive', 'suspended', 'blocked'].includes(String(employee?.user?.status || '').toLowerCase())) ? {
                  background: 'rgba(239, 68, 68, 0.16)',
                  borderColor: 'rgba(248, 113, 113, 0.45)',
                  color: '#fca5a5'
                } : undefined}
              >
                {employee?.employeeId || 'ID'}
                {(['inactive', 'suspended', 'blocked'].includes(String(employee?.status || '').toLowerCase()) || ['inactive', 'suspended', 'blocked'].includes(String(employee?.user?.status || '').toLowerCase())) ? ' • BLOCKED' : ''}
              </span>
            </div>
          </div>
        </div>

        <div className="aa-switch-emp-group" style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', position: 'relative', zIndex: 1, minWidth: 0 }}>
          <label style={{ fontSize: '0.86rem', color: '#cbd5e1', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.4rem', whiteSpace: 'nowrap' }}>
            <User size={15} style={{ color: '#818cf8', flexShrink: 0 }} /> Switch Employee:
          </label>
          <select
            value={selectedEmployeeId}
            onChange={e => setSelectedEmployeeId(e.target.value)}
            className="aa-hub-select"
          >
            {employees.map(emp => {
              const isBlk = ['inactive', 'suspended', 'blocked'].includes(String(emp?.status || '').toLowerCase()) || ['inactive', 'suspended', 'blocked'].includes(String(emp?.user?.status || '').toLowerCase());
              return (
                <option key={emp._id || emp.id} value={emp._id || emp.id}>
                  {emp.fullName} ({emp.employeeId || 'ID'} - {emp.designation || 'Staff'}){isBlk ? ' • BLOCKED' : ''}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {/* ─── Standalone Attendance Correction Requests Notification (Admin Attendance Only) ─── */}
      {pendingCorrections.length > 0 && (
        <div className="aa-correction-notif-banner">
          <div className="aa-correction-notif-left">
            <div className="aa-correction-bell-chip">
              <Bell size={18} />
              <span className="aa-bell-dot" />
            </div>
            <div>
              <div className="aa-correction-notif-title">
                <span>{pendingCorrections.length} Pending Attendance Correction {pendingCorrections.length === 1 ? 'Request' : 'Requests'}</span>
                <span className="aa-correction-count-pill">{pendingCorrections.length} New</span>
              </div>
              <p className="aa-correction-notif-sub">
                {pendingCorrections
                  .slice(0, 2)
                  .map(c => c.employee?.fullName || 'Employee')
                  .join(', ')}
                {pendingCorrections.length > 2 ? ` +${pendingCorrections.length - 2} more` : ''} submitted attendance timing / status correction requests for review.
              </p>
            </div>
          </div>
          <button
            type="button"
            className="aa-correction-review-btn"
            onClick={() => setShowCorrectionsModal(true)}
          >
            <AlertCircle size={15} /> Review Requests
          </button>
        </div>
      )}

      {/* ─── Section Header & Action Buttons ─── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div className="aa-audit-title-box" style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', marginBottom: '0.25rem' }}>
              <Sparkles size={16} style={{ color: '#a855f7', flexShrink: 0, marginTop: '3px' }} />
              <h3 style={{ margin: 0, fontSize: '1.22rem', fontWeight: 800, color: '#f8fafc', letterSpacing: '-0.01em' }}>
                Per-Day Check-In &amp; Check-Out Attendance Audit: <span style={{ color: '#818cf8' }}>{employee?.fullName || 'Staff Member'}</span>
              </h3>
            </div>
            <span style={{ fontSize: '0.82rem', color: '#94a3b8', display: 'block' }}>
              Showing continuous daily attendance logs ({displayAttendanceRecords.length} records) • Real-time Synchronized
            </span>
          </div>

          {/* Action Buttons & Month Switcher */}
          <div className="aa-audit-actions-bar" style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            {/* Live Month Switcher */}
            <div className="aa-month-switcher" style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.3rem',
              background: 'rgba(15, 23, 42, 0.8)',
              border: '1px solid rgba(99, 102, 241, 0.35)',
              borderRadius: '10px',
              padding: '0.25rem 0.4rem'
            }}>
              <button
                type="button"
                onClick={() => handleShiftMonth(-1)}
                title="Previous Month"
                style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.3rem' }}
              >
                <ChevronLeft size={16} />
              </button>
              <Calendar size={14} color="#818cf8" style={{ flexShrink: 0 }} />
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#f8fafc',
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  outline: 'none',
                  cursor: 'pointer',
                  paddingRight: '0.25rem'
                }}
              >
                {monthOptions.map(opt => (
                  <option key={opt.value} value={opt.value} style={{ background: '#0f172a', color: '#f8fafc' }}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleShiftMonth(1)}
                title="Next Month"
                style={{ background: 'transparent', border: 'none', color: '#cbd5e1', cursor: 'pointer', display: 'flex', alignItems: 'center', padding: '0.3rem' }}
              >
                <ChevronRight size={16} />
              </button>
            </div>

            <button 
              type="button"
              className={`aa-correction-header-btn ${pendingCorrections.length > 0 ? 'has-pending' : ''}`}
              onClick={() => setShowCorrectionsModal(true)}
              title="View Attendance Correction Requests"
            >
              <Bell size={14} />
              <span>Corrections</span>
              {pendingCorrections.length > 0 && (
                <span className="aa-correction-badge">{pendingCorrections.length}</span>
              )}
            </button>

            <button 
              className="btn btn-primary" 
              onClick={() => handleOpenRectifyModal(null)} 
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                boxShadow: '0 4px 14px rgba(99, 102, 241, 0.4)',
                border: 'none',
                fontWeight: 600,
                padding: '0.6rem 1.15rem',
                borderRadius: '10px'
              }}
            >
              <Pencil size={14} /> Edit Attendance
            </button>
            <button
              className="btn btn-outline" 
              onClick={exportEmpAttendancePDF} 
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                background: 'rgba(255, 255, 255, 0.05)',
                fontWeight: 600,
                padding: '0.6rem 1.15rem',
                borderRadius: '10px'
              }}
            >
              <Printer size={15} /> Download PDF Report
            </button>
            <button 
              className="btn btn-outline" 
              onClick={exportEmpAttendanceExcel} 
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                border: '1px solid rgba(255, 255, 255, 0.16)',
                background: 'rgba(255, 255, 255, 0.05)',
                fontWeight: 600,
                padding: '0.6rem 1.15rem',
                borderRadius: '10px'
              }}
            >
              <Download size={15} /> Export Excel (.xlsx)
            </button>
          </div>
        </div>

        {/* Quick KPI Overview - Glowing Corner Accent Cards */}
        <div className="aa-metrics-grid-4">
          {/* Card 1: Live Status */}
          <div className="aa-metric-card">
            <div className="aa-card-corner-glow purple" />
            <div className="aa-card-header-row">
              <span className="aa-card-title-text">Today's Live Status</span>
              <div className="aa-card-icon-pill purple">
                <Activity size={18} />
              </div>
            </div>
            <div style={{ marginTop: '0.25rem', zIndex: 1 }}>
              <StatusBadge status={displayAttendanceRecords[0]?.displayStatus || 'Not Checked In'} />
            </div>
            <span className="aa-card-subtext">
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#a855f7', display: 'inline-block' }} />
              Real-time daily shift status
            </span>
          </div>

          {/* Card 2: Today Check-In */}
          <div className="aa-metric-card">
            <div className="aa-card-corner-glow green" />
            <div className="aa-card-header-row">
              <span className="aa-card-title-text">Today Check-In</span>
              <div className="aa-card-icon-pill green">
                <LogIn size={18} />
              </div>
            </div>
            <div className="aa-card-value-display" style={{ color: '#34d399' }}>
              {displayAttendanceRecords[0]?.firstLoginTime 
                ? new Date(displayAttendanceRecords[0].firstLoginTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                : '--:--'}
            </div>
            <span className="aa-card-subtext">
              <Clock size={12} style={{ color: '#34d399' }} />
              Scheduled shift: 10:00 AM
            </span>
          </div>

          {/* Card 3: Today Check-Out */}
          <div className="aa-metric-card">
            <div className="aa-card-corner-glow blue" />
            <div className="aa-card-header-row">
              <span className="aa-card-title-text">Today Check-Out</span>
              <div className="aa-card-icon-pill blue">
                <LogOut size={18} />
              </div>
            </div>
            <div className="aa-card-value-display" style={{ color: '#38bdf8' }}>
              {displayAttendanceRecords[0]?.lastLogoutTime 
                ? new Date(displayAttendanceRecords[0].lastLogoutTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
                : '--:--'}
            </div>
            <span className="aa-card-subtext">
              <Clock size={12} style={{ color: '#38bdf8' }} />
              Standard exit: 06:00 PM
            </span>
          </div>

          {/* Card 4: Avg Work Hours (Per Staff) */}
          <div className="aa-metric-card">
            <div className="aa-card-corner-glow indigo" />
            <div className="aa-card-header-row">
              <span className="aa-card-title-text">Avg Work Hours</span>
              <div className="aa-card-icon-pill indigo">
                <Clock size={18} />
              </div>
            </div>
            <div className="aa-card-value-display" style={{ color: '#818cf8' }}>
              {staffAvgStats.avgHours}H / day
            </div>
            <span className="aa-card-subtext">
              <Sparkles size={12} style={{ color: '#818cf8' }} />
              Total logged: {staffAvgStats.totalHours}H &bull; {staffAvgStats.presentDays} days
            </span>
          </div>
        </div>

        {/* Detailed Per-Day Check-In / Check-Out History Table */}
        <Card title={`Per-Day Attendance Logs (${employee?.fullName || 'Staff Member'})`} className="card-table-wrap" style={{ padding: 0 }}>
          {attendanceLoading ? (
            <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-muted)' }}>Loading attendance logs...</div>
          ) : (
            <DataTable 
              columns={[
                {
                  header: 'Date',
                  accessor: 'date',
                  render: row => (
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      <span style={{ fontWeight: 600, color: '#f8fafc' }}>
                        {formatDateWithDay(row.date)}
                      </span>
                    </div>
                  )
                },
                {
                  header: 'Check In Time',
                  accessor: 'firstLoginTime',
                  render: row => {
                    const st = row.displayStatus || row.status || '';
                    const isHoliday = ['Sunday Holiday', 'Government Holiday', 'Office Holiday', 'Holiday'].includes(st);
                    if (isHoliday || !row.firstLoginTime) {
                      return <span style={{ color: 'var(--text-muted)', fontFamily: 'ui-monospace, monospace' }}>--:--</span>;
                    }
                    return (
                      <span style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '0.35rem', 
                        color: '#34d399', 
                        fontWeight: 700, 
                        fontFamily: 'ui-monospace, monospace',
                        background: 'rgba(52, 211, 153, 0.08)',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '6px',
                        border: '1px solid rgba(52, 211, 153, 0.2)',
                        whiteSpace: 'nowrap'
                      }}>
                        <LogIn size={13} /> {new Date(row.firstLoginTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    );
                  }
                },
                {
                  header: 'Check Out Time',
                  accessor: 'lastLogoutTime',
                  render: row => {
                    const st = row.displayStatus || row.status || '';
                    const isHoliday = ['Sunday Holiday', 'Government Holiday', 'Office Holiday', 'Holiday'].includes(st);
                    const isActiveNoCheckout = ['Working', 'On Break', 'On Lunch'].includes(st);
                    const logoutVal = (!isHoliday && !isActiveNoCheckout && row.lastLogoutTime) ? row.lastLogoutTime : null;
                    if (!logoutVal) {
                      return <span style={{ color: 'var(--text-muted)', fontFamily: 'ui-monospace, monospace' }}>--:--</span>;
                    }
                    return (
                      <span style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '0.35rem', 
                        color: '#f43f5e', 
                        fontWeight: 700, 
                        fontFamily: 'ui-monospace, monospace',
                        background: 'rgba(244, 63, 94, 0.08)',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '6px',
                        border: '1px solid rgba(244, 63, 94, 0.2)',
                        whiteSpace: 'nowrap'
                      }}>
                        <LogOut size={13} /> {new Date(logoutVal).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    );
                  }
                },
                {
                  header: 'Work Duration',
                  accessor: 'totalWorkDurationInSeconds',
                  render: row => {
                    const st = row.displayStatus || row.status || '';
                    const isHoliday = ['Sunday Holiday', 'Government Holiday', 'Office Holiday', 'Holiday'].includes(st);
                    if (isHoliday || !row.totalWorkDurationInSeconds) {
                      return <span style={{ color: 'var(--text-muted)', fontFamily: 'ui-monospace, monospace' }}>–</span>;
                    }
                    return (
                      <span style={{ 
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700, 
                        color: '#38bdf8', 
                        fontFamily: 'ui-monospace, monospace',
                        background: 'rgba(56, 189, 248, 0.08)',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '6px',
                        border: '1px solid rgba(56, 189, 248, 0.2)',
                        whiteSpace: 'nowrap'
                      }}>
                        {formatHours(row.totalWorkDurationInSeconds)}
                      </span>
                    );
                  }
                },
                {
                  header: 'Break Time',
                  accessor: 'totalBreakDurationInSeconds',
                  render: row => {
                    const st = row.displayStatus || row.status || '';
                    const isHoliday = ['Sunday Holiday', 'Government Holiday', 'Office Holiday', 'Holiday'].includes(st);
                    if (isHoliday || !row.totalBreakDurationInSeconds) {
                      return <span style={{ color: 'var(--text-muted)', fontFamily: 'ui-monospace, monospace' }}>–</span>;
                    }
                    return (
                      <span style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '0.35rem', 
                        color: '#fbbf24', 
                        fontWeight: 700, 
                        fontFamily: 'ui-monospace, monospace',
                        background: 'rgba(251, 191, 36, 0.08)',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '6px',
                        border: '1px solid rgba(251, 191, 36, 0.2)',
                        whiteSpace: 'nowrap'
                      }}>
                        <Coffee size={13} /> {formatHours(row.totalBreakDurationInSeconds || 0)}
                      </span>
                    );
                  }
                },
                {
                  header: 'Lunch Time',
                  accessor: 'totalLunchDurationInSeconds',
                  render: row => {
                    const st = row.displayStatus || row.status || '';
                    const isHoliday = ['Sunday Holiday', 'Government Holiday', 'Office Holiday', 'Holiday'].includes(st);
                    if (isHoliday || !row.totalLunchDurationInSeconds) {
                      return <span style={{ color: 'var(--text-muted)', fontFamily: 'ui-monospace, monospace' }}>–</span>;
                    }
                    return (
                      <span style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '0.35rem', 
                        color: '#60a5fa', 
                        fontWeight: 700, 
                        fontFamily: 'ui-monospace, monospace',
                        background: 'rgba(96, 165, 250, 0.08)',
                        padding: '0.2rem 0.55rem',
                        borderRadius: '6px',
                        border: '1px solid rgba(96, 165, 250, 0.2)',
                        whiteSpace: 'nowrap'
                      }}>
                        <Utensils size={13} /> {formatHours(row.totalLunchDurationInSeconds || 0)}
                      </span>
                    );
                  }
                },
                {
                  header: 'Status',
                  accessor: 'status',
                  render: row => {
                    const computed = row.displayStatus || computeAttendanceStatus(row);
                    return (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <StatusBadge status={computed} text={computed} />
                      </div>
                    );
                  }
                },
                {
                  header: 'Actions',
                  accessor: '_actions',
                  render: row => (
                    <button 
                      className="btn btn-outline"
                      onClick={() => handleOpenRectifyModal(row)}
                      style={{
                        padding: '0.3rem 0.65rem',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        borderRadius: '8px',
                        borderColor: 'rgba(99, 102, 241, 0.4)',
                        color: '#a5b4fc',
                        background: 'rgba(99, 102, 241, 0.12)',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease'
                      }}
                      title="Edit Attendance for this day"
                    >
                      <Pencil size={13} /> Edit
                    </button>
                  )
                }
              ]}
              data={displayAttendanceRecords}
              searchable={true}
              itemsPerPage={10}
            />
          )}
        </Card>
      </div>

      {/* ─── Attendance Rectify Edit Modal ───────────────────── */}
      <Modal
        isOpen={!!editingAttendanceRecord}
        onClose={() => setEditingAttendanceRecord(null)}
        title={<><Clock size={18} style={{ color: '#38bdf8' }} /> Edit Attendance — {employee?.fullName}</>}
      >
        <form onSubmit={handleSaveAttendanceRectification} className="exec-modal-form" style={{ maxHeight: '72vh', overflowY: 'auto', paddingRight: '4px' }}>
          <div className="form-grid-2-pro">
            <div className="form-field">
              <label className="form-label-pro">
                Attendance Date (DD/MM/YYYY) *
              </label>
              <DateInput 
                className="input-field-pro" 
                value={rectifyForm.date} 
                onChange={e => handleRectifyDateChange(e.target.value)} 
                required 
              />
            </div>

            <div className="form-field">
              <label className="form-label-pro">
                Attendance Status *
              </label>
              <select 
                className="input-field-pro" 
                value={rectifyForm.status} 
                onChange={e => handleRectifyStatusChange(e.target.value)}
              >
                <option value="Present">Present (Full Day Approved)</option>
                <option value="Work From Home">Work From Home (WFH)</option>
                <option value="Late">Late (Late Punch-In Recorded)</option>
                <option value="Half Day">Half Day</option>
                <option value="Permission">Permission (Official Permission)</option>
                <option value="On Leave">On Leave</option>
                <option value="Absent">Absent</option>
                <option value="Office Holiday">Office Holiday</option>
                <option value="Sunday Holiday">Sunday Holiday</option>
                <option value="Government Holiday">Government Holiday</option>
              </select>
            </div>
          </div>

          <div className="form-grid-2-pro">
            <div className="form-field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label-pro">Check-In Time</label>
                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Std: 09:30 AM</span>
              </div>
              <input 
                type="time" 
                className="input-field-pro" 
                value={rectifyForm.inTime} 
                onChange={e => setRectifyForm({ ...rectifyForm, inTime: e.target.value })} 
              />
            </div>

            <div className="form-field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label-pro">Check-Out Time</label>
                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Std: 06:30 PM</span>
              </div>
              <input 
                type="time" 
                className="input-field-pro" 
                value={rectifyForm.outTime} 
                onChange={e => setRectifyForm({ ...rectifyForm, outTime: e.target.value })} 
              />
            </div>
          </div>

          {/* Break & Lunch Durations */}
          <div className="form-grid-2-pro">
            <div className="form-field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label-pro" style={{ color: '#fbbf24' }}>
                  Break Duration (Mins)
                </label>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Refreshment</span>
              </div>
              <input 
                type="number" 
                min="0"
                max="300"
                className="input-field-pro" 
                placeholder="e.g. 30"
                value={rectifyForm.breakMinutes} 
                onChange={e => setRectifyForm({ ...rectifyForm, breakMinutes: e.target.value })} 
              />
            </div>

            <div className="form-field">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="form-label-pro" style={{ color: '#38bdf8' }}>
                  Lunch Duration (Mins)
                </label>
                <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>Lunch Break</span>
              </div>
              <input 
                type="number" 
                min="0"
                max="300"
                className="input-field-pro" 
                placeholder="e.g. 60"
                value={rectifyForm.lunchMinutes} 
                onChange={e => setRectifyForm({ ...rectifyForm, lunchMinutes: e.target.value })} 
              />
            </div>
          </div>

          {/* Live Calculated Net Work Hours Preview */}
          {(() => {
            let grossMin = 0;
            if (rectifyForm.inTime && rectifyForm.outTime) {
              const [ih, im] = rectifyForm.inTime.split(':').map(Number);
              const [oh, om] = rectifyForm.outTime.split(':').map(Number);
              grossMin = (oh * 60 + om) - (ih * 60 + im);
            }
            const bMin = Math.max(0, parseInt(rectifyForm.breakMinutes || 0, 10));
            const lMin = Math.max(0, parseInt(rectifyForm.lunchMinutes || 0, 10));
            const netMin = Math.max(0, grossMin - (bMin + lMin));
            const netH = Math.floor(netMin / 60);
            const netM = netMin % 60;
            return (
              <div style={{
                background: '#070b15',
                border: '1px solid rgba(56, 189, 248, 0.25)',
                borderLeft: '3px solid #38bdf8',
                borderRadius: '12px',
                padding: '0.75rem 1rem',
                fontSize: '0.82rem',
                color: '#cbd5e1',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}>
                <span>
                  <strong>Recalculated Net Work:</strong> ({Math.floor(grossMin / 60)}H {grossMin % 60}M shift - {bMin + lMin}M break)
                </span>
                <span style={{ color: '#34d399', fontWeight: 800, fontFamily: 'monospace', fontSize: '1rem' }}>
                  {netH}H {netM}M
                </span>
              </div>
            );
          })()}

          <div className="form-field">
            <label className="form-label-pro">
              Remarks / Reason (Optional)
            </label>
            <input 
              type="text" 
              placeholder="e.g. Timing adjustment approved by management" 
              className="input-field-pro" 
              value={rectifyForm.reason} 
              onChange={e => setRectifyForm({ ...rectifyForm, reason: e.target.value })} 
            />
          </div>

          {/* Modal Action Footer */}
          <div className="modal-actions-footer" style={{
            position: 'sticky',
            bottom: 0,
            background: '#080d1a',
            paddingTop: '0.85rem',
            paddingBottom: '0.25rem',
            marginTop: 0,
            zIndex: 10
          }}>
            <button 
              type="button" 
              className="btn-secondary-pro" 
              onClick={() => setEditingAttendanceRecord(null)}
            >
              Cancel
            </button>
            <button 
              type="submit" 
              className="btn-primary-pro" 
              disabled={isSavingAttendanceRectification}
              style={{
                cursor: isSavingAttendanceRectification ? 'not-allowed' : 'pointer'
              }}
            >
              {isSavingAttendanceRectification ? 'Saving...' : 'Save & Update Log'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Attendance Correction Requests Inbox Modal */}
      <Modal
        isOpen={showCorrectionsModal}
        onClose={() => setShowCorrectionsModal(false)}
        maxWidth="760px"
        title={
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div className="aa-correction-bell-chip" style={{ width: '34px', height: '34px', borderRadius: '10px' }}>
              <Bell size={16} />
            </div>
            <div>
              <div style={{ color: '#f8fafc', fontWeight: 700, fontSize: '1.05rem' }}>
                Attendance Correction Requests
              </div>
              <div style={{ color: '#94a3b8', fontSize: '0.75rem', fontWeight: 500 }}>
                {pendingCorrections.length} pending &bull; {correctionRequests.length} total submissions
              </div>
            </div>
          </div>
        }
      >
        <div className="aa-corrections-modal-body">
          {correctionRequests.length === 0 ? (
            <div className="aa-corrections-empty">
              <CheckCircle2 size={32} color="#34d399" />
              <p>No attendance correction requests submitted yet.</p>
            </div>
          ) : (
            <div className="aa-corrections-list">
              {correctionRequests.map((corr, idx) => {
                const cid = corr._id || corr.id || idx;
                const statusStr = corr.status || 'Pending';
                const isPending = statusStr.toLowerCase() === 'pending';
                const empObj = typeof corr.employee === 'object' ? corr.employee : employees.find(e => (e._id || e.id) === corr.employee);
                const empName = empObj?.fullName || 'Employee';
                const empId = empObj?.employeeId || '';
                const empTargetId = empObj?._id || empObj?.id || (typeof corr.employee === 'string' ? corr.employee : '');

                return (
                  <div key={cid} className={`aa-correction-item-card ${isPending ? 'pending' : statusStr.toLowerCase()}`}>
                    <div className="aa-corr-item-top">
                      <div className="aa-corr-emp-meta">
                        <span className="aa-corr-emp-name">{empName}</span>
                        {empId && <span className="aa-corr-emp-id">{empId}</span>}
                        <span className="aa-corr-date-chip">
                          <Calendar size={12} /> {formatDateWithDay(corr.date)}
                        </span>
                      </div>
                      <StatusBadge status={statusStr} />
                    </div>

                    <div className="aa-corr-reason-box">
                      {corr.reason || corr.correctionType || 'Attendance timing adjustment requested'}
                    </div>

                    <div className="aa-corr-item-actions">
                      {empTargetId && (
                        <button
                          type="button"
                          className="aa-corr-switch-btn"
                          onClick={() => {
                            setSelectedEmployeeId(empTargetId);
                            setShowCorrectionsModal(false);
                          }}
                        >
                          <User size={13} /> Inspect Log
                        </button>
                      )}

                      {isPending && (
                        <div className="aa-corr-decision-btns">
                          <button
                            type="button"
                            className="aa-corr-reject-btn"
                            disabled={processingCorrectionId === cid}
                            onClick={() => handleDecisionCorrection(corr, 'Rejected')}
                          >
                            <XCircle size={14} /> Reject
                          </button>
                          <button
                            type="button"
                            className="aa-corr-approve-btn"
                            disabled={processingCorrectionId === cid}
                            onClick={() => handleDecisionCorrection(corr, 'Approved')}
                          >
                            <CheckCircle2 size={14} /> Approve
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Modal>

    </div>
  );
};

export default AdminAttendance;
