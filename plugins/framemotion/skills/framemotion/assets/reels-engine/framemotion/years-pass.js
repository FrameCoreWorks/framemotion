// Years pass behind the train (FrameCore Works code, Apache-2.0). The builder puts this block into upstream's page just
// before its renderAt(t), where the scene is already built. A warm evening before the train; days and nights flicker
// through its windows while it covers the frame; behind it a winter night, where one station lamp still lights the dog.
// Everything is a function of t; the dog, the train, the camera and the timing stay upstream's, and every new surface
// goes through the same vertex snapping and 15-bit dither. "mood": "evening" leaves the light as upstream has it.
{
  const T0 = 1.62, T1 = 2.3, WINTER = SNOW;
  const lights = {}; scene.traverse((o) => { if (o.isHemisphereLight) lights.sky = o; });
  const warm = {sky: lights.sky.color.clone(), ground: lights.sky.groundColor.clone(), key: key.color.clone(), fog: new THREE.Color(FOG)};
  const cold = {sky: new THREE.Color(0x8ea4e6), ground: new THREE.Color(0x20223e), key: new THREE.Color(0x7f98f2), fog: new THREE.Color(0x151a30)};
  const day = {sky: new THREE.Color(0xf4f6ff), ground: new THREE.Color(0x77706a), key: new THREE.Color(0xffffff)};
  const glowy = (o) => basic({transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, ...o});

  const face = new THREE.PointLight(0xffb870, 0, 4.5, 1.5); face.position.set(1.1, 1.9, 0.5); scene.add(face);   // the next lamp along, so the dog is not a silhouette

  // the window's sky by night: a moon, stars, the town's lit windows
  const night = tex(16, 32, (g) => {
    const st = [0x3c3f74, 0x303568, 0x262c5a, 0x1f254e, 0x191f43, 0x141938, 0x11152f, 0x0e1228];
    for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) { const f = (31 - y) / 31 * 7 + (((x + y) & 1) ? .35 : -.35); px(g, x, y, col(st[clamp(Math.round(f), 0, 7)])); }
    for (const [x, y] of [[1, 3], [6, 7], [14, 11], [3, 13], [9, 2], [12, 16], [5, 18]]) px(g, x, y, col(0xdfe6ff));
    px(g, 10, 6, col(0xf4efd6), 3, 3); px(g, 10, 6, col(0xc9c6c4)); px(g, 12, 8, col(0xc9c6c4));
    for (let x = 0; x < 16; x++) { const h = 3 + (Math.sin(x * 1.7) > 0 ? 3 : 1) + (x % 5 === 0 ? 3 : 0); px(g, x, 32 - h, col(0x0a0d1d), 1, h); if (x % 3 === 1) px(g, x, 32 - h + 2, col(0xffc765)); if (x % 5 === 0) px(g, x, 32 - h + 4, col(0xffb347)); }
  });

  // light that can be seen: a cone under every lamp and its pool on the platform, both in stepped rings like the textures
  const coneTex = tex(8, 16, (g) => { for (let y = 0; y < 16; y++) px(g, 0, y, col(0xffffff, Math.pow(1 - y / 16, 1.6)), 8, 1); });
  const poolTex = tex(32, 32, (g) => { for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const r = Math.hypot(x - 15.5, y - 15.5) / 16 + (((x + y) & 1) ? .025 : -.025); px(g, x, y, col(0xffffff, r >= 1 ? 0 : Math.round(Math.pow(1 - r, 1.5) * 9) / 9)); } });
  const cone = glowy({map: coneTex, color: 0xffb765, side: THREE.DoubleSide}), pool = glowy({map: poolTex, color: 0xffa850}), halo = glowy({map: poolTex, color: 0xffc070});
  const halos = [];
  for (let x = -30.8; x <= 32; x += 5.2) {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 1.15, 2.6, 10, 1, true), cone); c.position.set(x, 1.32, -1.5); scene.add(c);
    plane(scene, 3.6, 3.0, pool, x, 0.012, -1.5, -Math.PI / 2);
    const h = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), halo); h.position.set(x, 2.58, -1.45); scene.add(h); halos.push(h);
  }
  // evening sun that falls in from the tracks: long bars of it on the back wall
  const sunbars = glowy({color: 0xff9d4a});
  for (const [x, w] of [[-3.1, .5], [-2.3, .22], [2.2, .55], [3.05, .25]]) { const m = plane(scene, w, 2.4, sunbars, x, 1.65, -5.93); m.rotation.z = -0.32; }

  // winter on the ground: a ragged edge of snow along the platform, a drift by the posts, white rails
  const drift = tex(64, 16, (g) => {
    g.clearRect(0, 0, 64, 16);
    for (let x = 0; x < 64; x++) { const e = 6 + Math.round(3 * Math.sin(x * Math.PI * 4 / 64) + 2 * Math.sin(x * Math.PI * 10 / 64 + 1)); for (let y = e; y < 16; y++) if (y > e + 2 || (x + y) & 1) px(g, x, y, col(0xf4f7ff, .93 + rnd() * .07)); }
  });
  const snowy = lam({map: drift, alphaTest: .5, transparent: false, emissive: 0x23283c}), winter = [];
  winter.push(plane(scene, XL, 0.95, snowy, 0, 0.014, -0.46, -Math.PI / 2, 0, XL / 3.2, 1, 40, 1));
  const cap = lam({color: 0xf2f5ff, emissive: 0x23283c});
  winter.push(box(scene, XL, 0.05, 0.12, cap, 0, 0.0, 0.02, 0, 0, 0, [40, 1, 1]));
  for (const z of [0.9, 2.3]) winter.push(box(scene, XL, 0.03, 0.09, cap, 0, -0.848, z, 0, 0, 0, [60, 1, 1]));
  for (const [x, z] of [[1.2, -3.9], [-5, -3.9], [6.4, -3.9]]) winter.push(box(scene, 1.6, 0.05, 0.3, cap, x, 0.5, z + .02));

  // the dog's breath in the cold, and a shadow from the lamp that stands behind it
  const puffMat = [0, 1, 2].map(() => glowy({map: poolTex, color: 0xaab4d8})), puffs = puffMat.map((m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); p.visible = false; scene.add(p); return p; });
  const cast = new THREE.Mesh(new THREE.CircleGeometry(0.42, 8), basic({color: 0x05060f, transparent: true, opacity: 0, depthWrite: false}));
  cast.rotation.x = -Math.PI / 2; cast.position.set(-0.08, 0.02, -0.72); cast.scale.set(0.8, 1.35, 1); scene.add(cast);
  // the train's own light: a beam ahead of it, and warm windows thrown on the platform as it goes by
  const beamTex = tex(16, 8, (g) => { for (let x = 0; x < 16; x++) px(g, x, 0, col(0xffffff, Math.pow(x / 15, 1.8)), 1, 8); });
  const beamMat = glowy({map: beamTex, color: 0xffe2a0, side: THREE.DoubleSide});
  for (const s of [-1, 1]) for (const a of [0, Math.PI / 2]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 0.75), beamMat); b.position.set(-2.1, 0.2, s * 0.8); b.rotation.x = a; train.add(b); }

  const mix = (out, a, b, k) => out.copy(a).lerp(b, k), nose = new THREE.Vector3();
  window.__years = (t) => {
    const k = WINTER ? smooth(T0, T1, t) : 0, run = WINTER ? smooth(T0, T0 + .15, t) * (1 - smooth(T1 - .1, T1 + .15, t)) : 0;
    const noon = run * Math.pow(0.5 + 0.5 * Math.sin((t - T0) * Math.PI * 2 * 5.5), 2);           // days and nights go by
    mix(lights.sky.color, warm.sky, cold.sky, k).lerp(day.sky, noon); mix(lights.sky.groundColor, warm.ground, cold.ground, k).lerp(day.ground, noon);
    lights.sky.intensity = lerp(1.45, 0.62, k) + noon * 1.5;
    mix(key.color, warm.key, cold.key, k).lerp(day.key, noon); key.intensity = lerp(1.5, 0.6, k) + noon * 1.4;
    mix(scene.fog.color, warm.fog, cold.fog, k); scene.background.copy(scene.fog.color);
    M.sky.map = k > .5 ? night : T.sky;
    const flick = 1 - 0.05 * Math.max(0, Math.sin(t * 23) * Math.sin(t * 7.3));
    lampLight.intensity = lerp(4, 9, k) * flick; face.intensity = 3.4 * k * flick;
    cone.color.setHex(0xffb765).multiplyScalar(lerp(.05, .13, k) * flick); pool.color.setHex(0xffa850).multiplyScalar(lerp(.16, .5, k) * flick); halo.color.setHex(0xffc070).multiplyScalar(lerp(.35, .8, k) * flick);
    for (const h of halos) h.lookAt(camera.position);
    sunbars.color.setHex(0xff9d4a).multiplyScalar(.3 * (1 - k) * (1 - run)); 
    for (const m of winter) m.visible = k > .6;
    cast.material.opacity = .5 * k; shadow.material.opacity = lerp(.34, .5, k);
    beamMat.color.setHex(0xffe2a0).multiplyScalar(.5);
    head.updateWorldMatrix(true, false);
    puffs.forEach((p, i) => {
      const s = (t - 2.75 - i * .14) % 1.25, u = s / .95, on = WINTER && t > 2.75 + i * .14 && u < 1;
      p.visible = on; if (!on) return;
      nose.set(0.02 * i, 0.03 + .16 * u + .03 * i, 0.44 + (.34 + .1 * i) * u); head.localToWorld(nose);
      p.position.copy(nose); p.scale.setScalar(.12 + .42 * u); p.lookAt(camera.position);
      puffMat[i].color.setHex(0xc4bfc4).multiplyScalar(.1 * Math.sin(Math.PI * Math.min(1, u * 1.05)) ** .8);
    });
  };
}
