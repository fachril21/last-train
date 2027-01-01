import { type Page, expect, test } from '@playwright/test';

const SETTINGS = 'kereta-terakhir/setelan-1';
interface State { screen: string; station: string; paused: boolean; time: number; x: number; z: number; riding: boolean; waiting: boolean; phase: string; song: number | null; sound: number | null; soundState: string | null }
const read = (page: Page) => page.evaluate((): State => {
  const { kt, suara } = window as any, j = kt.session?.journey;
  return { screen: kt.screen, station: j?.station ?? '', paused: kt.paused, time: j?.time ?? 0, x: j?.pos.x ?? 0, z: j?.pos.z ?? 0, riding: !!j?.ride, waiting: !!j?.waiting, phase: j?.phase ?? '', song: kt.song.song?.time ?? null, sound: suara?.currentTime ?? null, soundState: suara?.state ?? null };
});
const focused = (page: Page) => page.evaluate(() => (document.activeElement?.textContent || document.activeElement?.id) ?? '');
const pause = (page: Page) => page.locator('.kt-jeda');
const settings = (page: Page) => page.locator('.kt-setelan');
const press = async (page: Page, ...keys: string[]) => { for (const k of keys) await page.keyboard.press(k); };
const blur = (page: Page) => page.evaluate(() => { dispatchEvent(new Event('blur')); });

async function open(page: Page, query = 'seed=26&level=3'): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => { const Real = AudioContext; (window as any).AudioContext = class extends Real { constructor(o?: AudioContextOptions) { super(o); (window as any).suara = this; } }; });
  await page.goto(`/?debug&${query}`);
  await expect(page.getByRole('button', { name: /^Perjalanan/ })).toBeVisible();
  return errors;
}
async function play(page: Page, query?: string): Promise<string[]> {
  const errors = await open(page, query);
  await page.getByRole('button', { name: /^Perjalanan/ }).click();
  await page.getByRole('button', { name: 'Berangkat' }).click();
  await expect(page.locator('.kt-clock')).toBeVisible();
  return errors;
}
/** Di pintu rel yang benar, tanpa berjalan dulu. */
const toPlatform = (page: Page) => page.evaluate(() => {
  const { kt } = window as any, s = kt.session, id = s.answer().trackId, track = kt.city.plan(s.journey.station).platforms.flatMap((p: any) => p.tracks).find((t: any) => t.id === id);
  s.journey = { ...s.journey, pos: track.doors[4], path: [] };
});
/** Di dalam kereta rute terbaik, `before` detik game sebelum tiba di stasiun berikutnya. */
const ride = (page: Page, before: number) => page.evaluate((before) => {
  const s = (window as any).kt.session, l = s.bestFromHere().legs[0], arr = l.way.phase + l.run * l.way.service.headway + l.way.at[l.fromIndex + 1] - 40;
  s.journey = { ...s.journey, phase: 'riding', time: arr - before, ride: { way: l.way, run: l.run, boardIndex: l.fromIndex, index: l.fromIndex, car: 1, alight: false, boardedAt: l.dep } };
}, before);
/** Selama jeda tidak ada yang bergerak sedikit pun. */
async function expectFrozen(page: Page): Promise<State> {
  await expect(pause(page)).toBeVisible();
  await expect.poll(async () => (await read(page)).soundState).toBe('suspended');
  const before = await read(page);
  await page.waitForTimeout(1200);
  expect(await read(page)).toEqual(before);
  return before;
}

