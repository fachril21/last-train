import { type Page, expect, test } from '@playwright/test';

interface Snapshot { phase: string; time: number; station: string; pos: { x: number; z: number }; stats: { wrongTrains: number } }
const read = (page: Page) => page.evaluate(() => (window as unknown as { debugState(): Snapshot }).debugState());

const A = (25 * Math.PI) / 180;
const RIGHT = [Math.cos(A), -Math.sin(A)] as const, UP = [-Math.sin(A), -Math.cos(A)] as const;
const COMBOS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([r, u]) => ({
  keys: [r! > 0 ? 'KeyD' : r! < 0 ? 'KeyA' : '', u! > 0 ? 'KeyW' : u! < 0 ? 'KeyS' : ''].filter(Boolean),
  x: (RIGHT[0] * r! + UP[0] * u!) / Math.hypot(r!, u!), z: (RIGHT[1] * r! + UP[1] * u!) / Math.hypot(r!, u!),
}));

/** Jalan dengan tombol sungguhan di 8 arah, seperti pemain. */
async function walkTo(page: Page, x: number, z: number): Promise<void> {
  let held: string[] = [];
  const hold = async (keys: string[]) => {
    for (const k of held) if (!keys.includes(k)) await page.keyboard.up(k);
    for (const k of keys) if (!held.includes(k)) await page.keyboard.down(k);
    held = keys;
  };
  await expect(async () => {
    const { pos } = await read(page);
    const dx = x - pos.x, dz = z - pos.z;
    const near = Math.hypot(dx, dz) < 0.5;
    await hold(near ? [] : COMBOS.reduce((a, b) => (b.x * dx + b.z * dz > a.x * dx + a.z * dz ? b : a)).keys);
    expect(near, `menuju ${x},${z}, posisi ${pos.x.toFixed(1)},${pos.z.toFixed(1)}`).toBe(true);
  }).toPass({ intervals: [30], timeout: 20_000 });
}

async function open(page: Page, query = '/malam-1.html?debug'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(query);
  await expect(page.getByRole('button', { name: 'Mulai' })).toBeVisible();
  return errors;
}
const shot = (page: Page, name: string) => page.screenshot({ path: `test-results/shots/${name}.png` });
const boardNow = async (page: Page) => { await expect(page.locator('#primary')).toContainText('Naik kereta', { timeout: 40_000 }); await page.keyboard.press('KeyE'); };

test('menang lewat keyboard: peron 2, naik, sampai rumah', async ({ page }) => {
  const errors = await open(page);
  await shot(page, '1-mulai');
  await page.getByRole('button', { name: 'Mulai' }).click();
  await expect(page.locator('#clock')).toHaveText('23:46');
  await expect(page.locator('#board')).toContainText('Hoshi');
  await shot(page, '2-aula');
  await page.keyboard.press('KeyM');
  await expect(page.locator('#map')).toBeVisible();
  await shot(page, '3-peta');
  await page.keyboard.press('KeyM');
  await walkTo(page, 13, 5); await walkTo(page, 13, 12); await walkTo(page, 11.6, 15);
  await page.keyboard.press('KeyT');
  await expect(page.locator('#speed')).toBeVisible();
  await expect(page.locator('#primary')).toBeVisible({ timeout: 40_000 });
  await page.waitForTimeout(800);
  await shot(page, '4-kereta-datang');
  await boardNow(page);
  await expect(page.locator('#ride')).toBeVisible();
  await expect(page.locator('#speed')).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(2500);
  await shot(page, '5-di-kereta');
  await expect(page.locator('#dialog-title')).toHaveText('Sampai rumah', { timeout: 30_000 });
  await shot(page, '6-menang');
  expect(errors).toEqual([]);
});

test('kalah karena diam, lalu ulang dalam 2 detik dengan keadaan bersih', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  // Penyimpanan diblokir: data uji tetap harus bisa disalin.
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('diblokir'); } }));
  const errors = await open(page, '/malam-1.html?debug&jam=24:01');
  await page.getByRole('button', { name: 'Mulai' }).click();
  await expect(page.locator('#dialog-title')).toHaveText('Ketinggalan kereta', { timeout: 60_000 });
  await shot(page, '7-kalah');
  await expect(page.locator('#dialog-text')).toContainText('sudah berangkat dari Kita');
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Ulangi malam ini' })).toBeVisible();
  await page.getByRole('button', { name: 'Salin data uji' }).click();
  await expect(page.locator('#dialog-hint')).toContainText('tersalin');
  expect(JSON.parse(await page.evaluate(() => navigator.clipboard.readText()))).toMatchObject({ mulai: 1, percobaan: [{ hasil: 'terlewat' }] });
  const before = Date.now();
  await page.getByRole('button', { name: 'Ulangi malam ini' }).click();
  await expect(page.locator('#clock')).toHaveText('00:01');
  expect(Date.now() - before).toBeLessThan(2000);
  expect(await read(page)).toMatchObject({ phase: 'station', station: 'Kita', stats: { wrongTrains: 0 } });
  expect(errors).toEqual([]);
});

test.describe('HP', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('salah arah lewat sentuhan membawa ke Hana, bukan langsung kalah', async ({ page }) => {
    const errors = await open(page);
    await page.getByRole('button', { name: 'Mulai' }).tap();
    await shot(page, '8-hp-aula');
    const start = await read(page);
    await page.touchscreen.tap(235, 440);
    await page.waitForTimeout(700);
    const moved = await read(page);
    expect(Math.hypot(moved.pos.x - start.pos.x, moved.pos.z - start.pos.z)).toBeGreaterThan(0.5);
    await walkTo(page, 3, 5); await walkTo(page, 3, 12); await walkTo(page, 4.4, 15);
    await expect(page.locator('#primary')).toContainText('Naik kereta', { timeout: 40_000 });
    await shot(page, '9-hp-peron-salah');
    await page.locator('#primary').tap();
    await expect.poll(async () => (await read(page)).station, { timeout: 40_000 }).toBe('Hana');
    expect((await read(page)).stats.wrongTrains).toBe(1);
    await expect(page.locator('#here')).toHaveText('sekarang di Hana');
    await page.waitForTimeout(600);
    await shot(page, '10-hp-hana');
    expect(errors).toEqual([]);
  });

  test('pulang hanya dengan ketukan di lantai dan tombol', async ({ page }) => {
    const errors = await open(page, '/malam-1.html?debug&jam=23:49');
    await page.getByRole('button', { name: 'Mulai' }).tap();
    for (const [x, y] of [[300, 560], [185, 640]] as const) { await page.waitForTimeout(300); await page.touchscreen.tap(x, y); await page.waitForTimeout(2800); }
    expect((await read(page)).pos.z).toBeGreaterThan(11);
    // Ketuk badan kereta: berjalan ke pintu terdekat. Ketuk lagi: naik.
    await expect(page.locator('#announce')).toContainText('siap berangkat dari peron 2', { timeout: 40_000 });
    await page.touchscreen.tap(94, 341);
    await expect(page.locator('#primary')).toContainText('Naik kereta');
    await page.waitForTimeout(700);
    await page.touchscreen.tap(195, 377);
    await expect(page.locator('#ride')).toBeVisible();
    await expect(page.locator('#dialog-title')).toHaveText('Sampai rumah', { timeout: 40_000 });
    await shot(page, '11-hp-menang');
    expect(errors).toEqual([]);
  });
});
