import { educationPhases, educationClosing } from '../config/education.js';
import { projects } from '../config/projects.js';

const GRADUATION_CAP_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 3L2 8.5l10 5.5 10-5.5L12 3z"/><path d="M6 11v5c0 1.8 2.7 3.2 6 3.2s6-1.4 6-3.2v-5"/><path d="M22 9v6"/></svg>`;

export function initEducationSection() {
  const section = document.getElementById('education');
  if (!section) return;

  section.removeAttribute('hidden');
  section.className = 'education-section';
  section.setAttribute('aria-labelledby', 'education-heading');

  const phasesHtml = educationPhases
    .map((phase, idx) => {
      const dateRange =
        phase.startYear && phase.endYear
          ? `${phase.startYear} — ${phase.endYear}`
          : phase.startYear || '';

      const learningHtml =
        phase.learningAreas && phase.learningAreas.length
          ? `
            <div class="edu-learning-block">
              <div class="edu-block-label">General Learning Areas</div>
              <div class="edu-tag-list">
                ${phase.learningAreas.map((a) => `<span class="edu-tag">${a}</span>`).join('')}
              </div>
            </div>
          `
          : '';

      const semestersHtml =
        phase.semesters && phase.semesters.length
          ? `
            <div class="edu-subjects-accordion">
              <button
                type="button"
                class="edu-subjects-toggle"
                aria-expanded="false"
                aria-controls="subjects-${phase.id}"
              >
                <span>View Semester Subjects (${phase.semesters.reduce((acc, s) => acc + s.subjects.length, 0)})</span>
                <span class="edu-chevron" aria-hidden="true">▾</span>
              </button>
              <div id="subjects-${phase.id}" class="edu-subjects-panel" hidden>
                <div class="edu-subjects-inner">
                  ${phase.semesters
                    .map(
                      (sem) => `
                        <div class="edu-semester-group">
                          <div class="edu-semester-title">${sem.semester} (Current)</div>
                          <ul class="edu-subject-list">
                            ${sem.subjects
                              .map(
                                (sub) => `
                                  <li class="edu-subject-item">
                                    <span class="edu-subject-name">${sub.name}</span>
                                    <span class="edu-subject-code">${sub.code}</span>
                                  </li>
                                `
                              )
                              .join('')}
                          </ul>
                        </div>
                      `
                    )
                    .join('')}
                </div>
              </div>
            </div>
          `
          : '';

      const projectsHtml =
        phase.academicProjectIds && phase.academicProjectIds.length
          ? `
            <div class="edu-projects-row">
              ${phase.academicProjectIds
                .map((pid) => {
                  const proj = projects.find((p) => p.id === pid);
                  if (!proj) return '';
                  return `<button type="button" class="edu-project-btn" data-open-project="${proj.id}">Academic Project: ${proj.title}</button>`;
                })
                .join('')}
            </div>
          `
          : '';

      return `
        <article class="edu-phase-item reveal-stagger" style="--stagger: ${idx}" aria-labelledby="edu-degree-${phase.id}">
          <div class="edu-phase-marker" aria-hidden="true">
            <span class="edu-phase-num">${phase.phaseNumber}</span>
          </div>

          <div class="edu-card">
            <span class="bracket-tl" aria-hidden="true"></span>
            <span class="bracket-br" aria-hidden="true"></span>

            <div class="edu-card-layout">
              <div class="edu-card-main">
                <div class="edu-phase-meta">
                  <span class="edu-phase-tag">PHASE ${phase.phaseNumber} • ${phase.phaseTitle}</span>
                  ${phase.status ? `<span class="edu-status-badge">${phase.status}</span>` : ''}
                  ${phase.semester ? `<span class="edu-sem-badge">${phase.semester}</span>` : ''}
                  ${dateRange ? `<span class="edu-date-badge">${dateRange}</span>` : ''}
                </div>

                <h3 id="edu-degree-${phase.id}" class="edu-degree-title">${phase.degree}</h3>
                <div class="edu-institution">
                  <span class="edu-university">${phase.university}</span>
                  ${phase.college ? `<span class="edu-college"> • ${phase.college}</span>` : ''}
                </div>
                <div class="edu-location">${phase.location}</div>

                <p class="edu-description">${phase.description}</p>
                ${learningHtml}
                ${semestersHtml}
                ${projectsHtml}
              </div>

              <div class="edu-card-media">
                <div class="edu-media-fallback">
                  <span class="edu-cap-icon" aria-hidden="true">${GRADUATION_CAP_SVG}</span>
                  <span class="edu-fallback-uni">${phase.university}</span>
                </div>
                <img
                  src="${phase.assets.campus}"
                  alt="${phase.university} campus"
                  class="edu-campus-img"
                  loading="lazy"
                  decoding="async"
                  onerror="this.style.display='none'"
                />
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  const closingHtml = `
    <div class="edu-phase-item is-closing reveal-stagger" style="--stagger: ${educationPhases.length}">
      <div class="edu-phase-marker is-closing" aria-hidden="true">
        <span class="edu-phase-num">${educationClosing.phaseNumber}</span>
      </div>
      <div class="edu-closing-panel">
        <span class="edu-phase-tag">PHASE ${educationClosing.phaseNumber} • ${educationClosing.phaseTitle}</span>
        <h3 class="edu-closing-heading">${educationClosing.heading}</h3>
        <p class="edu-closing-desc">${educationClosing.description}</p>
      </div>
    </div>
  `;

  section.innerHTML = `
    <div class="education-inner">
      <header class="section-header reveal-item">
        <div class="section-meta">
          <span class="chapter-num">05</span>
          <span class="chapter-divider" aria-hidden="true"></span>
          <span class="section-kicker">THE ACADEMIC CHRONICLES</span>
        </div>
        <h2 id="education-heading" class="metallic-heading">EDUCATION TIMELINE</h2>
        <p class="education-subtitle">Every chapter builds the foundation for the next.</p>
      </header>

      <div class="edu-timeline">
        <div class="edu-timeline-spine" aria-hidden="true"></div>
        ${phasesHtml}
        ${closingHtml}
      </div>
    </div>
  `;

  section.addEventListener('click', (e) => {
    const toggleBtn = e.target.closest('.edu-subjects-toggle');
    if (toggleBtn) {
      const targetId = toggleBtn.getAttribute('aria-controls');
      const panel = targetId ? document.getElementById(targetId) : null;
      if (!panel) return;
      const expanded = toggleBtn.getAttribute('aria-expanded') === 'true';
      toggleBtn.setAttribute('aria-expanded', String(!expanded));
      if (expanded) {
        panel.setAttribute('hidden', '');
      } else {
        panel.removeAttribute('hidden');
      }
      return;
    }

    const projBtn = e.target.closest('[data-open-project]');
    if (projBtn) {
      window.dispatchEvent(
        new CustomEvent('portfolio:open-project', {
          detail: { projectId: projBtn.dataset.openProject, triggerEl: projBtn },
        })
      );
    }
  });
}
