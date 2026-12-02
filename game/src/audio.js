// Synthesized sound for EMBERFALL: every effect is a few WebAudio nodes,
// no audio files. A low lantern hum runs under play; shots, kills, ember
// pickups, the wave horn and the death sting are short envelopes on top.
// AudioContext is created on first user gesture (unlock) so browsers allow it.
export function makeAudio() {
  let ctx = null;
  let master = null;
  let hum = null;
  let humGain = null;
  let muted = false;
  let unlocked = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  // Browsers block audio until a gesture: call from a key or click handler.
  function unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    unlocked = true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!unlocked || !ctx || muted) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch { /* sound is decoration; never break the game */ }
  }

  function noise(dur, vol, lowpass) {
    if (!unlocked || !ctx || muted) return;
    try {
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch { /* sound is decoration */ }
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    get muted() { return muted; },

    // The lantern's low hum: two detuned sines, started once per game.
    startMusic() {
      if (!ensure() || hum) return;
      try {
        humGain = ctx.createGain();
        humGain.gain.value = 0.05;
        humGain.connect(master);
        hum = [];
        for (const f of [55, 55.7, 110.3]) {
          const osc = ctx.createOscillator();
          osc.type = 'sine';
          osc.frequency.value = f;
          osc.connect(humGain);
          osc.start();
          hum.push(osc);
        }
      } catch { hum = null; }
    },
    stopMusic() {
      if (!hum) return;
      try {
        for (const osc of hum) osc.stop();
        humGain.disconnect();
      } catch { /* already stopped */ }
      hum = null;
      humGain = null;
    },

    shoot() { tone(920, 0.09, 'square', 0.10, 320); },
    kill(combo) {
      noise(0.16, 0.20, 2400);
      tone(520 + Math.min(combo, 8) * 45, 0.14, 'triangle', 0.16, 780);
    },
    pickup(combo) {
      // The pickup pling climbs with the combo, so a hot streak sounds hot.
      const base = 660 + Math.min(combo, 8) * 40;
      tone(base, 0.10, 'sine', 0.14);
      tone(base * 1.5, 0.12, 'sine', 0.10);
    },
    edgeKill() {
      tone(1240, 0.10, 'sine', 0.14, 1860);
      tone(1860, 0.16, 'sine', 0.10, 2480);
    },
    hit() {
      noise(0.3, 0.28, 900);
      tone(160, 0.35, 'sawtooth', 0.20, 50);
    },
    fuelLow() { tone(220, 0.12, 'square', 0.08, 180); },
    waveHorn() {
      tone(196, 0.28, 'triangle', 0.16);
      setTimeout(() => tone(294, 0.34, 'triangle', 0.16), 140);
    },
    tideHorn() {
      tone(147, 0.3, 'sawtooth', 0.14, 110);
      setTimeout(() => tone(110, 0.5, 'sawtooth', 0.14, 73), 180);
    },
    gameOver() {
      tone(392, 0.4, 'triangle', 0.16, 370);
      setTimeout(() => tone(311, 0.4, 'triangle', 0.16, 294), 260);
      setTimeout(() => tone(233, 0.8, 'triangle', 0.16, 196), 520);
    },
  };
}
