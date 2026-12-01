// All sound is synthesised with WebAudio: no audio files, no network.
// One AudioContext, lazily created on the first user gesture (browsers block
// audio before interaction). M toggles mute. Shot mode never starts audio.
export function makeAudio() {
  let ctx = null;
  let muted = false;
  let musicTimer = null;
  let musicStep = 0;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    const t0 = c.currentTime;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = c.createBufferSource();
    src.buffer = buf;
    const filter = c.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start(t0);
  }

  // A tiny bassline loop: A minor arpeggio, one note every 170 ms.
  const bassNotes = [110, 0, 130.81, 0, 164.81, 0, 130.81, 0, 98, 0, 123.47, 0, 146.83, 0, 164.81, 196];
  function startMusic() {
    if (musicTimer || muted) return;
    const c = ensure();
    if (!c) return;
    musicTimer = window.setInterval(() => {
      if (muted) return;
      const f = bassNotes[musicStep % bassNotes.length];
      musicStep++;
      if (f) tone(f, 0.16, 'triangle', 0.05);
    }, 170);
  }

  function stopMusic() {
    if (musicTimer) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
  }

  return {
    unlock() { ensure(); },
    toggleMute() {
      muted = !muted;
      if (muted) stopMusic();
      return muted;
    },
    get muted() { return muted; },
    startMusic,
    stopMusic,
    shoot() { tone(880, 0.07, 'square', 0.05, 220); },
    hit() { noise(0.18, 0.16, 900); tone(160, 0.18, 'sawtooth', 0.1, 40); },
    explode() { noise(0.3, 0.2, 1400); tone(320, 0.25, 'sawtooth', 0.08, 50); },
    pickup(step) { tone(520 + step * 60, 0.09, 'sine', 0.09, 900 + step * 60); },
    bank(count) {
      const base = 523.25;
      for (let i = 0; i < Math.min(count, 8); i++) {
        window.setTimeout(() => tone(base * Math.pow(2, i / 12) * (i % 2 ? 1.5 : 1), 0.12, 'sine', 0.1), i * 55);
      }
    },
    waveHorn() { tone(220, 0.4, 'sawtooth', 0.08, 440); tone(330, 0.4, 'sawtooth', 0.06, 660); },
    gameOver() {
      const seq = [392, 311, 262, 196];
      seq.forEach((f, i) => window.setTimeout(() => tone(f, 0.35, 'triangle', 0.12), i * 220));
    },
  };
}
