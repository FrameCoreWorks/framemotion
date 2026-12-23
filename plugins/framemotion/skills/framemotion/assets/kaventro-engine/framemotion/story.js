// The studio finish of the launch film with the mascot (story). Original FrameCore Works code (Apache-2.0). Upstream's
// template stays as it is: this file is loaded after it and dresses the page it built. It gives the film
//   a wall   daylight through a window with a plant in front of it, in each scene's own colour, moving slowly
//   a body   the mascot in soft clay: light from the upper left, a dark side, a rim, a shadow on the floor
//   depth    the panels, cards and phone stand in space at a small angle, with an edge and a shadow, and settle slowly
// It only uses the properties the film leaves free (rotate, translate), so the film's own moves stay as written.
(() => {
  const LEAVES = Array.from({ length: 24 }, (_, i) => {
    const a = -2.95 + i * 0.08 + hash(i, 3) * 0.2, l = 240 + hash(i, 4) * 280, w = 20 + hash(i, 5) * 24;
    const x = 1560 + hash(i, 6) * 140, y = 1130 - hash(i, 7) * 420, ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
    const nx = -Math.sin(a) * w, ny = Math.cos(a) * w, mx = (x + ex) / 2, my = (y + ey) / 2;
    return `M${x} ${y}Q${mx + nx} ${my + ny} ${ex} ${ey}Q${mx - nx} ${my - ny} ${x} ${y}Z`;
  }).join("");
  const PANES = [0, 1, 2].flatMap((c) => [0, 1].map((r) => `<rect x="${260 + c * 360}" y="${-120 + r * 520}" width="330" height="490" rx="6"/>`)).join("");
  const WALLS = [];
  const wall = (id, tone) => {
    WALLS.push(id);
    return `<div class="full" style="background:
      radial-gradient(60% 75% at 26% 10%,#ffffffb0,#ffffff00 70%),
      radial-gradient(55% 75% at 92% 96%,color-mix(in srgb,var(--accent) 30%,transparent),transparent 72%),
      linear-gradient(158deg,${tone} 12%,color-mix(in srgb,${tone} 80%,var(--ink)) 100%)"></div>
    <svg class="full" data-k="fmSun${id}" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" style="overflow:visible">
      <defs><filter id="fmSoft${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="15"/></filter>
      <filter id="fmLeaf${id}" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
      <mask id="fmMask${id}"><g filter="url(#fmLeaf${id})" fill="#000"><rect x="-900" y="-900" width="3900" height="3000" fill="#fff"/><path d="${LEAVES}" data-k="fmLeaves${id}"/></g></mask></defs>
      <g mask="url(#fmMask${id})"><g transform="matrix(1 .2 -.36 1 470 -90)" fill="#fff" opacity=".6" filter="url(#fmSoft${id})">${PANES}</g></g>
    </svg>`;
  };

  // The mascot's flat shape gets a round body: three gradients inside its own outline.
  let bodies = 0;
  function clay(svg) {
    const path = svg.querySelector('path[fill="var(--accent)"]');
    if (!path || svg.querySelector("[data-fm-clay]")) return;
    const n = bodies++, d = path.getAttribute("d"), shine = path.nextElementSibling;
    svg.insertAdjacentHTML("afterbegin", `<defs>
      <radialGradient id="fmA${n}" cx=".34" cy=".2" r=".95"><stop offset="0" stop-color="color-mix(in srgb,var(--accent) 62%,#fff3dc)"/><stop offset=".32" stop-color="color-mix(in srgb,var(--accent) 90%,#ffd9a8)"/><stop offset=".68" stop-color="var(--accent)"/><stop offset="1" stop-color="color-mix(in srgb,var(--accent) 58%,#3a0d12)"/></radialGradient>
      <radialGradient id="fmB${n}" cx=".5" cy="1.02" r=".55"><stop offset="0" stop-color="#ffb27a" stop-opacity=".6"/><stop offset="1" stop-color="#ffb27a" stop-opacity="0"/></radialGradient>
      <radialGradient id="fmC${n}" cx=".42" cy=".42" r=".6"><stop offset=".8" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#ffd2b0" stop-opacity=".5"/></radialGradient>
      <radialGradient id="fmD${n}" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#2a0f05" stop-opacity=".5"/><stop offset=".55" stop-color="#2a0f05" stop-opacity=".22"/><stop offset="1" stop-color="#2a0f05" stop-opacity="0"/></radialGradient>
      <filter id="fmE${n}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="5"/></filter></defs>`);
    path.style.fill = `url(#fmA${n})`;
    path.insertAdjacentHTML("afterend", `<path data-fm-clay d="${d}" fill="url(#fmB${n})"/><path d="${d}" fill="url(#fmC${n})"/><ellipse cx="66" cy="52" rx="25" ry="13" fill="#fff" opacity=".5" transform="rotate(-32 66 52)" filter="url(#fmE${n})"/>
      <ellipse cx="52" cy="134" rx="15" ry="9" fill="#ff8d7a" opacity=".45" filter="url(#fmE${n})"/><ellipse cx="148" cy="134" rx="15" ry="9" fill="#ff8d7a" opacity=".45" filter="url(#fmE${n})"/>`);
    if (shine && shine.getAttribute("fill") === "none") shine.style.opacity = "0";
    const floor = svg.querySelector('ellipse[cy="204"]');
    if (floor) { floor.setAttribute("rx", "96"); floor.setAttribute("ry", "13"); floor.setAttribute("cx", "112"); floor.style.fill = `url(#fmD${n})`; }
    // eyes: a wet highlight that stays with the pupil, and a lid's shadow
    svg.querySelectorAll('circle[r="8"]').forEach((c) => {
      c.setAttribute("r", "9.5");
      c.insertAdjacentHTML("afterend", `<circle cx="${+c.getAttribute("cx") - 3}" cy="${+c.getAttribute("cy") - 3.6}" r="3" fill="#fff"/>`);
    });
  }

  const PLANES = { f1L: [9, 1], f1R: [-7, 0], f2L: [9, 1], f2R: [-7, 0], f3L: [9, 1], f3R: [-7, 0], phone: [-19, 0] };
  const built = build;
  build = function (stage) {
    built(stage);
    for (const [key, tone] of [["hookScene", "var(--bg)"], ["f1", "var(--field1)"], ["f2", "var(--field2)"], ["f3", "var(--field3)"], ["endScene", "var(--bg)"]]) {
      const el = $[key];
      el.insertAdjacentHTML("afterbegin", wall(key, tone));
      el.style.perspective = "2600px"; el.style.perspectiveOrigin = "50% 42%";
    }
    for (const key of Object.keys(PLANES)) {
      const el = $[key], phone = key === "phone";
      el.style.transformOrigin = PLANES[key][1] ? "0% 50%" : phone ? "50% 50%" : "100% 50%";
      if (phone) {
        el.style.background = "linear-gradient(105deg,#7a766d,#1b1a17 9%,#2c2a26 50%,#1b1a17 91%,#8d897f)";
        el.style.boxShadow = "-5px 3px 0 #4a473f,-9px 5px 0 #2b2925,-50px 60px 70px rgba(23,21,15,.34),-110px 130px 150px rgba(23,21,15,.22)";
        el.insertAdjacentHTML("beforeend", `<div class="abs" style="left:12px;top:12px;width:340px;height:736px;border-radius:48px;overflow:hidden;pointer-events:none"><div class="abs" data-k="fmPhoneShine" style="left:-60%;top:-20%;width:220%;height:140%;background:linear-gradient(112deg,#fff0 38%,#ffffff4d 44%,#ffffff1f 50%,#fff0 50.4%)"></div></div>`);
      } else {
        el.style.background = "linear-gradient(150deg,#fffefb,var(--panel) 45%,color-mix(in srgb,var(--panel) 90%,var(--ink)))";
        el.style.boxShadow = "inset 0 2px 0 #fff,inset 0 -3px 0 rgba(23,21,15,.10),0 5px 0 color-mix(in srgb,var(--panel) 82%,var(--ink)),26px 40px 50px rgba(23,21,15,.16),60px 96px 130px rgba(23,21,15,.16)";
      }
    }
    stage.querySelectorAll(".kit-card").forEach((c) => { c.style.boxShadow = "inset 0 2px 0 #fff,0 2px 0 var(--hair2),10px 16px 24px rgba(23,21,15,.10),24px 40px 60px rgba(23,21,15,.10)"; });
    $.icon.style.background = "radial-gradient(circle at 32% 18%,color-mix(in srgb,var(--accent) 66%,#fff0d6),var(--accent) 58%,color-mix(in srgb,var(--accent) 70%,#3a0d12))";
    $.icon.style.boxShadow = "inset 0 3px 3px rgba(255,255,255,.45),inset 0 -5px 8px rgba(60,10,0,.25),14px 22px 34px rgba(23,21,15,.26)";
    $.cta.style.boxShadow = "inset 0 2px 2px rgba(255,255,255,.4),inset 0 -4px 6px rgba(60,10,0,.2),10px 16px 28px rgba(23,21,15,.24)";
    stage.querySelectorAll("svg").forEach(clay);
    collect(stage);
  };

  const drawn = apply;
  apply = function (t) {
    drawn(t);
    const at = { f1L: K.f1, f1R: K.f1, f2L: K.f2, f2R: K.f2, f3L: K.f3, f3R: K.f3, phone: K.meet };
    for (const [key, [deg]] of Object.entries(PLANES)) {
      const s = Math.max(0, t - at[key]), swing = Math.exp(-s * 2.2), a = deg * (0.62 + 1.5 * swing) + deg * 0.1 * Math.sin(s * 0.8);
      $[key].style.rotate = `y ${a.toFixed(3)}deg`;
    }
    $.fmPhoneShine.style.transform = `translateX(${(-14 + 16 * Math.sin(t * 0.5)).toFixed(2)}%)`;
    for (const id of WALLS) {
      $["fmSun" + id].style.transform = `translate(${(18 * Math.sin(t * 0.21)).toFixed(2)}px,${(10 * Math.cos(t * 0.17)).toFixed(2)}px) scale(1.06)`;
      $["fmLeaves" + id].style.transform = `rotate(${(1.4 * Math.sin(t * 0.7)).toFixed(3)}deg) translate(${(8 * Math.sin(t * 0.9)).toFixed(2)}px,0)`;
    }
  };
})();
