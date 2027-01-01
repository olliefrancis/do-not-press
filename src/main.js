  /* ---------------- story ---------------- */
  const JS = 47.7;         // when the fall towards Earth begins, if nobody makes a star
  let earthAt = JS;      // each star made pushes this back a little
  const PLAY = { perStar: 1, settle: 5.6, most: 6, jump: 3.2 };   // the second jump starts this long before Earth shows
  const sinceJump = t => t - (earthAt - PLAY.jump);
  const skyFade = t => 1 - sstep(.25, 1.5, sinceJump(t));
  const lines = [
    { at: 19.6, out: 23.4, html: "Well. <br>You've done it now.", cls: "big two" },
    { at: 24.2, out: 28.0, html: "Let's go on a journey." },
    { at: 28.8, out: 32.8, html: "Leave your old self behind." },
    { at: 33.6, out: 37.2, html: "Take a moment." },
    { at: 38.0, out: 42.0, html: "It's a long way home." }
  ];
  function buildStory() {
    story.innerHTML = ""; lines.forEach(l => { l.el = document.createElement("div"); l.el.className = "line " + (l.cls || ""); l.el.innerHTML = l.html; l.state = 0; story.appendChild(l.el); });
  }
  function updateStory(t) {
    for (const l of lines) {
      if (l.state === 0 && t >= l.at) { l.el.classList.add("on"); l.state = 1; }
      if (l.state === 1 && t >= l.out) { l.el.classList.add("off"); l.state = 2; }
    }
  }

