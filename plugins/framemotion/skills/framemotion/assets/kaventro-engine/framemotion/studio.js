// The studio finish of the app films (mobile and desktop). Original FrameCore Works code (Apache-2.0). Upstream's templates
// stay as they are: this file is loaded after them and wraps three of their functions. It gives the film
//   a wall   daylight through a window with a plant in front of it, in the film's own colours, moving slowly
//   a body   the phone or the window turns in space, with a real edge, a glass reflection and a shadow away from the light
// Everything comes from t. Where the film folds the device into its icon, the turn folds away with it.
(() => {
  const mobile = typeof PHONE !== "undefined", turn = { a: 0 };
  const LEAVES = Array.from({ length: 26 }, (_, i) => {
    const a = -2.95 + i * 0.075 + hash(i, 3) * 0.2, l = 260 + hash(i, 4) * 300, w = 22 + hash(i, 5) * 26;
    const x = 1180 + hash(i, 6) * 120, y = 1500 - hash(i, 7) * 520, ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
    const nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = (x + ex) / 2, my = (y + ey) / 2;
    return `M${x} ${y}Q${mx + nx} ${my + ny} ${ex} ${ey}Q${mx - nx} ${my - ny} ${x} ${y}Z`;
  }).join("");
  const PANES = [0, 1].flatMap((c) => [0, 1, 2].map((r) => `<rect x="${220 + c * 370}" y="${-80 + r * 420}" width="340" height="390" rx="6"/>`)).join("");
  const wall = () => `
    <div class="full" data-k="fmWall" style="background:
      radial-gradient(75% 60% at 24% 14%,#ffffffb8,#ffffff00 70%),
      radial-gradient(70% 60% at 88% 92%,color-mix(in srgb,var(--accent) 34%,transparent),transparent 72%),
      radial-gradient(60% 50% at 8% 96%,color-mix(in srgb,var(--accent) 16%,transparent),transparent 70%),
      linear-gradient(160deg,var(--bg) 10%,color-mix(in srgb,var(--bg) 78%,var(--ink)) 100%)"></div>
    <svg class="full" data-k="fmSun" viewBox="0 0 1440 1440" preserveAspectRatio="xMidYMid slice" style="overflow:visible;transform-origin:30% 20%">
      <defs><filter id="fmSoft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="16"/></filter>
      <filter id="fmLeaf" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="10"/></filter>
      <mask id="fmMask"><g filter="url(#fmLeaf)" fill="#000"><rect x="-900" y="-900" width="3600" height="3600" fill="#fff"/><path d="${LEAVES}" data-k="fmLeaves"/></g></mask></defs>
      <g mask="url(#fmMask)"><g transform="matrix(1 .22 -.34 1 330 -60)" fill="#fff" opacity=".62" filter="url(#fmSoft)">${PANES}</g></g>
    </svg>`;

  const SLABS = mobile ? 12 : 9, DEEP = mobile ? 1.9 : 1.6;
  const built = build;
  build = function (stage) {
    built(stage);
    const first = stage.firstElementChild, cam = mobile ? $.device : $.world;
    first.insertAdjacentHTML("afterend", wall());
    const room = document.createElement("div");
    room.className = "full";
    room.style.cssText = "perspective:3000px;transform-style:flat";
    const body = document.createElement("div");
    body.className = "full";
    body.style.cssText = "transform-style:preserve-3d";
    cam.before(room); room.append(body); body.append(cam);
    cam.style.transformStyle = "preserve-3d";
    // the thickness: the same rounded shape again and again, a little deeper each time
    const edge = mobile ? "linear-gradient(100deg,#6b716c,#2a2e2b 18%,#8d948e 50%,#2a2e2b 82%,#6b716c)" : "linear-gradient(100deg,#fff,#c9ccd2 40%,#e9ebee 60%,#b5b9c0)";
    cam.insertAdjacentHTML("afterbegin", `<div class="abs" data-k="fmShadow"></div>` + Array.from({ length: SLABS }, (_, i) =>
      `<div class="abs" data-k="fmSlab${i}" style="background:${edge};transform:translateZ(${(-DEEP * (SLABS - i)).toFixed(1)}px)"></div>`).join(""));
    cam.insertAdjacentHTML("beforeend", `<div class="abs" data-k="fmGlass" style="overflow:hidden;pointer-events:none"><div class="abs" data-k="fmShine" style="left:-60%;top:-20%;width:220%;height:140%;
      background:linear-gradient(112deg,#fff0 36%,#ffffff2e 42%,#ffffff12 49%,#fff0 49.4%,#fff0 52%,#ffffff1f 52.4%,#ffffff0a 57%,#fff0 60%)"></div></div>`);
    collect(stage);
    turn.body = body;
  };

  /** The body's outline r (in its own pixels), how solid it is (0 to 1), and the point of the stage it turns around. */
  function shape(r, k, cx, cy) {
    const on = k > 0.01;
    for (let i = 0; i < SLABS; i++) { rectCss($["fmSlab" + i], r); show($["fmSlab" + i], on); }
    rectCss($.fmShadow, r); rectCss($.fmGlass, r);
    show($.fmShadow, on); show($.fmGlass, on);
    $.fmGlass.style.opacity = k.toFixed(3);
    $.fmShadow.style.boxShadow = `${(34 * k).toFixed(1)}px ${(44 * k).toFixed(1)}px ${(46 * k).toFixed(1)}px color-mix(in srgb,var(--ink) ${(30 * k).toFixed(1)}%,transparent),${(90 * k).toFixed(1)}px ${(120 * k).toFixed(1)}px ${(150 * k).toFixed(1)}px color-mix(in srgb,var(--ink) ${(26 * k).toFixed(1)}%,transparent)`;
    $.fmShadow.style.transform = `translateZ(${-DEEP * SLABS - 2}px)`;
    Object.assign(turn, { k, cx, cy });
  }

  if (mobile) {
    const place = placeDevice;
    placeDevice = function (cam, rect, edge, buttons) {
      place(cam, rect, edge, buttons);
      const e = (PHONE.bezel + PHONE.frame) * edge;
      $.devShadow.style.boxShadow = "none";
      shape({ x: rect.x - e, y: rect.y - e, w: rect.w + 2 * e, h: rect.h + 2 * e, r: rect.r + e }, edge, cam.x + (rect.x + rect.w / 2) * cam.s, cam.y + (rect.y + rect.h / 2) * cam.s);
    };
  } else {
    const place = placeWorld;
    placeWorld = function (v, o = {}) {
      place(v, o);
      const { rect = FULL, chrome = 1, hw = 0, lid = 1 } = o, solid = chrome * (1 - hw) * (lid >= 1 ? 1 : 0);
      if (solid > 0) $.winShadow.style.boxShadow = "none";
      shape({ x: WIN.x + rect.x, y: WIN.y + rect.y, w: rect.w, h: rect.h, r: rect.r }, solid, FILM.W / 2 + (WIN.x + rect.x + rect.w / 2 - v.cx) * v.z, FILM.H / 2 + (WIN.y + rect.y + rect.h / 2 - v.cy) * v.z);
      $.lid.style.webkitBoxReflect = hw > 0.99 ? `below ${(LAPTOP.bezel + LAPTOP.deckH + 6) * 1}px linear-gradient(transparent 62%,#0003)` : "";
    };
  }

  const drawn = apply;
  apply = function (t) {
    turn.k = 0;
    drawn(t);
    // a slow, uneven turn; the first second swings in from the side
    const from = mobile ? B(3) + 0.5 : B(2), swing = Math.exp(-Math.max(0, t - from) * 1.5);
    const yaw = (mobile ? -13 + 25 * swing * -1 + 8 * Math.sin(t * 0.55 + 0.4) : -9 - 14 * swing + 5 * Math.sin(t * 0.5)) * turn.k;
    const pitch = (mobile ? 5 + 2.5 * Math.sin(t * 0.43 + 1) : 6 + 2 * Math.sin(t * 0.4)) * turn.k;
    turn.body.style.transformOrigin = `${(turn.cx ?? FILM.W / 2).toFixed(1)}px ${(turn.cy ?? FILM.H / 2).toFixed(1)}px`;
    turn.body.style.transform = turn.k > 0.001 ? `rotateX(${pitch.toFixed(3)}deg) rotateY(${yaw.toFixed(3)}deg) rotateZ(${(yaw * -0.12).toFixed(3)}deg) scale(${(1 - 0.09 * turn.k).toFixed(4)})` : "none";
    $.fmShine.style.transform = `translateX(${(yaw * 1.6 + 4 * Math.sin(t * 0.3)).toFixed(3)}%)`;
    $.fmSun.style.transform = `translate(${(18 * Math.sin(t * 0.21)).toFixed(2)}px,${(10 * Math.cos(t * 0.17)).toFixed(2)}px) scale(1.06)`;
    $.fmLeaves.style.transform = `rotate(${(1.6 * Math.sin(t * 0.7)).toFixed(3)}deg) translate(${(8 * Math.sin(t * 0.9)).toFixed(2)}px,0)`;
  };
})();
