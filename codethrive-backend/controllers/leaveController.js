const LeaveRequest = require('../models/LeaveRequest');
const Employee = require('../models/Employee');
const { notifyAdminsAndHR } = require('./notificationController');
const { sendHRWhatsappAlert } = require('../utils/whatsappAlert');

// Default allocations (Can be moved to DB settings later)
const LEAVE_ALLOCATIONS = {
  Casual: 12,
  Sick: 12,
  Paid: 24
};

// @desc    Get Employee Leave Balance & History
// @route   GET /api/v1/leaves/my-leaves
// @access  Private (Employee)
exports.getMyLeaves = async (req, res) => {
  try {
    const employee = await Employee.findOne({ user: req.user._id });
    if (!employee) return res.status(404).json({ success: false, message: 'Employee not found' });
    if (['inactive', 'suspended', 'blocked'].includes(String(employee.status || '').trim().toLowerCase())) {
      return res.status(403).json({
        success: false,
        accountBlocked: true,
        message: `Your account (${employee.employeeId || ''}) is blocked. Leave requests cannot be submitted.`
      });
    }

    const requests = await LeaveRequest.find({ employee: employee._id }).sort({ createdAt: -1 });
    
    // Calculate dynamically based on approved leaves
    let usedCasual = 0;
    let usedSick = 0;
    let usedPaid = 0;
    let currentMonthLeaveDays = 0;
    let explicitUnpaidDays = 0;

    const curMonth = new Date().getMonth();
    const curYear = new Date().getFullYear();

    requests.forEach(req => {
      const start = new Date(req.startDate);
      const days = Math.round((new Date(req.endDate) - start) / (1000 * 60 * 60 * 24)) + 1;
      
      if (req.status === 'Approved') {
        if (req.leaveType === 'Casual') usedCasual += days;
        if (req.leaveType === 'Sick') usedSick += days;
        if (req.leaveType === 'Paid') usedPaid += days;
      }

      if (start.getMonth() === curMonth && start.getFullYear() === curYear && req.status !== 'Rejected') {
        currentMonthLeaveDays += days;
        if (req.leaveType === 'Unpaid') explicitUnpaidDays += days;
      }
    });

    const monthlyExceededUnpaid = currentMonthLeaveDays > 2 ? (currentMonthLeaveDays - 2) : 0;
    const unpaidLeaveDays = Math.max(monthlyExceededUnpaid, explicitUnpaidDays);

    const summary = {
      casualLeaveBalance: Math.max(0, LEAVE_ALLOCATIONS.Casual - usedCasual),
      sickLeaveBalance: Math.max(0, LEAVE_ALLOCATIONS.Sick - usedSick),
      unpaidLeaveDays: unpaidLeaveDays,
      currentMonthLeaveDays: currentMonthLeaveDays,
      totalAvailable: Math.max(0, LEAVE_ALLOCATIONS.Casual - usedCasual) + Math.max(0, LEAVE_ALLOCATIONS.Sick - usedSick),
      usedLeave: usedCasual + usedSick + usedPaid,
      pendingRequests: requests.filter(r => r.status === 'Pending').length,
      requests
    };

    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Apply Leave
// @route   POST /api/v1/leaves
// @access  Private (Employee)
exports.applyLeave = async (req, res) => {
  try {
    const employee = await Employee.findOne({ user: req.user._id });
    if (!employee) return res.status(404).json({ success: false, message: 'Employee not found' });
    if (['inactive', 'suspended', 'blocked'].includes(String(employee.status || '').trim().toLowerCase())) {
      return res.status(403).json({
        success: false,
        accountBlocked: true,
        message: `Your account (${employee.employeeId || ''}) is blocked. Leave requests cannot be submitted.`
      });
    }

    const { leaveType, startDate, endDate, reason } = req.body;

    if (!leaveType || !startDate || !endDate || !reason) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    if (new Date(startDate) > new Date(endDate)) {
      return res.status(400).json({ success: false, message: 'End date cannot be earlier than start date' });
    }

    const leave = await LeaveRequest.create({
      employee: employee._id,
      leaveType,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      reason,
      status: 'Pending'
    });

    // Notify Admins & HR for review
    await notifyAdminsAndHR(
      'New Leave Request Applied',
      `${employee.fullName} submitted a ${leaveType} leave request from ${new Date(startDate).toLocaleDateString('en-IN')} to ${new Date(endDate).toLocaleDateString('en-IN')}: "${reason}".`,
      'Leave',
      'High',
      '/admin/leave'
    );

    // Dispatch automated WhatsApp notification to HR Manager
    let whatsappStatus = { sent: false };
    try {
      const sDate = new Date(startDate);
      const eDate = new Date(endDate);
      const daysCount = Math.max(1, Math.round((eDate - sDate) / (1000 * 60 * 60 * 24)) + 1);
      whatsappStatus = await sendHRWhatsappAlert({
        name: employee.fullName || 'Employee',
        employeeId: employee.employeeId || '-',
        role: employee.designation || req.user?.role || 'Employee',
        leaveType,
        startDate: sDate.toLocaleDateString('en-IN'),
        endDate: eDate.toLocaleDateString('en-IN'),
        daysCount,
        reason,
      });
    } catch (waErr) {
      console.warn('Non-blocking HR WhatsApp dispatch error:', waErr.message);
    }

    res.status(201).json({ success: true, data: leave, whatsapp: whatsappStatus });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get All Leaves (Admin)
// @route   GET /api/v1/leaves
// @access  Private (Admin)
exports.getAllLeaves = async (req, res) => {
  try {
    const { status, leaveType } = req.query;
    let query = {};
    
    if (status) query.status = status;
    if (leaveType) query.leaveType = leaveType;

    const leaves = await LeaveRequest.find(query)
      .populate('employee', 'fullName employeeId')
      .sort({ createdAt: -1 });

    res.status(200).json({ success: true, count: leaves.length, data: leaves });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Update Leave Status (Admin)
// @route   PUT /api/v1/leaves/:id
// @access  Private (Admin)
exports.updateLeaveStatus = async (req, res) => {
  try {
    const { status } = req.body;
    
    if (!['Approved', 'Rejected', 'Pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' });
    }

    let leave = await LeaveRequest.findById(req.params.id);
    if (!leave) return res.status(404).json({ success: false, message: 'Leave request not found' });

    leave.status = status;
    leave.approvedBy = req.user._id;
    leave.approvedAt = new Date();
    
    await leave.save();
    
    // Return populated leave for frontend update
    leave = await LeaveRequest.findById(req.params.id).populate('employee', 'fullName employeeId');

    res.status(200).json({ success: true, data: leave });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
