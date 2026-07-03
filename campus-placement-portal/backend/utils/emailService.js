const nodemailer = require('nodemailer');

// Set up transporter based on environment variables
let transporter = null;
const isSMTPConfigured = process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.SMTP_USER && process.env.SMTP_PASS;

if (isSMTPConfigured) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true', // true for 465, false for other ports
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  });
  console.log('Email Service: SMTP Transporter initialized successfully.');
} else {
  console.log('Email Service: SMTP environment variables not configured. Initialized in MOCK mode (logging to console).');
}

/**
 * Sends an email using SMTP or prints details to the console if SMTP is not configured.
 * @param {Object} mailOptions
 * @param {string} mailOptions.to - Recipient email
 * @param {string} mailOptions.subject - Email subject
 * @param {string} mailOptions.html - Email body in HTML format
 */
const sendEmail = async ({ to, subject, html }) => {
  const mailDetails = {
    from: `"Ganpat University Placement Cell" <placements@ganpat.edu>`,
    to,
    subject,
    html
  };

  if (transporter) {
    try {
      await transporter.sendMail(mailDetails);
      console.log(`[SMTP EMAIL SENT] to: ${to} | Subject: "${subject}"`);
    } catch (error) {
      console.error('[SMTP EMAIL ERROR] Failed to send email via SMTP. Falling back to log print.', error);
      logMockEmail(to, subject, html);
    }
  } else {
    logMockEmail(to, subject, html);
  }
};

