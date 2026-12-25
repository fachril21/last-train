const JAPANESE = /[぀-ヿ㐀-鿿]/, LETTERS_PER_SECOND = 11, MAX_SECONDS = 14;

/** Pengumuman lewat speechSynthesis. Diam saja kalau tidak ada suara bahasa Indonesia/Jepang di perangkat. */
export function createVoice(onTalking: (talking: boolean) => void): { say(text: string): void; stop(): void } {
  const synth = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined' ? window.speechSynthesis : null;
  let guard: ReturnType<typeof setTimeout> | undefined, turn = 0;
  const finish = (id: number) => { if (id !== turn) return; clearTimeout(guard); onTalking(false); };
  try { synth?.getVoices(); } catch { /* sebagian browser menolak; anggap tidak ada suara */ }
  return {
    say(text) {
      if (!synth || !text.trim()) return;
      try {
        const lang = JAPANESE.test(text) ? 'ja' : 'id', voice = synth.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang) || (lang === 'id' && v.lang.toLowerCase().startsWith('in')));
        if (!voice) return;
        synth.cancel();
        const id = ++turn, u = new SpeechSynthesisUtterance(text);
        u.voice = voice; u.lang = voice.lang; u.rate = 0.96; u.pitch = 1.05; u.volume = 0.8;
        u.onend = u.onerror = () => finish(id);
        onTalking(true);
        clearTimeout(guard);
        guard = setTimeout(() => finish(id), 1000 * Math.min(MAX_SECONDS, 2 + text.length / LETTERS_PER_SECOND * 1.4)); // onend kadang tidak pernah datang
        synth.speak(u);
      } catch { finish(turn); }
    },
    stop() { try { synth?.cancel(); } catch { /* tidak apa-apa */ } finish(turn); },
  };
}
