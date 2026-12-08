/**
 * Amiya (Arknights) as a CooPanion figure for the kit's body (body.js).
 *
 * The drawing is cut into a sprite rig: every layer comes from one 2000x2300 PSD, so at rest the
 * parts line up pixel for pixel.  Rig space is the kit's logo space: x=128 under the body, soles at
 * y=256, one unit = model.units.S master pixels.  The long rabbit ears extend above the 280 box,
 * so the figure's view starts at y=-40.
 *
 * The face is painted into a live texture every frame (eyes, brows, mouth, blush, tears); the rest
 * is a mesh rig with springs for hair, ears, skirt and arms.
 */
import { createBody } from './body.js';
import { windowEdges } from './window-edges.js';

const f1 = n => Math.round(n * 100) / 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const bump = u => Math.sin(Math.PI * clamp(u, 0, 1));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const SVGNS = 'http://www.w3.org/2000/svg';

// the face texture covers this rect of the master drawing, one texel per master pixel
const FACE = { x: 694, y: 700, w: 621, h: 567 };
// the head's parallax warps act over this rect (rig units); the long hair below it stays put
const HEAD = [64.92, -36.31, 217.55, 132.01];

// the two brows on the master: outer/inner ends and the stretch of the brows texture each owns
const BROWS = [
  { outer: [883, 928], inner: [1006, 900] },
  { outer: [1268, 928], inner: [1094, 900] },
];
const BROW_SPLIT_MASTER = 1050;

function hinge([px, py], a, ty) {
  const c = Math.cos(a * Math.PI / 180), s = Math.sin(a * Math.PI / 180);
  return (u, v, x, y) => {
    const w = smooth(py - 6, py + 14, y), lx = x - px, ly = y - py;
    return [(lx * c - ly * s - lx) * w, ((lx * s + ly * c - ly) + ty) * w];
  };
}

/* ---------- springs ---------- */
function spring(k, c, lim = Infinity) {
  return {
    x: 0, v: 0,
    step(target, dt) {
      if (!Number.isFinite(target) || !Number.isFinite(dt)) return this.x;
      this.v += ((target - this.x) * k - this.v * c) * dt;
      this.x += this.v * dt;
      if (Math.abs(this.x) > lim) { this.x = Math.sign(this.x) * lim; this.v = 0; }
      return this.x;
    },
  };
}

function loadImage(url) {
  return new Promise((ok, bad) => { const im = new Image(); im.onload = () => ok(im); im.onerror = bad; im.src = url; });
}

