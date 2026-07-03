const express = require('express');
const { 
  getDashboard, 
  registerForPlacement, 
  getAdminDashboard,
  adminUpdateStudent,
  adminDeleteStudent,
  adminUpdateCompany,
  adminDeleteCompany,
  adminApproveCompany,
  getCompanyDashboard,
  updateCandidateStatus,
  updateCandidateStage
} = require('../controllers/placementController');
const { authenticateToken, requireRole } = require('../middleware/authMiddleware');
const upload = require('../middleware/uploadMiddleware');

const router = express.Router();

router.get('/dashboard', authenticateToken, getDashboard);
router.post('/register', authenticateToken, requireRole(['student']), upload.single('resume'), registerForPlacement);
router.get('/admin-dashboard', authenticateToken, requireRole(['admin']), getAdminDashboard);
router.get('/company-dashboard', authenticateToken, requireRole(['company']), getCompanyDashboard);

// Admin CRUD operations
router.put('/admin/student/:id', authenticateToken, requireRole(['admin']), adminUpdateStudent);
router.delete('/admin/student/:id', authenticateToken, requireRole(['admin']), adminDeleteStudent);
router.put('/admin/company/:id', authenticateToken, requireRole(['admin']), adminUpdateCompany);
router.delete('/admin/company/:id', authenticateToken, requireRole(['admin']), adminDeleteCompany);
router.put('/admin/company/approve/:id', authenticateToken, requireRole(['admin']), adminApproveCompany);

// Recruiter selection operations
router.put('/candidate/status/:id', authenticateToken, requireRole(['company']), updateCandidateStatus);
router.put('/candidate/stage/:id', authenticateToken, requireRole(['company']), updateCandidateStage);

module.exports = router;
