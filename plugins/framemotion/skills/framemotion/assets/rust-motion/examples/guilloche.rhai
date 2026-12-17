// Guilloche that breathes: 180 ellipses, one function of time, on white. Props: font, line1, line2, tagline.
// Own work of FrameCore Works for the Rust Motion route; the numbers are a starting point, not a rule.

fn ease(x) { let c = if x < 0.0 { 0.0 } else if x > 1.0 { 1.0 } else { x }; 1.0 - (1.0 - c) * (1.0 - c) * (1.0 - c) }
fn clamp01(x) { if x < 0.0 { 0.0 } else if x > 1.0 { 1.0 } else { x } }

fn pt(x, y, c, s) { "" + (x * c - y * s) + " " + (x * s + y * c) + " " }

fn ell(rx, ry, ang_deg) {
    let a = ang_deg * PI() / 180.0;
    let c = cos(a);
    let s = sin(a);
    let k = 0.5522847;
    let kx = rx * k;
    let ky = ry * k;
    let d = "M " + pt(rx, 0.0, c, s);
    d += "C " + pt(rx, ky, c, s) + pt(kx, ry, c, s) + pt(0.0, ry, c, s);
    d += "C " + pt(-kx, ry, c, s) + pt(-rx, ky, c, s) + pt(-rx, 0.0, c, s);
    d += "C " + pt(-rx, -ky, c, s) + pt(-kx, -ry, c, s) + pt(0.0, -ry, c, s);
    d += "C " + pt(kx, -ry, c, s) + pt(rx, -ky, c, s) + pt(rx, 0.0, c, s) + "Z";
    d
}

fn render(ctx, props) {
    let FONT = props.font;
    let INK = "#0B0F1A";
    let ORG = "#FF4D00";
    let out = scene();
    let t = ctx.time;
    out.rect(0.0, 0.0, ctx.width.to_float(), ctx.height.to_float(), "#FFFFFF");

    // phase B: rosette moves up and shrinks (6.0 - 7.3 s)
    let m = ease((t - 6.0) / 1.3);
    let cy = 900.0 - 430.0 * m;
    let sc = 1.0 - 0.45 * m;
    let spin = t * 7.0;

    let rosette = scene();
    let n = 180;
    let grow = ease(t / 2.8);
    let shown = (n.to_float() * grow).to_int();
    for i in 0..shown {
        let fi = i.to_float();
        let rx = 430.0;
        let ry = 150.0 + 120.0 * sin(t * 1.3 + fi * 0.045) + 40.0 * sin(t * 0.7 - fi * 0.11);
        let ang = fi * (180.0 / n.to_float()) + spin;
        let accent = i % 12 == 0;
        let d = ell(rx, ry, ang);
        if accent {
            rosette.path(d, "", ORG, 2.6, 0.95);
        } else {
            rosette.path(d, "", INK, 1.2, 0.5);
        }
    }
    // pulsing core
    let core = 10.0 + 4.0 * sin(t * 4.0);
    rosette.circle(0.0, 0.0, core, ORG);
    rosette.circle_stroke(0.0, 0.0, 450.0, "#00000000", INK, 2.0);
    // group() scales the translation too (translate, then scale), so divide the target position by the scale
    out.group(rosette, (ctx.width.to_float() / 2.0) / sc, cy / sc, sc, 0.0, 1.0);

    // title: RUST / MOTION, per-letter stagger from 6.4 s
    let words = [props.line1, props.line2];
    let sizes = [210.0, 210.0];
    let bases = [905.0, 1105.0];
    for w in 0..2 {
        let word = words[w];
        let size = sizes[w];
        let full = measure_text(word, size, FONT).width;
        let x0 = (ctx.width.to_float() - full) / 2.0;
        for k in 0..word.len() {
            let ch = word.sub_string(k, 1);
            let pre = if k == 0 { 0.0 } else { measure_text(word.sub_string(0, k), size, FONT).width };
            let p = ease((t - 6.5 - w.to_float() * 0.25 - k.to_float() * 0.07) / 0.55);
            if p > 0.0 {
                let col = if w == 1 { INK } else { ORG };
                out.text_font(x0 + pre, bases[w] + (1.0 - p) * 70.0, ch, size, col, FONT);
            }
        }
    }
    let sub = ease((t - 7.6) / 0.6);
    if sub > 0.0 {
        let s = props.tagline;
        let sw = measure_text(s, 36.0, FONT).width;
        out.text_font((ctx.width.to_float() - sw) / 2.0, 1175.0, s, 36.0, "#5A6070", FONT);
        out.rect(540.0 - 60.0, 1195.0, 120.0 * sub, 4.0, ORG);
    }
    out
}
