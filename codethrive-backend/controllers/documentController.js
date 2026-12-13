const Document = require('../models/Document');
const Employee = require('../models/Employee');
const { notifyAdminsAndHR } = require('./notificationController');

// @desc    Upload a document
// @route   POST /api/v1/documents
// @access  Private (Employee/Admin)
exports.uploadDocument = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload a file' });
    }

    const { title, documentType, isPublic, targetEmployeeId, ownerId: explicitOwnerId } = req.body;
    let ownerId = null;

    if (!isPublic || isPublic === 'false') {
      const requestedTarget = explicitOwnerId || targetEmployeeId;
      if (requestedTarget && requestedTarget !== 'company' && ['admin', 'superadmin', 'hr'].includes((req.user?.role || '').toLowerCase())) {
        let targetEmp = await Employee.findById(requestedTarget).catch(() => null);
        if (!targetEmp) {
          targetEmp = await Employee.findOne({ employeeId: requestedTarget }).catch(() => null);
        }
        if (targetEmp) {
          if (['inactive', 'suspended', 'blocked'].includes(String(targetEmp.status || '').trim().toLowerCase())) {
            return res.status(403).json({
              success: false,
              accountBlocked: true,
              message: `This Employee ID (${targetEmp.employeeId || ''}) is blocked. Documents cannot be sent or uploaded for this account.`
            });
          }
          ownerId = targetEmp._id;
        }
      }
      if (!ownerId) {
        const employee = await Employee.findOne({ user: req.user._id });
        if (employee) {
          if (['inactive', 'suspended', 'blocked'].includes(String(employee.status || '').trim().toLowerCase())) {
            return res.status(403).json({
              success: false,
              accountBlocked: true,
              message: `Your account (${employee.employeeId || ''}) is blocked. Documents cannot be uploaded.`
            });
          }
          ownerId = employee._id;
        }
      }
    }

    const doc = await Document.create({
      title,
      documentType,
      owner: ownerId,
      uploadedBy: req.user._id,
      fileUrl: req.file.path.startsWith('http') ? req.file.path : `uploads/${req.file.filename}`,
      isPublic: isPublic === 'true'
    });

    // Notify admins if uploaded by an employee
    if (req.user.role === 'employee' || !['admin', 'superadmin', 'hr'].includes(req.user.role)) {
      const uploaderName = (req.user && (req.user.fullName || req.user.name)) || 'An employee';
      await notifyAdminsAndHR(
        'New Document Uploaded',
        `${uploaderName} uploaded "${title || documentType || 'Document'}".`,
        'Document',
        'Low',
        '/admin/documents'
      );
    }

    res.status(201).json({ success: true, data: doc });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Get my documents (and public policies)
// @route   GET /api/v1/documents
// @access  Private
exports.getDocuments = async (req, res) => {
  try {
    const employee = await Employee.findOne({ user: req.user._id });
    
    let query = {
      $or: [
        { isPublic: true }
      ]
    };
    
    if (employee) {
      query.$or.push({ owner: employee._id });
    }

    // Admin can see everything if they want, but let's keep it simple: Employee gets their docs + public
    if (['admin', 'superadmin', 'hr'].includes(req.user.role)) {
      query = {}; // Admin sees all docs
    }

    const docs = await Document.find(query).populate('owner', 'fullName employeeId').sort('-createdAt');
    res.status(200).json({ success: true, count: docs.length, data: docs });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// @desc    Delete document
// @route   DELETE /api/v1/documents/:id
// @access  Private
exports.deleteDocument = async (req, res) => {
  try {
    const doc = await Document.findById(req.params.id);
    if (!doc) return res.status(404).json({ success: false, message: 'Document not found' });

    // Only uploader or admin can delete
    if (doc.uploadedBy.toString() !== req.user._id.toString() && !['admin', 'superadmin', 'hr'].includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await Document.findByIdAndDelete(req.params.id);
    res.status(200).json({ success: true, message: 'Document deleted' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
