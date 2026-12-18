import { contactConfig } from '../config/contact.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function initContactSection() {
  const section = document.getElementById('contact');
  if (!section) return;

  section.removeAttribute('hidden');
  section.className = 'contact-section';
  section.setAttribute('aria-labelledby', 'contact-heading');

  const collabHtml = contactConfig.collaborationAreas
    .map((area) => `<span class="collab-tag">${area}</span>`)
    .join('');

  const socialsHtml = contactConfig.socials
    .map(
      (s) => `
      <a href="${s.url}" target="_blank" rel="noopener noreferrer" class="contact-social-card">
        <span class="contact-social-name">${s.name}</span>
        <span class="contact-social-handle">${s.handle}</span>
      </a>
    `
    )
    .join('');

  const missionOptionsHtml = contactConfig.missionTypes
    .map((m) => `<option value="${m}">${m}</option>`)
    .join('');

  section.innerHTML = `
    <div class="contact-inner">
      <header class="section-header reveal-item">
        <div class="section-meta">
          <span class="chapter-num">07</span>
          <span class="chapter-divider" aria-hidden="true"></span>
          <span class="section-kicker">ESTABLISH COMMUNICATION</span>
        </div>
        <h2 id="contact-heading" class="metallic-heading">ASSEMBLE</h2>
        <p class="contact-subtitle">Every great creation begins with a conversation.</p>
      </header>

      <div class="contact-grid">
        <div class="contact-info-col reveal-item">
          <div class="contact-panel">
            <span class="bracket-tl" aria-hidden="true"></span>
            <span class="bracket-br" aria-hidden="true"></span>
            <div class="contact-signal-row">
              <span class="signal-dot" aria-hidden="true"></span>
              <span class="signal-label">COMMUNICATION CHANNELS</span>
            </div>

            <h3 class="contact-intro-title">LET'S BUILD SOMETHING GREAT.</h3>
            <p class="contact-intro-desc">
              Have an idea, a project or an opportunity? Let's connect and turn it into reality.
            </p>

            <div class="contact-block-label">Collaboration Areas</div>
            <div class="collab-tags">${collabHtml}</div>

            <div class="contact-block-label">Direct Channels</div>
            <div class="contact-socials-grid">${socialsHtml}</div>

            <div class="contact-location-row">
              <span class="contact-block-label">Location</span>
              <span class="contact-location-val">${contactConfig.location}</span>
            </div>
          </div>
        </div>

        <div class="contact-form-col reveal-item">
          <div class="contact-panel">
            <span class="bracket-tl" aria-hidden="true"></span>
            <span class="bracket-br" aria-hidden="true"></span>
            <h3 class="contact-form-title">SEND A TRANSMISSION</h3>

            <form id="contactForm" class="contact-form" novalidate>
              <!-- Honeypot field for spam protection -->
              <div class="hp-field" aria-hidden="true">
                <label for="contactWebsite">Website</label>
                <input id="contactWebsite" name="website" type="text" tabindex="-1" autocomplete="off" />
              </div>

              <div class="form-row">
                <label for="contactName" class="form-label">Full Name <span class="req">*</span></label>
                <input id="contactName" name="name" type="text" class="form-input" required minlength="2" maxlength="80" autocomplete="name" />
                <span class="field-error" id="err-name" role="alert"></span>
              </div>

              <div class="form-row">
                <label for="contactEmail" class="form-label">Email Address <span class="req">*</span></label>
                <input id="contactEmail" name="email" type="email" class="form-input" required maxlength="120" autocomplete="email" />
                <span class="field-error" id="err-email" role="alert"></span>
              </div>

              <div class="form-row">
                <label for="contactMission" class="form-label">Mission Type <span class="req">*</span></label>
                <select id="contactMission" name="missionType" class="form-input" required>
                  <option value="">Select mission type...</option>
                  ${missionOptionsHtml}
                </select>
                <span class="field-error" id="err-missionType" role="alert"></span>
              </div>

              <div class="form-row">
                <label for="contactSubject" class="form-label">Subject <span class="req">*</span></label>
                <input id="contactSubject" name="subject" type="text" class="form-input" required minlength="3" maxlength="140" />
                <span class="field-error" id="err-subject" role="alert"></span>
              </div>

              <div class="form-row">
                <label for="contactMessage" class="form-label">Message <span class="req">*</span></label>
                <textarea id="contactMessage" name="message" class="form-input form-textarea" rows="5" required minlength="10" maxlength="2000"></textarea>
                <span class="field-error" id="err-message" role="alert"></span>
              </div>

              <button type="submit" id="contactSubmitBtn" class="contact-submit-btn">
                SEND TRANSMISSION
              </button>

              <div id="contactStatus" class="contact-status" aria-live="polite"></div>
            </form>
          </div>
        </div>
      </div>
    </div>
  `;

  const form = section.querySelector('#contactForm');
  const submitBtn = section.querySelector('#contactSubmitBtn');
  const statusEl = section.querySelector('#contactStatus');

  let isSubmitting = false;
  let lastSubmissionKey = '';

  function clearErrors() {
    section.querySelectorAll('.field-error').forEach((el) => (el.textContent = ''));
    section.querySelectorAll('.form-input').forEach((el) => el.removeAttribute('aria-invalid'));
  }

  function showFieldErrors(errors) {
    for (const [field, msg] of Object.entries(errors)) {
      const errEl = section.querySelector(`#err-${field}`);
      const inputEl = form.elements[field];
      if (errEl) errEl.textContent = msg;
      if (inputEl) inputEl.setAttribute('aria-invalid', 'true');
    }
  }

  function setStatus(type, heading, message) {
    statusEl.className = `contact-status is-${type}`;
    statusEl.innerHTML = heading
      ? `<div class="status-heading">${heading}</div><p class="status-msg">${message}</p>`
      : `<p class="status-msg">${message}</p>`;
  }

  function validateClient(payload) {
    const errors = {};
    if (payload.name.length < 2 || payload.name.length > 80) {
      errors.name = 'Please enter your full name (2–80 characters).';
    }
    if (!EMAIL_RE.test(payload.email) || payload.email.length > 120) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!contactConfig.missionTypes.includes(payload.missionType)) {
      errors.missionType = 'Please select a valid mission type.';
    }
    if (payload.subject.length < 3 || payload.subject.length > 140) {
      errors.subject = 'Subject must be 3–140 characters.';
    }
    if (payload.message.length < 10 || payload.message.length > 2000) {
      errors.message = 'Message must be 10–2000 characters.';
    }
    return errors;
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    clearErrors();
    statusEl.className = 'contact-status';
    statusEl.innerHTML = '';

    const payload = {
      name: form.elements.name.value.trim(),
      email: form.elements.email.value.trim(),
      missionType: form.elements.missionType.value,
      subject: form.elements.subject.value.trim(),
      message: form.elements.message.value.trim(),
      website: form.elements.website.value,
    };

    const clientErrors = validateClient(payload);
    if (Object.keys(clientErrors).length > 0) {
      showFieldErrors(clientErrors);
      setStatus('error', 'VALIDATION ERROR', 'Please correct the highlighted fields.');
      return;
    }

    const submissionKey = `${payload.email}|${payload.subject}|${payload.message}`;
    if (submissionKey === lastSubmissionKey) {
      setStatus('error', 'DUPLICATE TRANSMISSION', 'This message was already submitted.');
      return;
    }

    isSubmitting = true;
    submitBtn.disabled = true;
    submitBtn.textContent = 'TRANSMITTING...';

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), contactConfig.requestTimeoutMs);

    try {
      const res = await fetch(contactConfig.endpoint, {
        method: 'POST',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      let data = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (res.status === 200 && data?.status === 'success') {
        lastSubmissionKey = submissionKey;
        form.reset();
        setStatus(
          'success',
          'TRANSMISSION RECEIVED',
          'Thank you for reaching out. Your message has been received.'
        );
      } else if (res.status === 503 || data?.status === 'not_configured') {
        setStatus(
          'not-configured',
          '',
          'Direct messaging is currently unavailable. Please connect through the available social channels.'
        );
      } else if (res.status === 400 && data?.errors) {
        showFieldErrors(data.errors);
        setStatus('error', 'VALIDATION ERROR', 'Please check your form entries.');
      } else if (res.status === 404 || res.status === 405) {
        // Static dev/preview server without /api/contact serverless handler
        setStatus(
          'not-configured',
          '',
          'Direct messaging is currently unavailable. Please connect through the available social channels.'
        );
      } else {
        setStatus(
          'error',
          'TRANSMISSION FAILED',
          data?.message ||
            'Your message could not be sent. Please try again or use another communication channel.'
        );
      }
    } catch {
      setStatus(
        'error',
        'TRANSMISSION FAILED',
        !navigator.onLine
          ? 'No internet connection. Please try again when online or use another communication channel.'
          : 'Your message could not be sent. Please try again or use another communication channel.'
      );
    } finally {
      clearTimeout(timer);
      isSubmitting = false;
      submitBtn.disabled = false;
      submitBtn.textContent = 'SEND TRANSMISSION';
    }
  });
}
