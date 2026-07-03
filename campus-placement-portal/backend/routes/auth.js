const express = require('express');
const { login, register, updateStudentProfile } = require('../controllers/authController');
const { authenticateToken, requireRole } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/login', login);
router.post('/register', register);
router.post('/student/profile', authenticateToken, requireRole(['student']), updateStudentProfile);


module.exports = router;
