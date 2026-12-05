function esc(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

async function sendMail({ to, subject, text, html }) {
  const brevoKey = process.env.BREVO_SMTP_KEY;
  const user = brevoKey ? process.env.BREVO_SMTP_USER : process.env.GMAIL_USER;
  const pass = brevoKey || process.env.GMAIL_APP_PASSWORD;
  if (!user || !pass) {
    console.log('Email skipped: missing GMAIL_USER or GMAIL_APP_PASSWORD');
    return false;
  }
  try {
    const nodemailer = require('nodemailer');
    const transporter = brevoKey
      ? nodemailer.createTransport({ host: 'smtp-relay.brevo.com', port: 587, secure: false, auth: { user, pass } })
      : nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
    await transporter.sendMail({
      from: '"Craft Cut Carat" <hello@craftcutcarat.com>',
      to,
      subject,
      text,
      html
    });
    console.log('Email sent:', subject);
    return true;
  } catch (e) {
    console.log('Email failed:', e.message);
    return false;
  }
}

module.exports = { sendMail, esc };