test('Escape bertahap: HP, lalu jeda, lalu lanjut; jam, tombol, dan suara berhenti', async ({ page }) => {
  const errors = await play(page), phone = page.getByRole('dialog', { name: /HP/ });
  await press(page, 'KeyM');
  await expect(phone).toBeVisible();
  await expect(phone.getByRole('button', { name: 'Akhiri' })).toHaveCount(0);
  await press(page, 'Escape');
  await expect(phone).toBeHidden();
  await expect(pause(page)).toBeHidden();
  await press(page, 'Escape');
  const frozen = await expectFrozen(page);
  expect(await focused(page)).toMatch(/^Lanjut/);
  await page.keyboard.down('KeyW'); await press(page, 'KeyM', 'KeyV', 'KeyE', 'KeyT'); await page.waitForTimeout(300); await page.keyboard.up('KeyW');
  await expect(phone).toBeHidden();
  expect(await read(page)).toEqual(frozen);
  await press(page, 'Escape');
  await expect(pause(page)).toBeHidden();
  const after = await read(page);
  expect(after.time - frozen.time).toBeLessThan(10); // 5x waktu nyata: tidak ada lompatan sepanjang jeda
  expect([after.x, after.z]).toEqual([frozen.x, frozen.z]);
  await expect.poll(async () => (await read(page)).time).toBeGreaterThan(after.time);
  await expect.poll(async () => (await read(page)).soundState).toBe('running');
  await page.keyboard.down('KeyW'); await page.waitForTimeout(500); await page.keyboard.up('KeyW');
  expect((await read(page)).x).not.toBe(frozen.x); // tombol kembali milik permainan
  await page.getByRole('button', { name: 'Jeda' }).click();
  await expect(pause(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test('kehilangan fokus: HP tertutup lalu jeda; judul, rencana, dan hasil tidak ikut dijeda', async ({ page }) => {
  const errors = await open(page);
  const calm = async (screen: string) => { await blur(page); await page.waitForTimeout(200); const s = await read(page); expect([s.screen, s.paused]).toEqual([screen, false]); await expect(pause(page)).toBeHidden(); };
  await calm('judul');
  await page.getByRole('button', { name: /^Perjalanan/ }).click();
  await calm('rencana');
  await expect(page.locator('.kt-phone')).toBeVisible();
  await page.getByRole('button', { name: 'Berangkat' }).click();
  await press(page, 'KeyM');
  await expect(page.locator('.kt-phone')).toBeVisible();
  await blur(page);
  await expect(page.locator('.kt-phone')).toBeHidden();
  await expectFrozen(page);
  await page.getByRole('button', { name: 'Lanjut' }).click();
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  await expect(pause(page)).toBeVisible();
  await page.evaluate(() => { delete (document as any).hidden; });
  await press(page, 'Escape');
  await page.evaluate(() => { const s = (window as any).kt.session; s.journey = { ...s.journey, phase: 'lost' }; });
  await expect(page.locator('.kt-result')).toBeVisible();
  await calm('hasil');
  expect(errors).toEqual([]);
});

test('jeda saat menunggu dipercepat: melodi berhenti di tempat, keretanya tidak terlewat', async ({ page }) => {
  const errors = await play(page);
  await toPlatform(page);
  await expect(page.locator('.kt-song')).toBeVisible({ timeout: 10_000 });
  await page.waitForTimeout(600);
  await press(page, 'Escape');
  const frozen = await expectFrozen(page);
  expect(frozen.waiting).toBe(true);
  expect(frozen.song).not.toBeNull();
  await press(page, 'Escape');
  expect((await read(page)).song! - frozen.song!).toBeLessThan(0.6);
  await expect.poll(() => page.evaluate(() => (window as any).kt.session.canBoard()), { timeout: 30_000, intervals: [100] }).toBe(true);
  expect((await read(page)).station).toBe(frozen.station);
  expect(errors).toEqual([]);
});

test('di kereta: jeda menahan perjalanan, dan pintu transisi lompat stasiun selesai dulu', async ({ page }) => {
  const errors = await play(page), hop = page.locator('.kt-skip');
  await ride(page, 90);
  await expect(page.locator('.kt-ride')).toBeVisible();
  await press(page, 'Escape');
  expect((await expectFrozen(page)).riding).toBe(true);
  await press(page, 'Escape');
  await expect(pause(page)).toBeHidden();
  await press(page, 'KeyN');
  await expect(hop).toBeVisible();
  await press(page, 'Escape');
  await expect(pause(page)).toBeHidden();
  await blur(page);
  expect((await read(page)).paused).toBe(false);
  await expect(hop).toBeHidden({ timeout: 5000 });
  await expectFrozen(page);
  await page.evaluate(() => (window as any).suara.resume()); // lanjut yang telat selesai tidak boleh menghidupkan suara lagi
  await expectFrozen(page);
  expect(errors).toEqual([]);
});

test('Akhiri bertanya dulu: fokus di Batal, Escape membatalkan, lalu kembali ke judul', async ({ page }) => {
  const errors = await play(page);
  await press(page, 'Escape', 'ArrowUp');
  expect(await focused(page)).toBe('Akhiri perjalanan');
  await press(page, 'Enter');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  expect(await focused(page)).toMatch(/^Batal/);
  await press(page, 'Escape');
  await expect(page.getByRole('alertdialog')).toBeHidden();
  await expect(pause(page)).toBeVisible();
  expect(await focused(page)).toBe('Akhiri perjalanan');
  await press(page, 'Enter');
  await page.getByRole('button', { name: 'Ya, akhiri' }).click();
  await expect(page.locator('.kt-title')).toBeVisible();
  await expect(pause(page)).toBeHidden();
  expect(await read(page)).toMatchObject({ screen: 'judul', paused: false });
  await expect.poll(async () => (await read(page)).soundState).toBe('running');
  expect(errors).toEqual([]);
});

test('pengaturan: dari judul dan jeda, keyboard saja, tersimpan, dan tombol bisu memakai suara utama', async ({ page }) => {
  const errors = await open(page), saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null'), SETTINGS);
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await expect(settings(page)).toContainText('Kokoro-82M');
  expect(await focused(page)).toBe('kt-utama');
  await press(page, 'ArrowLeft');
  expect((await saved()).utama).toBe(70);
  await press(page, 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowRight');
  expect((await saved()).kualitas).toBe('tajam');
  await press(page, 'ArrowDown', 'Enter');
  expect((await saved()).kurangiGerak).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-kurangi-gerak', '');
  await press(page, 'Escape');
  await expect(settings(page)).toBeHidden();
  expect(await focused(page)).toBe('Pengaturan');

  await page.reload();
  await page.getByRole('button', { name: /^Perjalanan/ }).click();
  await page.getByRole('button', { name: 'Berangkat' }).click();
  await page.getByRole('button', { name: 'Matikan suara' }).click();
  expect((await saved()).utama).toBe(0);
  await expect(page.getByRole('button', { name: 'Nyalakan suara' })).toBeVisible();
  await press(page, 'Escape');
  await expect(pause(page)).toBeVisible();
  await press(page, 'ArrowDown', 'Enter');
  await expect(page.locator('#kt-utama')).toHaveValue('0');
  await press(page, 'Escape');
  await expect(pause(page)).toBeVisible();
  expect(await focused(page)).toBe('Pengaturan');
  await press(page, 'Escape');
  await page.getByRole('button', { name: 'Nyalakan suara' }).click();
  expect((await saved()).utama).toBe(70);
  expect(errors).toEqual([]);
});

test('penyimpanan diblokir: setelan tetap berlaku dan pemain diberi tahu', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new Error('diblokir'); } }));
  const errors = await open(page);
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await press(page, 'ArrowLeft');
  await expect(settings(page).locator('header p')).toContainText('menolak menyimpan');
  await expect(page.locator('#kt-utama')).toHaveValue('70');
  expect(errors).toEqual([]);
});

