  /* =====================================================================================
     THE WORLD: one WebGL scene from orbit to the inside of the monitor.
     Built in small slices while the front page sits idle, so nothing is constructed mid-zoom.
     ===================================================================================== */
  const coarse = matchMedia("(pointer: coarse)").matches;
  const VIEW = { w: 0, h: 0, held: false, bar: 0 }, viewW = () => VIEW.held ? VIEW.w : innerWidth, viewH = () => VIEW.held ? VIEW.h : innerHeight;
  const W = { ok: false, ready: false, failed: false, tasks: [], pr: 1, slow: 0, cool: 0, fig: true, pageTex: null, lay: null };
  const HOUSE = { lat: 51.75, lon: -2.2 };
  const JT = { cloudIn: 12.0, cloudOut: 19.4, land: 15.6, cut: 36.7, end: 44 };
  const SCR = { SW: 440, SH: 330, w: .40, h: .30, x: -2, y: 1.12, z: -3.5 };
  const WIN = { x: -2, y: 1.5, w: 1.5, h: 1.25 };

  // monotone cubic keyframes: smooth, no overshoot, so the camera never wobbles between keys
  function track(keys) {
    const n = keys.length, m = new Array(n).fill(0), d = [];
    for (let i = 0; i < n - 1; i++) d[i] = (keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]);
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) continue;
      const h0 = keys[i][0] - keys[i - 1][0], h1 = keys[i + 1][0] - keys[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
    return t => {
      if (t <= keys[0][0]) return keys[0][1]; if (t >= keys[n - 1][0]) return keys[n - 1][1];
      let i = 0; while (t > keys[i + 1][0]) i++;
      const h = keys[i + 1][0] - keys[i][0], s = (t - keys[i][0]) / h, s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * keys[i][1] + (s3 - 2 * s2 + s) * h * m[i] + (3 * s2 - 2 * s3) * keys[i + 1][1] + (s3 - s2) * h * m[i + 1];
    };
  }
  const L = Math.log;
  // The approach to Earth is taken slowly: this many extra seconds are spent before the clouds, none after.
  const SLOW = 5, slowT = track([[0, 0], [4.2, 3.0], [10.8, 7.4], [17, 11.9], [19.5, 14.3], [20.5, 15.5]]);
  const tauOf = s => s <= 0 ? s : s >= 20.5 ? s - SLOW : slowT(s);
  const whenTau = x => { if (x <= 0 || x >= 15.5) return x <= 0 ? x : x + SLOW; let a = 0, b = 20.5; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; slowT(m) < x ? a = m : b = m; } return a; };
  const K = {
    alt: track([[0, L(420)], [3.5, L(16)], [6.5, L(3.6)], [9.5, L(1.5)], [12, L(.5)], [14.5, L(.05)], [16, L(.02)]]),
    lon: track([[0, 100], [3.5, 74], [6.5, 40], [9.5, 8], [12, HOUSE.lon]]),
    lat: track([[0, -6], [3.5, 6], [6.5, 26], [9.5, 46], [12, HOUSE.lat]])
  };
  function buildCam() {
    // final framing: the page fills the viewport exactly, pixel for pixel
    const lay = W.lay, zEnd = SCR.z + lay.dist, xEnd = lay.x, yEnd = lay.y;
    K.x = track([[15, 640], [19, 330], [22.5, 40], [25, 9], [27.2, 6], [29.5, 3.4], [32, .7], [34.5, -1.1], [36.7, -1.6], [38.6, -1.64], [41, -1.9], [43.2, xEnd], [JT.end, xEnd]]);
    K.y = track([[15, L(6200)], [19, L(1500)], [22.5, L(230)], [25, L(50)], [27.2, L(14)], [29.5, L(3.1)], [32, L(1.7)], [34.5, L(1.56)], [38.6, L(1.5)], [41, L(1.28)], [43.2, L(yEnd)], [JT.end, L(yEnd)]]);
    K.z = track([[15, -620], [19, -260], [22.5, 8], [25, 25], [27.2, 29], [29.5, 22.5], [32, 13], [34.5, 5.2], [36.7, 1.9], [38.6, -.25], [41, -2.25], [42.6, SCR.z + lay.dist + .22], [JT.end, zEnd]]);
    K.yaw = track([[15, .9], [19, .55], [22.5, .2], [25, .1], [29.5, .13], [32, .1], [34.5, .07], [36.7, .05], [38.6, .06], [41, .03], [43, 0], [JT.end, 0]]);
    K.pitch = track([[15, -90], [21, -90], [22.5, -87], [25, -64], [27.2, -23], [29.2, 6], [31, 9], [34.5, 1], [36.7, -1.5], [38.6, -4], [41, -6], [43, 0], [JT.end, 0]]);
    K.roll = track([[15, 0], [22, 0], [25, 3], [28, -2], [31, 0], [JT.end, 0]]);
  }

  const NOISE_GLSL = `
    float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`;

  /* ---------- small helpers ---------- */
  function cvs(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); return c; }
  function tex(c, rep) { const t = new THREE.CanvasTexture(c); t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; } return t; }
  function merge(list) {   // [geometry, Matrix4] pairs into one draw call
    let n = 0; const gs = list.map(([g, m]) => { let q = g.index ? g.toNonIndexed() : g.clone(); if (m) q.applyMatrix4(m); n += q.attributes.position.count; return q; });
    const P3 = new Float32Array(n * 3), N3 = new Float32Array(n * 3), U = new Float32Array(n * 2); let o = 0;
    for (const g of gs) { P3.set(g.attributes.position.array, o * 3); N3.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; g.dispose(); }
    const r = new THREE.BufferGeometry(); r.setAttribute("position", new THREE.BufferAttribute(P3, 3)); r.setAttribute("normal", new THREE.BufferAttribute(N3, 3)); r.setAttribute("uv", new THREE.BufferAttribute(U, 2));
    return r;
  }
  const M4 = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  const BX = (w, h, d, x, y, z, rx, ry, rz) => [new THREE.BoxGeometry(w, h, d), M4(x, y, z, rx, ry, rz)];
  const seeded = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* ---------- Earth: ray-traced sphere with NASA Blue Marble imagery ---------- */
  const QUAD_VS = `varying vec2 vN; void main(){ vN=position.xy; gl_Position=vec4(position.xy,0.,1.); }`;
  const EARTH_FS = `
    varying vec2 vN;
    uniform sampler2D tDay,tNight,tCloud,tTopo,tDayUK,tNightUK,tNoise;
    uniform vec2 uTan; uniform float uDist,uAlpha,uTime,uClose; uniform mat3 uRot; uniform vec3 uSun;
    const float PI=3.14159265;
    void main(){
      vec3 rd=normalize(vec3(vN*uTan,-1.)), ro=vec3(0.,0.,uDist);
      float b=-dot(ro,rd); vec3 q=ro+rd*b; float d2=dot(q,q), d=sqrt(d2);
      float px=uDist*uTan.y*.003;                       // about one pixel, for a clean limb
      vec3 nl=q/max(d,1e-4); float sunL=dot(uRot*nl,uSun);
      // outer atmosphere: thin blue shell with a longer sickly tail
      float hgt=max(d-1.,0.), lit=smoothstep(-.45,.5,sunL);
      vec3 air=vec3(.25,.5,1.)*exp(-hgt*26.)*(.10+1.1*lit)+vec3(.18,.42,.52)*exp(-hgt*7.)*(.035+.22*lit);
      if(b<0.) air*=0.;
      float disc=1.-smoothstep(1.-px,1.+px,d);
      vec3 col=vec3(0.);
      if(disc>0.){
        float t=b-sqrt(max(1.-d2,0.)); vec3 n=normalize(ro+rd*t), e=uRot*n;
        float u1=atan(e.x,e.z)/(2.*PI)+.5, u2=fract(u1+.5)-.5;      // two seams, use whichever is continuous here
        float lat=asin(clamp(e.y,-1.,1.)); vec2 uv=vec2(fwidth(u1)<=fwidth(u2)+1e-5?u1:u2, lat/PI+.5);
        vec3 day=texture2D(tDay,uv).rgb; float ng=texture2D(tNight,uv).r;
        vec2 ll=vec2((fract(uv.x)-.5)*360.,lat*180./PI), k=(ll-vec2(-22.5,33.75))/vec2(45.,33.75);
        vec2 ed=smoothstep(vec2(0.),vec2(.12),k)*smoothstep(vec2(0.),vec2(.12),1.-k); float uk=ed.x*ed.y;
        vec2 ks=clamp(k,.002,.998);
        day=mix(day,texture2D(tDayUK,ks).rgb,uk); ng=mix(ng,texture2D(tNightUK,ks).r,uk);
        float grain=texture2D(tNoise,ll*vec2(.35,.5)).b, g2=texture2D(tNoise,ll*vec2(1.7,2.3)).b;
        ng*=mix(1.,smoothstep(.2,.75,mix(grain,g2,.5))*1.9,uk*.8);
        float water=smoothstep(.02,.16,day.b-max(day.r,day.g)*1.02);
        // relief from the height map
        vec3 E=normalize(vec3(e.z,0.,-e.x)+1e-5), Nn=normalize(cross(e,E)); vec2 o=vec2(1./1024.,1./512.);
        float hx=texture2D(tTopo,uv+vec2(o.x,0.)).r-texture2D(tTopo,uv-vec2(o.x,0.)).r, hy=texture2D(tTopo,uv+vec2(0.,o.y)).r-texture2D(tTopo,uv-vec2(0.,o.y)).r;
        vec3 bn=normalize(e-(E*hx+Nn*hy)*2.6*(1.-water));
        // clouds: satellite layer, drifting, broken up with finer noise, with a cast shadow
        vec2 cu=uv+vec2(uTime*.0011,0.); vec2 w=(texture2D(tNoise,ll*.045).rg-.5)*.006; cu+=w;
        float cl=texture2D(tCloud,cu).r; float det=texture2D(tNoise,ll*vec2(.11,.16)).g*.6+grain*.4;
        cl=clamp(cl*(.72+.75*det),0.,1.); cl=max(cl,smoothstep(1.-uClose*1.15,1.35-uClose,det*.75+cl*.6));
        vec2 so=vec2(dot(uSun,E),dot(uSun,Nn))*.0035; float csh=texture2D(tCloud,cu+so).r;
        float s=dot(e,uSun), sb=dot(bn,uSun), dayK=smoothstep(-.12,.22,s);
        vec3 land=pow(day,vec3(1.12))*1.25; land=mix(land,vec3(.012,.05,.115)+day*.35,water);
        vec3 c=land*max(sb,0.)*1.25*(1.-csh*.55);
        vec3 V=uRot*(-rd), Hh=normalize(uSun+V); c+=vec3(1.,.86,.66)*pow(max(dot(e,Hh),0.),60.)*water*.75*dayK*(1.-cl);
        vec3 dusk=vec3(1.,.38,.16)*exp(-pow((s-.03)*8.,2.));
        c=mix(c,(vec3(.98)*max(s+.06,0.)*1.12+dusk*.32),cl*.92); c+=dusk*.05;
        // night side: cold moonlight and city lights
        float moon=.5+.5*dot(n,normalize(vec3(-.5,.55,.6)));
        vec3 nt=(day*vec3(.05,.085,.13)+vec3(.0,.003,.008))*moon; nt=mix(nt,vec3(.075,.10,.135)*moon*(.5+.8*det),cl*.85);
        nt+=vec3(1.,.66,.30)*(ng*1.5+ng*ng*1.6)*(1.-cl*.8);
        c=mix(nt,c,dayK);
        float fr=pow(1.-max(dot(n,-rd),0.),3.);
        c=mix(c,vec3(.28,.52,1.)*(.05+1.05*smoothstep(-.3,.5,s)),fr*.72);
        col=c;
      }
      vec3 o=mix(air,col,disc); float a=max(disc,clamp(max(air.r,max(air.g,air.b)),0.,1.));
      gl_FragColor=vec4(o*uAlpha,a*uAlpha);
    }`.replace("const float PI", NOISE_GLSL + "\nconst float PI");

  /* ---------- the cloud deck: seven sheets on an endless zoom, one texture fetch each plus one for light ---------- */
  const CLOUD_FS = `
    varying vec2 vN; uniform sampler2D tNoise; uniform vec2 uAsp; uniform float uZ,uCover,uBase,uFlash,uTime;
    void main(){
      vec2 p=vN*uAsp; float fz=fract(uZ), iz=floor(uZ);
      vec3 acc=vec3(.030,.042,.058)*uBase; float A=uBase;
      for(int i=0;i<7;i++){
        float fi=float(i), f=(fi+fz)/7., id=fi-iz;                    // f: 0 far below, 1 rushing past
        vec2 off=fract(vec2(id*.3719,id*.7283))*7.; float sc=exp2(1.7-f*5.2);
        float a0=id*1.7; vec2 q=mat2(cos(a0),sin(a0),-sin(a0),cos(a0))*p*sc*.42+off+uTime*.004;
        vec3 n=texture2D(tNoise,q).rgb; float m=texture2D(tNoise,q*.31+.37).r;
        vec3 n2=texture2D(tNoise,q*3.7+.21).rgb; float dn=n.r*.50+m*.36+n2.r*.17+n2.b*.05;
        float dl=texture2D(tNoise,q+vec2(-.03,.042)).r*.72+texture2D(tNoise,q*3.7+.21+vec2(-.05,.07)).r*.28; float dh=n.r*.72+n2.r*.28;
        float win=smoothstep(0.,.22,f)*(1.-smoothstep(.72,1.,f));
        float a=smoothstep(.80-uCover*.44,1.02-uCover*.44,dn)*win*.93;
        float l=clamp(.40+(dh-dl)*3.4+(dn-.5)*.9,0.,1.);
        vec3 c=mix(vec3(.030,.042,.060),vec3(.47,.55,.62),l*l*(.40+.60*f));
        c+=vec3(.75,.85,1.)*uFlash*(.25+l)*.6*smoothstep(.9,.0,length(p-vec2(.45,.2)));
        acc=mix(acc,c,a); A=a+A*(1.-a);
      }
      // keep the colour straight for blending over the ground
      gl_FragColor=vec4(acc,A);
    }`;

  function noiseTexture() {   // tiling fbm, three channels
    const N = 256, d = new Uint8Array(N * N * 4), chan = (seed, base, oct) => {
      const out = new Float32Array(N * N); let amp = .5, f = base, tot = 0; const r = seeded(seed);
      for (let o = 0; o < oct; o++, f *= 2, amp *= .5) {
        const g = new Float32Array(f * f); for (let i = 0; i < g.length; i++) g[i] = r(); tot += amp;
        for (let y = 0; y < N; y++) { const fy = y / N * f, y0 = fy | 0, y1 = (y0 + 1) % f; let v = fy - y0; v = v * v * (3 - 2 * v);
          for (let x = 0; x < N; x++) { const fx = x / N * f, x0 = fx | 0, x1 = (x0 + 1) % f; let u = fx - x0; u = u * u * (3 - 2 * u);
            out[y * N + x] += amp * ((g[y0 * f + x0] * (1 - u) + g[y0 * f + x1] * u) * (1 - v) + (g[y1 * f + x0] * (1 - u) + g[y1 * f + x1] * u) * v); } }
      }
      let lo = 9, hi = -9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return out.map(v => (v - lo) / (hi - lo));
    };
    const a = chan(11, 4, 6), b = chan(23, 6, 5), c = chan(37, 24, 3);
    for (let i = 0; i < N * N; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; }
    W.noiseData = d; const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }

  /* ---------- setup ---------- */
  const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const U = { fog: { value: 0 }, t: { value: 0 }, tau: { value: 0 }, lamp: { value: 1 }, mon: { value: 1 }, noise: { value: null } };
  const pixelCap = () => { const d = Math.min(window.devicePixelRatio || 1, 2); return Math.min(d, Math.sqrt(2.3e6 / (innerWidth * innerHeight))); };

  function worldInit() {
    if (W.ok || W.failed) return;
    try {
      if (!window.THREE) throw new Error("three.js did not load");
      const dpr = window.devicePixelRatio || 1;
      W.r = new THREE.WebGLRenderer({ canvas: wc, alpha: true, antialias: dpr < 2, powerPreference: "high-performance" });
      W.r.autoClear = false; W.r.setClearColor(0x000000, 0);
      W.r.shadowMap.enabled = true; W.r.shadowMap.type = matchMedia("(pointer: coarse)").matches ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; W.r.shadowMap.autoUpdate = false;
      W.scene = new THREE.Scene(); W.cam = new THREE.PerspectiveCamera(50, 1, .02, 100);
      W.scene.fog = new THREE.FogExp2(0x0b1218, .0001);
      W.fsCam = new THREE.Camera(); W.ok = true;
    } catch (e) { W.failed = true; console.warn("3D world unavailable:", e.message); return; }
    wc.addEventListener("webglcontextlost", e => { e.preventDefault(); W.lost = true; });
    wc.addEventListener("webglcontextrestored", () => { W.lost = false; W.r.shadowMap.needsUpdate = true; });
    layoutScreen();
    W.tasks = [taskNoise, taskFire, taskSpace, taskWarmFire, taskEarth, taskGround, taskTown, taskHouse, taskGarden, taskTrees, taskRoom, taskMonitor, taskSky, taskWarm];
    const pump = async () => {
      while (W.tasks.length) {
        if (started && !W.rush && !(running && performance.now() - T0 > 21000)) { await wait(120); continue; }     // never compete with the fire
        const f = W.tasks.shift(); try { await f(); } catch (e) { console.warn("world:", f.name, e); W.failed = true; return; }
        if (!W.rush) await wait(40);
      }
      W.ready = true;
    };
    W.building = pump();
  }
  function fsPass(fs, uniforms, blending) {
    const s = new THREE.Scene(), m = new THREE.ShaderMaterial(Object.assign({ vertexShader: QUAD_VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, transparent: true, extensions: { derivatives: true } }, blending));
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; s.add(q); return { s, u: uniforms, m };
  }
  const v3 = (lat, lon) => { const a = lat * Math.PI / 180, b = lon * Math.PI / 180; return new THREE.Vector3(Math.cos(a) * Math.sin(b), Math.sin(a), Math.cos(a) * Math.cos(b)); };

  async function taskEarth() {
    const names = ["day", "night", "cloud", "topo", "dayUK", "nightUK"], im = await Promise.all(names.map(n => loadImg(EARTH_IMG[n])));
    const T = {}; names.forEach((n, i) => { const t = new THREE.Texture(im[i]); t.wrapS = n.endsWith("UK") ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 4; t.format = THREE.RGBFormat; t.needsUpdate = true; T[n] = t; });
    W.dayTex = T.day;
    const val = v => ({ value: v });
    W.earth = fsPass(EARTH_FS, { tDay: val(T.day), tNight: val(T.night), tCloud: val(T.cloud), tTopo: val(T.topo), tDayUK: val(T.dayUK), tNightUK: val(T.nightUK), tNoise: U.noise,
      uTan: val(new THREE.Vector2()), uDist: val(300), uAlpha: val(0), uTime: U.t, uClose: val(0), uRot: val(new THREE.Matrix3()), uSun: val(v3(14, 122)) },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
    W.cloud = fsPass(CLOUD_FS, { tNoise: U.noise, uAsp: val(new THREE.Vector2()), uZ: val(0), uCover: val(0), uBase: val(0), uFlash: val(0), uTime: U.t },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  }

  /* =====================================================================================
     FIRE AND SPACE. The page is a real sheet that catches light at the button and burns
     outwards; the camera goes through the hole it leaves.
     ===================================================================================== */
  const FT = { ignite: 5.6, cross: 12.6, gone: 13.8 };
  function taskNoise() { U.noise.value = noiseTexture(); }
  function noiseAt(u, v, ch) {
    const d = W.noiseData, N = 256, x = u * N - .5, y = v * N - .5, x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, g = (i, j) => d[(((j % N) + N) % N * N + ((i % N) + N) % N) * 4 + ch] / 255;
    return lerp(lerp(g(x0, y0), g(x0 + 1, y0), fx), lerp(g(x0, y0 + 1), g(x0 + 1, y0 + 1), fx), fy);
  }
  // when each point of the page burns, in seconds. The same sum is done in the shaders.
  const BURN_GLSL = `uniform sampler2D tNoise; uniform float uT,uDmax,uAsp; uniform vec2 uBtn;
    float burnAt(vec2 p){ vec3 n=texture2D(tNoise,p*.21+.13).rgb; float d=distance(p,uBtn); return ${FT.ignite.toFixed(2)}+6.6*pow(d,.62)+((n.r-.5)*2.6+(n.g-.5)*1.2+(n.b-.5)*.34)*smoothstep(0.,.55,d); }`;
  const burnAt = (x, y) => { const f = W.fire.u, d = Math.hypot(x - f.uBtn.value.x, y - f.uBtn.value.y), s = ease(clamp(d / .55)), n = c => noiseAt(x * .21 + .13, y * .21 + .13, c) - .5; return FT.ignite + 6.6 * Math.pow(d, .62) + (n(0) * 2.6 + n(1) * 1.2 + n(2) * .34) * s; };

  function taskFire() {
    const u = { tNoise: U.noise, uT: { value: 0 }, uDmax: { value: 3 }, uAsp: { value: 1.6 }, uBtn: { value: new THREE.Vector2() }, uD: { value: 2.14 }, tPage: { value: null }, uSx: { value: 1 }, uMelt: { value: 0 }, uAlarm: { value: 0 } };
    const F = W.fire = { u, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(50, 1, .01, 60) };
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 150, 110), new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, extensions: { derivatives: true },
      vertexShader: `${BURN_GLSL} uniform float uD; varying vec2 vP,vU; varying vec3 vW;
        void main(){ vU=uv; vec2 p=position.xy*vec2(uAsp,1.); vP=p; float q=uT-burnAt(p);
          float soft=smoothstep(3.6,9.5,uT), c=smoothstep(-2.3,.1,q); vec3 w=vec3(p,0.);
          vec2 away=normalize(p-uBtn+1e-4);
          w.z+=soft*(sin(p.x*2.6+uT*1.1+p.y*1.7)*.035+sin(p.y*4.1-uT*1.7+p.x)*.020)+c*c*(.20+.07*sin(p.x*9.+p.y*7.+uT*2.));   // buckles, then curls up off the flame
          w.xy+=away*c*c*c*.012; w.xy*=1.-w.z/uD; vW=w;   // paper lifts straight towards the reader, so nothing slides on screen
          gl_Position=projectionMatrix*modelViewMatrix*vec4(w,1.); }`,
      fragmentShader: `${BURN_GLSL} varying vec2 vP,vU; varying vec3 vW; uniform sampler2D tPage; uniform float uMelt,uAlarm,uSx;
        void main(){
          vec3 fn=texture2D(tNoise,vP*1.9).rgb, ff=texture2D(tNoise,vP*5.3+.4).rgb; float q=uT-burnAt(vP)+(ff.b-.5)*.10; if(q>.05) discard;
          // ink runs before it burns
          float m=uMelt*smoothstep(.22,.95,distance(vP,uBtn)), x=vP.x;   // the ink holds still around the button
          vec2 uv=vec2(vU.x*uSx,1.-vU.y); float n=texture2D(tNoise,vec2(x*.35,.17)).r*.55+texture2D(tNoise,vec2(x*1.3,.41)).r*.45; n=pow(n,2.2);
          float drip=m*m*(.02+n*.85)*(.25+.75*uv.y); vec2 s=vec2(uv.x+(texture2D(tNoise,vec2(uv.y*.4-uT*.03,x*.3)).g-.5)*.05*m, uv.y-drip); s.x+=sin(uv.y*50.+uT*7.)*.0018*m; s=clamp(s,.001,.999);
          float ca=.004*m+.004*uAlarm; vec3 c=vec3(texture2D(tPage,vec2(s.x+ca,1.-s.y)).r,texture2D(tPage,vec2(s.x,1.-s.y)).g,texture2D(tPage,vec2(s.x-ca,1.-s.y)).b);
          float lum=dot(c,vec3(.299,.587,.114)); c=mix(c,vec3(lum*1.25,lum*.12,lum*.08),uAlarm*.6);
          // the room light goes; what is left is firelight
          vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); if(N.z<0.)N=-N; float soft=smoothstep(4.2,8.5,uT);
          float fl=.82+.18*sin(uT*13.+fn.r*6.)*sin(uT*7.7), heat=exp(min(q,0.)*.95)*smoothstep(${(FT.ignite - .4).toFixed(2)},${(FT.ignite + .8).toFixed(2)},uT);
          vec3 L=normalize(vec3(uBtn-vP,.55)); float df=mix(1.,.45+.75*max(dot(N,L),0.),soft);
          float tone=mix(1.,.30,soft); vec3 lit=vec3(tone,tone*.94,tone*.92)*mix(1.,.55+.5*N.z,soft)+vec3(1.45,.62,.20)*heat*fl*df;
          // toasting, char, cracks of ember, and the live edge
          float br=smoothstep(-2.1,-.65,q+(fn.r-.5)*.9), ch=smoothstep(-.95,-.22,q+(fn.b-.5)*.5);
          c=mix(c,c*vec3(.66,.40,.18),br*.92); c*=lit; c=mix(c,vec3(.022,.016,.014)*(.6+1.4*ff.r)+vec3(.05,.02,.008)*heat,ch);
          float vein=pow(1.-abs(ff.g*2.-1.),9.)*(.5+.5*sin(uT*5.+fn.g*30.)); c+=vec3(1.,.27,.04)*vein*ch*smoothstep(-.75,-.1,q)*1.3;
          c+=vec3(1.,.34,.05)*exp(min(q,0.)*9.)*1.25+vec3(1.,.82,.45)*exp(-pow((q-.01)/.045,2.))*1.7;
          gl_FragColor=vec4(c,1.); }` }));
    sheet.frustumCulled = false; sheet.renderOrder = 1; F.scene.add(sheet); F.sheet = sheet;
    // flames: every pixel looks down through moving air for burning paper beneath it
    F.flames = [[.12, 0, 1], [.22, .47, .8]].map(([z, seed, gain], i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: Object.assign({ uSeed: { value: seed }, uGain: { value: gain }, uZ: { value: z } }, u), transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: `varying vec2 vP; uniform float uAsp,uZ,uD; void main(){ vP=vec2(position.x*(uAsp+.35),position.y*1.5+.42); gl_Position=projectionMatrix*modelViewMatrix*vec4(vP*(1.-uZ/uD),uZ,1.); }`,
        fragmentShader: `${BURN_GLSL} varying vec2 vP; uniform float uSeed,uGain;
          void main(){
            vec2 a=vP*vec2(.80,.36)+vec2(uSeed,-uT*.36); vec3 n1=texture2D(tNoise,a).rgb; vec3 n2=texture2D(tNoise,vP*vec2(2.1,.86)+vec2(uSeed*2.,-uT*1.05)+(n1.rg-.5)*.22).rgb; vec3 n3=texture2D(tNoise,vP*vec2(4.6,1.9)+vec2(uSeed*5.,-uT*2.1)+(n2.rg-.5)*.20).rgb;
            float I=0., glow=0., smoke=0.;
            for(int i=0;i<13;i++){ float k=(float(i)+n2.b*.8)/13., s=k*k*.86;
              vec2 c=vP-vec2(((n1.r-.5)*1.25+(n2.g-.5)*.8+(n3.r-.5)*.25)*s,s); 
              float inb=smoothstep(uAsp+.02,uAsp-.10+n2.r*.08,abs(c.x))*smoothstep(1.02,.94,abs(c.y)); float q=uT-burnAt(c);
              float h=smoothstep(-.30,-.02,q)*(1.-smoothstep(.0,.20,q))*inb; I+=h*(1.-k*.62); glow+=h; }
            for(int i=0;i<4;i++){ float s=.55+float(i)*.36+n1.b*.2; vec2 c=vP-vec2((n1.r-.5)*1.5*s,s); float q=uT-burnAt(c); smoke+=smoothstep(-.8,0.,q)*(1.-smoothstep(.2,1.3,q))*step(abs(c.x),uAsp)*step(abs(c.y),1.)*(1.-float(i)*.2); }
            float tongue=n2.r*.50+n1.g*.22+n3.r*.28; float f=(1.-exp(-I*.55))*1.35*uGain-(1.-smoothstep(.18,.82,tongue))*1.12+.02; f*=smoothstep(0.,.6,I); f=max(f,0.);
            vec3 c=vec3(1.,.16,.015)*smoothstep(0.,.42,f)*.62+vec3(1.,.42,.05)*smoothstep(.16,.80,f)*.62+vec3(.95,.72,.34)*smoothstep(.55,1.15,f)*.70+vec3(.4,.5,.6)*smoothstep(1.0,1.4,f)*.4;
            c*=.72+.56*n3.g; c+=vec3(.06,.12,.42)*smoothstep(.0,.10,f)*(1.-smoothstep(.10,.30,f))*.30;
            c+=vec3(1.,.34,.07)*glow*.026;
            float sm=clamp(smoke*.34*smoothstep(.32,.75,n1.r*.6+n2.r*.4),0.,.62)*(1.-smoothstep(0.,.3,f));
            float al=clamp(smoothstep(.02,.5,f)*.72+sm,0.,1.); c+=vec3(.055,.040,.036)*sm+vec3(.30,.10,.03)*sm*min(glow*.15,1.);
            gl_FragColor=vec4(c,al); }` })); m.frustumCulled = false; m.renderOrder = 2 + i; F.scene.add(m); return m; });
    // embers and scraps, released as the front passes them
    const N = coarse ? 1100 : 2200, g = new THREE.BufferGeometry(); F.n = N; g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3)); const r = new Float32Array(N * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random(); g.setAttribute("aR", new THREE.BufferAttribute(r, 4));
    F.sparks = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: Object.assign({ uPx: { value: 400 } }, u), transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aR; uniform float uT,uPx; varying float vA,vK; void main(){ float life=1.1+aR.x*2.6, a=uT-position.z, k=a/life; vec3 p=vec3(position.xy,.06);
        float r=aR.y*6.28; p.x+=sin(a*2.3+r)*.10*a+sin(a*5.1+r*3.)*.035+(aR.z-.5)*.35*a; p.y+=a*(.28+.62*aR.z)+a*a*.06; p.z+=a*(aR.w*aR.w)*.95;
        vec4 mv=modelViewMatrix*vec4(p,1.); float big=step(.965,aR.x); vK=k; vA=k<0.||k>1.?0.:(1.-k)*smoothstep(0.,.05,k)*(.55+.45*sin(a*(20.+r*4.)+r)); gl_PointSize=min((.0095+.012*aR.w*aR.w+big*.016)*uPx/max(-mv.z,.06),46.); gl_Position=vA<=0.||mv.z>-.03?vec4(2.,2.,2.,1.):projectionMatrix*mv; }`,
      fragmentShader: `varying float vA,vK; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; vec3 c=mix(vec3(1.,.80,.42),vec3(1.,.22,.03),smoothstep(0.,.75,vK)); gl_FragColor=vec4(c*(exp(-r*16.)*1.9+exp(-r*3.5)*.30)*vA,1.); }` }));
    F.sparks.frustumCulled = false; F.sparks.renderOrder = 4; F.scene.add(F.sparks);
  }
  function lightFire(snap) {
    const F = W.fire, u = F.u, a = viewW() / viewH(), b = btnRect, bx = ((b.left + b.width / 2) / viewW() * 2 - 1) * a, by = 1 - (b.top + b.height / 2) / viewH() * 2;
    u.uAsp.value = a; u.uSx.value = viewW() / document.documentElement.clientWidth; u.uBtn.value.set(clamp(bx, -a, a), clamp(by, -1, 1)); u.uD.value = 1 / W.lay.tan; u.uDmax.value = Math.hypot(a + Math.abs(u.uBtn.value.x), 1 + Math.abs(u.uBtn.value.y));
    const t = new THREE.CanvasTexture(snap); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; u.tPage.value = t; W.r.initTexture(t);
    const p = F.sparks.geometry.attributes.position; for (let i = 0; i < F.n; i++) { const x = rand(-a, a), y = rand(-1, 1); p.setXYZ(i, x, y, burnAt(x, y) + rand(-.25, .55)); } p.needsUpdate = true; F.on = true;
  }
  function renderFire(t, melt, pulse) {
    const F = W.fire, u = F.u, c = F.cam, D = 1 / W.lay.tan, go = clamp((t - 8.6) / (FT.cross + .5 - 8.6)), k = ease(clamp((t - 8.6) / 3.9)), b = u.uBtn.value; u.uT.value = t; u.uMelt.value = melt * .62; u.uAlarm.value = pulse; W.fire.sparks.material.uniforms.uPx.value = viewH() * W.pr / W.lay.tan / 2;
    const amb = reduce ? 0 : sstep(3, 6, t) * (1 - sstep(8.6, 10, t) * .5) * .006;
    c.position.set(b.x * k + shakeX * .0022 + Math.sin(t * 1.3) * amb, b.y * k + shakeY * .0022 + Math.sin(t * 1.7) * amb, lerp(D, -1.0, Math.pow(go, 2.15))); c.rotation.z = reduce ? 0 : .10 * Math.pow(go, 2) + Math.sin(t * .8) * amb;
    const lit = t > FT.ignite - .8; F.flames.forEach(m => m.visible = lit); F.sparks.visible = lit;
    W.r.render(F.scene, c); if (t > FT.gone) { F.on = false; u.tPage.value.dispose(); u.tPage.value = null; VIEW.held = false; if (VIEW.w !== innerWidth || VIEW.h !== innerHeight) { layoutScreen(); sizeWorld(W.pr); } }
  }

  /* ---------- deep space ---------- */
  const X = { travel: 0, neb: 3.2, taps: [], links: 0, hold: null, pings: 0 };
  const NEB_FS = `varying vec2 vN; uniform sampler2D tNoise; uniform vec2 uAsp,uM; uniform float uZ,uWarp,uT,uB;
    ${NOISE_GLSL}
    float pts(vec2 p,float s,float th){ vec2 g=p*s,id=floor(g),f=fract(g)-.5; float h=h21(id); vec2 o=(vec2(h21(id+7.),h21(id+13.))-.5)*.7; float d=dot(f-o,f-o); return step(th,h)*exp(-d*(70.+h*90.))*(.45+.55*h21(id+3.))*(.8+.2*sin(uT*(1.+h*3.)+h*90.)); }
    void main(){
      vec2 p0=vN*uAsp, p=p0+uM*.05; float fz=fract(uZ), iz=floor(uZ);
      vec2 r=mat2(.82,-.57,.57,.82)*p; float lane=texture2D(tNoise,r*vec2(.16,.30)+.2).r, lane2=texture2D(tNoise,r*vec2(.42,.75)+.6).g;
      float band=exp(-pow((r.y+.10+(lane-.5)*.35)*2.3,2.));
      vec3 c=vec3(.006,.008,.018)+vec3(.20,.165,.205)*band*(.35+lane2)*(1.-smoothstep(.52,.80,lane)*.85);
      for(int i=0;i<6;i++){
        float fi=float(i), f=(fi+fz)/6., id=fi-iz; float a=id*2.1; vec2 off=fract(vec2(id*.4127,id*.7713))*5.; float sc=exp2(1.0-f*3.1);
        vec2 q=mat2(cos(a),sin(a),-sin(a),cos(a))*(p0+uM*(.02+.16*f))*sc*.26+off; vec3 w=texture2D(tNoise,q*.55+uT*.0008).rgb; vec3 n=texture2D(tNoise,q+(w.rg-.5)*.34).rgb; float hi=texture2D(tNoise,q*4.3+(w.gb-.5)*.5).r;
        float win=smoothstep(0.,.28,f)*(1.-smoothstep(.66,1.,f));
        float d=smoothstep(.46,.92,n.r*.74+hi*.26), core=smoothstep(.66,.98,n.r*.74+hi*.26);
        vec3 h=mix(vec3(.10,.17,.46),vec3(.05,.36,.42),smoothstep(.35,.65,w.g)); h=mix(h,vec3(.60,.16,.30),smoothstep(.54,.78,w.r)); 
        c*=1.-smoothstep(.55,.86,n.g*.7+hi*.3)*win*.62;                         // cold dust in front
        c+=(h*(d*.16+d*d*1.25)+mix(h,vec3(1.,.80,.66),.6)*core*core*1.05)*win; }
      vec2 sp=p*(1.+uWarp*.2); float st=pts(sp,17.,.55)*.30+pts(sp+3.1,41.,.60)*.36+pts(sp+7.7,88.,.62)*.34*(1.+band*1.6);
      c+=vec3(.86,.92,1.)*st*1.45*(1.-uWarp);
      c=mix(c,c*vec3(.7,.95,1.5)+vec3(.02,.05,.12)*exp(-dot(p0,p0)*1.4),uWarp); c+=vec3(.75,.88,1.)*exp(-dot(p0,p0)*9.)*uWarp*.20+vec3(.8,.92,1.)*exp(-dot(p0,p0)*160.)*uWarp*.5;
      gl_FragColor=vec4(c*uB,1.); }`;
  function taskSpace() {
    const G = W.sp = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(50, 1, .1, 900) }, val = v => ({ value: v }), R = seeded(2026);
    G.neb = fsPass(NEB_FS, { tNoise: U.noise, uAsp: val(new THREE.Vector2(1, 1)), uM: val(new THREE.Vector2()), uZ: val(3.2), uWarp: val(0), uT: val(0), uB: val(1) }, { blending: THREE.NoBlending });
    // stars you travel through: each one a quad that stretches into a streak with speed
    const N = coarse ? 2200 : 3800, g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    const P3 = new Float32Array(N * 3), C4 = new Float32Array(N * 4), T = [[1, .78, .58], [1, .90, .78], [1, 1, 1], [.80, .89, 1], [.62, .76, 1]];
    for (let i = 0; i < N; i++) { const r = 1.2 + Math.pow(R(), .62) * 62, a = R() * 6.283; P3.set([Math.cos(a) * r, Math.sin(a) * r, R() * 120], i * 3); const c = T[Math.floor(Math.pow(R(), .8) * 5)], m = R(); C4.set([...c, m < .035 ? 2.4 + R() * 1.6 : .55 + m * .75], i * 4); }
    g.setAttribute("aP", new THREE.InstancedBufferAttribute(P3, 3)); g.setAttribute("aC", new THREE.InstancedBufferAttribute(C4, 4)); g.instanceCount = N;
    G.su = { uTr: val(0), uLen: val(0), uAsp: val(1), uPx: val(.003), uT: val(0), uWarp: val(0), uPing: val([0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, -99))) };
    const stars = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: G.su, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aP; attribute vec4 aC; uniform float uTr,uLen,uAsp,uPx,uT,uWarp; uniform vec3 uPing[4]; varying vec2 vQ; varying vec4 vC; varying float vL;
        void main(){ float z=-mod(aP.z-uTr,120.)-.25; vec4 a=projectionMatrix*viewMatrix*vec4(aP.xy,z,1.), b=projectionMatrix*viewMatrix*vec4(aP.xy,z-uLen,1.);
          vec2 A0=a.xy/a.w, B0=b.xy/b.w; vec2 s=vec2(uAsp,1.); vec2 d=(A0-B0)*s; float l=length(d); vec2 dir=l>1e-5?d/l:vec2(1.,0.), nn=vec2(-dir.y,dir.x);
          float r=clamp(aC.w*.040/-z*6.,uPx*1.25,uPx*(6.+aC.w*5.)); float fade=smoothstep(120.,78.,-z)*smoothstep(.25,1.6,a.w)*step(.25,b.w); float tw=.80+.20*sin(uT*(1.5+aC.w)+aP.x*9.);
          float pg=0.; for(int i=0;i<4;i++){ float ag=uT-uPing[i].z; if(ag>0.&&ag<3.){ float q=distance(A0*s,uPing[i].xy)-ag*.95; pg+=exp(-q*q*160.)*(1.-ag/3.); } }
          r*=1.+pg*1.1; vec2 mid=mix(B0,A0,position.y); vec2 o=mid*s+nn*position.x*r+dir*(position.y*2.-1.)*r; vQ=vec2(position.x,(position.y*2.-1.)*(l*.5+r)/r); vL=l*.5/r; 
          float dim=mix(1.,clamp(9.*r/(l+r),.34,1.),uWarp); vC=vec4(mix(aC.rgb,vec3(.62,.80,1.),uWarp*.35),fade*tw*dim*(1.+pg*2.6)*min(1.,.45+aC.w*.45));
          gl_Position=fade<=0.?vec4(2.,2.,2.,1.):vec4(o/s,0.,1.); }`,
      fragmentShader: `varying vec2 vQ; varying vec4 vC; varying float vL; void main(){ float y=max(abs(vQ.y)-vL,0.); float r=vQ.x*vQ.x+y*y; float g=exp(-r*9.)*1.25+exp(-r*2.4)*.22; gl_FragColor=vec4(vC.rgb*g*vC.a,1.); }` }));
    stars.frustumCulled = false; stars.renderOrder = 3; G.scene.add(stars); G.stars = stars;
    // one spiral galaxy, made of stars rather than painted
    const M = coarse ? 9000 : 17000, gp = [], gc = []; for (let i = 0; i < M; i++) {
      const u = R(); let x, y, z, c, s; const n1 = (R() + R() + R() - 1.5) / 1.5;
      if (i < M * .24) { const r = Math.pow(R(), 1.7) * .95, a = R() * 6.283, b = Math.acos(R() * 2 - 1); x = Math.cos(a) * Math.sin(b) * r; z = Math.sin(a) * Math.sin(b) * r; y = Math.cos(b) * r * .52; c = [1, .78 + R() * .12, .52 + R() * .16]; s = .62; }
      else { const r = Math.min(4.4, .42 - Math.log(1 - R() * .985) * 1.12), free = R() < .34, arm = i % 2, spur = R() < .25 ? .75 : 0, w = n1 * (.30 + .05 * r), a = free ? R() * 6.283 : arm * Math.PI + spur + Math.log(r / .32) * 3.1 + w; x = Math.cos(a) * r; z = Math.sin(a) * r; y = n1 * .07 * (1 + .3 * r);
        const inn = Math.exp(-r * .75), pk = !free && Math.abs(w) < .16 && R() < .09; c = pk ? [1, .32, .50] : [.46 + inn * .70, .62 + inn * .26, 1 - inn * .30]; s = pk ? 1.5 : free ? .5 : .62 + R() * R() * 1.1; if (!free && w < -.13 && w > -.34) s *= .35; }
      gp.push(x, y, z); gc.push(c[0], c[1], c[2], s); }
    const gg = new THREE.BufferGeometry(); gg.setAttribute("position", new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute("aC", new THREE.Float32BufferAttribute(gc, 4));
    G.gu = { uPx: val(1), uA: val(0), uK: val(1) };
    G.gal = new THREE.Group(); G.galSpin = new THREE.Points(gg, new THREE.ShaderMaterial({ uniforms: G.gu, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aC; uniform float uPx,uA,uK; varying vec3 vC; void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); float s=aC.w*.055*uK/-mv.z; gl_PointSize=clamp(s,1.6*uPx,16.*uPx); vC=aC.rgb*uA*min(1.,.30+s/(5.*uPx)); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; gl_FragColor=vec4(vC*(exp(-r*4.5)*.34),1.); }` })); G.galSpin.frustumCulled = false;
    const glow = tex(cvs(256, 256, c => { const g = c.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, "rgba(255,240,214,1)"); g.addColorStop(.06, "rgba(255,216,160,.62)"); g.addColorStop(.22, "rgba(214,160,140,.17)"); g.addColorStop(.55, "rgba(90,110,190,.06)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }));
    G.core = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 7.6), new THREE.MeshBasicMaterial({ map: glow, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 })); G.core.rotation.x = -Math.PI / 2; G.core.frustumCulled = false; G.gal.add(G.core, G.galSpin); G.gal.rotation.set(.86, 0, -.36); G.gal.renderOrder = 1; G.scene.add(G.gal);
    // and a scatter of distant ones
    G.far = []; const sp = [makeGalaxy("spiral", "255,225,180", "150,180,255"), makeGalaxy("spiral", "255,210,170", "190,170,255"), makeGalaxy("ellip", "255,215,175", "255,215,175")];
    const st = sp.map(c => tex(c)); for (let i = 0; i < 13; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: st[i % 3], transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, opacity: 0 })); const a = R() * 6.283, r = 26 + R() * 62; m.userData = { x: Math.cos(a) * r, y: Math.sin(a) * r * .75, z: 130 + R() * 60, o: .35 + R() * .5 }; m.scale.setScalar(5 + R() * R() * 14); m.rotation.set(R() * 1.1, R() * 1.1, R() * 6); m.frustumCulled = false; G.far.push(m); G.scene.add(m); }
    taskTaps();
  }

  /* ---------- words made of dust ----------
     Each line fades up as ordinary crisp text, then thins out like breath, leaving a few fine grains. */
  const DUST = { gone: 3.1 };
  const DUST_ON = `float onset(vec2 q){ return texture2D(tNoise,q*.13+uSeed).r*.55+clamp(q.x/uSize.x,0.,1.)*.45; }`;
  function dropWord(l) { if (l.g) { l.g.tex.dispose(); l.g.quad.geometry.dispose(); l.g.quad.material.dispose(); l.g.pts.geometry.dispose(); l.g.pts.material.dispose(); l.g = null; } }
  function buildWord(l, n) {
    dropWord(l); const cs = getComputedStyle(l.el), fs = parseFloat(cs.fontSize), bits = [], rg = document.createRange(), tw = document.createTreeWalker(l.el, NodeFilter.SHOW_TEXT);
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; while (tw.nextNode()) for (const m of tw.currentNode.data.matchAll(/\S+/g)) { rg.setStart(tw.currentNode, m.index); rg.setEnd(tw.currentNode, m.index + m[0].length); const r = rg.getBoundingClientRect(); bits.push([m[0], r.left, r.top]); x0 = Math.min(x0, r.left); y0 = Math.min(y0, r.top); x1 = Math.max(x1, r.right); y1 = Math.max(y1, r.bottom); }
    const pad = fs * 1.6, w = x1 - x0 + pad * 2, h = y1 - y0 + pad * 2, k = Math.min(window.devicePixelRatio || 1, 2, 2048 / w); x0 -= pad; y0 -= pad;
    const cv = document.createElement("canvas"); cv.width = Math.ceil(w * k); cv.height = Math.ceil(h * k); const c = cv.getContext("2d", { willReadFrequently: true }); c.scale(k, k); c.fillStyle = "#fff"; c.font = `${cs.fontStyle} ${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    for (const [s, x, y] of bits) c.fillText(s, x - x0, y - y0 + (c.measureText(s).fontBoundingBoxAscent || fs * .9));
    const d = c.getImageData(0, 0, cv.width, cv.height).data, ink = []; for (let y = 0; y < cv.height; y += 2) for (let x = 0; x < cv.width; x += 2) if (d[(y * cv.width + x) * 4 + 3] > 110) ink.push(x / k, y / k);
    const t = new THREE.CanvasTexture(cv); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.format = THREE.RGBAFormat;
    const u = { tText: { value: t }, tNoise: U.noise, uIn: { value: -1 }, uOut: { value: -1 }, uA: { value: 0 }, uT: W.sp.su.uT, uBox: { value: new THREE.Vector4(x0, y0, w, h) }, uView: { value: new THREE.Vector2(viewW(), viewH()) }, uFs: { value: fs }, uSize: { value: new THREE.Vector2(w / fs, h / fs) }, uSeed: { value: .17 + n * .29 }, uPx: { value: W.pr } };
    const common = { uniforms: u, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial(Object.assign({
      vertexShader: `varying vec2 vQ; uniform vec4 uBox; uniform vec2 uView,uSize; void main(){ vec2 p=vec2(position.x*.5+.5,.5-position.y*.5); vQ=p*uSize; vec2 s=(uBox.xy+p*uBox.zw)/uView; gl_Position=vec4(s.x*2.-1.,1.-s.y*2.,0.,1.); }`,
      fragmentShader: `varying vec2 vQ; uniform sampler2D tText,tNoise; uniform float uIn,uOut,uA,uT,uSeed; uniform vec2 uSize;
        ${DUST_ON}
        void main(){ float o=onset(vQ); float e=0., g=uOut<0.?0.:clamp((uOut-o*.45)/1.7,0.,1.); g=g*g*(3.-2.*g); float l=g*.55;
          vec2 a=texture2D(tNoise,vQ*.17+vec2(uSeed,-uT*.016)).rg-.5, b=texture2D(tNoise,vQ*.52+vec2(-uT*.022,uSeed)).rg-.5; 
          vec2 flow=(a*.85+b*.16)*l*l+vec2(.10,-.16)*g*g; vec2 s=(vQ-flow)/uSize; s.y=1.-s.y; float inb=step(0.,s.x)*step(s.x,1.)*step(0.,s.y)*step(s.y,1.);
          float wisp=texture2D(tNoise,vQ*.9+b*.6+vec2(-uT*.03,uT*.02)).r; float m=texture2D(tText,s,l*3.0).a*inb; m*=mix(1.,smoothstep(.10,.80,wisp)*1.25,l);
          float al=m*pow(1.-g,1.25); float gl=texture2D(tText,s,4.6).a*inb*(1.-g)*(1.-e);
          vec3 c=mix(vec3(.933,.945,1.),mix(vec3(.45,.62,1.),vec3(.95,.55,.70),smoothstep(.35,.7,a.x+.5)),smoothstep(.04,.75,l));
          vec2 ed=smoothstep(vec2(0.),vec2(.7),vQ)*smoothstep(vec2(0.),vec2(.7),uSize-vQ); al*=ed.x*ed.y*uA; gl_FragColor=vec4(c*al+vec3(.42,.52,1.)*gl*.20*ed.x*ed.y*uA,al); }` }, common)));
    const N = Math.min(coarse ? 420 : 750, Math.round(ink.length / 8)), P = new Float32Array(N * 3), Q = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const j = Math.floor(Math.random() * ink.length / 2) * 2, qx = ink[j] / fs, qy = ink[j + 1] / fs; P[i * 3] = qx; P[i * 3 + 1] = qy; P[i * 3 + 2] = noiseAt(qx * .13 + u.uSeed.value, qy * .13 + u.uSeed.value, 0) * .55 + clamp(qx / u.uSize.value.x) * .45; for (let q = 0; q < 4; q++) Q[i * 4 + q] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aR", new THREE.BufferAttribute(Q, 4));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({}, common, { blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aR; uniform float uIn,uOut,uT,uFs,uPx; uniform vec4 uBox; uniform vec2 uView,uSize; varying vec3 vC; varying float vA;
        void main(){ vec2 p=position.xy; float o=position.z, ph=aR.x*6.283; vA=0.; vec2 c=p-uSize*.5;
          if(uOut>=0.){ float a=uOut-o*.45-.25-aR.w*.5, life=1.3+.9*aR.y, k=a/life; if(a>0.&&k<1.){ 
              vec2 sw=vec2(sin(p.y*1.7+a*1.5+ph*.35)+.5*sin(p.x*2.3-a*2.1+ph),cos(p.x*1.4-a*1.3+ph*.35)+.5*sin(p.y*3.1+a*1.9+ph)); p+=sw*.07*a+vec2(.10+.12*aR.z,-.14-.16*aR.x)*a*a*.6; vA=smoothstep(0.,.35,a)*pow(1.-k,1.5)*.62; } }
                    vA*=.65+.35*sin(uT*9.*aR.y+ph*5.); vec3 tint=aR.z<.45?vec3(.62,.76,1.):aR.z<.75?vec3(1.):aR.z<.9?vec3(1.,.68,.80):vec3(1.,.86,.62); vC=mix(vec3(.94,.95,1.),tint,.75);
          vec2 s=(uBox.xy+p*uFs)/uView; gl_PointSize=max(1.,(1.2+1.5*aR.y*aR.y)*uPx*clamp(uFs/56.,.55,1.3)); gl_Position=vA<=0.?vec4(2.,2.,2.,1.):vec4(s.x*2.-1.,1.-s.y*2.,0.,1.); }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; gl_FragColor=vec4(vC*vA*(exp(-r*3.)*1.35),1.); }` })));
    quad.frustumCulled = pts.frustumCulled = false; quad.renderOrder = 1; pts.renderOrder = 2; l.g = { tex: t, quad, pts, u, key: viewW() + "x" + viewH() };
  }
  function warmWords() {   // compile the shaders while the page is idle
    const el = document.createElement("div"); el.className = "line"; el.textContent = "."; story.appendChild(el); const l = { el }; buildWord(l, 0); W.sp.words = new THREE.Scene(); W.sp.words.add(l.g.quad, l.g.pts); offscreen(r => r.render(W.sp.words, W.fsCam)); W.sp.words.remove(l.g.quad, l.g.pts); dropWord(l); el.remove();
  }
  function renderWords(t) {
    const S2 = W.sp.words; let any = false;
    lines.forEach((l, i) => {
      const a = t - l.at, o = t - l.out, live = a > -.7 && o < DUST.gone; if (!live) { if (l.g) { S2.remove(l.g.quad, l.g.pts); dropWord(l); } return; }
      if (!l.g || (l.g.key !== viewW() + "x" + viewH() && o < 0)) { if (l.g) S2.remove(l.g.quad, l.g.pts); buildWord(l, i); S2.add(l.g.quad, l.g.pts); W.r.initTexture(l.g.tex); }
      if (a < 0) { l.g.quad.visible = l.g.pts.visible = false; return; }
      const u = l.g.u, still = o < 0; u.uIn.value = a; u.uOut.value = o >= 0 ? o : -1; u.uPx.value = W.pr; u.uA.value = o >= 0 ? sstep(0, .07, o) : 0; l.g.quad.visible = l.g.pts.visible = !still; any = any || !still;
    });
    if (any) W.r.render(S2, W.fsCam);
  }

  /* ---------- making a star ----------
     Press and gas falls in; hold and it gathers more; let go and it lights. Stars stay, and
     join up with their nearest neighbour. */
  const MAXT = 60;
  function taskTaps() {
    const G = W.sp; G.fade = { value: 1 }; G.taps = new THREE.Group(); G.scene.add(G.taps);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]);
    G.tP = new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 3), 3); G.tA = new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 4).fill(-99), 4); G.tC = new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 3), 3); for (const a of [G.tP, G.tA, G.tC]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aP", G.tP); g.setAttribute("aA", G.tA); g.setAttribute("aC", G.tC); g.instanceCount = MAXT;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uFade: G.fade, tNoise: U.noise, uT: G.su.uT }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aP,aC; attribute vec4 aA; uniform float uT; varying vec2 vQ; varying vec3 vC; varying float vB,vF,vS,vM; void main(){ vB=uT-aA.x; vF=uT-aA.y; vS=aA.w; vC=aC; vM=aA.z; float R=2.5*aA.z*mix(1.,.62,smoothstep(4.,9.,vF)); vQ=position.xy; vec4 mv=modelViewMatrix*vec4(aP,1.); mv.xy+=position.xy*R; gl_Position=aA.x<-90.?vec4(2.,2.,2.,1.):projectionMatrix*mv; vQ*=mix(1.,.62,smoothstep(4.,9.,vF)); }`,
      fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vB,vF,vS,vM; uniform sampler2D tNoise; uniform float uT,uFade;
        void main(){ vec2 p=vQ; float r=length(p); if(r>1.) discard; vec3 c=vec3(0.); float rim=1.-smoothstep(.62,1.,r); float lit=step(0.,vF);
          float fall=smoothstep(0.,.9,vB), off=1.-smoothstep(-.02,.25,vF);
          float sw=2.2*vB+1.5/(r+.16); vec2 q=mat2(cos(sw),sin(sw),-sin(sw),cos(sw))*p; 
          float n=texture2D(tNoise,q*(.34+.22*vB)+vS).r*.6+texture2D(tNoise,q*1.25+vS*3.+vB*.05).r*.4;
          // infall: a disc winding inwards
          float reach=mix(.95,.42,fall); float disc=smoothstep(.40,.80,n)*(1.-smoothstep(reach*.35,reach,r))*smoothstep(0.,.35,vB);
          c+=(mix(vC,vec3(1.,.86,.7),smoothstep(.35,.0,r)*.8)*disc*(.55+.9*exp(-r*5.))+vC*exp(-r*r*90.)*fall*1.3)*off;
          if(lit>.5){ float a=vF, fade=exp(-a*.55);
            c+=vec3(1.,.96,.9)*exp(-a*5.5)*(exp(-r*4.2)*2.6+.10);                                      // first light
            float R1=.86*(1.-exp(-a*1.45)); float w=.012+.05*a; float sh=exp(-pow((r-R1)/w,2.))*exp(-a*1.5); c+=mix(vC,vec3(1.),.35)*sh*(.55+.9*n);   // the shell it throws off
            float sw2=.9*a/(1.+a*.35)+2.2/(r+.3); vec2 q2=mat2(cos(sw2),sin(sw2),-sin(sw2),cos(sw2))*p; float neb=smoothstep(.36,.86,texture2D(tNoise,q2*.42+vS).r*.65+texture2D(tNoise,q2*1.5+vS).g*.35);
            c+=vC*neb*(.24+.75*fade)*exp(-r*r*(7.-2.5*exp(-a)))*(1.-exp(-a*4.));                       // and the nebula left behind
            float pu=1.+.10*sin(uT*2.1+vS*40.)+.04*sin(uT*7.3+vS*11.), up=1.-exp(-a*9.); vec2 e=abs(p);
            float core=exp(-r*r*2600.)*2.6+exp(-r*r*420.)*.8+exp(-r*15.)*.62;
            float sp=exp(-e.y*150.)*exp(-e.x*(8.5-3.*fade))+exp(-e.x*150.)*exp(-e.y*(8.5-3.*fade)); vec2 dg=abs(vec2(p.x+p.y,p.x-p.y))*.7071; sp+=.35*(exp(-dg.y*170.)*exp(-dg.x*17.)+exp(-dg.x*170.)*exp(-dg.y*17.));
            c+=(mix(vC,vec3(1.),.72)*core+mix(vC,vec3(1.),.45)*sp*.85)*pu*up; }
          gl_FragColor=vec4(c*rim*uFade*uFade,1.); }` })); m.frustumCulled = false; m.renderOrder = 6; G.taps.add(m);
    // threads between neighbours
    const l = new THREE.InstancedBufferGeometry(); l.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 0, 1, 0, 1, 1, 0], 3)); l.setIndex([0, 1, 2, 2, 1, 3]);
    G.l0 = new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 3), 3); G.l1 = new THREE.InstancedBufferAttribute(new Float32Array(MAXT * 3), 3); G.lT = new THREE.InstancedBufferAttribute(new Float32Array(MAXT).fill(-99), 1); l.setAttribute("a0", G.l0); l.setAttribute("a1", G.l1); l.setAttribute("aT", G.lT); l.instanceCount = MAXT;
    const lm = new THREE.Mesh(l, new THREE.ShaderMaterial({ uniforms: { uFade: G.fade, uT: G.su.uT, uAsp: G.su.uAsp, uPx: G.su.uPx }, side: THREE.DoubleSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 a0,a1; attribute float aT; uniform float uAsp,uPx; varying float vU,vV,vT; void main(){ vec4 a=projectionMatrix*modelViewMatrix*vec4(a0,1.), b=projectionMatrix*modelViewMatrix*vec4(a1,1.); vec2 s=vec2(uAsp,1.), d=normalize((b.xy/b.w-a.xy/a.w)*s+1e-5); vec2 o=mix(a.xy/a.w,b.xy/b.w,position.x)*s+vec2(-d.y,d.x)*position.y*uPx*2.2; vU=position.x; vV=position.y; vT=aT; gl_Position=aT<-90.?vec4(2.,2.,2.,1.):vec4(o/s,0.,1.); }`,
      fragmentShader: `varying float vU,vV,vT; uniform float uT,uFade; void main(){ float a=uT-vT; if(a<0.) discard; float h=a*1.15; float on=1.-smoothstep(h-.02,h,vU); float e=smoothstep(0.,.10,vU)*smoothstep(0.,.10,1.-vU); float run=exp(-pow((vU-h)*14.,2.)); float fl=fract(uT*.11+vT); float p=exp(-pow((vU-fl)*22.,2.))*.35*smoothstep(1.5,3.,a); gl_FragColor=vec4(vec3(.62,.78,1.)*exp(-vV*vV*3.5)*(on*.24*e+run*.9*e+p*e*on)*uFade*uFade,1.); }` })); lm.frustumCulled = false; lm.renderOrder = 5; G.taps.add(lm);
  }
  const TINT = [[.42, .62, 1], [.36, .86, .92], [.78, .52, 1], [1, .46, .60], [1, .70, .36], [.55, .72, 1]];
  const tapPos = (x, y) => { const c = W.sp.cam, v = new THREE.Vector3((x / innerWidth * 2 - 1) * W.lay.tan * c.aspect * 12, (1 - y / innerHeight * 2) * W.lay.tan * 12, -12).applyMatrix4(c.matrixWorld); return W.sp.taps.worldToLocal(v); };
  const canTap = t => t > 18.6 && t < earthAt - PLAY.jump;
  function resetTaps() { X.taps = []; X.links = 0; X.hold = null; const G = W.sp; if (!G) return; G.tA.array.fill(-99); G.tA.needsUpdate = true; G.lT.array.fill(-99); G.lT.needsUpdate = true; G.taps.position.set(0, 0, 0); X.rush = 0; G.su.uPing.value.forEach(p => p.z = -99); }
  function tapDown(e, t) {
    const i = X.taps.length % MAXT, p = tapPos(e.clientX, e.clientY), s = { i, p, born: t, lit: 1e6, size: .62, seed: Math.random(), tint: TINT[X.taps.length % TINT.length], sx: e.clientX, sy: e.clientY, id: e.pointerId, done: false }; X.taps.push(s); X.hold = s; writeTap(s); sfxGather(); 
  }
  function writeTap(s) { const G = W.sp; G.tP.setXYZ(s.i, s.p.x, s.p.y, s.p.z); G.tA.setXYZW(s.i, s.born, s.lit, s.size, s.seed); G.tC.setXYZ(s.i, ...s.tint); G.tP.needsUpdate = G.tA.needsUpdate = G.tC.needsUpdate = true; }
  function tapUp() { const s = X.hold; if (!s) return; X.hold = null; s.lit = Math.max((performance.now() - T0) / 1000 + .02, s.born + .75); writeTap(s); }
  function updateTaps(t, dt) {
    const G = W.sp; G.taps.position.z += dt * .045;
    if (X.hold) { const s = X.hold; s.size = Math.min(1.5, .62 + Math.max(0, t - s.born - .35) * .42); s.p = tapPos(s.sx, s.sy); writeTap(s); if (t - s.born > 4) tapUp(); }
    for (const s of X.taps) if (!s.done && t >= s.lit) {
      s.done = true; earthAt = Math.min(JS + PLAY.most, Math.max(earthAt + PLAY.perStar, s.lit + PLAY.settle)); const w = G.taps.localToWorld(s.p.clone()).project(G.cam); G.su.uPing.value[X.pings++ % 4].set(w.x * G.su.uAsp.value, w.y, t); tapBell(clamp((1 - w.y) / 2), s.size);
      let best = null, bd = 7.5; for (const o of X.taps) if (o !== s && o.done && t - o.lit < 60) { const d = o.p.distanceTo(s.p); if (d < bd && d > .3) { bd = d; best = o; } }
      if (best) { const k = X.links++ % MAXT; G.l0.setXYZ(k, best.p.x, best.p.y, best.p.z); G.l1.setXYZ(k, s.p.x, s.p.y, s.p.z); G.lT.setX(k, t + .25); G.l0.needsUpdate = G.l1.needsUpdate = G.lT.needsUpdate = true; }
    }
  }
  function sizeSpace() {
    const a = viewW() / viewH(), G = W.sp; if (!G) return; G.cam.aspect = a; G.su.uAsp.value = a; G.su.uPx.value = 1.15 / viewH() * Math.max(1, 1.3 / W.pr); G.gu.uPx.value = W.pr; W.fire.cam.aspect = a; W.fire.cam.fov = W.lay.fov; W.fire.cam.updateProjectionMatrix();
  }
  function renderSpaceGL(t, dt, tau) {
    const fade = skyFade(t), jt = sinceJump(t), rush = jt > 0 ? Math.pow(clamp(jt / 1.5), 2.4) : 0; if (X.hold && fade < 1) tapUp(); const G = W.sp, r = W.r, sp = S.speed, warp = clamp((sp - .06) / 1.5); S.mx += (S.tx - S.mx) * Math.min(1, dt * 1.5); S.my += (S.ty - S.my) * Math.min(1, dt * 1.5);
    X.travel += sp * 62 * dt; X.neb += dt * (.006 + sp * .95); const wide = reduce ? 1 : 1 + .75 * ease(warp), tan = W.lay.tan * wide, a = viewW() / viewH();
    const n = G.neb.u; n.uAsp.value.set(a * tan / .4663, tan / .4663); n.uM.value.set(S.mx, -S.my); n.uZ.value = X.neb; n.uWarp.value = warp; n.uT.value = t; n.uB.value = lerp(.55, 1, sstep(9, 14, t)) * lerp(1, .42, sstep(2.4, 5.4, jt));  G.fade.value = fade; r.render(G.neb.s, W.fsCam);
    G.cam.fov = Math.atan(tan) * 360 / Math.PI; G.cam.position.set(S.mx * .35, -S.my * .25, 0); G.cam.rotation.set(-S.my * .016, -S.mx * .022, reduce ? 0 : .10 * sstep(12, 15.4, t) * (1 - sstep(15.4, 20, t)) - (reduce ? 0 : .09 * sstep(0, 2.2, jt) * (1 - sstep(2.6, 6, jt)))); G.cam.updateProjectionMatrix(); G.cam.updateMatrixWorld();
    const u = G.su; u.uTr.value = X.travel; u.uLen.value = Math.min(26, .02 + sp * 62 * .20 * warp); u.uT.value = t; u.uWarp.value = warp;
    // the galaxy swims up out of the distance as we slow
    const ar = 1 - Math.pow(1 - clamp((t - 14.8) / 7.4), 4), gz = lerp(-420, -15.5, ar) + Math.max(0, t - 23) * .055 + rush * 9, port = a < 1; G.gal.visible = t > 14.8 && fade > 0; G.gal.position.set(port ? 1.7 : Math.min(6.4, a * W.lay.tan * 15.5 * .55), port ? 4.6 : 2.7, gz); G.gal.scale.setScalar(port ? .95 : 1.3); G.galSpin.rotation.y = t * .035; G.gu.uA.value = 1.7 * sstep(14.8, 18, t) * fade; G.core.material.opacity = .85 * sstep(14.8, 18, t) * fade; G.gu.uK.value = viewH() * W.pr / tan / 2 ; 
    const fz = lerp(620, 0, ar); G.far.forEach(m => { const d = m.userData; m.position.set(d.x, d.y, -d.z - fz + (t - 20) * .25); m.material.opacity = d.o * sstep(15, 20, t) * fade; });
    G.taps.visible = t > 18 && fade > 0; if (t > 18) { updateTaps(t, dt); G.taps.position.z += (rush - (X.rush || 0)) * 8.5; X.rush = rush; } r.render(G.scene, G.cam); if (t > 18) renderWords(t);
  }

  /* ---------- the ground, all the way to the horizon ---------- */
  const laneZ = x => 13.6 + Math.sin(x * .011) * Math.min(1, Math.abs(x) * .012) * 34;
  function taskGround() {
    W.outside = new THREE.Group(); W.scene.add(W.outside);
    const m = new THREE.MeshPhongMaterial({ color: 0xffffff, specular: 0x0a0d10, shininess: 6 });
    m.extensions = { derivatives: true };
    m.onBeforeCompile = s => {
      s.uniforms.tNoise = U.noise;
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vW;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvW=(modelMatrix*vec4(position,1.)).xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>
        varying vec3 vW; uniform sampler2D tNoise; ${NOISE_GLSL}
        vec2 h22(vec2 p){ return vec2(h21(p),h21(p+17.3)); }
        float laneZ(float x){ return 13.6+sin(x*.011)*min(1.,abs(x)*.012)*34.; }
        vec3 ground(vec2 p){
          float px=max(length(fwidth(p)),1e-4);
          // fields: a jittered patchwork with hedgerows
          vec2 g=p/150.+vec2(.5,.31), ip=floor(g), fp=fract(g); float d1=9.,d2=9.; vec2 id=vec2(0.);
          float near=1.-smoothstep(16.,36.,length(p-vec2(0.,2.)));
          if(near<.999)
          for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 o=vec2(float(i),float(j)); vec2 r=o+.12+.76*h22(ip+o)-fp; float d=max(abs(r.x),abs(r.y))*.6+length(r)*.4; if(d<d1){d2=d1;d1=d;id=ip+o;} else if(d<d2)d2=d; }
          float h=h21(id), h2=h21(id+3.1);
          vec3 c=mix(vec3(.10,.15,.10),vec3(.21,.20,.13),h); c=mix(c,vec3(.13,.18,.15),step(.7,h2)); c*=.75+.5*h21(id+9.);
          float a=h2*3.14; float fr=dot(p,vec2(cos(a),sin(a)))*1.05; c*=1.+.22*sin(fr*6.2831/5.)*(1.-smoothstep(.8,2.4,px))*step(.35,h);
          float big=texture2D(tNoise,p/900.).r, mid=texture2D(tNoise,p/130.).g, fine=texture2D(tNoise,p/14.).b;
          c*=.62+.75*mid;
          // built-up ground: gardens and yards, not fields
          float tn=(mid-.5)*620.+(big-.5)*300., town=max(1.-smoothstep(780.,1080.,distance(p,vec2(820.,-1050.))+tn),0.);
          vec3 yard=mix(vec3(.060,.075,.066),vec3(.125,.125,.115),texture2D(tNoise,p/46.).b)*(.7+.6*mid);
          float hedge=1.-smoothstep(.016,.034+px/150.,(d2-d1)+(fine-.5)*.012); c=mix(c,vec3(.022,.034,.028),hedge*.88);
          float wood=smoothstep(.60,.64,big+(mid-.5)*.10)*smoothstep(60.,120.,length(p)); c=mix(c,vec3(.018,.030,.026)*(.4+1.5*fine),wood);
          c=mix(c,yard*(.8+.5*fine),town);
          // the garden and the verge
          float gr=texture2D(tNoise,p/1.7).b*.6+texture2D(tNoise,p/.43).b*.4;
          vec3 lawn=mix(vec3(.055,.085,.05),vec3(.16,.19,.10),gr*(.4+.8*mid)); c=mix(c,lawn,near);
          float pa=1.-smoothstep(.52,.62,abs(p.x-1.7+sin(p.y*.8)*.07)+(gr-.5)*.22); pa*=step(0.,p.y)*step(p.y,11.4);
          vec2 st=vec2(p.x*1.6+floor(p.y*1.7)*.37,p.y*1.7); vec2 sf=abs(fract(st)-.5); float joint=smoothstep(.40,.47,max(sf.x,sf.y));
          c=mix(c,vec3(.27,.26,.24)*(.55+.6*h21(floor(st)))*(1.-joint*.7)*(.7+.5*gr),pa);
          float ld=abs(p.y-laneZ(p.x)); float ln=1.-smoothstep(1.9,2.2+px,ld+(gr-.5)*.5*near); 
          vec3 tar=vec3(.20,.21,.225)*(.75+.5*gr); tar*=1.-.35*smoothstep(.25,.0,abs(ld-.95))*near; c=mix(c,tar,ln*min(1.,4./px));
          return c;
        }`).replace("#include <map_fragment>", "diffuseColor.rgb=ground(vW.xz);");
    };
    const near = new THREE.PlaneGeometry(26000, 26000, 1, 1); near.rotateX(-Math.PI / 2);
    const g = new THREE.Mesh(near, m); g.receiveShadow = true; g.frustumCulled = false; W.outside.add(g);
    // moonlight
    const moon = W.moon = new THREE.DirectionalLight(0x9fc0dd, .85); W.moonDir = new THREE.Vector3(-.27, .50, -.82).normalize();
    moon.position.copy(W.moonDir).multiplyScalar(60); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 130 }); moon.shadow.bias = -.0012; moon.shadow.radius = 3;
    W.scene.add(moon, new THREE.HemisphereLight(0x4a6276, 0x141a18, .95));
    // light spilling out of the study window; the walls, frame, cat and occupant all cast real shadows into it
    const sp = W.spill = new THREE.SpotLight(0xffa85c, 2.6, 26, .62, .5, 1.3); sp.position.set(-2.35, 1.75, -3.3); sp.target.position.set(-1.9, .2, 6); sp.castShadow = true; sp.shadow.mapSize.set(1024, 1024);
    sp.shadow.camera.near = .3; sp.shadow.camera.far = 26; sp.shadow.bias = -.002; W.scene.add(sp, sp.target);
    const fill = new THREE.DirectionalLight(0x7d9bb4, .17); fill.position.set(-14, 9, 22); W.scene.add(fill);
    W.porch = new THREE.PointLight(0xffb066, .9, 7, 1.6); W.porch.position.set(2.55, 2.35, .5); W.scene.add(W.porch);
  }

  /* ---------- the town, sector by sector ---------- */
    const GLOW_VS = `attribute vec3 aCol; attribute float aS; uniform float uH,uPx,uFog; varying vec3 vC; varying float vA;
    void main(){ vec4 mv=modelViewMatrix*vec4(position,1.); float dist=max(-mv.z,.1), s=aS*uH*projectionMatrix[1][1]/dist; float mn=2.1*uPx;
      gl_PointSize=clamp(s,mn,110.*uPx); vA=min(1.,.35+.65*s/mn)*exp(-dist*uFog*.8); vC=aCol; gl_Position=projectionMatrix*mv; }`;
  const GLOW_FS = `varying vec3 vC; varying float vA; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.)discard; float g=exp(-r*5.)*.75+exp(-r*42.)*1.3; gl_FragColor=vec4(vC*g*vA,1.); }`;
  // Towns grown the way real ones are: main roads leave the centre and wander a little, side streets
  // leave them near right angles, and each stops at the first road it meets or ends as a cul-de-sac.
  function growTown(R, cx, cz, rad, b, rot) {
    const C = 90, cells = new Map(), segs = [], key = (i, j) => i * 4096 + j, ci = v => Math.floor(v / C) + 2048;
    const around = (x, z, r, f) => { for (let i = ci(x - r); i <= ci(x + r); i++) for (let j = ci(z - r); j <= ci(z + r); j++) { const c = cells.get(key(i, j)); if (c) for (const s of c) f(s); } };
    const dist = (s, x, z) => { const dx = s[2] - s[0], dz = s[3] - s[1], u = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1)); return [Math.hypot(x - s[0] - dx * u, z - s[1] - dz * u), s[0] + dx * u, s[1] + dz * u]; };
    const put = s => { segs.push(s); const seen = new Set(), n = Math.ceil(Math.hypot(s[2] - s[0], s[3] - s[1]) / 30); for (let k = 0; k <= n; k++) { const q = key(ci(lerp(s[0], s[2], k / n)), ci(lerp(s[1], s[3], k / n))); if (!seen.has(q)) { seen.add(q); if (!cells.has(q)) cells.set(q, []); cells.get(q).push(s); } } };
    const near = (x, z, r) => { let hit = false; around(x, z, r, s => { if (!hit && dist(s, x, z)[0] < r) hit = true; }); return hit; };
    const queue = [], arms = rad > 1000 ? 6 : 4 + (R() < .5 ? 1 : 0);
    for (let i = 0; i < arms; i++) queue.push({ x: cx, z: cz, a: rot + i / arms * 6.283 + (R() - .5) * .5, lv: 0, since: 60, side: R() < .5 ? 1 : -1, turn: 0, n: 0 });
    let guard = 0;
    while (queue.length && guard++ < 14000) {
      const q = queue.shift(), L0 = q.lv === 0 ? 52 : 40; if (q.lv === 0) q.turn = q.turn * .8 + (R() - .5) * .105; else if (q.lv === 1) q.turn = q.turn * .7 + (R() - .5) * .05; else if (R() < .06) q.turn = (R() - .5) * .30; else q.turn *= .5;
      const a = q.a + q.turn; let x = q.x + Math.cos(a) * L0, z = q.z + Math.sin(a) * L0, end = false; const r = Math.hypot(x - cx, z - cz) / rad;
      if (r > (q.lv ? .97 + R() * .1 : 1.5) || Math.hypot(x, z) < 210) continue;
      // stop at the first road in the way, or join one that is nearly in reach
      let bu = 2, hit = null, bad = false; around((q.x + x) / 2, (q.z + z) / 2, L0 + 46, s => {
        const ex = s[2] - s[0], ez = s[3] - s[1], fx = x - q.x, fz = z - q.z, den = fx * ez - fz * ex; if (Math.abs(den) > 1e-6) { const u = ((s[0] - q.x) * ez - (s[1] - q.z) * ex) / den, v = ((s[0] - q.x) * fz - (s[1] - q.z) * fx) / den; if (u > .06 && u < 1.45 && v > -.02 && v < 1.02 && u < bu) { bu = u; hit = [q.x + fx * u, q.z + fz * u]; } }
        if (q.lv && s !== q.from) { const pr = Math.abs((ex * fx + ez * fz) / (Math.hypot(ex, ez) * L0)); if (pr > .90) { const m = dist(s, lerp(q.x, x, .75), lerp(q.z, z, .75))[0]; if (m > 1 && m < b * (.36 + r * .16) && !(Math.hypot(s[2] - q.x, s[3] - q.z) < 2)) bad = true; } }
      });
      if (bad) continue; if (hit) { [x, z] = hit; end = true; }
      const s = [q.x, q.z, x, z, q.lv === 0, q.lv]; put(s); if (end && q.lv) continue; if (end && q.n > 2) continue;
      q.since += L0; const every = b * (q.lv === 0 ? .62 : q.lv === 1 ? .72 : .95) * (.62 + r * .75 + R() * .35);
      if (q.since > every && q.lv < 4 && R() > r * .20) { q.since = 0; const both = R() < (q.lv === 0 ? .62 : .42); for (const sd of both ? [1, -1] : [q.side]) queue.push({ x, z, a: a + sd * (1.5708 + (R() - .5) * .16), lv: q.lv === 0 && R() < .34 ? 1 : Math.min(4, q.lv + (q.lv === 0 ? 2 : 1)), since: R() * b * .5, side: sd, turn: 0, n: 0, from: s }); q.side *= -1; }
      if (q.lv >= 2 && R() < .012 + r * .06 + q.n * .006) continue; if (q.lv === 1 && q.n > 26) continue;
      queue.push(Object.assign(q, { x, z, a, n: q.n + 1, from: s }));
    }
    return { segs, near };
  }
  function taskTown() {
    const R = seeded(4117), pos = [], col = [], inf = [], road = [], rUv = [], homes = [];
    const towns = [[820, -1050, 1250, 105, .4], [-2700, 900, 620, 100, 1.1], [2900, 1500, 760, 105, .2], [-1700, -3100, 900, 110, .8], [3600, -2900, 1100, 115, 1.3], [-4200, -1500, 700, 110, .1], [300, 3900, 800, 110, .9]];
    const lamp = (x, y, z, c, s) => { pos.push(x, y, z); col.push(c[0], c[1], c[2]); inf.push(s); };
    const strip = (x1, z1, x2, z2, w) => { const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w, nz = dx / l * w, y = .6;
      [[x1 + nx, z1 + nz, 1], [x1 - nx, z1 - nz, -1], [x2 + nx, z2 + nz, 1], [x2 + nx, z2 + nz, 1], [x1 - nx, z1 - nz, -1], [x2 - nx, z2 - nz, -1]].forEach(v => { road.push(v[0], y, v[1]); rUv.push(v[2]); }); };
    towns.forEach(([cx, cz, rad, b, rot], ti) => {
      const net = growTown(R, cx, cz, rad, b, rot);
      for (const s of net.segs) {
        const [x1, z1, x2, z2, major] = s, l = Math.hypot(x2 - x1, z2 - z1); if (l < 6) continue; const dx = (x2 - x1) / l, dz = (z2 - z1) / l;
        strip(x1 - dx * 4, z1 - dz * 4, x2 + dx * 4, z2 + dz * 4, major ? 13 : 8.5);
        const gap = major ? 30 : 36, st = Math.max(1, Math.round(l / gap)); for (let k = 0; k < st; k++) { if (ti && k % 2) continue; const u = (k + .5) / st, sd = (k % 2 ? 1 : -1) * (major ? 5 : 3); lamp(lerp(x1, x2, u) - dz * sd, 7, lerp(z1, z2, u) + dx * sd, major ? [1, .74, .45] : [1, .56, .21], major ? 17 : 12); R(); }
        for (let d = 12; d < l - 6; d += 15 + R() * 5) for (const sd of [-1, 1]) {
          if (R() < .16) continue; const back = (major ? 17 : 13) + R() * 3, x = x1 + dx * d - dz * back * sd, z = z1 + dz * d + dx * back * sd; if (net.near(x, z, 10)) continue;
          if (ti === 0) homes.push([x, z, Math.atan2(-dz, dx), .74 + R() * .34]);
          if (R() < .17) lamp(x, 3, z, R() < .15 ? [.55, .75, 1] : [1, .80, .52], 4.5), R();
        }
      }
    });
    for (let i = 0; i < 46; i++) { const a = R() * 6.28, r = 160 + R() * 1500, x = Math.cos(a) * r, z = Math.sin(a) * r; lamp(x, 3, z, [1, .74, .44], 9); R(); homes.push([x + 4, z + 4, R() * 6, 1.3]); }
    W.stats = { lamps: inf.length, homes: homes.length, ms: 0 };
    lamp(-2, 1.6, 1.5, [1, .70, .36], 9);                      // number 41
    const gl = new THREE.BufferGeometry(); gl.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); gl.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 3)); gl.setAttribute("aS", new THREE.Float32BufferAttribute(inf, 1));
    const gm = new THREE.ShaderMaterial({ vertexShader: GLOW_VS, fragmentShader: GLOW_FS, uniforms: { uFog: U.fog, uH: { value: 500 }, uPx: { value: 1 } }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
    W.glow = new THREE.Points(gl, gm); W.glow.frustumCulled = false;
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(road, 3)); rg.setAttribute("aS", new THREE.Float32BufferAttribute(rUv, 1));
    const rm = new THREE.ShaderMaterial({ uniforms: { uFog: U.fog }, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute float aS; uniform float uFog; varying float vS,vO; void main(){ vS=aS; vec4 mv=modelViewMatrix*vec4(position,1.); vO=exp(-max(-mv.z,0.)*uFog*.8); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying float vS,vO; void main(){ float g=1.-abs(vS); gl_FragColor=vec4(vec3(1.,.50,.17)*g*g*.30*vO,1.); }` });
    W.roads = new THREE.Mesh(rg, rm); W.roads.frustumCulled = false;
    // little dark houses under the lamps
    const roofG = new THREE.CylinderGeometry(0, 5.6, 3.2, 4, 1); roofG.rotateY(Math.PI / 4); roofG.scale(1.35, 1, .95);
    const hg = merge([BX(9.6, 5, 6.6, 0, 2.5, 0), [roofG, M4(0, 6.6, 0)]]);
    const hm = new THREE.InstancedMesh(hg, new THREE.MeshLambertMaterial({ color: 0x4a4f58 }), homes.length); homes.forEach((h, i) => hm.setMatrixAt(i, M4(h[0], 0, h[1], 0, h[2], 0, h[3], h[3], h[3]))); hm.frustumCulled = false; W.homes = hm;
    W.outside.add(W.roads, hm, W.glow);
  }

  /* ---------- number 41 ---------- */
  function wallTex() {
    return tex(cvs(512, 512, (c, N) => {
      const R = seeded(7); c.fillStyle = "#2b2a2a"; c.fillRect(0, 0, N, N); let y = 0;
      while (y < N) { const h = Math.min(N - y, 22 + R() * 22); let x = -R() * 40; while (x < N) { const w = 36 + R() * 70, v = 82 + R() * 50; c.fillStyle = `rgb(${v * 1.06 | 0},${v | 0},${v * .9 | 0})`; for (const dx of [0, N]) c.fillRect(x + 2 - dx * (x + w > N ? 1 : 9), y + 2, w - 4, h - 4); c.fillRect(x + 2, y + 2, w - 4, h - 4); x += w; } y += h; }
      for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(${R() < .5 ? "0,0,0" : "190,190,170"},${R() * .14})`; c.fillRect(R() * N, R() * N, 1 + R() * 3, 1 + R() * 3); }
      for (let i = 0; i < 26; i++) { const x = R() * N, g = c.createLinearGradient(0, 0, 0, N); g.addColorStop(0, "rgba(8,12,8,.0)"); g.addColorStop(R(), "rgba(8,14,10,.26)"); g.addColorStop(1, "rgba(8,12,8,0)"); c.fillStyle = g; c.fillRect(x, 0, 6 + R() * 26, N); }
    }), true);
  }
  function roofTex() {
    return tex(cvs(512, 512, (c, N) => {
      const R = seeded(9); c.fillStyle = "#101216"; c.fillRect(0, 0, N, N);
      for (let r = 0; r < 16; r++) for (let i = -1; i < 17; i++) { const v = 50 + R() * 34, x = i * 32 + (r % 2) * 16; c.fillStyle = `rgb(${v | 0},${v * 1.04 | 0},${v * 1.12 | 0})`; c.fillRect(x + 1, r * 32 + 1, 30, 29 + R() * 2); c.fillStyle = "rgba(0,0,0,.42)"; c.fillRect(x, r * 32 + 27, 32, 5); if (R() < .16) { c.fillStyle = "rgba(70,92,58,.5)"; c.beginPath(); c.arc(x + R() * 30, r * 32 + 22, 3 + R() * 9, 0, 7); c.fill(); } }
    }), true);
  }
  const holeRect = (s, x, y, w, h) => { const p = new THREE.Path(); p.moveTo(x - w / 2, y - h / 2); p.lineTo(x - w / 2, y + h / 2); p.lineTo(x + w / 2, y + h / 2); p.lineTo(x + w / 2, y - h / 2); p.closePath(); s.holes.push(p); };
  const UP = [[-2, 3.95, 1.1, 1.25], [2.3, 3.95, 1.0, 1.2]], SIDE = [3.55, 1.6, .7, 1.1];
  function taskHouse() {
    const H = W.house = new THREE.Group(); W.outside.add(H);
    const wt = wallTex(); wt.repeat.set(.42, .42); const rt = roofTex(); rt.repeat.set(.36, .36);
    const stone = new THREE.MeshPhongMaterial({ map: wt, bumpMap: wt, bumpScale: .04, color: 0xc2c6cc, specular: 0x0c0f12, shininess: 8 });
    const slate = new THREE.MeshPhongMaterial({ map: rt, bumpMap: rt, bumpScale: .03, color: 0xc4ccd6, specular: 0x10161c, shininess: 14 });
    const trim = W.trim = new THREE.MeshPhongMaterial({ color: 0x7d7a72, specular: 0x111111 });
    const add = (g, m, c = true, r = true) => { const o = new THREE.Mesh(g, m); o.castShadow = c; o.receiveShadow = r; H.add(o); return o; };
    // front wall with a steep gable, and real holes for the windows and door
    const s = new THREE.Shape(); [[-4.6, 0], [4.6, 0], [4.6, 5.1], [-.35, 5.1], [-2, 7.35], [-3.65, 5.1], [-4.6, 5.1]].forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]));
    holeRect(s, WIN.x, WIN.y, WIN.w, WIN.h); UP.forEach(u => holeRect(s, ...u)); holeRect(s, ...SIDE); holeRect(s, 1.7, 1.08, 1.0, 2.14);
    const fg = new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: false }); fg.translate(0, 0, -.3); add(fg, stone);
    const g2 = new THREE.Shape(); [[0, 0], [7.6, 0], [7.6, 5.1], [3.8, 7.7], [0, 5.1]].forEach((p, i) => i ? g2.lineTo(p[0], p[1]) : g2.moveTo(p[0], p[1]));
    const sg = new THREE.ExtrudeGeometry(g2, { depth: .3, bevelEnabled: false });
    add(merge([[sg, M4(-4.3, 0, 0, 0, Math.PI / 2, 0).multiply(M4(0, 0, -.3))], [sg, M4(4.6, 0, 0, 0, Math.PI / 2, 0).multiply(M4(0, 0, -.3))], BX(9.2, 5.1, .3, 0, 2.55, -7.45)]), stone);
    add(merge([BX(1.0, 2.6, .8, 3.7, 7.6, -3.8), BX(1.16, .16, .96, 3.7, 8.9, -3.8), [new THREE.CylinderGeometry(.15, .18, .5, 8), M4(3.5, 9.2, -3.8)], [new THREE.CylinderGeometry(.15, .18, .5, 8), M4(3.92, 9.15, -3.8, 0, 0, .06)]]), stone);
    const slab = (w, l, m) => { const g = new THREE.BoxGeometry(w, .14, l), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i), -p.getZ(i)); g.applyMatrix4(m); return [g, null]; };
    const a = Math.atan2(2.6, 3.8), len = Math.hypot(2.6, 3.8) + .55, mid = len / 2 - .02;
    const main = [slab(9.9, len, M4(0, 7.78, -3.8, a, 0, 0).multiply(M4(0, 0, mid))), slab(9.9, len, M4(0, 7.78, -3.8, -a, 0, 0).multiply(M4(0, 0, -mid)))];
    const gw = 1.65, gh = 2.25, ga = Math.atan2(gh, gw), gl = Math.hypot(gw, gh) + .32;
    const gs = (sd) => { const g = new THREE.BoxGeometry(gl, .12, 3.9), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getZ(i), sd * -p.getX(i)); g.applyMatrix4(M4(-2, 7.42, -1.7, 0, 0, -sd * ga).multiply(M4(sd * gl / 2, 0, 0))); return [g, null]; };
    add(merge([...main, gs(1), gs(-1)]), slate);
    // frames, sills, door, gutter
    const fr = [], frame = (x, y, w, h, z, bars) => { const t = .07; fr.push(BX(w, t, .1, x, y + h / 2 - t / 2, z), BX(w, t, .1, x, y - h / 2 + t / 2, z), BX(t, h, .1, x - w / 2 + t / 2, y, z), BX(t, h, .1, x + w / 2 - t / 2, y, z), BX(w + .24, .09, .26, x, y - h / 2 - .04, z + .14)); if (bars) { fr.push(BX(.05, h, .07, x, y, z)); if (bars > 1) fr.push(BX(w, .04, .06, x, y + h * .12, z)); } };
    frame(WIN.x, WIN.y, WIN.w, WIN.h, -.13, 1); UP.forEach(u => frame(...u, -.13, 2)); frame(...SIDE, -.13, 2);
    fr.push(BX(9.7, .1, .12, 0, 4.98, .30), BX(.09, 5, .09, 4.45, 2.5, .08), BX(1.3, .14, .5, 1.7, .05, .25), BX(1.7, .08, .8, 1.7, 2.55, .35), BX(.06, .5, .06, 1.0, 2.35, .2, .7), BX(.06, .5, .06, 2.4, 2.35, .2, .7));
    add(merge(fr), trim);
    const dt = tex(cvs(256, 512, (c, w, h) => { c.fillStyle = "#1c2a22"; c.fillRect(0, 0, w, h); c.strokeStyle = "#0a100d"; c.lineWidth = 7; [[30, 40, 86, 180], [140, 40, 86, 180], [30, 270, 86, 200], [140, 270, 86, 200]].forEach(r => c.strokeRect(...r)); for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? "0,0,0" : "120,130,110"},.12)`; c.fillRect(Math.random() * w, Math.random() * h, 2, 12 * Math.random()); } c.fillStyle = "#c2a35e"; c.font = "bold 46px Georgia,serif"; c.textAlign = "center"; c.fillText("41", w / 2, 262); c.fillRect(214, 262, 14, 14); c.fillRect(96, 300, 64, 9); }));
    const door = add(new THREE.PlaneGeometry(1.0, 2.14), new THREE.MeshPhongMaterial({ map: dt, specular: 0x222222 })); door.position.set(1.7, 1.08, -.16);
    W.bulb = add(new THREE.SphereGeometry(.075, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false }), false, false); W.bulb.position.set(2.55, 2.3, .16);
    W.halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 7.4), new THREE.ShaderMaterial({ uniforms: { uA: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: QUAD_VS.replace("position.xy; gl_Position=vec4(position.xy,0.,1.)", "uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.)"),
      fragmentShader: `varying vec2 vN; uniform float uA; void main(){ float r=length(vN); float g=exp(-r*r*7.)*.30+exp(-r*3.2)*.16; gl_FragColor=vec4(vec3(1.,.55,.22)*g*uA*(1.-smoothstep(.75,1.,r)),1.); }` })); W.halo.position.set(WIN.x, WIN.y, .5); W.halo.renderOrder = 8; H.add(W.halo);
    // dark windows: glass that reflects the sky, with a void behind
    const glassFS = `varying vec2 vU; varying vec3 vP; uniform float uLit; uniform sampler2D tNoise; void main(){ vec3 v=normalize(vP-cameraPosition); float sky=smoothstep(-.35,.5,-v.y+.25); float n=texture2D(tNoise,vU*.35+vP.xy*.05).r; vec3 c=vec3(.03,.045,.06)*(.4+sky)*(.5+n); float a=.30+.25*n; gl_FragColor=vec4(c*a*2.,a*.55); }`;
    const glassM = new THREE.ShaderMaterial({ uniforms: { uLit: { value: 0 }, tNoise: U.noise }, vertexShader: `varying vec2 vU; varying vec3 vP; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: glassFS, transparent: true, depthWrite: false });
    const voidM = new THREE.MeshBasicMaterial({ color: 0x030405, fog: false });
    [...UP, SIDE].forEach(u => { const g = add(new THREE.PlaneGeometry(u[2], u[3]), glassM, false, false); g.position.set(u[0], u[1], -.11); const v = add(new THREE.PlaneGeometry(u[2] + .6, u[3] + .6), voidM, false, false); v.position.set(u[0], u[1], -.7); });
    // the last neighbourly light: a drawn curtain upstairs that switches off as you arrive
    const cur = tex(cvs(128, 160, (c, w, h) => { for (let x = 0; x < w; x++) { const f = .55 + .45 * Math.sin(x * .42 + Math.sin(x * .1) * 2); c.fillStyle = `rgb(${150 * f + 60 | 0},${84 * f + 26 | 0},${40 * f + 10 | 0})`; c.fillRect(x, 0, 1, h); } const g = c.createRadialGradient(w / 2, h * .35, 5, w / 2, h * .4, h * .7); g.addColorStop(0, "rgba(255,210,140,.5)"); g.addColorStop(1, "rgba(20,6,2,.55)"); c.fillStyle = g; c.fillRect(0, 0, w, h); }));
    W.curtain = add(new THREE.PlaneGeometry(1.0, 1.2), new THREE.MeshBasicMaterial({ map: cur, fog: false }), false, false); W.curtain.position.set(2.3, 3.95, -.2);
    // someone upstairs
    const dimM = new THREE.MeshBasicMaterial({ fog: false, map: tex(cvs(64, 80, (c, w, h) => { c.fillStyle = "#040608"; c.fillRect(0, 0, w, h); const g = c.createRadialGradient(w * .62, h * .36, 2, w * .55, h * .42, h * .62); g.addColorStop(0, "rgba(58,70,78,.62)"); g.addColorStop(.5, "rgba(36,45,52,.40)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, w, h); })) });
    const back = add(new THREE.PlaneGeometry(1.2, 1.4), dimM, false, false); back.position.set(-2, 3.95, -.55);
    const who = tex(cvs(160, 200, (c, w, h) => {
      const blob = (x, y, rx, ry, a = 1) => { c.save(); c.translate(x, y); c.scale(rx, ry); const g = c.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, `rgba(2,3,4,${a})`); g.addColorStop(.74, `rgba(2,3,4,${a * .96})`); g.addColorStop(1, "rgba(2,3,4,0)"); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1, 0, 7); c.fill(); c.restore(); };
      blob(80, 80, 21, 28); blob(80, 110, 13, 22); blob(80, 160, 45, 46); blob(80, 196, 42, 60); blob(46, 176, 15, 50); blob(114, 176, 15, 50);
    }));
    W.watcher = add(new THREE.PlaneGeometry(.98, 1.22), new THREE.MeshBasicMaterial({ map: who, transparent: true, opacity: 0, fog: false, depthWrite: false }), false, false); W.watcher.position.set(-2.06, 3.86, -.42);
  }

  /* ---------- garden, wall, gate, grass, mist ---------- */
  function taskGarden() {
    const G = W.outside, R = seeded(31), wt = wallTex(); wt.repeat.set(.6, .6);
    const stone = new THREE.MeshPhongMaterial({ map: wt, color: 0x9aa0a4, specular: 0x080a0c });
    const uvBox = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i)); return [g, M4(x, y, z)]; };
    const wall = new THREE.Mesh(merge([uvBox(10, .95, .38, -4.1, .47, 10.2), uvBox(7, .95, .38, 6.1, .47, 10.2), uvBox(.52, 1.4, .52, .72, .7, 10.2), uvBox(.52, 1.4, .52, 2.66, .7, 10.2)]), stone); wall.castShadow = wall.receiveShadow = true; G.add(wall);
    const iron = new THREE.MeshPhongMaterial({ color: 0x15181b, specular: 0x334450, shininess: 30 });
    const bars = [BX(1.4, .04, .04, .7, 1.0, 0), BX(1.4, .04, .04, .7, .22, 0)]; for (let i = 0; i < 9; i++) bars.push([new THREE.CylinderGeometry(.014, .014, 1.2, 5), M4(.06 + i * .16, .66, 0)], [new THREE.ConeGeometry(.032, .1, 5), M4(.06 + i * .16, 1.3, 0)]);
    W.gate = new THREE.Mesh(merge(bars), iron); W.gate.position.set(.98, 0, 10.2); W.gate.castShadow = true; G.add(W.gate);
    // telegraph pole, wires sagging to the house
    const pole = [[new THREE.CylinderGeometry(.09, .13, 7.4, 7), M4(-7.4, 3.7, 11.7)], BX(1.5, .1, .1, -7.4, 6.9, 11.7)];
    const wire = (a, b, sag) => { const pts = []; for (let i = 0; i <= 14; i++) { const u = i / 14; pts.push(new THREE.Vector3(lerp(a[0], b[0], u), lerp(a[1], b[1], u) - Math.sin(u * Math.PI) * sag, lerp(a[2], b[2], u))); } return [new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 18, .012, 3), null]; };
    pole.push(wire([-7.0, 6.95, 11.7], [-3.7, 5.0, .1], .7), wire([-7.8, 6.95, 11.7], [-42, 6.6, 15], 1.6), wire([-7.0, 6.95, 11.7], [-42, 6.6, 15.8], 1.7), wire([-6.8, 6.95, 11.7], [34, 6.8, 17], 1.8));
    const pm = new THREE.Mesh(merge(pole), new THREE.MeshLambertMaterial({ color: 0x1c1a18 })); pm.castShadow = true; G.add(pm);
    // overgrown grass
    const bl = new THREE.BufferGeometry(), bp = [], bn = []; for (let i = 0; i < 5; i++) { const a = i * 1.26 + .3, h = .16 + (i % 3) * .07, l = .06 + i * .012, c = Math.cos(a), s = Math.sin(a); bp.push(-s * .012, 0, c * .012, s * .012, 0, -c * .012, c * l, h, s * l); for (let k = 0; k < 3; k++) bn.push(0, 1, .2); }
    bl.setAttribute("position", new THREE.Float32BufferAttribute(bp, 3)); bl.setAttribute("normal", new THREE.Float32BufferAttribute(bn, 3));
    const gm = new THREE.MeshLambertMaterial({ color: 0x59684a, side: THREE.DoubleSide });
    gm.onBeforeCompile = s => { s.uniforms.uT = U.t; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT;").replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec4 o0=instanceMatrix*vec4(0.,0.,0.,1.); transformed.x+=sin(uT*1.3+o0.x*.8+o0.z*.5)*.16*position.y;\n#endif"); };
    const N = matchMedia("(pointer: coarse)").matches ? 2600 : 5200, gi = new THREE.InstancedMesh(bl, gm, N); let k = 0;
    while (k < N) { const x = -9 + R() * 18, z = .25 + R() * 10.6; if (Math.abs(x - 1.7) < .66 + R() * .2) continue; const s = .5 + R() * R() * 1.8; gi.setMatrixAt(k++, M4(x, 0, z, 0, R() * 6.28, 0, s, s, s)); }
    gi.receiveShadow = true; gi.frustumCulled = false; G.add(gi); W.grass = gi;
    // ground mist
    W.mist = [];
    [[.4, 10], [1.0, 15], [2.1, 22]].forEach(([y, s], i) => { const m = new THREE.ShaderMaterial({ uniforms: { tNoise: U.noise, uT: U.t, uA: { value: 0 }, uS: { value: s }, uK: { value: i } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vP; uniform sampler2D tNoise; uniform float uT,uA,uS,uK; void main(){ if(abs(vP.x)<4.6&&vP.z<.02&&vP.z>-7.6) discard; vec2 p=vP.xz/uS; float n=texture2D(tNoise,p*.5+vec2(uT*.006+uK*.3,uT*.003)).r*texture2D(tNoise,p*.23-vec2(uT*.004,uK*.7)).g; float d=distance(vP,cameraPosition); float r=length(vP.xz-vec2(0.,5.)); float warm=exp(-distance(vP.xz,vec2(-1.9,2.6))*.55); gl_FragColor=vec4(vec3(.23,.31,.36)+vec3(.50,.24,.06)*warm,smoothstep(.16,.62,n)*uA*smoothstep(.4,4.5,d)*(1.-smoothstep(20.,44.,r))); }` });
      const p = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), m); p.rotation.x = -Math.PI / 2; p.position.y = y; p.renderOrder = 5 + i; G.add(p); W.mist.push(p); });
  }

  /* ---------- bare trees ---------- */
  function treeGeo(seed, height) {
    const R = seeded(seed), out = [], up = new THREE.Vector3(0, 1, 0);
    const grow = (p, d, len, rad, depth) => {
      const q = p.clone().addScaledVector(d, len), g = new THREE.CylinderGeometry(rad * .68, rad, len, depth > 3 ? 7 : depth > 1 ? 4 : 3, 1, true);
      out.push([g, new THREE.Matrix4().compose(p.clone().lerp(q, .5), new THREE.Quaternion().setFromUnitVectors(up, d), new THREE.Vector3(1, 1, 1))]);
      if (!depth) return; const n = depth > 4 ? 2 : 2 + (R() < .55 ? 1 : 0);
      for (let i = 0; i < n; i++) { const nd = d.clone().add(new THREE.Vector3((R() - .5) * 1.75, (R() - .38) * .8, (R() - .5) * 1.75)).normalize(); grow(q, nd, len * (.66 + R() * .2), rad * (.54 + R() * .14), depth - 1); }
    };
    grow(new THREE.Vector3(0, -.1, 0), new THREE.Vector3((R() - .5) * .2, 1, (R() - .5) * .2).normalize(), height * .24, height * .034, 6); return merge(out);
  }
  function taskTrees() {
    const G = W.outside, bark = new THREE.MeshLambertMaterial({ color: 0x2b2a28 }), T = [treeGeo(5, 10.5), treeGeo(18, 9)];
    [[0, -7.6, 3.4, .4, 1], [1, 7.4, 5.6, 2.2, .92], [1, -9.5, -6, 1, 1.15], [0, 8.8, -5, 3, .95], [0, -13, 16.8, 4, .8], [1, 12, 17.4, 5, .85], [0, 21, 5, .9, 1.1], [1, -20, 2, 2.9, 1.2], [1, -16, -17, 3.3, 1.2], [0, 14, -19, 5.3, 1.25], [0, 2, -17, 1.9, 1.05], [1, 27, -9, 1.2, 1.2], [0, -29, -8, .2, 1.3]].forEach(([k, x, z, ry, s]) => { const m = new THREE.Mesh(T[k], bark); m.position.set(x, 0, z); m.rotation.y = ry; m.scale.setScalar(s); m.castShadow = Math.hypot(x, z) < 24; G.add(m); });
    // rounded crowns and hedges, for the view from above and the shapes in the mist
    const R = seeded(77), ico = new THREE.IcosahedronGeometry(1, 2), p = ico.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = .82 + .3 * Math.abs(Math.sin(x * 5.1 + z * 3.3) * Math.cos(y * 4.7 - x * 2)); p.setXYZ(i, x * f, y * f, z * f); } ico.computeVertexNormals();
    const L2 = []; for (let i = 0; i < 700; i++) { const a = R() * 6.28, r = 46 + Math.pow(R(), 1.5) * 720, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(z - laneZ(x)) < 7) continue; const s = 2.2 + R() * 3.6; L2.push([x, s * .8, z, s, s * (.9 + R() * .5)]); }
    for (let x = -300; x < 300; x += 2.3) for (const sd of [-3.6, 3.7]) { if (sd < 0 && Math.abs(x) < 13) continue; if (R() < .06) continue; const s = .8 + R() * .7; L2.push([x + R(), .55, laneZ(x) + sd * (1 + R() * .12), s * 1.3, s]); }
    for (let z = -13; z < 10; z += 1.0) for (const sd of [-1, 1]) L2.push([sd * (10.4 + R() * .3), .7, z, .95, 1.0 + R() * .5]);
    for (let x = -10; x < 11; x += 1.1) L2.push([x, .8, -13 + R() * .4, 1, 1.2 + R() * .4]);
    for (const b of [[-4.2, .7], [-3.6, .55], [3.0, .6], [4.3, .85]]) L2.push([b[0], b[1] * .5, .95, b[1], b[1]]);
    const im = new THREE.InstancedMesh(ico, new THREE.MeshLambertMaterial({ color: 0x27332b }), L2.length); L2.forEach((v, i) => im.setMatrixAt(i, M4(v[0], v[1], v[2], 0, R() * 6, 0, v[3], v[4], v[3]))); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; G.add(im);
  }

  /* ---------- the study: lit by a desk lamp and the glow of a monitor ---------- */
  const ROOM_VS = `varying vec3 vP,vNn; varying vec2 vU; void main(){ vU=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vNn=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
  const ROOM_FS = `varying vec3 vP,vNn; varying vec2 vU; uniform vec3 uCol; uniform sampler2D tMap; uniform vec2 uRep; uniform float uMap,uLamp,uMon,uGloss,uFade,uGain;
    void main(){ vec3 n=normalize(vNn); if(!gl_FrontFacing) n=-n; vec3 c=uCol; if(uMap>.5) c*=texture2D(tMap,vU*uRep).rgb;
      vec3 l=vec3(-2.62,1.36,-3.42)-vP; float d=length(l); l/=d; float shade=mix(1.,smoothstep(-.1,.55,l.y),.72);
      float a=max(dot(n,l)*.8+.2,0.)*shade/(1.+2.1*d*d);
      vec3 m=vec3(-2.,1.12,-3.42)-vP; float e=length(m); m/=e; float cone=smoothstep(-.15,.7,-m.z); float b=max(dot(n,m)*.85+.15,0.)*cone/(.35+2.6*e*e);
      vec3 V=normalize(cameraPosition-vP); float sp=pow(max(dot(reflect(-l,n),V),0.),28.)*uGloss*uLamp/(1.+d*d*2.)+pow(max(dot(reflect(-m,n),V),0.),18.)*uGloss*uMon*cone/(1.+e*e*3.);
      vec3 q=min(vec3(vP.x+3.9,2.55-vP.y,vP.z+4.2),vec3(-.1-vP.x,vP.y,9.)); float ao=mix(.42,1.,smoothstep(0.,.55,min(min(q.x,q.y),q.z)+.05));
      vec3 o=c*(vec3(1.,.60,.27)*a*3.6*uLamp+vec3(.55,.74,.82)*b*1.5*uMon+vec3(.030,.024,.020)*(.35+uLamp))*ao+vec3(1.,.8,.55)*sp*.6;
      gl_FragColor=vec4(o*uFade*uGain,1.); }`;
  const roomU = { uLamp: { value: 1 }, uMon: { value: 1 }, uFade: { value: 1 }, uGain: { value: 1.5 } };
  function rm(col, map, rep, gloss) { const c = new THREE.Color(col); return new THREE.ShaderMaterial({ vertexShader: ROOM_VS, fragmentShader: ROOM_FS, side: THREE.DoubleSide, uniforms: Object.assign({ uCol: { value: new THREE.Vector3(c.r, c.g, c.b) }, tMap: { value: map || null }, uMap: { value: map ? 1 : 0 }, uRep: { value: new THREE.Vector2(...(rep || [1, 1])) }, uGloss: { value: gloss || 0 } }, roomU) }); }
  function taskRoom() {
    const G = W.room = new THREE.Group(); W.scene.add(G); const R = seeded(63);
    const add = (list, m, cast) => { const o = new THREE.Mesh(merge(list), m); o.castShadow = !!cast; G.add(o); return o; };
    const PL = (w, h, x, y, z, rx = 0, ry = 0) => [new THREE.PlaneGeometry(w, h), M4(x, y, z, rx, ry, 0)];
    const paper = tex(cvs(512, 512, (c, N) => { c.fillStyle = "#6f7560"; c.fillRect(0, 0, N, N); for (let x = 0; x < N; x += 64) { c.fillStyle = "rgba(30,34,24,.35)"; c.fillRect(x, 0, 3, N); c.fillStyle = "rgba(190,186,150,.10)"; c.fillRect(x + 30, 0, 6, N); for (let y = (x / 64 % 2) * 32; y < N; y += 64) { c.fillStyle = "rgba(38,30,22,.5)"; c.save(); c.translate(x + 33, y + 32); for (let k = 0; k < 6; k++) { c.rotate(1.047); c.beginPath(); c.ellipse(0, 8, 3, 7, 0, 0, 7); c.fill(); } c.restore(); } } for (let i = 0; i < 9; i++) { const x = R() * N, y = R() * N * .5, r = 40 + R() * 110, g = c.createRadialGradient(x, y, r * .3, x, y, r); g.addColorStop(0, "rgba(30,20,8,.16)"); g.addColorStop(.85, "rgba(28,16,6,.36)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, N, N); } }), true);
    const plank = tex(cvs(512, 512, (c, N) => { for (let i = 0; i < 8; i++) { const v = 62 + R() * 30; c.fillStyle = `rgb(${v * 1.25 | 0},${v * .85 | 0},${v * .56 | 0})`; c.fillRect(i * 64, 0, 63, N); for (let k = 0; k < 60; k++) { c.fillStyle = `rgba(20,10,4,${R() * .28})`; c.fillRect(i * 64 + R() * 62, R() * N, 1, 40 + R() * 160); } } }), true);
    const wood = tex(cvs(512, 128, (c, w, h) => { c.fillStyle = "#6d472b"; c.fillRect(0, 0, w, h); for (let k = 0; k < 260; k++) { c.fillStyle = `rgba(${R() < .5 ? "30,14,6" : "170,116,70"},${R() * .22})`; c.fillRect(R() * w, R() * h, 60 + R() * 200, 1); } }), true);
    add([PL(3.8, 2.6, -2, 1.3, -4.2)], rm(0xffffff, paper, [3.2, 2.2])); add([PL(4.2, 2.6, -3.9, 1.3, -2.2, 0, Math.PI / 2), PL(4.2, 2.6, -.1, 1.3, -2.2, 0, -Math.PI / 2)], rm(0xe8e8e8, paper, [3.5, 2.2]));
    add([PL(3.8, 4.2, -2, .025, -2.2, -Math.PI / 2)], rm(0xffffff, plank, [2.4, 2.6], .25)); add([PL(3.8, 4.2, -2, 2.6, -2.2, Math.PI / 2)], rm(0x8b8674));
    add([BX(3.8, .16, .03, -2, .08, -4.18), BX(.03, .16, 4.2, -3.88, .08, -2.1), BX(.03, .16, 4.2, -.12, .08, -2.1), BX(3.8, .05, .03, -2, 1.95, -4.18)], rm(0x3b2c20, null, null, .2));
    add([BX(1.9, .045, 1.08, -2, .74, -3.63), BX(.5, .5, .94, -2.68, .47, -3.66), BX(.06, .72, .94, -1.1, .36, -3.66), BX(1.9, .1, .03, -2, .67, -3.12)], rm(0xffffff, wood, [2, 1], .35), true);
    // lamp
    const sh = new THREE.CylinderGeometry(.05, .13, .14, 18, 1, true); add([[sh, M4(-2.66, 1.44, -3.5, 0, 0, -.22)], [new THREE.CylinderGeometry(.009, .009, .62, 6), M4(-2.76, 1.10, -3.62, .15, 0, -.18)], [new THREE.CylinderGeometry(.09, .1, .025, 16), M4(-2.8, .775, -3.66)]], rm(0x33463c, null, null, .8), true);
    W.lampBulb = new THREE.Mesh(new THREE.SphereGeometry(.04, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffdca0, fog: false })); W.lampBulb.position.set(-2.65, 1.39, -3.5); G.add(W.lampBulb);
    // things people keep
    add([BX(.9, .03, .2, -.72, 1.72, -4.08), BX(.9, .03, .2, -.72, 1.32, -4.08)], rm(0xffffff, wood, [1, 1], .2));
    const bk = [[], [], [], []]; for (const y of [1.34, 1.74]) { let x = -1.14; while (x < -.36) { const w = .022 + R() * .035, h = .19 + R() * .1; if (R() > .1) bk[Math.floor(R() * 4)].push(BX(w, h, .14, x + w / 2, y + h / 2, -4.07, 0, 0, R() < .1 ? .12 : 0)); x += w + .003; } }
    [0x5b1f1a, 0x25364a, 0x4a4526, 0x2d3a2c].forEach((c, i) => bk[i].length && add(bk[i], rm(c)));
    const post = W.dayTex.clone(); post.needsUpdate = true; const pg = add([PL(.78, .44, -3.16, 1.62, -4.17)], rm(0xc9c9b8, post, [1, 1])); void pg;
    add([BX(.84, .02, .02, -3.16, 1.85, -4.17), BX(.84, .02, .02, -3.16, 1.39, -4.17), BX(.02, .48, .02, -3.57, 1.62, -4.17), BX(.02, .48, .02, -2.75, 1.62, -4.17)], rm(0x1a130c));
    const ck = tex(cvs(256, 256, c => { c.fillStyle = "#cfc7ae"; c.fillRect(0, 0, 256, 256); c.translate(128, 128); c.strokeStyle = c.fillStyle = "#1a1612"; for (let i = 0; i < 12; i++) { c.save(); c.rotate(i * Math.PI / 6); c.fillRect(-4, -112, 8, 22); c.restore(); } const hand = (a, l, w) => { c.save(); c.rotate(a); c.fillRect(-w / 2, -l, w, l + 12); c.restore(); }; hand((9 + 41 / 60) * Math.PI / 6, 58, 10); hand(41 * Math.PI / 30, 92, 6); }));
    add([[new THREE.CircleGeometry(.15, 28), M4(-1.55, 2.12, -4.165)]], rm(0xffffff, ck)); add([[new THREE.TorusGeometry(.155, .016, 8, 30), M4(-1.55, 2.12, -4.16)]], rm(0x2a1c10, null, null, .5));
    // a mug, a stack of old Bulletins, a great many paperclips
    add([[new THREE.CylinderGeometry(.04, .036, .095, 18), M4(-1.42, .81, -3.55)], [new THREE.TorusGeometry(.028, .007, 6, 14), M4(-1.38, .81, -3.55)]], rm(0x7a1d1a, null, null, .8), true);
    const news = []; for (let i = 0; i < 14; i++) news.push(BX(.3, .012, .22, -1.24 + (R() - .5) * .03, .772 + i * .0125, -3.92, 0, (R() - .5) * .2, 0)); add(news, rm(0x9a9684));
    const clips = []; for (let i = 0; i < 46; i++) clips.push([new THREE.TorusGeometry(.008, .0012, 3, 7), M4(-1.62 + R() * .42, .765, -3.36 + (R() - .5) * .26, 1.57, 0, R() * 6, 1, 2, 1)]); add(clips, rm(0xa8b0b4, null, null, 1));
    // curtains
    const cu = (x0, x1) => { const g = new THREE.PlaneGeometry(x1 - x0, 1.75, 26, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 62) * .028 + Math.sin(p.getX(i) * 23) * .02); g.computeVertexNormals(); return [g, M4((x0 + x1) / 2, 1.5, -.46)]; };
    add([cu(-3.05, -2.64), cu(-1.36, -.95)], rm(0x6b2f26), true);
    // the chair
    W.chair = new THREE.Group(); W.chair.position.set(-2, 0, -2.78); G.add(W.chair); const chM = rm(0x24262b, null, null, .25);
    const ch = [BX(.48, .08, .46, 0, .48, 0), BX(.44, .46, .06, 0, .80, .24, .1), [new THREE.CylinderGeometry(.03, .03, .4, 8), M4(0, .26, 0)], BX(.05, .3, .03, 0, .58, .25)]; for (let i = 0; i < 5; i++) { const a = i * 1.257; ch.push([new THREE.BoxGeometry(.3, .03, .045), M4(Math.cos(a) * .15, .07, Math.sin(a) * .15, 0, -a, 0)]); }
    const cm = new THREE.Mesh(merge(ch), chM); cm.castShadow = true; W.chair.add(cm);
    // whoever that is
    const S = (rx, ry, rz, x, y, z, rot = 0, rz2 = 0) => [new THREE.SphereGeometry(1, 20, 14), M4(x, y, z, rot, 0, rz2, rx, ry, rz)], fg = [S(.215, .33, .135, 0, .84, .03, .12), S(.255, .105, .115, 0, 1.08, -.02, .2), S(.055, .1, .055, 0, 1.2, -.05, .3), S(.088, .122, .105, 0, 1.335, -.085, .25), S(.097, .112, .108, 0, 1.36, -.065, .1), S(.03, .035, .015, -.09, 1.32, -.075), S(.03, .035, .015, .09, 1.32, -.075)];
    for (const s of [-1, 1]) fg.push(S(.055, .19, .06, s * .255, .93, -.06, .5, s * .12), S(.045, .22, .045, s * .20, .81, -.30, 1.5));
    W.person = new THREE.Mesh(merge(fg), rm(0x16181b, null, null, .10)); W.person.castShadow = true; W.person.position.copy(W.chair.position); G.add(W.person);
    // window glass: condensation, and a handprint on the inside of the pane you come through
    const gt = tex(cvs(512, 430, (c, w, h) => {
      for (let i = 0; i < 240; i++) { const s = Math.floor(R() * 4), x = s === 0 ? R() * 60 : s === 1 ? w - R() * 60 : R() * w, y = s < 2 ? R() * h : s === 2 ? R() * 34 : h - R() * R() * 170, r = 18 + R() * 48, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, "rgba(150,140,118,.038)"); g.addColorStop(1, "rgba(150,140,118,0)"); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    }));
    W.pane = new THREE.Mesh(new THREE.PlaneGeometry(WIN.w - .1, WIN.h - .1), new THREE.MeshBasicMaterial({ map: gt, transparent: true, depthWrite: false, fog: false, opacity: .9 })); W.pane.position.set(WIN.x, WIN.y, -.13); W.pane.renderOrder = 9; W.scene.add(W.pane);
    // the cat
    const cg = new THREE.PlaneGeometry(.30, .38), ct = tex(cvs(180, 228, c => { c.scale(3.9, 3.95); c.fillStyle = c.strokeStyle = "#050505"; c.fill(new Path2D("M10 57c-4-10-3-22 3-30-3-3-4-8-3-13l-1-9 6 6c3-1 7-1 10 0l6-6-1 9c1 5 0 10-3 13 6 8 7 20 3 30z")); c.lineWidth = 4; c.lineCap = "round"; c.stroke(new Path2D("M34 53c8 0 11-6 9-12")); }));
    W.cat = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ map: ct, alphaTest: .5, fog: false })); W.cat.castShadow = true; W.cat.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: ct, alphaTest: .5 }); W.cat.position.set(-2.43, WIN.y - WIN.h / 2 + .22, -.24); W.scene.add(W.cat);
    W.eyes = new THREE.Group(); for (const x of [-.068, -.012]) { const e = new THREE.Mesh(new THREE.CircleGeometry(.0095, 12), new THREE.MeshBasicMaterial({ color: 0xc8e86a, fog: false })); e.position.set(x, .076, .004); W.eyes.add(e); } W.cat.add(W.eyes);
  }

  /* ---------- the monitor ---------- */
  function layoutScreen() {
    const vw = viewW() - VIEW.bar, iw = viewW(), vh = viewH(), asp = vw / vh, { SW, SH } = SCR, TB = 22, CH = 33;
    const cw = Math.min(SW - 44, (SH - TB - 18 - CH - 6) * asp), ch = cw / asp, k = SCR.w / SW;
    const l = Math.round(clamp((SW - cw - 6) / 2 + (cw < 290 ? 40 : 0), 6, SW - cw - 20)), t = Math.round((SH - TB - ch - CH - 6) / 2);
    const cx = l + 4, cy = t + CH + 4, fov = asp < 1 ? 64 : 50, tan = Math.tan(fov * Math.PI / 360);
    const cssM = ch * k / vh;   // metres per css pixel
    W.lay = { SW, SH, TB, CH, cw, ch, l, t, cx, cy, fov, tan, dist: ch * k / 2 / tan, x: SCR.x + (cx + cw / 2 - SW / 2) * k + (iw - vw) / 2 * cssM, y: SCR.y - (cy + ch / 2 - SH / 2) * k };
    buildCam();
    if (W.screen) { W.screen.material.uniforms.uRect.value.set(cx / SW, 1 - (cy + ch) / SH, cw / SW, ch / SH); drawDesktop(); }
  }
  function drawDesktop() {
    const o = W.lay, c = W.desk.getContext("2d"), z = W.desk.width / o.SW; c.setTransform(z, 0, 0, z, 0, 0);
    const bev = (x, y, w, h, up = true) => { c.fillStyle = "#c0c0c0"; c.fillRect(x, y, w, h); c.fillStyle = up ? "#fff" : "#404040"; c.fillRect(x, y, w, 1); c.fillRect(x, y, 1, h); c.fillStyle = up ? "#404040" : "#fff"; c.fillRect(x, y + h - 1, w, 1); c.fillRect(x + w - 1, y, 1, h); };
    c.fillStyle = "#1a5a5c"; c.fillRect(0, 0, o.SW, o.SH); c.textBaseline = "middle";
    [["Computer", "#2a6acb"], ["Bin", "#aaa"], ["Paperclips.doc", "#fff"]].forEach(([n, col], i) => { const y = 12 + i * 46; c.fillStyle = "#ccc"; c.fillRect(24, y, 20, 18); c.fillStyle = col; c.fillRect(26, y + 2, 16, 12); c.fillStyle = "#fff"; c.font = "7px Tahoma,Verdana,sans-serif"; c.textAlign = "center"; c.fillText(n, 34, y + 26); });
    const w = o.cw + 6 + 12, h = o.ch + o.CH + 6; bev(o.l, o.t, w, h); const g = c.createLinearGradient(o.l, 0, o.l + w, 0); g.addColorStop(0, "#000060"); g.addColorStop(1, "#1070b8"); c.fillStyle = g; c.fillRect(o.l + 2, o.t + 2, w - 4, 12);
    c.save(); c.beginPath(); c.rect(o.l + 3, o.t, w - 6, o.CH + 3); c.clip(); c.textAlign = "left"; c.fillStyle = "#fff"; c.font = "bold 7px Tahoma,Verdana,sans-serif"; c.fillText("The Daily Bulletin Online", o.l + 6, o.t + 8.5); c.fillStyle = "#000"; c.font = "6.5px Tahoma,Verdana,sans-serif"; c.fillText("File   Edit   View   Go   Help", o.l + 6, o.t + 19); c.fillStyle = "#fff"; c.fillRect(o.l + 4, o.t + 24, w - 8, 10); c.fillStyle = "#000"; c.fillText("http://www.dailybulletin.co.uk/", o.l + 7, o.t + 29.5); c.restore();
    bev(o.l + w - 13, o.t + 3, 10, 10); c.fillStyle = "#000"; c.font = "bold 8px Verdana"; c.textAlign = "center"; c.fillText("×", o.l + w - 8, o.t + 8);
    const sx = o.cx + o.cw; c.fillStyle = "#dcdcdc"; c.fillRect(sx, o.cy, 11, o.ch); bev(sx, o.cy, 11, 10); bev(sx, o.cy + o.ch - 10, 11, 10); bev(sx, o.cy + 10, 11, o.ch * .3);
    bev(0, o.SH - o.TB, o.SW, o.TB); bev(3, o.SH - o.TB + 3, 42, o.TB - 6); bev(50, o.SH - o.TB + 3, 90, o.TB - 6, false); bev(o.SW - 44, o.SH - o.TB + 3, 40, o.TB - 6, false);
    c.fillStyle = "#000"; c.font = "bold 8px Tahoma,Verdana,sans-serif"; c.fillText("Start", 24, o.SH - o.TB / 2); c.font = "8px Tahoma,Verdana,sans-serif"; c.fillText("Daily Bulletin", 95, o.SH - o.TB / 2); c.fillText("09:41", o.SW - 24, o.SH - o.TB / 2);
    W.deskTex.needsUpdate = true;
  }
  function taskMonitor() {
    const G = W.room, bz = .042, w = SCR.w, h = SCR.h, bw = w + bz * 2, bh = h + bz * 2 + .035, cy = SCR.y - .0175;
    const beige = rm(0xb4a98e, null, null, .3), fr = [BX(bw, bz, .07, SCR.x, SCR.y + h / 2 + bz / 2, SCR.z - .01), BX(bw, bz + .035, .07, SCR.x, SCR.y - h / 2 - (bz + .035) / 2, SCR.z - .01), BX(bz, h, .07, SCR.x - w / 2 - bz / 2, SCR.y, SCR.z - .01), BX(bz, h, .07, SCR.x + w / 2 + bz / 2, SCR.y, SCR.z - .01)];
    const back = new THREE.CylinderGeometry(.21, .34, .36, 4, 1); back.rotateY(Math.PI / 4); back.rotateX(-Math.PI / 2); fr.push([back, M4(SCR.x, cy, SCR.z - .22)], [new THREE.CylinderGeometry(.065, .085, .10, 20), M4(SCR.x, .84, SCR.z - .19)], [new THREE.CylinderGeometry(.135, .145, .022, 28), M4(SCR.x, .774, SCR.z - .19)]);
    const kz = -3.27, tray = [BX(.46, .018, .165, -2, .773, kz, .05), BX(.46, .012, .02, -2, .785, kz - .074, .05)], keys = [];
    for (let r = 0; r < 5; r++) for (let i = 0; i < 16; i++) { if (r === 4 && i > 3 && i < 11) { if (i === 4) keys.push(BX(.188, .011, .021, -2.2 + 7 * .0268, .786 - r * .0014, kz - .046 + r * .0265)); continue; } keys.push(BX(.0215, .011, .021, -2.2 + i * .0268, .786 - r * .0014, kz - .046 + r * .0265)); }
    const add = (l, m) => { const o = new THREE.Mesh(merge(l), m); o.castShadow = true; G.add(o); };
    add(fr, beige); add(tray, rm(0x6f6754, null, null, .2)); add(keys, rm(0xcfc6ae, null, null, .25)); add([[new THREE.SphereGeometry(1, 16, 10), M4(-1.68, .772, kz + .01, 0, .15, 0, .029, .021, .047)]], rm(0xc4bba2, null, null, .3));
    // soft contact shadows, so things sit on the desk rather than in it
    const sh = tex(cvs(128, 128, c => { const g = c.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, "rgba(0,0,0,.72)"); g.addColorStop(.6, "rgba(0,0,0,.34)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); })), sm = new THREE.MeshBasicMaterial({ map: sh, transparent: true, depthWrite: false, fog: false });
    for (const [x, z, sx, sz] of [[-2, kz + .012, .58, .27], [SCR.x, SCR.z - .16, .66, .50], [-1.68, kz + .015, .10, .14], [-1.42, -3.55, .15, .15]]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(sx, sz), sm); o.rotation.x = -Math.PI / 2; o.position.set(x, .7638, z); G.add(o); }
    const led = new THREE.Mesh(new THREE.CircleGeometry(.0045, 10), new THREE.MeshBasicMaterial({ color: 0x66ff7a, fog: false })); led.position.set(SCR.x + w / 2, SCR.y - h / 2 - .045, SCR.z + .027); G.add(led);
    W.desk = document.createElement("canvas"); W.desk.width = 1320; W.desk.height = 990; W.deskTex = new THREE.CanvasTexture(W.desk); W.deskTex.anisotropy = 4;
    W.blank = tex(cvs(8, 8, c => { c.fillStyle = "#bdbdbd"; c.fillRect(0, 0, 8, 8); }));
    W.screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ extensions: { derivatives: true }, uniforms: { tDesk: { value: W.deskTex }, tPage: { value: W.blank }, uRect: { value: new THREE.Vector4() }, uCrt: { value: 1 }, uBend: { value: 1 }, uLive: { value: 0 }, uB: { value: 1 }, uT: U.t, uTear: { value: 0 } },
      vertexShader: `varying vec2 vU; void main(){ vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec2 vU; uniform sampler2D tDesk,tPage; uniform vec4 uRect; uniform float uCrt,uBend,uLive,uB,uT,uTear;
        void main(){ vec2 c=vU-.5; vec2 u=.5+c*(1.+uBend*.16*dot(c,c)*vec2(.9,1.15)); 
          u.x+=uTear*(step(.5,fract(sin(floor(u.y*38.)*12.9+floor(uT*24.))*437.5))-.5)*.05;
          vec2 p=(u-uRect.xy)/uRect.zw; vec2 off=c*.006*uBend/uRect.zw;
          vec3 pg=vec3(texture2D(tPage,p+off).r,texture2D(tPage,p).g,texture2D(tPage,p-off).b); vec3 d=texture2D(tDesk,u).rgb;
          float in1=step(0.,p.x)*step(p.x,1.)*step(0.,p.y)*step(p.y,1.); vec3 o=mix(d,pg,in1);
          float fw=fwidth(u.y)*330.; float sc=1.-uCrt*.30*(.5+.5*sin(u.y*330.*6.2831))*(1.-smoothstep(.35,.9,fw)); 
          float roll=1.-uCrt*.10*smoothstep(.0,.25,abs(fract(u.y+uT*.13)-.5)*2.);
          float vg=1.-uCrt*1.5*dot(c,c); vec2 e=smoothstep(vec2(0.),vec2(.012),u)*smoothstep(vec2(0.),vec2(.012),1.-u); 
          float k=mix(1.,sc*roll*vg*e.x*e.y,min(1.,uCrt*4.)); o*=k; o=mix(o,o*vec3(.86,1.,1.02)+.015,uCrt);
          float live=uLive*in1; gl_FragColor=vec4(o*uB*(1.-live),1.-live*clamp(k*uB,0.,1.)); }   // where the page is live the glass is clear, and only the scanlines are drawn over it
` }));
    W.screen.position.set(SCR.x, SCR.y, SCR.z + .012); W.screen.position.z = SCR.z; G.add(W.screen);
    layoutScreen();
  }

  /* ---------- sky ---------- */
  function taskSky() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { tNoise: U.noise, uT: U.t, uM: { value: W.moonDir } },
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `varying vec3 vD; uniform sampler2D tNoise; uniform float uT; uniform vec3 uM; ${NOISE_GLSL}
        void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(vec3(.052,.078,.098),vec3(.008,.013,.028),pow(clamp(y*1.7,0.,1.),.55));
          vec2 sp=d.xz/(abs(d.y)+.12)*46.; vec2 id=floor(sp); float s=h21(id); vec2 fp=fract(sp)-.5; float st=smoothstep(.978,1.,s)*exp(-dot(fp,fp)*34.)*(.6+.4*sin(uT*2.+s*900.));
          float md=distance(d,uM); float disc=1.-smoothstep(.040,.0425,md); vec3 mp=(d-uM)/.042; float mare=texture2D(tNoise,mp.xy*.16+.31).r;
          vec2 q=d.xz/(d.y+.22); float cl=texture2D(tNoise,q*.13+vec2(uT*.0022,0.)).r*.65+texture2D(tNoise,q*.41+vec2(uT*.004,.3)).g*.35; float a=smoothstep(.44,.80,cl)*smoothstep(-.02,.2,d.y);
          c+=vec3(.8,.9,1.)*st*step(.02,d.y)*smoothstep(.03,.25,d.y)*(1.-a); 
          vec3 mc=vec3(.94,.92,.82)*(.55+.55*smoothstep(.2,.75,mare)); c=mix(c,mc,disc*(1.-a*.55));
          float halo=exp(-md*5.5)*.20+exp(-md*22.)*.26; vec3 edge=vec3(.52,.60,.66)*(exp(-md*4.2)*.75+.045); c=mix(c,edge,a*.80); c+=vec3(.55,.66,.72)*halo*(1.-disc)*(.6+a*.6);
          gl_FragColor=vec4(c,1.); }` });
    W.sky = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 24), m); W.sky.frustumCulled = false; W.sky.renderOrder = -10; W.outside.add(W.sky);
  }

  /* ---------- compile everything and upload every texture before it is needed ---------- */
  function sizeWorld(pr) {
    W.pr = pr; W.r.setPixelRatio(pr); W.r.setSize(viewW(), viewH(), false); wc.style.width = viewW() + "px"; wc.style.height = viewH() + "px"; const a = viewW() / viewH();
    sizeSpace(); W.cam.fov = W.lay.fov; W.cam.aspect = a; W.cam.updateProjectionMatrix();
    if (!W.glow) return; W.earth.u.uTan.value.set(W.lay.tan * a, W.lay.tan); W.cloud.u.uAsp.value.set(Math.max(a, .6), Math.max(1, .6)); W.glow.material.uniforms.uH.value = viewH() * pr / 2; W.glow.material.uniforms.uPx.value = pr;
  }
  const offscreen = f => { const r = W.r; W.rt = W.rt || new THREE.WebGLRenderTarget(64, 48); r.setRenderTarget(W.rt); r.clear(); f(r); r.setRenderTarget(null); };
  async function taskWarmFire() {
    const F = W.fire, G = W.sp; F.u.tPage.value = tex(cvs(4, 4, () => {})); G.gal.visible = true; for (const c of [F.cam, G.cam]) { c.aspect = 1.3; c.updateProjectionMatrix(); } F.cam.position.z = 2;
    for (const [s, c] of [[F.scene, F.cam], [G.neb.s, W.fsCam], [G.scene, G.cam]]) { offscreen(r => r.render(s, c)); await wait(W.rush ? 0 : 30); } F.u.tPage.value.dispose(); F.u.tPage.value = null; warmWords(); W.fireReady = true;
  }
  async function taskWarm() {
    const gap = () => wait(W.rush ? 0 : 60); offscreen(r => r.render(W.earth.s, W.fsCam)); await gap(); offscreen(r => r.render(W.cloud.s, W.fsCam)); await gap();
    W.cam.position.set(0, 2, 16); W.cam.rotation.set(0, 0, 0); W.cam.near = .1; W.cam.far = 20000; W.cam.updateProjectionMatrix(); W.r.shadowMap.needsUpdate = true; offscreen(r => r.render(W.scene, W.cam));
  }
  // put everything back while nobody is looking
  function restage() {
    if (!W.ready || W.lost || started) return; W.person.visible = W.room.visible = W.outside.visible = true; W.chair.rotation.y = 0; W.chair.position.x = -2;
    W.r.shadowMap.needsUpdate = true; offscreen(r => r.render(W.scene, W.cam));
  }

  /* ---------- one frame ---------- */
  const lightLevel = (tau, t) => {   // the study lamp: a slow unsteady filament, then the cut
    const c = tau - JT.cut; let v = .93 + .05 * Math.sin(t * 9.1) * Math.sin(t * 3.7) + .02 * Math.sin(t * 47);
    if (c > -1.15 && c < -1.03) v *= .25;
    if (c > 0 && c < .62) v = 0; else if (c >= .62 && c < .74) v *= .7; else if (c >= .74 && c < 1.02) v = 0; else if (c >= 1.02) v *= .74;
    return v;
  };
  function renderFrame(t, dt, tau, melt, pulse) {
    if (W.lost) return;
    if (t > .8 && !W.eased) { W.eased = true; if (Math.abs(W.pr - pixelCap()) > .02) sizeWorld(pixelCap()); }     // while the alarm is flashing, so the change is never seen
    if (!DBG.hq && t > 4 && (tau < 0 || (tau > 1 && tau < JT.end - 2))) { W.slow = lerp(W.slow, dt * 1000, .06); W.cool -= dt; if (W.slow > 23 && W.cool < 0 && W.pr > .62) { sizeWorld(Math.max(.6, W.pr * .82)); W.cool = 1.1; W.slow = 17; } }   // drop resolution, never frames
    const hidden = W.gl3 && t < FT.ignite - .15; W.r.setClearColor(0x04050a, hidden ? 1 : 0); W.r.clear(); if (W.gl3 && tau < 12.4 && !hidden) renderSpaceGL(t, dt, tau);
    if (W.gl3 && W.fire.on) renderFire(t, melt, pulse);
    if (J.live) renderWorld(tau, dt, t);
  }
  function renderWorld(tau, dt, t) {
    if (W.lost) return; const r = W.r; U.t.value = t; U.tau.value = tau;
    if (tau > JT.end - .85 && !W.sharp) { W.sharp = true; sizeWorld(Math.min(window.devicePixelRatio || 1, 2)); }
    if (tau < 16) {
      const u = W.earth.u, lat = K.lat(tau) * Math.PI / 180, lon = K.lon(tau) * Math.PI / 180, z = v3(K.lat(tau), K.lon(tau)), x = new THREE.Vector3(Math.cos(lon), 0, -Math.sin(lon)), y = new THREE.Vector3().crossVectors(z, x), ro = -.38 * (1 - sstep(5, 13, tau));
      const x2 = x.clone().multiplyScalar(Math.cos(ro)).addScaledVector(y, Math.sin(ro)), y2 = y.clone().multiplyScalar(Math.cos(ro)).addScaledVector(x, -Math.sin(ro)); void lat;
      u.uRot.value.set(x2.x, y2.x, z.x, x2.y, y2.y, z.y, x2.z, y2.z, z.z);
      u.uDist.value = 1 + Math.exp(K.alt(tau)); u.uAlpha.value = sstep(0, 1.6, tau); u.uClose.value = sstep(11, 14, tau) * .9;
      r.render(W.earth.s, W.fsCam);
    }
    if (tau > JT.land) {
      const c = W.cam, sway = reduce ? 0 : sstep(27, 30, tau) * (1 - sstep(41, 43, tau)), alt = Math.exp(K.y(tau)), breath = Math.sin(t * 1.9);
      c.position.set(K.x(tau) + Math.sin(t * .9) * .035 * sway, alt + (breath * .012 + Math.sin(t * 3.8) * .006 * (1 - sstep(35, 37, tau))) * sway, K.z(tau));
      c.rotation.order = "YXZ"; c.rotation.set((K.pitch(tau) + breath * .16 * sway) * Math.PI / 180, K.yaw(tau) + Math.sin(t * .7) * .006 * sway, (K.roll(tau) + Math.sin(t * .6) * .35 * sway) * (reduce ? 0 : 1) * Math.PI / 180);
      c.near = tau > 38 ? .02 : clamp(alt * .06, .04, 60); c.far = clamp(alt * 9, 900, 32000); c.updateProjectionMatrix();
      const inside = tau > 39.2; W.outside.visible = !inside; W.pane.visible = W.cat.visible = !inside; W.room.visible = alt < 130;
      W.scene.fog.density = U.fog.value = Math.min(.021, .34 / (alt + 13)); W.scene.fog.color.setRGB(.040, .061, .078);
      const lv = lightLevel(tau, t), cut = tau > JT.cut; roomU.uLamp.value = lv; W.lampBulb.material.color.setRGB(lv, lv * .84, lv * .6); W.spill.intensity = 2.6 * lv + .10; 
      const mf = (.94 + .06 * Math.sin(t * 31) * Math.sin(t * 5.3)) * (tau > JT.cut + .1 && tau < JT.cut + .3 ? .12 : 1); roomU.uMon.value = mf; const calm = sstep(41.4, 43.3, tau);
      const su = W.screen.material.uniforms; su.uB.value = lerp(mf, 1, calm); su.uCrt.value = 1 - sstep(41.6, JT.end - .25, tau); su.uBend.value = 1 - sstep(40.6, 41.8, tau); su.uLive.value = sstep(41.88, 41.95, tau); if (tau > 31 && !J.seated) seatPage(); if (tau > 41.7) trackPage(tau); muteBtn.style.opacity = 1 - sstep(41.5, 43, tau); su.uTear.value = (tau > JT.cut && tau < JT.cut + 1.1) ? 1 : (tau > 41.8 && tau < 41.95 ? .5 : 0); roomU.uGain.value = lerp(2.3, 1.45, sstep(33, 38, tau)); roomU.uFade.value = 1 - .75 * sstep(41.5, 43.5, tau);
      W.halo.material.uniforms.uA.value = lv * sstep(1.2, 7, c.position.z) * sstep(60, 14, alt);
      // porch lamp buzzes, then gives up
      const pl = tau > 33.1 ? 0 : (h01(Math.floor(t * 13)) < .16 && tau > 28 ? .25 : 1); W.porch.intensity = .9 * pl; W.bulb.material.color.setRGB(.12 + .88 * pl, .1 + .74 * pl, .08 + .54 * pl);
      W.curtain.visible = tau < 30.4 && !(tau > 30.2 && tau < 30.3); W.watcher.material.opacity = .92 * sstep(30.6, 32.2, tau); W.watcher.position.x = -2.25 + sstep(32.2, 34.5, tau) * .07;
      const gone = tau > JT.cut + .08; if (W.person.visible === gone) { W.person.visible = !gone; r.shadowMap.needsUpdate = true; }
      W.person.scale.y = 1 + breath * .006; W.person.rotation.y = .05 * sstep(35.2, 36.6, tau);
      W.chair.rotation.y = cut ? 2.5 * (1 - Math.exp(-(tau - JT.cut) * .85)) : 0; W.chair.position.x = -2 + (cut ? .62 * (1 - Math.exp(-(tau - JT.cut) * 1.3)) : 0);
      W.gate.rotation.y = -(.55 + .5 * sstep(28, 33, tau) + Math.sin(t * .8) * .03);
      const bl = (t % 4.7) < .14 ? .1 : 1, eo = sstep(31, 32.2, tau) * bl; W.eyes.scale.y = Math.max(.02, eo); W.eyes.visible = eo > .02;
      W.pane.material.opacity = .9 * sstep(-.15, .35, c.position.z); const ma = sstep(24.5, 28.5, tau); W.mist.forEach((m, i) => { m.visible = ma > .01; m.material.uniforms.uA.value = ma * [.54, .46, .30][i]; });
      W.grass.visible = alt < 60; W.homes.visible = alt > 45; W.glow.visible = tau < 29; W.roads.visible = tau < 30;
      r.render(W.scene, c);
    }
    if (tau > JT.cloudIn && tau < JT.cloudOut) {
      const u = W.cloud.u, i = sstep(JT.cloudIn, 14.3, tau), o = sstep(16.2, JT.cloudOut, tau);
      u.uZ.value = track.cz(tau); u.uCover.value = lerp(lerp(.12, 1.06, i), 0.02, o); u.uBase.value = sstep(13.7, 15.2, tau) * (1 - sstep(15.9, 17.4, tau));
      u.uFlash.value = reduce ? 0 : Math.max(0, 1 - Math.abs(tau - 14.9) * 9) * .55 + Math.max(0, 1 - Math.abs(tau - 15.25) * 5) * .9; r.render(W.cloud.s, W.fsCam);
    }
  }
  track.cz = tau => (tau - 11) * 1.55;
  const h01 = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

  /* ---------- the real page, seated inside the monitor ----------
     For the last stretch the reader is looking at the live page itself, held on the glass by a matching
     transform. When the camera arrives the transform is the identity, so there is nothing to swap. */
  function seatPage() {
    J.seated = true; page.style.cssText = `width:${viewW() - VIEW.bar}px;transform-origin:0 0;will-change:transform;pointer-events:none`; page.querySelector(".wrap").style.cssText = "";
    fbParts.forEach(p => p.el.style.cssText = ""); btn.classList.add("pressed"); sub.textContent = "\u00a0"; window.scrollTo(0, 0);
    dimEl.style.display = "block"; dimEl.style.opacity = dimFor(loops + 1);
  }
  function trackPage(tau) {
    const o = W.lay, k = SCR.w / SCR.SW, w = viewW() - VIEW.bar, h = viewH(), L0 = SCR.x + (o.cx - o.SW / 2) * k, T0y = SCR.y - (o.cy - o.SH / 2) * k, v = new THREE.Vector3();
    W.cam.updateMatrixWorld(); const q = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => { v.set(L0 + x * o.cw * k, T0y - y * o.ch * k, SCR.z).project(W.cam); return [(v.x + 1) / 2 * viewW(), (1 - v.y) / 2 * h]; });
    if (tau > 43 && Math.abs(q[3][0] - w) < .6 && Math.abs(q[3][1] - h) < .6 && Math.abs(q[0][0]) < .6 && Math.abs(q[0][1]) < .6) { page.style.transform = "none"; return; }     // arrived
    // unit square to these four corners
    const [a, b, c, d] = q, dx1 = b[0] - d[0], dx2 = c[0] - d[0], sx = a[0] - b[0] + d[0] - c[0], dy1 = b[1] - d[1], dy2 = c[1] - d[1], sy = a[1] - b[1] + d[1] - c[1], dt = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / dt, n = (dx1 * sy - sx * dy1) / dt;
    page.style.transform = `matrix3d(${[(b[0] - a[0] + g * b[0]) / w, (b[1] - a[1] + g * b[1]) / w, 0, g / w, (c[0] - a[0] + n * c[0]) / h, (c[1] - a[1] + n * c[1]) / h, 0, n / h, 0, 0, 1, 0, a[0], a[1], 0, 1].map(x => x.toFixed(9)).join()})`;
  }

  /* ---------- journey control ---------- */
  const sstep = (a, b, x) => ease(clamp((x - a) / (b - a)));
  const J = { on: false };
  async function startJourney(t) {
    J.on = true; J.t0 = t; J.landT = t + JT.end + SLOW; J.landed = J.seated = false; J.live = false;
    const st = performance.now(); if (!W.ready && !W.failed) { W.rush = true; await W.building; }
    if (W.failed) { J.landT = t + 5; J.dark = true; return; }
    layoutScreen();
    if (W.pageTex) W.pageTex.dispose();
    const pg = W.pageTex = snapNext ? new THREE.CanvasTexture(cropNext()) : null; if (pg) { pg.anisotropy = 4; pg.minFilter = THREE.LinearMipmapLinearFilter; W.r.initTexture(pg); }
    W.screen.material.uniforms.tPage.value = pg || W.blank;
    W.sharp = false; W.slow = 16; W.cool = 1; if (!W.person.visible) { W.person.visible = true; W.r.shadowMap.needsUpdate = true; } sizeWorld(W.gl3 ? W.pr : pixelCap());
    wc.style.display = "block"; wc.style.opacity = 1; wc.style.transition = "none"; J.live = true;
    const late = (performance.now() - st) / 1000; if (late > .05) { J.t0 += late; J.landT += late; }   // if the build ran long, start the clock when it finished
    scoreJourney(J.t0);
  }
  window.addEventListener("resize", () => { if (running && !VIEW.held && wc.style.display === "block") { layoutScreen(); sizeWorld(Math.min(W.pr, pixelCap())); } });

