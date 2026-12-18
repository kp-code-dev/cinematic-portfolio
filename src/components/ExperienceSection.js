import { missions, experienceCategories } from '../config/experience.js';
import { getTechIconSvg } from '../utils/techIcons.js';

export function initExperienceSection() {
  const section = document.getElementById('experience');
  if (!section) return;

  // Only render missions belonging to configured categories (never render empty categories)
  const activeMissions = missions.filter((m) => experienceCategories.includes(m.category));
  if (activeMissions.length === 0) return;

  section.removeAttribute('hidden');
  section.className = 'experience-section';
  section.setAttribute('aria-labelledby', 'experience-heading');

  const timelineHtml = activeMissions
    .map((m, idx) => {
      const sideClass = idx % 2 === 0 ? 'is-left' : 'is-right';
      const dateRange =
        m.startDate && m.endDate
          ? `${m.startDate} — ${m.endDate}`
          : m.startDate
            ? m.startDate
            : '';

      const techHtml =
        m.technologies && m.technologies.length
          ? `<div class="mission-tech-list">${m.technologies
              .map(
                (t) =>
                  `<span class="mission-tech-badge${t.state === 'exploring' ? ' is-exploring' : ''}">${t.name}${
                    t.state === 'exploring' ? ' <em>(Exploring)</em>' : ''
                  }</span>`
              )
              .join('')}</div>`
          : '';

      const notesHtml =
        m.notes && m.notes.length
          ? `<ul class="mission-notes">${m.notes.map((n) => `<li>${n}</li>`).join('')}</ul>`
          : '';

      const actions = [];
      if (m.relatedProjectId) {
        actions.push(
          `<button type="button" class="mission-action-btn" data-open-project="${m.relatedProjectId}">View Related Project</button>`
        );
      }
      if (m.externalUrl) {
        actions.push(
          `<a href="${m.externalUrl}" target="_blank" rel="noopener noreferrer" class="mission-ext-link">${
            m.externalLabel || 'External Link'
          }</a>`
        );
      }

      return `
        <article class="mission-item ${sideClass} reveal-stagger" style="--stagger: ${idx}" aria-labelledby="mission-title-${m.id}">
          <div class="mission-marker" aria-hidden="true">
            <span class="mission-marker-num">${m.number}</span>
          </div>

          <div class="mission-card">
            <span class="bracket-tl" aria-hidden="true"></span>
            <span class="bracket-br" aria-hidden="true"></span>

            <header class="mission-card-header">
              <div class="mission-meta-left">
                <span class="mission-code">${m.code}</span>
                <span class="mission-category">${m.category}</span>
              </div>
              <span class="mission-cat-icon" aria-hidden="true">${getTechIconSvg(m.icon)}</span>
            </header>

            <h3 id="mission-title-${m.id}" class="mission-title">${m.title}</h3>

            <div class="mission-submeta">
              ${m.role ? `<span class="mission-role">${m.role}</span>` : ''}
              ${m.status ? `<span class="mission-status">${m.status}</span>` : ''}
              ${dateRange ? `<span class="mission-dates">${dateRange}</span>` : ''}
            </div>

            <p class="mission-desc">${m.shortDescription}</p>
            ${notesHtml}
            ${techHtml}
            ${actions.length ? `<div class="mission-actions">${actions.join('')}</div>` : ''}
          </div>
        </article>
      `;
    })
    .join('');

  section.innerHTML = `
    <div class="experience-inner">
      <header class="section-header reveal-item">
        <div class="section-meta">
          <span class="chapter-num">04</span>
          <span class="chapter-divider" aria-hidden="true"></span>
          <span class="section-kicker">THE DEVELOPER CHRONICLES</span>
        </div>
        <h2 id="experience-heading" class="metallic-heading">MISSIONS</h2>
        <p class="experience-subtitle">
          Every mission brings a new challenge, a new skill and a new chapter.
        </p>
      </header>

      <div class="mission-timeline">
        <div class="timeline-spine" aria-hidden="true"></div>
        ${timelineHtml}
      </div>
    </div>
  `;

  section.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-open-project]');
    if (!btn) return;
    window.dispatchEvent(
      new CustomEvent('portfolio:open-project', {
        detail: { projectId: btn.dataset.openProject, triggerEl: btn },
      })
    );
  });
}
