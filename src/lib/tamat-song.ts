const FADE_SECONDS = 2.5;
let current: { audio: HTMLAudioElement; ctx: AudioContext; gain: GainNode } | null = null;

/** Harus dipanggil langsung dari klik, supaya browser mengizinkan suara. */
export function playTamatSong() {
  stop(current);
  const audio = new Audio("/audio/tamat.mp3");
  // Volume diatur lewat Web Audio karena iOS mengabaikan audio.volume.
  const ctx = new AudioContext();
  const gain = ctx.createGain();
  ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);
  const song = (current = { audio, ctx, gain });
  audio.onended = () => stop(song);
  ctx.resume();
  audio.play().catch(() => stop(song));
}

export function fadeOutTamatSong() {
  const song = current;
  if (!song) return;
  current = null;
  const { gain, ctx } = song;
  gain.gain.setValueAtTime(gain.gain.value, ctx.currentTime);
  gain.gain.linearRampToValueAtTime(0, ctx.currentTime + FADE_SECONDS);
  setTimeout(() => stop(song), FADE_SECONDS * 1000 + 100);
}

function stop(song: typeof current) {
  if (!song) return;
  if (current === song) current = null;
  song.audio.pause();
  if (song.ctx.state !== "closed") song.ctx.close();
}
