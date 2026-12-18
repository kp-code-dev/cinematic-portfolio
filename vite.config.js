import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Exclude unused unoptimized source assets from dist/ while keeping
 * public/ originals intact and preserving all optimized/ & fallback assets.
 */
function pruneUnusedProductionAssets() {
  return {
    name: 'prune-unused-production-assets',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(process.cwd(), 'dist');
      const removeFile = (rel) => {
        const target = path.join(distDir, rel);
        if (fs.existsSync(target)) fs.rmSync(target, { force: true });
      };

      removeFile('walk-preview.html');

      const comicDir = path.join(distDir, 'assets/comic');
      if (fs.existsSync(comicDir)) {
        for (const f of fs.readdirSync(comicDir)) {
          if (f.endsWith('.png')) removeFile(path.join('assets/comic', f));
        }
      }

      const audioDir = path.join(distDir, 'assets/audio');
      if (fs.existsSync(audioDir)) {
        for (const f of fs.readdirSync(audioDir)) {
          if (f.endsWith('.mp3')) removeFile(path.join('assets/audio', f));
        }
      }

      for (const f of ['walk.mp4', 'walk-packed.mp4', 'walk-preview.webm', 'walk-start.png', 'walk-end.png']) {
        removeFile(path.join('assets/walk', f));
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [pruneUnusedProductionAssets()],
  build: {
    target: ['es2020', 'chrome87', 'safari15', 'firefox78', 'edge88'],
    chunkSizeWarningLimit: 600,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three/')) return 'three-vendor';
          if (id.includes('node_modules/opentype.js/')) return 'opentype-vendor';
        },
      },
    },
  },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
});
