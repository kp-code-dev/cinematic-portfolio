import { githubConfig } from '../config/github.js';

let inFlightRequest = null;

async function fetchWithTimeout(url, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
      },
    });
    return res;
  } finally {
    clearTimeout(timer);
  }
}

function readCache() {
  try {
    const raw = localStorage.getItem(githubConfig.cacheKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.fetchedAt || !parsed.profile) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(payload) {
  try {
    localStorage.setItem(githubConfig.cacheKey, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchAllPublicRepos() {
  const repos = [];
  let page = 1;
  let paginationComplete = true;

  while (page <= 10) {
    const url = `${githubConfig.endpoints.repos}?per_page=100&page=${page}&sort=updated`;
    const res = await fetchWithTimeout(url, githubConfig.requestTimeoutMs);

    if (res.status === 403 || res.status === 429) {
      paginationComplete = false;
      const err = new Error('GitHub API rate limit exceeded.');
      err.code = 'RATE_LIMIT';
      throw err;
    }
    if (!res.ok) {
      paginationComplete = false;
      throw new Error(`GitHub repositories request failed (${res.status})`);
    }

    const batch = await res.json();
    if (!Array.isArray(batch)) {
      paginationComplete = false;
      break;
    }

    for (const r of batch) {
      repos.push({
        id: r.id,
        name: r.name,
        description: r.description || '',
        language: r.language || '',
        stars: Number(r.stargazers_count || 0),
        forks: Number(r.forks_count || 0),
        updatedAt: r.updated_at || '',
        htmlUrl: r.html_url || '',
        topics: Array.isArray(r.topics) ? r.topics : [],
        archived: Boolean(r.archived),
        fork: Boolean(r.fork),
      });
    }

    if (batch.length < 100) {
      break;
    }
    page++;
  }

  return { repos, paginationComplete };
}

async function fetchBoundedLanguages(repos) {
  const eligible = repos.filter((r) => !r.fork && !r.archived);
  const subset = eligible.slice(0, githubConfig.maxLanguageBudget);
  const totals = {};
  let byteFetchFailed = false;

  for (let i = 0; i < subset.length; i += githubConfig.languageConcurrency) {
    const chunk = subset.slice(i, i + githubConfig.languageConcurrency);
    const results = await Promise.all(
      chunk.map(async (repo) => {
        try {
          const res = await fetchWithTimeout(
            githubConfig.endpoints.languages(repo.name),
            githubConfig.requestTimeoutMs
          );
          if (!res.ok) return null;
          return await res.json();
        } catch {
          return null;
        }
      })
    );

    for (const data of results) {
      if (!data) {
        byteFetchFailed = true;
        continue;
      }
      for (const [lang, bytes] of Object.entries(data)) {
        totals[lang] = (totals[lang] || 0) + Number(bytes || 0);
      }
    }
  }

  const totalBytes = Object.values(totals).reduce((a, b) => a + b, 0);
  if (totalBytes > 0 && !byteFetchFailed) {
    const entries = Object.entries(totals)
      .sort((a, b) => b[1] - a[1])
      .map(([name, bytes]) => ({
        name,
        value: bytes,
        percent: Number(((bytes / totalBytes) * 100).toFixed(1)),
      }));

    return {
      mode: 'bytes',
      scope:
        subset.length === eligible.length
          ? `Measured across all ${eligible.length} non-fork public repositories`
          : `Measured across ${subset.length} of ${eligible.length} recently updated non-fork repositories`,
      entries,
    };
  }

  // Fallback to primary repository language counts (never invent byte percentages)
  const counts = {};
  for (const r of eligible) {
    if (r.language) {
      counts[r.language] = (counts[r.language] || 0) + 1;
    }
  }
  const totalReposWithLang = Object.values(counts).reduce((a, b) => a + b, 0);
  const entries = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({
      name,
      value: count,
      percent: totalReposWithLang ? Number(((count / totalReposWithLang) * 100).toFixed(1)) : 0,
    }));

  return {
    mode: 'repoCount',
    scope: `Repository counts by primary language (${eligible.length} non-fork repositories)`,
    entries,
  };
}

async function fetchContributionCalendar() {
  const endpoint = githubConfig.endpoints.contributionsEndpoint;
  if (!endpoint) return null;

  try {
    const res = await fetchWithTimeout(endpoint, githubConfig.requestTimeoutMs);
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || !Array.isArray(data.weeks)) return null;
    return data;
  } catch {
    return null;
  }
}

/**
 * Fetch and cache real public GitHub data for kp-code-dev.
 * @param {boolean} forceRefresh
 */
export async function getGitHubData(forceRefresh = false) {
  const cached = readCache();
  const now = Date.now();

  if (!forceRefresh && cached && now - cached.fetchedAt < githubConfig.cacheDurationMs) {
    return { ...cached, fromCache: true, error: null };
  }

  if (inFlightRequest) {
    return inFlightRequest;
  }

  inFlightRequest = (async () => {
    try {
      const profileRes = await fetchWithTimeout(
        githubConfig.endpoints.profile,
        githubConfig.requestTimeoutMs
      );

      if (profileRes.status === 404) {
        throw new Error(`GitHub user "${githubConfig.username}" was not found.`);
      }
      if (profileRes.status === 403 || profileRes.status === 429) {
        const err = new Error('GitHub API rate limit exceeded.');
        err.code = 'RATE_LIMIT';
        throw err;
      }
      if (!profileRes.ok) {
        throw new Error(`GitHub profile request failed (${profileRes.status})`);
      }

      const rawProfile = await profileRes.json();
      const profile = {
        name: rawProfile.name || rawProfile.login || githubConfig.username,
        login: rawProfile.login || githubConfig.username,
        avatarUrl: rawProfile.avatar_url || '',
        bio: rawProfile.bio || '',
        publicRepos: Number(rawProfile.public_repos || 0),
        followers: Number(rawProfile.followers || 0),
        following: Number(rawProfile.following || 0),
        htmlUrl: rawProfile.html_url || githubConfig.profileUrl,
      };

      const { repos, paginationComplete } = await fetchAllPublicRepos();
      const languageAnalysis = await fetchBoundedLanguages(repos);
      const contributionCalendar = await fetchContributionCalendar();

      const payload = {
        fetchedAt: Date.now(),
        profile,
        repos,
        paginationComplete,
        languageAnalysis,
        contributionCalendar,
      };
      writeCache(payload);
      return { ...payload, fromCache: false, error: null };
    } catch (err) {
      const message =
        err.name === 'AbortError'
          ? 'GitHub request timed out.'
          : !navigator.onLine
            ? 'No internet connection.'
            : err.message || 'Unable to reach GitHub API.';

      if (cached) {
        return { ...cached, fromCache: true, error: message };
      }
      return {
        fetchedAt: null,
        profile: null,
        repos: [],
        paginationComplete: false,
        languageAnalysis: { mode: 'none', scope: '', entries: [] },
        contributionCalendar: null,
        fromCache: false,
        error: message,
      };
    } finally {
      inFlightRequest = null;
    }
  })();

  return inFlightRequest;
}
