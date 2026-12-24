// Ready effects for the three.quarks engine (ours, MIT like FrameMotion). Each preset returns layered
// ParticleSystem settings built from three.quarks' own classes, plus the colour of the light it casts on the
// stage. Units: the camera sees about 50 units of height at the emitter; `k` scales sizes and speeds.
export function makePresets(Q, THREE, tex) {
  const {ConstantValue, IntervalValue, ConstantColor, Vector4, Vector3, Gradient, ColorOverLife, SizeOverLife,
    PiecewiseBezier, Bezier, ConeEmitter, SphereEmitter, CircleEmitter, ApplyForce, Noise, OrbitOverLife,
    RotationOverLife, RenderMode} = Q;
  const mat = (blending, map = tex.dot) => new THREE.MeshBasicMaterial({map, blending, transparent: true, depthWrite: false, side: THREE.DoubleSide});
  const add = THREE.AdditiveBlending, normal = THREE.NormalBlending;
  const grad = (stops, alpha) => new Gradient(stops.map(([r, g, b, at]) => [new Vector3(r, g, b), at]), alpha);
  const curve = (a, b, c, d) => new PiecewiseBezier([[new Bezier(a, b, c, d), 0]]);
  const iv = (a, b) => new IntervalValue(a, b), cv = v => new ConstantValue(v);
  const white = a => new ConstantColor(new Vector4(1, 1, 1, a));
  const base = {duration: 1, looping: true, worldSpace: true, renderMode: RenderMode.BillBoard};

  // fire: a wide glow, a hot core, flame tongues stretched upward, embers that rise and drift, faint smoke on top
  const fire = (k) => {
    const y = -16 * k;
    return [
      {system: {...base, startLife: iv(0.5, 0.8), startSpeed: iv(1 * k, 2 * k), startSize: iv(26 * k, 34 * k), startColor: white(0.12),
        maxParticle: 30, emissionOverTime: cv(10), shape: new SphereEmitter({radius: 1 * k}), material: mat(add)},
       behaviours: [new ColorOverLife(grad([[1, 0.55, 0.15, 0], [1, 0.35, 0.05, 1]], [[0, 0], [1, 0.4], [0, 1]]))], at: [0, y + 5 * k, 0]},
      {system: {...base, startLife: iv(0.3, 0.55), startSpeed: iv(5 * k, 9 * k), startSize: iv(2.5 * k, 4 * k), startColor: white(0.13),
        maxParticle: 300, emissionOverTime: cv(45), shape: new ConeEmitter({radius: 2.2 * k, angle: 0.15}), material: mat(add)},
       behaviours: [new ColorOverLife(grad([[1, 0.9, 0.62, 0], [1, 0.62, 0.2, 0.5], [1, 0.35, 0.06, 1]], [[1, 0], [0.8, 0.6], [0, 1]])),
         new SizeOverLife(curve(1, 0.9, 0.6, 0.2))], at: [0, y, 0]},
      {system: {...base, startLife: iv(0.7, 1.3), startSpeed: iv(11 * k, 18 * k), startSize: iv(3 * k, 5.5 * k), startColor: white(0.2),
        maxParticle: 500, emissionOverTime: cv(70), shape: new ConeEmitter({radius: 3.4 * k, angle: 0.1}), material: mat(add),
        renderMode: RenderMode.StretchedBillBoard, speedFactor: 0.16},
       behaviours: [new ColorOverLife(grad([[1, 0.8, 0.35, 0], [1, 0.42, 0.06, 0.35], [0.8, 0.12, 0.03, 0.75], [0.2, 0.03, 0.01, 1]], [[0.9, 0], [0.7, 0.45], [0, 1]])),
         new SizeOverLife(curve(0.8, 1, 0.65, 0.1)), new Noise(cv(2.2), cv(4 * k))], at: [0, y, 0]},
      {system: {...base, startLife: iv(1.6, 3.2), startSpeed: iv(8 * k, 16 * k), startSize: iv(0.35 * k, 0.75 * k), startColor: new ConstantColor(new Vector4(1, 0.7, 0.3, 1)),
        maxParticle: 260, emissionOverTime: cv(46), shape: new ConeEmitter({radius: 3 * k, angle: 0.35}), material: mat(add),
        renderMode: RenderMode.StretchedBillBoard, speedFactor: 0.05},
       behaviours: [new Noise(cv(1.2), cv(9 * k)), new ApplyForce(new Vector3(0, -1, 0), cv(2 * k)),
         new ColorOverLife(grad([[1, 0.85, 0.5, 0], [1, 0.4, 0.1, 0.6], [0.6, 0.1, 0.02, 1]], [[1, 0], [1, 0.75], [0, 1]]))], at: [0, y + 2 * k, 0]},
      {system: {...base, startLife: iv(2.5, 3.5), startSpeed: iv(4 * k, 6 * k), startSize: iv(5 * k, 8 * k), startColor: new ConstantColor(new Vector4(0.42, 0.38, 0.36, 0.14)),
        maxParticle: 120, emissionOverTime: cv(10), shape: new ConeEmitter({radius: 2 * k, angle: 0.12}), material: mat(normal, tex.puff)},
       behaviours: [new ColorOverLife(grad([[1, 1, 1, 0], [1, 1, 1, 1]], [[0, 0], [1, 0.3], [0, 1]])), new SizeOverLife(curve(0.6, 1.1, 1.6, 2.1)),
         new Noise(cv(0.5), cv(2 * k)), new RotationOverLife(iv(-0.4, 0.4))], at: [0, y + 18 * k, 0]},
    ];
  };

  // smoke: a dense column lit warm from below (by an unseen fire) that cools to grey, and a lighter drift above
  const smoke = (k) => {
    const y = -20 * k;
    return [
      {system: {...base, startLife: iv(3, 4.5), startSpeed: iv(4 * k, 6 * k), startSize: iv(7 * k, 11 * k), startColor: white(0.55),
        maxParticle: 260, emissionOverTime: cv(24), shape: new ConeEmitter({radius: 3.5 * k, angle: 0.22}), material: mat(normal, tex.puff)},
       behaviours: [new ColorOverLife(grad([[1, 0.55, 0.3, 0], [0.78, 0.6, 0.54, 0.22], [0.62, 0.66, 0.76, 0.6], [0.5, 0.56, 0.7, 1]], [[0, 0], [0.7, 0.3], [0.8, 0.6], [0, 1]])),
         new SizeOverLife(curve(0.9, 1.5, 2.2, 2.9)), new Noise(cv(0.45), cv(2.5 * k)), new RotationOverLife(iv(-0.35, 0.35)),
         new ApplyForce(new Vector3(1, 0, 0.3), cv(1.6 * k))], at: [0, y, 0]},
      {system: {...base, startLife: iv(3, 4), startSpeed: iv(3 * k, 4 * k), startSize: iv(10 * k, 14 * k), startColor: white(0.25),
        maxParticle: 120, emissionOverTime: cv(9), shape: new ConeEmitter({radius: 5 * k, angle: 0.3}), material: mat(normal, tex.puff)},
       behaviours: [new ColorOverLife(grad([[0.82, 0.86, 0.98, 0], [0.62, 0.7, 0.86, 1]], [[0, 0], [1, 0.3], [0, 1]])),
         new SizeOverLife(curve(0.8, 1.5, 2.2, 3)), new Noise(cv(0.3), cv(2 * k)), new RotationOverLife(iv(-0.25, 0.25)),
         new ApplyForce(new Vector3(1, 0, 0.3), cv(2.2 * k))], at: [0, y + 10 * k, 0]},
    ];
  };

  // sparks: a fountain of burning metal that never runs dry, over a flash that opens it
  const sparks = (k) => {
    const y = -20 * k, fall = (g) => new ApplyForce(new Vector3(0, -1, 0), cv(g * k)), hot = [[1, 0.97, 0.85, 0], [1, 0.74, 0.3, 0.3], [1, 0.4, 0.08, 0.7], [0.6, 0.1, 0.02, 1]];
    return [
      {system: {...base, startLife: iv(1.1, 1.9), startSpeed: iv(24 * k, 50 * k), startSize: iv(0.16 * k, 0.36 * k), startColor: white(0.8), maxParticle: 1400, emissionOverTime: cv(300),
        shape: new ConeEmitter({radius: 1.1 * k, angle: 0.42}), material: mat(add), renderMode: RenderMode.StretchedBillBoard, speedFactor: 0.4},
       behaviours: [fall(38), new Noise(cv(1.1), cv(3 * k)), new ColorOverLife(grad(hot, [[1, 0], [1, 0.75], [0, 1]]))], at: [0, y, 0]},
      {system: {...base, startLife: iv(0.35, 0.8), startSpeed: iv(12 * k, 30 * k), startSize: iv(0.2 * k, 0.42 * k), startColor: white(1), maxParticle: 500, emissionOverTime: cv(240),
        shape: new ConeEmitter({radius: 0.6 * k, angle: 1.15}), material: mat(add), renderMode: RenderMode.StretchedBillBoard, speedFactor: 0.4},
       behaviours: [fall(34), new ColorOverLife(grad(hot, [[1, 0], [1, 0.6], [0, 1]]))], at: [0, y, 0]},
      {system: {...base, startLife: iv(0.12, 0.2), startSpeed: cv(0), startSize: iv(6 * k, 11 * k), startColor: white(0.12), maxParticle: 30, emissionOverTime: cv(30),
        shape: new SphereEmitter({radius: 0.5 * k}), material: mat(add)},
       behaviours: [new ColorOverLife(grad([[1, 0.92, 0.7, 0], [1, 0.55, 0.18, 1]], [[1, 0], [0, 1]]))], at: [0, y + k, 0]},
      {system: {...base, startLife: iv(1.6, 2.6), startSpeed: iv(5 * k, 9 * k), startSize: iv(5 * k, 9 * k), startColor: new ConstantColor(new Vector4(0.62, 0.42, 0.3, 0.12)), maxParticle: 80, emissionOverTime: cv(16),
        shape: new ConeEmitter({radius: 2 * k, angle: 0.5}), material: mat(normal, tex.puff)},
       behaviours: [new ColorOverLife(grad([[1, 0.8, 0.6, 0], [0.6, 0.6, 0.7, 1]], [[0, 0], [1, 0.25], [0, 1]])), new SizeOverLife(curve(0.6, 1.2, 1.8, 2.4)), new RotationOverLife(iv(-0.4, 0.4))], at: [0, y, 0]},
    ];
  };

  // magic: motes born on a ring lying flat in the scene, orbiting and rising into a swirling dome
  const magic = (k) => [
    {system: {...base, startLife: iv(1.5, 2.5), startSpeed: iv(0.2 * k, 0.8 * k), startSize: iv(0.35 * k, 1.15 * k), startColor: white(0.9), worldSpace: false,
      maxParticle: 900, emissionOverTime: cv(230), shape: new CircleEmitter({radius: 12 * k, thickness: 0.15}), material: mat(add)},
     behaviours: [new OrbitOverLife(cv(2.2)), new SizeOverLife(curve(0.2, 1, 1, 0)),
       new ColorOverLife(grad([[0.75, 0.55, 1, 0], [0.35, 0.85, 1, 0.5], [1, 0.6, 0.95, 1]], [[0, 0], [1, 0.2], [0, 1]])),
       new ApplyForce(new Vector3(0, 1, 0), cv(9 * k))], at: [0, -19 * k, 0], flat: true},
  ];

  return {
    // `light` colours the stage, `high` is the light's height over the ground, `bloom` is [strength, radius, threshold]
    fire: {layers: fire, light: 0xff7a2a, glow: 1.5, high: 11, bloom: [0.3, 0.6, 0.6], loops: true},
    smoke: {layers: smoke, light: 0xff8a48, glow: 1.1, high: 8, bloom: [0.2, 0.5, 0.7], loops: true},
    sparks: {layers: sparks, light: 0xffb050, glow: 1.5, high: 7, bloom: [0.32, 0.5, 0.7], loops: true},
    magic: {layers: magic, light: 0x7f7cff, glow: 1.5, high: 9, bloom: [0.5, 0.6, 0.4], loops: true},
  };
}