export async function createAmiyaFigure(base = new URL('./', import.meta.url), opts = {}) {
  const createRig = (await import('./rig.js?v=3')).createRig;
  const model = opts.model || await (await fetch(new URL('model.json', base))).json();
  const asset = opts.asset || (p => new URL(p, base));
  const load = opts.loadImage || loadImage;
  const { S, X0, FEET } = model.units;
  const U = x => 128 + (x - X0) * S, V = y => 256 - (FEET - y) * S;
  const feat = model.feat;
  const EXPR = feat.expr;
  const accent = () => (model.schemes?.[0]?.accent) || '#1D9BF0';

  const loaded = {}, ready = {};
  function loadSet() {
    const key = 'amiya';
    if (loaded[key]) return loaded[key];
    const set = { tex: {}, img: {} };
    const texNames = [...new Set(model.parts.map(p => p.tex))];
    const exprImgs = new Set();
    for (const g of Object.values(EXPR)) {
      if (g.mouth) exprImgs.add(g.mouth.img);
      for (const b of g.blush) exprImgs.add(b.img);
      if (g.shadow) exprImgs.add(g.shadow.img);
      for (const side of ['L', 'R']) for (const p of Object.values(g.eyes[side])) if (p.img) exprImgs.add(p.img);
    }
    loaded[key] = Promise.all([
      ...texNames.map(async n => { set.tex[n] = await load(asset(`tex/${n}.png`)); }),
      load(asset(EXPR.yandere.shadow.img)).then(im => { set.tex.yandereShadow = im; }),
      ...[...exprImgs].map(async p => { set.img[p] = await load(asset(p)); }),
    ]).then(() => (ready[key] = set));
    return loaded[key];
  }
  let { tex, img } = await loadSet();
  let scheme = 'amiya';

  /* ---------- rig layout ---------- */
  const PV = model.pivots;
  const boxOf = id => model.parts.find(p => p.id === id).box;
  const rectOf = id => { const [x, y, w, h] = boxOf(id); return [x, y, x + w, y + h]; };
  const midOf = b => [U((b.outer[0] + b.inner[0]) / 2), V((b.outer[1] + b.inner[1]) / 2)];

  const deformers = {
    body: { kind: 'rot', pivot: PV.body },
    skirtSway: { kind: 'warp', parent: 'body', rect: rectOf('body_stand') },
    skirtSitSway: { kind: 'warp', parent: 'body', rect: rectOf('body_sit') },
    armNear: { kind: 'rot', parent: 'body', pivot: PV.armNear },
    armFar: { kind: 'rot', parent: 'body', pivot: PV.armFar },
    legBack: { kind: 'warp', parent: 'body', rect: rectOf('leg_back') },
    legFront: { kind: 'warp', parent: 'body', rect: rectOf('leg_front') },
    neck: { kind: 'rot', parent: 'body', pivot: PV.neck },
    headBack: { kind: 'warp', parent: 'neck', rect: HEAD },
    headMid: { kind: 'warp', parent: 'neck', rect: HEAD },
    headFeat: { kind: 'warp', parent: 'neck', rect: HEAD },
    headFront: { kind: 'warp', parent: 'neck', rect: HEAD },
    hairSway: { kind: 'warp', parent: 'headBack', rect: rectOf('hair_back') },
    bangsSway: { kind: 'warp', parent: 'headFront', rect: rectOf('bangs') },
    creases: { kind: 'warp', parent: 'headFeat', rect: rectOf('eye_creases') },
    earL: { kind: 'rot', parent: 'headMid', pivot: PV.earL },
    earR: { kind: 'rot', parent: 'headMid', pivot: PV.earR },
    earLbend: { kind: 'warp', parent: 'earL', rect: rectOf('rabbitear_L') },
    earRbend: { kind: 'warp', parent: 'earR', rect: rectOf('rabbitear_R') },
  };
  BROWS.forEach((b, i) => {
    const mid = midOf(b);
    deformers[`brow${i}`] = { kind: 'rot', parent: 'headFeat', pivot: mid };
    deformers[`browBend${i}`] = { kind: 'warp', parent: `brow${i}`, rect: rectOf(`brow${i}`) };
  });

  const parts = model.parts.map(p => ({ ...p }));
  // body_stand carries the skirt, so it sways from the waist down; body_sit from its own rect
  const standPart = parts.find(p => p.id === 'body_stand');
  if (standPart) standPart.parent = 'skirtSway';
  const sitPart = parts.find(p => p.id === 'body_sit');
  if (sitPart) sitPart.parent = 'skirtSitSway';
  const earLPart = parts.find(p => p.id === 'rabbitear_L');
  if (earLPart) earLPart.parent = 'earLbend';
  const earRPart = parts.find(p => p.id === 'rabbitear_R');
  if (earRPart) earRPart.parent = 'earRbend';

  parts.push({
    id: 'faceFx', tex: 'faceFx',
    box: [U(FACE.x), V(FACE.y), FACE.w * S, FACE.h * S],
    z: 9.00, parent: 'headFeat', grid: [6, 6],
  });
  // the yandere face shadow is its own multiply layer above the bangs, below the brows
  {
    const sb = EXPR.yandere.shadow.box;
    parts.push({
      id: 'yandereShadow', tex: 'yandereShadow',
      box: [U(sb[0]), V(sb[1]), (sb[2] - sb[0]) * S, (sb[3] - sb[1]) * S],
      z: 13.5, parent: 'headMid', blend: 'multiply',
    });
  }

  /* ---------- face painting ---------- */
  // The pack's face words map onto the 21 PSD expression groups.  think is a near-copy of neutral
  // in this drawing, so it is carried by the brows + head tilt; expect adds the star burst.
  const EXPR_GROUP = {
    neutral: 'neutral', happy: 'happy', wink: 'wink', love: 'love', shy: 'shy',
    surprised: 'surprised', angry: 'angry', sad: 'sad', sleepy: 'sleepy',
    thinking: 'think', smug: 'proud', pout: 'curious', worried: 'worried',
    determined: 'serious', flustered: 'drag', scared: 'afraid', excited: 'expect',
    cry: 'cry', confused: 'confused', content: 'happy', waking: 'sleepy',
    squeeze: 'cry', bowing: 'neutral', dizzy: 'confused', dragged: 'drag',
    listening: 'neutral', run: 'neutral', sleep: 'sleep',
    yandere: 'yandere', curious: 'curious', expect: 'expect', serious: 'serious',
    proud: 'proud', afraid: 'afraid', think: 'think', drag: 'drag',
  };
  const exprOf = f => EXPR_GROUP[f] || (EXPR[f] ? f : 'neutral');
  const faceCv = document.createElement('canvas');
  faceCv.width = FACE.w; faceCv.height = FACE.h;
  const fg = faceCv.getContext('2d');
  const prevFaceCv = document.createElement('canvas');
  prevFaceCv.width = FACE.w; prevFaceCv.height = FACE.h;
  const pfg = prevFaceCv.getContext('2d');
  let lastFaceName = null, faceBlend = 0;
  let earTapSide = null, earTapAge = 0;
  let footSeg = -1, footFace = 'flustered';
  let yandereK = 0;
  const eyeCv = { L: document.createElement('canvas'), R: document.createElement('canvas') };
  const eyeCtx = { L: eyeCv.L.getContext('2d'), R: eyeCv.R.getContext('2d') };

  function drawAt(b, dx = 0, dy = 0, alpha = 1) {
    fg.globalAlpha = alpha;
    fg.drawImage(img[b.img], b.box[0] + dx - FACE.x, b.box[1] + dy - FACE.y);
    fg.globalAlpha = 1;
  }

  const eyeBox = e => (e && (e.whole || e.ball || e.iris || e.slash || e.lash || {}).box) || null;

  function paintStreams(ex, t) {
    fg.save();
    ['L', 'R'].forEach((side, i) => {
      const b = eyeBox(ex.eyes[side]);
      if (!b) return;
      const [bx0, , bx1, by1] = b, w = (bx1 - bx0) * (side === 'L' ? .22 : .2);
      const x = bx0 + (bx1 - bx0) * (side === 'L' ? .78 : .22) - FACE.x, y0 = by1 - 6 - FACE.y;
      const y1 = Math.min(FACE.h - 4, y0 + 105), wob = 4 * Math.sin(t * 6 + i);
      fg.save();
      fg.translate(x, y1); fg.scale(.5, .5); fg.translate(-x, -y1);
      const gr = fg.createLinearGradient(0, y0, 0, y1);
      gr.addColorStop(0, 'rgba(120,195,255,.95)'); gr.addColorStop(1, 'rgba(120,195,255,.3)');
      fg.fillStyle = gr;
      fg.beginPath();
      fg.moveTo(x - w * .15, y0);
      fg.bezierCurveTo(x - w * .5 + wob, y0 + 25, x - w * .55 + wob, y1 - 20, x - w * .4, y1);
      fg.quadraticCurveTo(x, y1 + 6, x + w * .4, y1);
      fg.bezierCurveTo(x + w * .55 + wob, y1 - 20, x + w * .5 + wob, y0 + 25, x + w * .15, y0);
      fg.closePath(); fg.fill();
      fg.restore();
    });
    fg.restore();
  }

  function paintEye(side, e, shut, lx, ly) {
    if (!e) return;
    const open = Math.max(.04, 1 - shut);
    if (e.whole) {
      const b = e.whole.box, cx = (b[0] + b[2]) / 2, bottom = b[3];
      fg.save();
      fg.translate(-FACE.x, -FACE.y);
      fg.translate(cx, bottom); fg.scale(1, open); fg.translate(-cx, -bottom);
      fg.drawImage(img[e.whole.img], b[0], b[1]);
      fg.restore();
      return;
    }
    const parts = ['ball', 'iris', 'slash', 'lash'].map(k => e[k]).filter(Boolean);
    if (!parts.length) return;
    const ux0 = Math.min(...parts.map(p => p.box[0])), uy0 = Math.min(...parts.map(p => p.box[1]));
    const ux1 = Math.max(...parts.map(p => p.box[2])), uy1 = Math.max(...parts.map(p => p.box[3]));
    const pad = 10, W = ux1 - ux0 + pad * 2, H = uy1 - uy0 + pad * 2;
    const cv = eyeCv[side], g = eyeCtx[side];
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ox = ux0 - pad, oy = uy0 - pad;
    g.setTransform(1, 0, 0, 1, -ox, -oy);
    g.globalCompositeOperation = 'source-over';
    g.clearRect(ox, oy, W, H);
    if (e.ball) g.drawImage(img[e.ball.img], e.ball.box[0], e.ball.box[1]);
    const ix = clamp(lx * 1.2, -8, 8), iy = clamp(ly * .8, -6, 6);
    if (e.iris) {
      g.globalCompositeOperation = 'source-atop';
      g.drawImage(img[e.iris.img], e.iris.box[0] + ix, e.iris.box[1] + iy);
      if (e.heart) g.drawImage(img[e.heart.img], e.heart.box[0] + ix * .6, e.heart.box[1] + iy * .6);
      g.globalCompositeOperation = 'source-over';
    }
    const lash = e.slash || e.lash;
    if (lash) g.drawImage(img[lash.img], lash.box[0], lash.box[1]);
    g.setTransform(1, 0, 0, 1, 0, 0);
    const b = (e.ball || e.iris || lash).box, cx = (b[0] + b[2]) / 2, bottom = b[3];
    fg.save();
    fg.translate(-FACE.x, -FACE.y);
    fg.translate(cx, bottom); fg.scale(1, open); fg.translate(-cx, -bottom);
    fg.drawImage(cv, ox, oy);
    fg.restore();
  }

  function paintMouth(ex, o, fc, t) {
    const m = ex.mouth;
    if (!m) return;
    const talk = o.talk || 0;
    const gapOpen = clamp((Math.max(fc.gap[0], fc.gap[1]) - 50) / 14, 0, 1);
    const open = Math.max(talk * (.35 + .45 * Math.abs(Math.sin(t * 17))),
      (o.face === 'sleepy' || o.face === 'waking') ? gapOpen : 0);
    const b = m.box, cx = (b[0] + b[2]) / 2;
    const h = Math.max(1, b[3] - b[1]);
    const maxSy = Math.max(1, (FACE.y + FACE.h - 4 - b[1]) / h);
    const sy = Math.min(1 + open * .5, 1.4, maxSy);
    fg.save();
    fg.translate(cx - FACE.x, b[1] - FACE.y);
    fg.scale(1, sy);
    fg.drawImage(img[m.img], b[0] - cx, 0);
    fg.restore();
  }

  // These expressions draw their own closed eyes; blinking would squash them shut a second time.
  const NO_BLINK = new Set(['happy', 'sleep', 'cry']);

  function paintFace(fc, o, t, dt = 1 / 60) {
    const exName = exprOf(o.face);
    if (exName !== lastFaceName) {
      if (lastFaceName) {
        pfg.setTransform(1, 0, 0, 1, 0, 0);
        pfg.clearRect(0, 0, FACE.w, FACE.h);
        pfg.drawImage(faceCv, 0, 0);
        faceBlend = 1;
      }
      lastFaceName = exName;
    }
    fg.setTransform(1, 0, 0, 1, 0, 0);
    fg.clearRect(0, 0, FACE.w, FACE.h);
    const ex = EXPR[exName] || EXPR.neutral;
    const bl = clamp(.35 + (fc.blush || 0) * .9, 0, 1);
    for (const b of ex.blush) drawAt(b, 0, 0, bl);
    if (fc.streams) paintStreams(ex, t);
    const shut = NO_BLINK.has(exName) ? 0 : Math.max(o.blink || 0, o.eyeClose || 0);
    const lx = clamp(o.look[0], -6, 6), ly = clamp(o.look[1], -5, 5);
    paintEye('L', ex.eyes.L, shut, lx, ly);
    paintEye('R', ex.eyes.R, shut, lx, ly);
    paintMouth(ex, o, fc, t);
    if (faceBlend > 0) {
      fg.globalAlpha = faceBlend;
      fg.drawImage(prevFaceCv, 0, 0);
      fg.globalAlpha = 1;
      faceBlend = Math.max(0, faceBlend - dt / .22);
    }
  }

  /* ---------- mounting ---------- */
  const VIEW = model.view;
  let fo = null, canvas = null, fxG = null, backFxG = null, rootG = null, rig = null, mountedIn = null, pxScale = 0, frameN = 0;

  function mount(petG) {
    petG.textContent = '';
    rig?.dispose();
    rig = null;
    const box = (el) => {
      el.setAttribute('x', VIEW[0]); el.setAttribute('y', VIEW[1]);
      el.setAttribute('width', VIEW[2] - VIEW[0]); el.setAttribute('height', VIEW[3] - VIEW[1]);
      return el;
    };
    canvas = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas');
    fo = box(document.createElementNS(SVGNS, 'foreignObject'));
    canvas.style.cssText = 'width:100%;height:100%;display:block';
    fo.appendChild(canvas);
    fxG = document.createElementNS(SVGNS, 'g');
    backFxG = document.createElementNS(SVGNS, 'g');
    rootG = document.createElementNS(SVGNS, 'g');
    rootG.append(backFxG, fo, fxG);
    petG.append(rootG);
    rig = createRig(canvas, { deformers, parts, view: VIEW });
    for (const n in tex) rig.upload(n, tex[n]);
    mountedIn = petG; pxScale = 0;
  }

  function fitCanvas() {
    const m = mountedIn?.getScreenCTM();
    if (!m) return;
    const k = Math.hypot(m.c, m.d) * (window.devicePixelRatio || 1) * 1.25;
    if (Math.abs(k - pxScale) / (pxScale || 1) < .08) return;
    pxScale = k;
    canvas.width = Math.max(16, Math.round((VIEW[2] - VIEW[0]) * Math.min(k, 6)));
    canvas.height = Math.max(16, Math.round((VIEW[3] - VIEW[1]) * Math.min(k, 6)));
  }

  /* ---------- per-frame state ---------- */
  const sp = {
    hair: spring(55, 7, 1.8), hairY: spring(50, 8, 1.2), bangs: spring(110, 10, 1.6),
    skirt: spring(100, 9, 1.6), skirtY: spring(90, 10, 1.1),
    head: spring(70, 10, 9), armN: spring(60, 9, 180), armF: spring(60, 9, 125),
    earL: spring(120, 12, 18), earR: spring(110, 12, 18),
    earLBend: spring(90, 12, 6), earRBend: spring(90, 12, 6),
  };
  let lastT = null, prevTilt = 0, prevYaw = 0, prevLow = 0, headTilt = 0, fx = '', fxBack = '';
  const GROUP = {
    air: [1, 1], flying: [1, 1], swimming: [1, 1], cling: [1, 1], climb: [1, 1],
    drag: [1, 1], crouch: [1, 1], land: [1, 1], walk: [1, .5], run: [1, .5], dance: [.6, 0],
  };
  let wTilt = 0, wLean = 0, facing = 1;
  let sitK = 0, walkK = 0, runK = 0, swingK = 0, flyK = 0, climbK = 0, swimK = 0, swimPhase = 0;
  let prevEarL = 0, prevEarR = 0;
  const groupTilt = (mode, tilt, lean) =>
    (mode === 'climb' || mode === 'cling') ? 0 : tilt * wTilt + lean * wLean + runK * 11 * facing;
  const st = { z: {}, alpha: {} };

  const HEAD_TILT = { shy: 7, thinking: -8, smug: -6, pout: -4, confused: -7, worried: 3, cry: 4 };
  const HEAD_PITCH = { sad: .35, cry: .45, worried: .15 };
  const BROW_SPLIT = U(BROW_SPLIT_MASTER);
  const both = (y, a = 0, f = 0, x = 0) => [[y, a, f, x], [y, a * .6, f * .6, x * .6]];
  const BROW = {
    surprised: both(30, 4, 10), excited: both(19, 2, 8),
    happy: both(9, 0, 5), love: both(9, 4, 5), listening: both(9, 0, 4), waking: both(6, 6),
    wink: [[9, 0, 5, 0], [-5, 0, 3, 0]],
    angry: both(-12, -40, -5, 7), yandere: both(-10, -26, -4, 5), determined: both(-5, -26, -3, 4), pout: both(-5, -20, -5, 4), run: both(2, -11, -3),
    squeeze: both(-11, -13, -7, 5), shy: both(0, 14, -4, 3),
    sad: both(-9, 28, -2, 5), cry: both(-9, 34, -4, 7), worried: both(-5, 22, 0, 4), scared: both(5, 24, 0, 4),
    flustered: both(2, 20, 0, 3), dragged: both(-4, 22, 0, 5),
    sleepy: both(-9, 2, -4), sleep: both(-9, 4, -2), content: both(-3, 0, 3), bowing: both(-3, 3),
    dizzy: [[11, 13, 0, 0], [-5, -9, 0, 0]], thinking: [[-5, -13, -4, 3], [13, 4, 5, 0]],
    smug: [[-7, -16, 0, 0], [13, -5, 4, 0]], confused: [[-9, -11, -4, 2], [20, 6, 7, 0]],
  };
  const BROW_RATE = { surprised: 18, scared: 18, excited: 14, angry: 16, dragged: 16, squeeze: 16, sad: 4, cry: 4, worried: 6, sleepy: 3, sleep: 3, content: 4 };
  const BROW_STILL = new Set(['angry', 'yandere', 'sad', 'cry', 'sleepy', 'sleep', 'squeeze', 'dizzy']);
  const browNow = [[0, 0, 0, 0], [0, 0, 0, 0]];
  let browFlashAt = -Infinity, talkedAt = -Infinity;

  function draw(petG, fc, o) {
    if (mountedIn !== petG || !petG.contains(fo)) mount(petG);
    if (frameN++ % 20 === 0) fitCanvas();
    const t = o.t, dt = lastT == null ? 1 / 60 : clamp(t - lastT, 0, .05);
    lastT = t;
    // z overrides and alphas are per frame; a climb or wave must not leave the arm in front afterwards
    st.z = {};
    st.alpha = {};
    const mode = o.mode || 'idle';
    let face = o.face || 'neutral';
    // climbing is the squint-smile pose in the reference
    if (mode === 'climb' || mode === 'cling') face = 'happy';
    let footBlink = 0;
    if (o.footHold) {
      const si = Math.floor(t / 5);
      if (si !== footSeg) {
        footSeg = si;
        footFace = ['flustered', 'scared', 'angry', 'yandere'][Math.floor(Math.random() * 4)];
      }
      const seg = t % 5;
      face = footFace;
      footBlink = seg < .28 ? Math.sin(Math.PI * seg / .28) : 0;
    } else footSeg = -1;
    yandereK = lerp(yandereK, exprOf(face) === 'yandere' ? 1 : 0, ease(7, dt));
    // held by the feet: the three startled faces sweat, the yandere one gets the anger mark
    const fx = o.footHold ? { ...fc, sweat: exprOf(face) !== 'yandere', anger: exprOf(face) === 'yandere' } : fc;

    const facingK = Math.sign(o.facing || 1);
    facing = facingK;
    const walking = mode === 'walk' || mode === 'run';
    const held = mode === 'drag';
    const airborne = mode === 'air' || mode === 'flying';

    swimK = lerp(swimK, mode === 'swimming' ? 1 : 0, ease(5, dt));
    swimPhase += (1.05 + 1.1 * clamp((o.speed || 0) / 320, 0, 1)) * Math.PI * 2 * dt;
    sitK = lerp(sitK, clamp(o.sit ?? 0, 0, 1), ease(12, dt));
    const low = o.low || 0;
    const lowV = (low - prevLow) / Math.max(dt, 1e-3); prevLow = low;
    const breath = Math.sin(t * (mode === 'sleep' ? 1.7 : 2.4));

    // head: tilt toward what she looks at, nod with sleep, wobble with dizzy
    let tiltT = o.look[0] * .7 + Math.sin(t * .9) * 1.2 + o.look[1] * .4;
    if (mode === 'sleep') tiltT += 6;
    tiltT += HEAD_TILT[face] || 0;
    if (face === 'dizzy') tiltT += 3 * Math.sin(t * 4.5);
    if (held) tiltT += o.swing * .25;
    tiltT -= swimK * 10;
    headTilt = sp.head.step(clamp(tiltT, -9, 9), dt);

    const [gT, gL] = GROUP[mode] || [0, 0];
    const bend = (o.tilt ?? 0) * (1 - wTilt) + (o.lean ?? 0) * Math.sign(o.facing || 1) * (1 - wLean);
    wTilt = lerp(wTilt, gT, ease(10, dt)); wLean = lerp(wLean, gL, ease(10, dt));

    const g = o.gesture, gk = g ? g.k : 0;
    const env = (a, b) => smooth(0, a, gk) * (1 - smooth(b, 1, gk));
    const nod = g?.kind === 'nod' ? Math.sin(gk * Math.PI * 2) ** 2 * (1 - .3 * gk) : 0;
    const shake = g?.kind === 'shake' ? Math.sin(gk * Math.PI * 6) * smooth(0, .12, gk) * (1 - gk) : 0;
    const wave = g?.kind === 'wave' ? env(.15, .8) : 0;
    const bow = g?.kind === 'bow' ? env(.25, .7) : 0;
    const shiver = g?.kind === 'shiver' ? env(.08, .85) : 0;
    const flap = g?.kind === 'flap' ? env(.05, .75) : 0;
    const gNeck = nod * 7 + shake * 2.5 + bow * 10 + wave * 4, gYaw = shake * 1.1;
    const headA = headTilt + gNeck;
    const tiltVel = (headA - prevTilt) / Math.max(dt, 1e-3); prevTilt = headA;
    const yawVel = (gYaw - prevYaw) / Math.max(dt, 1e-3); prevYaw = gYaw;
    const angleX = clamp(clamp(o.look[0] / 5, -1, 1) * .9 + gYaw, -1.4, 1.4);
    const angleY = clamp(clamp(o.look[1] / 4, -1, 1) * .7 + (mode === 'sleep' ? .8 : 0) + (HEAD_PITCH[face] || 0) + nod * .9 + bow * .5, -1.4, 1.4);

    /* springs */
    const sway = clamp(o.swing / 26, -1.6, 1.6);
    flyK = lerp(flyK, mode === 'flying' ? 1 : 0, ease(4, dt));
    climbK = lerp(climbK, (mode === 'cling' || mode === 'climb') ? 1 : 0, ease(7, dt));
    const up = airborne || held ? 1 : 0;
    const hair = sp.hair.step(sway * 1.1 - tiltVel * .004 - yawVel * .02 + (walking ? -.25 : 0) - runK * .5
      + flyK * (.3 + Math.sin(t * 2.1) * .28) + swimK * (.5 + Math.sin(t * 1.8) * .2) + climbK * .35, dt);
    const hairY = sp.hairY.step(up * -1 + flyK * 1.3 + swimK * 1.15 + climbK * .6 + lowV * .006, dt);
    const bangs = sp.bangs.step(sway * .7 - tiltVel * .004 - yawVel * .03 + flyK * (.16 + Math.sin(t * 2.3) * .14)
      + swimK * (.22 + Math.sin(t * 2.0) * .12) + climbK * .25, dt);
    const skirt = sp.skirt.step(sway * .8 + (walking ? -.2 : 0) + flyK * (.26 + Math.sin(t * 1.7) * .16) + swimK * (.3 + Math.sin(t * 1.5) * .16), dt);
    const flare = sp.skirtY.step(up * .8 + flyK * .3 + swimK * .35 + sitK * .6 + climbK * .25 + clamp(-lowV * .01, -.3, .6), dt);

    // The ears are the character's readiest tell: they lag behind every head turn and stream back
    // when she runs, flies or hangs on a window.  A second spring bends the tip for follow-through.
    const earTrail = (runK * 9 + flyK * 7 + climbK * 4 + (walking ? 1.5 : 0)) * -facingK;
    const earLT = clamp(-tiltVel * .030 - yawVel * .040 + sway * 1.3 + earTrail
      + Math.sin(t * 1.6) * 1.2 + (face === 'surprised' || face === 'scared' ? -3 : 0), -16, 16);
    const earRT = clamp(-tiltVel * .026 - yawVel * .040 + sway * 1.1 + earTrail * .9
      + Math.sin(t * 1.8 + 1) * 1.2 + (face === 'surprised' || face === 'scared' ? -2 : 0), -16, 16);
    let earLA = sp.earL.step(earLT, dt), earRA = sp.earR.step(earRT, dt);
    if (earTapSide) {
      earTapAge += dt;
      const dur = .48;
      if (earTapAge >= dur) earTapSide = null;
      else {
        const k = 1 - earTapAge / dur;
        const osc = Math.sin(earTapAge * 62);
        if (earTapSide === 'L') earLA += osc * 18 * k;
        else earRA += osc * 18 * k;
      }
    }
    const dEarL = (earLA - prevEarL) / Math.max(dt, 1e-3), dEarR = (earRA - prevEarR) / Math.max(dt, 1e-3);
    prevEarL = earLA; prevEarR = earRA;
    const earLBend = sp.earLBend.step(clamp(-dEarL * .012, -4, 4), dt);
    const earRBend = sp.earRBend.step(clamp(-dEarR * .012, -4, 4), dt);

    /* legs */
    let legA = o.legs.map(l => -Math.atan2(l[2] - l[0], Math.max(4, l[3] - l[1])) * 180 / Math.PI);
    const lift = o.legs.map(l => clamp(29 - Math.hypot(l[2] - l[0], l[3] - l[1]), -8, 20));
    if (climbK > .01) legA = legA.map(a => a * .45);
    const sitIn = smooth(.44, .54, sitK), plop = Math.sin(Math.PI * smooth(.3, .8, sitK));

    /* arms */
    walkK = lerp(walkK, walking ? 1 : 0, ease(8, dt));
    runK = lerp(runK, mode === 'run' ? 1 : 0, ease(7, dt));
    let aN = 0, aF = 0, swing = walking ? 1 : 0;
    if (airborne) { aN = 70; aF = -60; }
    if (mode === 'air' && o.airKind === 'throw') {
      const flail = Math.max(0, 1 - (o.modeT || 0) / 1.1);
      aN += flail * 26 * Math.sin(t * 12.5); aF -= flail * 20 * Math.sin(t * 12.5 + 1.1);
    }
    if (flyK > .01) { aN = lerp(aN, 10, flyK); aF = lerp(aF, -10, flyK); }
    if (swimK > .01) {
      const pad = Math.sin(swimPhase);
      aN = lerp(aN, 38 + 26 * pad, swimK);
      aF = lerp(aF, -(38 - 26 * pad), swimK);
    }
    if (held) { aN = 70 + 16 * Math.sin(t * 13); aF = -50 - 12 * Math.sin(t * 13 + 1.3); }
    if (sitK > .5 && !walking) { aN = lerp(aN, -10, sitK); aF = lerp(aF, 8, sitK); }
    if (face === 'happy' || face === 'love') { aN += 20 + 5 * Math.sin(t * 8); aF -= 16 + 4 * Math.sin(t * 8); }
    if (face === 'angry') { aN = 18 + 3 * Math.sin(t * 30); aF = -16 - 3 * Math.sin(t * 30); swing = 0; }
    if (face === 'determined') { aN = 12; aF = -10; swing = 0; }
    if (face === 'excited') { aN += 30; aF -= 24; }
    if (mode === 'dance') { const b = Math.sin((o.modeT || 0) * Math.PI * 2 * 1.1); aN = 14 + 22 * Math.max(0, b); aF = -8 - 20 * Math.max(0, -b); }
    if (runK > .001) { aN = lerp(aN, 34, runK); aF = lerp(aF, -30, runK); }
    if (wave) aN = lerp(aN, 135, wave);
    if (shiver) { aN = lerp(aN, -10, shiver); aF = lerp(aF, 8, shiver); }
    if (climbK > .001) {
      // near hand (arm_L) crosses in front of the body, far hand (arm_R) reaches from behind
      const reachN = -105, reachF = -86;
      aN = lerp(aN, reachN, climbK);
      aF = lerp(aF, reachF, climbK);
    }
    if (o.footHold) { aN = 72 + 30 * Math.sin(t * 13); aF = -72 - 26 * Math.sin(t * 13 + 1); swing = 0; }
    swingK = lerp(swingK, swing, ease(8, dt));
    const gait = swingK * (1 - runK) * (1 - wave) * (1 - shiver) * .5;
    const armN = sp.armN.step(aN, dt) - legA[0] * gait + wave * 13 * Math.sin(t * 15)
      + shiver * 1.4 * Math.sin(t * 47) + flap * 9 * Math.sin(t * 24) + flyK * 5 * Math.sin(t * 2.2);
    const armF = sp.armF.step(aF, dt) - legA[1] * gait - shiver * 1.2 * Math.sin(t * 43 + 1)
      - flap * 9 * Math.sin(t * 24 + 1) + flyK * 4 * Math.sin(t * 2.2 + .9);

    /* deformer states */
    st.body = {
      a: -sway * 1.2 + (held ? o.swing * .15 : 0),
      ty: low - 1.3 * sitK,
      sx: (1 + .006 * breath + .04 * plop) * (1 - .03 * shiver),
      sy: 1 - .012 * breath - .06 * plop,
    };
    st.waist = { a: bow * 16 + climbK * (o.lean ?? 0) * .22 };
    st.skirtSway = {
      fn: (u, v) => {
        const k = v * v;
        return [skirt * 4 * k + flare * (u - .45) * 9 * v, -flare * k * 2.5];
      },
    };
    st.skirtSitSway = { fn: (u, v) => [skirt * 1.2 * v * v, -Math.max(0, breath) * .3 * v] };
    st.alpha.body_stand = 1 - sitIn;
    st.alpha.body_sit = sitIn;
    st.alpha.leg_back = st.alpha.leg_front = 1 - smooth(.42, .52, sitK);
    st.armNear = { a: armN };
    st.armFar = { a: armF };
    if (climbK > .001) {
      const grab = clamp(o.climbGrab ?? 0, 0, 1);
      // global shoulder pivot stays put; the whole near arm slides 8 units left and 6 down
      st.armNear.a = -105 * climbK;
      st.armNear.tx = (lerp(6.5, 11.5, grab) - 21) * climbK;
      st.armNear.ty = (1 - 5 * grab) * climbK;
      // the far hand is round the back of the frame and out of sight
      st.alpha.arm_far = climbK > .02 ? 0 : 1;
    }
    // a waving hand comes in front of the sidelock, beside the cheek — but only while waving
    if (wave > .01) {
      st.armNear.tx = (st.armNear.tx || 0) - 4.5 * wave;
      st.armNear.ty = (st.armNear.ty || 0) + 1.5 * wave;
    }
    const behind = o.legs.map(l => Math.max(0, l[0] - l[2]) * .3 * walkK);
    st.legBack = { fn: hinge(PV.legBack, lerp(legA[0], -52, sitK), (-lift[0] * .9 - behind[0]) * (1 - sitK)) };
    st.legFront = { fn: hinge(PV.legFront, lerp(legA[1], -58, sitK), (-lift[1] * .9 - behind[1]) * (1 - sitK)) };
    // head stays up while she leans forward for the run
    st.neck = { a: headA + clamp(bend * .8, -10, 12) + climbK * (o.lean ?? 0) * .65 - runK * 10, ty: (mode === 'sleep' ? 2.5 : 0) + breath * .35 };
    const parallax = (k, ky) => (u, v) => [angleX * k * bump(u) * (.4 + .6 * bump(v)), angleY * ky * bump(v) * (.4 + .6 * bump(u))];
    st.headFront = { fn: parallax(4.0, 2.6) };
    st.headFeat = { fn: parallax(1.8, 1.2) };
    st.headMid = { fn: parallax(2.0, 1.4) };
    st.headBack = { fn: parallax(-1.4, -1) };
    st.earL = { a: earLA };
    st.earR = { a: earRA };
    st.earLbend = { fn: (u, v) => [earLBend * v * v, -Math.abs(earLBend) * .25 * v] };
    st.earRbend = { fn: (u, v) => [earRBend * v * v, -Math.abs(earRBend) * .25 * v] };

    if (fc.brows && (o.talk || 0) > .2) {
      if (t - talkedAt > .8 || (t - browFlashAt > 2.5 && Math.random() < dt * .4)) browFlashAt = t;
      talkedAt = t;
    }
    const ft = (t - browFlashAt) / .5;
    const flash = ft >= 0 && ft < 1 && fc.brows && !BROW_STILL.has(face) ? 6 * Math.sin(Math.PI * ft) ** 2 : 0;
    const pose = BROW[face] || both(0), rate = BROW_RATE[face] || 9;
    browNow.forEach((b, i) => {
      b[0] = lerp(b[0], pose[i][0] + flash - 2 * (o.blink || 0), ease(rate, dt));
      for (let j = 1; j < 4; j++) b[j] = lerp(b[j], pose[i][j], ease(rate * .75, dt));
    });
    BROWS.forEach((b, i) => {
      const [Y, A, F, X] = browNow[i];
      const outer = U(b.outer[0]), inner = U(b.inner[0]), toNose = Math.sign(inner - outer);
      st[`brow${i}`] = {
        a: -toNose * Math.atan2(A, Math.abs(b.inner[0] - b.outer[0])) * 180 / Math.PI,
        tx: X * toNose * S, ty: -Y * S,
      };
      st[`browBend${i}`] = {
        fn: (u, v, x) => {
          const k = clamp((2 * x - outer - inner) / (inner - outer), -1, 1);
          return [0, -F * (1 - k * k) * S];
        },
      };
      st.alpha[`brow${i}`] = 1;
    });

    const nk = PV.neck, na = headA * Math.PI / 180;
    st.hairSway = {
      fn: (u, v, x, y) => {
        const w = smooth(.3, .8, v), a = -na * w, c = Math.cos(a), s = Math.sin(a);
        const dx = x - nk[0], dy = y - nk[1];
        const wv = Math.pow(v, 1.6);
        return [
          nk[0] + dx * c - dy * s - x + hair * 7 * wv + Math.sin(t * 1.6 + v * 3) * wv,
          nk[1] + dx * s + dy * c - y + hairY * 11 * wv * wv - Math.abs(hair) * 1.5 * wv,
        ];
      },
    };
    st.bangsSway = { fn: (u, v) => [bangs * 3 * v * v + Math.sin(t * 1.9 + u * 2) * .4 * v * v, hairY * 3 * v * v] };
    st.alpha.yandereShadow = yandereK;

    // held by the feet: the whole body turns upside down
    if (rootG) rootG.setAttribute('transform', o.footHold ? 'rotate(180 140 140)' : '');
    paintFace(fc, { ...o, face, blink: Math.max(o.blink || 0, footBlink) }, t, dt);
    rig.upload('faceFx', faceCv); rig.render(st);
    drawFx(fx, t, o);
  }

  /* ---------- effects over the figure ---------- */
  const at = (x, y) => rig.point('neck', st, x, y);
  function drawFx(fc, t, o) {
    let s = '', back = '';
    const ac = accent();
    const top = at(128, -6), side = at(206, 44);
    if (exprOf(o.face) === 'expect' && !o.footHold) {
      const dir = facing, c = at(128 + dir * 60, 94);
      for (let i = 0; i < 5; i++) {
        const k = (t * 1.25 + i * .19) % 1;
        const x = c[0] + dir * (4 + k * 22) + Math.sin(i * 2.1) * 6;
        const y = c[1] - 8 - k * 26 + Math.cos(i * 1.7) * 6;
        const sc = .45 + .55 * Math.sin(Math.PI * Math.min(1, k * 1.35));
        s += `<path transform="translate(${f1(x)} ${f1(y)}) scale(${f1(sc)})" fill="#ffe27a" stroke="#b8862f" stroke-width="1.2" d="M0 -8L2 -2L8 0L2 2L0 8L-2 2L-8 0L-2 -2Z"/>`;
      }
    }
    if (fc.orbit) {
      for (let i = 0; i < 3; i++) {
        const a = t * 3.2 + i * 2.094, sn = Math.sin(a);
        s += `<path fill="#ffd23f" stroke="#3a2f7a" stroke-width="1.6" stroke-linejoin="round" opacity="${sn < 0 ? .55 : 1}" transform="translate(${f1(top[0] + 52 * Math.cos(a))} ${f1(top[1] + 10 * sn)}) scale(${sn < 0 ? .7 : 1})" d="M0 -7L2 -2L7 -2L3 1L4.5 6.5L0 3.3L-4.5 6.5L-3 1L-7 -2L-2 -2Z"/>`;
      }
    }
    if (fc.listen) {
      for (let i = 0; i < 3; i++) {
        const p = (t * .9 + i / 3) % 1, r = 34 - 22 * p, c = at(196, 116);
        s += `<path fill="none" stroke="${ac}" stroke-width="5" stroke-linecap="round" opacity="${f1(Math.sin(Math.PI * p))}" d="M${f1(c[0] + r * Math.cos(-.55))} ${f1(c[1] + r * Math.sin(-.55))}A${f1(r)} ${f1(r)} 0 0 1 ${f1(c[0] + r * Math.cos(.55))} ${f1(c[1] + r * Math.sin(.55))}"/>`;
      }
    }
    if (fc.think) {
      for (let i = 0; i < 3; i++) {
        const k = (t * .8 + i / 3) % 1;
        s += `<circle fill="#e8f0ff" stroke="${ac}" stroke-width="3" cx="${f1(side[0] + 10 * i)}" cy="${f1(side[1] - 20 * i - 6 * k)}" r="${4 + 3 * i}" opacity="${f1(.4 + .6 * Math.sin(Math.PI * k))}"/>`;
      }
    }
    if (fc.sweat) {
      const c = at(174, 82 + 3 * Math.sin(t * 7));
      s += `<path fill="#8fd0ff" stroke="#2f5fae" stroke-width="1.4" transform="translate(${f1(c[0])} ${f1(c[1])}) scale(1.4)" d="M0 -9C4 -3 6 0 6 3.5A6 6 0 0 1 -6 3.5C-6 0 -4 -3 0 -9Z"/>`;
    }
    if (fc.anger) {
      const c = at(174, 60), k = 1 + .12 * Math.sin(t * 10);
      s += `<g transform="translate(${f1(c[0])} ${f1(c[1])}) scale(${f1(k)})" fill="none" stroke="#e5484d" stroke-width="5" stroke-linecap="round"><path d="M-11 -3Q-3 -3 -3 -11M3 -11Q3 -3 11 -3M11 3Q3 3 3 11M-3 11Q-3 3 -11 3"/></g>`;
    }
    // bright marks, with a dark edge so they read over Amiya's brown hair
    const MARK = '#FFD35A', MARK_EDGE = '#4A2A12';
    if (fc.bang) {
      const c = at(180, 60);
      s += `<g transform="translate(${f1(c[0])} ${f1(c[1])})"><path fill="none" stroke="${MARK_EDGE}" stroke-width="11" stroke-linecap="round" d="M0 -16V3"/><path fill="none" stroke="${MARK}" stroke-width="7" stroke-linecap="round" d="M0 -16V3"/><circle fill="${MARK_EDGE}" cx="0" cy="14" r="6.5"/><circle fill="${MARK}" cx="0" cy="14" r="4.2"/></g>`;
    }
    if (fc.question) {
      const c = at(180, 60), k = 1 + .06 * Math.sin(t * 3);
      s += `<g transform="translate(${f1(c[0])} ${f1(c[1])}) scale(${f1(k)})"><path fill="none" stroke="${MARK_EDGE}" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" d="M-8 -9Q-8 -19 0 -19Q9 -19 9 -11Q9 -4 0 -1V4"/><path fill="none" stroke="${MARK}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" d="M-8 -9Q-8 -19 0 -19Q9 -19 9 -11Q9 -4 0 -1V4"/><circle fill="${MARK_EDGE}" cx="0" cy="14" r="6.5"/><circle fill="${MARK}" cx="0" cy="14" r="4.2"/></g>`;
    }
    if (back !== fxBack) { if (backFxG) backFxG.innerHTML = back; fxBack = back; }
    if (fx !== s) { fxG.innerHTML = s; fx = s; }
  }

  function segDist2(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-6;
    const k = clamp(((px - ax) * dx + (py - ay) * dy) / l2, 0, 1);
    const qx = ax + dx * k, qy = ay + dy * k;
    return (px - qx) ** 2 + (py - qy) ** 2;
  }
  function earHit(x, y) {
    if (!rig || !st.earL) return null;
    const L0 = rig.point('earL', st, 118, 52), L1 = rig.point('earL', st, 118, -28);
    const R0 = rig.point('earR', st, 156, 52), R1 = rig.point('earR', st, 207, -2);
    const dL = segDist2(x, y, L0[0], L0[1], L1[0], L1[1]);
    const dR = segDist2(x, y, R0[0], R0[1], R1[0], R1[1]);
    const RL = 20, RR = 28;
    if (dR <= RR * RR && (dL > RL * RL || dR <= dL)) return 'R';
    if (dL <= RL * RL) return 'L';
    return null;
  }

  const figure = {
    draw,
    earHit,
    earTap(side) {
      if (side === 'L' || side === 'R') { earTapSide = side; earTapAge = 0; }
    },
    groupTilt,
    gestures: ['nod', 'shake', 'wave', 'bow'],
    setScheme(id) {
      scheme = String(id || 'amiya').split('-')[0] || 'amiya';
      return Promise.resolve();
    },
    setSkin() {},
    reset() {
      for (const k in sp) { sp[k].x = 0; sp[k].v = 0; }
      lastT = null; prevTilt = 0; prevYaw = 0; prevLow = 0; headTilt = 0;
      wTilt = 0; wLean = 0; sitK = 0; walkK = 0; runK = 0; swingK = 0;
      flyK = 0; climbK = 0; swimK = 0; swimPhase = 0; prevEarL = 0; prevEarR = 0;
    },
    preload: () => loadSet(),
    get painted() { return Promise.resolve(); },
    get scheme() { return scheme; },
    get colors() { return { z: '#1D9BF0' }; },
    schemes: model.schemes,
    get extent() { return model.extent; },
    get hits() { return model.hits; },
    get anchors() { return model.anchors; },
    dispose() {
      rig?.dispose();
      rig = null; canvas = null; fo = null; fxG = null; mountedIn = null;
    },
    model,
  };
  return figure;
}

