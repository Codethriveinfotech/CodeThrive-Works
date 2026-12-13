const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const zlib = require('zlib');
const { connectDB, query } = require('./config/db');
const path = require('path');

// Load env vars
dotenv.config();


// Route files
const authRoutes = require('./routes/authRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const taskRoutes = require('./routes/taskRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const payrollRoutes = require('./routes/payrollRoutes');
const reportRoutes = require('./routes/reportRoutes');
const timesheetRoutes = require('./routes/timesheetRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const dailyReportRoutes = require('./routes/dailyReportRoutes');
const meetingRoutes = require('./routes/meetingRoutes');
const documentRoutes = require('./routes/documentRoutes');
const supportRoutes = require('./routes/supportRoutes');
const leaveRoutes = require('./routes/leaveRoutes');
const adminAttendanceRoutes = require('./routes/adminAttendanceRoutes');
const companyRoutes = require('./routes/companyRoutes');

const app = express();

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Cookie parser
app.use(cookieParser());

// Security headers
app.use(helmet({ crossOriginResourcePolicy: false }));

// Lightweight gzip compression for JSON API responses (>1KB) to speed up page loads
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip')) return next();

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    try {
      const payload = JSON.stringify(body);
      if (payload.length < 1024 || res.headersSent) {
        return originalJson(body);
      }
      zlib.gzip(payload, (err, compressed) => {
        if (err || res.headersSent) {
          return originalJson(body);
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', compressed.length);
        res.send(compressed);
      });
      return res;
    } catch {
      return originalJson(body);
    }
  };
  next();
});

// Enable CORS
app.use(cors({
  origin: true,
  credentials: true
}));

// Serve static uploads folder
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Rate limiting (set high limit for development & internal workspace portal)
const limiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 mins
  max: 100000 // 100,000 requests per windowMs (prevents false rate limiting during active sessions)
});
app.use(limiter);

// Mount routers
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/attendance', attendanceRoutes);
app.use('/api/v1/tasks', taskRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/payroll', payrollRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/timesheet', timesheetRoutes);
app.use('/api/v1/employees', employeeRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/daily-reports', dailyReportRoutes);
app.use('/api/v1/meetings', meetingRoutes);
app.use('/api/v1/documents', documentRoutes);
app.use('/api/v1/support', supportRoutes);
app.use('/api/v1/leaves', leaveRoutes);
app.use('/api/v1/admin/attendance', adminAttendanceRoutes);
app.use('/api/v1/company', companyRoutes);

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({ status: 'ok', uptime: process.uptime(), timestamp: Date.now() });
});

app.get('/', (req, res) => {
  res.send('CodeThrive API is running...');
});

const PORT = process.env.PORT || 5000;

// Connect to Neon PostgreSQL database, then start express server
connectDB().then(async () => {
  try {
    const adminCheck = await query('SELECT * FROM users WHERE email = $1', ['admin@codethrive.com']);
    if (adminCheck.rows.length === 0) {
      console.log('Admin user missing in Neon PostgreSQL. Run node setupNeonPostgres.js to seed.');
    } else {
      console.log('⚡ Admin user verified on Neon PostgreSQL (admin@codethrive.com)');
    }
  } catch (err) {
    console.error('Failed to verify admin on Neon PostgreSQL:', err.message);
  }

  app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);

    // Self-ping to keep Render cloud server continuously warm and prevent cold-start lag
    const https = require('https');
    setInterval(() => {
      https.get('https://codethrive-backend.onrender.com/api/v1/health', () => {}).on('error', () => {});
    }, 10 * 60 * 1000); // Every 10 mins
  });
});
