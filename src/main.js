  /* ---------------- story ---------------- */
  const JS = 48.9;         // when the fall towards Earth begins, if nobody makes a star
  let earthAt = JS;      // each star made pushes this back a little
  const PLAY = { perStar: 1, settle: 5.6, most: 6, jump: 3.2 };   // the second jump starts this long before Earth shows
  const sinceJump = t => t - (earthAt - PLAY.jump);
  const skyFade = t => 1 - sstep(.25, 1.5, sinceJump(t));
  const lines = [
    { at: 19.0, out: 21.3, html: "Well.", cls: "big" },
    { at: 22.4, out: 25.4, html: "You've done it now." },
    { at: 26.5, out: 29.7, html: "Let's go on a journey." },
    { at: 30.8, out: 34.2, html: "Leave your old self behind." },
    { at: 35.3, out: 38.5, html: "Take a moment." },
    { at: 39.6, out: 43.1, html: "It's a long way home." }
  ];
  function buildStory() {
    lines.forEach(l => { if (l.g) { W.sp.words.remove(l.g.quad, l.g.pts); dropWord(l); } });
    story.innerHTML = ""; story.classList.toggle("dust", !!W.gl3); lines.forEach(l => { l.el = document.createElement("div"); l.el.className = "line " + (l.cls || ""); l.el.innerHTML = l.html; l.state = 0; story.appendChild(l.el); });
  }
  function updateStory(t) {
    for (const l of lines) {
      if (l.state === 0 && t >= l.at + (W.gl3 ? DUST.show : 0)) { l.el.classList.add("on"); l.state = 1; }
      if (l.state === 1 && t >= l.out) { l.el.classList.add("off"); l.state = 2; }
    }
  }

