const bcrypt = require('bcrypt');
const User = require('../models/user');
const Company = require('../models/company');
const jwt = require('jsonwebtoken');

exports.register = async (req, res) => {
  const { role, name, email, password, enrollment } = req.body;

  if (!role || !name || !email || !password) {
    return res.status(400).json({ success: false, message: 'Role, name, email, and password are required.' });
  }

  const normalizedRole = role.toLowerCase();

  if (!['student', 'admin', 'company'].includes(normalizedRole)) {
    return res.status(400).json({ success: false, message: 'Invalid role selected.' });
  }

  if (normalizedRole === 'student' && !enrollment) {
    return res.status(400).json({ success: false, message: 'Enrollment number is required for student registration.' });
  }

  try {
    if (normalizedRole === 'company') {
      const existingCompany = await Company.findOne({ email: email.trim().toLowerCase() });

      if (existingCompany) {
        return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const companyData = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        companyCategory: req.body.companyCategory || 'IT',
        password: hashedPassword
      };

      await Company.create(companyData);

      return res.status(201).json({ success: true, message: 'Registration successful. You can now sign in.' });
    }

    const existingUser = await User.findOne({ email: email.trim().toLowerCase() });

    if (existingUser) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const userData = {
      role: normalizedRole,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password: hashedPassword
    };

    if (normalizedRole === 'student') {
      userData.enrollment = enrollment.trim().toLowerCase();
    }

    await User.create(userData);

    return res.status(201).json({ success: true, message: 'Registration successful. You can now sign in.' });
  } catch (error) {
    console.error('Registration error:', error);
    return res.status(500).json({ success: false, message: 'Registration failed due to a server error.' });
  }
};

exports.login = async (req, res) => {
  const { role, email, password, enrollment } = req.body;

  if (!role || !email || !password || (role.toLowerCase() === 'student' && !enrollment)) {
    return res.status(400).json({ success: false, message: 'Role, email, password, and enrollment are required for student login.' });
  }

  const normalizedRole = role.toLowerCase();

  if (!['student', 'admin', 'company'].includes(normalizedRole)) {
    return res.status(400).json({ success: false, message: 'Invalid role selected.' });
  }

  try {
    if (normalizedRole === 'company') {
      const company = await Company.findOne({ email: email.trim().toLowerCase() });

      if (!company) {
        return res.status(401).json({ success: false, message: 'Invalid credentials for the selected role.' });
      }

      const isPasswordValid = await bcrypt.compare(password, company.password);

      if (!isPasswordValid) {
        return res.status(401).json({ success: false, message: 'Invalid credentials for the selected role.' });
      }

      const token = jwt.sign(
        { id: company._id, email: company.email, role: 'company', name: company.name },
        process.env.JWT_SECRET || 'jwt-default-secret-key-12345',
        { expiresIn: '1d' }
      );

      return res.json({
        success: true,
        role: 'company',
        name: company.name,
        token,
        message: `Welcome ${company.name}! Login successful.`
      });
    }

    const user = await User.findOne({ role: normalizedRole, email: email.trim().toLowerCase() });

    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials for the selected role.' });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return res.status(401).json({ success: false, message: 'Invalid credentials for the selected role.' });
    }

    if (normalizedRole === 'student') {
      const normalizedEnrollment = enrollment?.trim().toLowerCase();
      if (!normalizedEnrollment || normalizedEnrollment !== user.enrollment) {
        return res.status(401).json({ success: false, message: 'Invalid enrollment number for the selected student account.' });
      }
    }

    const token = jwt.sign(
      { id: user._id, email: user.email, role: normalizedRole, name: user.name },
      process.env.JWT_SECRET || 'jwt-default-secret-key-12345',
      { expiresIn: '1d' }
    );

    const responsePayload = {
      success: true,
      role: normalizedRole,
      name: user.name,
      token,
      message: `Welcome ${user.name}! Login successful.`
    };

    if (normalizedRole === 'student') {
      responsePayload.profile = {
        enrollment: user.enrollment,
        branch: user.branch || '',
        semester: user.semester || '',
        department: user.branch || '',
        contactNumber: user.contactNumber || '',
        mailId: user.mailId || user.email || '',
        address: user.address || '',
        placementStatus: user.placementStatus || 'Not placed yet',
        package: user.package || 'Not available'
      };
    }

    return res.json(responsePayload);
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: 'Login failed due to a server error.' });
  }
};

exports.updateStudentProfile = async (req, res) => {
  try {
    const { name, enrollment, semester, department, contactNumber, mailId, address } = req.body || {};

    const email = req.user?.email || req.headers['x-user-email'] || req.body?.email;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Missing student email for update.' });
    }

    const user = await User.findOne({ role: 'student', email: String(email).trim().toLowerCase() });
    if (!user) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    if (name !== undefined) user.name = String(name).trim() || user.name;
    if (enrollment !== undefined) user.enrollment = String(enrollment).trim().toLowerCase();
    if (semester !== undefined) user.semester = String(semester).trim();

    if (department !== undefined) user.branch = String(department).trim();

    if (contactNumber !== undefined) user.contactNumber = String(contactNumber).trim();
    if (mailId !== undefined) user.mailId = String(mailId).trim();
    if (address !== undefined) user.address = String(address).trim();

    await user.save();

    return res.json({
      success: true,
      message: 'Student profile updated successfully.',
      profile: {
        name: user.name,
        enrollment: user.enrollment,
        semester: user.semester,
        branch: user.branch,
        contactNumber: user.contactNumber,
        mailId: user.mailId,
        address: user.address
      }
    });
  } catch (error) {
    console.error('updateStudentProfile error:', error);
    return res.status(500).json({ success: false, message: 'Unable to update profile.' });
  }
};
