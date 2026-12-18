import { githubConfig } from '../config/github.js';
import { getGitHubData } from '../utils/githubService.js';
import { projects } from '../config/projects.js';

const LANG_COLORS = [
  '#D90000',
  '#B9BDBB',
  '#38BDF8',
  '#F7DF1E',
  '#47A248',
  '#EA2D2E',
  '#8AB4F8',
  '#687576',
];

function formatDate(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function formatTimestamp(ms) {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function initGitHubSection() {
  const section = document.getElementById('github');
  if (!section) return;

  section.removeAttribute('hidden');
  section.className = 'github-section';
  section.setAttribute('aria-labelledby', 'github-heading');

  let state = {
    loading: true,
    data: null,
    sortBy: 'updated',
    langFilter: 'All',
    visibleCount: githubConfig.initialRepoLimit,
    lastManualRefresh: 0,
  };

  let hasTriggeredFetch = false;

  const renderSkeleton = () => `
    <div class="gh-loading-grid" aria-busy="true" aria-label="Loading GitHub intelligence">
      <div class="gh-skeleton gh-sk-profile"></div>
      <div class="gh-skeleton gh-sk-stats"></div>
      <div class="gh-skeleton gh-sk-repos"></div>
    </div>
  `;

  const renderContributionPanel = (cal) => {
    if (!cal || !Array.isArray(cal.weeks)) {
      return `
        <div class="gh-panel gh-contrib-panel">
          <div class="gh-panel-header">
            <h3 class="gh-panel-title">CONTRIBUTION MATRIX</h3>
            <span class="gh-panel-meta">GraphQL Calendar</span>
          </div>
          <div class="gh-contrib-unavailable">
            <p>
              The public unauthenticated GitHub REST API does not expose full 52-week contribution calendar data.
              To avoid reconstructing incomplete activity, view the verified contribution graph directly on GitHub.
            </p>
            <a href="${githubConfig.profileUrl}" target="_blank" rel="noopener noreferrer" class="gh-btn-secondary">
              View Contributions on GitHub
            </a>
          </div>
        </div>
      `;
    }

    const weeksHtml = cal.weeks
      .slice(-53)
      .map(
        (w) => `
        <div class="gh-cal-week">
          ${w.contributionDays
            .map((d) => {
              const lvl =
                d.contributionCount === 0
                  ? 0
                  : d.contributionCount <= 2
                    ? 1
                    : d.contributionCount <= 5
                      ? 2
                      : d.contributionCount <= 10
                        ? 3
                        : 4;
              return `<span class="gh-cal-day lvl-${lvl}" title="${escapeHtml(d.date)}: ${d.contributionCount} contributions" aria-label="${escapeHtml(d.date)}: ${d.contributionCount} contributions"></span>`;
            })
            .join('')}
        </div>
      `
      )
      .join('');

    return `
      <div class="gh-panel gh-contrib-panel">
        <div class="gh-panel-header">
          <h3 class="gh-panel-title">CONTRIBUTION MATRIX</h3>
          <span class="gh-panel-meta">${cal.totalContributions || 0} contributions in displayed period</span>
        </div>
        <div class="gh-cal-scroll">
          <div class="gh-cal-grid">${weeksHtml}</div>
        </div>
        <div class="gh-cal-legend">
          <span>Less</span>
          <span class="gh-cal-day lvl-0"></span>
          <span class="gh-cal-day lvl-1"></span>
          <span class="gh-cal-day lvl-2"></span>
          <span class="gh-cal-day lvl-3"></span>
          <span class="gh-cal-day lvl-4"></span>
          <span>More</span>
        </div>
      </div>
    `;
  };

  const renderLanguagePanel = (analysis) => {
    if (!analysis || !analysis.entries || analysis.entries.length === 0) {
      return `
        <div class="gh-panel gh-lang-panel">
          <div class="gh-panel-header">
            <h3 class="gh-panel-title">LANGUAGE DISTRIBUTION</h3>
          </div>
          <p class="gh-empty-note">Language breakdown is currently unavailable.</p>
        </div>
      `;
    }

    const barHtml = analysis.entries
      .map(
        (e, i) =>
          `<span class="gh-lang-seg" style="width: ${e.percent}%; background-color: ${
            LANG_COLORS[i % LANG_COLORS.length]
          }" title="${escapeHtml(e.name)}: ${e.percent}%"></span>`
      )
      .join('');

    const listHtml = analysis.entries
      .map(
        (e, i) => `
        <div class="gh-lang-row">
          <span class="gh-lang-dot" style="background-color: ${LANG_COLORS[i % LANG_COLORS.length]}"></span>
          <span class="gh-lang-name">${escapeHtml(e.name)}</span>
          <span class="gh-lang-val">${
            analysis.mode === 'bytes' ? `${e.percent}%` : `${e.value} repos (${e.percent}%)`
          }</span>
        </div>
      `
      )
      .join('');

    return `
      <div class="gh-panel gh-lang-panel">
        <div class="gh-panel-header">
          <h3 class="gh-panel-title">LANGUAGE DISTRIBUTION</h3>
          <span class="gh-panel-meta">${escapeHtml(analysis.scope)}</span>
        </div>
        <div class="gh-lang-bar" role="img" aria-label="Programming language share">${barHtml}</div>
        <div class="gh-lang-list">${listHtml}</div>
      </div>
    `;
  };

  const renderContent = () => {
    const { loading, data, sortBy, langFilter, visibleCount } = state;

    const headerHtml = `
      <header class="section-header reveal-item">
        <div class="section-meta">
          <span class="chapter-num">06</span>
          <span class="chapter-divider" aria-hidden="true"></span>
          <span class="section-kicker">LIVE DEVELOPER INTELLIGENCE</span>
        </div>
        <h2 id="github-heading" class="metallic-heading">COMMAND CENTRE</h2>
        <p class="github-subtitle">Behind every creation is a line of code.</p>
      </header>
    `;

    if (loading) {
      section.innerHTML = `<div class="github-inner">${headerHtml}${renderSkeleton()}</div>`;
      return;
    }

    if (!data || !data.profile) {
      section.innerHTML = `
        <div class="github-inner">
          ${headerHtml}
          <div class="gh-panel gh-error-panel">
            <p>${escapeHtml(data?.error || 'Unable to load GitHub intelligence right now.')}</p>
            <div class="gh-error-actions">
              <button type="button" class="gh-btn-primary" id="ghRetryBtn">Retry Connection</button>
              <a href="${githubConfig.profileUrl}" target="_blank" rel="noopener noreferrer" class="gh-btn-secondary">
                Open GitHub Profile
              </a>
            </div>
          </div>
        </div>
      `;
      return;
    }

    const { profile, repos, paginationComplete, languageAnalysis, contributionCalendar, fetchedAt, error } = data;

    const totalStars = repos.reduce((sum, r) => sum + r.stars, 0);
    const totalForks = repos.reduce((sum, r) => sum + r.forks, 0);
    const repoScope = paginationComplete
      ? `Across ${repos.length} fetched public repositories`
      : `Partial scope: ${repos.length} fetched repositories`;

    // Filter out forks & archived repos from main repository cards
    const nonForkRepos = repos.filter((r) => !r.fork && !r.archived);
    const languages = ['All', ...new Set(nonForkRepos.map((r) => r.language).filter(Boolean))];

    const filteredRepos = nonForkRepos
      .filter((r) => langFilter === 'All' || r.language === langFilter)
      .sort((a, b) => {
        if (sortBy === 'stars') return b.stars - a.stars;
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });

    const displayedRepos = filteredRepos.slice(0, visibleCount);
    const hasMore = filteredRepos.length > visibleCount;

    const repoCardsHtml = displayedRepos.length
      ? displayedRepos
          .map((r) => {
            const matchedProj = projects.find(
              (p) => p.githubUrl && p.githubUrl.toLowerCase() === r.htmlUrl.toLowerCase()
            );
            const topicsHtml = r.topics.length
              ? `<div class="gh-topic-list">${r.topics
                  .slice(0, 4)
                  .map((t) => `<span class="gh-topic">${escapeHtml(t)}</span>`)
                  .join('')}</div>`
              : '';

            return `
              <article class="gh-repo-card">
                <div class="gh-repo-top">
                  <h4 class="gh-repo-name">${escapeHtml(r.name)}</h4>
                  ${matchedProj ? `<span class="gh-featured-tag">Featured Project</span>` : ''}
                </div>
                ${r.description ? `<p class="gh-repo-desc">${escapeHtml(r.description)}</p>` : ''}
                ${topicsHtml}
                <div class="gh-repo-meta">
                  ${r.language ? `<span class="gh-repo-lang">${escapeHtml(r.language)}</span>` : ''}
                  <span>★ ${r.stars}</span>
                  <span>⑂ ${r.forks}</span>
                  ${r.updatedAt ? `<span>Updated ${formatDate(r.updatedAt)}</span>` : ''}
                </div>
                <div class="gh-repo-actions">
                  <a href="${r.htmlUrl}" target="_blank" rel="noopener noreferrer" class="gh-btn-secondary">
                    GitHub Repo
                  </a>
                  ${
                    matchedProj
                      ? `<button type="button" class="gh-btn-primary" data-open-project="${matchedProj.id}">Project Details</button>`
                      : ''
                  }
                </div>
              </article>
            `;
          })
          .join('')
      : `<p class="gh-empty-note">No public repositories match the selected filter.</p>`;

    section.innerHTML = `
      <div class="github-inner">
        ${headerHtml}

        ${
          error
            ? `<div class="gh-notice-banner">Showing cached snapshot (${escapeHtml(error)})</div>`
            : ''
        }

        <div class="gh-top-grid">
          <div class="gh-panel gh-profile-panel">
            <div class="gh-profile-row">
              ${
                profile.avatarUrl
                  ? `<img src="${profile.avatarUrl}" alt="${escapeHtml(profile.name)} GitHub avatar" class="gh-avatar" width="76" height="76" loading="lazy" />`
                  : ''
              }
              <div class="gh-profile-info">
                <h3 class="gh-profile-name">${escapeHtml(profile.name)}</h3>
                <div class="gh-profile-handle">@${escapeHtml(profile.login)}</div>
                ${profile.bio ? `<p class="gh-profile-bio">${escapeHtml(profile.bio)}</p>` : ''}
              </div>
            </div>
            <div class="gh-profile-footer">
              <a href="${profile.htmlUrl}" target="_blank" rel="noopener noreferrer" class="gh-btn-primary">
                View GitHub Profile
              </a>
              <button type="button" class="gh-btn-secondary" id="ghRefreshBtn">Refresh</button>
              ${fetchedAt ? `<span class="gh-updated-at">Updated ${formatTimestamp(fetchedAt)}</span>` : ''}
            </div>
          </div>

          <div class="gh-stats-grid">
            <div class="gh-stat-card">
              <span class="gh-stat-val" data-count="${profile.publicRepos}">0</span>
              <span class="gh-stat-label">Public Repositories</span>
            </div>
            <div class="gh-stat-card">
              <span class="gh-stat-val" data-count="${profile.followers}">0</span>
              <span class="gh-stat-label">Followers</span>
            </div>
            <div class="gh-stat-card">
              <span class="gh-stat-val" data-count="${profile.following}">0</span>
              <span class="gh-stat-label">Following</span>
            </div>
            <div class="gh-stat-card">
              <span class="gh-stat-val" data-count="${totalStars}">0</span>
              <span class="gh-stat-label">Total Stars</span>
              <span class="gh-stat-scope">${repoScope}</span>
            </div>
            <div class="gh-stat-card">
              <span class="gh-stat-val" data-count="${totalForks}">0</span>
              <span class="gh-stat-label">Total Forks</span>
              <span class="gh-stat-scope">${repoScope}</span>
            </div>
          </div>
        </div>

        <div class="gh-mid-grid">
          ${renderContributionPanel(contributionCalendar)}
          ${renderLanguagePanel(languageAnalysis)}
        </div>

        <div class="gh-panel gh-repos-panel">
          <div class="gh-repos-toolbar">
            <div>
              <h3 class="gh-panel-title">REPOSITORY DATABASE</h3>
              <span class="gh-panel-meta">${filteredRepos.length} non-fork public repositories</span>
            </div>
            <div class="gh-repo-controls">
              <label class="gh-control-label">
                Language
                <select id="ghLangFilter" class="gh-select">
                  ${languages
                    .map(
                      (l) =>
                        `<option value="${escapeHtml(l)}"${l === langFilter ? ' selected' : ''}>${escapeHtml(l)}</option>`
                    )
                    .join('')}
                </select>
              </label>
              <label class="gh-control-label">
                Sort
                <select id="ghSortSelect" class="gh-select">
                  <option value="updated"${sortBy === 'updated' ? ' selected' : ''}>Recently Updated</option>
                  <option value="stars"${sortBy === 'stars' ? ' selected' : ''}>Most Starred</option>
                  <option value="name"${sortBy === 'name' ? ' selected' : ''}>Repository Name</option>
                </select>
              </label>
            </div>
          </div>

          <div class="gh-repos-grid">${repoCardsHtml}</div>
          ${
            hasMore
              ? `<div class="gh-load-more-wrap"><button type="button" class="gh-btn-secondary" id="ghLoadMoreBtn">Load More Repositories</button></div>`
              : ''
          }
        </div>
      </div>
    `;

    animateCounters();
  };

  function animateCounters() {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    section.querySelectorAll('.gh-stat-val[data-count]').forEach((el) => {
      const target = Number(el.dataset.count || 0);
      if (reduced || target === 0) {
        el.textContent = String(target);
        return;
      }
      const start = performance.now();
      const dur = 650;
      const tick = (now) => {
        const p = Math.min(1, (now - start) / dur);
        el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3))));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }

  async function loadData(forceRefresh = false) {
    state.loading = true;
    renderContent();
    const data = await getGitHubData(forceRefresh);
    state.loading = false;
    state.data = data;
    renderContent();
  }

  section.addEventListener('click', (e) => {
    if (e.target.id === 'ghRetryBtn') {
      loadData(true);
      return;
    }
    if (e.target.id === 'ghRefreshBtn') {
      const now = Date.now();
      if (now - state.lastManualRefresh < githubConfig.refreshCooldownMs) return;
      state.lastManualRefresh = now;
      loadData(true);
      return;
    }
    if (e.target.id === 'ghLoadMoreBtn') {
      state.visibleCount += githubConfig.initialRepoLimit;
      renderContent();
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

  section.addEventListener('change', (e) => {
    if (e.target.id === 'ghLangFilter') {
      state.langFilter = e.target.value;
      state.visibleCount = githubConfig.initialRepoLimit;
      renderContent();
    } else if (e.target.id === 'ghSortSelect') {
      state.sortBy = e.target.value;
      renderContent();
    }
  });

  renderContent();

  // Lazy-load GitHub data only when #github approaches viewport (never delays cinematic intro)
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && !hasTriggeredFetch) {
            hasTriggeredFetch = true;
            loadData(false);
            observer.disconnect();
            break;
          }
        }
      },
      { rootMargin: '250px 0px', threshold: 0.01 }
    );
    observer.observe(section);
  } else {
    loadData(false);
  }
}
