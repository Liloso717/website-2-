import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import type { Plugin } from 'vite';

interface ChunkRow {
  file: string;
  bytes: number;
  gzip: number;
  firstPaint: boolean;
  kind: 'entry' | 'lazy' | 'shared' | 'css' | 'asset';
  topModules: { id: string; bytes: number }[];
}

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
const pad = (s: string, n: number) => (s.length >= n ? s.slice(0, n - 1) + '…' : s + ' '.repeat(n - s.length));
const shortId = (id: string, root: string) =>
  id.replace(/\0/g, '').replace(root + path.sep, '').replace(/^.*node_modules[\\/]/, 'node_modules/');

/**
 * Prints what ships in the build and what loads before first paint.
 *
 * "First paint" = the entry chunk plus every chunk it imports statically
 * (lazy `import()` chunks are excluded), plus their CSS.
 * A full table is also written to bundle-report.html in the project root
 * (gitignored; not deployed).
 */
export function bundleReport(): Plugin {
  let root = process.cwd();
  return {
    name: 'bundle-report',
    apply: 'build',
    configResolved(config) {
      root = config.root;
    },
    generateBundle(_options, bundle) {
      const chunks = Object.values(bundle);
      const byFile = new Map(chunks.map((c) => [c.fileName, c]));

      // Walk static imports from entry chunks.
      const firstPaint = new Set<string>();
      const visit = (file: string) => {
        if (firstPaint.has(file)) return;
        firstPaint.add(file);
        const c = byFile.get(file);
        if (c && c.type === 'chunk') {
          c.imports.forEach(visit);
          const css = (c as { viteMetadata?: { importedCss?: Set<string> } }).viteMetadata?.importedCss;
          css?.forEach((f) => firstPaint.add(f));
        }
      };
      chunks.forEach((c) => c.type === 'chunk' && c.isEntry && visit(c.fileName));

      const rows: ChunkRow[] = [];
      for (const c of chunks) {
        if (c.type === 'chunk') {
          const code = Buffer.from(c.code);
          const modules = Object.entries(c.modules ?? {})
            .map(([id, m]) => ({ id: shortId(id, root), bytes: m.renderedLength ?? 0 }))
            .sort((a, b) => b.bytes - a.bytes)
            .slice(0, 8);
          rows.push({
            file: c.fileName,
            bytes: code.length,
            gzip: zlib.gzipSync(code).length,
            firstPaint: firstPaint.has(c.fileName),
            kind: c.isEntry ? 'entry' : c.isDynamicEntry ? 'lazy' : 'shared',
            topModules: modules,
          });
        } else if (/\.(css|js)$/.test(c.fileName)) {
          const buf = Buffer.from(c.source as string | Uint8Array);
          rows.push({
            file: c.fileName,
            bytes: buf.length,
            gzip: zlib.gzipSync(buf).length,
            firstPaint: firstPaint.has(c.fileName),
            kind: c.fileName.endsWith('.css') ? 'css' : 'asset',
            topModules: [],
          });
        }
      }
      rows.sort((a, b) => Number(b.firstPaint) - Number(a.firstPaint) || b.gzip - a.gzip);

      const fp = rows.filter((r) => r.firstPaint);
      const sum = (rs: ChunkRow[], k: 'bytes' | 'gzip') => rs.reduce((a, r) => a + r[k], 0);

      const lines = [
        '',
        '── Bundle report ─────────────────────────────────────────────',
        `First paint: ${fp.length} files, ${kb(sum(fp, 'gzip'))} gzip (${kb(sum(fp, 'bytes'))} raw)`,
        `Everything:  ${rows.length} files, ${kb(sum(rows, 'gzip'))} gzip (${kb(sum(rows, 'bytes'))} raw)`,
        '',
        'Loaded before first paint:',
        ...fp.map((r) => `  ${pad(r.file, 52)} ${pad(kb(r.gzip), 10)} gzip`),
        '',
        'Largest lazy chunks:',
        ...rows
          .filter((r) => !r.firstPaint)
          .slice(0, 10)
          .map((r) => `  ${pad(r.file, 52)} ${pad(kb(r.gzip), 10)} gzip`),
        '',
        'Full table: bundle-report.html',
        '──────────────────────────────────────────────────────────────',
      ];
      console.log(lines.join('\n'));

      const esc = (s: string) => s.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]!);
      const tr = rows
        .map(
          (r) =>
            `<tr class="${r.firstPaint ? 'fp' : ''}"><td>${esc(r.file)}</td><td>${r.kind}${
              r.firstPaint ? ' · first paint' : ''
            }</td><td>${kb(r.bytes)}</td><td>${kb(r.gzip)}</td><td>${r.topModules
              .map((m) => `${esc(m.id)} <span>${kb(m.bytes)}</span>`)
              .join('<br>')}</td></tr>`
        )
        .join('\n');
      const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Bundle report</title><style>
body{font:13px system-ui,sans-serif;margin:16px;color:#111}table{border-collapse:collapse;width:100%}
td,th{border-bottom:1px solid #ddd;padding:6px;text-align:left;vertical-align:top}tr.fp{background:#fff6e5}
span{color:#777}h1{font-size:18px}</style>
<h1>Bundle report</h1>
<p><b>First paint:</b> ${fp.length} files, ${kb(sum(fp, 'gzip'))} gzip · <b>Everything:</b> ${rows.length} files, ${kb(
        sum(rows, 'gzip')
      )} gzip</p>
<table><tr><th>File</th><th>Type</th><th>Raw</th><th>Gzip</th><th>Biggest modules inside</th></tr>
${tr}</table>`;
      fs.writeFileSync(path.join(root, 'bundle-report.html'), html);
    },
  };
}
