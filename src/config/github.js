export const githubConfig = {
  username: 'kp-code-dev',
  profileUrl: 'https://github.com/kp-code-dev',
  endpoints: {
    profile: 'https://api.github.com/users/kp-code-dev',
    repos: 'https://api.github.com/users/kp-code-dev/repos',
    languages: (repoName) =>
      `https://api.github.com/repos/kp-code-dev/${encodeURIComponent(repoName)}/languages`,
    // Optional secure server-side GraphQL proxy for contributionCalendar (never place tokens in frontend)
    contributionsEndpoint: '',
  },
  cacheKey: 'kp_github_command_centre_v1',
  cacheDurationMs: 60 * 60 * 1000, // 60 minutes
  requestTimeoutMs: 10000,
  refreshCooldownMs: 60 * 1000,
  initialRepoLimit: 6,
  maxLanguageBudget: 8,
  languageConcurrency: 3,
  featuredProjectRepos: ['student-management-system'],
};
