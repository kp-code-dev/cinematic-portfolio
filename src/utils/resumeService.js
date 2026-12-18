import { resumeConfig } from '../config/resume.js';

let cachedAvailability = null;
let modalBackdrop = null;
let lastTrigger = null;

/**
 * Verify that Kalpesh-Mevada-Resume.pdf actually exists and is a real PDF
 * (not an HTML SPA fallback).
 * @returns {Promise<{ available: boolean, reason: string }>}
 */
export async function checkResumeAvailability() {
  if (cachedAvailability !== null) return cachedAvailability;

  try {
    const res = await fetch(resumeConfig.filePath, {
      method: 'GET',
      headers: { Range: 'bytes=0-16' },
    });
    if (!res.ok) {
      cachedAvailability = { available: false, reason: `HTTP ${res.status}` };
      return cachedAvailability;
    }

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const buf = await res.arrayBuffer();
    const header = new TextDecoder('ascii').decode(new Uint8Array(buf.slice(0, 5)));

    const isPdf = header === '%PDF-' || contentType.includes('application/pdf');
    cachedAvailability = isPdf
      ? { available: true, reason: '' }
      : { available: false, reason: 'File is not a valid PDF' };
    return cachedAvailability;
  } catch {
    cachedAvailability = { available: false, reason: 'Network error' };
    return cachedAvailability;
  }
}

export async function downloadResume() {
  const status = await checkResumeAvailability();
  if (!status.available) return false;

  const res = await fetch(resumeConfig.filePath);
  if (!res.ok) return false;
  const blob = await res.blob();
  if (!blob || blob.size === 0) return false;

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = resumeConfig.downloadFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return true;
}

function ensureResumeModal() {
  if (modalBackdrop) return;

  modalBackdrop = document.createElement('div');
  modalBackdrop.className = 'project-modal-backdrop resume-modal-backdrop';
  modalBackdrop.setAttribute('aria-hidden', 'true');
  modalBackdrop.innerHTML = `
    <div class="project-modal resume-modal" role="dialog" aria-modal="true" aria-labelledby="resumeModalTitle">
      <button type="button" class="modal-close-btn" id="resumeCloseBtn" aria-label="Close resume preview">✕</button>
      <div class="modal-body">
        <div class="modal-kicker">DOCUMENT PREVIEW</div>
        <h3 id="resumeModalTitle" class="modal-title">${resumeConfig.title}</h3>
        <div id="resumePreviewContainer" class="resume-preview-container"></div>
        <div id="resumeModalActions" class="modal-actions"></div>
      </div>
    </div>
  `;
  document.body.appendChild(modalBackdrop);

  const closeBtn = modalBackdrop.querySelector('#resumeCloseBtn');
  closeBtn.addEventListener('click', closeResumePreview);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeResumePreview();
  });

  window.addEventListener('keydown', (e) => {
    if (!modalBackdrop.classList.contains('is-open')) return;
    if (e.key === 'Escape') {
      closeResumePreview();
      return;
    }
    if (e.key === 'Tab') {
      const focusable = modalBackdrop.querySelectorAll(
        'button:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
      );
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });
}

export async function openResumePreview(triggerEl) {
  ensureResumeModal();
  lastTrigger = triggerEl || document.activeElement;

  const container = modalBackdrop.querySelector('#resumePreviewContainer');
  const actions = modalBackdrop.querySelector('#resumeModalActions');
  const status = await checkResumeAvailability();

  if (!status.available) {
    container.innerHTML = `
      <div class="resume-unavailable-box">
        <p>Resume PDF (<code>Kalpesh-Mevada-Resume.pdf</code>) is currently not uploaded in <code>public/assets/resume/</code>.</p>
      </div>
    `;
    actions.innerHTML = '';
  } else {
    container.innerHTML = `
      <iframe
        src="${resumeConfig.filePath}#view=FitH"
        title="${resumeConfig.title}"
        class="resume-iframe"
        loading="lazy"
      ></iframe>
    `;
    actions.innerHTML = `
      <button type="button" class="project-details-btn" id="resumeModalDownloadBtn">Download Resume</button>
      <a href="${resumeConfig.filePath}" target="_blank" rel="noopener noreferrer" class="project-ext-link">Open PDF in New Tab</a>
    `;
    actions.querySelector('#resumeModalDownloadBtn')?.addEventListener('click', downloadResume);
  }

  modalBackdrop.classList.add('is-open');
  modalBackdrop.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
  modalBackdrop.querySelector('#resumeCloseBtn')?.focus();
}

export function closeResumePreview() {
  if (!modalBackdrop || !modalBackdrop.classList.contains('is-open')) return;
  modalBackdrop.classList.remove('is-open');
  modalBackdrop.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('modal-open');
  lastTrigger?.focus();
}
