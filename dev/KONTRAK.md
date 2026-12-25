# Kontrak swarm M1b

Game: 3D Tokyo train game in the browser. The player gets A -> B, picks a route on a phone, then physically walks huge stations, changes trains and tries to beat the phone's ETA. Must feel IMMERSIVE and MASSIVE. Player text is casual-neutral Indonesian; code comments short Indonesian or English.

Read first: `src/tokyo/types.ts` (shared types and dimensions), `src/tokyo/core/plan.ts` (station generator), `src/tokyo/world/sky.ts` (single source of sky/lamp state), `src/tokyo/data/contoh.ts` (sample data). DO NOT edit these or anything outside the files you own; report needed changes instead.

## Rules
- three 0.188 (WebGLRenderer), TypeScript strict, `.ts` import extensions, `import type`. No new dependencies, no downloaded assets, no network: all geometry, textures (canvas), sound are procedural.
- Camera is a PERSPECTIVE third-person follow camera (fov 60, ~7 m behind, ~3 m up, player can orbit), so detail near eye level (1-3 m) matters most. A second "top view" looks down from ~35 m.
- Style: stylised low-poly with strong atmosphere: contact shading faked with vertex colours/gradients, emissive signs, warm lamps against navy night, readable daytime. One coherent look. NOT flat grey boxes. No real operator/brand names, logos, uniforms, melodies or map designs: invent fictional shop and brand names.
- Budget for the WHOLE scene: <=150 draw calls, <=600k triangles, 60 fps on an integrated-GPU laptop. Your share is in your brief. Merge static geometry by material (BufferGeometryUtils.mergeGeometries) and use InstancedMesh. No shadow maps, no postprocessing; at most a couple of real lights (the integrator adds hemisphere + one directional light); do glow with emissive/basic materials and additive sprites. Materials: MeshLambertMaterial / MeshBasicMaterial (MeshStandardMaterial only where reflection really pays off).
- Every view has `dispose()` freeing geometries/materials/textures it created. Deterministic from seeds (`core/rng.ts`), never Math.random.
- Functions < 50 lines, files < 500 lines, split by responsibility. No console.log. No `any`.
- Work visually: write a harness page `dev/<your-name>.html` (+ .ts), run your own Vite on YOUR port (`npx vite --host 127.0.0.1 --port <port> --strictPort`, in the background; stop only your own at the end), take screenshots with a Playwright script using `channel: 'chrome'` and args `--use-angle=d3d11 --ignore-gpu-blocklist`, save under `test-results/<your-name>/`, LOOK at them with Read, and iterate until it genuinely looks good at eye level in both day (12:00) and night (22:00). At most ~4 screenshot rounds; keep each command under a minute. Also log `renderer.info.render` calls/triangles.
- Finish with `npx tsc --noEmit` clean for your files (others are editing in parallel; ignore errors in files you do not own).
- Do not spawn agents. Do not touch git, package.json, configs, or other people's processes.
- Final report under 200 words: exported API as built, deviations, measured draw calls/triangles, known weaknesses. No code dumps.

## Views (owner's exact exports)
```ts
// world/station/index.ts  (agent STASIUN, port 5181)
createStationView(plan: StationPlan, o: { time: number }): StationView
interface StationView { group: THREE.Group; update(time: number, dt: number, cameraPos: THREE.Vector3): void; setTopView(on: boolean): void /* hides ceilings/roofs */; setDepartures(rows: DepartureRow[]): void /* physical hanging boards */; highlight(trackId: string | null, exit: ExitSide | null): void /* floor guide */; dispose(): void }
interface DepartureRow { trackNumber: number; letter: string; color: string; kind: Kind; toward: string; time: string; note: string }
// world/train/index.ts  (agent KERETA, port 5182)
createTrainView(o: { color: string; letter: string; kind: Kind; underground: boolean; seed: number }): TrainView
interface TrainView { group: THREE.Group /* axis x=0, floor y=0, car i spans z [i*16,(i+1)*16] */; setDoors(open: number, side: 1 | -1): void; setDestination(text: string): void; setInside(on: boolean): void /* show detailed interior, let the chase camera see the player */; setPassengers(density: number): void; setHeadlight(dir: 1 | -1): void; setNextStop(text: string): void /* interior LED */; dispose(): void }
createRideView(): RideView
interface RideView { group: THREE.Group; update(o: { travelled: number /* metres, grows along +z motion if dir 1 */; dir: 1 | -1; time: number; underground: boolean; density: number /* 0 suburb..1 centre */; seed: number }): void; dispose(): void }
// world/city/index.ts  (agent KOTA, port 5183)
createCityView(stations: readonly Station[], lines: readonly Line[]): CityView
interface CityView { scene: THREE.Scene; camera: THREE.PerspectiveCamera; update(time: number, dt: number, trains: readonly { lineId: string; from: string; to: string; t: number }[]): void; focus(ids: readonly string[] | null): void; showRoute(legs: readonly { lineId: string; stops: readonly string[] }[] | null): void; setMarkers(m: readonly { id: string; station: string; color: string; label: string }[]): void; resize(w: number, h: number): void; dispose(): void }
createSurroundings(plan: StationPlan, o: { time: number }): { group: THREE.Group; update(time: number, dt: number): void; dispose(): void } // the city seen from surface platforms, around plan.bounds
// people/index.ts  (agent ORANG, port 5184)
createCharacter(o: { look: 'dimas' | 'bayangan'; seed: number }): Character
interface Character { group: THREE.Group /* feet at y=0, faces +z */; update(dt: number, s: { speed: number; sitting: boolean; running: boolean }): void; dispose(): void }
createCrowd(plan: StationPlan, o: { count: number; seed: number }): Crowd
interface Crowd { group: THREE.Group; update(dt: number, s: { player: Point; openTracks: readonly string[] }): void; dispose(): void }
// audio/index.ts  (agent ORANG)
createAudio(): GameAudio
interface GameAudio { unlock(): void; setScene(s: { place: 'judul' | 'aula' | 'peron' | 'kereta' | 'terowongan'; crowd: number; night: number; speed: number }): void; trainArriving(): void; doorChime(): void; departureMelody(stationId: string): void; footstep(running: boolean): void; ticketGate(): void; notify(): void; success(): void; fail(): void; announce(text: string): void /* speechSynthesis id/ja if available, silent fallback */; setMuted(m: boolean): void }
// data/tokyo.ts  (agent DATA)
export const STATIONS: readonly Station[]; export const LINES: readonly Line[];
// ui/index.ts  (agent UI, port 5185): see `src/tokyo/ui/model.ts`
```
