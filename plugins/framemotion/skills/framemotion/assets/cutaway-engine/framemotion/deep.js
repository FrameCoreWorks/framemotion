// FrameMotion's deep-water look for the bundled piranha film: the same tour, body and page, shot at night under water.
// The upstream files stay as they are; this changes the paper colours before the stage is built, then the lights and
// the page's CSS, and adds beams from the surface and drifting plankton. Everything is a function of the film's time.
import * as THREE from 'three';
import {PAPER} from '../sims/piranha-shared/stage.js';
import {runPiranhaGreen} from '../sims/piranha-shared/sim_green.js';

const CSS = `
#app{background:#03141b!important}
.vp{color:#e8fff6!important}
.vp .haze{mix-blend-mode:screen!important;opacity:1!important;filter:blur(7px);
  background:conic-gradient(from calc(140deg + var(--sway,0deg)) at 46% -34%,transparent 0deg 9deg,rgba(120,255,214,.34) 13deg,transparent 18deg 25deg,rgba(150,255,226,.42) 30deg,rgba(150,255,226,.16) 33deg,rgba(140,250,235,.4) 37deg,transparent 43deg 50deg,rgba(120,240,230,.3) 55deg,transparent 60deg 66deg,rgba(120,240,230,.2) 70deg,transparent 74deg 360deg)!important;
  -webkit-mask-image:linear-gradient(#000,rgba(0,0,0,.45) 38%,transparent 82%);mask-image:linear-gradient(#000,rgba(0,0,0,.45) 38%,transparent 82%)}
.vp .head,.vp .nav{text-shadow:0 1px 10px rgba(1,16,22,.95),0 0 3px rgba(1,16,22,.9)}
.vp .head .ver em{color:#5dffb4!important}.vp .pill.on i{border-color:#02241a!important}.vp .pill.on i:after{border-left-color:#02241a!important}
.vp .dots{opacity:.25!important}
.vp .lang,.vp .pill,.vp .card,.vp .lab{background:rgba(6,36,44,.72)!important;border-color:rgba(120,255,214,.22)!important;color:#d9fff2!important;box-shadow:0 10px 30px rgba(0,0,0,.35)!important}
.vp .pill{color:#a9d8cd!important}.vp .pill.on{background:#17b865!important;color:#02241a!important;border-color:#6bffbd!important;box-shadow:0 0 26px rgba(40,255,160,.45)!important}
.vp .nav div{color:#6fa39b!important}.vp .nav div.on{color:#fff!important}.vp .nav div.on:before{background:#5dffb4!important}.vp .nav div.sub{color:#a9d8cd!important}
.vp .head .date,.vp .card .k,.vp .card .v small,.vp .foot .tm,.vp .lab span{color:#8fc4b9!important}
.vp .lab b{color:#fff!important}.vp .bar,.vp .foot .track{background:rgba(160,255,225,.16)!important}
.vp .foot .st{background:rgba(6,60,48,.9)!important;color:#7dffc2!important}`;

export function runDeep(TL) {
  Object.assign(PAPER, {top: '#083a46', mid: '#04222d', low: '#010a10', shadow: '#010609'});
  document.head.appendChild(Object.assign(document.createElement('style'), {textContent: CSS}));
  runPiranhaGreen(TL);
  let U = null;
  const dress = () => {
    const scene = window.PIRANHA.fish.root.parent, paper = scene.children.find((o) => o.renderOrder === -10);
    scene.environmentIntensity = 0.2;
    for (const o of scene.children) {
      if (o.isHemisphereLight) { o.color.set('#7fe9e0'); o.groundColor.set('#03202a'); o.intensity = 0.5; }
      if (o.isDirectionalLight) {
        if (o.castShadow) { o.color.set('#c9fff0'); o.intensity = 2.1; } else if (o.position.z < 0) { o.color.set('#35f0ff'); o.intensity = 5; } else { o.color.set('#1b7f9a'); o.intensity = 0.7; }
      }
    }
    // plankton: a child of the backdrop, so the film's ambient-occlusion pass leaves it out
    const n = 700, pos = new Float32Array(n * 3), rnd = new Float32Array(n * 2);
    let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < n; i++) { pos.set([(r() - 0.5) * 14, (r() - 0.4) * 8, (r() - 0.55) * 12], i * 3); rnd.set([r(), r()], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aR', new THREE.BufferAttribute(rnd, 2));
    U = {uT: {value: 0}, uPx: {value: devicePixelRatio || 1}};
    const dust = new THREE.Points(g, new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec2 aR; uniform float uT, uPx; varying float vA;
        void main(){ vec3 p = position; float a = aR.x * 6.28; p += vec3(sin(uT * .35 + a) * .22, mod(uT * (.05 + .09 * aR.y) + aR.x * 8., 8.) - 4., cos(uT * .3 + a * 2.) * .22);
          p.y = mod(p.y + 3., 8.) - 3.; vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; float s = (9. + 26. * aR.y * aR.y) / -v.z;
          gl_PointSize = uPx * clamp(s, 1.2, 26.); vA = (.35 + .65 * aR.y) * smoothstep(26., 6., s) * (.6 + .4 * sin(uT * 1.7 + a * 3.)); }`,
      fragmentShader: 'varying float vA; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.45, 1., .85) * vA * pow(max(0., 1. - d), 1.6), 1.); }'}));
    dust.frustumCulled = false; paper.add(dust);
  };
  (function wait() {
    const sim = window.SIM;
    if (!sim?.ready || !window.PIRANHA) return setTimeout(wait, 5);
    const render = sim.render.bind(sim), haze = document.querySelector('.vp .haze');
    dress();
    sim.render = (t) => { U.uT.value = t; haze?.style.setProperty('--sway', `${(2.2 * Math.sin(t * 0.5)).toFixed(3)}deg`); return render(t); };
    window.__lookReady = true;
  })();
}
