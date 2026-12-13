const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Protect routes
exports.protect = async (req, res, next) => {
  let token;

  if (req.cookies.token) {
    token = req.cookies.token;
  } else if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await User.findById(decoded.id);

    if (!req.user) {
      return res.status(401).json({ success: false, message: 'User not found' });
    }

    if (req.user.status === 'pending' || req.user.status === 'rejected') {
      return res.status(403).json({ success: false, message: 'Account is pending or rejected' });
    }

    const userStatusLower = String(req.user.status || '').toLowerCase();
    if (['inactive', 'suspended', 'blocked'].includes(userStatusLower)) {
      const isReadOnlyMethod = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
      const isLogoutRoute = (req.originalUrl || '').includes('/auth/logout');
      if (!isReadOnlyMethod && !isLogoutRoute) {
        return res.status(403).json({
          success: false,
          accountBlocked: true,
          message: '🔒 Your account has been blocked by Admin. You can view your records up to your last active session, but new actions are disabled.'
        });
      }
    }

    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
  }
};

// Grant access to specific roles
exports.authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ 
        success: false, 
        message: `User role ${req.user.role} is not authorized to access this route`
      });
    }
    next();
  };
};
