import { type Page, expect, test } from '@playwright/test';

interface Hint { trackId: string | null; exit: string | null }
interface State { screen: string; time: number; station: string; phase: string; riding: boolean; alight: boolean; index: number; x: number; z: number; goal: { x: number; z: number } | null; next: string | null; alightAt: string | null; doorsOpen: boolean; to: string }

/** Baca keadaan game. Hanya membaca, kecuali titik tujuan jalan kaki yang dipakai walk(). */
const read = (page: Page) => page.evaluate((): State => {
  const { kt } = window as any, s = kt.session, j = s.journey, g = s.guide() as Hint & { alightAt: string | null }, plan = kt.city.plan(j.station);
  const track = plan.platforms.flatMap((p: any) => p.tracks).find((t: any) => t.id === g.trackId), way = j.ride?.way;
  const goal = j.ride ? null : track ? track.doors[4] : g.exit ? { x: g.exit === 'barat' ? plan.gates.barat - 0.5 : plan.gates.timur + 1.5, z: 7.5 } : null;
  return { screen: kt.screen, time: j.time, station: j.station, phase: j.phase, riding: !!j.ride, alight: !!j.ride?.alight, index: j.ride?.index ?? -1, x: j.pos.x, z: j.pos.z, goal, next: way ? way.stops[(j.ride.index + 1) % way.stops.length] : null, alightAt: g.alightAt, doorsOpen: false, to: s.trip.to };
});
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/tokyo-${name}.png` });

async function open(page: Page, query: string): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(`/?debug&${query}`);
  await expect(page.getByRole('button', { name: /Perjalanan/ })).toBeVisible();
  return errors;
}

/** Main dari peron ke peron memakai tombol di layar, sampai layar hasil. */
async function playThrough(page: Page, press: (name: RegExp) => Promise<void>, shots = ''): Promise<void> {
  const seen = new Set<string>(), once = async (name: string) => { if (shots && !seen.has(name)) { seen.add(name); await shot(page, `${shots}-${name}`); } };
  await expect(async () => {
    const s = await read(page);
    if (s.screen === 'hasil') return;
    if (s.riding) {
      await once('kereta');
      const label = (await page.locator('.kt-primary').textContent({ timeout: 500 }).catch(() => '')) ?? '';
      if (s.next === s.alightAt && !s.alight && /Turun di/.test(label)) await press(/Turun di/);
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

test('perjalanan penuh di desktop: rencana, jalan, naik, transit, hasil', async ({ page }) => {
  test.setTimeout(260_000);
  const errors = await open(page, 'seed=15');
  await page.waitForTimeout(1500);
  await shot(page, '1-judul');
  await page.getByRole('button', { name: /Perjalanan/ }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await shot(page, '2-hp');
  await page.evaluate(() => (window as any).kt.choose('0'));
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
  await page.waitForTimeout(800);
  await shot(page, '6-hasil');
  const code = await page.locator('.kt-result code').textContent();
  await page.getByRole('button', { name: /judul|menu/i }).first().click();
  await page.getByRole('button', { name: /Tantang teman/ }).click();
  await page.getByLabel('Kode dari teman').fill(code!);
  await page.getByRole('button', { name: 'Main', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  expect(errors).toEqual([]);
});

test.describe('HP', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('perjalanan penuh hanya dengan sentuhan', async ({ page }) => {
    test.setTimeout(260_000);
    const errors = await open(page, 'seed=11');
    await shot(page, 'm1-judul');
    await page.getByRole('button', { name: /Perjalanan/ }).tap();
    await expect(page.getByRole('dialog')).toBeVisible();
    await shot(page, 'm2-hp');
    await page.evaluate(() => (window as any).kt.choose('0'));
    await page.waitForTimeout(600);
    const before = await read(page);
    await page.touchscreen.tap(110, 450);
    await expect.poll(async () => { const n = await read(page); return Math.hypot(n.x - before.x, n.z - before.z); }).toBeGreaterThan(0.5);
    await shot(page, 'm3-aula');
    await playThrough(page, async (name) => { await page.locator('.kt-actions button', { hasText: name }).first().tap({ timeout: 1500 }).catch(() => {}); }, 'm4');
    await shot(page, 'm5-hasil');
    expect(errors).toEqual([]);
  });
});

test('kode rusak ditolak, penyimpanan diblokir tetap bisa main, mode terakhir punya batas', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('diblokir'); } }));
  const errors = await open(page, 'seed=3');
  await page.getByRole('button', { name: /Tantang teman/ }).click();
  await page.getByLabel('Kode dari teman').fill('KT1.p.ngaco');
  await page.getByRole('button', { name: 'Main', exact: true }).click();
  await expect(page.getByText(/nggak kebaca/)).toBeVisible();
  await page.getByRole('button', { name: 'Batal' }).click();
  await page.getByRole('button', { name: /^Kereta Terakhir/ }).click();
  await page.evaluate(() => (window as any).kt.choose('0'));
  await expect(page.locator('.kt-deadline')).toContainText('Paling telat berangkat');
  await shot(page, '7-malam');
  expect(errors).toEqual([]);
});
