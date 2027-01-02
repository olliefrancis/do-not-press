  /* ---------------- each visit is a shade darker ---------------- */
  const dimFor = n => Math.min(.26, n * .09);
  const dimEl = $("#dim"), ticker = page.querySelector("marquee");

  /* The page you will come back to is photographed while the current one is idle, so nothing has to stop later. */
  const snapIgnore = el => el.parentNode === document.body && el.id !== "page";
  const AGAIN = "Please do not press the button. Again.";
  let snapNext = null, snapKey = "", snapBusy = null;
  const keyNow = () => [document.documentElement.clientWidth, loops].join();
  function captureNext() {
    if (snapBusy) return snapBusy; if (!window.html2canvas || (snapNext && snapKey === keyNow())) return Promise.resolve();
    const key = keyNow(), cw = document.documentElement.clientWidth, H = Math.max(page.offsetHeight, innerHeight);
    return snapBusy = html2canvas(document.body, { backgroundColor: "#bdbdbd", logging: false, scale: Math.min(window.devicePixelRatio || 1, 2, 12000 / H), x: 0, y: 0, scrollX: 0, scrollY: 0, width: cw, height: H, windowWidth: cw, windowHeight: innerHeight, ignoreElements: snapIgnore,
      onclone: d => { d.getElementById("page").style.cssText = ""; d.getElementById("page").classList.add("cycled"); d.getElementById("doNotPress").classList.add("pressed"); d.getElementById("noticeSub").textContent = "\u00a0"; } })
      .then(cv => { snapNext = cv; snapKey = key; }).catch(() => {}).then(() => { snapBusy = null; });
  }
  function dimCanvas(cv, a) { if (a > 0) { const c = cv.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = "source-over"; c.fillStyle = `rgba(0,0,0,${a})`; c.fillRect(0, 0, cv.width, cv.height); } return cv; }
  function cropNext() {
    const s = snapNext.width / (viewW() - VIEW.bar), cv = document.createElement("canvas"); cv.width = snapNext.width; cv.height = Math.round(innerHeight * s);
    const c = cv.getContext("2d"); c.fillStyle = "#bdbdbd"; c.fillRect(0, 0, cv.width, cv.height); c.drawImage(snapNext, 0, 0); return dimCanvas(cv, dimFor(loops + 1));
  }
  /* ---------------- the advert, for people who have been round once ---------------- */
  const been = { get() { try { return localStorage.getItem("bulletin-been") === "1"; } catch (e) { return false; } }, set() { try { localStorage.setItem("bulletin-been", "1"); } catch (e) {} } };
  const showPromo = () => { page.classList.add("cycled"); been.set(); };
  if (been.get()) page.classList.add("cycled");
  const promoPic = page.querySelector(".promo img");
  const loadPromo = () => promoPic.src ? Promise.resolve() : Promise.race([new Promise(r => { promoPic.onload = r; promoPic.onerror = () => { promoPic.parentNode.style.display = "none"; r(); }; promoPic.src = "distant-clunk.jpg"; }), wait(4000)]);
  const idle = f => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1500 }) : setTimeout(f, 300));
  let rsT = 0; window.addEventListener("resize", () => { clearTimeout(rsT); rsT = setTimeout(() => { if (!started) { paintBitmaps(); captureNext(); } }, 500); });
  // stripes and button as real bitmaps, so the page's photograph matches the page exactly
  const bmp = (el, draw) => { const w = el.offsetWidth, h = el.offsetHeight, c = document.createElement("canvas"); if (!w) return; c.width = w * 2; c.height = h * 2; const x = c.getContext("2d"); x.scale(2, 2); draw(x, w, h); el.style.background = `url(${c.toDataURL()}) 0 0 / ${w}px ${h}px no-repeat`; };
  function paintBitmaps() {
    document.querySelectorAll("[data-stripe]").forEach(e => bmp(e, (x, w, h) => { const n = +e.dataset.stripe * Math.SQRT2; x.fillStyle = "#f2c400"; x.fillRect(0, 0, w, h); x.fillStyle = "#1b1b1b"; for (let i = -Math.ceil(h / n / 2) * 2; i * n < w; i += 2) { x.beginPath(); x.moveTo(i * n + h, 0); x.lineTo((i + 1) * n + h, 0); x.lineTo((i + 1) * n, h); x.lineTo(i * n, h); x.fill(); } }));
    bmp(btn, (x, w, h) => { const g = x.createRadialGradient(w * .35, h * .3, 0, w * .35, h * .3, Math.hypot(w * .65, h * .7)); g.addColorStop(0, "#ff9a90"); g.addColorStop(.22, "#ff2222"); g.addColorStop(.62, "#c80000"); g.addColorStop(1, "#7a0000"); x.fillStyle = g; x.fillRect(0, 0, w, h); });
  }
  paintBitmaps();