/** The pack's entry (figure.json): the kit's body drawn by Amiya. */
export async function createAmiyaBody(base, opts) {
  const figure = await createAmiyaFigure(base, opts);
  const body = createBody(opts.host, {
    figure, clock: opts.clock,
    words: {
      // Pack expressions, so the kit's body accepts them as words of its own.
      yandere: { expression: { seconds: 8 } },
      expect: { expression: { like: 'excited', seconds: 2.4 } },
      curious: { expression: { like: 'thinking', seconds: 3 } },
      proud: { expression: { like: 'smug', seconds: 3 } },
      serious: { expression: { like: 'determined', seconds: 3 } },
      drag: { expression: { like: 'dragged', seconds: 3 } },
      afraid: { expression: { like: 'scared', seconds: 3 } },
    },
  });
  let lastWindows = null, lastLedges = null;
  const feedWindows = () => {
    const b = opts.host?.bounds?.();
    if (!b) return;
    const list = Array.isArray(b.ledges) ? b.ledges : null;
    if (list !== lastLedges) {
      lastLedges = list;
      body.set({ perchSurfaces: list ? list.map((s, i) => ({ id: 'ledge-' + i, left: s.x0, right: s.x1, y: s.y, origin: s.x0 })) : [] });
    }
    const windows = Array.isArray(b.windows) ? b.windows : null;
    if (windows !== lastWindows) {
      lastWindows = windows;
      body.set({
        climbEdges: windows ? windowEdges(windows, { width: b.W, floor: b.floorY }) : [],
        climbWindows: windows ? windows.map(w => w.id).filter(id => id != null) : null,
      });
    }
  };
  const step = body.step;
  body.step = (dt) => { feedWindows(); step(dt); };
  return body;
}
