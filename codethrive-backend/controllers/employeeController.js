const User = require('../models/User');
const Employee = require('../models/Employee');

// @desc    Get all employees
// @route   GET /api/v1/employees
// @access  Private (Admin/HR/TeamLead)
exports.getEmployees = async (req, res) => {
  try {
    let query = {};
    if (req.user.role === 'teamlead') {
      // Find the employee doc for this user to get their _id
      const currentUserEmp = await Employee.findOne({ user: req.user._id });
      if (currentUserEmp) {
        query.reportingManager = currentUserEmp._id;
      } else {
        return res.status(200).json({ success: true, count: 0, data: [] });
      }
    }
    
    const allEmployees = await Employee.find(query).populate('user', 'email role status');
    const employees = allEmployees.filter(emp => {
      const role = (emp.user?.role || emp.role || '').toLowerCase();
      const empId = (emp.employeeId || '').toUpperCase();
      const name = (emp.fullName || '').toLowerCase();
      const email = (emp.personalEmailAddress || emp.email || emp.user?.email || '').toLowerCase();
      if (['admin', 'superadmin'].includes(role)) return false;
      if (empId === 'CTI-ADM-001' || empId.startsWith('CTI-ADM')) return false;
      if (name.includes('codethrive admin') || name === 'system administrator') return false;
      if (email === 'admin@codethrive.com') return false;
      return true;
    });

    // Always sort employees alphabetically A-Z by full name
    employees.sort((a, b) => {
      const nameA = (a.fullName || '').trim().toLowerCase();
      const nameB = (b.fullName || '').trim().toLowerCase();
      return nameA.localeCompare(nameB);
    });

    // Normalize status consistently across Employee and User records
    employees.forEach(emp => {
      const eSt = String(emp.status || '').trim().toLowerCase();
      const uSt = String(emp.user?.status || '').trim().toLowerCase();
      if (['inactive', 'suspended', 'blocked'].includes(eSt) || ['inactive', 'suspended', 'blocked'].includes(uSt)) {
        emp.status = 'Inactive';
        if (emp.user && typeof emp.user === 'object') emp.user.status = 'inactive';
      } else if (eSt === 'pending' || uSt === 'pending') {
        emp.status = 'Pending';
        if (emp.user && typeof emp.user === 'object') emp.user.status = 'pending';
      }
      if (!emp.blockedAt && emp.blocked_at) emp.blockedAt = emp.blocked_at;
      if (!emp.blockedPeriods && emp.blocked_periods) emp.blockedPeriods = emp.blocked_periods;
      if (typeof emp.blockedPeriods === 'string') {
        try { emp.blockedPeriods = JSON.parse(emp.blockedPeriods); } catch { emp.blockedPeriods = []; }
      }
      if (!Array.isArray(emp.blockedPeriods)) emp.blockedPeriods = [];
    });

    res.status(200).json({ success: true, count: employees.length, data: employees });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Add new employee directly (Admin)
exports.addEmployee = async (req, res) => {
  try {
    const { personalEmailAddress, personalPhoneNumber, fullName, password, role, designation } = req.body;
    const existingEmployee = await Employee.findOne({ $or: [{ personalEmailAddress }, { personalPhoneNumber }] });
    if (existingEmployee) {
      return res.status(400).json({ success: false, message: 'Email or Phone already registered' });
    }
    
    const year = new Date().getFullYear();
    let employeeId = req.body.employeeId;
    if (!employeeId) {
      const count = await Employee.countDocuments();
      employeeId = `CTI-${year}-${String(count + 1).padStart(3, '0')}`;
    }

    let existingEmpId = await Employee.findOne({ employeeId });
    if (existingEmpId) {
      const rand = Math.floor(100 + Math.random() * 900);
      employeeId = `${employeeId.replace(/-\d{3}$/, '')}-${rand}`;
    }
    
    const userRole = role ? role.toLowerCase() : 'employee';
    let user = await User.findOne({ email: personalEmailAddress });
    if (!user) {
      user = await User.create({
        email: personalEmailAddress,
        password: password || '123456',
        role: userRole,
        status: 'active'
      });
    }

    const newEmployee = await Employee.create({
      ...req.body,
      user: user._id,
      employeeId,
      designation: designation || req.body.designation || 'Employee',
      status: req.body.status || 'Active'
    });

    const populatedEmp = await Employee.findById(newEmployee._id).populate('user', 'email role status');
    res.status(201).json({ success: true, data: populatedEmp });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get single employee
// @route   GET /api/v1/employees/:id
// @access  Private
exports.getEmployee = async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id).populate('user', 'email role status');
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    // RBAC: If employee/intern, can only view self
    if (['employee', 'intern'].includes(req.user.role)) {
      if (employee.user?.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Not authorized to view this profile' });
      }
    }

    if (employee) {
      if (typeof employee.emergencyContact === 'string') {
        try { employee.emergencyContact = JSON.parse(employee.emergencyContact); } catch {
          employee.emergencyContact = { name: employee.emergencyContact, phone: '', relationship: '' };
        }
      } else if (!employee.emergencyContact && employee.emergency_contact_details) {
        employee.emergencyContact = employee.emergency_contact_details;
      }
      const eSt = String(employee.status || '').trim().toLowerCase();
      const uSt = String(employee.user?.status || '').trim().toLowerCase();
      if (['inactive', 'suspended', 'blocked'].includes(eSt) || ['inactive', 'suspended', 'blocked'].includes(uSt)) {
        employee.status = 'Inactive';
        if (employee.user && typeof employee.user === 'object') employee.user.status = 'inactive';
      }
      if (!employee.blockedAt && employee.blocked_at) employee.blockedAt = employee.blocked_at;
      if (!employee.blockedPeriods && employee.blocked_periods) employee.blockedPeriods = employee.blocked_periods;
      if (typeof employee.blockedPeriods === 'string') {
        try { employee.blockedPeriods = JSON.parse(employee.blockedPeriods); } catch { employee.blockedPeriods = []; }
      }
      if (!Array.isArray(employee.blockedPeriods)) employee.blockedPeriods = [];
    }
    res.status(200).json({ success: true, data: employee });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get current logged in employee profile
// @route   GET /api/v1/employees/me
// @access  Private
exports.getMe = async (req, res) => {
  try {
    let employee = await Employee.findOne({ user: req.user._id }).populate('user', 'email role status');
    if (!employee && req.user.email) {
      // Find matching employee by registered email
      employee = await Employee.findOne({
        $or: [
          { personalEmailAddress: req.user.email },
          { companyEmailAddress: req.user.email }
        ]
      }).populate('user', 'email role status');

      if (employee) {
        employee.user = req.user._id;
        await employee.save();
      }
    }

    if (!employee) {
      // Auto-create profile for Admin/User if missing
      const isManagement = ['superadmin', 'admin', 'hr'].includes(req.user.role);
      const roleTitle = req.user.role === 'superadmin' ? 'Super Administrator' : (req.user.role === 'admin' ? 'Administrator' : 'HR Manager');
      const defaultName = req.user.email ? req.user.email.split('@')[0].toUpperCase() : 'ADMINISTRATOR';

      employee = await Employee.create({
        user: req.user._id,
        employeeId: isManagement ? `CTI-ADM-001` : `CTI-EMP-001`,
        fullName: isManagement ? 'System Administrator' : defaultName,
        personalEmailAddress: req.user.email,
        companyEmailAddress: req.user.email,
        personalPhoneNumber: '9876543210',
        designation: roleTitle,
        department: isManagement ? 'System Administration & Management' : 'Engineering',
        employmentType: 'Full-Time',
        status: 'Active',
        workLocation: 'Office'
      });
      employee = await Employee.findById(employee._id).populate('user', 'email role status');
    }
    res.status(200).json({ success: true, data: employee });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Update employee details
// @route   PUT /api/v1/employees/:id
// @access  Private (Admin/HR)
exports.updateEmployee = async (req, res) => {
  try {
    let employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    // Handle photo upload if exists
    if (req.file) {
      req.body.profilePhoto = req.file.path; // Cloudinary URL
    }

    // Synchronize User account changes (role, status, password) if provided
    const targetUserId = employee.user_id || employee.user;
    let userDoc = targetUserId ? await User.findById(targetUserId) : null;
    if (!userDoc && (employee.personalEmailAddress || employee.companyEmailAddress)) {
      userDoc = await User.findOne({ email: employee.personalEmailAddress || employee.companyEmailAddress });
      if (userDoc) {
        req.body.user = userDoc._id;
      }
    }

    const rawNextStatus = req.body.userStatus || req.body.status;
    let normalizedEmpStatus = req.body.status;
    let normalizedUserStatus = null;
    let nextBlockedAt = undefined;
    let existingPeriods = employee.blockedPeriods || employee.blocked_periods || [];
    if (typeof existingPeriods === 'string') {
      try { existingPeriods = JSON.parse(existingPeriods); } catch { existingPeriods = []; }
    }
    if (!Array.isArray(existingPeriods)) existingPeriods = [];
    let nextBlockedPeriods = [...existingPeriods];

    if (rawNextStatus) {
      const lowerSt = String(rawNextStatus).trim().toLowerCase();
      const nowIso = new Date().toISOString();
      if (lowerSt === 'inactive' || lowerSt === 'suspended' || lowerSt === 'blocked') {
        normalizedEmpStatus = 'Inactive';
        normalizedUserStatus = 'inactive';
        nextBlockedAt = employee.blockedAt || employee.blocked_at || new Date();
        if (!nextBlockedPeriods.some(p => p && p.from && !p.to)) {
          nextBlockedPeriods.push({ from: new Date(nextBlockedAt).toISOString(), to: null });
        }
      } else if (lowerSt === 'pending') {
        normalizedEmpStatus = 'Pending';
        normalizedUserStatus = 'pending';
        nextBlockedAt = null;
      } else if (lowerSt === 'active') {
        normalizedEmpStatus = 'Active';
        normalizedUserStatus = 'active';
        nextBlockedAt = null;
        nextBlockedPeriods = nextBlockedPeriods.map(p => (p && p.from && !p.to) ? { ...p, to: nowIso } : p);
      }
      req.body.status = normalizedEmpStatus;
      if (nextBlockedAt !== undefined) req.body.blockedAt = nextBlockedAt;
      req.body.blockedPeriods = nextBlockedPeriods;
    }

    if (
      req.body.salaryStructure !== undefined ||
      req.body.fatherName !== undefined ||
      req.body.age !== undefined ||
      req.body.wifiAccessPolicy !== undefined ||
      req.body.status !== undefined
    ) {
      try {
        const { pool } = require('../config/db');
        if (pool) {
          await pool.query(
            "ALTER TABLE employees ADD COLUMN IF NOT EXISTS salary_structure JSONB, ADD COLUMN IF NOT EXISTS father_name VARCHAR(255), ADD COLUMN IF NOT EXISTS age INTEGER, ADD COLUMN IF NOT EXISTS wifi_access_policy VARCHAR(50) DEFAULT 'any', ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'Active', ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS blocked_periods JSONB DEFAULT '[]'::jsonb;"
          );
          await pool.query(
            "ALTER TABLE users ADD COLUMN IF NOT EXISTS wifi_access_policy VARCHAR(50) DEFAULT 'any', ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'active', ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ;"
          );
          Employee._tableColumns = null;
          User._tableColumns = null;
        }
      } catch (e) {}
    }

    if (userDoc) {
      let userChanged = false;
      if (req.body.userRole || req.body.role) {
        userDoc.role = String(req.body.userRole || req.body.role).toLowerCase();
        userChanged = true;
      }
      if (normalizedUserStatus) {
        userDoc.status = normalizedUserStatus;
        userChanged = true;
      }
      if (nextBlockedAt !== undefined) {
        userDoc.blockedAt = nextBlockedAt;
        userChanged = true;
      }
      if (req.body.password && req.body.password.trim().length > 0) {
        userDoc.password = req.body.password.trim();
        userChanged = true;
      }
      if (req.body.personalEmailAddress) {
        userDoc.email = req.body.personalEmailAddress;
        userChanged = true;
      }
      if (req.body.wifiAccessPolicy !== undefined) {
        userDoc.wifiAccessPolicy = req.body.wifiAccessPolicy;
        userChanged = true;
      }
      if (userChanged) {
        await userDoc.save();
      }
    }

    await Employee.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });
    employee = await Employee.findById(req.params.id).populate('user', 'email role status wifiAccessPolicy blockedAt');

    // Direct SQL persistence guarantee for status / blocked_at across both tables
    if (normalizedEmpStatus || req.body.wifiAccessPolicy !== undefined) {
      try {
        const { pool } = require('../config/db');
        if (pool) {
          if (normalizedEmpStatus) {
            await pool.query(
              'UPDATE employees SET status = $1, blocked_at = $2, blocked_periods = $3::jsonb, updated_at = NOW() WHERE id = $4',
              [normalizedEmpStatus, nextBlockedAt ?? null, JSON.stringify(nextBlockedPeriods), String(employee.id || req.params.id)]
            );
            if (userDoc) {
              await pool.query(
                'UPDATE users SET status = $1, blocked_at = $2, updated_at = NOW() WHERE id = $3',
                [normalizedUserStatus, nextBlockedAt ?? null, String(userDoc.id || userDoc._id)]
              );
            }
          }
          employee = await Employee.findById(req.params.id).populate('user', 'email role status wifiAccessPolicy blockedAt');
        }
      } catch (sqlErr) {
        console.warn('Direct status sync fallback warning:', sqlErr.message);
      }
    }

    res.status(200).json({ success: true, data: employee });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Delete employee
// @route   DELETE /api/v1/employees/:id
// @access  Private (SuperAdmin/Admin)
exports.deleteEmployee = async (req, res) => {
  try {
    const employee = await Employee.findById(req.params.id);
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }

    // Delete associated user account
    if (employee.user) {
      await User.findByIdAndDelete(employee.user);
    }
    await employee.deleteOne();

    res.status(200).json({ success: true, data: {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Update current employee profile (limited fields)
// @route   PUT /api/v1/employees/me
// @access  Private
exports.updateMe = async (req, res) => {
  try {
    let employee = await Employee.findOne({ user: req.user._id });
    if (!employee) {
      const isManagement = ['superadmin', 'admin', 'hr'].includes(req.user.role);
      const roleTitle = req.user.role === 'superadmin' ? 'Super Administrator' : (req.user.role === 'admin' ? 'Administrator' : 'HR Manager');
      employee = await Employee.create({
        user: req.user._id,
        employeeId: isManagement ? `CTI-ADM-001` : `CTI-EMP-001`,
        fullName: req.body.fullName || (isManagement ? 'System Administrator' : 'User'),
        personalEmailAddress: req.user.email,
        personalPhoneNumber: req.body.personalPhoneNumber || '9876543210',
        designation: roleTitle,
        department: isManagement ? 'System Administration & Management' : 'Engineering',
        status: 'Active'
      });
    }

    const updateFields = [
      'fullName', 'fatherName', 'age', 'profilePhoto', 'dateOfBirth', 'gender', 'bloodGroup', 'maritalStatus', 'nationality',
      'personalPhoneNumber', 'personalEmailAddress', 'currentAddress', 'permanentAddress',
      'emergencyContact', 'department', 'designation', 'employmentType', 'dateOfJoining',
      'workLocation', 'reportingManager', 'qualification', 'collegeName', 'graduationYear',
      'previousCompany', 'totalExperience', 'skills', 'technologyKnowledge',
      'bankAccountHolderName', 'bankName', 'accountNumber', 'ifscCode', 'branchName',
      'panNumber', 'aadhaarOrIdentityProofNumber', 'upiId'
    ];

    if (req.body.fatherName !== undefined || req.body.age !== undefined) {
      try {
        const { pool } = require('../config/db');
        if (pool) {
          await pool.query(
            'ALTER TABLE employees ADD COLUMN IF NOT EXISTS father_name VARCHAR(255), ADD COLUMN IF NOT EXISTS age INTEGER;'
          );
          Employee._tableColumns = null;
        }
      } catch (e) {}
    }

    const updateData = {};
    updateFields.forEach(field => {
      if (req.body[field] !== undefined) {
        updateData[field] = req.body[field];
      }
    });

    if (req.body.emergencyContact !== undefined) {
      let ec = req.body.emergencyContact;
      if (typeof ec === 'string') {
        try { ec = JSON.parse(ec); } catch {}
      }
      updateData.emergencyContact = typeof ec === 'object' ? JSON.stringify(ec) : ec;
      updateData.emergency_contact = typeof ec === 'object' ? JSON.stringify(ec) : ec;
      updateData.emergency_contact_details = typeof ec === 'object' ? ec : null;
    }

    // Handle photo upload if file exists
    if (req.file) {
      updateData.profilePhoto = req.file.path;
    }

    employee = await Employee.findByIdAndUpdate(employee._id, updateData, {
      new: true,
      runValidators: true
    });

    // Sync email with User model if personalEmailAddress changed
    if (updateData.personalEmailAddress) {
      await User.findByIdAndUpdate(req.user._id, { email: updateData.personalEmailAddress });
    }

    if (employee) {
      if (typeof employee.emergencyContact === 'string') {
        try { employee.emergencyContact = JSON.parse(employee.emergencyContact); } catch {}
      } else if (!employee.emergencyContact && employee.emergency_contact_details) {
        employee.emergencyContact = employee.emergency_contact_details;
      }
    }
    res.status(200).json({ success: true, data: employee });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
