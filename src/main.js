  /* ---------------- story ---------------- */
  const JS = 46.2;         // when the fall towards Earth begins, if nobody makes a star
  let earthAt = JS;      // each star made pushes this back a little
  const PLAY = { perStar: 1, settle: 5.6, most: 6, jump: 3.2 };   // the second jump starts this long before Earth shows
  const sinceJump = t => t - (earthAt - PLAY.jump);
  const skyFade = t => 1 - sstep(.25, 1.5, sinceJump(t));
  const lines = [
    { at: 19.6, out: 23.4, html: "Well.", cls: "big" },
    { at: 24.2, out: 28.2, html: "We did ask nicely." },
    { at: 29.0, out: 35.5, html: "Turns out the internet was only ever a thin grey film stretched over all of this.", cls: "long" },
    { at: 36.4, out: 40.5, html: "Take a moment." }
  ];
  function buildStory() {
    story.innerHTML = ""; lines.forEach(l => { l.el = document.createElement("div"); l.el.className = "line " + (l.cls || ""); l.el.innerHTML = l.html; l.state = 0; story.appendChild(l.el); });
  }
  function updateStory(t) {
    for (const l of lines) {
      if (l.state === 0 && t >= l.at) { l.el.classList.add("on"); l.state = 1; }
      if (l.state === 1 && t >= l.out) { l.el.classList.add("off"); l.state = 2; }
    }
    corner.classList.toggle("on", t > 33 && t < 41);
  }

