/* ==========================================================================
   Marvin: a procedural 3D character, built entirely in code like the
   Elevated Tech robot. No model files to download.

   He wears what he wears in his photo: a maroon short-sleeve shirt with a
   mandarin collar, buttons and a chest pocket, a silver chain, a beaded
   bracelet, black slim trousers and white sneakers, with a short faded cut.

   The rig is a tree of joints (hips → spine → chest → neck → head, chest →
   shoulders → elbows → wrists, hips → knees → ankles). Arms are placed with
   two-bone IK, so the hands hang relaxed at his sides or come up in a wave. Everything is
   spring-damped toward a target each frame, so nothing snaps. He breathes,
   shifts his weight, blinks, follows the pointer with his head and eyes,
   glances around now and then, looks up at the camera during the intro, and
   waves when you hover him.
   ========================================================================== */
import {
  Group, Mesh, BufferGeometry, Float32BufferAttribute, SphereGeometry, CylinderGeometry, LatheGeometry,
  TubeGeometry, BoxGeometry, CapsuleGeometry, MeshStandardMaterial, MeshPhysicalMaterial, MeshBasicMaterial,
  CanvasTexture, SRGBColorSpace, RepeatWrapping, DoubleSide, Vector2, Vector3, Quaternion, CatmullRomCurve3,
  Color, MathUtils,
} from "three";

const H = 2.05;                       // total height, feet to crown, in room units
const S = H / 1.8;                    // he is 1.80 m: metres → room units
const m = (v) => v * S;
const sstep = (a, b, x) => MathUtils.smoothstep(x, a, b);

/* ---------- colours (sRGB) ---------- */
const C = {
  skin: "#c08a63", hair: "#15100c", beard: "#4a3426",
  shirt: "#611829", shirtDeep: "#4c111f", button: "#e0c3bd",
  pants: "#18181c", shoe: "#f6f5f1", sole: "#e3dfd7",
  chain: "#dfe2e6", bead: "#1c1817",
  iris: "#24160e", white: "#f1ebe4", lip: "#9a5546", brow: "#16100c",
};

