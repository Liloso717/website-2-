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
      entries: 'index.html',
      noDiscovery: true,
      include: [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'react/jsx-dev-runtime',
        'motion/react',
        'tailwind-merge',
        'firebase/app',
        'firebase/auth',
        'firebase/firestore',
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
      target: 'es2022',
      cssMinify: 'lightningcss' as const,
      modulePreload: { polyfill: false },
      sourcemap: false,
      emptyOutDir: true,
      reportCompressedSize: false,
      rolldownOptions: {
        output: {
          // Named vendor groups. Higher priority wins, so React is always kept in
          // vendor-react. Before this, React's core was pulled into vendor-motion
          // (motion depends on React), which forced the whole motion library to
          // download before the first screen could show.
          codeSplitting: {
            groups: [
              { name: 'vendor-react', test: /node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 50 },
              { name: 'vendor-firebase', test: /node_modules[\\/](@firebase|firebase)[\\/]/, priority: 40 },
              { name: 'vendor-three', test: /node_modules[\\/]three[\\/]/, priority: 30 },
              { name: 'vendor-motion', test: /node_modules[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/, priority: 20 },
              { name: 'nashville-city', test: /src[\\/]room3d[\\/](buildSkyline|city[\\/](downtown|eastBank|northNashville|landmarks|bridges|town|board|build[A-Z]))/, priority: 15 },
              { name: 'apple-catalog', test: /src[\\/]data[\\/]appleMusicFullCatalog/, priority: 10 },
              { name: 'music-catalog', test: /src[\\/]data[\\/]soundcloudPlaylist/, priority: 10 },
            ],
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
