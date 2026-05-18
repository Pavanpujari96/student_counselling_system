const nodemailer = require('nodemailer');

const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE,
  SMTP_USER,
  SMTP_PASS,
  MAIL_FROM
} = process.env;

let transporter = null;

async function ensureTransporter() {
  if (transporter) return transporter;

  // If real SMTP is configured, use it
  if (SMTP_HOST && SMTP_USER && SMTP_PASS) {
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port: Number(SMTP_PORT || 587),
      secure: String(SMTP_SECURE || '').toLowerCase() === 'true',
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    return transporter;
  }

  // Otherwise, try Ethereal for preview-only emails; if offline, fall back to JSON transport
  try {
    const testAccount = await nodemailer.createTestAccount();
    transporter = nodemailer.createTransport({
      host: 'smtp.ethereal.email',
      port: 587,
      secure: false,
      auth: { user: testAccount.user, pass: testAccount.pass },
    });
    console.warn('[mailer] Using Ethereal test SMTP. Emails will NOT be delivered to real inboxes.');
    console.warn('[mailer] Ethereal user:', testAccount.user);
  } catch (e) {
    console.warn('[mailer] Ethereal unavailable, falling back to local JSON transport.');
    transporter = nodemailer.createTransport({ jsonTransport: true });
  }
  return transporter;
}

async function sendMail(to, subject, text, html) {
  try {
    await ensureTransporter();

    const from = MAIL_FROM || SMTP_USER || 'no-reply@example.com';
    const info = await transporter.sendMail({ from, to, subject, text, html });

    // If using Ethereal, log preview URL
    const previewUrl = nodemailer.getTestMessageUrl && nodemailer.getTestMessageUrl(info);
    if (previewUrl) {
      console.log('[mailer] Preview URL:', previewUrl);
    }

    // If JSON transport, log the message payload for debugging
    if (info && info.message && typeof info.message.toString === 'function') {
      try { console.log('[mailer] JSON transport message:', info.message.toString()); } catch (_) {}
    }

    return { messageId: info.messageId, previewUrl };
  } catch (err) {
    console.error('[mailer] Failed to send email:', err && err.message ? err.message : err);
    return { error: true };
  }
}

module.exports = { sendMail };
