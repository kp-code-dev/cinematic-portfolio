const ALLOWED_MISSIONS = new Set([
  'Project Collaboration',
  'Internship Opportunity',
  'Job Opportunity',
  'Web Development',
  'AI Development',
  'Content Collaboration',
  'General Enquiry',
  'Other',
]);

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 5;
const ipHits = new Map();

function sanitizeText(str) {
  return String(str || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[<>]/g, '')
    .trim();
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isRateLimited(ip) {
  const now = Date.now();
  const entries = (ipHits.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (entries.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, entries);
    return true;
  }
  entries.push(now);
  ipHits.set(ip, entries);
  return false;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ status: 'error', message: 'Method not allowed.' });
  }

  const allowedOrigin = process.env.CONTACT_ALLOWED_ORIGIN;
  if (allowedOrigin && req.headers.origin && req.headers.origin !== allowedOrigin) {
    return res.status(403).json({ status: 'error', message: 'Origin not allowed.' });
  }

  const clientIp =
    (req.headers['x-forwarded-for'] || '').split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    'unknown';

  if (isRateLimited(clientIp)) {
    return res.status(429).json({
      status: 'error',
      message: 'Too many requests. Please wait a minute before trying again.',
    });
  }

  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
  if (Buffer.byteLength(rawBody, 'utf8') > 16 * 1024) {
    return res.status(413).json({ status: 'error', message: 'Request payload too large.' });
  }

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};

  // Honeypot check
  if (body.website && String(body.website).trim().length > 0) {
    return res.status(400).json({ status: 'error', message: 'Invalid submission.' });
  }

  const name = sanitizeText(body.name);
  const email = sanitizeText(body.email);
  const missionType = sanitizeText(body.missionType);
  const subject = sanitizeText(body.subject);
  const message = String(body.message || '').replace(/[<>]/g, '').trim();

  const errors = {};
  if (name.length < 2 || name.length > 80) errors.name = 'Name must be 2–80 characters.';
  if (!EMAIL_RE.test(email) || email.length > 120) errors.email = 'Enter a valid email address.';
  if (!ALLOWED_MISSIONS.has(missionType)) errors.missionType = 'Invalid mission type.';
  if (subject.length < 3 || subject.length > 140) errors.subject = 'Subject must be 3–140 characters.';
  if (message.length < 10 || message.length > 2000) errors.message = 'Message must be 10–2000 characters.';

  if (Object.keys(errors).length > 0) {
    return res.status(400).json({ status: 'validation_error', errors });
  }

  const recipient = process.env.CONTACT_RECIPIENT_EMAIL;
  const sender = process.env.CONTACT_SENDER_EMAIL;
  const apiKey = process.env.EMAIL_PROVIDER_API_KEY;

  if (!recipient || !sender || !apiKey) {
    return res.status(503).json({
      status: 'not_configured',
      message: 'Direct messaging is currently unavailable. Please connect through the available social channels.',
    });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);

  try {
    const providerRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: sender,
        to: [recipient],
        reply_to: email,
        subject: `[Portfolio • ${missionType}] ${subject}`,
        html: `
          <p><strong>Name:</strong> ${escapeHtml(name)}</p>
          <p><strong>Email:</strong> ${escapeHtml(email)}</p>
          <p><strong>Mission Type:</strong> ${escapeHtml(missionType)}</p>
          <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
          <hr />
          <p>${escapeHtml(message).replace(/\n/g, '<br/>')}</p>
        `,
      }),
    });

    if (!providerRes.ok) {
      return res.status(502).json({
        status: 'error',
        message: 'Email delivery service rejected the request.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: 'Thank you for reaching out. Your message has been received.',
    });
  } catch {
    return res.status(504).json({
      status: 'error',
      message: 'Email delivery service timed out.',
    });
  } finally {
    clearTimeout(timeout);
  }
}
