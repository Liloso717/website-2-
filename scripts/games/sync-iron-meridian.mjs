/**
 * Copies Iron Meridian into the site, so it can be played from the 3D House and Games & Quests.
 * The game itself lives in the Liloso717-diff repo. After changing it there, run:
 *   node scripts/games/sync-iron-meridian.mjs ../liloso717-diff
 */
import fs from 'node:fs';
import path from 'node:path';

const from = process.argv[2];
if (!from || !fs.existsSync(path.join(from, 'index.html'))) {
  console.error('Give the folder Iron Meridian is in.');
  process.exit(1);
}
const to = path.resolve(import.meta.dirname, '../../public/games/iron-meridian');
fs.rmSync(to, { recursive: true, force: true });
fs.mkdirSync(to, { recursive: true });
for (const name of fs.readdirSync(from)) {
  if (/\.(js|png)$/.test(name) || name === 'tex') fs.cpSync(path.join(from, name), path.join(to, name), { recursive: true });
}

/** The way back, in the corner the game keeps clear */
const EXIT = `<style>
#toHouse{position:fixed;left:calc(10px + env(safe-area-inset-left,0px));top:calc(10px + env(safe-area-inset-top,0px));z-index:80;display:flex;align-items:center;height:44px;padding:0 14px 0 10px;gap:6px;border-radius:22px;background:rgba(8,9,10,.62);color:#fff;font:700 13px -apple-system,BlinkMacSystemFont,sans-serif;text-decoration:none;touch-action:manipulation;pointer-events:auto!important}
body:has(#menu:not(.hidden)) #toHouse{left:auto;top:auto;right:calc(12px + env(safe-area-inset-right,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px))}
#toHouse svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
</style>
<a id="toHouse" href="/?view=room"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>House</a>
<script>
{ const a = document.getElementById('toHouse');
  a.addEventListener('touchstart', e => e.stopPropagation(), { passive: true });
  a.addEventListener('touchend', e => { e.preventDefault(); e.stopPropagation(); location.assign(a.href); }); }
</script>
`;
let page = fs.readFileSync(path.join(from, 'index.html'), 'utf8');
page = page
  .replace(/<title>[^<]*<\/title>/, '<title>Iron Meridian</title>')
  .replace(/<meta name="claude:search"[^>]*>\n?/, '')
  .replace(/<link rel=manifest[^>]*>/, '');
const end = page.lastIndexOf('</body>');
page = end < 0 ? page + EXIT : page.slice(0, end) + EXIT + page.slice(end);
fs.writeFileSync(path.join(to, 'index.html'), page);
console.log('Copied to', to);
