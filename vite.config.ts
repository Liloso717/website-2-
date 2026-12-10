import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
    ],
    resolve: {
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
        'firebase/app': '@firebase/app',
        'firebase/auth': '@firebase/auth',
        'firebase/firestore': '@firebase/firestore',
        'lucide-react': path.resolve(import.meta.dirname, './src/shims/lucide-react.tsx'),
        'recharts': path.resolve(import.meta.dirname, './src/shims/recharts.tsx'),
      },
    },
    optimizeDeps: {
      entries: ['index.html', 'src/**/*.{ts,tsx}'],
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'motion/react',
        'tailwind-merge',
        '@firebase/app',
        '@firebase/auth',
        '@firebase/firestore',
        'three',
        'three/addons/controls/OrbitControls.js',
        'three/addons/environments/RoomEnvironment.js',
        'three/addons/loaders/GLTFLoader.js',
      ],
    },
    build: {
      sourcemap: false,
      emptyOutDir: true,
      reportCompressedSize: false,
      rolldownOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/@firebase') || id.includes('node_modules/firebase')) {
              return 'vendor-firebase';
            }
            if (
              id.includes('node_modules/react/') ||
              id.includes('node_modules/react-dom/') ||
              id.includes('node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) {
              return 'vendor-motion';
            }
            if (id.includes('node_modules/three')) return 'vendor-three';
            if (id.includes('src/data/appleMusicFullCatalog')) return 'apple-catalog';
            if (id.includes('src/data/soundcloudPlaylist')) return 'music-catalog';
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
