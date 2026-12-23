// The glass finish of the overlay film (name bar and captions over footage). Original FrameCore Works code (Apache-2.0).
// Upstream's template stays as it is: this file is loaded after it and dresses what it built. The name stands on a plate
// of smoked glass that opens from the bar, with a bright edge and one sweep of light; each caption word rises as it is
// said and the word being said stands on a coloured chip. The ground stays transparent.
(() => {
  let W = 0, chips = [];
  const built = build;
  build = function (stage) {
    built(stage);
    const holder = $.bar.parentElement;
    holder.style.translate = "0 -44px";                      // the plate is taller than the bare text: keep it clear of the captions
    W = Math.ceil(Math.max($.name.getBoundingClientRect().width, $.role.getBoundingClientRect().width) / (stage.getBoundingClientRect().width / FILM.W)) + 92;
    holder.insertAdjacentHTML("afterbegin", `<div class="abs" data-k="fmPlate" style="left:-6px;top:-26px;width:${W}px;height:184px;border-radius:26px;overflow:hidden;
      background:linear-gradient(140deg,rgba(38,40,48,.80),rgba(16,17,22,.88) 60%,rgba(24,25,32,.84));box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.16),inset 0 2px 1px rgba(255,255,255,.34)">
      <div class="full" style="background:radial-gradient(70% 120% at 0% 100%,color-mix(in srgb,var(--accent) 42%,transparent),transparent 70%)"></div>
      <div class="abs" data-k="fmSweep" style="left:0;top:-40%;width:180px;height:180%;background:linear-gradient(90deg,#fff0,#ffffff52,#fff0);rotate:18deg"></div></div>
      <div class="abs" data-k="fmDrop" style="left:-6px;top:-26px;width:${W}px;height:184px;border-radius:26px;box-shadow:0 26px 60px rgba(0,0,0,.42);clip-path:none;z-index:-1"></div>`);
    $.bar.style.boxShadow = "0 0 26px color-mix(in srgb,var(--accent) 80%,transparent)";
    $.cap.style.background = "linear-gradient(180deg,rgba(38,40,48,.82),rgba(16,17,22,.90))";
    $.cap.style.boxShadow = "inset 0 0 0 1.5px rgba(255,255,255,.14),inset 0 2px 1px rgba(255,255,255,.28),0 20px 50px rgba(0,0,0,.4)";
    $.cap.style.borderRadius = "24px"; $.cap.style.overflow = "visible";
    chips = WORDS.map((_, i) => { const w = $["w" + i]; w.style.cssText += ";display:inline-block;padding:2px 13px;margin:0 -7px;border-radius:14px;transform-origin:50% 80%"; return w; });
    collect(stage);
  };
  const drawn = apply;
  apply = function (t) {
    drawn(t);
    const open = clamp(spring(t, B(2) + 0.08, 0.6, 0.86), 0, 1.03) * (1 - prog(t, B(13) + 0.1, 0.4, E.inOut));
    show($.fmPlate, open > 0.002); show($.fmDrop, open > 0.002);
    $.fmPlate.style.clipPath = `inset(0 ${((1 - Math.min(1, open)) * 100).toFixed(2)}% 0 0 round 26px)`;
    $.fmDrop.style.width = `${(W * Math.min(1, open)).toFixed(1)}px`; $.fmDrop.style.opacity = Math.min(1, open).toFixed(3);
    setT($.fmSweep, `translateX(${(-260 + (W + 480) * prog(t, B(2) + 0.45, 1.1, E.inOut)).toFixed(1)}px)`);
    chips.forEach((w, i) => {
      const at = WORDS[i][1], next = WORDS[i + 1] ? WORDS[i + 1][1] : LINE_END, now = t >= at && t < next;
      const pop = t < at ? 0 : Math.min(1.12, spring(t, at, 0.3, 0.55));
      w.style.background = now ? "var(--accent)" : "transparent";
      w.style.color = now ? "#15110a" : t >= at ? "#fff" : "rgba(255,255,255,.52)";
      setT(w, `translateY(${((1 - pop) * 10).toFixed(2)}px) scale(${(0.94 + 0.06 * pop + (now ? 0.05 * pulse(t, at, 0.3) : 0)).toFixed(4)})`);
    });
  };
})();
