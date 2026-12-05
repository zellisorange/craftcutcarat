const { sendMail } = require('./lib/notify');

exports.handler = async () => {
  await sendMail({
    to: process.env.GMAIL_USER,
    subject: '✅ Craft Cut Carat test email',
    html: '<p>If you can read this, owner alert emails are working.</p>'
  });
  return { statusCode: 200, body: 'Test email attempted. Check your inbox and the function log.' };
};
