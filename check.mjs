// Self-check: every track is drivable, races finish, each stage can be won with a car the player can afford by then,
// and coins, buying, stages, the boss and saving follow the rules.   node check.mjs
import assert from 'node:assert/strict';
import { open } from './shot.mjs';
const tracks = async (from, to) => { // three chapters of circuits: smooth, apart, nothing on the road, every car finishes
  const { browser, page } = await open('320x180'); const seen = new Set();
  for (let n = from; n < to; n++) {
    const r = await page.evaluate(n => {
      const g = game, o = { n }; g.load(n); const T = g.TR, w = [...g.blocks.brickWall, ...g.blocks.plasterWall]; o.len = Math.round(g.LEN); o.radius = Math.round(1 / Math.max(...T.map(p => Math.abs(p.k)))); o.start = Math.max(...Array.from({ length: 60 }, (_, i) => Math.abs(T[(i - 25 + T.length) % T.length].k)));
      o.apart = Math.round(Math.min(...T.filter((_, i) => i % 6 === 0).map((a, i) => Math.min(...T.filter((_, j) => { const d = Math.abs(j - i * 6); return Math.min(d, T.length - d) * g.LEN / T.length > 130; }).map(b => Math.hypot(a.x - b.x, a.z - b.z))))));
      o.wall = Math.min(99, ...w.flatMap(b => [-1, 1].map(e => g.roadDist(b.x + Math.cos(b.ry) * e * b.w / 2 + Math.sin(b.ry) * b.dep / 2, b.z - Math.sin(b.ry) * e * b.w / 2 + Math.cos(b.ry) * b.dep / 2)))); o.cars = g.cars.length;
      if (n < 11) { let d = 0; g.sim(170, () => { for (const c of g.cars) { d = Math.max(d, Math.abs(c.d)); if (!Number.isFinite(c.x + c.z + c.v)) o.nan = 1; } }); o.d = d; o.fin = g.cars.map(c => +c.fin.toFixed(0)); } return o;
    }, n);
    if (n < 11) console.log(JSON.stringify(r)); assert(!r.nan); assert(r.radius >= 40 && r.apart > 40 && r.wall > 9 && r.start < .02, JSON.stringify(r)); assert(!r.fin || (r.d <= 6.01 && r.fin.every(t => t > 40)), JSON.stringify(r)); assert.equal(r.cars, n % 11 === 10 ? 2 : 6); seen.add(r.len + ':' + r.radius);
  }
  assert.equal(seen.size, to - from, 'circuits repeat'); await browser.close();
};
const controls = async () => { // full throttle gains speed, the wall holds, steering turns, braking stops
  const { browser, page } = await open('320x180');
  const p = await page.evaluate(() => {
    const g = game, c = g.cars[0], K = g.key, run = (s, k) => { for (const q in K) K[q] = 0; Object.assign(K, k); for (let i = 0; i < s * 60; i++) g.player(c, 1 / 60); }, o = {};
    const p0 = g.at(20, 0); Object.assign(c, { s: 20, d: 0, x: p0.x, z: p0.z, yaw: p0.yaw, vx: 0, vz: 0, v: 0, steer: 0, fin: 0 });
    run(4, { u: 1 }); o.v4 = c.v; const y = c.yaw; run(.4, { u: 1, r: 1 }); o.right = c.yaw < y; o.dRight = c.d; run(.8, { u: 1, l: 1 }); o.left = c.yaw > y; run(6, { u: 1 }); o.d = Math.abs(c.d); run(5, { d: 1 }); o.vStop = c.v; for (const q in K) K[q] = 0; return o;
  });
  assert(p.v4 > 25 && p.right && p.left && p.dRight > 0 && p.d <= 6.01 && p.vStop < 3, JSON.stringify(p)); await browser.close();
};
const career = async (from, to, bank) => { // a careful driver with only the buttons, who steers round slower cars, who saves up and buys the best car in reach
  const { browser, page } = await open('320x180'); await page.evaluate(b => { Object.assign(game.save, b); }, bank); const log = [];
  for (let n = from; n < to; n++) log.push(await page.evaluate(n => {
    const g = game, S = g.save, K = g.key; S.stage = n; const can = g.CARS.filter(c => !c.boss && (S.own.includes(c.id) || c.price <= S.coins)), car = can.at(-1); if (!S.own.includes(car.id)) { S.coins -= car.price; S.own.push(car.id); } g.look(car.id); g.load(n); let hits = 0, side = 0; const c = g.cars[0];
    g.sim(170, () => { if (c.fin) return; const slow = g.cars.find(r => r.i && (r.s - c.s + g.LEN) % g.LEN < 9 + c.v * .5 && Math.abs(r.d - side) < 2.4); if (slow) side = slow.d > 0 ? slow.d - 3.2 : slow.d + 3.2; else side *= .99; const a = g.at(c.s + 9 + c.v * .45, side), t = Math.atan2(a.x - c.x, a.z - c.z) - c.yaw, e = Math.atan2(Math.sin(t), Math.cos(t)); K.r = e < -.025; K.l = e > .025; K.d = c.v > g.at(c.s + c.v * .1, 0).v * 1.06 * Math.sqrt(c.grip); K.u = !K.d; if (Math.abs(c.d) > 5.99) hits++; }, true); for (const q in K) K[q] = 0;
    const first = Math.min(...g.cars.slice(1).map(r => r.fin || 1e3)); return { n, car: car.id, you: +c.fin.toFixed(1), won: S.stage > n, first: +first.toFixed(1), hits, coins: S.coins };
  }, n));
  await browser.close(); return log;
};
const rules = async () => {
  const { browser, page } = await open('320x180');
  const r = await page.evaluate(async () => {
    const g = game, S = () => g.save, o = {}, wait = async f => { for (let i = 0; i < 400 && !f(); i++) await new Promise(r => setTimeout(r, 25)); }; await wait(() => g.state === 'menu' && !document.getElementById('go').dataset.busy);
    const race = win => { g.start(); g.sim(0); const c = g.cars; c.forEach((q, i) => { q.lap = i ? 0 : 1; q.fin = 0; }); if (!win) c.slice(1).forEach(q => q.fin = 1); Object.assign(c[0], { lap: 1, s: g.LEN - .01, v: 20 }); const p = g.at(g.LEN - .01, 0); Object.assign(c[0], { x: p.x, z: p.z, yaw: p.yaw, vx: p.fx * 20, vz: p.fz * 20 }); for (let i = 0; i < 30 && g.state === 'race'; i++) g.step(1 / 60); };
    o.start = structuredClone(S()); g.browse(1); o.poor = g.buy(); o.goOff = document.getElementById('go').disabled; g.browse(-1);
    race(false); o.lose = { stage: S().stage, coins: S().coins }; await g.garage(); race(true); o.win = { stage: S().stage, coins: S().coins, first: g.prize(0, 1), last: g.prize(0, 6) }; await g.garage(); o.next = g.stage;
    g.browse(1); const before = S().coins; o.buy = g.buy(); o.spent = before - S().coins; o.again = g.buy(); o.own = [...S().own]; for (let i = 1; i < 11; i++) { race(true); await g.garage(); if (i === 9) o.boss = { stage: g.stage, is: g.isBoss(g.stage), cars: g.cars.length, name: g.cars[1].name, title: document.getElementById('ttl').textContent }; } o.after = { stage: S().stage, msg: document.getElementById('msg').textContent }; o.stored = JSON.parse(localStorage.getItem('race-save')); return o;
  });
  console.log(JSON.stringify(r)); assert.deepEqual(r.start, { n: 0, coins: 0, stage: 0, own: ['hatch'], car: 'hatch' }); assert(!r.poor && r.goOff, 'bought without coins'); assert.equal(r.lose.stage, 0); assert.equal(r.lose.coins, r.win.last); assert.equal(r.win.stage, 1); assert.equal(r.next, 1); assert.equal(r.win.coins, r.win.first + r.win.last);
  assert(r.buy && !r.again); assert.equal(r.spent, 600); assert.deepEqual(r.own, ['hatch', 'sedan']); assert(r.boss.is && r.boss.stage === 10 && r.boss.cars === 2 && r.boss.title.includes(r.boss.name)); assert.equal(r.after.stage, 11); assert(r.after.msg.startsWith('2-р бүлэг')); assert.equal(r.stored.stage, 11);
  await page.reload(); await page.waitForFunction(() => window.game, null, { timeout: 100000 }); const again = await page.evaluate(() => ({ s: game.stage, own: game.save.own })); assert.equal(again.s, 11); assert.deepEqual(again.own, ['hatch', 'sedan']); // progress survives a reload
  await browser.close();
};
const cloud = async () => { // the private store: a newer copy there wins, an older one is overwritten, a broken one is ignored
  const { browser, page } = await open('320x180');
  const r = await page.evaluate(async () => {
    let row = { n: 9, coins: 4000, stage: 4, own: ['hatch', 'suv', 'nope'], car: 'suv' }, path; const pause = () => new Promise(r => setTimeout(r, 300)), doc = { get: async () => ({ exists: !!row, data: () => row, metadata: { fromCache: false } }), set: async d => { row = d; } };
    self.claude = { use: async n => n === 'db' ? { doc: p => (path = p, doc) } : { id: async () => 'u1' } }; const o = {}; await game.connect(); for (let i = 0; i < 400 && game.stage !== 4; i++) await new Promise(r => setTimeout(r, 25)); await pause(); o.path = path; o.took = { ...structuredClone(game.save), stageNow: game.stage };
    game.browse(1); game.buy(); await pause(); o.sent = structuredClone(row); row = { n: 1, coins: 5, stage: 0, own: [], car: 'hatch' }; await game.connect(); await pause(); o.kept = game.save.stage; o.over = row.stage; row = { n: 99, coins: 'x' }; await game.connect(); await pause(); o.broken = game.save.stage; return o;
  });
  assert.equal(r.path, 'data/users/u1/save'); assert.deepEqual(r.took.own, ['hatch', 'suv']); assert(r.took.car === 'suv' && r.took.coins === 4000 && r.took.stageNow === 4); assert(r.sent.own.includes('roadster') && r.sent.coins === 1000 && r.sent.n === 10, JSON.stringify(r)); assert(r.kept === 4 && r.over === 4 && r.broken === 4, JSON.stringify(r)); await browser.close();
};
const part = process.argv[2], all = { cloud, tracks: () => Promise.all([tracks(0, 6), tracks(6, 13), tracks(13, 33)]), controls, rules, career: async () => { // the driver above wins or comes close everywhere, and the first race is an easy win
  const log = (await Promise.all([career(0, 6, { coins: 0 }), career(6, 11, { coins: 3500, own: ['hatch', 'sedan', 'pickup'] }), career(11, 16, { coins: 6600 }), career(21, 23, { coins: 13100 })])).flat(); console.table(log); assert(log.slice(0, 3).every(r => r.won), 'the first races should be easy'); for (const r of log) assert(r.you > 0 && r.you < r.first + 2, 'a good driver cannot keep up at stage ' + r.n);
} };
await Promise.all((part ? [part] : Object.keys(all)).map(k => all[k]().then(() => console.log(k, 'OK'))));
