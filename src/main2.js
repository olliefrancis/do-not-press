  /* ---------------- main sequence ---------------- */
  let shakeX = 0, shakeY = 0;
  function loop(now) {
    if (!running) return;
    const raw = (now - last) / 1000 || 0, dt = Math.min(.05, raw); last = now;
    const t = (now - T0) / 1000;

    const alarmAmt = t < 3.2 ? 1 : clamp(1 - (t - 3.2) / 1.2);
    const pulse = alarmAmt * (.5 + .5 * Math.sin(t * Math.PI * 2 * 2.2));
    const melt = ease(clamp((t - 3.0) / 8.5));
    const burn = Math.pow(clamp((t - 8.2) / 6.3), 1.25);
    const fall = ease(clamp((t - 12.8) / 3.2));

    updateDialogs(t, dt);

    const sh = reduce ? 0 : alarmAmt * 9 + (t > 3 && t < 13 ? 3.5 * melt * (1 - burn) : 0);
    shakeX = rand(-sh, sh); shakeY = rand(-sh, sh);

    if (mode === "gl" && glc.style.display === "block") {
      glc.style.transform = `translate(${shakeX}px,${shakeY + fall * 140}px) perspective(900px) translateZ(${-fall * 1200}px) rotateX(${fall * 42}deg)`;
      glc.style.opacity = (1 - fall * fall).toFixed(3);
      drawGL(t, melt, burn, pulse);
      if (t > 16.2) { glc.style.display = "none"; }
    } else if (mode === "fire") {
      if (t > .05 && !J.seated && page.style.visibility !== "hidden") page.style.visibility = "hidden";
    } else if (mode === "dom") {
      page.style.transform = `translate(${shakeX}px,${shakeY}px)`;
      updateFallback(t, dt, melt, burn, pulse);
      if (t > 16.2 && page.style.visibility !== "hidden") { page.style.visibility = "hidden"; redwash.style.opacity = 0; }
    }

    const rate = mode !== "fire" && t > 8.2 && t < 15.5 ? 260 * (.3 + burn) : 0;
    if (rate || E.list.length) updateEmbers(dt, rate); else if (t > 20 && emc.style.display !== "none") emc.style.display = "none";

    if (!J.on && t >= earthAt) startJourney(earthAt);
    const tau = J.live ? tauOf(t - J.t0) : -1;

    // space speed schedule
    let sp;
    if (t < 11.6) sp = .012 + burn * .02;
    else if (t < 13.8) sp = lerp(.03, 1.8, Math.pow((t - 11.6) / 2.2, 2));      // already gathering speed as the camera goes through the hole
    else if (t < 15.7) sp = 1.8;
    else if (t < 20.4) sp = lerp(1.8, .03, easeOut((t - 15.7) / 4.7));
    else {                                                            // "Take a moment.", a breath, then one more jump
      const w = sinceJump(t); sp = w < 0 ? .03 : w < 1.7 ? lerp(.03, 1.8, Math.pow(w / 1.7, 2.2)) : w < 2.7 ? 1.8 : w < 6 ? lerp(1.8, .05, easeOut((w - 2.7) / 3.3)) : .05;
      if (w >= 0 && !loop.jumped) { loop.jumped = true; if (w < 1 && A.ctx) sfxDrift(A.ctx.currentTime, 7.5); }
    }
    S.speed = reduce ? Math.min(sp, .3) : sp;
    if (W.gl3) { if (spc.style.display !== "none") spc.style.display = "none"; } else if (tau < 12.4) { renderSpace(dt); S.blank = false; }          // once Earth fills the frame there is nothing left to draw behind it
    else if (!S.blank) { S.blank = true; spc.style.display = "none"; }
    if (W.gl3 || J.live) renderFrame(t, raw > .25 ? .016 : raw, tau, melt, pulse);
    grade.style.opacity = (sstep(16, 21, t) * (J.live ? 1 - sstep(JT.end - 3, JT.end - .4, tau) : 1)).toFixed(3);
    if (J.on && !J.landed && t >= J.landT) return land();
    renderTaps(dt);
    hint.classList.toggle("on", t > 21 && canHint(t) && t - G.lastTap > 14);

    if (mode !== "fire" && t > 15 && t < 15.1 && !loop.flashed) { loop.flashed = true; flash.style.transition = "none"; flash.style.opacity = .35; requestAnimationFrame(() => { flash.style.transition = "opacity 1.2s"; flash.style.opacity = 0; }); }

    updateStory(t);
    if (A.ctx && t > A.nextBell && t < earthAt + 9) { bell(); A.nextBell = t + rand(2.5, 6); }

    requestAnimationFrame(loop);
  }

  const canHint = t => t < (W.gl3 ? earthAt - PLAY.jump : 34);

  function redFlash() {
    flash.style.transition = "none"; flash.style.background = "#f00"; flash.style.opacity = .55;
    requestAnimationFrame(() => requestAnimationFrame(() => { flash.style.transition = "opacity .35s"; flash.style.opacity = 0; setTimeout(() => flash.style.background = "#fff", 400); }));
  }

  function begin() {
    if (!coarse) document.documentElement.style.overflow = "hidden";   // on phones this would bring the address bar back and resize the page; touch-action holds it still instead
    if (!W.gl3) initSpace(); earthAt = JS; S.speed = .012; X.travel = 0; X.neb = 3.2; resetTaps(); document.documentElement.classList.add("live");
    W.eased = false; W.slow = 16; W.cool = 1; W.sharp = false;
    spc.style.display = "block"; emc.style.display = "block"; dimEl.style.display = "none"; grade.style.display = "block";
    muteBtn.style.display = "block"; muteBtn.style.opacity = 1;
    D.list = []; D.falling = false; D.nextIdx = DBG.from > 5 ? msgs.length : 0; E.list = []; loop.flashed = loop.jumped = false;
    J.on = J.live = J.dark = false; G.list = []; G.lastTap = -99;
    buildStory();
    if (!DBG.from) redFlash();
    if (A.ctx) {
      const t = A.ctx.currentTime - DBG.from, go = (x, f) => { if (x >= DBG.from) f(t + x); };
      go(0, x => sfxDisk(x, 3.6)); go(2.8, x => sfxRumble(x, 9.8)); go(FT.ignite, x => sfxSizzle(x, 7.4)); go(11.4, x => sfxWhoosh(x, 8)); sfxPad(Math.max(A.ctx.currentTime, t + 16.5));
      go(FT.ignite - .1, x => { sfxWhoosh(x, 2.2); sfxRumble(x, FT.cross - FT.ignite + 1.5); }); A.nextBell = 22;
    }
    tapc.style.display = "block";
    last = performance.now(); T0 = last - DBG.from * 1000; running = true;
    if (DBG.hq) window.__end = () => J.landT; if (DBG.hq) window.__bt = () => (performance.now() - T0) / 1000;
    requestAnimationFrame(loop);
  }

  let btnRect = null;
  btn.addEventListener("click", async () => {
    if (started) return; started = true;
    savedScroll = window.scrollY;
    initAudio(); sfxClick(); keepAwake();
    btn.classList.add("pressed");
    sub.textContent = "Oh no.";
    const tClick = performance.now();
    await frames(2);
    let snap = null;
    btnRect = btn.getBoundingClientRect(); VIEW.w = innerWidth; VIEW.h = innerHeight; VIEW.bar = innerWidth - document.documentElement.clientWidth; VIEW.held = true;     // the fire is staged against exactly what was on screen at this moment
    try {
      if (window.html2canvas) {
        const shot = {
          backgroundColor: "#bdbdbd", logging: false, useCORS: false,
          scale: Math.min(window.devicePixelRatio || 1, 2),
          x: 0, y: window.scrollY, scrollX: 0, scrollY: 0,
          width: document.documentElement.clientWidth, height: VIEW.h,
          windowWidth: document.documentElement.clientWidth, windowHeight: VIEW.h,
          ignoreElements: snapIgnore,
          // the copy can be laid out a little differently (larger text settings, for one), so line it up on the button itself
          onclone: d => { const r = d.getElementById("doNotPress").getBoundingClientRect(), v = d.defaultView; shot.x = r.left + v.scrollX - btnRect.left; shot.y = r.top + v.scrollY - btnRect.top; }
        };
        snap = await html2canvas(document.body, shot);
        dimCanvas(snap, dimFor(loops));
      }
    } catch (e) { console.warn("Snapshot failed, using fallback:", e); snap = null; }
    if (!W.fireReady && !W.failed) { if (!W.ok) worldInit(); W.rush = true; const lim = performance.now() + 4000; while (!W.fireReady && !W.failed && performance.now() < lim) await wait(20); W.rush = false; }
    await captureNext();                             // normally already done while the page was idle
    const elapsed = performance.now() - tClick;
    if (elapsed < 900) await wait(900 - elapsed);   // the dramatic pause

    W.gl3 = VIEW.held = !!(snap && W.fireReady && !W.failed && !W.lost);
    if (W.gl3) {
      mode = "fire"; layoutScreen(); wc.style.transition = "none"; wc.style.opacity = 1; wc.style.display = "block"; sizeWorld(Math.min(window.devicePixelRatio || 1, 2)); lightFire(snap);
    } else if (snap && initGL(snap)) {
      mode = "gl";
      glc.style.width = innerWidth + "px"; glc.style.height = innerHeight + "px";
      glc.style.display = "block"; glc.style.opacity = 1; glc.style.transform = "none";
      page.style.visibility = "hidden";
    } else {
      mode = "dom"; prepFallback();
    }
    begin();
  });

  /* ---------------- coming back ----------------
     The last frame of the film is the page itself, pixel for pixel, so the canvas can simply
     be lifted away. Then the room goes quiet, and the button lets go. */
  async function land() {
    J.landed = true; running = false; loops++;
    if (J.dark) { flash.style.background = "#000"; flash.style.transition = "none"; flash.style.opacity = 1; }
    clearStage();
    dimEl.style.display = "block"; dimEl.style.opacity = dimFor(loops);
    btn.classList.add("pressed"); sub.textContent = "\u00a0";
    document.documentElement.style.overflow = ""; window.scrollTo(0, 0);        // back to the front page, from the top
    await frames(2);
    if (J.dark) { flash.style.transition = "opacity 1.5s"; flash.style.opacity = 0; setTimeout(() => flash.style.background = "#fff", 1600); }
    wc.style.transition = "opacity .25s linear"; wc.style.opacity = 0; await wait(280); wc.style.display = "none";      // the page beneath is already the one on screen
    await wait(900);
    const ctx = A.ctx; sfxPop(ctx ? ctx.currentTime : 0); btn.classList.remove("pressed"); await wait(420);
    for (let i = 1; i <= AGAIN.length; i++) { sub.textContent = AGAIN.slice(0, i); await wait(AGAIN[i - 1] === "." ? 420 : 34); }
    A.ctx = A.bellBus = A.padOut = A.verb = A.pc = null; if (ctx) setTimeout(() => ctx.close().catch(() => {}), 1500);
    hoverCount = 0; started = false; idle(async () => { restage(); await captureNext(); });
  }
  function clearStage() {
    glc.style.display = "none"; glc.style.transform = "none"; spc.style.display = "none"; emc.style.display = "none"; grade.style.display = "none";
    E.list = []; E.ctx.clearRect(0, 0, emc.width, emc.height);
    dlgLayer.innerHTML = ""; D.list = []; story.innerHTML = ""; muteBtn.style.display = "none";
    tapc.style.display = "none"; G.list = []; hint.classList.remove("on"); J.on = J.live = false;
    document.documentElement.classList.remove("live"); X.hold = null; VIEW.held = false; if (W.fire) W.fire.on = false;
    releaseAwake(); redwash.style.opacity = 0; page.style.cssText = ""; page.querySelector(".wrap").style.cssText = "";
    fbParts.forEach(p => p.el.style.cssText = ""); fbParts = [];
  }

  // film grain tile
  $("#grain").style.backgroundImage = `url(${(() => { const c = document.createElement("canvas"); c.width = c.height = 160; const x = c.getContext("2d"), d = x.createImageData(160, 160); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 13; } x.putImageData(d, 0, 0); return c.toDataURL(); })()})`;

  // use the reader's idle time: photograph the next page, then build the world behind it
  const prep = () => idle(async () => { await captureNext(); worldInit(); if (document.fonts) document.fonts.load("60px 'Instrument Serif'").catch(() => {}); });
  if (document.readyState === "complete") prep(); else window.addEventListener("load", prep);
})();
</script>
</body>
</html>
