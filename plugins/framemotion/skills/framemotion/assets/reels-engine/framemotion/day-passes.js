// A day passes while the voxel cottage is built (FrameCore Works code, Apache-2.0). The builder puts this block into
// upstream's page just before its renderAt(t), where the scene is already built: the sun sinks and turns gold, the
// shadows grow across the meadow, the clouds catch the colour, and the last block lands at dusk, so the lit windows
// are what the film was building up to. Everything is a function of t; blocks, camera and timing stay upstream's.
// "mood": "day" keeps the noon light from start to end.
{
  const mixAt = (stops, k) => { let i = 0; while (i < stops.length - 2 && k > stops[i + 1][0]) i++; const [a, u] = stops[i], [b, v] = stops[i + 1], f = clamp((k - a) / (b - a), 0, 1); return Array.isArray(u) ? u.map((x, j) => x + (v[j] - x) * f) : u + (v - u) * f; };
  const rgb = (h) => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
  const keys = (...s) => s.map(([k, h]) => [k, typeof h === 'number' && h > 255 ? rgb(h) : h]);
  const TOP = keys([0, 0x5b93f0], [0.55, 0x5a7fd0], [0.8, 0x3b4a94], [1, 0x1b2450]), HOR = keys([0, 0xb9d3f8], [0.5, 0xffd9a0], [0.8, 0xff9a5e], [1, 0xd9705a]);
  const SUN = keys([0, 0xfff3df], [0.5, 0xffd08a], [0.8, 0xff9a52], [1, 0xff7f58]), SKY = keys([0, 0xf4f8ff], [0.55, 0xd8dcff], [1, 0x8492dd]), EARTH = keys([0, 0x8d9a78], [0.6, 0xa08a68], [1, 0x4a4468]);
  const CLOUDS = keys([0, 0xffffff], [0.5, 0xffe2c0], [0.8, 0xffab84], [1, 0x9a6f9c]), FOG = keys([0, 0xb9d3f8], [0.5, 0xf0cfa8], [0.8, 0xe39a72], [1, 0x94607c]);
  const day = {value: 0}, sunward = {value: new THREE.Vector3(0, 1, 0)}, now = {value: 0};
  Object.assign(sky.material.uniforms, {day, sunward, now, haze: {value: scene.fog.color}});
  sky.material.fragmentShader = `uniform vec3 top; uniform vec3 hor; uniform float day; uniform float now; uniform vec3 sunward; uniform vec3 haze; varying vec3 vP;
    float h31(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    void main() {
      vec3 d = normalize(vP);
      float k = smoothstep(-0.01, mix(0.55, 0.42, day), d.y), s = max(0.0, dot(d, sunward));
      vec3 c = mix(hor, top, pow(k, 0.75));
      c += vec3(1.0, 0.62, 0.3) * (pow(s, 6.0) * 0.22 + pow(s, 60.0) * 0.4) * smoothstep(0.05, 0.6, day) * (1.0 - 0.45 * day);
      c = mix(haze, c, mix(1.0, smoothstep(-0.005, 0.13, d.y), smoothstep(0.0, 0.3, day)));   // the meadow ends in the same haze
      vec3 g = floor(d * 90.0); float r = h31(g);                                       // square stars, a few of them bright
      float dot2 = step(0.982, r) * step(length(fract(d * 90.0) - 0.5), 0.36);
      c += dot2 * (0.35 + 0.65 * fract(r * 971.0)) * (0.75 + 0.25 * sin(now * 5.0 + r * 900.0)) * smoothstep(0.8, 1.0, day) * smoothstep(0.08, 0.35, d.y);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`;
  sky.material.needsUpdate = true;
  Object.assign(sun.shadow.camera, {left: -26, right: 26, top: 22, bottom: -22, far: 140}); sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(3072, 3072); sun.shadow.radius = 3;
  // what the lit house gives its yard
  const yard = new THREE.PointLight(0xff9d45, 0, 15, 1.5); yard.position.set(0, Y0 + 1.7, 4.3);
  const side = new THREE.PointLight(0xff9d45, 0, 9, 1.6); side.position.set(4.9, Y0 + 2.2, 0); scene.add(yard, side);
  // fireflies: small cubes over the grass once it is dark enough
  const N = 46, seat = [], flies = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({color: 0xffe07a, transparent: true, fog: false}), N), pose = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const a = hash2(i, 3, 91) * 6.283, r = 6 + hash2(i, 7, 92) * 12, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8 + 3;
    seat.push([x, hAt(Math.round(x), Math.round(z)) + 0.9 + hash2(i, 9, 93) * 2.4, z, hash2(i, 5, 94) * 6.283]);
  }
  flies.frustumCulled = false; flies.castShadow = false; scene.add(flies);
  const put = (c, v) => c.setRGB(v[0], v[1], v[2]);
  window.__day = (t, lit) => {
    const k = smooth(0.15, T_SLAM + 0.25, t), sink = k * k * (3 - 2 * k) * 0.35 + k * 0.65;
    day.value = k; now.value = t;
    put(SKY_TOP, mixAt(TOP, k)); put(SKY_HOR, mixAt(HOR, k)); put(scene.fog.color, mixAt(FOG, k)); scene.fog.near = 90 - 45 * k; scene.fog.far = 420 - 200 * k;
    put(sun.color, mixAt(SUN, k)); sun.intensity = mixAt([[0, 1.45], [0.5, 3.3], [0.8, 3.0], [1, 0.95]], k);
    put(hemi.color, mixAt(SKY, k)); put(hemi.groundColor, mixAt(EARTH, k)); hemi.intensity = mixAt([[0, 2.05], [0.5, 1.45], [0.8, 1.15], [1, 1.2]], k);
    const high = lerp(0.95, 0.2, sink), round = lerp(-0.63, -1.12, sink), far = 58;
    sun.position.set(Math.sin(round) * Math.cos(high) * far, Math.sin(high) * far, Math.cos(round) * Math.cos(high) * far);
    sunward.value.set(-Math.sin(round + 0.55), 0.07, -Math.cos(round + 0.55)).normalize();   // the glow stands behind the house
    put(clouds.material.color, mixAt(CLOUDS, k));
    const glow = lit * smooth(0.7, 1, k);
    yard.intensity = glow * 34; side.intensity = glow * 16; lamp.intensity = lit * (7 + 5 * k);
    const out = smooth(T_SLAM - 0.3, T_SLAM + 0.5, t);
    seat.forEach(([x, y, z, p], i) => {
      const on = out * Math.max(0, Math.sin(t * 2.6 + p * 3)) ** 0.7;
      pose.position.set(x + Math.sin(t * 0.9 + p) * 0.7, y + Math.sin(t * 1.4 + p * 2) * 0.4, z + Math.cos(t * 0.8 + p) * 0.7); pose.scale.setScalar(Math.max(1e-4, on * 0.1)); pose.updateMatrix(); flies.setMatrixAt(i, pose.matrix);
    });
    flies.instanceMatrix.needsUpdate = true;
  };
}
