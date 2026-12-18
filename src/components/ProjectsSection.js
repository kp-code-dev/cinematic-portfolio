import { projects, projectFilters } from '../config/projects.js';

export function initProjectsSection() {
  const section = document.getElementById('projects');
  if (!section) return;

  section.removeAttribute('hidden');
  section.className = 'projects-section';
  section.setAttribute('aria-labelledby', 'projects-heading');

  const featured = projects.find((p) => p.featured) || projects[0];
  const gridProjects = projects.filter((p) => p.id !== featured.id);

  let activeFilter = 'All';
  let lastTriggerEl = null;

  const renderTechBadges = (list) =>
    list.length
      ? `<div class="project-tech-list">${list.map((t) => `<span class="project-tech-badge">${t}</span>`).join('')}</div>`
      : '';

  const renderLinks = (proj) => {
    const links = [];
    if (proj.githubUrl) {
      links.push(
        `<a href="${proj.githubUrl}" target="_blank" rel="noopener noreferrer" class="project-ext-link">GitHub</a>`
      );
    }
    if (proj.liveUrl) {
      links.push(
        `<a href="${proj.liveUrl}" target="_blank" rel="noopener noreferrer" class="project-ext-link is-live">Live Demo</a>`
      );
    }
    return links.join('');
  };

  const featuredHtml = `
    <article class="featured-project-banner reveal-item" aria-labelledby="featured-title">
      <div class="featured-visual">
        <div class="poster-fallback is-featured" aria-hidden="true">
          <span class="poster-prod-code">PROD-${featured.number}</span>
          <span class="poster-fallback-title">${featured.title}</span>
          <span class="poster-fallback-cat">${featured.category}</span>
        </div>
        <img
          src="${featured.assets.poster}"
          alt="${featured.title} artwork"
          class="project-poster-img"
          loading="lazy"
          decoding="async"
          onerror="this.style.display='none'"
        />
      </div>

      <div class="featured-body">
        <div class="featured-kicker-row">
          <span class="featured-badge">FEATURED PROJECT</span>
          <span class="featured-cat">${featured.category}</span>
        </div>
        <h3 id="featured-title" class="featured-title">${featured.title}</h3>
        <p class="featured-desc">${featured.shortDescription}</p>
        ${renderTechBadges(featured.technologies)}
        <div class="featured-actions">
          <button type="button" class="project-details-btn" data-project-id="${featured.id}">
            View Project Details
          </button>
          ${renderLinks(featured)}
        </div>
      </div>
    </article>
  `;

  const filtersHtml = projectFilters
    .map(
      (f) => `
      <button
        type="button"
        role="tab"
        class="filter-tab${f === 'All' ? ' is-active' : ''}"
        aria-selected="${f === 'All' ? 'true' : 'false'}"
        data-filter="${f}"
      >
        ${f}
      </button>
    `
    )
    .join('');

  const cardsHtml = gridProjects
    .map(
      (proj, idx) => `
      <article
        class="project-card reveal-stagger"
        style="--stagger: ${idx}"
        data-filter-group="${proj.filterGroup}"
        aria-labelledby="proj-title-${proj.id}"
      >
        <div class="project-poster-wrap">
          <div class="poster-fallback" aria-hidden="true">
            <span class="poster-prod-code">PROD-${proj.number}</span>
            <span class="poster-fallback-title">${proj.title}</span>
            <span class="poster-fallback-cat">${proj.category}</span>
          </div>
          <img
            src="${proj.assets.thumbnail || proj.assets.poster}"
            alt="${proj.title} poster"
            class="project-poster-img"
            loading="lazy"
            decoding="async"
            onerror="this.style.display='none'"
          />
          <div class="poster-overlay" aria-hidden="true"></div>
          <span class="project-card-num">${proj.number}</span>
        </div>

        <div class="project-card-body">
          <div class="project-card-meta">
            <span class="project-card-cat">${proj.category}</span>
            ${proj.status ? `<span class="project-status">${proj.status}</span>` : ''}
          </div>
          <h3 id="proj-title-${proj.id}" class="project-card-title">${proj.title}</h3>
          ${proj.shortDescription ? `<p class="project-card-desc">${proj.shortDescription}</p>` : ''}
          ${renderTechBadges(proj.technologies)}
          <div class="project-card-actions">
            <button type="button" class="project-details-btn" data-project-id="${proj.id}">
              View Details
            </button>
            ${renderLinks(proj)}
          </div>
        </div>
      </article>
    `
    )
    .join('');

  section.innerHTML = `
    <div class="projects-inner">
      <header class="section-header reveal-item">
        <div class="section-meta">
          <span class="chapter-num">03</span>
          <span class="chapter-divider" aria-hidden="true"></span>
          <span class="section-kicker">THE PROJECT UNIVERSE</span>
        </div>
        <h2 id="projects-heading" class="metallic-heading">THE MULTIVERSE</h2>
        <p class="projects-subtitle">Different ideas. Different technologies. One developer.</p>
      </header>

      ${featuredHtml}

      <div class="project-filters" role="tablist" aria-label="Project categories">
        ${filtersHtml}
      </div>

      <div class="projects-grid" id="projectsGrid">
        ${cardsHtml}
      </div>
    </div>
  `;

  // Accessible Project Details Modal
  const modalBackdrop = document.createElement('div');
  modalBackdrop.className = 'project-modal-backdrop';
  modalBackdrop.setAttribute('aria-hidden', 'true');
  modalBackdrop.innerHTML = `
    <div class="project-modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <button type="button" class="modal-close-btn" id="modalCloseBtn" aria-label="Close project details">✕</button>
      <div id="modalBody" class="modal-body"></div>
    </div>
  `;
  document.body.appendChild(modalBackdrop);

  const modalCloseBtn = modalBackdrop.querySelector('#modalCloseBtn');
  const modalBody = modalBackdrop.querySelector('#modalBody');

  function openModal(projectId, triggerEl) {
    const proj = projects.find((p) => p.id === projectId);
    if (!proj) return;
    lastTriggerEl = triggerEl || document.activeElement;

    const desc = proj.detailedDescription || proj.shortDescription;
    const galleryHtml =
      proj.assets.gallery && proj.assets.gallery.length
        ? `<div class="modal-gallery">${proj.assets.gallery
            .map(
              (src, i) =>
                `<img src="${src}" alt="${proj.title} screenshot ${i + 1}" loading="lazy" onerror="this.style.display='none'"/>`
            )
            .join('')}</div>`
        : '';

    const highlightsHtml =
      proj.highlights && proj.highlights.length
        ? `<div class="modal-section"><h4>Implemented Features</h4><ul>${proj.highlights
            .map((h) => `<li>${h}</li>`)
            .join('')}</ul></div>`
        : '';

    modalBody.innerHTML = `
      <div class="modal-kicker">PROD-${proj.number} • ${proj.category}${proj.status ? ` • ${proj.status}` : ''}</div>
      <h3 id="modalTitle" class="modal-title">${proj.title}</h3>
      ${desc ? `<p class="modal-desc">${desc}</p>` : ''}
      ${renderTechBadges(proj.technologies)}
      ${highlightsHtml}
      ${galleryHtml}
      <div class="modal-actions">${renderLinks(proj)}</div>
    `;

    modalBackdrop.classList.add('is-open');
    modalBackdrop.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    modalCloseBtn.focus();
  }

  function closeModal() {
    if (!modalBackdrop.classList.contains('is-open')) return;
    modalBackdrop.classList.remove('is-open');
    modalBackdrop.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('modal-open');
    lastTriggerEl?.focus();
  }

  section.addEventListener('click', (e) => {
    const detailsBtn = e.target.closest('.project-details-btn');
    if (detailsBtn) {
      openModal(detailsBtn.dataset.projectId, detailsBtn);
      return;
    }

    const filterBtn = e.target.closest('.filter-tab');
    if (filterBtn) {
      activeFilter = filterBtn.dataset.filter;
      section.querySelectorAll('.filter-tab').forEach((btn) => {
        const active = btn.dataset.filter === activeFilter;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-selected', String(active));
      });
      section.querySelectorAll('.project-card').forEach((card) => {
        const match = activeFilter === 'All' || card.dataset.filterGroup === activeFilter;
        card.classList.toggle('is-filtered-out', !match);
      });
    }
  });

  modalCloseBtn.addEventListener('click', closeModal);
  modalBackdrop.addEventListener('click', (e) => {
    if (e.target === modalBackdrop) closeModal();
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalBackdrop.classList.contains('is-open')) {
      closeModal();
    }
  });
  window.addEventListener('portfolio:open-project', (e) => {
    const { projectId, triggerEl } = e.detail || {};
    if (projectId) openModal(projectId, triggerEl);
  });
}
