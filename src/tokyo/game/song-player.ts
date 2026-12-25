import type { GameAudio } from '../audio/index.ts';
import type { SongView } from '../ui/song.ts';
import type { Session } from './session.ts';
import { CHEER, type Song, createSong, tapSong, tickSong } from './song.ts';
import { readProgress, saveProgress } from './storage.ts';

/** Menghubungkan minigame dengan sesi: hidup sejak pemain menunggu sampai pintu kereta terbuka atau ia berjalan lagi. */
export class SongPlayer {
  private song: Song | null = null;
  private cheer = 0;

  constructor(private readonly view: SongView, private readonly audio: GameAudio) {}

  get active(): boolean { return this.song !== null; }
  stop(): void { if (!this.song) return; this.song = null; this.cheer = 0; this.view.hide(); }

  /** Semangat yang terkumpul sejak langkah terakhir. */
  takeCheer(): number { const c = this.cheer; this.cheer = 0; return c; }

  update(session: Session, dt: number, blocked: boolean): void {
    const j = session.journey;
    if (j.ride || j.moving || session.doorsOpen() || (!this.song && !j.waiting)) { this.stop(); return; }
    if (blocked) return; // HP terbuka: lagu berhenti di tempat
    if (this.song?.station !== j.station) {
      const { station } = session.city.plan(j.station), line = session.guideLine();
      this.song = createSong(j.station);
      this.view.show({ name: station.name, kanji: station.kanji, color: line.color, beats: this.song.beats.map((b) => b.at), length: this.song.length, owned: readProgress().stamps.includes(j.station) });
    }
    const { song, stamped } = tickSong(this.song!, dt);
    if (stamped) this.stamp(session);
    this.song = song;
    this.view.update(song);
  }

  tap(): void {
    if (!this.song) return;
    const hit = tapSong(this.song);
    this.view.tapped(hit?.verdict ?? null);
    if (!hit) return;
    this.song = hit.song;
    this.cheer += CHEER[hit.verdict];
    this.audio.songNote(hit.beat.tones, hit.song.bright);
  }

  private stamp(session: Session): void {
    const id = this.song!.station, p = readProgress();
    if (p.stamps.includes(id)) return;
    saveProgress({ ...p, stamps: [...p.stamps, id] });
    session.stamps.push(id);
    this.audio.notify();
    this.view.stamp(p.stamps.length + 1, session.city.stations.size);
  }
}
