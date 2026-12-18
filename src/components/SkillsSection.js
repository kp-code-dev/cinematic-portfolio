import { skillCategories } from '../config/skills.js';
import { getTechIconSvg } from '../utils/techIcons.js';

export function initSkillsSection() {
  const section = document.getElementById('skills');
  if (!section) return;

  section.removeAttribute('hidden');
  section.className = 'skills-section';
  section.setAttribute('aria-labelledby', 'skills-heading');

  const cardsHtml = skillCategories
    .map((cat, cIdx) => {
      const techChipsHtml = cat.items
        .map(
          (item, tIdx) => `
            <div class="tech-chip" tabindex="0" style="--tech-stagger: ${tIdx}" data-status="${item.status}">
              <span class="tech-icon" aria-hidden="true">${getTechIconSvg(item.icon)}</span>
              <span class="tech-name">${item.name}</span>
              ${item.status === 'exploring' ? '<span class="tech-badge">Exploring</span>' : ''}
            </div>
          `
        )
        .join('');

      return `
        <article class="skill-card reveal-stagger" style="--stagger: ${cIdx}" aria-labelledby="cat-${cat.id}">
          <span class="scan-line" aria-hidden="true"></span>
          <span class="bracket-tl" aria-hidden="true"></span>
          <span class="bracket-br" aria-hidden="true"></span>

          <header class="skill-card-header">
            <div class="skill-card-meta">
              <span class="skill-cat-num">${cat.number}</span>
              <span class="skill-cat-code">${cat.code}</span>
            </div>
            <span class="skill-cat-icon" aria-hidden="true">${getTechIconSvg(cat.icon)}</span>
          </header>

          <h3 id="cat-${cat.id}" class="skill-card-title">${cat.title}</h3>
          <div class="skill-card-divider" aria-hidden="true"></div>

          <div class="tech-grid">
            ${techChipsHtml}
          </div>
        </article>
      `;
    })
    .join('');

  section.innerHTML = `
    <div class="skills-inner">
      <header class="section-header reveal-item">
        <div class="section-meta">
          <span class="chapter-num">02</span>
          <span class="chapter-divider" aria-hidden="true"></span>
          <span class="section-kicker">TECHNICAL CAPABILITIES</span>
        </div>
        <h2 id="skills-heading" class="metallic-heading">SUPERPOWERS</h2>
        <p class="skills-subtitle">
          My technology arsenal — the languages, frameworks and tools behind my digital creations.
        </p>
      </header>

      <div class="skills-grid">
        ${cardsHtml}
      </div>
    </div>
  `;
}
