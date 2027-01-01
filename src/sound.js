  /* ---------------- the uneasy part of the score ---------------- */
  function verb() {
    if (A.verb) return A.verb; const c = A.ctx, len = Math.floor(c.sampleRate * 3.4), b = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < len; i++) { const k = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.55 - k * .42); d[i] = lp * Math.pow(1 - k, 2.6); } }
    const v = c.createConvolver(); v.buffer = b; const g = c.createGain(); g.gain.value = .9; v.connect(g).connect(A.master); return A.verb = v;
  }
  const panTo = (node, p, dst) => { const c = A.ctx; if (!c.createStereoPanner) return node.connect(dst); const s = c.createStereoPanner(); s.pan.value = p; node.connect(s); s.connect(dst); };
  function sfxGroan(t0, dur, base = 46, vol = .5) {       // something very large, a long way off
    const c = A.ctx; if (!c) return; const f = c.createBiquadFilter(), g = c.createGain(); f.type = "lowpass"; f.Q.value = 6;
    f.frequency.setValueAtTime(90, t0); f.frequency.linearRampToValueAtTime(330, t0 + dur * .45); f.frequency.linearRampToValueAtTime(70, t0 + dur);
    [1, 1.006, 1.498].forEach((m, i) => { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(base * m * 1.22, t0); o.frequency.linearRampToValueAtTime(base * m * 1.34, t0 + dur * .35); o.frequency.exponentialRampToValueAtTime(base * m * .72, t0 + dur); const og = c.createGain(); og.gain.value = i === 2 ? .25 : .6; o.connect(og).connect(f); o.start(t0); o.stop(t0 + dur + .1); });
    env(g, t0, [[0, 0], [dur * .4, vol], [dur * .7, vol * .6], [dur, 0]]); f.connect(g); g.connect(verb()); const dry = c.createGain(); dry.gain.value = .3; g.connect(dry).connect(A.master);
  }
  function sfxThunk(t0, vol, pan) {                        // a breaker being thrown on the far side of town
    const c = A.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(120, t0); o.frequency.exponentialRampToValueAtTime(34, t0 + .22);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0008, t0 + .5); o.connect(g); panTo(g, pan, verb()); panTo(g, pan, A.master); o.start(t0); o.stop(t0 + .55);
    const n = noiseSrc(), f = c.createBiquadFilter(), ng = c.createGain(); f.type = "bandpass"; f.frequency.value = 900; f.Q.value = .8; ng.gain.setValueAtTime(vol * .5, t0); ng.gain.exponentialRampToValueAtTime(.0008, t0 + .07); n.connect(f).connect(ng); panTo(ng, pan, verb()); n.start(t0); n.stop(t0 + .09);
  }
  function sfxBreath(t0, n, vol) {
    const c = A.ctx; if (!c) return; for (let i = 0; i < n; i++) for (const [dt, len, f0, f1, v] of [[0, 1.3, 520, 1050, .7], [1.6, 1.5, 860, 380, 1]]) {
      const t = t0 + i * 3.55 + dt, s = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); f.type = "bandpass"; f.Q.value = 1.1; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + len); env(g, t, [[0, 0], [len * .4, vol * v], [len, 0]]); s.connect(f).connect(g).connect(A.master); s.start(t); s.stop(t + len + .05); }
  }
  function sfxTicks(t0, t1) { const c = A.ctx; if (!c) return; for (let t = t0, i = 0; t < t1; t += 1, i++) { const s = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); f.type = "bandpass"; f.Q.value = 7; f.frequency.value = i % 2 ? 2100 : 2700; g.gain.setValueAtTime(.34, t); g.gain.exponentialRampToValueAtTime(.0008, t + .045); s.connect(f).connect(g); g.connect(A.master); s.start(t); s.stop(t + .06); } }
  function sfxZap(t0, dur) { const c = A.ctx; if (!c) return; const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = "square"; o.frequency.value = 100; f.type = "highpass"; f.frequency.value = 900; for (let t = t0; t < t0 + dur; t += .03) g.gain.setValueAtTime(Math.random() < .5 ? .05 : 0, t); g.gain.setValueAtTime(0, t0 + dur); o.connect(f).connect(g).connect(A.master); o.start(t0); o.stop(t0 + dur + .02); }
  function sfxMusicBox(t0, dur) {                          // a nursery tune that has wound down too far
    const c = A.ctx; if (!c) return; const s = [76, 74, 71, 72, 69, 71, 68, 64, 69, 72, 71, 68, 69]; let t = t0; s.forEach((m, i) => { if (t > t0 + dur) return; const f = 440 * Math.pow(2, (m - 69) / 12) * (1 - i * .0022);
      [[1, .05], [2.76, .016], [5.4, .006]].forEach(([k, a]) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f * k; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(a, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + 2.2 / k + .3); o.connect(g); g.connect(verb()); o.start(t); o.stop(t + 2.6); }); t += .62 + i * .05 + (i % 4 === 3 ? .5 : 0) + rand(0, .05); });
  }
  function sfxCreak(t0) { const c = A.ctx; if (!c) return; const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain(); o.type = "sawtooth"; f.type = "bandpass"; f.Q.value = 9; f.frequency.value = 780; for (let i = 0; i < 26; i++) o.frequency.setValueAtTime(rand(38, 64) + i * 1.4, t0 + i * .04); env(g, t0, [[0, 0], [.2, .22], [.7, .12], [1.05, 0]]); o.connect(f).connect(g); g.connect(verb()); const d = c.createGain(); d.gain.value = .5; g.connect(d).connect(A.master); o.start(t0); o.stop(t0 + 1.1); }
  // desktop error sounds of the period: a sampled-sounding ding, chord and thud, slightly crunchy
  function pcOut() {
    if (A.pc) return A.pc; const c = A.ctx, lp = c.createBiquadFilter(), ws = c.createWaveShaper(), g = c.createGain(), n = 256, cv = new Float32Array(n); for (let i = 0; i < n; i++) cv[i] = Math.round((i / (n - 1) * 2 - 1) * 48) / 48;
    ws.curve = cv; lp.type = "lowpass"; lp.frequency.value = 5200; g.gain.value = .8; ws.connect(lp).connect(g).connect(A.master); return A.pc = ws;
  }
  function sfxDialog(kind) {
    const c = A.ctx; if (!c) return; const t = c.currentTime + .01, out = pcOut(), v = .15 / Math.sqrt(1 + D.list.length * .22);
    const note = (f, amp, len, type = "sine", dt = 0) => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(amp * v, t + dt + .004); g.gain.exponentialRampToValueAtTime(.0004, t + dt + len); o.connect(g).connect(out); o.start(t + dt); o.stop(t + dt + len + .02); };
    if (kind === "info") { [[1, 1, .9], [2.01, .42, .6], [3.9, .16, .22], [6.2, .07, .08]].forEach(([m, a, l]) => note(880 * m, a, l)); }                          // ding
    else if (kind === "warn") { [349.2, 440, 523.3, 698.5].forEach((f, i) => { note(f, .50, 1.0, "triangle", i * .006); note(f * 2, .13, .5, "sine", i * .006); }); }      // chord
    else { [98, 146.8, 196, 233.1, 293.7].forEach(f => { note(f, .42, .75, "triangle"); note(f * 2.002, .10, .28, "square"); }); const n = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); f.type = "lowpass"; f.frequency.value = 700; g.gain.setValueAtTime(v * 2, t); g.gain.exponentialRampToValueAtTime(.0005, t + .07); n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + .09); }   // critical stop
  }
  function sfxDisk(t0, dur) {                              // the hard drive having a very bad time
    const c = A.ctx; if (!c) return; const h = noiseSrc(), hf = c.createBiquadFilter(), hg = c.createGain(); hf.type = "bandpass"; hf.frequency.value = 240; hf.Q.value = 3; env(hg, t0, [[0, 0], [.3, .05], [dur - .4, .07], [dur, 0]]); h.connect(hf).connect(hg).connect(A.master); h.start(t0); h.stop(t0 + dur + .05);
    for (let t = t0 + .1; t < t0 + dur;) { const run = 2 + Math.floor(Math.random() * 9); for (let i = 0; i < run && t < t0 + dur; i++, t += rand(.018, .042)) { const n = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); f.type = "bandpass"; f.Q.value = 5; f.frequency.value = rand(900, 1700); g.gain.setValueAtTime(rand(.08, .20), t); g.gain.exponentialRampToValueAtTime(.0006, t + .014); n.connect(f).connect(g).connect(A.master); n.start(t, Math.random()); n.stop(t + .02); } t += rand(.04, .22); }
  }
  function sfxDrift(t0, dur) {                             // the second jump: a long breath out rather than a rush
    const c = A.ctx; if (!c) return; const n = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); f.type = "lowpass"; f.Q.value = .3; f.frequency.setValueAtTime(160, t0); f.frequency.linearRampToValueAtTime(720, t0 + dur * .38); f.frequency.linearRampToValueAtTime(140, t0 + dur);
    env(g, t0, [[0, 0], [dur * .34, .16], [dur * .6, .10], [dur, 0]]); n.connect(f).connect(g); g.connect(A.master); g.connect(verb()); n.start(t0); n.stop(t0 + dur + .1);
    [220, 329.63, 440, 493.88, 659.25].forEach((fr, i) => { const o = c.createOscillator(), og = c.createGain(), d = i * .22; o.frequency.value = fr; o.detune.value = i % 2 ? 4 : -4; env(og, t0 + d, [[0, 0], [dur * .36, .034 - i * .004], [dur * .62, .022 - i * .003], [dur, 0]]); o.connect(og); og.connect(verb()); o.start(t0 + d); o.stop(t0 + d + dur + .1); });
  }
  function sfxGusts(t0, dur) {                             // wind that wanders, in two voices
    const c = A.ctx; if (!c) return; [[230, 520, .8, .95, -.35], [620, 1250, 5, .17, .4]].forEach(([lo, hi, q, vol, pan], k) => {
      const n = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(), pts = [[0, 0]]; f.type = "bandpass"; f.Q.value = q; f.frequency.setValueAtTime(lo, t0);
      for (let t = 1.1 + k * .6; t < dur - 2.5; t += rand(1.1, 2.4)) { const s = Math.random(), shape = Math.sin(Math.PI * Math.min(1, .34 + t / dur * .66)); pts.push([t, vol * (.35 + .65 * s) * (.4 + .6 * shape)]); f.frequency.linearRampToValueAtTime(lerp(lo, hi, s), t0 + t); }
      pts.push([dur, 0]); env(g, t0, pts); n.connect(f).connect(g); panTo(g, pan, A.master); n.start(t0, k * .7); n.stop(t0 + dur + .1); });
  }
  function sfxRain(t0, dur) {
    const c = A.ctx; if (!c) return; const n = noiseSrc(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = c.createGain(); hp.type = "highpass"; hp.frequency.value = 1400; lp.type = "lowpass"; lp.frequency.value = 6500; env(g, t0, [[0, 0], [dur * .35, .058], [dur * .6, .048], [dur, 0]]); n.connect(hp).connect(lp).connect(g).connect(A.master); n.start(t0); n.stop(t0 + dur + .1);
  }
  function sfxThunder(t0, dur) {                           // a long way off
    const c = A.ctx; if (!c) return; const n = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); f.type = "lowpass"; f.Q.value = .4; f.frequency.setValueAtTime(240, t0); f.frequency.exponentialRampToValueAtTime(65, t0 + dur);
    const pts = [[0, 0], [.18, 1.5]]; for (let t = .55; t < dur - .8; t += rand(.28, .6)) pts.push([t, rand(.5, 1.6) * (1 - t / dur)]); pts.push([dur, 0]); env(g, t0, pts); n.connect(f).connect(g); g.connect(A.master); const wet = c.createGain(); wet.gain.value = .5; g.connect(wet); wet.connect(verb()); n.start(t0); n.stop(t0 + dur + .1);
  }
  function sfxFire(t0, dur) {                              // paper burning: a low uneven flutter, a little hiss, and a lot of crackle
    const c = A.ctx; if (!c) return; const shape = k => Math.pow(Math.min(1, .12 + k * 2.3), 1.5) * Math.min(1, (1 - k) * 3.4);
    [[320, .95, "lowpass", .10], [1900, .095, "bandpass", .07]].forEach(([f0, vol, type, step], i) => { const n = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); f.type = type; f.frequency.value = f0; f.Q.value = .5; g.gain.setValueAtTime(0, t0); for (let t = step; t < dur; t += step * rand(.6, 1.5)) g.gain.linearRampToValueAtTime(vol * shape(t / dur) * rand(.45, 1), t0 + t); g.gain.linearRampToValueAtTime(0, t0 + dur); n.connect(f).connect(g).connect(A.master); n.start(t0, i * .9); n.stop(t0 + dur + .05); });
    const mk = (ms, p) => { const b = c.createBuffer(1, Math.floor(c.sampleRate * ms / 1000), c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, p); return b; }, tick = mk(14, 5), snap = mk(55, 7);
    for (let i = 0; i < 260; i++) { const k = Math.random(), s = c.createBufferSource(), g = c.createGain(), big = Math.random() < .09; s.buffer = big ? snap : tick; s.playbackRate.value = big ? rand(.45, .9) : rand(.5, 1.9); g.gain.value = (big ? rand(.5, .95) : rand(.10, .48)) * shape(k); s.connect(g); panTo(g, rand(-.6, .6), A.master); s.start(t0 + k * dur); }
  }
  function sfxPop(t0) { const c = A.ctx; if (!c) return; sfxThunk(t0, .35, 0); const n = noiseSrc(), f = c.createBiquadFilter(), g = c.createGain(); f.type = "bandpass"; f.frequency.value = 3200; g.gain.setValueAtTime(.4, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .03); n.connect(f).connect(g).connect(A.master); n.start(t0); n.stop(t0 + .05); }
  function scoreJourney(jt0) {
    const c = A.ctx; if (!c) return; const now = (performance.now() - T0) / 1000, at = x => c.currentTime + jt0 + whenTau(x) - now, go = (x, f) => { if (at(x) > c.currentTime - .02) f(Math.max(c.currentTime, at(x))); };
    // coming down through the weather, and nothing else
    if (A.padOut) A.padOut.gain.setTargetAtTime(0, Math.max(c.currentTime, at(11.6)), 1.3);     // the quiet of space holds until the first cloud
    go(11.7, t => sfxGusts(t, 15)); go(12.9, t => sfxRain(t, 7.5)); go(15.1, t => sfxThunder(t, 6)); if (A.padOut) A.padOut.gain.setTargetAtTime(.10, Math.max(c.currentTime, at(26)), 2.2);
    go(24.4, t => sfxCrickets(t, 9)); go(25.6, sfxOwl); go(26, t => sfxMusicBox(t, 10)); go(28.6, sfxCreak); go(30.4, t => sfxThunk(t, .12, .3)); go(33.1, t => sfxZap(t - .25 > c.currentTime ? t - .25 : t, .25));
    go(33.4, t => sfxBreath(t, 1, .09)); go(27, t => sfxHum(t, JT.end - 27)); go(35.55, t => sfxZap(t, .12));
    go(JT.cut, t => { sfxZap(t, .5); sfxThunk(t, .75, 0); sfxGroan(t, 5, 31, .75); }); go(JT.cut + 1.02, t => sfxZap(t, .1)); go(38, sfxCreak); go(37.8, t => sfxTicks(t, t + JT.end - 38.2)); go(39.2, t => sfxBreath(t, 1, .17));
    if (A.padOut) A.padOut.gain.setTargetAtTime(0, Math.max(c.currentTime, at(40)), 1.1);
  }

