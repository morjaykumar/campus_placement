const bcrypt = require('bcrypt');
const User = require('../models/user');
const Company = require('../models/company');

async function seedDemoUsers() {
  const users = [
    {
      role: 'student',
      name: 'Student User',
      email: 'student@ganpat.edu',
      enrollment: 'S12345678',
      branch: 'Computer Engineering',
      placementStatus: 'Placed at TCS',
      package: '₹6.2 LPA',
      password: 'student123'
    },
    { role: 'admin', name: 'Admin User', email: 'admin@ganpat.edu', password: 'admin123' }
  ];
  const companies = [
    {
      name: 'Company Recruiters',
      email: 'company@ganpat.edu',
      companyCategory: 'IT',
      password: 'company123',
      approved: true
    },
    {
      name: 'TCS Recruiters',
      email: 'tcs@ganpat.edu',
      companyCategory: 'IT',
      password: 'company123',
      approved: true
    },
    {
      name: 'Reliance HR',
      email: 'reliance@ganpat.edu',
      companyCategory: 'Chemical',
      password: 'company123',
      approved: true
    },
    {
      name: 'HDFC Bank',
      email: 'hdfc@ganpat.edu',
      companyCategory: 'Finance',
      password: 'company123',
      approved: true
    }
  ];

  // Seed Users
  for (const user of users) {
    const existingUser = await User.findOne({ email: user.email, role: user.role });

    if (!existingUser) {
      const hashedPassword = await bcrypt.hash(user.password, 10);
      await User.create({
        ...user,
        password: hashedPassword
      });
    }
  }

  // Seed Companies
  for (const company of companies) {
    const existingCompany = await Company.findOne({ email: company.email });

    if (!existingCompany) {
      const hashedPassword = await bcrypt.hash(company.password, 10);
      await Company.create({
        ...company,
        password: hashedPassword
      });
    }
  }
}

module.exports = seedDemoUsers;
