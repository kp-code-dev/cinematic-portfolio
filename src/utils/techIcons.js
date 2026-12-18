const ICONS = {
  // Category icons
  frontend: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="14" rx="2"/><path d="M8 21h8M12 18v3M8 9l-2.5 2.5L8 14M16 9l2.5 2.5L16 14M13 8l-2 7"/></svg>`,
  backend: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/><circle cx="7" cy="7" r="1" fill="currentColor"/><circle cx="7" cy="17" r="1" fill="currentColor"/><path d="M12 10v4"/></svg>`,
  database: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><ellipse cx="12" cy="5.5" rx="7.5" ry="2.8"/><path d="M4.5 5.5v13c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8v-13"/><path d="M4.5 12c0 1.55 3.36 2.8 7.5 2.8s7.5-1.25 7.5-2.8"/></svg>`,
  ai: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.9 4.9l2.8 2.8M16.3 16.3l2.8 2.8M19.1 4.9l-2.8 2.8M7.7 16.3l-2.8 2.8"/></svg>`,
  tools: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M14.7 6.3a4 4 0 0 0-5.4 5.4l-5.6 5.6a1.5 1.5 0 0 0 2.1 2.1l5.6-5.6a4 4 0 0 0 5.4-5.4l-2.3 2.3-2.1-2.1 2.3-2.3z"/></svg>`,
  creative: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><polygon points="12 3 21 8 21 16 12 21 3 16 3 8"/><path d="M12 21v-9M12 12l9-4M12 12L3 8"/></svg>`,

  // HTML5 (shield with 5)
  html5: `<svg viewBox="0 0 24 24"><path fill="#E34F26" d="M4 3l1.5 16.5L12 21.5l6.5-2L20 3H4z"/><path fill="#fff" d="M16.3 7.5H9.6l.2 2.2h6.3l-.5 5.4-3.6 1-3.6-1-.2-2.5h2l.1 1.2 1.7.5 1.7-.5.2-2.2H8l-.5-6.1h9l-.2 2z"/></svg>`,

  // CSS3 (shield with 3, not 5)
  css3: `<svg viewBox="0 0 24 24"><path fill="#1572B6" d="M4 3l1.5 16.5L12 21.5l6.5-2L20 3H4z"/><path fill="#fff" d="M16.5 6.5H7.6l.2 2h6.4l-.2 1.9H9.3l.2 2h4.3l-.3 2.2-1.5.4-1.5-.4-.1-1.2h-2l.2 2.7 3.4 1 3.4-1 .8-8.1.3-1.5z"/></svg>`,

  // JavaScript
  javascript: `<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2" fill="#F7DF1E"/><path fill="#111" d="M13.5 16.8c.4.7.9 1.2 1.8 1.2.8 0 1.3-.4 1.3-.9 0-.6-.5-.9-1.4-1.3l-.5-.2c-1.4-.6-2.3-1.3-2.3-2.9 0-1.4 1.1-2.5 2.8-2.5 1.2 0 2.1.4 2.7 1.6l-1.5.9c-.3-.6-.7-.8-1.2-.8-.5 0-.9.3-.9.8 0 .6.4.8 1.2 1.2l.5.2c1.6.7 2.5 1.4 2.5 3 0 1.7-1.4 2.7-3.2 2.7-1.8 0-2.9-.8-3.5-2l1.7-1zm-4.9.1c.3.5.6.9 1.2.9.6 0 1-.2 1-1.2v-6.2h1.9v6.3c0 1.9-1.1 2.8-2.8 2.8-1.5 0-2.4-.8-2.8-1.7l1.5-.9z"/></svg>`,

  // React
  react: `<svg viewBox="0 0 24 24" fill="none" stroke="#61DAFB" stroke-width="1.5"><circle cx="12" cy="12" r="2.1" fill="#61DAFB" stroke="none"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(120 12 12)"/></svg>`,

  reactRouter: `<svg viewBox="0 0 24 24" fill="none" stroke="#CA4245" stroke-width="1.8"><circle cx="6" cy="17" r="2.2" fill="#CA4245"/><circle cx="18" cy="7" r="2.2" fill="#CA4245"/><circle cx="18" cy="17" r="2.2"/><path d="M8 15.8L16 8.2M8.2 17h7.6"/></svg>`,
  tailwind: `<svg viewBox="0 0 24 24"><path fill="#38BDF8" d="M12 6c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.3.74 1.9 1.35.98 1 2.12 2.15 4.6 2.15 2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.3-.74-1.9-1.35C15.62 7.15 14.48 6 12 6zm-5 6c-2.67 0-4.33 1.33-5 4 1-1.33 2.17-1.83 3.5-1.5.76.19 1.3.74 1.9 1.35.98 1 2.12 2.15 4.6 2.15 2.67 0 4.33-1.33 5-4-1 1.33-2.17 1.83-3.5 1.5-.76-.19-1.3-.74-1.9-1.35C10.62 13.15 9.48 12 7 12z"/></svg>`,
  vite: `<svg viewBox="0 0 24 24"><path fill="#646CFF" d="M21 4.5L12.4 20.4a.5.5 0 0 1-.88 0L3 4.5a.5.5 0 0 1 .55-.73L12 5.4l8.45-1.63a.5.5 0 0 1 .55.73z"/><path fill="#FFD62E" d="M15.8 3.2l-5.1 1-.3 6.2 2.5-.6-.7 4.2 3.8-6.4-2.4.5 2.2-4.9z"/></svg>`,
  contextApi: `<svg viewBox="0 0 24 24" fill="none" stroke="#61DAFB" stroke-width="1.7"><circle cx="12" cy="5" r="2.2"/><circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="18" r="2.2"/><path d="M10.8 7L7 16M13.2 7L17 16M8.2 18h7.6"/></svg>`,
  redux: `<svg viewBox="0 0 24 24" fill="none" stroke="#764ABC" stroke-width="1.7"><path d="M15.5 16.8c2-.2 3.5-1.7 3.5-3.8 0-1.7-1.1-3.2-2.7-3.7M8.5 7.2c-2 .2-3.5 1.7-3.5 3.8 0 1.7 1.1 3.2 2.7 3.7M10.3 18.2c1.2 1.2 3.3 1.2 4.6 0"/><circle cx="9.2" cy="7.5" r="1.4" fill="#764ABC"/><circle cx="15.8" cy="16.5" r="1.4" fill="#764ABC"/><circle cx="11.8" cy="12" r="1.4" fill="#764ABC"/></svg>`,

  // Backend
  nodejs: `<svg viewBox="0 0 24 24"><path fill="#539E43" d="M12 2.2l8.5 4.9v9.8L12 21.8l-8.5-4.9V7.1L12 2.2z"/><path fill="#fff" d="M12 7.2l4.2 2.4v4.8L12 16.8l-4.2-2.4V9.6L12 7.2z" opacity=".2"/></svg>`,
  express: `<svg viewBox="0 0 24 24" fill="none" stroke="#E5E5E5" stroke-width="1.8"><path d="M4 8l6 8M10 8l-6 8M14 14h6c0-2.5-1.3-4-3-4s-3 1.5-3 4 1.3 4 3 4c1.2 0 2.1-.5 2.6-1.3"/></svg>`,

  // Java (distinct coffee cup icon, separate from JavaScript)
  java: `<svg viewBox="0 0 24 24" fill="none" stroke="#EA2D2E" stroke-width="1.7"><path d="M6 12h10v4a4 4 0 0 1-4 4h-2a4 4 0 0 1-4-4v-4z"/><path d="M16 13h2a2 2 0 0 1 0 4h-2"/><path d="M9 8c0-1.5 2-1.5 2-3M13 8c0-1.5 2-1.5 2-3" stroke="#5382A1"/></svg>`,
  springBoot: `<svg viewBox="0 0 24 24"><path fill="#6DB33F" d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9L12 3z"/><path fill="#fff" d="M12 7.5v5M9.2 9.2a4.2 4.2 0 1 0 5.6 0" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/></svg>`,

  // Database
  mongodb: `<svg viewBox="0 0 24 24"><path fill="#47A248" d="M12 2.5c2.8 3.6 4.4 6.7 4.4 10.2 0 3.7-2 6.5-4.4 8.3-2.4-1.8-4.4-4.6-4.4-8.3 0-3.5 1.6-6.6 4.4-10.2z"/><path stroke="#B9BDBB" stroke-width="1.1" d="M12 7v14"/></svg>`,
  postgresql: `<svg viewBox="0 0 24 24" fill="none" stroke="#336791" stroke-width="1.7"><path d="M7 9c0-3 2.2-5 5-5s5 2 5 5c0 2.2-1 3.8-2 5v4.5a1.5 1.5 0 0 1-3 0V15h-1v3.5a1.5 1.5 0 0 1-3 0V14c-1-1.2-1-2.8-1-5z" fill="#336791" fill-opacity=".22"/><circle cx="10.2" cy="8.5" r=".8" fill="#E5E5E5"/><circle cx="13.8" cy="8.5" r=".8" fill="#E5E5E5"/></svg>`,
  sql: `<svg viewBox="0 0 24 24" fill="none" stroke="#B9BDBB" stroke-width="1.7"><ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M5 12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5"/></svg>`,
  plsql: `<svg viewBox="0 0 24 24" fill="none" stroke="#D90000" stroke-width="1.7"><ellipse cx="12" cy="6" rx="7" ry="2.5"/><path d="M5 6v12c0 1.4 3.1 2.5 7 2.5s7-1.1 7-2.5V6"/><path d="M9 12l2 2 4-4" stroke="#E5E5E5"/></svg>`,

  // AI
  python: `<svg viewBox="0 0 24 24"><path fill="#3776AB" d="M11.9 3c-3 0-2.8 1.3-2.8 1.3v1.4h2.9v.5H7.2S5 6 5 9.1s1.9 3 1.9 3h1.1v-1.5s-.1-1.9 1.9-1.9h3.2s1.8 0 1.8-1.8V4.6S15.2 3 11.9 3z"/><path fill="#FFD43B" d="M12.1 21c3 0 2.8-1.3 2.8-1.3v-1.4H12v-.5h4.8s2.2.2 2.2-2.9-1.9-3-1.9-3H16v1.5s.1 1.9-1.9 1.9h-3.2s-1.8 0-1.8 1.8v2.3S8.8 21 12.1 21z"/></svg>`,
  gemini: `<svg viewBox="0 0 24 24"><path fill="#8AB4F8" d="M12 2c.7 5.2 4.8 9.3 10 10-5.2.7-9.3 4.8-10 10-.7-5.2-4.8-9.3-10-10 5.2-.7 9.3-4.8 10-10z"/></svg>`,
  groq: `<svg viewBox="0 0 24 24" fill="none" stroke="#F55036" stroke-width="1.9"><circle cx="12" cy="12" r="7.5"/><path d="M12 12h4.5v3.5"/></svg>`,
  aiAgents: `<svg viewBox="0 0 24 24" fill="none" stroke="#B9BDBB" stroke-width="1.7"><rect x="6" y="7" width="12" height="10" rx="2"/><circle cx="9.5" cy="12" r="1" fill="#D90000"/><circle cx="14.5" cy="12" r="1" fill="#D90000"/><path d="M12 3v4M9 20h6"/></svg>`,
  speech: `<svg viewBox="0 0 24 24" fill="none" stroke="#B9BDBB" stroke-width="1.7"><rect x="9" y="3" width="6" height="10" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M8 21h8"/></svg>`,
  tts: `<svg viewBox="0 0 24 24" fill="none" stroke="#B9BDBB" stroke-width="1.7"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>`,
  assistant: `<svg viewBox="0 0 24 24" fill="none" stroke="#D90000" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><path d="M8.5 12h2l1.5-3 2 6 1.5-3h2" stroke="#E5E5E5"/></svg>`,

  // Developer Tools (Git & GitHub separate)
  git: `<svg viewBox="0 0 24 24"><path fill="#F05032" d="M21.2 11.2l-8.4-8.4a1.2 1.2 0 0 0-1.7 0L9.3 4.6l2.2 2.2a1.4 1.4 0 0 1 1.8 1.8l2.1 2.1a1.4 1.4 0 1 1-.8.8l-2-2v5.2a1.4 1.4 0 1 1-1.1 0V9.4a1.4 1.4 0 0 1-.8-1.8L8.5 5.4l-5.7 5.7a1.2 1.2 0 0 0 0 1.7l8.4 8.4a1.2 1.2 0 0 0 1.7 0l8.3-8.3a1.2 1.2 0 0 0 0-1.7z"/></svg>`,
  github: `<svg viewBox="0 0 24 24"><path fill="#E5E5E5" d="M12 2.5A9.5 9.5 0 0 0 9 21c.5.1.7-.2.7-.5v-1.8c-2.8.6-3.4-1.2-3.4-1.2-.5-1.1-1.1-1.4-1.1-1.4-.9-.6.1-.6.1-.6 1 .1 1.5 1 1.5 1 .9 1.5 2.3 1.1 2.9.8.1-.6.3-1.1.6-1.3-2.2-.3-4.6-1.1-4.6-5 0-1.1.4-2 1-2.7-.1-.3-.4-1.3.1-2.6 0 0 .8-.3 2.7 1a9.4 9.4 0 0 1 4.8 0c1.9-1.3 2.7-1 2.7-1 .5 1.3.2 2.3.1 2.6.6.7 1 1.6 1 2.7 0 3.9-2.4 4.7-4.6 5 .4.3.7.9.7 1.9v2.8c0 .3.2.6.7.5A9.5 9.5 0 0 0 12 2.5z"/></svg>`,
  vscode: `<svg viewBox="0 0 24 24"><path fill="#007ACC" d="M17.5 3l-9.2 8.4L4.6 8.5 3 9.3v5.4l1.6.8 3.7-2.9 9.2 8.4L21 19.3V4.7L17.5 3zm0 4.3v9.4l-5.6-4.7 5.6-4.7z"/></svg>`,
  npm: `<svg viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" fill="#CB3837"/><path fill="#fff" d="M6 9h3v6H7.5v-4.5H6V9zm4.5 0H14v4.5h-1.5V10.5H12v3h-1.5V9zm4.5 0h3v6h-1.5v-4.5H16V15h-1.5V9z"/></svg>`,
  maven: `<svg viewBox="0 0 24 24" fill="none" stroke="#C71A36" stroke-width="1.8"><path d="M4 18V6l4.5 6L13 6v12M16 14.5l2 2 3-5" stroke="#B9BDBB"/></svg>`,
  homebrew: `<svg viewBox="0 0 24 24" fill="none" stroke="#FBB040" stroke-width="1.7"><path d="M7 8h9v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V8z"/><path d="M16 10h2a1.5 1.5 0 0 1 0 3h-2"/><path d="M7 7a2 2 0 0 1 2-2h5a2 2 0 0 1 2 2" fill="#FBB040" fill-opacity=".25"/></svg>`,
  devtools: `<svg viewBox="0 0 24 24" fill="none" stroke="#4285F4" stroke-width="1.7"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="#34A853"/><path d="M12 4v5M18.9 16l-4.3-2.5M5.1 16l4.3-2.5"/></svg>`,

  // Creative Technology
  threejs: `<svg viewBox="0 0 24 24" fill="none" stroke="#E5E5E5" stroke-width="1.6"><polygon points="12 3 21 19 3 19"/><polygon points="12 9 16.5 17 7.5 17"/></svg>`,
  ffmpeg: `<svg viewBox="0 0 24 24" fill="none" stroke="#007808" stroke-width="2"><path d="M4 5h6l-6 6M14 5h6L5 20M14 19h6l-6-6" stroke="#47A248"/></svg>`,
  finalcut: `<svg viewBox="0 0 24 24" fill="none" stroke="#B9BDBB" stroke-width="1.7"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M8 5l2 5M14 5l2 5"/><polygon points="10.5 12.5 15 14.8 10.5 17" fill="#D90000" stroke="none"/></svg>`,
  aiImage: `<svg viewBox="0 0 24 24" fill="none" stroke="#B9BDBB" stroke-width="1.7"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.5" fill="#D90000" stroke="none"/><path d="M4 17l5-5 4 4 3-3 4 4"/></svg>`,
  aiVideo: `<svg viewBox="0 0 24 24" fill="none" stroke="#B9BDBB" stroke-width="1.7"><rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 10l5-3v10l-5-3v-4z"/></svg>`,
};

export function getTechIconSvg(key) {
  return ICONS[key] || ICONS.creative;
}
