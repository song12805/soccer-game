// Sound, synthesised with WebAudio: no audio files, no network. A kick is
// a short low thump, the whistle is a square tone, and a goal is a swell of
// filtered noise — the crowd. Everything is guarded so the game still runs
// where audio is unavailable.
export function createAudio() {
  let context = null;
  let master = null;

  function ensure() {
    if (context !== null) return context;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      context = new AC();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ac = ensure();
    if (ac === null) return;
    if (ac.state === 'suspended') ac.resume();
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(master);
    osc.start();
    osc.stop(ac.currentTime + dur);
  }

  function noise(dur, gain) {
    const ac = ensure();
    if (ac === null) return;
    if (ac.state === 'suspended') ac.resume();
    const len = Math.floor(ac.sampleRate * dur);
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 900;
    const g = ac.createGain();
    g.gain.value = gain;
    src.connect(filter);
    filter.connect(g);
    g.connect(master);
    src.start();
  }

  return {
    unlock() {
      ensure();
    },
    kick() {
      tone(140, 0.09, 'sine', 0.9, 55);
    },
    pass() {
      tone(320, 0.06, 'sine', 0.5, 180);
    },
    shoot() {
      tone(200, 0.12, 'sine', 0.8, 70);
    },
    whistle(long) {
      tone(2350, long ? 0.7 : 0.28, 'square', 0.22);
      if (long) setTimeout(() => tone(2350, 0.7, 'square', 0.22), 850);
    },
    cheer() {
      noise(1.4, 0.9);
      tone(523, 0.5, 'triangle', 0.25, 784);
    },
    click() {
      tone(660, 0.05, 'sine', 0.4);
    },
  };
}
