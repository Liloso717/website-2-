import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { transform as transformCss } from 'lightningcss';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

const BIG_SUR_CSS_TARGETS = {
  safari: 14 << 16,
  chrome: 87 << 16,
  firefox: 78 << 16,
};

/**
 * Unwraps top-level CSS `@layer <name> { ... }` blocks (preserving their exact
 * cascade order: properties -> theme -> base -> components -> utilities -> custom)
 * and removes bare `@layer ...;` statements so macOS Big Sur Safari 14–15.3 and
 * older Chrome (< 99) parse all Tailwind color tokens and utility classes.
 */
function unwrapCssLayers(css: string): string {
  if (!css.includes('@layer')) return css;
  let out = '';
  let i = 0;
  let depth = 0;
  const len = css.length;

  while (i < len) {
    const ch = css[i];
    // Preserve strings and comments verbatim so braces inside them don't confuse depth
    if (ch === '"' || ch === "'") {
      const quote = ch;
      let j = i + 1;
      while (j < len) {
        if (css[j] === '\\') {
          j += 2;
          continue;
        }
        if (css[j] === quote) {
          j += 1;
          break;
        }
        j += 1;
      }
      out += css.slice(i, j);
      i = j;
      continue;
    }
    if (ch === '/' && css[i + 1] === '*') {
      const end = css.indexOf('*/', i + 2);
      const next = end === -1 ? len : end + 2;
      out += css.slice(i, next);
      i = next;
      continue;
    }

    if (depth === 0 && css.startsWith('@layer', i)) {
      const after = css[i + 6];
      if (!after || /\s|\{/.test(after)) {
        const brace = css.indexOf('{', i + 6);
        const semi = css.indexOf(';', i + 6);
        // Bare `@layer a, b, c;` statement -> drop
        if (semi !== -1 && (brace === -1 || semi < brace)) {
          i = semi + 1;
          continue;
        }
        if (brace !== -1) {
          let j = brace + 1;
          let layerDepth = 1;
          while (j < len && layerDepth > 0) {
            const c = css[j];
            if (c === '"' || c === "'") {
              const q = c;
              j += 1;
              while (j < len) {
                if (css[j] === '\\') {
                  j += 2;
                  continue;
                }
                if (css[j] === q) {
                  j += 1;
                  break;
                }
                j += 1;
              }
              continue;
            }
            if (c === '/' && css[j + 1] === '*') {
              const e = css.indexOf('*/', j + 2);
              j = e === -1 ? len : e + 2;
              continue;
            }
            if (c === '{') layerDepth += 1;
            else if (c === '}') layerDepth -= 1;
            j += 1;
          }
          // Recursively unwrap any nested `@layer` inside the block
          out += unwrapCssLayers(css.slice(brace + 1, j - 1));
          i = j;
          continue;
        }
      }
    }

    if (ch === '{') depth += 1;
    else if (ch === '}') depth = Math.max(0, depth - 1);
    out += ch;
    i += 1;
  }

  return out;
}

/**
 * Adds a standard `vh` fallback immediately before any `dvh` declaration
 * (e.g. `height:100vh;height:100dvh`) for Big Sur Safari 14–15.3 / older Chrome.
 */
function addDvhFallbacks(css: string): string {
  if (!css.includes('dvh')) return css;
  return css.replace(
    /([;{]\s*)((?:min-|max-)?height\s*:\s*)([^;{}]*?\ddvh\b[^;{}]*)/gi,
    (_match, prefix: string, prop: string, val: string) => {
      const fallbackVal = val.replace(/(\d(?:\.\d+)?)dvh\b/gi, '$1vh');
      if (fallbackVal === val) return `${prefix}${prop}${val}`;
      return `${prefix}${prop}${fallbackVal};${prop}${val}`;
    }
  );
}

/**
 * Ensures Tailwind CSS v4 colors, gradients, and layout units load reliably on
 * macOS Big Sur (Safari 14.0–16.6, older Chrome) in both dev and production:
 * - Lowers modern CSS Color 4 (`oklch`/`oklab`) with sRGB `#hex` fallbacks
 * - Strips `in oklab`/`in oklch` from gradient interpolation (unsupported < Safari 16.2 / Chrome 111)
 * - Unwraps `@layer` blocks (dropped entirely by Safari < 15.4 / Chrome < 99)
 * - Prepends `vh` fallbacks before `dvh` declarations (unsupported < Safari 15.4 / Chrome 108)
 */
function stripGradientColorSpace(css: string): string {
  return css
    .replace(/(--tw-gradient-position\s*:[^;{}]*?)\s+in\s+(?:oklab|oklch)\b/gi, '$1')
    .replace(/((?:linear|radial|conic)-gradient\([^;{}]*?)\s+in\s+(?:oklab|oklch)\b/gi, '$1');
}

function downlevelCssForBigSur(code: string, filename: string, minify: boolean): string {
  let result = stripGradientColorSpace(code);
  // Lower oklch/oklab/nesting via LightningCSS to guarantee sRGB #hex fallbacks in dev & prod
  try {
    const transformed = transformCss({
      filename,
      code: Buffer.from(result),
      minify,
      targets: BIG_SUR_CSS_TARGETS,
    });
    result = transformed.code.toString();
  } catch {
    // Keep original CSS if LightningCSS cannot parse a partial snippet
  }
  result = stripGradientColorSpace(result);
  result = unwrapCssLayers(result);
  result = addDvhFallbacks(result);
  return result;
}

function bigSurCssCompat(): Plugin {
  let isBuild = false;
  return {
    name: 'big-sur-css-compat',
    enforce: 'post',
    configResolved(config) {
      isBuild = config.command === 'build';
    },
    transform(code, id) {
      const cleanId = id.split('?')[0];
      if (!cleanId.endsWith('.css')) return null;
      if (
        !code.includes('@layer') &&
        !code.includes('oklch') &&
        !code.includes('oklab') &&
        !code.includes('dvh')
      ) {
        return null;
      }
      return {
        code: downlevelCssForBigSur(code, cleanId, isBuild),
        map: null,
      };
    },
    generateBundle(_options, bundle) {
      for (const [fileName, chunk] of Object.entries(bundle)) {
        if (chunk.type === 'asset' && fileName.endsWith('.css') && typeof chunk.source === 'string') {
          chunk.source = downlevelCssForBigSur(chunk.source, fileName, true);
        }
      }
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      bigSurCssCompat(),
    ],
    css: {
      lightningcss: {
        targets: BIG_SUR_CSS_TARGETS,
      },
    },
    resolve: {
      dedupe: ['react', 'react-dom', 'react/jsx-runtime', 'react/jsx-dev-runtime'],
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
        'firebase/app': '@firebase/app',
        'firebase/auth': '@firebase/auth',
        'firebase/firestore': '@firebase/firestore',
        'idb': path.resolve(import.meta.dirname, './src/shims/idb.ts'),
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
      target: ['es2019', 'safari14', 'chrome87', 'firefox78'],
      cssTarget: ['safari14', 'chrome87', 'firefox78'],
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