/* ---------- textures ---------- */
function tex(w, h, draw, srgb = true) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new CanvasTexture(c);
  if (srgb) t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  return t;
}
const rgb = (hex) => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// Fine cotton weave (bump), for the shirt and trousers.
const weave = () => tex(128, 128, (g, w, h) => {
  g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(255,255,255,${0.06 + Math.random() * 0.08})`; g.fillRect(0, y, w, 1); }
  for (let x = 0; x < w; x += 2) { g.fillStyle = `rgba(0,0,0,${0.05 + Math.random() * 0.08})`; g.fillRect(x, 0, 1, h); }
}, false);
// Head: skin, a faded haircut and a light beard shadow, painted in the
// sphere's UVs (u = 0.25 faces forward, v = 0 is the crown).
const headTex = () => tex(512, 256, (g, w, h) => {
  const img = g.createImageData(w, h), d = img.data;
  const skin = rgb(C.skin), hair = rgb(C.hair), beard = rgb(C.beard);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h;
    const front = Math.max(0, Math.cos((u - 0.25) * Math.PI * 2));   // 1 at the face, 0 at the sides and back
    const line = 0.17 + (1 - front) * 0.16;                           // hairline: high at the brow, lower round the back
    const soft = 0.03 + (1 - front) * 0.16;                           // the fade on the sides
    const hk = 1 - sstep(line - 0.02, line + soft, v);
    let c = mix(skin, hair, hk * (front > 0.6 ? 1 : 0.92));
    // beard shadow along the jaw and chin, and a moustache shadow
    const jaw = sstep(0.6, 0.7, v) * (1 - sstep(0.86, 0.95, v)) * sstep(0.1, 0.5, front);
    const lip = sstep(0.585, 0.6, v) * (1 - sstep(0.62, 0.64, v)) * sstep(0.85, 0.97, front);
    c = mix(c, beard, Math.min(0.42, jaw * 0.3 + lip * 0.35));
    const n = (Math.random() - 0.5) * 6;
    const i = (y * w + x) * 4;
    d[i] = c[0] + n; d[i + 1] = c[1] + n; d[i + 2] = c[2] + n; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
});
const hairBump = () => tex(256, 256, (g, w, h) => {
  g.fillStyle = "#808080"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 3000; k++) {
    const x = Math.random() * w, y = Math.random() * h, l = 4 + Math.random() * 10;
    g.strokeStyle = `rgba(${Math.random() > 0.5 ? "255,255,255" : "0,0,0"},.3)`;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 4, y + l); g.stroke();
  }
}, false);

/* ---------- geometry ---------- */
// Loft: rings of a rounded-box cross-section through levels [y, halfWidth, halfDepth, zOffset].
// n is the superellipse power: 2 = ellipse, higher = boxier. Ends are closed.
function loft(levels, n = 2.6, seg = 40) {
  const pos = [], idx = [];
  const ring = (y, w, d, z0) => {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      pos.push(Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * w, y, Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * d + z0);
    }
  };
  levels.forEach(([y, w, d, z0 = 0]) => ring(m(y), m(w), m(d), m(z0)));
  const L = levels.length;
  for (let l = 0; l < L - 1; l++) for (let i = 0; i < seg; i++) {
    const a = l * seg + i, b = l * seg + ((i + 1) % seg), c = a + seg, e = b + seg;
    idx.push(a, b, c, b, e, c);
  }
  // caps
  const top = pos.length / 3; pos.push(0, m(levels[L - 1][0]), m(levels[L - 1][3] || 0));
  const bot = pos.length / 3; pos.push(0, m(levels[0][0]), m(levels[0][3] || 0));
  for (let i = 0; i < seg; i++) {
    idx.push((L - 1) * seg + i, (L - 1) * seg + ((i + 1) % seg), top);
    idx.push(i, bot, (i + 1) % seg);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
// The front of a loft at height y (metres): z of its centre line.
function frontAt(levels, y, x = 0, n = 2.6) {
  for (let i = 0; i < levels.length - 1; i++) {
    const [y0, w0, d0, z0 = 0] = levels[i], [y1, w1, d1, z1 = 0] = levels[i + 1];
    if (y >= y0 && y <= y1) {
      const k = (y - y0) / (y1 - y0), w = w0 + (w1 - w0) * k, d = d0 + (d1 - d0) * k, z = z0 + (z1 - z0) * k;
      return z + d * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x / w), n)), 1 / n);
    }
  }
  return 0;
}
// A limb hanging down from its joint: radius r(t), t from 0 (joint) to 1.
function limb(len, r, seg = 24, steps = 20, openEnd = false) {
  const pts = [], r0 = m(r(0)), r1 = m(r(1)), CAP = 6;
  for (let i = 0; i < CAP; i++) { const a = (Math.PI / 2) * (i / CAP); pts.push(new Vector2(Math.max(0.0001, r0 * Math.sin(a)), r0 * Math.cos(a))); }
  for (let i = 0; i <= steps; i++) { const t = i / steps; pts.push(new Vector2(Math.max(0.0005, m(r(t))), -t * m(len))); }
  if (!openEnd) for (let i = 1; i <= CAP; i++) { const a = (Math.PI / 2) * (i / CAP); pts.push(new Vector2(Math.max(0.0001, r1 * Math.cos(a)), -m(len) - r1 * Math.sin(a))); }
  return new LatheGeometry(pts, seg);
}
// A sphere pushed toward a rounded box.
function blob(rx, ry, rz, e = 0.7, seg = [32, 22]) {
  const g = new SphereGeometry(1, seg[0], seg[1]);
  const p = g.attributes.position, v = new Vector3();
  const f = (a) => Math.sign(a) * Math.pow(Math.abs(a), e);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); p.setXYZ(i, f(v.x) * m(rx), f(v.y) * m(ry), f(v.z) * m(rz)); }
  g.computeVertexNormals();
  return g;
}

/* ---------- body measurements (metres, relative to each joint) ---------- */
const HIPS_Y = 0.94;
// Shirt torso, relative to the spine joint (10 cm above the hips).
const TORSO = [
  [-0.17, 0.182, 0.124, 0.005], [-0.1, 0.172, 0.118, 0.005], [0.0, 0.158, 0.11, 0.006], [0.12, 0.168, 0.12, 0.01],
  [0.24, 0.184, 0.128, 0.012], [0.31, 0.19, 0.124, 0.008], [0.36, 0.184, 0.112, 0.0], [0.4, 0.162, 0.098, -0.006],
  [0.435, 0.12, 0.084, -0.01], [0.458, 0.08, 0.068, -0.01], [0.47, 0.062, 0.06, -0.01],
];
// Trousers seat, relative to the hips joint.
const SEAT = [
  [-0.11, 0.07, 0.07, 0.0], [-0.08, 0.15, 0.1, 0.0], [-0.02, 0.162, 0.108, -0.005], [0.06, 0.152, 0.102, 0.0], [0.1, 0.145, 0.098, 0.0],
];

export function createMarvin({ lite = false } = {}) {
  const sg = (n) => Math.max(8, Math.round(n * (lite ? 0.65 : 1)));
  const bump = weave(); bump.repeat.set(8, 8);
  const M = {
    skin: new MeshPhysicalMaterial({ color: C.skin, roughness: 0.5, sheen: 0.35, sheenColor: new Color("#ffd2b4"), sheenRoughness: 0.6 }),
    head: new MeshPhysicalMaterial({ map: headTex(), roughness: 0.52, sheen: 0.35, sheenColor: new Color("#ffd2b4"), sheenRoughness: 0.6 }),
    hair: new MeshStandardMaterial({ color: C.hair, roughness: 0.75, bumpMap: hairBump(), bumpScale: 1.6 }),
    shirt: new MeshPhysicalMaterial({ color: C.shirt, roughness: 0.8, sheen: 0.4, sheenColor: new Color("#b85a6c"), sheenRoughness: 0.55, bumpMap: bump, bumpScale: 0.5 }),
    shirtDeep: new MeshPhysicalMaterial({ color: C.shirtDeep, roughness: 0.82, sheen: 0.6, sheenColor: new Color("#a84458"), bumpMap: bump, bumpScale: 0.5, side: DoubleSide }),
    pants: new MeshPhysicalMaterial({ color: C.pants, roughness: 0.75, sheen: 0.55, sheenColor: new Color("#55555f"), sheenRoughness: 0.5, bumpMap: bump, bumpScale: 0.4 }),
    button: new MeshPhysicalMaterial({ color: C.button, roughness: 0.3, clearcoat: 1 }),
    shoe: new MeshPhysicalMaterial({ color: C.shoe, roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    sole: new MeshStandardMaterial({ color: C.sole, roughness: 0.8 }),
    chain: new MeshStandardMaterial({ color: C.chain, roughness: 0.16, metalness: 1 }),
    bead: new MeshPhysicalMaterial({ color: C.bead, roughness: 0.35, clearcoat: 0.8 }),
    white: new MeshPhysicalMaterial({ color: C.white, roughness: 0.2, clearcoat: 1 }),
    iris: new MeshPhysicalMaterial({ color: C.iris, roughness: 0.1, clearcoat: 1 }),
    lip: new MeshStandardMaterial({ color: C.lip, roughness: 0.6 }),
    brow: new MeshStandardMaterial({ color: C.brow, roughness: 0.9 }),
  };
  const add = (geo, mat, parent, x = 0, y = 0, z = 0) => { const o = new Mesh(geo, mat); o.position.set(m(x), m(y), m(z)); parent.add(o); return o; };
  const joint = (parent, x = 0, y = 0, z = 0) => { const g = new Group(); g.position.set(m(x), m(y), m(z)); parent.add(g); return g; };

  /* ---------- rig ---------- */
  const root = new Group();
  const hips = joint(root, 0, HIPS_Y);
  const spine = joint(hips, 0, 0.1);
  const chest = joint(spine, 0, 0.22);
  const neck = joint(chest, 0, 0.245, -0.012);
  const head = joint(neck, 0, 0.085, 0.006);
  const UP = 0.3, FORE = 0.255, THIGH = 0.45, SHIN = 0.45;
  const legs = [-1, 1].map((sd) => {
    const hip = joint(hips, sd * 0.088, -0.01);
    const knee = joint(hip, 0, -THIGH);
    const ankle = joint(knee, 0, -SHIN);
    return { sd, hip, knee, ankle };
  });
  const arms = [-1, 1].map((sd) => {
    const shoulder = joint(chest, sd * 0.178, 0.14, -0.01);
    const elbow = joint(shoulder, 0, -UP);
    const hand = joint(elbow, 0, -FORE);
    return { sd, shoulder, elbow, hand, home: shoulder.position.clone() };
  });

  /* ---------- trousers & sneakers ---------- */
  add(loft(SEAT, 2.4, sg(40)), M.pants, hips);
  legs.forEach(({ sd, hip, knee, ankle }) => {
    add(limb(THIGH + 0.035, (t) => 0.084 - 0.026 * t + 0.006 * Math.sin(t * Math.PI), sg(24), 20, true), M.pants, hip);
    add(limb(SHIN, (t) => 0.054 - 0.012 * t + 0.004 * Math.sin(Math.min(1, t * 1.6) * Math.PI) + 0.004 * sstep(0.85, 1, t), sg(24)), M.pants, knee);
    const shoe = joint(ankle, 0, -0.045, 0.03);
    shoe.rotation.y = sd * 0.1;
    add(blob(0.05, 0.016, 0.135, 0.42), M.sole, shoe, 0, -0.026, 0.012);
    add(blob(0.046, 0.042, 0.122, 0.62), M.shoe, shoe, 0, 0.004, 0.0);
    add(blob(0.038, 0.03, 0.05, 0.75), M.shoe, shoe, 0, 0.035, -0.05);
    // laces
    for (let k = 0; k < 4; k++) add(new BoxGeometry(m(0.034), m(0.005), m(0.01)), M.sole, shoe, 0, 0.044 - k * 0.006, 0.02 + k * 0.02).rotation.x = -0.35;
  });

  /* ---------- shirt ---------- */
  add(loft(TORSO, 2.6, sg(44)), M.shirt, spine);
  // mandarin collar, open at the front
  add(new CylinderGeometry(m(0.064), m(0.07), m(0.05), sg(28), 1, true, 0.4, Math.PI * 2 - 0.8), M.shirtDeep, spine, 0, 0.478, -0.008);
  // placket line and buttons, on the shirt's surface
  const front = (y, x = 0) => frontAt(TORSO, y, x);
  {
    const pts = [];
    for (let y = -0.16; y <= 0.44; y += 0.02) pts.push(new Vector3(0, m(y), m(front(y) + 0.002)));
    add(new TubeGeometry(new CatmullRomCurve3(pts), 40, m(0.006), 4), M.shirtDeep, spine).scale.x = 2.2;
    for (let y = 0.4; y > -0.14; y -= 0.085) add(new CylinderGeometry(m(0.0065), m(0.0065), m(0.004), 12).rotateX(Math.PI / 2), M.button, spine, 0, y, front(y) + 0.006);
  }
  // chest pocket on his right (the viewer's left)
  {
    const x = -0.09, y = 0.29, z = front(y, x);
    add(new BoxGeometry(m(0.075), m(0.075), m(0.006)), M.shirtDeep, spine, x, y, z).rotation.y = -0.18;
    add(new BoxGeometry(m(0.079), m(0.022), m(0.01)), M.shirt, spine, x, y + 0.035, z + 0.002).rotation.y = -0.18;
  }
  // silver chain round the neck, resting on the chest
  {
    const pts = [];
    for (let i = 0; i <= 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      const x = Math.sin(a) * 0.072, back = Math.cos(a) < 0;
      const y = back ? 0.47 : 0.47 - Math.pow(Math.cos(a), 1.6) * 0.15;
      const z = back ? Math.cos(a) * 0.055 - 0.01 : Math.max(Math.cos(a) * 0.06, front(y, x) + 0.004);
      pts.push(new Vector3(m(x), m(y), m(z)));
    }
    add(new TubeGeometry(new CatmullRomCurve3(pts, true), 90, m(0.0042), 6, true), M.chain, spine);
  }

  /* ---------- neck & head ---------- */
  add(limb(0.12, (t) => 0.062 - 0.004 * t, sg(20)), M.skin, neck, 0, 0.08, 0);
  const skullGeo = new SphereGeometry(1, sg(56), sg(40));
  {
    const p = skullGeo.attributes.position, v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      let { x, y, z } = v;
      const jaw = Math.max(0, -y);
      x *= 1 - 0.2 * jaw * jaw - (z > 0 ? 0.05 * jaw : 0);              // squarer jaw, narrower chin
      z *= z > 0 ? 1 + 0.06 * jaw : 1 - 0.1 * jaw + 0.06 * Math.max(0, y); // chin forward, fuller back of the skull
      if (z > 0.55 && Math.abs(y) < 0.45) z = 0.55 + (z - 0.55) * 0.75;    // flatter face
      p.setXYZ(i, x * m(0.093), y * m(0.122), z * m(0.108));
    }
    skullGeo.computeVertexNormals();
  }
  const skull = add(skullGeo, M.head, head, 0, 0.095, 0);
  // short textured hair on top, a little higher at the front
  const hairGeo = new SphereGeometry(1, sg(48), sg(22), 0, Math.PI * 2, 0, Math.PI * 0.3);
  {
    const p = hairGeo.attributes.position, v = new Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const tuft = 1 + 0.03 * Math.sin(v.x * 23) * Math.cos(v.z * 19) + 0.025 * Math.sin(v.x * 41 + v.z * 37);
      const lift = 1 + 0.1 * Math.max(0, v.z + 0.2);                                // higher at the front
      p.setXYZ(i, v.x * m(0.095) * tuft, v.y * m(0.128) * lift * tuft, v.z * m(0.11) * tuft);
    }
    hairGeo.computeVertexNormals();
  }
  add(hairGeo, M.hair, head, 0, 0.099, 0.002).rotation.x = -0.22;
  // face
  const face = joint(head, 0, 0.095, 0);
  const eyes = [-1, 1].map((sd) => {
    const g = joint(face, sd * 0.034, 0.012, 0.083);
    add(new SphereGeometry(m(0.0168), 16, 12), M.white, g).scale.set(1.08, 0.72, 0.62);
    const iris = add(new SphereGeometry(m(0.0088), 12, 10), M.iris, g, 0, 0, 0.0076);
    return { g, iris };
  });
  const brows = [-1, 1].map((sd) => {
    const b = add(new CapsuleGeometry(m(0.0055), m(0.03), 4, 8).rotateZ(Math.PI / 2), M.brow, face, sd * 0.036, 0.036, 0.094);
    b.rotation.z = sd * -0.1;
    b.scale.z = 0.6;
    return b;
  });
  add(blob(0.0135, 0.022, 0.018, 0.75), M.skin, face, 0, -0.008, 0.099).rotation.x = 0.25;       // nose
  [-1, 1].forEach((sd) => add(blob(0.007, 0.006, 0.006, 0.8), M.skin, face, sd * 0.009, -0.024, 0.101)); // nostrils
  add(new CapsuleGeometry(m(0.0055), m(0.028), 4, 8).rotateZ(Math.PI / 2), M.lip, face, 0, -0.046, 0.097).scale.z = 0.55;
  [-1, 1].forEach((sd) => add(blob(0.011, 0.025, 0.015, 0.8), M.skin, face, sd * 0.091, 0.0, -0.008)); // ears

  /* ---------- arms ---------- */
  arms.forEach(({ sd, shoulder, elbow, hand }) => {
    add(blob(0.062, 0.072, 0.062, 0.92), M.shirt, shoulder, 0, -0.035, 0);                                          // deltoid under the sleeve
    add(limb(UP + 0.02, (t) => 0.054 + 0.013 * Math.sin(Math.min(1, t * 1.2) * Math.PI) - 0.01 * t, sg(22), 20, true), M.skin, shoulder);
    add(limb(0.15, (t) => 0.068 + 0.004 * t, sg(26)), M.shirt, shoulder, 0, -0.03, 0);                               // short sleeve
    add(limb(FORE, (t) => 0.041 - 0.013 * t + 0.006 * Math.sin(Math.min(1, t * 1.4) * Math.PI), sg(20)), M.skin, elbow);
    if (sd > 0) for (let k = 0; k < 14; k++) {                                                                       // bracelet, left wrist
      const a = (k / 14) * Math.PI * 2;
      add(new SphereGeometry(m(0.0072), 8, 6), M.bead, elbow, Math.cos(a) * 0.032, -FORE + 0.025, Math.sin(a) * 0.032);
    }
    add(blob(0.034, 0.048, 0.016, 0.7), M.skin, hand, 0, -0.045, 0);
    const fingers = joint(hand, 0, -0.085, 0);
    for (let k = 0; k < 4; k++) add(new CapsuleGeometry(m(0.0082), m(0.036), 4, 8), M.skin, fingers, (k - 1.5) * 0.016, -0.022, 0);
    add(new CapsuleGeometry(m(0.009), m(0.03), 4, 8), M.skin, hand, -sd * 0.033, -0.05, 0.012).rotation.z = sd * 0.55;
    hand.userData.fingers = fingers;
  });

  // An invisible capsule for picking him with the mouse.
  const hit = new Mesh(new CapsuleGeometry(m(0.22), H - m(0.44), 4, 12), new MeshBasicMaterial({ visible: false }));
  hit.position.y = H / 2;
  hit.userData.isCharacter = true;
  root.add(hit);

  /* ---------- two-bone IK for the arms ---------- */
  const DOWN = new Vector3(0, -1, 0);
  const _q = new Quaternion(), _a = new Vector3(), _b = new Vector3(), _e = new Vector3(), _n = new Vector3();
  // target and pole in chest space (room units)
  function reach(arm, target, pole) {
    const S0 = arm.shoulder.position, a = m(UP), b = m(FORE);
    _a.subVectors(target, S0);
    const d = Math.min(_a.length(), (a + b) * 0.999);
    const u = _a.normalize();
    const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
    _n.copy(pole).addScaledVector(u, -pole.dot(u)).normalize();
    _e.copy(S0).addScaledVector(u, x).addScaledVector(_n, h);                      // elbow
    arm.shoulder.quaternion.setFromUnitVectors(DOWN, _b.subVectors(_e, S0).normalize());
    // wrist in the shoulder's frame, seen from the elbow
    _b.copy(target).sub(S0).applyQuaternion(_q.copy(arm.shoulder.quaternion).invert()).sub(arm.elbow.position).normalize();
    arm.elbow.quaternion.setFromUnitVectors(DOWN, _b);
  }

  /* ---------- motion ---------- */
  const st = {
    t: 0, look: new Vector2(), eye: new Vector2(), glance: new Vector2(), nextGlance: 2,
    blink: 0, nextBlink: 2.5, wave: 0, waving: false, nod: 0, J: {},
    hands: arms.map(() => new Vector3()), poles: arms.map(() => new Vector3()), init: false,
  };
  const damp = (cur, target, lambda, dt) => MathUtils.lerp(cur, target, 1 - Math.exp(-lambda * dt));
  function set(obj, axis, key, target, dt, lambda = 9) {
    obj.rotation[axis] = st.J[key] = damp(st.J[key] ?? target, target, lambda, dt);
  }
  const pocket = new Vector3(), _w = new Vector3(), _p = new Vector3();

  /** ctx: { pointer: Vector2 (-1..1), pointerActive, lookUp (0..1, intro), still } */
  function update(dt, ctx) {
    const s = st;
    s.t += dt;
    const t = s.t, still = ctx.still;
    const breath = still ? 0 : Math.sin(t * 1.6);
    const sway = still ? 0 : Math.sin(t * 0.45) * 0.8 + Math.sin(t * 0.21 + 1) * 0.2;

    // Where he looks.
    if (!still && t > s.nextGlance) {
      const back = Math.random() < 0.45;
      s.glance.set(back ? 0 : (Math.random() - 0.5) * 1.3, back ? 0 : (Math.random() - 0.35) * 0.5);
      s.nextGlance = t + 1.8 + Math.random() * 3.5;
    }
    let tx = ctx.pointerActive ? ctx.pointer.x : s.glance.x;
    let ty = ctx.pointerActive ? ctx.pointer.y : s.glance.y;
    if (ctx.lookUp > 0) { tx *= 1 - ctx.lookUp; ty = MathUtils.lerp(ty, 1.7, ctx.lookUp); }
    if (still) { tx = 0; ty = 0.05; }
    s.look.x = damp(s.look.x, tx, 3.4, dt); s.look.y = damp(s.look.y, ty, 3.4, dt);
    s.eye.x = damp(s.eye.x, tx, 12, dt); s.eye.y = damp(s.eye.y, ty, 12, dt);

    // Wave and nod envelopes.
    if (s.waving) { s.wave += dt; if (s.wave > 2.6) s.waving = false; } else s.wave = 0;
    const wv = s.waving ? sstep(0, 0.5, s.wave) * (1 - sstep(2.0, 2.6, s.wave)) : 0;
    s.nod = Math.max(0, s.nod - dt * 1.4);
    const nod = Math.sin((1 - s.nod) * Math.PI * 2) * s.nod * 0.14;

    // Body.
    hips.position.x = damp(hips.position.x, sway * m(0.022), 4, dt);
    hips.position.y = m(HIPS_Y) + breath * m(0.002) - Math.abs(sway) * m(0.005);
    set(hips, "z", "hipsZ", sway * 0.03, dt, 4);
    set(spine, "z", "spineZ", -sway * 0.04, dt, 4);
    set(spine, "y", "spineY", s.look.x * 0.1, dt, 5);
    set(chest, "x", "chestX", -breath * 0.012, dt, 6);
    chest.scale.set(1 + breath * 0.007, 1 + breath * 0.005, 1 + breath * 0.012);
    set(neck, "y", "neckY", s.look.x * 0.18, dt, 6);
    set(neck, "z", "neckZ", sway * 0.02, dt, 5);
    set(head, "y", "headY", s.look.x * 0.42, dt, 7);
    set(head, "x", "headX", -s.look.y * 0.22 + nod + (still ? 0 : Math.sin(t * 0.9) * 0.01), dt, 7);
    set(head, "z", "headZ", wv * 0.08, dt, 5);
    // Legs: the weight-bearing leg straight, the other knee relaxed.
    legs.forEach(({ sd, hip, knee, ankle }) => {
      const free = Math.max(0, -sd * sway);
      set(hip, "z", "hipZ" + sd, -sway * 0.03 + sd * 0.035, dt, 4);
      set(hip, "x", "hipX" + sd, -0.03 - free * 0.08, dt, 4);
      set(knee, "x", "knee" + sd, 0.04 + free * 0.16, dt, 4);
      set(ankle, "x", "ankle" + sd, -0.01 - free * 0.08, dt, 4);
      set(ankle, "z", "ankleZ" + sd, sway * 0.03 - sd * 0.035, dt, 4);
    });

    // Arms: relaxed at his sides, or the right hand up in a wave. Targets are
    // worked out in chest space and spring toward their goal.
    root.updateMatrixWorld(true);
    arms.forEach((arm, i) => {
      const { sd, hand } = arm;
      // relaxed: hands hang beside the thighs
      pocket.set(m(sd * 0.232), m(-0.055), m(0.035));
      hips.localToWorld(_w.copy(pocket));
      chest.worldToLocal(_w);
      _p.set(sd * 0.25, 0, -1);                                        // elbows bend back
      if (sd < 0 && wv > 0) {
        const goal = new Vector3(m(sd * 0.36 + Math.sin(s.wave * 10) * 0.05), m(0.5), m(0.1));
        _w.lerp(goal, wv);
        _p.lerp(new Vector3(sd * 1, -1, 0.1), wv);
      }
      if (!s.init) { s.hands[i].copy(_w); s.poles[i].copy(_p); }
      s.hands[i].lerp(_w, 1 - Math.exp(-14 * dt));
      s.poles[i].lerp(_p, 1 - Math.exp(-8 * dt));
      reach(arm, s.hands[i], s.poles[i]);
      // the hand: relaxed, palm to the thigh; open and turned to face out when waving
      const open = sd < 0 ? wv : 0;
      hand.rotation.set(MathUtils.lerp(0.1, 0, open), MathUtils.lerp(sd * 1.45, sd * -1.3, open), MathUtils.lerp(sd * 0.08, 0, open));
      hand.userData.fingers.rotation.x = MathUtils.lerp(0.45, 0, open);
    });
    s.init = true;

    // Eyes lead the head; blink every few seconds.
    eyes.forEach(({ iris }) => {
      iris.position.x = MathUtils.clamp(s.eye.x - s.look.x * 0.5, -1, 1) * m(0.005);
      iris.position.y = MathUtils.clamp(s.eye.y - s.look.y * 0.5, -1, 1) * m(0.003);
    });
    if (!still && t > s.nextBlink) { s.blink = 0.16; s.nextBlink = t + 2.4 + Math.random() * 3.5; }
    s.blink = Math.max(0, s.blink - dt);
    const lid = s.blink > 0 ? 1 - Math.sin((s.blink / 0.16) * Math.PI) : 1;
    eyes.forEach(({ g }) => (g.scale.y = Math.max(0.08, lid)));
    brows.forEach((b) => (b.position.y = m(0.036) + wv * m(0.006)));
  }

  return {
    group: root, hit, height: H, update,
    wave() { if (!st.waving) { st.waving = true; st.wave = 0; } },
    nod() { st.nod = 1; },
  };
}
