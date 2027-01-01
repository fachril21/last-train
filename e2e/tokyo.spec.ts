import { type Page, expect, test } from '@playwright/test';

interface Hint { trackId: string | null; exit: string | null }
interface State { screen: string; time: number; station: string; phase: string; riding: boolean; alight: boolean; index: number; x: number; z: number; goal: { x: number; z: number } | null; next: string | null; alightAt: string | null; doorsOpen: boolean; to: string }

/** Baca keadaan game. Hanya membaca, kecuali titik tujuan jalan kaki yang dipakai walk(). */
/** Berangkat dari HP. Dari judul HP-nya baru terbuka sesudah transisi pintu kereta. */
const choose = async (page: Page) => { await page.waitForFunction(() => (window as any).kt.screen === 'rencana'); await page.evaluate(() => (window as any).kt.choose()); };
const read = (page: Page) => page.evaluate((): State => {
  const { kt } = window as any, s = kt.session, j = s.journey, g = kt.answer() as Hint & { alightAt: string | null }, plan = kt.city.plan(j.station);
  const track = plan.platforms.flatMap((p: any) => p.tracks).find((t: any) => t.id === g.trackId), way = j.ride?.way;
  const goal = j.ride ? null : track ? track.doors[4] : g.exit ? { x: g.exit === 'barat' ? plan.gates.barat - 0.5 : plan.gates.timur + 1.5, z: plan.exitHall[g.exit].z0 + 7.5 } : null;
  return { screen: kt.screen, time: j.time, station: j.station, phase: j.phase, riding: !!j.ride, alight: !!j.ride?.alight, index: j.ride?.index ?? -1, x: j.pos.x, z: j.pos.z, goal, next: way ? way.stops[(j.ride.index + 1) % way.stops.length] : null, alightAt: g.alightAt, doorsOpen: false, to: s.trip.to };
});
/** Ruas pertama rute terbaik, langsung di dalam keretanya, `before` detik game sebelum pintu terbuka di stasiun berikutnya. */
const ride = (page: Page, before: number, alight: boolean) => page.evaluate(([before, alight]) => {
  const { kt } = window as any, s = kt.session, l = s.bestFromHere().legs[0], arr = l.way.phase + l.run * l.way.service.headway + l.way.at[l.fromIndex + 1] - 40;
  s.journey = { ...s.journey, phase: 'riding', time: arr - before, ride: { way: l.way, run: l.run, boardIndex: l.fromIndex, index: l.fromIndex, car: 1, alight, boardedAt: l.dep } };
}, [before, alight] as const);
/** Pita panah di lantai sedang menyala. Dikenali dari shader-nya: hanya pita itu yang punya uLength. */
const arrowOn = (page: Page) => page.evaluate(() => {
  let on = false;
  (window as any).kt.stage.scene.traverse((o: any) => { if (o.material?.uniforms?.uLength && o.parent.visible) on = true; });
  return on;
});

/** Simpanan pemain yang sudah pernah main: pelajaran perjalanan pertama tidak muncul lagi. Dipanggil sebelum open(). */
const played = (page: Page) => page.addInitScript(() => localStorage.setItem('kereta-terakhir/tokyo-1', JSON.stringify({ trips: 1 })));
/** Langsung ke gerbang tujuan, seolah sudah menjalani rute terbaik dari sini. */
const arrive = (page: Page) => page.evaluate(() => {
  const { kt } = window as any, s = kt.session, { legs } = s.bestFromHere(), { gates, exitHall } = kt.city.plan(s.trip.to);
  s.journey = {
    ...s.journey, phase: 'station', ride: null, waiting: false, station: s.trip.to, time: legs.at(-1).arr + 60, pos: { x: gates.barat - 0.5, z: exitHall.barat.z0 + 7.5 }, path: [],
    ridden: legs.map((leg: any) => ({ leg, reachedPlatform: leg.dep - 60, car: 1 })), marks: [...s.journey.marks, ...legs.map((l: any) => ({ time: l.arr, station: l.to }))],
  };
});

