const Student = require('../models/student');
const User = require('../models/user');
const Company = require('../models/company');
const Registration = require('../models/registration');
const bcrypt = require('bcrypt');
const { sendEmail, getRegistrationEmailHtml, getStageProgressionEmailHtml } = require('../utils/emailService');

const groupCompaniesByCategory = (companies) => {
  return companies.reduce((groups, company) => {
    const category = company.companyCategory || 'Other';
    if (!groups[category]) {
      groups[category] = [];
    }
    groups[category].push({
      name: company.name,
      email: company.email
    });
    return groups;
  }, {});
};

exports.getDashboard = async (req, res) => {
  try {
    const { email } = req.query;
    const companies = await Company.find({ approved: true }).lean();
    const categories = groupCompaniesByCategory(companies);

    let appliedCount = 0;
    let applications = [];
    if (email) {
      const emailKey = email.toLowerCase();
      appliedCount = await Registration.countDocuments({ studentEmail: emailKey });
      applications = await Registration.find({ studentEmail: emailKey }).sort({ createdAt: -1 }).lean();
    }

    res.json({
      college: 'Ganpat University',
      year: '2026-27',
      message: 'Placement dashboard is ready.',
      stats: [
        { label: 'Active recruiters', value: '150+' },
        { label: 'Students placed', value: '1,200+' },
        { label: 'Average package', value: '₹6 LPA' },
        { label: 'Campus drives', value: '30+' }
      ],
      appliedCount,
      applications,
      featuredStudent: Student.getProfile(),
      companyCategories: Object.keys(categories).map((category) => ({
        category,
        companies: categories[category]
      }))
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ success: false, message: 'Unable to load dashboard.' });
  }
};

exports.registerForPlacement = async (req, res) => {
  try {
    const { studentEmail, studentName, enrollment, companyName, cgpa, backlogs } = req.body;
    let resumeLink = req.body.resumeLink;

    if (req.file) {
      resumeLink = `/uploads/${req.file.filename}`;
    }

    if (!studentEmail || !studentName || !enrollment || !companyName || !cgpa || !resumeLink) {
      if (req.file) {
        const fs = require('fs');
        fs.unlink(req.file.path, () => {});
      }
      return res.status(400).json({ success: false, message: 'All fields are required.' });
    }

    const emailKey = studentEmail.toLowerCase();
    const existingRegistration = await Registration.findOne({ studentEmail: emailKey, companyName });
    if (existingRegistration) {
      if (req.file) {
        const fs = require('fs');
        fs.unlink(req.file.path, () => {});
      }
      return res.status(400).json({ success: false, message: 'You have already registered for ' + companyName });
    }

    const registration = await Registration.create({
      studentEmail: emailKey,
      studentName,
      enrollment,
      companyName,
      cgpa,
      backlogs: backlogs || 0,
      resumeLink
    });

    // Send automated email notification (runs asynchronously so request is not blocked)
    const emailHtml = getRegistrationEmailHtml(studentName, companyName, cgpa);
    sendEmail({
      to: emailKey,
      subject: `Application Submitted: ${companyName} Hiring Drive`,
      html: emailHtml
    }).catch(err => console.error('Error sending registration confirmation email:', err));

    res.json({ success: true, message: 'Successfully registered for ' + companyName, registration });
  } catch (error) {
    if (req.file) {
      const fs = require('fs');
      fs.unlink(req.file.path, () => {});
    }
    console.error('Registration error:', error);
    res.status(500).json({ success: false, message: 'Unable to register at this time.' });
  }
};

