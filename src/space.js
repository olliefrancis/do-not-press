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
     Each line gathers out of drifting grains, sits still as ordinary crisp text, then comes apart:
     the letters smear into smoke while the grains they were made of blow away. */
  const DUST = { in: 1.75, show: 1.15, gone: 3.3 };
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
        void main(){ float o=onset(vQ); float e=1.-smoothstep(0.,1.,(uIn-o*.75-.25)/.95), g=uOut<0.?0.:clamp((uOut-o*1.0)/1.75,0.,1.), l=max(e*.55,g);
          vec2 a=texture2D(tNoise,vQ*.17+vec2(uSeed,-uT*.016)).rg-.5, b=texture2D(tNoise,vQ*.52+vec2(-uT*.022,uSeed)).rg-.5; 
          vec2 flow=(a*2.5+b*.85)*l*(.35+.65*l)+vec2(.55,-.62)*g*g-vec2(.25,-.20)*e*e; vec2 s=(vQ-flow)/uSize; s.y=1.-s.y; float inb=step(0.,s.x)*step(s.x,1.)*step(0.,s.y)*step(s.y,1.);
          float wisp=texture2D(tNoise,vQ*.9+b*.6+vec2(-uT*.03,uT*.02)).r; float m=texture2D(tText,s,l*3.0).a*inb; m*=mix(1.,smoothstep(.22,.72,wisp)*1.5,min(1.,l*1.6));
          float al=m*pow(1.-g,.95)*(1.+g*.5)*(1.-e*e); float gl=texture2D(tText,s,4.6).a*inb*(1.-g)*(1.-e);
          vec3 c=mix(vec3(.933,.945,1.),mix(vec3(.45,.62,1.),vec3(.95,.55,.70),smoothstep(.35,.7,a.x+.5)),smoothstep(.04,.75,l));
          vec2 ed=smoothstep(vec2(0.),vec2(.7),vQ)*smoothstep(vec2(0.),vec2(.7),uSize-vQ); al*=ed.x*ed.y*uA; gl_FragColor=vec4(c*al+vec3(.42,.52,1.)*gl*.20*ed.x*ed.y*uA,al); }` }, common)));
    const N = Math.min(coarse ? 3200 : 7000, Math.round(ink.length / 2 * 1.5)), P = new Float32Array(N * 3), Q = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const j = Math.floor(Math.random() * ink.length / 2) * 2, qx = ink[j] / fs, qy = ink[j + 1] / fs; P[i * 3] = qx; P[i * 3 + 1] = qy; P[i * 3 + 2] = noiseAt(qx * .13 + u.uSeed.value, qy * .13 + u.uSeed.value, 0) * .55 + clamp(qx / u.uSize.value.x) * .45; for (let q = 0; q < 4; q++) Q[i * 4 + q] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("aR", new THREE.BufferAttribute(Q, 4));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial(Object.assign({}, common, { blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aR; uniform float uIn,uOut,uT,uFs,uPx; uniform vec4 uBox; uniform vec2 uView,uSize; varying vec3 vC; varying float vA;
        void main(){ vec2 p=position.xy; float o=position.z, ph=aR.x*6.283; vA=0.; vec2 c=p-uSize*.5;
          if(uOut>=0.){ float a=uOut-o*1.0-aR.w*.35, life=1.4+1.5*aR.y*aR.y+aR.x*.4, k=a/life; if(a>0.&&k<1.){ 
              vec2 sw=vec2(sin(p.y*1.7+a*1.5+ph*.35)+.5*sin(p.x*2.3-a*2.1+ph),cos(p.x*1.4-a*1.3+ph*.35)+.5*sin(p.y*3.1+a*1.9+ph)); p+=sw*.34*a*(.4+aR.z)+vec2(.34+.42*aR.z,-.36-.48*aR.x)*a*a*.62+c*.11*a; vA=smoothstep(0.,.10,a)*pow(1.-k,1.4); } }
          else { float k=clamp((uIn-o*.75-aR.w*.25)/1.05,0.,1.), e=1.-k; e*=e; p+=(vec2(sin(ph+e*3.),cos(ph*1.7+e*2.6))*(.6+1.5*aR.y)+c*.12+vec2(-.5,.35))*e; vA=smoothstep(0.,.30,k)*(1.-smoothstep(.80,1.,k))*.8; }
          vA*=.65+.35*sin(uT*9.*aR.y+ph*5.); vec3 tint=aR.z<.45?vec3(.62,.76,1.):aR.z<.75?vec3(1.):aR.z<.9?vec3(1.,.68,.80):vec3(1.,.86,.62); vC=mix(vec3(.94,.95,1.),tint,.75);
          vec2 s=(uBox.xy+p*uFs)/uView; gl_PointSize=max(1.,(1.7+3.0*aR.y*aR.y+step(.965,aR.w)*4.)*uPx*clamp(uFs/56.,.55,1.3)); gl_Position=vA<=0.?vec4(2.,2.,2.,1.):vec4(s.x*2.-1.,1.-s.y*2.,0.,1.); }`,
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
      const u = l.g.u, still = a > DUST.in + .6 && o < 0; u.uIn.value = a; u.uOut.value = o >= 0 ? o : -1; u.uPx.value = W.pr; u.uA.value = o >= 0 ? sstep(0, .07, o) : 1 - sstep(DUST.in, DUST.in + .5, a); l.g.quad.visible = l.g.pts.visible = !still; any = any || !still;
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