/** Awasi layar terus-menerus: catat setiap jawaban yang muncul padahal pemain tidak bertanya, dan keadaan mana saja yang sempat diperiksa. */
const watchLeaks = (page: Page) => page.evaluate(() => {
  const w = window as any, { kt } = w, leaks = w.leaks = new Set<string>(), checked = w.checked = new Set<string>();
  const shown = (query: string) => [...document.querySelectorAll<HTMLElement>(query)].filter((n) => n.checkVisibility());
  setInterval(() => {
    const s = kt.session;
    if (!s || (kt.screen !== 'rencana' && kt.screen !== 'main')) return;
    const place = kt.screen === 'rencana' ? 'rencana' : s.journey.ride ? 'kereta' : 'stasiun', g = s.guide();
    checked.add(place);
    if (shown('.kt-phone').length) checked.add(`hp ${place}`);
    if (s.hint || g.step || g.trackId || g.exit || g.alightAt) leaks.add(`${place}: petunjuk terisi`);
    if (shown('.kt-step').length) leaks.add(`${place}: papan petunjuk tampil`);
    if (document.querySelector('.kt-route, .kt-map-route path')) leaks.add(`${place}: rute di HP`);
    for (const n of shown('.kt-dest, .kt-place, .kt-rivals, .kt-phone')) {
      const found = /(peron|rel) \d|turun di|pintu (keluar|barat|timur)/i.exec(n.textContent ?? '');
      if (found) leaks.add(`${place}: "${found[0]}" di ${n.className}`);
    }
  }, 100);
});
const leaksOf = (page: Page) => page.evaluate(() => ({ leaks: [...(window as any).leaks], checked: [...(window as any).checked].sort() }));