const logMockEmail = (to, subject, html) => {
  console.log('\n================== MOCK EMAIL NOTIFICATION ==================');
  console.log(`DATE: ${new Date().toLocaleString()}`);
  console.log(`FROM: "Ganpat University Placement Cell" <placements@ganpat.edu>`);
  console.log(`TO: ${to}`);
  console.log(`SUBJECT: ${subject}`);
  console.log('--------------------- HTML EMAIL CONTENTS ---------------------');
  // Strip simple tags or indent for console readability
  const plainTextPreview = html
    .replace(/<style([\s\S]*?)<\/style>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  console.log(plainTextPreview.slice(0, 500) + (plainTextPreview.length > 500 ? '...' : ''));
  console.log('===============================================================\n');
};

/**
 * Generates HTML template for placement drive registration confirmation.
 */
const getRegistrationEmailHtml = (studentName, companyName, cgpa) => {
  return `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
      <div style="background: linear-gradient(135deg, #6366f1 0%, #4f46e5 100%); padding: 32px 24px; text-align: center; color: #ffffff;">
        <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.025em;">Application Submitted!</h1>
        <p style="margin: 8px 0 0; opacity: 0.9; font-size: 16px;">Campus Placement Drive Registration</p>
      </div>
      <div style="padding: 32px 24px; color: #1e293b; line-height: 1.6;">
        <p style="margin-top: 0; font-size: 16px; font-weight: 600;">Dear ${studentName},</p>
        <p>Congratulations! You have successfully registered for the upcoming recruitment drive. Below is a summary of your application details:</p>
        
        <div style="background-color: #f8fafc; border: 1px solid #f1f5f9; border-radius: 12px; padding: 20px; margin: 24px 0;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Target Recruiter:</td>
              <td style="padding: 6px 0; font-weight: 700; color: #0f172a; text-align: right;">${companyName}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Submitted CGPA:</td>
              <td style="padding: 6px 0; font-weight: 700; color: #0f172a; text-align: right;">${cgpa.toFixed(2)}</td>
            </tr>
            <tr>
              <td style="padding: 6px 0; color: #64748b; font-weight: 500;">Status:</td>
              <td style="padding: 6px 0; font-weight: 700; color: #92400e; text-align: right;"><span style="background-color: #fffbeb; color: #92400e; padding: 4px 10px; border-radius: 99px; font-size: 0.85rem; font-weight: 600;">Pending Review</span></td>
            </tr>
          </table>
        </div>
        
        <p>The recruiter is currently reviewing candidate details and resume portfolios. You will be notified automatically via email once the drive selection process moves to the next stage.</p>
        <p style="margin-bottom: 0;">Good luck with your application!</p>
      </div>
      <div style="background-color: #f8fafc; border-top: 1px solid #f1f5f9; padding: 20px 24px; text-align: center; font-size: 13px; color: #64748b;">
        <p style="margin: 0; font-weight: 600; color: #475569;">Ganpat University Placement Cell</p>
        <p style="margin: 4px 0 0;">This is an automated notification. Please do not reply to this email.</p>
      </div>
    </div>
  `;
};

/**
 * Generates HTML template for candidate stage progress notification.
 */
const getStageProgressionEmailHtml = (studentName, companyName, stage) => {
  const stageLabels = {
    applied: 'Applied',
    written_test: 'Written Test',
    technical_interview: 'Technical Interview',
    hr_round: 'HR Round',
    offered: 'Offered 🎉',
    rejected: 'Rejected ❌'
  };

  const stagesOrder = ['applied', 'written_test', 'technical_interview', 'hr_round', 'offered', 'rejected'];
  const currentIndex = stagesOrder.indexOf(stage);

  let passedRounds = [];
  let currentRound = stageLabels[stage];
  let nextRound = '';

  if (stage === 'rejected') {
    nextRound = 'None (Selection Ended)';
    passedRounds = ['None'];
  } else if (stage === 'offered') {
    nextRound = 'None (Hired)';
    passedRounds = ['Applied', 'Written Test', 'Tech Interview', 'HR Round'];
  } else {
    nextRound = stageLabels[stagesOrder[currentIndex + 1]];
    passedRounds = stagesOrder.slice(0, currentIndex).map(k => stageLabels[k]);
  }

  const passedRoundsText = passedRounds.length > 0 ? passedRounds.join(', ') : 'None';

  let bannerBackground = 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)';
  let bannerTitle = 'Application Status Updated!';
  if (stage === 'offered') {
    bannerBackground = 'linear-gradient(135deg, #10b981 0%, #059669 100%)';
    bannerTitle = 'Congratulations! You Have an Offer 🎉';
  } else if (stage === 'rejected') {
    bannerBackground = 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)';
    bannerTitle = 'Selection Process Concluded';
  }

  return `
    <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; background-color: #ffffff;">
      <div style="background: ${bannerBackground}; padding: 32px 24px; text-align: center; color: #ffffff;">
        <h1 style="margin: 0; font-size: 24px; font-weight: 800; letter-spacing: -0.025em;">${bannerTitle}</h1>
        <p style="margin: 8px 0 0; opacity: 0.9; font-size: 16px;">Hiring Drive: ${companyName}</p>
      </div>
      <div style="padding: 32px 24px; color: #1e293b; line-height: 1.6;">
        <p style="margin-top: 0; font-size: 16px; font-weight: 600;">Dear ${studentName},</p>
        <p>We are writing to update you on your recruitment progress with <strong>${companyName}</strong>. The hiring coordinator has updated your status in the recruitment pipeline.</p>
        
        <div style="background-color: #f8fafc; border: 1px solid #f1f5f9; border-radius: 12px; padding: 20px; margin: 24px 0;">
          <table style="width: 100%; border-collapse: collapse;">
            <tr>
              <td style="padding: 8px 0; color: #64748b; font-weight: 500; border-bottom: 1px solid #f1f5f9;">Completed Rounds:</td>
              <td style="padding: 8px 0; font-weight: 600; color: #475569; text-align: right; border-bottom: 1px solid #f1f5f9;">${passedRoundsText}</td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #64748b; font-weight: 500; border-bottom: 1px solid #f1f5f9;">Current Active Round:</td>
              <td style="padding: 8px 0; font-weight: 700; color: #0f172a; text-align: right; border-bottom: 1px solid #f1f5f9;"><span style="background-color: #e0e7ff; color: #4f46e5; padding: 4px 10px; border-radius: 99px; font-size: 0.85rem; font-weight: 600;">${currentRound}</span></td>
            </tr>
            <tr>
              <td style="padding: 8px 0; color: #64748b; font-weight: 500;">Next Round:</td>
              <td style="padding: 8px 0; font-weight: 700; color: #0f172a; text-align: right;">${nextRound}</td>
            </tr>
          </table>
        </div>
        
        ${stage === 'rejected' 
          ? `<p>Thank you for participating in the placement process with ${companyName}. Unfortunately, you have not been shortlisted for the subsequent rounds. We encourage you to apply for other active opportunities listed on your dashboard.</p>`
          : stage === 'offered'
            ? `<p>Congratulations on successfully passing all recruitment rounds! The placement cell will contact you shortly to complete the formal onboarding and onboarding checklist.</p>`
            : `<p>Please keep a close check on your student dashboard and email inbox for details regarding date, timing, and preparation instructions for the upcoming <strong>${nextRound}</strong> round.</p>`
        }
        
        <p style="margin-bottom: 0;">Best regards,</p>
      </div>
      <div style="background-color: #f8fafc; border-top: 1px solid #f1f5f9; padding: 20px 24px; text-align: center; font-size: 13px; color: #64748b;">
        <p style="margin: 0; font-weight: 600; color: #475569;">Ganpat University Placement Cell</p>
        <p style="margin: 4px 0 0;">This is an automated notification. Please do not reply to this email.</p>
      </div>
    </div>
  `;
};

module.exports = {
  sendEmail,
  getRegistrationEmailHtml,
  getStageProgressionEmailHtml
};
