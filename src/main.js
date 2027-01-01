  /* ---------------- story ---------------- */
  const JS = 49.6;         // when the fall towards Earth begins, if nobody makes a star
  let earthAt = JS;      // each star made pushes this back a little
  const PLAY = { perStar: 1, settle: 5.6, most: 6, jump: 3.2 };   // the second jump starts this long before Earth shows
  const sinceJump = t => t - (earthAt - PLAY.jump);
  const skyFade = t => 1 - sstep(.25, 1.5, sinceJump(t));
  const lines = [
    { at: 19.6, out: 22.0, html: "Well.", cls: "big" },
    { at: 23.4, out: 26.3, html: "You've done it now." },
    { at: 27.7, out: 30.7, html: "Let's go on a journey." },
    { at: 32.1, out: 35.2, html: "Leave your old self behind." },
    { at: 36.6, out: 39.4, html: "Take a moment." },
    { at: 40.8, out: 44.0, html: "It's a long way home." }
  ];
  function buildStory() {
    lines.forEach(l => { if (l.g) { W.sp.words.remove(l.g.quad, l.g.pts); dropWord(l); } });
    story.innerHTML = ""; story.classList.toggle("dust", !!W.gl3); lines.forEach(l => { l.el = document.createElement("div"); l.el.className = "line " + (l.cls || ""); l.el.innerHTML = l.html; l.state = 0; story.appendChild(l.el); });
  }
  function updateStory(t) {
    for (const l of lines) {
      if (l.state === 0 && t >= l.at) { l.el.classList.add("on"); l.state = 1; }
      if (l.state === 1 && t >= l.out) { l.el.classList.add("off"); l.state = 2; }
    }
  }