test('perangkat minta gerak dikurangi: sakelarnya menyala dan terkunci', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await expect(page.locator('html')).toHaveAttribute('data-kurangi-gerak', '');
  await page.getByRole('button', { name: 'Pengaturan' }).click();
  await expect(page.getByRole('switch')).toBeChecked();
  await expect(page.getByRole('switch')).toBeDisabled();
});

for (const [width, height] of [[1280, 720], [1920, 1080], [390, 844], [844, 390]] as const) {
  test(`nama terpanjang dan semua tombol muat di ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await play(page);
    for (const id of ['musashi-kosugi', 'ochiai-minami-nagasaki']) {
      await page.evaluate((id) => { const { kt } = window as any; kt.session.trip = { ...kt.session.trip, to: id }; }, id);
      await press(page, 'Escape');
      await expect(pause(page)).toBeVisible();
      await page.locator('.kt-karcis').evaluate((n) => Promise.all(n.getAnimations().map((a) => a.finished)));
      const outside = await page.evaluate(() => {
        const paper = document.querySelector('.kt-karcis-badan')!.getBoundingClientRect(), name = document.querySelector('.kt-jeda-ke b')!.getBoundingClientRect();
        const boxes = [...document.querySelectorAll('.kt-jeda button, .kt-jeda dd')].filter((n) => n.getClientRects().length).map((n) => n.getBoundingClientRect());
        return { name: name.right > paper.right || name.height > paper.height / 2, screen: boxes.filter((b) => b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight).length };
      });
      expect(outside).toEqual({ name: false, screen: 0 });
      await press(page, 'Escape');
    }
  });
}
