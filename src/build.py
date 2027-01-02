import re,json
s=open('base.html').read()
def rep(a,b,n=1):
  global s
  assert s.count(a)>=1,a[:80]
  s=s.replace(a,b,n)
def cut(a,b,new):
  global s
  i=s.index(a);j=s.index(b,i);s=s[:i]+new+s[j:]
R=lambda f:open(f).read()
# css
cut("  /* ---------- THE HOUSE AT THE END ---------- */","  /* taps */","""
  /* ---------- THE WORLD ---------- */
  html.live, html.live body { touch-action: none; overscroll-behavior: none; -webkit-user-select: none; user-select: none; }
  html.seated .new { animation-play-state: paused; }
  #world { position: fixed; left: 0; top: 0; width: 100vw; height: 100vh; z-index: 6; display: none; pointer-events: none; }
  #dim { position: fixed; inset: 0; z-index: 2; background: #000; opacity: 0; pointer-events: none; }
  #grade { position: fixed; inset: 0; z-index: 7; display: none; opacity: 0; overflow: hidden; pointer-events: none; background: radial-gradient(ellipse at 50% 48%, transparent 42%, rgba(0,2,6,.62) 108%); }
  #grain { position: absolute; inset: -160px; animation: grain .7s steps(1) infinite; }
  @keyframes grain { 0% { transform: translate(0,0); } 14% { transform: translate(-61px,38px); } 28% { transform: translate(47px,-83px); } 42% { transform: translate(-112px,-29px); } 57% { transform: translate(88px,71px); } 71% { transform: translate(-23px,117px); } 85% { transform: translate(131px,-52px); } }
  @media (prefers-reduced-motion: reduce) { #grain { animation: none; } }
""")
rep('  .line.on {','  #story.dust .line { filter: none; scale: 1; transition: opacity 1.3s ease; }\n  #story.dust .line.off { filter: none; transition: opacity .25s linear; }\n  .line.on {')
rep('    animation: pop .12s ease-out;','    animation: pop .12s ease-out; will-change: transform; contain: layout style;')
i=s.index('    if (!D.falling && t > 3.35) {');j=s.index('  /* ---------------- story',i);s=s[:i]+R('fall.txt')+s[j:]
rep('  footer { text-align','  /* appears once someone has been all the way round */\n  .promo { display: none; } .cycled .promo { display: block; }\n  .promo .bd { padding: 6px; }\n  .promo a { display: block; color: #000080; text-align: center; }\n  .promo .pic { display: block; position: relative; padding-top: 52.5%; background: #0d0b09; border: 2px solid; border-color: #808080 #fff #fff #808080; }\n  .promo img { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: block; border: 0; }\n  .promo b { display: block; margin-top: 6px; font: bold 13px Verdana, Arial, sans-serif; }\n  .promo a:focus-visible { outline: 2px dotted #000; outline-offset: 2px; }\n  footer { text-align')
# markup
rep('        <div class="panel poll">','''        <div class="panel promo">
          <h3>Advertisement</h3>
          <div class="bd">
            <a href="https://distantclunk.com/" target="_blank" rel="noopener"><span class="pic"><img alt="Distant Clunk: a horror puzzle game you play with your voice" width="1200" height="630"></span><b>A tomb that listens. Play free &gt;&gt;</b></a>
          </div>
        </div>

        <div class="panel poll">''')
