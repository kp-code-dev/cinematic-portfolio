import { portfolio } from '../config/portfolio.js';
import { assets } from '../config/assets.js';

export function initAboutSection() {
  const section = document.getElementById('about');
  if (!section) return;

  section.removeAttribute('hidden');
  section.className = 'about-section';
  section.setAttribute('aria-labelledby', 'about-heading');

  section.innerHTML = `
    <div class="about-inner">
      <header class="section-header reveal-item">
        <div class="section-meta">
          <span class="chapter-num">01</span>
          <span class="chapter-divider" aria-hidden="true"></span>
          <span class="section-kicker">THE BEGINNING</span>
        </div>
        <h2 id="about-heading" class="metallic-heading">ORIGIN STORY</h2>
      </header>

      <div class="about-grid">
        <div class="about-portrait-col reveal-item">
          <div class="comic-panel-frame">
            <div class="halftone-backdrop" aria-hidden="true"></div>
            <div class="comic-panel-inner">
              <img
                src="${assets.comic.portrait}"
                alt="Kalpesh Mevada comic portrait"
                class="about-portrait-img"
                width="1600"
                height="900"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </div>

        <div class="about-bio-col">
          <div class="bio-header reveal-item">
            <h3 class="bio-name">${portfolio.name.toUpperCase()}</h3>
            <p class="bio-identity">Developer • Creator • Student</p>
          </div>

          <div class="bio-paragraphs reveal-item">
            <p>
              I'm Kalpesh Mevada, a developer, MCA student and content creator from Gujarat, India.
              I enjoy transforming ideas into interactive digital experiences through code, creativity and technology.
            </p>
            <p>
              My journey started with learning web development and gradually expanded into full-stack
              applications, artificial intelligence and personal AI assistants. I enjoy experimenting
              with new technologies, solving problems and building projects that combine functionality with creativity.
            </p>
            <p>
              Through Code &amp; Life with KP, I document my journey as a developer, student and creator.
            </p>
          </div>

          <div class="about-cards-grid">
            <div class="info-card reveal-stagger" style="--stagger: 0">
              <span class="info-card-label">EDUCATION</span>
              <span class="info-card-value">BCA → MCA</span>
            </div>
            <div class="info-card reveal-stagger" style="--stagger: 1">
              <span class="info-card-label">FOCUS</span>
              <span class="info-card-value">Full Stack &amp; AI</span>
            </div>
            <div class="info-card reveal-stagger" style="--stagger: 2">
              <span class="info-card-label">LOCATION</span>
              <span class="info-card-value">Gujarat, India</span>
            </div>
            <div class="info-card reveal-stagger" style="--stagger: 3">
              <span class="info-card-label">PASSION</span>
              <span class="info-card-value">Code &amp; Creativity</span>
            </div>
          </div>

          <div class="about-socials reveal-item">
            <a href="${portfolio.social.github}" target="_blank" rel="noopener noreferrer" class="social-link">GitHub</a>
            <a href="${portfolio.social.instagram}" target="_blank" rel="noopener noreferrer" class="social-link">Instagram</a>
            <a href="${portfolio.social.youtube}" target="_blank" rel="noopener noreferrer" class="social-link">YouTube • Code &amp; Life with KP</a>
          </div>
        </div>
      </div>
    </div>
  `;
}
