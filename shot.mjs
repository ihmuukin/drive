// Freeze the game at a moment and save a screenshot at any LEVEL.
//   node shot.mjs --t 14 --level 0,9 --out shots [--stage 0,3,10] [--car hatch] [--ao] [--size 1280x720]
//   --t -1 shows the garage instead of a race; stage 0 is the first race, 10 the first boss
// Needs: npm i playwright three@0.180.0   (three is served locally in place of the CDN)
import { chromium } from 'playwright';
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i < 0 ? d : process.argv[i + 1]; };
const here = dirname(fileURLToPath(import.meta.url)), three = process.env.THREE_DIR || join(dirname(createRequire(import.meta.url).resolve('three')), '..');
export async function open(size = '1280x720', opts = {}) {
  const [width, height] = size.split('x').map(Number), browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width, height }, ...opts });
  page.on('pageerror', e => console.error('PAGE ERROR', e.message)); page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.error(m.text().slice(0, 1500)); });
  await page.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === 'game.local') return r.fulfill({ contentType: 'text/html', body: readFileSync(join(here, 'index.html')) }); if (u.hostname === 'cdn.jsdelivr.net') return r.fulfill({ contentType: 'text/javascript', body: readFileSync(join(three, u.pathname.replace(/^\/npm\/three@[\d.]+\//, ''))) }); return r.abort(); });
  await page.goto('http://game.local/'); await page.waitForFunction(() => window.game, null, { timeout: 240000 }); return { browser, page };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const out = arg('out', 'shots'), t = +arg('t', 14), ao = process.argv.includes('--ao') ? 1 : 0; mkdirSync(out, { recursive: true });
  const { browser, page } = await open(arg('size', '1280x720'));
  for (const st of arg('stage', '0').split(',').map(Number)) for (const l of arg('level', '9').split(',').map(Number)) { await page.evaluate(([t, l, ao, st, car]) => { game.save.stage = st; game.save.car = car; game.look(car); if (game.stage !== st) game.load(st); t < 0 ? game.still(l) : game.freeze(t, l, ao); }, [t, l, ao, st, arg('car', 'hatch')]); const f = join(out, `s${st}-t${t}-L${l}${arg('car') ? '-' + arg('car') : ''}${ao ? '-ao' : ''}.png`); await page.screenshot({ path: f, timeout: 240000 }); console.log(f, JSON.stringify(await page.evaluate(() => game.stat))); }
  await browser.close();
}
