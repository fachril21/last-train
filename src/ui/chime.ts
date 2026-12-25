let audio: AudioContext | null = null;

/** Dipanggil dari klik pertama, karena browser melarang suara sebelum ada interaksi. */
export function unlockAudio(): void {
  audio ??= new AudioContext();
  void audio.resume();
}

function play(notes: readonly number[], length: number): void {
  if (!audio) return;
  const start = audio.currentTime;
  notes.forEach((frequency, i) => {
    const osc = audio!.createOscillator(), gain = audio!.createGain();
    const at = start + i * length;
    osc.type = 'triangle'; osc.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    osc.connect(gain).connect(audio!.destination);
    osc.start(at); osc.stop(at + length);
  });
}

export const chimeDoorsOpen = () => play([660, 880], 0.18);
export const chimeClosing = () => play([784, 784, 784], 0.12);
export const chimeWin = () => play([523, 659, 784, 1047], 0.16);
export const chimeLost = () => play([392, 311], 0.35);
