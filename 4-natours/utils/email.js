const nodemailer = require('nodemailer');

// ============================================================================
// EMAIL UTILITY (Nodemailer)
// Sends transactional emails (e.g., password reset links) using SMTP credentials
// stored in config.env (such as Mailtrap for testing or SendGrid/Mailgun in prod).
// ============================================================================
const sendEmail = async (options) => {
  // 1. Create a transporter: configures the SMTP server and authentication credentials
  // that Nodemailer will use to deliver the email
  const transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT,
    auth: {
      user: process.env.EMAIL_USERNAME,
      pass: process.env.EMAIL_PASSWORD,
    },
  });

  // 2. Define the email options: specify sender, recipient, subject line, and plain-text body
  const mailOptions = {
    from: 'Danniel Purcell <iampurcell9@gmail.com>',
    to: options.email,
    subject: options.subject,
    text: options.message,
    // html: options.html, // Optional: can also include formatted HTML content
  };

  // 3. Send the email asynchronously (returns a Promise resolved once SMTP accepts the message)
  await transporter.sendMail(mailOptions);
};

module.exports = sendEmail;