cut('<div id="sky">','<canvas id="tapfx">','<canvas id="world"></canvas>\n<div id="dim"></div>\n<div id="grade"><div id="grain"></div></div>\n')
rep('<div class="housing">','<div class="hwrap"><i></i><div class="housing" data-stripe="12">')
rep('DO NOT<br>PRESS</button>\n            </div></div>','DO NOT<br>PRESS</button>\n            </div></div></div>')
rep('<div class="plate">\n','<div class="plate"><i></i>\n')
rep('width: 176px; height: 176px; margin: 8px auto 10px; border-radius: 50%;','position: relative; width: 176px; height: 176px; border-radius: 50%;')
rep('    box-shadow: 0 3px 0 #555;\n','')
rep('  .plate { width','  /* solid circles instead of box-shadows, which the page photographer paints on top */\n  .hwrap { position: relative; width: 176px; margin: 8px auto 13px; } .hwrap > i { position: absolute; left: 0; top: 3px; width: 176px; height: 176px; border-radius: 50%; background: #555; }\n  .plate > i { position: absolute; left: 27px; top: 31px; width: 122px; height: 122px; border-radius: 50%; background: #5a0000; }\n  .plate { width')
rep('  #doNotPress {\n','  #doNotPress {\n    position: relative; padding: 0;\n')
rep('    box-shadow: 0 8px 0 #5a0000, 0 12px 14px rgba(0,0,0,.5);\n','')
rep('transform .07s, box-shadow .07s, filter .2s','transform .07s, filter .2s')
rep('translateY(4px); box-shadow: 0 0 0 #5a0000, 0 2px 4px rgba(0,0,0,.5); }','translateY(4px); }');rep('<div class="uc">','<div class="uc" data-stripe="10">')
rep('cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>','cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js"></script>\n<script src="https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js"></script>\n<script>\n// NASA Blue Marble, city lights and topography (public domain), plus a satellite cloud map\nconst EARTH_IMG = '+json.dumps(json.load(open('a/assets.json'))).replace('", "','",\n"')+';\n</script>')
# js
cut('  const zoomer = $("#zoomer")','  const tapc','  const wc = $("#world"), grade = $("#grade"), flash = $("#flash"), muteBtn = $("#mute");\n')
rep('const reduce =','const DBG = { hq: /hq/.test(location.hash), from: +(/from=([\\d.]+)/.exec(location.hash) || [0, 0])[1] };   // #from=55 starts 55 seconds in, for previewing\n  const reduce =')
rep('savedScroll = 0, snapCanvas = null, snapW = 0, loops = 0;','savedScroll = 0, loops = 0;')
cut('  /* ---------------- a snapshot of the top','  /* ---------------- tease',R('pagemut.js'))
rep('    const [ico, title, text, btns] = m;','    const [ico, title, text, btns] = m; sfxDialog(ico);')
cut('  function sfxKlaxon(','  function sfxRumble(','')
cut('  function sfxSwell(','  function sfxCrickets(','')
s=re.sub(r'  #corner[^\n]*\n','',s)
rep('<div id="corner">visitor no. 000417 &middot; location: everywhere</div>\n','')
rep(', corner = $("#corner")','')
cut('  function sfxDing(','  muteBtn.addEventListener',R('sound.js'))
rep('[55, 82.41, 110, 130.81, 164.81, 196]','[41.2, 55, 82.41, 110, 116.54, 164.81, 233.08]')
rep('pick([440, 523.25, 659.25, 783.99, 880, 1046.5, 1318.5])','pick([440, 466.16, 659.25, 698.46, 880, 932.33, 1318.5])')
rep('    if (P.active) drawPlanet(c, w, h);\n','')
rep('spc.style.display === "block" && glc.style.display !== "block"','spc.style.display === "block" && !J.live')
cut('  /* ---------------- the planet ---------------- */','  /* ---------------- tap to make',R('world.js')+'\n')
rep('  function tapBell(yf) {\n    const c = A.ctx; if (!c) return; const t = c.currentTime;',R('tapsnd.js'))
rep('    if (!running || e.target === muteBtn) return;\n    const t = (performance.now() - T0) / 1000;','    if (!running || e.target === muteBtn) return;\n    const t = (performance.now() - T0) / 1000; if (W.gl3) { if (canTap(t)) { if (X.hold) tapUp(); G.lastTap = t; tapDown(e, t); } return; }')
rep('  function renderTaps(dt) {','  window.addEventListener("pointermove", e => { if (X.hold && e.pointerId === X.hold.id) { X.hold.sx = e.clientX; X.hold.sy = e.clientY; } });\n  for (const n of ["pointerup", "pointercancel"]) window.addEventListener(n, tapUp);\n  function renderTaps(dt) {')
rep('if (t < 17) return;','if (t < 17 || t > earthAt + 13) return;')
cut('  /* ---------------- story ---------------- */','  /* ---------------- DOM fallback',R('main.js'))
i=s.index('  /* ---------------- main sequence');s=s[:i]+R('main2.js')
# colder palette in space
rep('makeNebula(["160,60,200", "60,90,220", "200,60,120"]), makeNebula(["40,160,180", "60,80,200", "120,60,200"]), makeNebula(["200,90,60", "160,50,140", "80,60,200"])','makeNebula(["70,70,150", "40,80,150", "120,50,80"]), makeNebula(["30,110,120", "40,70,140", "60,60,130"]), makeNebula(["110,50,50", "70,50,110", "40,70,120"])')
assert '\u2014' not in s
open('../site/index.html','w').write(s);print(len(s))
for k in ['zoomer','monSnap','snapCanvas','P.active','snapW','resetAll']: print(k,s.count(k))
