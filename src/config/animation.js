
export const animationConfig = {
  comic: {
    panelDuration: 1.5,
    transitionDuration: 0.6,
    zoomStart: 1.4,
    zoomEnd: 1,
  },

  monitor: {
    duration: 2.6,
  },

  corridor: {
    duration: 4,
    pictureTransition: 1.5,
  },

  title: {
    revealDuration: 2,
    holdDuration: 1.5,
    lightSweepDuration: 1.2,
  },

  walk: {
    duration: 6,
  },

  performance: {
    maxPixelRatio: 1.5,
    targetFPS: 60,
    lowQualityFPS: 30,
    antialias: true,
    shadows: false,
  },

  accessibility: {
    skipIntro: true,
    replayKey: "r",
    respectReducedMotion: true,
  },
};