const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/tokyo-${name}.png` });

async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`/?debug&${query}`);
  await expect(page.getByRole('button', { name: /Perjalanan/ })).toBeVisible();
  return errors;
}

/** Buka HP sebentar di tengah jalan, supaya isinya ikut diperiksa watchLeaks. */
async function peek(page: Page): Promise<void> {
  const { checked } = await leaksOf(page), place = (await read(page)).riding ? 'kereta' : 'stasiun';
  if (checked.includes(`hp ${place}`)) return;
  await page.keyboard.press('KeyM');
  await expect.poll(async () => (await leaksOf(page)).checked).toContain(`hp ${place}`);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
}

/** Main dari peron ke peron memakai tombol di layar, sampai layar hasil. */
async function playThrough(page: Page, press: (name: RegExp) => Promise<void>, shots = ''): Promise<void> {
  const seen = new Set<string>(), once = async (name: string) => { if (shots && !seen.has(name)) { seen.add(name); await shot(page, `${shots}-${name}`); await peek(page); } };
  await expect(async () => {
    const s = await read(page);
    if (s.screen === 'hasil') return;
    if (s.riding) {
      await once('kereta');
      const label = (await page.locator('.kt-primary').textContent({ timeout: 500 }).catch(() => '')) ?? '';
      if (s.next === s.alightAt && !s.alight && /Turun di/.test(label)) await press(/Turun di/);
      else if (await page.locator('.kt-skip').isHidden()) await page.keyboard.press('KeyN');
    } else if (s.goal && Math.hypot(s.goal.x - s.x, s.goal.z - s.z) > 1.2) {
      await page.evaluate((target) => (window as any).kt.queue({ target }), s.goal);
    } else {
      await once('peron');
      if (await page.locator('.kt-primary').isVisible()) await press(/Naik/);
      else if (await page.getByRole('button', { name: 'Tunggu', exact: true }).isVisible()) await press(/^Tunggu$/);
    }
    expect((await read(page)).screen).toBe('hasil');
  }).toPass({ intervals: [120], timeout: 200_000 });
}

test('perjalanan penuh di desktop tanpa bertanya: rencana, jalan, naik, transit, hasil, dan jawabannya tidak pernah bocor', async ({ page }) => {
  test.setTimeout(260_000);
  const errors = await open(page, 'seed=15&level=3');
  await watchLeaks(page);
  await page.waitForTimeout(1500);
  await shot(page, '1-judul');
  await page.getByRole('button', { name: /Perjalanan/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await shot(page, '2-hp');
  await choose(page);
  await expect(page.locator('.kt-clock')).toBeVisible();
  const before = await read(page);
  await page.keyboard.down('KeyW'); await page.waitForTimeout(900); await page.keyboard.up('KeyW');
  const after = await read(page);
  expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeGreaterThan(1.5);
  await shot(page, '3-aula');
  await page.keyboard.press('KeyV'); await page.waitForTimeout(500); await shot(page, '4-atas'); await page.keyboard.press('KeyV');
  await page.keyboard.press('KeyM');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await playThrough(page, async (name) => { await page.keyboard.press(/Tunggu/.test(name.source) ? 'KeyT' : 'KeyE'); }, '5');
  await expect(page.locator('.kt-result')).toBeVisible();
  const { leaks, checked } = await leaksOf(page);
  expect(leaks).toEqual([]);
  expect(checked).toEqual(['hp kereta', 'hp rencana', 'hp stasiun', 'kereta', 'rencana', 'stasiun']);
  await expect(page.locator('.kt-result')).toContainText(/tepat waktu|mepet|telat/i);
  await expect(page.locator('.kt-result')).not.toContainText(/\bHP\b/);
  await page.waitForTimeout(800);
  await shot(page, '6-hasil');
  const code = await page.locator('.kt-result code').textContent();
  expect(code).toMatch(/^KT2\.p\.3\./);
  await page.getByRole('button', { name: /judul|menu/i }).first().click();
  await page.getByLabel('Kode dari teman').fill(code!);
  await page.getByRole('button', { name: 'Lawan', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(errors).toEqual([]);
});

/** Jari sungguhan lewat protokol Chrome: bisa beberapa jari sekaligus. */
async function fingers(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  return (type: 'touchStart' | 'touchMove' | 'touchEnd', ...points: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
}
const THUMB = { x: 100, y: 660 }, FAR = 82;

/** Arah analog menuju titik berikutnya di jalur, memakai arah kamera saat itu. */
const steer = (page: Page) => page.evaluate(() => {
  const { kt } = window as any, j = kt.session?.journey;
  if (kt.screen !== 'main' || !j || j.ride) return null;
  const g = kt.answer(), plan = kt.city.plan(j.station), track = plan.platforms.flatMap((p: any) => p.tracks).find((t: any) => t.id === g.trackId);
  const goal = track ? track.doors[4] : g.exit ? { x: g.exit === 'barat' ? plan.gates.barat - 0.5 : plan.gates.timur + 1.5, z: plan.exitHall[g.exit].z0 + 7.5 } : null;
  if (!goal || (track && Math.hypot(goal.x - j.pos.x, goal.z - j.pos.z) < 0.9)) return null;
  const next = kt.pathTo(goal).find((p: any) => Math.hypot(p.x - j.pos.x, p.z - j.pos.z) > 0.5) ?? goal, x = next.x - j.pos.x, z = next.z - j.pos.z, l = Math.hypot(x, z), yaw = kt.stage.view.yaw, s = Math.sin(yaw), c = Math.cos(yaw);
  return { right: (-c * x + s * z) / l, forward: (s * x + c * z) / l };
});

/** Taruh pemain di depan pintu rel yang keretanya paling jarang, dengan kereta masih lama. */
const toPlatform = (page: Page) => page.evaluate(() => {
  const { kt } = window as any, s = kt.session;
  // Tepat setelah satu kereta pergi, jadi yang berikutnya masih lama.
  const at = kt.city.stopsAt.get(s.journey.station).filter((x: any) => x.way.lapRuns || x.index < x.way.stops.length - 1).sort((a: any, b: any) => b.way.service.headway - a.way.service.headway)[0];
  const t = kt.city.plan(s.journey.station).platforms.flatMap((p: any) => p.tracks).find((x: any) => x.id === at.way.id), { headway } = at.way.service, first = at.way.phase + at.way.at[at.index];
  const time = first + Math.ceil((s.journey.time - first) / headway) * headway + 46;
  s.journey = { ...s.journey, time, pos: t.doors[4], path: [] };
});
/** Mainkan satu putaran melodi: pencet tepat saat bulatan masuk lingkaran. */
const playSong = (page: Page, how: 'spasi' | 'sentuh') => page.evaluate((how) => new Promise<number>((done) => {
  const { kt } = window as any, hit = new Set<number>();
  const press = () => { if (how === 'spasi') window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space' })); else document.querySelector('.kt-song')!.dispatchEvent(new PointerEvent('pointerdown', { pointerType: 'touch', bubbles: true, cancelable: true })); };
  const frame = () => {
    const song = kt.song.song;
    if (!song || song.round > 0) { done(hit.size); return; }
    song.beats.forEach((b: any, i: number) => { if (!hit.has(i) && song.time >= b.at - 0.01) { hit.add(i); press(); } });
    requestAnimationFrame(frame);
  };
  frame();
}), how);

test('lari di tangga tidak membanting kamera, di layar secepat apa pun', async ({ page }) => {
  await open(page, 'seed=7');
  await page.getByRole('button', { name: /Perjalanan/ }).click();
  await choose(page);
  await page.waitForTimeout(500);
  const turns = await page.evaluate(() => {
    const { kt } = window as any, s = kt.session, stair = kt.city.plan(s.journey.station).platforms[0].stair, wing = kt.city.plan(s.journey.station).platforms[0].wing, dir = wing === 'selatan' ? 1 : -1;
    return [60, 120, 240, 360, 1000].map((hz) => {
      let z = (stair.z0 + stair.z1) / 2;
      const at = () => ({ ...s.journey, pos: { x: (stair.x0 + stair.x1) / 2, z }, moving: true, running: true, path: [] });
      kt.stage.update(s.trip, at(), s.guide(), () => [], [], 1); kt.stage.view.face(dir === 1 ? 0 : Math.PI);
      const before = kt.stage.view.yaw;
      for (let i = 0; i < 12; i++) { z += (dir * 6) / 60; kt.stage.update(s.trip, at(), s.guide(), () => [], [], 1 / hz); }
      return Math.abs(kt.stage.view.yaw - before);
    });
  });
  for (const turn of turns) expect(turn).toBeLessThan(0.05);
});

test('turun yang diminta sebelum tiba: karakter dan kamera melangkah dari keretanya, bukan dari stasiun sebelumnya', async ({ page }) => {
  const errors = await open(page, 'seed=15&level=1'); // tanpa gangguan: jam tibanya dihitung dari jadwal
  await page.getByRole('button', { name: /Perjalanan/ }).click();
  await choose(page);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const { kt } = window as any, s = kt.session;
    (window as any).far = 0;
    const watch = () => {
      const j = s.journey;
      if (!j.ride && j.ridden.length) for (const p of [kt.stage.hero.group.position, kt.stage.view.camera.position]) (window as any).far = Math.max((window as any).far, Math.hypot(p.x - j.pos.x, p.z - j.pos.z));
      requestAnimationFrame(watch);
    };
    watch();
  });
  await ride(page, 2.5, true);
  await expect.poll(() => page.evaluate(() => (window as any).kt.session.journey.ride === null)).toBe(true);
  await page.waitForTimeout(1800);
  const far = await page.evaluate(() => (window as any).far);
  expect(far).toBeGreaterThan(0);
  expect(far).toBeLessThan(25);
  expect(errors).toEqual([]);
});

test('menunggu di desktop: minigame muncul sendiri, spasi memainkan nada, dapat semangat dan stempel', async ({ page }) => {
  const errors = await open(page, 'seed=26');
  await page.getByRole('button', { name: /Perjalanan/ }).click();
  await choose(page);
  await toPlatform(page);
  await expect(page.locator('.kt-song')).toBeVisible();
  await page.waitForTimeout(1700);
  await shot(page, '8-melodi');
  expect(await playSong(page, 'spasi')).toBeGreaterThan(5);
  await shot(page, '8-stempel');
  await expect(page.locator('.kt-actions')).toContainText('Semangat +');
  await page.keyboard.down('KeyS'); await page.waitForTimeout(250); await page.keyboard.up('KeyS');
  await expect(page.locator('.kt-song')).toBeHidden();
  expect(errors).toEqual([]);
});

test('bertanya ke petugas: 3 menit, petunjuk dan panah muncul, lalu hilang begitu naik', async ({ page }) => {
  await played(page);
  const errors = await open(page, 'seed=15&level=1');
  await page.getByRole('button', { name: /Perjalanan/ }).click();
  await choose(page);
  const step = page.locator('.kt-step'), primary = page.locator('.kt-primary');
  await expect(page.locator('.kt-clock')).toBeVisible();
  await expect(step).toBeHidden();
  expect(await arrowOn(page)).toBe(false);
  await page.evaluate(() => {
    const { kt } = window as any, s = kt.session, { rect } = kt.city.plan(s.journey.station).props.find((p: any) => p.kind === 'petugas');
    s.journey = { ...s.journey, pos: { x: (rect.x0 + rect.x1) / 2, z: rect.z1 + 0.7 }, path: [] };
  });
  await expect(primary).toContainText('Tanya petugas (3 menit)');
  const before = (await read(page)).time;
  await page.keyboard.press('KeyE');
  await expect(step).toBeVisible();
  const spent = (await read(page)).time - before;
  expect(spent).toBeGreaterThanOrEqual(180);
  expect(spent).toBeLessThan(240); // sisanya waktu biasa selama tes membaca layar
  await expect(step).toContainText(/peron \d/i);
  await expect.poll(() => arrowOn(page)).toBe(true);
  await expect(primary).toBeHidden(); // sudah dijawab: tidak ditawari lagi
  await shot(page, '9-petugas');
  // Ke pintu kereta yang ditunjuk, saat terbuka dan gerbongnya masih muat.
  expect(await page.evaluate(() => {
    const { kt } = window as any, s = kt.session, id = s.guide().trackId, t = kt.city.plan(s.journey.station).platforms.flatMap((p: any) => p.tracks).find((x: any) => x.id === id);
    const at = kt.city.stopsAt.get(s.journey.station).find((x: any) => x.way.id === id), { headway } = at.way.service, first = at.way.phase + at.way.at[at.index], next = Math.ceil((s.journey.time - first) / headway) + 1;
    for (let run = next; run < next + 20; run++) for (const door of [1, 4, 7, 10]) {
      s.journey = { ...s.journey, time: first + run * headway - 25, pos: t.doors[door], path: [], waiting: false };
      if (s.canBoard()) return true;
    }
    return false;
  })).toBe(true);
  await page.keyboard.press('KeyE');
  await expect.poll(async () => (await read(page)).riding).toBe(true);
  await expect(step).toBeHidden();
  expect(await page.evaluate(() => { const { session } = (window as any).kt, g = session.guide(); return [session.hint, g.step, g.trackId, g.exit]; })).toEqual([null, null, null, null]);
  expect(await arrowOn(page)).toBe(false);
  expect(errors).toEqual([]);
});

test('pelajaran hanya di perjalanan pertama: berganti dari aula ke peron ke kereta, tanpa membocorkan jawaban', async ({ page }) => {
  const errors = await open(page, 'seed=15&level=1'), step = page.locator('.kt-step');
  await page.getByRole('button', { name: /Perjalanan/ }).click();
  await choose(page);
  /** Tunggu pelajaran yang beda dari sebelumnya, lalu pastikan isinya tidak menyebut stasiun, jalur, atau peron mana pun. */
  const lesson = async (before: string): Promise<string> => {
    await expect(step).toBeVisible();
    if (before) await expect(step).not.toHaveText(before);
    const text = (await step.textContent())!;
    expect(await page.evaluate((text) => {
      const { city, session } = (window as any).kt, g = session.guide();
      const names = [...city.stations.values(), ...city.lines].map((x: any) => x.name).filter((name: string) => text.includes(name));
      return [...names, ...(/(peron|rel) \d/i.exec(text) ?? []), session.hint, g.trackId, g.exit, g.alightAt].filter((x) => x !== null);
    }, text)).toEqual([]);
    await expect(step.locator('.kt-badge')).toBeHidden(); // huruf jalur
    expect(await arrowOn(page)).toBe(false);
    return text;
  };
  const hall = await lesson('');
  expect(hall).toMatch(/papan/i);
  await shot(page, '11-pelajaran-aula');
  await toPlatform(page);
  const platform = await lesson(hall);
  expect(platform).toMatch(/arah/i);
  await shot(page, '11-pelajaran-peron');
  await ride(page, 8, false);
  await expect.poll(async () => (await read(page)).riding).toBe(true);
  expect(await lesson(platform)).toMatch(/stasiun berikutnya/i);
  await shot(page, '11-pelajaran-kereta');

  await arrive(page);
  await page.getByRole('button', { name: 'Tujuan baru' }).click();
  await choose(page);
  /** Papan di HUD yang sudah digambar untuk tempat ini. */
  const none = async (place: RegExp) => { await expect(page.locator('.kt-place small')).toHaveText(place); await expect(step).toBeHidden(); };
  await none(/aula/);
  await toPlatform(page);
  await none(/peron/);
  await ride(page, 8, false);
  await expect(page.locator('.kt-play')).toHaveAttribute('data-riding', '');
  await expect(step).toBeHidden();
  expect(errors).toEqual([]);
});

test('hasil: "Lihat di peta" membuka kota, lalu kembali lewat tombol dan Escape', async ({ page }) => {
  const errors = await open(page, 'seed=15&level=3');
  await page.getByRole('button', { name: /Perjalanan/ }).click();
  await choose(page);
  await arrive(page);
  const board = page.locator('.kt-result-board'), bar = page.locator('.kt-map-bar'), look = page.getByRole('button', { name: 'Lihat di peta' }), back = page.getByRole('button', { name: 'Kembali ke hasil' });
  const cityAtCentre = () => page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.id === 'game');
  await expect(board).toBeVisible();
  await expect(back).toBeHidden();
  expect(await cityAtCentre()).toBe(false);
  for (const close of [() => back.click(), () => page.keyboard.press('Escape')]) {
    await look.click();
    await expect(board).toBeHidden();
    await expect(back).toBeFocused();
    await expect(bar.getByText('Rute lu')).toBeVisible();
    await expect(bar.getByText('Paling cepat')).toBeVisible();
    await expect.poll(cityAtCentre).toBe(true);
    await shot(page, '12-hasil-peta');
    await close();
    await expect(board).toBeVisible();
    await expect(look).toBeFocused();
    await expect(back).toBeHidden();
  }
  expect(await page.evaluate(() => (window as any).kt.screen)).toBe('hasil');
  await page.setViewportSize({ width: 390, height: 844 });
  await look.click();
  await expect(back).toBeInViewport({ ratio: 1 });
  await expect.poll(cityAtCentre).toBe(true);
  await shot(page, '12-hasil-peta-hp');
  expect(errors).toEqual([]);
});

test('HP di dalam kereta: posisi tidak ditunjukkan dan peta tidak meloncat', async ({ page }) => {
  const errors = await open(page, 'seed=15&level=1');
  await page.getByRole('button', { name: /Perjalanan/ }).click();
  await choose(page);
  const phone = page.getByRole('dialog'), here = page.locator('.kt-map-here'), goal = page.locator('.kt-map-goal');
  /** Letak peta setelah gerak kameranya selesai. */
  const mapAt = () => page.evaluate(() => new Promise<string>((done) => {
    let last = '', same = 0;
    const frame = () => { const now = document.querySelector('.kt-map-svg > g')!.getAttribute('transform') ?? ''; same = now === last ? same + 1 : 0; last = now; if (same > 20) done(now); else requestAnimationFrame(frame); };
    frame();
  }));
  await page.keyboard.press('KeyM');
  await expect(phone).toBeVisible();
  await expect(here).toBeVisible();
  const map = await mapAt();
  await page.keyboard.press('Escape');
  await expect(phone).toBeHidden();
  await ride(page, 8, false);
  await expect.poll(async () => (await read(page)).riding).toBe(true);
  const { index } = await read(page);
  await page.keyboard.press('KeyM');
  await expect(phone).toContainText('Di dalam kereta');
  await expect(here).toBeHidden();
  await expect(goal).toBeVisible();
  expect(await mapAt()).toBe(map);
  await shot(page, '10-hp-kereta');
  await expect.poll(async () => (await read(page)).index, { timeout: 15_000 }).toBeGreaterThan(index);
  await expect(here).toBeHidden(); // berhenti di stasiun pun tetap tidak dibocorkan
  expect(await mapAt()).toBe(map);
  expect(errors).toEqual([]);
});

test('Enter yang ditahan di judul berhenti di HP, tidak langsung berangkat', async ({ page }) => {
  const errors = await open(page, 'seed=3');
  await page.getByRole('button', { name: /Perjalanan/ }).first().focus();
  await page.keyboard.down('Enter');
  await expect(page.getByRole('button', { name: 'Berangkat' })).toBeFocused();
  for (let i = 0; i < 5; i++) await page.keyboard.down('Enter'); // ulangan tombol yang ditahan
  expect(await page.evaluate(() => (window as any).kt.screen)).toBe('rencana');
  await page.keyboard.up('Enter');
  await page.keyboard.press('Enter');
  await expect.poll(() => page.evaluate(() => (window as any).kt.screen)).toBe('main');
  expect(errors).toEqual([]);
});

test('kode versi lama (KT1) ditolak dengan pesan', async ({ page }) => {
  const errors = await open(page, 'seed=3');
  await page.getByLabel('Kode dari teman').fill('KT1.p.f.m80.0-0_1-50.50'); // bentuknya sah di versi lama
  await page.getByRole('button', { name: 'Lawan', exact: true }).click();
  await expect(page.locator('#kt-code-msg')).toContainText('versi lama');
  await expect(page.getByLabel('Kode dari teman')).toBeFocused();
  await expect(page.locator('.kt-toast')).toHaveAttribute('data-off');
  expect(await page.evaluate(() => (window as any).kt.screen)).toBe('judul');
  expect(errors).toEqual([]);
});

test.describe('HP', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test('analog: tarik dekat jalan, tarik jauh lari, jempol kanan memutar kamera, ketuk lantai tidak menggerakkan', async ({ page }) => {
    const errors = await open(page, 'seed=11'), touch = await fingers(page);
    await page.getByRole('button', { name: /Perjalanan/ }).tap();
    await page.getByRole('button', { name: 'Berangkat' }).tap();
    await expect(page.locator('.kt-stick-base')).toBeVisible();
    await page.waitForTimeout(500);
    await shot(page, 'm3-analog-diam');
    const state = () => page.evaluate(() => { const { kt } = window as any, j = kt.session.journey; return { x: j.pos.x, z: j.pos.z, moving: j.moving, running: j.running, stamina: j.stamina, yaw: kt.stage.view.yaw }; });
    const start = await state();
    await page.touchscreen.tap(300, 560); await page.touchscreen.tap(100, 560); await page.waitForTimeout(300);
    expect(Math.hypot((await state()).x - start.x, (await state()).z - start.z)).toBeLessThan(0.1);

    await touch('touchStart', { ...THUMB, id: 1 });
    await touch('touchMove', { x: THUMB.x, y: THUMB.y - 45, id: 1 });
    await expect.poll(async () => (await state()).moving).toBe(true);
    expect((await state()).running).toBe(false);
    await touch('touchMove', { x: THUMB.x, y: THUMB.y - FAR, id: 1 });
    await expect.poll(async () => (await state()).running).toBe(true);
    await shot(page, 'm3-analog-lari');
    const yaw = (await state()).yaw;
    await touch('touchStart', { x: THUMB.x, y: THUMB.y - FAR, id: 1 }, { x: 300, y: 500, id: 2 });
    await touch('touchMove', { x: THUMB.x, y: THUMB.y - FAR, id: 1 }, { x: 240, y: 500, id: 2 });
    await expect.poll(async () => Math.abs((await state()).yaw - yaw)).toBeGreaterThan(0.2);
    expect((await state()).moving).toBe(true);
    // Jari kedua memencet tombol sementara jempol kiri tetap menahan analog.
    const top = (await page.getByRole('button', { name: 'Lihat dari atas' }).boundingBox())!, press = { x: top.x + top.width / 2, y: top.y + top.height / 2, id: 3 }, hold = { x: THUMB.x, y: THUMB.y - FAR, id: 1 };
    await touch('touchEnd', { x: 240, y: 500, id: 2 }); // hanya jari ini yang diangkat
    await touch('touchStart', hold, press);
    await touch('touchEnd', press);
    await expect(page.getByRole('button', { name: 'Lihat dari atas' })).toHaveAttribute('aria-pressed', 'true');
    expect((await state()).moving).toBe(true);
    await touch('touchEnd');
    await page.getByRole('button', { name: 'Lihat dari atas' }).tap();
    await expect(page.getByRole('button', { name: 'Lihat dari atas' })).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await state()).moving).toBe(false);
    expect((await state()).stamina).toBeLessThan(1);

    // Jalan menyamping: lurus, tidak berputar di tempat.
    const a = await state();
    await touch('touchStart', { ...THUMB, id: 1 }); await touch('touchMove', { x: THUMB.x + 45, y: THUMB.y, id: 1 });
    await page.waitForTimeout(1500);
    expect(Math.abs((await state()).yaw - a.yaw)).toBeLessThan(0.15);
    // Buka HP sambil menahan analog: karakter berhenti dan tidak jalan sendiri setelah ditutup.
    await page.evaluate(() => (document.querySelector('[aria-label="Buka HP"]') as HTMLElement).click());
    await page.getByRole('button', { name: 'Tutup HP' }).click();
    await page.waitForTimeout(300);
    expect((await state()).moving).toBe(false);
    await touch('touchEnd');
    // Menunggu di peron: papan jadwal dan analog sama-sama terbaca.
    await page.evaluate(() => { const { kt } = window as any, s = kt.session, t = kt.city.plan(s.journey.station).platforms[0].tracks[0]; s.journey = { ...s.journey, pos: t.doors[4], path: [], waiting: true }; });
    await page.waitForTimeout(400);
    await shot(page, 'm3-tunggu');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(400);
    await shot(page, 'm3-mendatar');
    expect(errors).toEqual([]);
  });

  test('menunggu di HP: panel melodi bisa disentuh dan tidak menutupi analog', async ({ page }) => {
    const errors = await open(page, 'seed=26');
    await page.getByRole('button', { name: /Perjalanan/ }).tap();
    await page.getByRole('button', { name: 'Berangkat' }).tap();
    await toPlatform(page);
    const panel = page.locator('.kt-song');
    await expect(panel).toBeVisible();
    const box = (await panel.boundingBox())!, stick = (await page.locator('.kt-stick-base').boundingBox())!;
    expect(box.y + box.height).toBeLessThanOrEqual(stick.y);
    // Satu jari di analog, jari lain mengetuk panel: dihitung sekali.
    const finger = await fingers(page), hold = { ...THUMB, y: 740, id: 1 }, tap = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 2 };
    await page.evaluate(() => { const { song } = (window as any).kt, real = song.tap.bind(song); (window as any).taps = 0; song.tap = () => { (window as any).taps++; real(); }; });
    await finger('touchStart', hold); await finger('touchStart', hold, tap); await finger('touchEnd', tap); await finger('touchEnd');
    expect(await page.evaluate(() => (window as any).taps)).toBe(1);
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await expect(page.locator('.kt-song-ring')).toHaveAttribute('data-hit', '');
    await page.waitForTimeout(700);
    await shot(page, 'm6-melodi');
    await playSong(page, 'sentuh');
    await expect(page.locator('.kt-actions')).toContainText('Semangat +');
    await shot(page, 'm6-stempel');
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(300);
    await shot(page, 'm6-mendatar');
    const bar = (await page.locator('.kt-actions').boundingBox())!;
    expect(bar.x + bar.width).toBeLessThanOrEqual(844);
    expect(bar.y + bar.height).toBeLessThanOrEqual(390);
    expect(errors).toEqual([]);
  });

  test('perjalanan penuh hanya dengan analog dan tombol', async ({ page }) => {
    test.setTimeout(260_000);
    const errors = await open(page, 'seed=15&level=3'), touch = await fingers(page);
    await shot(page, 'm1-judul');
    await page.getByRole('button', { name: /Perjalanan/ }).tap();
    await shot(page, 'm2-hp');
    await page.getByRole('button', { name: 'Berangkat' }).tap();
    let held = false, shots = 0, stuck = 0;
    await expect(async () => {
      const dir = await steer(page);
      if (dir) {
        // Seperti orang: kalau karakter tidak bergerak (sentuhan kena panel), angkat jari dan sentuh lagi.
        stuck = held && !(await page.evaluate(() => (window as any).kt.session.journey.moving)) ? stuck + 1 : 0;
        if (stuck > 8) { await touch('touchEnd'); held = false; stuck = 0; }
        if (!held) { await touch('touchStart', { ...THUMB, id: 1 }); held = true; }
        await touch('touchMove', { x: THUMB.x + dir.right * FAR, y: THUMB.y - dir.forward * FAR, id: 1 });
      } else {
        if (held) { await touch('touchEnd'); held = false; }
        const s = await read(page), label = (await page.locator('.kt-primary').textContent({ timeout: 500 }).catch(() => '')) ?? '', main = page.locator('.kt-primary');
        if (s.riding) { if (shots === 1) { shots++; await shot(page, 'm4-kereta'); } if (s.next === s.alightAt && !s.alight && /Turun di/.test(label)) await main.tap({ timeout: 1000 }).catch(() => {}); else if (await page.locator('.kt-skip').isHidden()) await page.getByRole('button', { name: /Lompat/ }).tap({ timeout: 1000 }).catch(() => {}); }
        else if (s.screen === 'main') {
          if (!shots) { shots++; await shot(page, 'm4-peron'); }
          if (await main.isVisible()) await main.tap({ timeout: 1000 }).catch(() => {});
          else if (await page.getByRole('button', { name: 'Tunggu', exact: true }).isVisible()) await page.getByRole('button', { name: 'Tunggu', exact: true }).tap({ timeout: 1000 }).catch(() => {});
        }
      }
      expect(await page.evaluate(() => (window as any).kt.screen)).toBe('hasil');
    }).toPass({ intervals: [40], timeout: 200_000 });
    await shot(page, 'm5-hasil');
    expect(errors).toEqual([]);
  });
});

test('kode rusak ditolak, penyimpanan diblokir tetap bisa main, mode terakhir punya batas', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('diblokir'); } }));
  const errors = await open(page, 'seed=3');
  await page.getByLabel('Kode dari teman').fill('KT2.p.ngaco');
  await page.getByRole('button', { name: 'Lawan', exact: true }).click();
  await expect(page.locator('#kt-code-msg')).toContainText('nggak kebaca');
  await page.getByRole('button', { name: /^Kereta Terakhir/ }).click();
  await choose(page);
  await expect(page.locator('.kt-deadline')).toContainText('Paling telat berangkat');
  await shot(page, '7-malam');
  expect(errors).toEqual([]);
});