exports.getAdminDashboard = async (req, res) => {
  try {
    const studentCount = await User.countDocuments({ role: 'student' });
    const companyCount = await Company.countDocuments();
    const registrationCount = await Registration.countDocuments();

    const registrations = await Registration.find().sort({ createdAt: -1 }).lean();
    const companies = await Company.find().lean();
    const students = await User.find({ role: 'student' }).lean();

    // Calculate average CGPA
    const avgCgpaResult = await Registration.aggregate([
      { $group: { _id: null, avgCgpa: { $avg: '$cgpa' } } }
    ]);
    const averageCgpa = avgCgpaResult.length > 0 ? avgCgpaResult[0].avgCgpa.toFixed(2) : '0.00';

    // Calculate placement ratio
    let placedCount = 0;
    let unplacedCount = 0;
    const branchStats = {};

    students.forEach(student => {
      const isPlaced = student.placementStatus && student.placementStatus !== 'Not placed yet' && student.placementStatus.trim() !== '';
      if (isPlaced) {
        placedCount++;
      } else {
        unplacedCount++;
      }

      const branchName = student.branch || 'Other';
      if (!branchStats[branchName]) {
        branchStats[branchName] = { total: 0, placed: 0 };
      }
      branchStats[branchName].total++;
      if (isPlaced) {
        branchStats[branchName].placed++;
      }
    });

    // Calculate recruitment pipeline stages counts
    const stageStats = {
      applied: 0,
      written_test: 0,
      technical_interview: 0,
      hr_round: 0,
      offered: 0,
      rejected: 0
    };

    registrations.forEach(reg => {
      const stg = reg.stage || 'applied';
      if (stageStats[stg] !== undefined) {
        stageStats[stg]++;
      }
    });

    res.json({
      success: true,
      stats: {
        students: studentCount,
        companies: companyCount,
        applications: registrationCount,
        avgCgpa: averageCgpa,
        placementRatio: {
          placed: placedCount,
          unplaced: unplacedCount
        },
        branchStats,
        stageStats
      },
      registrations,
      companies,
      students
    });
  } catch (error) {
    console.error('Admin dashboard error:', error);
    res.status(500).json({ success: false, message: 'Unable to load admin dashboard data.' });
  }
};

exports.adminUpdateStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, enrollment, email, branch, semester, placementStatus, package, password } = req.body;

    const user = await User.findById(id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    if (name !== undefined) user.name = name;
    if (enrollment !== undefined) user.enrollment = enrollment.toLowerCase();
    if (email !== undefined) user.email = email.toLowerCase();
    if (branch !== undefined) user.branch = branch;
    if (semester !== undefined) user.semester = semester;
    if (placementStatus !== undefined) user.placementStatus = placementStatus;
    if (package !== undefined) user.package = package;
    if (password !== undefined && password.trim() !== '') {
      user.password = await bcrypt.hash(password, 10);
    }

    await user.save();
    res.json({ success: true, message: 'Student details updated successfully.' });
  } catch (error) {
    console.error('adminUpdateStudent error:', error);
    res.status(500).json({ success: false, message: 'Failed to update student details.' });
  }
};

exports.adminDeleteStudent = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findById(id);
    if (!user || user.role !== 'student') {
      return res.status(404).json({ success: false, message: 'Student account not found.' });
    }

    await User.findByIdAndDelete(id);
    await Registration.deleteMany({ studentEmail: user.email });

    res.json({ success: true, message: 'Student account deleted successfully.' });
  } catch (error) {
    console.error('adminDeleteStudent error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete student account.' });
  }
};

exports.adminUpdateCompany = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, companyCategory } = req.body;

    const company = await Company.findById(id);
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found.' });
    }

    if (name !== undefined) company.name = name;
    if (email !== undefined) company.email = email.toLowerCase();
    if (companyCategory !== undefined) company.companyCategory = companyCategory;

    await company.save();
    res.json({ success: true, message: 'Company details updated successfully.' });
  } catch (error) {
    console.error('adminUpdateCompany error:', error);
    res.status(500).json({ success: false, message: 'Failed to update company details.' });
  }
};

exports.adminDeleteCompany = async (req, res) => {
  try {
    const { id } = req.params;
    const company = await Company.findById(id);
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company not found.' });
    }

    await Company.findByIdAndDelete(id);
    await Registration.deleteMany({ companyName: company.name });

    res.json({ success: true, message: 'Company deleted successfully.' });
  } catch (error) {
    console.error('adminDeleteCompany error:', error);
    res.status(500).json({ success: false, message: 'Failed to delete company.' });
  }
};

