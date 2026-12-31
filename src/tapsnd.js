  function sfxGather() {
    const c = A.ctx; if (!c) return; const t = c.currentTime, n = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); f.type = "bandpass"; f.Q.value = 5; f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(1500, t + .8);
    env(g, t, [[0, 0], [.6, .10], [.8, 0]]); n.connect(f).connect(g); g.connect(verb()); g.connect(A.master); n.start(t); n.stop(t + .85);
  }
  function tapBell(yf, size = 1) {
    const c = A.ctx; if (!c) return; const t = c.currentTime;
    { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(96, t); o.frequency.exponentialRampToValueAtTime(42, t + .5); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16 * size, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .8); o.connect(g).connect(A.master); o.start(t); o.stop(t + .85); }