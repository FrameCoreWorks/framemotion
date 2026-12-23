// Dusk for the map-route city (FrameCore Works code, Apache-2.0). The builder puts this block into upstream's
// page just before its renderAt(t), where the scene is already built: low warm sun, blue shade, lit windows,
// street lamps, shops, furnished roofs, traffic, a river that holds the sky and a route that glows, with the
// bloom a lens gives them. Traffic and water are pure functions of the time asked for, never of the frames before; the layout, the camera and the timing stay upstream's. "mood": "day" leaves the page white.
{
  const SKY = 0x39415f, fogC = new THREE.Color(SKY);
  scene.background = fogC; scene.fog = new THREE.Fog(SKY, 62, 128);
  document.getElementById('root').style.background = '#39415f';
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  scene.traverse((o) => {
    if (o.isHemisphereLight) { o.color.set(0x8c9be0); o.groundColor.set(0x3a3140); o.intensity = 1.55; }
    if (o.isMesh && o.material.color) {
      const was = o.material.color.getHex();
      if (was === 0x9fcbf2) { o.material.color.set(0x2b507d); o.material.roughness = 0.25; o.material.emissive.set(0x33608f); o.material.emissiveIntensity = 0.4; }
      if (was === 0xdfe3e0) o.material.color.set(0x474f6c);
    }
  });
  // The river moves: slow ripples that catch the sky, and the lamps of both banks drawn out across it.
  const clock = {value: 0};
  scene.traverse((o) => {
    if (!o.isMesh || !o.material.emissive || o.material.emissive.getHex() !== 0x33608f) return;
    o.material.onBeforeCompile = (sh) => {
      sh.uniforms.uT = clock;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRiv;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRiv = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uT; varying vec3 vRiv;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float mid = -18.0 + 2.2 * sin(vRiv.x * 0.16 + 0.6), off = (vRiv.z - mid) / 1.75;
          float rip = sin(vRiv.z * 9.0 + sin(vRiv.x * 2.1 + uT * 1.3) * 1.6 + uT * 2.2) * sin(vRiv.x * 5.0 - uT * 1.1 + vRiv.z * 2.0);
          totalEmissiveRadiance *= 0.55 + 0.35 * rip + 0.5 * (1.0 - off * off);
          float lane = pow(0.5 + 0.5 * cos((vRiv.x + 0.035 * rip) * 3.14159), 60.0);
          totalEmissiveRadiance += vec3(1.0, 0.56, 0.22) * lane * smoothstep(0.1, 1.0, abs(off)) * (0.6 + 0.4 * rip) * 0.55;`);
    };
  });
  sun.color.set(0xffb27a); sun.intensity = 2.3;
  sun.shadow.radius = 4;
  ground.material.color.set(0x3f4866); padMat.color.set(0x525b7a); parkMat.color.set(0x4d7160); bridgeMat.color.set(0x7c8098);
  tInst.material.color.set(0x9db8a4);
  // Windows: a grid on every wall in world units; about every third one is lit, some warmer, some cooler.
  bMat.color.set(0xa9adc6);
  bMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWin; varying vec3 vWinN; varying float vTop; varying vec2 vRoof; varying vec2 vPlan;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWin = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vWinN = normal; vTop = length(instanceMatrix[1].xyz);
        vRoof = position.xz + 0.5; vPlan = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz));`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWin; varying vec3 vWinN; varying float vTop; varying vec2 vRoof; varying vec2 vPlan;
      float hash3(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.1377)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (abs(vWinN.y) < 0.5) {
          float along = abs(vWinN.x) > 0.5 ? vWin.z : vWin.x, across = abs(vWinN.x) > 0.5 ? vWin.x : vWin.z;
          vec2 g = vec2(along / 0.25, vWin.y / 0.27), id = floor(g), f = fract(g);
          float soft = max(fwidth(g.x), fwidth(g.y)) + 0.02;
          float pane = smoothstep(0.2, 0.2 + soft, f.x) * smoothstep(0.8, 0.8 - soft, f.x) * smoothstep(0.24, 0.24 + soft, f.y) * smoothstep(0.82, 0.82 - soft, f.y);
          pane *= step(0.12, vWin.y) * step(vWin.y, vTop - 0.1);
          float r = hash3(vec3(id + 40.0, floor(across * 2.0) + 40.0));
          float lit = step(0.62, r);
          diffuseColor.rgb *= mix(1.0, 0.42, pane);
          // the ground floor is shops: wide panes, each in its own light
          float bay = floor(along / 0.62), shop = hash3(vec3(bay + 90.0, floor(across * 2.0) + 60.0, 7.0));
          float front = smoothstep(0.05, 0.08, fract(along / 0.62)) * smoothstep(0.95, 0.92, fract(along / 0.62)) * smoothstep(0.05, 0.07, vWin.y) * smoothstep(0.235, 0.22, vWin.y);
          vec3 sign = shop < 0.6 ? vec3(1.0, 0.7, 0.36) : shop < 0.74 ? vec3(0.35, 0.85, 1.0) : shop < 0.87 ? vec3(1.0, 0.3, 0.42) : vec3(0.45, 1.0, 0.62);
          if (vWin.y < 0.25) { pane = 0.0; totalEmissiveRadiance += front * step(0.3, fract(shop * 13.0)) * sign * 1.5; }
          totalEmissiveRadiance += pane * lit * mix(vec3(1.0, 0.56, 0.2), vec3(1.0, 0.82, 0.55), fract(r * 17.0)) * (0.9 + 1.3 * fract(r * 31.0));
        } else if (vWinN.y > 0.5) {
          // roofs stay cool, the walls take the sun: a raised rim, and felt laid in strips
          vec2 rim = min(vRoof, 1.0 - vRoof) * vPlan;
          float edge = min(rim.x, rim.y), strip = hash3(vec3(floor(vWin.x / 0.3), 3.0, floor(vPlan.x * 40.0)));
          diffuseColor.rgb *= vec3(0.5, 0.56, 0.72) * (edge < 0.07 ? 1.45 : 0.72 + 0.2 * strip) * (edge > 0.07 && edge < 0.12 ? 0.6 : 1.0);
        }`);
  };
  // Light on the ground: a soft disc drawn once, used for lamps, the head of the route and the pin.
  const spot = document.createElement('canvas'); spot.width = spot.height = 128;
  const sx = spot.getContext('2d'), sg = sx.createRadialGradient(64, 64, 0, 64, 64, 64);
  sg.addColorStop(0, 'rgba(255,255,255,1)'); sg.addColorStop(0.3, 'rgba(255,255,255,0.42)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
  sx.fillStyle = sg; sx.fillRect(0, 0, 128, 128);
  const spotMap = new THREE.CanvasTexture(spot);
  const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({color, map: spotMap, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2});
  const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2);
  const lamps = [];
  for (let i = KX[0]; i <= KX[1]; i++) for (let j = KZ[0]; j <= KZ[1]; j++) if (Math.abs(j * CELL - riverZ(i * CELL)) > 2.6) lamps.push([i * CELL + 0.42, j * CELL + 0.42], [i * CELL - 0.42, j * CELL + 2]);
  const pools = new THREE.InstancedMesh(plane, glowMat(0xffb066, 0.5), lamps.length);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({color: 0xffe2b0, toneMapped: false}), lamps.length);
  lamps.forEach(([x, z], i) => {
    pools.setMatrixAt(i, m4.makeScale(1.9, 1, 1.9).setPosition(x, 0.075, z));
    bulbs.setMatrixAt(i, m4.makeTranslation(x, 0.3, z));
  });
  scene.add(pools, bulbs);
  // Brick, plaster, slate and sand, so the city is not one colour.
  const WALLS = [0xffffff, 0xffffff, 0xf2c1a0, 0xe7d3b2, 0xa9bfd6, 0xd99a86, 0xc9c4e6];
  lots.forEach((lot, i) => bInst.setColorAt(i, col.set(WALLS[Math.floor(Math.abs(Math.sin(lot[0] * 12.9 + lot[1] * 78.2) * 43758.5) % 1 * WALLS.length)])));
  // What stands on the roofs: stair huts, air units, lit skylights, a garden with lamps here and there, a red
  // light on every tower. Its own dice, so upstream's city keeps its layout.
  let seed = 7;
  const dice = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const units = [], sky = [], green = [], warn = [];
  for (const [x, z, w, d, h] of lots) {
    const at = (m) => [x + (dice() - 0.5) * (w - m), z + (dice() - 0.5) * (d - m)];
    if (Math.min(w, d) > 0.8) { const [a, b] = at(0.9); units.push([a, h, b, 0.34, 0.2, 0.42, 0]); }
    for (let n = Math.floor(w * d * 0.9 + dice() * 2); n > 0; n--) { const [a, b] = at(0.45); units.push([a, h, b, 0.13 + dice() * 0.1, 0.08 + dice() * 0.05, 0.13 + dice() * 0.08, 1]); }
    const kind = dice();
    if (kind < 0.3) { const [a, b] = at(0.8); for (let n = 0; n < 3; n++) sky.push([a + (n - 1) * 0.17, h, b]); }
    else if (kind < 0.46 && w > 1) { const [a, b] = at(1); green.push([a, h, b]); }
    if (h > 1.8) warn.push([x + w / 2 - 0.08, h, z + d / 2 - 0.08]);
  }
  const many = (geo, mat, list, put, shade) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach((one, i) => { put(one, i); mesh.setMatrixAt(i, m4); });
    if (shade) { mesh.castShadow = true; mesh.receiveShadow = true; }
    scene.add(mesh); return mesh;
  };
  const glow = (color) => new THREE.MeshBasicMaterial({color: new THREE.Color(color).multiplyScalar(1.5), toneMapped: false});
  many(boxGeo, new THREE.MeshStandardMaterial({color: 0x747a98, roughness: 0.8}), units, ([x, y, z, w, h, d]) => m4.makeScale(w, h, d).setPosition(x, y, z), true);
  many(boxGeo, glow(0xffcf8a), sky, ([x, y, z]) => m4.makeScale(0.12, 0.03, 0.34).setPosition(x, y, z));
  many(boxGeo, new THREE.MeshStandardMaterial({color: 0x4f7a58, roughness: 1}), green, ([x, y, z]) => m4.makeScale(0.8, 0.035, 0.62).setPosition(x, y, z), true);
  many(new THREE.SphereGeometry(0.026, 6, 5), glow(0xffd9a0), green.flatMap(([x, y, z]) => [-3, -2, -1, 0, 1, 2, 3].map((n) => [x + n * 0.13, y + 0.13 + 0.012 * n * n, z])), ([x, y, z]) => m4.makeTranslation(x, y, z));
  many(new THREE.SphereGeometry(0.05, 8, 6), glow(0xff3b30), warn, ([x, y, z]) => m4.makeTranslation(x, y + 0.05, z));
  // Every bridge has its two rows of lamps.
  const posts = [];
  for (let i = KX[0]; i <= KX[1]; i++) for (const s of [-1, 1]) for (let n = -2; n <= 2; n++) posts.push([i * CELL + s * 0.58, 0.24, riverZ(i * CELL) + n * 0.95]);
  many(new THREE.SphereGeometry(0.04, 6, 5), glow(0xffd090), posts, ([x, y, z]) => m4.makeTranslation(x, y, z));
  many(plane, glowMat(0xffb066, 0.45), posts, ([x, , z]) => m4.makeScale(1, 1, 1).setPosition(x, 0.13, z));
  // Traffic keeps right on every street the route does not take. Where a car is, is a function of the time.
  const used = {x: new Set(WP.map((p) => p[0])), z: new Set(WP.map((p) => p[1]))}, cars = [];
  const span = {x: [KX[0] * CELL, KX[1] * CELL], z: [KZ[0] * CELL, KZ[1] * CELL]};
  for (const axis of ['x', 'z']) {
    const [lo, hi] = axis === 'z' ? KX : KZ;   // a car that drives along z has a fixed x
    for (let i = lo; i <= hi; i++) {
      if (used[axis === 'z' ? 'x' : 'z'].has(i * CELL)) continue;
      for (const way of [1, -1]) for (let n = 0; n < (axis === 'z' ? 11 : 7); n++) cars.push({axis, way, line: i * CELL + way * (axis === 'z' ? -0.2 : 0.2), from: dice(), speed: 2.2 + dice() * 1.1, paint: dice()});
    }
  }
  const body = new THREE.InstancedMesh(boxGeo, new THREE.MeshStandardMaterial({color: 0xffffff, roughness: 0.35, metalness: 0.2}), cars.length * 2);
  const front = new THREE.InstancedMesh(boxGeo, glow(0xfff1d0), cars.length), rear = new THREE.InstancedMesh(boxGeo, glow(0xff2a1f), cars.length);
  const beam = new THREE.InstancedMesh(plane, glowMat(0xffe3b0, 0.55), cars.length), trail = new THREE.InstancedMesh(plane, glowMat(0xff2a1f, 0.5), cars.length);
  const PAINT = [0xd8dbe6, 0x23283c, 0x8e2f35, 0x2f4f86, 0xc9a23c, 0x6d7488];
  cars.forEach((c, i) => { const p = new THREE.Color(PAINT[Math.floor(c.paint * PAINT.length)]); body.setColorAt(i * 2, p); body.setColorAt(i * 2 + 1, p.clone().multiplyScalar(0.35)); });
  body.castShadow = true;
  for (const o of [body, front, rear, beam, trail]) { o.frustumCulled = false; scene.add(o); }
  const drive = (t) => {
    cars.forEach((c, i) => {
      const [a, b] = span[c.axis], u = (((c.from * (b - a) + c.way * c.speed * t) % (b - a)) + (b - a)) % (b - a) + a;
      const x = c.axis === 'z' ? c.line : u, z = c.axis === 'z' ? u : c.line, wet = c.axis === 'x' && Math.abs(z - riverZ(x)) < RIVER_HW + 0.9;
      const on = wet ? 0 : 1, y = c.axis === 'z' && Math.abs(z - riverZ(x)) < RIVER_HW + 0.8 ? 0.125 : 0.03;
      const put = (mesh, n, ahead, up, long, high, wide) => {
        m4.makeScale(on * (c.axis === 'z' ? wide : long), on * high, on * (c.axis === 'z' ? long : wide));
        m4.setPosition(x + (c.axis === 'x' ? c.way * ahead : 0), y + up, z + (c.axis === 'z' ? c.way * ahead : 0)); mesh.setMatrixAt(n, m4);
      };
      put(body, i * 2, 0, 0, 0.4, 0.085, 0.17); put(body, i * 2 + 1, -0.02, 0.085, 0.22, 0.05, 0.145);
      put(front, i, 0.2, 0.03, 0.02, 0.03, 0.15); put(rear, i, -0.2, 0.035, 0.02, 0.03, 0.15);
      put(beam, i, 0.62, 0.05, 1.2, 1, 0.5); put(trail, i, -0.42, 0.05, 0.7, 1, 0.42);
    });
    for (const o of [body, front, rear, beam, trail]) o.instanceMatrix.needsUpdate = true;
  };
  // Bloom, laid over upstream's own picture, so the route keeps the exact colour the film was given.
  const half = () => new THREE.WebGLRenderTarget(270, 480, {type: THREE.HalfFloatType});
  const raw = new THREE.WebGLRenderTarget(540, 960, {type: THREE.HalfFloatType}), one = half(), two = half();
  const pass = (fragmentShader, more = {}) => new THREE.ShaderMaterial({uniforms: {map: {value: null}, step: {value: new THREE.Vector2()}, gain: {value: 1}}, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 vUv; uniform sampler2D map; uniform vec2 step; uniform float gain;\n${fragmentShader}`, depthTest: false, depthWrite: false, toneMapped: false, ...more});
  const bright = pass('void main() { vec3 c = texture2D(map, vUv).rgb; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c, vec3(4.0)) * smoothstep(0.62, 1.25, m), 1.0); }');
  const blur = pass('void main() { vec3 c = vec3(0.0); float n = 0.0; for (int i = -9; i <= 9; i++) { float w = exp(-float(i * i) / 30.0); c += w * texture2D(map, vUv + step * float(i)).rgb; n += w; } gl_FragColor = vec4(c / n, 1.0); }');
  const lay = pass('void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb * gain, 1.0); }', {blending: THREE.AdditiveBlending, transparent: true});
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), bright), sheet = new THREE.Scene(), eye = new THREE.Camera();
  quad.frustumCulled = false; sheet.add(quad);
  const run = (material, from, to, x = 0, y = 0) => { quad.material = material; material.uniforms.map.value = from.texture; material.uniforms.step.value.set(x / 270, y / 480); renderer.setRenderTarget(to); renderer.render(sheet, eye); };
  window.__duskGlow = () => {
    const auto = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    // the route's own paint gives no bloom, or it would wash out; its halo and its lamp already glow
    const paint = [routeLine, routeEdge, startOuter, startInner, headOuter, headInner].map((o) => [o.material.color, o.material.color.clone()]);
    for (const [c] of paint) c.multiplyScalar(0.3);
    renderer.setRenderTarget(raw); renderer.render(scene, camera);
    for (const [c, was] of paint) c.copy(was);
    run(bright, raw, one);
    for (const [size, gain] of [[1, 0.5], [3.2, 0.42]]) {
      run(blur, one, two, size, 0); run(blur, two, one, 0, size);
      lay.uniforms.gain.value = gain; renderer.autoClear = false; run(lay, one, null); renderer.autoClear = auto;
    }
    renderer.shadowMap.autoUpdate = shadows;
  };
  // The route glows onto the street and the walls beside it.
  const halo = routeRibbon(1.15, 0.13, ACC, 1);
  const side = [];
  for (let i = 0; i < N; i++) side.push(0, 0.5, 1, 0.5);
  halo.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(side, 2));
  halo.material.dispose();
  halo.material = glowMat(ACC, 0.85);
  for (const o of [routeEdge, routeLine, startOuter, startInner, headPulse, headOuter, headInner]) o.material.toneMapped = false;
  const lampAtHead = new THREE.PointLight(ACC, 26, 9, 1.8), headGlow = new THREE.Mesh(plane, glowMat(ACC, 0.9));
  headGlow.scale.setScalar(6);
  scene.add(lampAtHead, headGlow);
  pinMat.emissive.set(0xf0483e); pinMat.emissiveIntensity = 0.35;
  const pinGlow = new THREE.Mesh(plane, glowMat(0xff5a3c, 0)); pinGlow.scale.setScalar(7); pinGlow.position.set(END.x, 0.1, END.y); scene.add(pinGlow);
  window.__dusk = (t, k) => {
    clock.value = t; drive(t);
    halo.geometry.setDrawRange(0, k * 6);
    lampAtHead.position.set(headOuter.position.x, 1.1, headOuter.position.z);
    headGlow.position.set(headOuter.position.x, 0.11, headOuter.position.z);
    headGlow.visible = lampAtHead.visible = headOuter.visible;
    pinGlow.material.opacity = 0.75 * smooth(T_PIN + 0.2, T_PIN + 0.4, t);
    // the sun is low: long shadows run across the streets
    sun.position.set(sun.target.position.x - 34, 19, sun.target.position.z + 10);
  };
}
