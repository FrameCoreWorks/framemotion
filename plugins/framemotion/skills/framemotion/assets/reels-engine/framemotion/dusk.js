// Dusk for the map-route city (FrameCore Works code, Apache-2.0). The builder puts this block into upstream's
// page just before its renderAt(t), where the scene is already built: low warm sun, blue shade, lit windows,
// street lamps, a river that holds the sky and a route that glows. Nothing here depends on time or on the
// frames before; the layout, the camera and the timing stay upstream's. "mood": "day" leaves the page white.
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
  sun.color.set(0xffb27a); sun.intensity = 2.3;
  sun.shadow.radius = 4;
  ground.material.color.set(0x3f4866); padMat.color.set(0x525b7a); parkMat.color.set(0x4d7160); bridgeMat.color.set(0x7c8098);
  tInst.material.color.set(0x9db8a4);
  // Windows: a grid on every wall in world units; about every third one is lit, some warmer, some cooler.
  bMat.color.set(0xa9adc6);
  bMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWin; varying vec3 vWinN; varying float vTop;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vWin = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz; vWinN = normal; vTop = length(instanceMatrix[1].xyz);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWin; varying vec3 vWinN; varying float vTop;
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
          totalEmissiveRadiance += pane * lit * mix(vec3(1.0, 0.56, 0.2), vec3(1.0, 0.82, 0.55), fract(r * 17.0)) * (0.9 + 1.3 * fract(r * 31.0));
        } else if (vWinN.y > 0.5) {
          diffuseColor.rgb *= vec3(0.5, 0.56, 0.72);   // roofs stay cool, the walls take the sun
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
    halo.geometry.setDrawRange(0, k * 6);
    lampAtHead.position.set(headOuter.position.x, 1.1, headOuter.position.z);
    headGlow.position.set(headOuter.position.x, 0.11, headOuter.position.z);
    headGlow.visible = lampAtHead.visible = headOuter.visible;
    pinGlow.material.opacity = 0.75 * smooth(T_PIN + 0.2, T_PIN + 0.4, t);
    // the sun is low: long shadows run across the streets
    sun.position.set(sun.target.position.x - 34, 19, sun.target.position.z + 10);
  };
}