exports.adminApproveCompany = async (req, res) => {
  try {
    const { id } = req.params;
    const company = await Company.findById(id);
    if (!company) {
      return res.status(404).json({ success: false, message: 'Company request not found.' });
    }
    company.approved = true;
    await company.save();
    res.json({ success: true, message: 'Company approved successfully.' });
  } catch (error) {
    console.error('adminApproveCompany error:', error);
    res.status(500).json({ success: false, message: 'Failed to approve company.' });
  }
};

exports.getCompanyDashboard = async (req, res) => {
  try {
    const { companyName } = req.query;
    if (!companyName) {
      return res.status(400).json({ success: false, message: 'Missing company name.' });
    }

    const registrations = await Registration.find({ companyName }).sort({ createdAt: -1 }).lean();

    const studentCount = registrations.length;
    const avgCgpaResult = await Registration.aggregate([
      { $match: { companyName } },
      { $group: { _id: null, avgCgpa: { $avg: '$cgpa' } } }
    ]);
    const averageCgpa = avgCgpaResult.length > 0 ? avgCgpaResult[0].avgCgpa.toFixed(2) : '0.00';

    const eligibleCount = await Registration.countDocuments({ companyName, backlogs: 0 });

    res.json({
      success: true,
      stats: {
        totalApplicants: studentCount,
        avgCgpa: averageCgpa,
        eligibleApplicants: eligibleCount
      },
      registrations
    });
  } catch (error) {
    console.error('Company dashboard error:', error);
    res.status(500).json({ success: false, message: 'Unable to load company dashboard data.' });
  }
};

exports.updateCandidateStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!['accepted', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status value.' });
    }

    const registration = await Registration.findById(id);
    if (!registration) {
      return res.status(404).json({ success: false, message: 'Registration record not found.' });
    }

    // Verify that the logged-in company is the owner of this placement drive
    if (req.user.role === 'company' && registration.companyName !== req.user.name) {
      return res.status(403).json({ success: false, message: 'Unauthorized to update this candidate.' });
    }

    registration.status = status;
    await registration.save();

    res.json({ success: true, message: `Candidate status updated to ${status} successfully.` });
  } catch (error) {
    console.error('updateCandidateStatus error:', error);
    res.status(500).json({ success: false, message: 'Failed to update candidate status.' });
  }
};

exports.updateCandidateStage = async (req, res) => {
  try {
    const { id } = req.params;
    const { stage } = req.body;

    const allowedStages = ['applied', 'written_test', 'technical_interview', 'hr_round', 'offered', 'rejected'];
    if (!allowedStages.includes(stage)) {
      return res.status(400).json({ success: false, message: 'Invalid stage value.' });
    }

    const registration = await Registration.findById(id);
    if (!registration) {
      return res.status(404).json({ success: false, message: 'Registration record not found.' });
    }

    // Verify that the logged-in company is the owner of this placement drive
    if (req.user.role === 'company' && registration.companyName !== req.user.name) {
      return res.status(403).json({ success: false, message: 'Unauthorized to update this candidate.' });
    }

    registration.stage = stage;

    // Sync status field for backward compatibility
    if (stage === 'offered') {
      registration.status = 'accepted';
    } else if (stage === 'rejected') {
      registration.status = 'rejected';
    } else {
      registration.status = 'pending';
    }

    await registration.save();

    // Send automated email notification of stage progress (runs asynchronously)
    const stageEmailHtml = getStageProgressionEmailHtml(registration.studentName, registration.companyName, stage);
    sendEmail({
      to: registration.studentEmail,
      subject: `Status Update: ${registration.companyName} Placement Drive`,
      html: stageEmailHtml
    }).catch(err => console.error('Error sending stage progression notification email:', err));

    res.json({ success: true, message: `Candidate stage updated to ${stage} successfully.` });
  } catch (error) {
    console.error('updateCandidateStage error:', error);
    res.status(500).json({ success: false, message: 'Failed to update candidate stage.' });
  }
};
