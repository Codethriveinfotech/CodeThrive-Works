const Task = require('../models/Task');
const TaskActivity = require('../models/TaskActivity');
const Employee = require('../models/Employee');

// Helper for Audit Logging
const logActivity = async (taskId, userId, action, prev, next, comment = '') => {
  await TaskActivity.create({
    task: taskId,
    user: userId,
    action,
    previousValue: prev,
    newValue: next,
    comment
  });
};

// @desc    Admin/TeamLead creates and assigns a task
// @route   POST /api/v1/tasks
// @access  Private (Admin/HR/TeamLead)
exports.createTask = async (req, res) => {
  try {
    if (req.body.assignedTo) {
      const targetEmp = await Employee.findById(req.body.assignedTo).catch(() => null);
      const tSt = String(targetEmp?.status || '').trim().toLowerCase();
      if (targetEmp && ['inactive', 'suspended', 'blocked'].includes(tSt)) {
        const bDate = targetEmp.blockedAt || targetEmp.blocked_at
          ? new Date(targetEmp.blockedAt || targetEmp.blocked_at).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
          : '';
        return res.status(403).json({
          success: false,
          accountBlocked: true,
          message: `This Employee ID (${targetEmp.employeeId || ''}) is blocked${bDate ? ` (since ${bDate})` : ''}. Tasks cannot be created or assigned.`
        });
      }
    }

    const existingTasks = await Task.find();
    let maxNum = 100;
    (existingTasks || []).forEach(t => {
      const m = String(t.taskId || '').match(/^TSK-(\d+)$/i);
      if (m) {
        const n = parseInt(m[1], 10);
        if (!isNaN(n) && n > maxNum) maxNum = n;
      }
    });
    const taskId = `TSK-${String(maxNum + 1).padStart(3, '0')}`;

    const taskPayload = {
      ...req.body,
      taskId,
      assignedBy: req.user._id
    };
    if (!taskPayload.dueDate || String(taskPayload.dueDate).trim() === '') {
      delete taskPayload.dueDate;
    }

    const task = await Task.create(taskPayload);

    try {
      await logActivity(task._id, req.user._id, 'Task Created & Assigned', null, task.status);
    } catch (logErr) {
      console.warn('Task activity log skipped:', logErr.message);
    }

    const populated = await Task.findById(task._id).populate('assignedTo', 'fullName employeeId department designation').catch(() => task);

    res.status(201).json({ success: true, data: populated || task });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Employee updates task progress
// @route   PUT /api/v1/tasks/:id/progress
// @access  Private (Assigned Employee)
exports.updateTaskProgress = async (req, res) => {
  try {
    const { progressPercentage, status, comment, links } = req.body;
    let task = await Task.findById(req.params.id);

    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });

    // Ensure only assigned employee or admin can update
    const employee = await Employee.findOne({ user: req.user._id });
    const assignedToIdStr = String(task.assignedTo?._id || task.assignedTo || '');
    const empIdStr = String(employee?._id || '');
    if (assignedToIdStr !== empIdStr && !['admin', 'superadmin', 'hr', 'teamlead'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized to update this task' });
    }

    const prevProgress = task.progressPercentage;
    const prevStatus = task.status;

    let nextProgress = progressPercentage !== undefined ? Number(progressPercentage) : task.progressPercentage;
    let nextStatus = status !== undefined ? status : task.status;

    if (status === 'Completed' || nextProgress >= 100) {
      nextStatus = 'Completed';
      nextProgress = 100;
    } else if (nextProgress > 0 && nextProgress < 100) {
      nextStatus = 'In Progress';
    } else if (status === 'In Progress' && (nextProgress <= 0 || nextProgress >= 100)) {
      nextStatus = 'In Progress';
      nextProgress = 50;
    } else if (status === 'Pending' || nextProgress <= 0) {
      nextStatus = 'Pending';
      nextProgress = 0;
    }

    task.progressPercentage = Math.max(0, Math.min(100, Number(nextProgress) || 0));
    task.status = nextStatus;

    await task.save();
    await task.populate('assignedTo', 'employeeId name fullName');
    await task.populate('assignedBy', 'name email');

    // Log the change safely
    try {
      if (prevProgress !== task.progressPercentage) {
        await logActivity(task._id, req.user._id, 'Progress Updated', `${prevProgress}%`, `${task.progressPercentage}%`, comment);
      }
      if (prevStatus !== task.status) {
        await logActivity(task._id, req.user._id, 'Status Changed', prevStatus, task.status, comment);
      }
    } catch (logErr) {
      console.warn('Task activity log skipped:', logErr.message);
    }

    res.status(200).json({ success: true, data: task });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Helper to identify un-uploaded seed/dummy tasks by exact demo titles only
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

// @desc    Get Employee's Tasks
// @route   GET /api/v1/tasks/my-tasks
// @access  Private (Employee)
exports.getMyTasks = async (req, res) => {
  try {
    const employee = await Employee.findOne({ user: req.user._id });
    if (!employee) return res.status(200).json({ success: true, count: 0, data: [] });
    
    const rawTasks = await Task.find({ assignedTo: employee._id }).populate('assignedTo', 'fullName employeeId department designation').sort('-createdAt');
    const tasks = (rawTasks || []).filter(t => !isSeedTask(t));
    res.status(200).json({ success: true, count: tasks.length, data: tasks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get all tasks (Admin)
// @route   GET /api/v1/tasks
// @access  Private (Admin)
exports.getAllTasks = async (req, res) => {
  try {
    const rawTasks = await Task.find().populate('assignedTo', 'fullName employeeId department designation').sort('-createdAt');
    const tasks = (rawTasks || []).filter(t => !isSeedTask(t));
    res.status(200).json({ success: true, count: tasks.length, data: tasks });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Update task details (Admin)
// @route   PUT /api/v1/tasks/:id
// @access  Private (Admin)
exports.updateTask = async (req, res) => {
  try {
    const updateBody = { ...req.body };
    delete updateBody._id;
    delete updateBody.id;
    if (updateBody.dueDate === '') updateBody.dueDate = null;

    const task = await Task.findByIdAndUpdate(req.params.id, updateBody, { new: true, runValidators: true });
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    const populated = await Task.findById(task._id).populate('assignedTo', 'fullName employeeId department designation').catch(() => task);
    res.status(200).json({ success: true, data: populated || task });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Delete task (Admin)
// @route   DELETE /api/v1/tasks/:id
// @access  Private (Admin)
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ success: false, message: 'Task not found' });
    await Task.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Task deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
