/* ==========================================================================
   The room: a 3D cylinder whose walls are covered in project screenshots,
   with Marvin's character standing on a rock in the middle.

   It opens looking straight down the cylinder, so the three rows of cards read
   as rings around "I'm Marvin. A web designer.". On the first scroll, swipe,
   click or key press (or after a few seconds) the camera dives in and levels
   out at eye height. From there each row can be dragged to spin it, hovering a
   card shows its name, and clicking opens the project.

   Built with `npm run room` into assets/room.js. It reads the projects and the
   drawer from app.js, which loads first as a normal script.
   ========================================================================== */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry, CylinderGeometry,
  CircleGeometry, IcosahedronGeometry, MeshBasicMaterial, MeshStandardMaterial, CanvasTexture,
  TextureLoader, SRGBColorSpace, BackSide, DoubleSide, AdditiveBlending, Sprite, SpriteMaterial,
  AmbientLight, DirectionalLight, PointLight, HemisphereLight, Raycaster, Vector2, Vector3, Color,
  ACESFilmicToneMapping, Fog, MathUtils, BufferGeometry, Float32BufferAttribute, Points, PointsMaterial,
} from "three";

const R = 10;                    // room radius
const GAP = 0.42;                // vertical gap between rows
const ROCK_TOP = 0.62;           // where the character's feet stand
const CHAR_H = 2.05;             // character height
const phone = () => innerWidth <= 860;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const lerp = (a, b, k) => a + (b - a) * k;

const stage = document.getElementById("stage");
const canvas = document.getElementById("room");
const tip = document.getElementById("roomTip");
const hintEl = document.getElementById("roomHint");

let renderer;
try {
  renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
} catch (e) {
  // No WebGL: fall back to the list of projects.
  document.body.classList.add("no-webgl");
  window.room = { ready: false, failed: true };
  if (!document.body.classList.contains("is-list")) document.querySelector("[data-view-toggle]")?.click();
  throw e;
}
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone() ? 1.5 : 2));
renderer.outputColorSpace = SRGBColorSpace;
renderer.toneMapping = ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new Scene();
scene.fog = new Fog(0x2a1408, 26, 60);
const camera = new PerspectiveCamera(50, 1, 0.1, 200);

/* ---------- Light ---------- */
scene.add(new AmbientLight(0xffe6d2, 0.55));
scene.add(new HemisphereLight(0xffc08a, 0x5a2510, 0.7));
const key = new DirectionalLight(0xfff1e0, 1.5);
key.position.set(2.5, 7, 9);
scene.add(key);
const glowLight = new PointLight(0xff7a2a, 26, 22, 1.6);
glowLight.position.set(0, 3.2, -5);
scene.add(glowLight);

/* ---------- Textures drawn on a canvas ---------- */
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// The wall: deep at the floor, bright orange in the middle, dark toward the top.
const wallTex = canvasTex(8, 512, (g, w, h) => {
  const gr = g.createLinearGradient(0, 0, 0, h);
  gr.addColorStop(0, "#160a05");
  gr.addColorStop(0.3, "#b8461a");
  gr.addColorStop(0.62, "#e8692c");
  gr.addColorStop(0.86, "#c9531f");
  gr.addColorStop(1, "#5a2410");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const WALL_H = 22;
const wall = new Mesh(
  new CylinderGeometry(R + 0.12, R + 0.12, WALL_H, 128, 1, true),
  new MeshBasicMaterial({ map: wallTex, side: BackSide, fog: false }),
);
wall.position.y = WALL_H / 2 - 0.2;
scene.add(wall);

// The floor: warm sand with grain, darker toward the walls.
const floorTex = canvasTex(1024, 1024, (g, w, h) => {
  g.fillStyle = "#8a3f1c"; g.fillRect(0, 0, w, h);
  // wind ripples
  for (let y = 0; y < h; y += 3) {
    const a = 0.05 + 0.05 * Math.sin(y * 0.09 + Math.sin(y * 0.013) * 4);
    g.fillStyle = `rgba(${a > 0.07 ? "255,160,100" : "40,12,2"},${Math.abs(a - 0.05) * 1.4})`;
    g.fillRect(0, y + Math.sin(y * 0.05) * 3, w, 2);
  }
  const img = g.getImageData(0, 0, w, h), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * 46;
    d[i] += n; d[i + 1] += n * 0.7; d[i + 2] += n * 0.45;
  }
  g.putImageData(img, 0, 0);
  // soft dunes
  for (let k = 0; k < 140; k++) {
    const x = Math.random() * w, y = Math.random() * h, r = 30 + Math.random() * 140;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    const light = Math.random() > 0.5;
    gr.addColorStop(0, light ? "rgba(255,170,110,.10)" : "rgba(60,20,5,.12)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  const v = g.createRadialGradient(w / 2, h / 2, w * 0.12, w / 2, h / 2, w / 2);
  v.addColorStop(0, "rgba(255,150,80,.18)");
  v.addColorStop(0.6, "rgba(0,0,0,0)");
  v.addColorStop(1, "rgba(20,6,0,.75)");
  g.fillStyle = v; g.fillRect(0, 0, w, h);
});
const floor = new Mesh(new CircleGeometry(R + 0.2, 128), new MeshStandardMaterial({ map: floorTex, roughness: 1, metalness: 0 }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

// The rock the character stands on.
const rockGeo = new IcosahedronGeometry(1.7, 6);
{
  const p = rockGeo.attributes.position, v = new Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = Math.sin(v.x * 2.1) * Math.cos(v.z * 1.7) * 0.12 + Math.sin(v.x * 5.3 + v.z * 4.1) * 0.06
      + Math.sin(v.x * 11.7 - v.z * 9.3 + v.y * 7.1) * 0.025 + Math.sin(v.x * 23.1 + v.z * 19.7) * Math.cos(v.y * 17.3) * 0.012;
    v.multiplyScalar(1 + n);
    if (v.y > 0) v.y *= 0.42; else v.y *= 0.2;
    p.setXYZ(i, v.x * 1.25, v.y, v.z);
  }
  rockGeo.computeVertexNormals();
}
const rockTex = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = "#a2582c"; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 9000; k++) {
    const x = Math.random() * w, y = Math.random() * h, r = Math.random() * 1.8 + 0.4;
    g.fillStyle = Math.random() > 0.5 ? `rgba(240,160,110,${Math.random() * 0.3})` : `rgba(50,16,4,${Math.random() * 0.28})`;
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
});
const rock = new Mesh(rockGeo, new MeshStandardMaterial({ map: rockTex, color: 0xffc29a, roughness: 1, metalness: 0 }));
rock.position.y = -0.08;
scene.add(rock);

// A warm glow behind the character.
const glowTex = canvasTex(256, 256, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, "rgba(255,226,180,.9)");
  gr.addColorStop(0.35, "rgba(255,140,60,.35)");
  gr.addColorStop(1, "rgba(255,110,40,0)");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
});
const glow = new Sprite(new SpriteMaterial({ map: glowTex, blending: AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8, fog: false }));
glow.scale.set(13, 10, 1);
glow.position.set(0, 3.4, -7.5);
scene.add(glow);

// Warm dust drifting in the light, which gives the room air and depth.
const DUST = phone() ? 140 : 260;
const dustPos = new Float32Array(DUST * 3), dustSpeed = new Float32Array(DUST);
for (let i = 0; i < DUST; i++) {
  const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * (R - 1);
  dustPos.set([Math.cos(a) * r, Math.random() * 9, Math.sin(a) * r], i * 3);
  dustSpeed[i] = 0.05 + Math.random() * 0.12;
}
const dustGeo = new BufferGeometry();
dustGeo.setAttribute("position", new Float32BufferAttribute(dustPos, 3));
const dust = new Points(dustGeo, new PointsMaterial({
  size: 0.06, sizeAttenuation: true, transparent: true, opacity: 0.55, depthWrite: false, blending: AdditiveBlending, fog: false,
  color: 0xffc58a,
  map: canvasTex(32, 32, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }),
}));
scene.add(dust);
function animateDust(dt) {
  const a = dustGeo.attributes.position;
  for (let i = 0; i < DUST; i++) {
    let y = a.getY(i) + dustSpeed[i] * dt;
    if (y > 9) y = 0;
    a.setY(i, y);
    a.setX(i, a.getX(i) + Math.sin(clock * 0.3 + i) * 0.002);
  }
  a.needsUpdate = true;
  dust.rotation.y += dt * 0.01;
}

/* ---------- The character ---------- */
// Marvin is a relief mesh, not a flat card: his cut-out photo is laid over a
// dense grid that a depth map pushes forward (assets/character-depth.png, made
// from the photo with a depth-estimation model and rounded at the edges). So he
// has real volume, catches the room's light and shows depth when he turns.
// A small "rig" in the vertex shader makes him breathe, shift his weight, twist
// and turn his head; the loop below drives it (idle glances, following the
// pointer, looking up at you during the intro, a nod when you hover him).
const CHAR_D = 0.36;                 // how far the relief stands out
const NECK = 0.868, HEAD_U = 0.565;  // neck height and head centre, as fractions of the image
const charGroup = new Group();
charGroup.position.set(0, ROCK_TOP, 0);
scene.add(charGroup);
const shadow = new Mesh(
  new CircleGeometry(0.62, 48),
  new MeshBasicMaterial({ map: canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, "rgba(30,8,0,.66)"); gr.addColorStop(1, "rgba(30,8,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }), transparent: true, depthWrite: false }),
);
shadow.rotation.x = -Math.PI / 2;
shadow.position.set(0, ROCK_TOP + 0.01, 0.05);
shadow.scale.set(1, 0.55, 1);
scene.add(shadow);
// A warm rim light just behind him, like the glowing wall in the reel.
const rim = new PointLight(0xff8a3a, 7, 4.5, 1.4);
rim.position.set(0.2, ROCK_TOP + 1.7, -1.1);
scene.add(rim);
const rimL = new PointLight(0xffb070, 3.2, 4, 1.4);
rimL.position.set(-1.3, ROCK_TOP + 1.2, -0.6);
scene.add(rimL);

const rig = {
  uT: { value: 0 }, uHead: { value: new Vector2() }, uTorso: { value: 0 }, uSway: { value: 0 }, uBreath: { value: 0 },
};
// Rotations shared by positions and normals so the lighting follows the motion.
const RIG_GLSL = `
uniform vec2 uHead; uniform float uTorso, uSway, uBreath;
uniform vec3 uDim;      // width, height, head pivot x
mat3 rY(float a) { float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
mat3 rX(float a) { float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }
mat3 rZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0., -s, c, 0., 0., 0., 1.); }
mat3 rigRot(float hy) {
  float neck = ${NECK.toFixed(3)};
  float hw = smoothstep(neck - 0.025, neck + 0.02, hy);
  float tw = smoothstep(0.42, 0.8, hy);
  float bend = smoothstep(0.04, 0.62, hy);
  return rY(uHead.x * hw) * rX(uHead.y * hw) * rY(uTorso * tw) * rZ(-uSway * 0.018 * bend);
}`;
function rigMaterial(mat, W) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, rig, { uDim: { value: new Vector3(W, CHAR_H, (HEAD_U - 0.5) * W) } });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\n" + RIG_GLSL)
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n objectNormal = rigRot(position.y / uDim.y) * objectNormal;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        float hy = position.y / uDim.y;
        float neck = ${NECK.toFixed(3)};
        // breathing: the chest swells and the shoulders lift a little
        float chest = smoothstep(0.52, 0.66, hy) * (1.0 - smoothstep(0.8, 0.87, hy));
        transformed.z += chest * uBreath * 0.014 * (0.3 + position.z * 3.0);
        transformed.x *= 1.0 + chest * uBreath * 0.006;
        transformed.y += smoothstep(0.66, 0.84, hy) * uBreath * 0.007;
        // weight shift, bending up from planted feet
        float bend = smoothstep(0.04, 0.62, hy);
        transformed.x += bend * bend * uSway * 0.035;
        // torso twist, then the head turns on its own pivot
        float tw = smoothstep(0.42, 0.8, hy);
        transformed = rY(uTorso * tw) * transformed;
        float hw = smoothstep(neck - 0.025, neck + 0.02, hy);
        vec3 pv = vec3(uDim.z + bend * uSway * 0.035, neck * uDim.y, 0.08);
        transformed = mix(transformed, pv + rY(uHead.x) * rX(uHead.y) * (transformed - pv), hw);`);
  };
  return mat;
}

let character = null, charMask = null;
const charSrc = phone() ? "/assets/character-sm.webp" : "/assets/character.webp";
const loadImage = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = src; });
Promise.all([new TextureLoader().loadAsync(charSrc), loadImage("/assets/character-depth.png")]).then(([tex, dimg]) => {
  tex.colorSpace = SRGBColorSpace;
  tex.anisotropy = 4;
  const ar = tex.image.width / tex.image.height;
  const W = CHAR_H * ar;
  // Read the depth map.
  const dc = document.createElement("canvas");
  dc.width = dimg.width; dc.height = dimg.height;
  const dg = dc.getContext("2d", { willReadFrequently: true });
  dg.drawImage(dimg, 0, 0);
  const dd = dg.getImageData(0, 0, dc.width, dc.height).data;
  const DW = dc.width, DH = dc.height;
  const depthAt = (u, v) => {
    const x = Math.min(DW - 1.001, Math.max(0, u * (DW - 1))), y = Math.min(DH - 1.001, Math.max(0, (1 - v) * (DH - 1)));
    const x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0;
    const at = (i, j) => dd[(j * DW + i) * 4] / 255;
    return lerp(lerp(at(x0, y0), at(x0 + 1, y0), fx), lerp(at(x0, y0 + 1), at(x0 + 1, y0 + 1), fx), fy);
  };
  charMask = (u, v) => depthAt(u, v) > 0.04;
  const sx = phone() ? 70 : 110, sy = phone() ? 200 : 320;
  const geo = new PlaneGeometry(W, CHAR_H, sx, sy);
  geo.translate(0, CHAR_H / 2, 0);   // stand on the feet
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) pos.setZ(i, depthAt(uv.getX(i), uv.getY(i)) * CHAR_D);
  geo.computeVertexNormals();
  const mat = rigMaterial(new MeshStandardMaterial({
    map: tex, alphaTest: 0.5, roughness: 0.72, metalness: 0,
    emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.42, fog: false,
  }), W);
  character = new Mesh(geo, mat);
  character.userData.isCharacter = true;
  charGroup.add(character);
  needsRender = true;
});

// The rig's state: where the head looks and how it gets there.
const look = { yaw: 0, pitch: 0, ty: 0, tp: 0, next: 2, nod: 0, lastMove: -10 };
function animateCharacter(dt) {
  if (!character) return;
  if (reducedMotion) { rig.uBreath.value = rig.uSway.value = rig.uTorso.value = 0; rig.uHead.value.set(0, 0); return; }
  rig.uBreath.value = Math.sin(clock * 1.55);
  rig.uSway.value = Math.sin(clock * 0.42) * 0.7 + Math.sin(clock * 0.19 + 1) * 0.3;
  if (dive < 1) {
    // During the intro he looks up at the camera coming down.
    look.ty = 0; look.tp = -0.3 * (1 - ease(dive));
  } else if (clock - look.lastMove < 2.2 && lastPointer && lastPointer.mouse) {
    // Follow the pointer while it moves.
    look.ty = MathUtils.clamp(mouse.x * 0.55, -0.5, 0.5);
    look.tp = MathUtils.clamp(-mouse.y * 0.22 + 0.04, -0.2, 0.22);
  } else if (clock > look.next) {
    // Idle: glance around now and then, and come back to you.
    const back = Math.random() < 0.4;
    look.ty = back ? 0 : (Math.random() - 0.5) * 0.8;
    look.tp = back ? 0 : (Math.random() - 0.4) * 0.16;
    look.next = clock + 1.6 + Math.random() * 3.2;
  }
  // A quick, then settling head turn (like a real glance).
  const k = 1 - Math.exp(-dt * 5.5);
  look.yaw += (look.ty - look.yaw) * k;
  look.pitch += (look.tp - look.pitch) * k;
  look.nod = Math.max(0, look.nod - dt * 1.6);
  const nod = Math.sin((1 - look.nod) * Math.PI * 2) * look.nod * 0.12;
  rig.uHead.value.set(look.yaw, look.pitch + nod);
  rig.uTorso.value = look.yaw * 0.28;
}

/* ---------- The project cards ---------- */
const P = window.PROJECTS_FOR_ROOM();          // [{ p | null }], most important first
const ROWS = P.length > 48 ? 4 : 3;           // a fourth row once there are many projects
const rows = [];
const cards = [];
const img = (p, size) => `/assets/work/${p.slug}${size ? "-" + size : ""}.webp`;
{
  const n = Math.ceil(P.length / ROWS);         // cards per row
  const step = (Math.PI * 2) / n;
  const w = R * step * 0.9;                     // arc length of a card
  const h = w * 0.625;
  const yBottom = 0.55 + h / 2 + 0.25;
  for (let r = 0; r < ROWS; r++) {
    const g = new Group();
    g.position.y = yBottom + r * (h + GAP);
    g.userData = { row: r, rot: (r % 2 ? step / 2 : 0), vel: 0, drift: [0.035, -0.028, 0.042, -0.032][r], base: r % 2 ? step / 2 : 0 };
    scene.add(g);
    rows.push(g);
  }
  // Slots ordered by how visible they are at the start: front and centre first,
  // the lower (eye-level) rows before the upper ones, then outward to the sides.
  const slots = [];
  for (let r = 0; r < ROWS; r++) for (let j = 0; j < n; j++) {
    const a = j * step + (r % 2 ? step / 2 : 0);
    const off = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    slots.push({ r, j, key: Math.round(off / (step * 0.5)) * 10 + [0, 1, 2, 3][r] });
  }
  slots.sort((x, y) => x.key - y.key);
  P.forEach((item, k) => {
    const { r, j } = slots[k];
    const geo = new PlaneGeometry(w, h, 28, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), a = x / R;
      pos.setXYZ(i, R * Math.sin(a), pos.getY(i), -R * Math.cos(a));
    }
    geo.computeVertexNormals();
    const mat = new MeshBasicMaterial({ transparent: true, toneMapped: false, color: 0x222222, fog: false });
    const mesh = new Mesh(geo, mat);
    const theta = j * step;
    mesh.rotation.y = theta;
    mesh.userData = { item, row: r, theta, hover: 0, w, h };
    rows[r].add(mesh);
    cards.push(mesh);
    loadCard(mesh);
  });
}

function loadCard(mesh) {
  const { item } = mesh.userData;
  const W = 800, H = 500, rad = 26;
  if (!item.p) {
    mesh.material.map = canvasTex(W, H, (g) => {
      roundRect(g, 0, 0, W, H, rad); g.clip();
      g.fillStyle = "#ff3831"; g.fillRect(0, 0, W, H);
      g.fillStyle = "#181616";
      g.font = '600 64px "Inter Tight", Helvetica, Arial, sans-serif';
      g.textAlign = "center";
      const [a, b] = window.ROOM_TEXT().cta;
      g.fillText(a, W / 2, H / 2 - 10);
      g.font = 'italic 400 64px "Instrument Serif", Georgia, serif';
      g.fillText(b, W / 2, H / 2 + 62);
    });
    mesh.material.color.set(0xffffff);
    mesh.material.needsUpdate = true;
    return;
  }
  const im = new Image();
  im.decoding = "async";
  im.src = img(item.p, phone() ? "xs" : "sm");
  im.onload = () => {
    mesh.material.map = canvasTex(W, H, (g) => {
      roundRect(g, 0, 0, W, H, rad); g.clip();
      const s = Math.max(W / im.width, H / im.height);
      g.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s);
      g.lineWidth = 3; g.strokeStyle = "rgba(255,255,255,.18)";
      roundRect(g, 1.5, 1.5, W - 3, H - 3, rad); g.stroke();
    });
    mesh.material.color.set(0xffffff);
    mesh.material.needsUpdate = true;
    loaded++;
    needsRender = true;
  };
}
let loaded = 0;

/* ---------- Camera: the dive from above into the room ---------- */
// Positions along the way, and where the camera looks.
const SHOT = {
  pos: [new Vector3(0, 35.5, 0.01), new Vector3(0, 15, 0.6), new Vector3(0, 4.2, 5.4), new Vector3(0, 2.3, 7.4)],
  look: [new Vector3(0, 0, 0), new Vector3(0, 0.4, -0.6), new Vector3(0, 1.9, -5), new Vector3(0, 2.9, -10)],
};
const bez = (pts, k, out) => {
  const u = 1 - k;
  return out.set(0, 0, 0)
    .addScaledVector(pts[0], u * u * u).addScaledVector(pts[1], 3 * u * u * k)
    .addScaledVector(pts[2], 3 * u * k * k).addScaledVector(pts[3], k * k * k);
};
let dive = 0;              // 0 = looking down from above, 1 = inside
let diving = null;         // { t0 }
const lookAt = new Vector3(), camPos = new Vector3();
const mouse = new Vector2(0, 0), mouseSmooth = new Vector2(0, 0);

function placeCamera() {
  const k = ease(dive);
  SHOT.pos[3].set(0, 2.4, phone() ? 8.7 : 7.4);
  SHOT.look[3].set(0, phone() ? 3.2 : 2.9, -10);
  bez(SHOT.pos, k, camPos);
  bez(SHOT.look, k, lookAt);
  // Gentle parallax with the pointer once inside.
  const par = k * (reducedMotion ? 0 : 1);
  camPos.x += mouseSmooth.x * 0.55 * par;
  camPos.y += mouseSmooth.y * 0.25 * par;
  camera.position.copy(camPos);
  // Looking straight down needs a different "up" until we level out.
  camera.up.set(0, 0, -1).lerp(new Vector3(0, 1, 0), MathUtils.smoothstep(k, 0.25, 0.85)).normalize();
  camera.lookAt(lookAt);
  const wide = phone();
  camera.fov = lerp(wide ? 92 : 64, wide ? 60 : 52, k);
  camera.updateProjectionMatrix();
}

function enter(fromUser) {
  if (dive >= 1 || diving) return;
  document.body.classList.add("room-entering");
  if (reducedMotion) { dive = 1; finishEnter(); return; }
  diving = { t0: performance.now(), dur: 2600 };
  if (fromUser) window.trackRoom && window.trackRoom("Room Enter", { how: fromUser });
}
function finishEnter() {
  diving = null;
  document.body.classList.remove("room-entering");
  document.body.classList.add("room-inside");
  needsRender = true;
}

/* ---------- Layout ---------- */
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  placeCamera();
  needsRender = true;
}
addEventListener("resize", resize);

/* ---------- Pointer: hover, drag a row, click ---------- */
const ray = new Raycaster();
const ndc = new Vector2();
let hover = null, drag = null, lastPointer = null, tapped = null, lit = null;

function pick(x, y) {
  ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const targets = character ? cards.concat(character) : cards;
  // Only count the character where he actually is, not the empty corners of his grid.
  const hit = ray.intersectObjects(targets, false).find((h) => !h.object.userData.isCharacter || (charMask && h.uv && charMask(h.uv.x, h.uv.y)));
  return hit ? hit.object : null;
}

function setHover(obj) {
  if (obj === hover) return;
  hover = obj;
  const card = obj && obj.userData.item;
  stage.classList.toggle("is-over", !!obj);
  if (!obj) { tip.classList.remove("is-on"); return; }
  const T = window.ROOM_TEXT();
  if (obj.userData.isCharacter) { look.nod = 1; look.ty = 0; look.tp = 0; look.next = clock + 3; }
  if (obj.userData.isCharacter) tip.innerHTML = `<strong>${T.me}</strong><span>${T.about}</span>`;
  else if (!card.p) tip.innerHTML = `<strong>${T.start}</strong><span>${T.open}</span>`;
  else { const q = window.locProject(card.p); tip.innerHTML = `<strong>${q.name}</strong><span>${String(q.i + 1).padStart(2, "0")} · ${q.type}</span>`; }
  tip.classList.add("is-on");
}

stage.addEventListener("pointerdown", (e) => {
  if (e.button !== 0) return;
  if (dive < 1) { enter("click"); return; }
  const obj = pick(e.clientX, e.clientY);
  const row = obj && obj.userData.item ? rows[obj.userData.row] : null;
  drag = { x: e.clientX, y: e.clientY, last: e.clientX, t: performance.now(), row, obj, moved: 0 };
  rows.forEach((g) => (g.userData.vel = 0));
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener("pointermove", (e) => {
  lastPointer = { x: e.clientX, y: e.clientY, mouse: e.pointerType === "mouse" };
  mouse.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  if (e.pointerType === "mouse") look.lastMove = clock;
  tip.style.setProperty("--x", e.clientX + "px");
  tip.style.setProperty("--y", e.clientY + "px");
  if (drag) {
    const dx = e.clientX - drag.last, now = performance.now();
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    const targets = drag.row ? [drag.row] : rows;
    const k = phone() ? 0.006 : 0.0035;
    targets.forEach((g) => { g.userData.rot += dx * k; g.userData.vel = (dx * k) / Math.max(1, now - drag.t) * 16; });
    drag.last = e.clientX; drag.t = now;
    if (drag.moved > 6) { stage.classList.add("is-dragging"); setHover(null); }
    needsRender = true;
    return;
  }
  if (dive >= 1 && e.pointerType === "mouse") setHover(pick(e.clientX, e.clientY));
});
function endDrag(e) {
  if (!drag) return;
  stage.classList.remove("is-dragging");
  if (performance.now() - drag.t > 80 || reducedMotion) rows.forEach((g) => (g.userData.vel = 0));
  tapped = drag.moved < 6 && e.type === "pointerup" ? drag.obj : null;
  drag = null;
  if (e.pointerType !== "mouse") setHover(null);
}
stage.addEventListener("pointerup", endDrag);
stage.addEventListener("pointercancel", endDrag);
stage.addEventListener("pointerleave", () => { lastPointer = null; if (!drag) setHover(null); mouse.set(0, 0); });
stage.addEventListener("click", () => {
  const obj = tapped;
  tapped = null;
  if (!obj) return;
  if (obj.userData.isCharacter) return window.openOverlay("about", "character");
  const { item } = obj.userData;
  if (!item.p) return window.openOverlay("contact", "room");
  window.openProject(item.p.i);
});
stage.addEventListener("wheel", (e) => {
  e.preventDefault();
  if (dive < 1) return enter("scroll");
  const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * (e.deltaMode === 1 ? 32 : 1);
  rows.forEach((g, r) => (g.userData.rot += d * 0.0012 * (r % 2 ? -1 : 1)));
  needsRender = true;
}, { passive: false });
let touchY = null;
stage.addEventListener("touchstart", (e) => { touchY = e.touches[0].clientY; }, { passive: true });
stage.addEventListener("touchmove", (e) => { if (dive < 1 && touchY !== null && Math.abs(e.touches[0].clientY - touchY) > 24) enter("swipe"); }, { passive: true });
addEventListener("keydown", (e) => {
  if (document.querySelector(".overlay.is-open") || document.body.classList.contains("is-list")) return;
  if (dive < 1 && ["ArrowDown", "PageDown", " ", "Enter"].includes(e.key) && e.target === document.body) { e.preventDefault(); enter("key"); return; }
  if (dive >= 1 && (e.key === "ArrowLeft" || e.key === "ArrowRight") && (e.target === stage || e.target === document.body)) {
    const s = e.key === "ArrowLeft" ? 0.35 : -0.35;
    rows.forEach((g) => (g.userData.rot += s));
    needsRender = true;
  }
});

/* ---------- Highlight and turn to a project (used by the index) ---------- */
function cardFor(i) { return cards.find((c) => c.userData.item.p && c.userData.item.p.i === i); }
// Turn the card's row the short way so the card faces the camera.
function turnTo(c, dur = 900) {
  const g = rows[c.userData.row];
  const target = -c.userData.theta;
  const cur = g.userData.rot;
  const by = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
  g.userData.vel = 0;
  g.userData.tween = { from: cur, by, t0: performance.now(), dur: reducedMotion ? 1 : dur };
}
function light(i) {
  lit = i === null ? null : cardFor(i) || null;
  if (lit) { if (dive < 1) { dive = 1; finishEnter(); } turnTo(lit, 700); }
  needsRender = true;
}
function focus(i, cb) {
  const c = cardFor(i);
  if (!c) return cb && cb();
  if (dive < 1) { dive = 1; finishEnter(); }
  lit = c;
  turnTo(c, 900);
  setTimeout(() => { cb && cb(); setTimeout(() => { lit = null; needsRender = true; }, 500); }, reducedMotion ? 0 : 950);
}

/* ---------- Loop ---------- */
let needsRender = true, lastT = performance.now(), clock = 0;
const intro = { t0: performance.now() };
const AUTO_ENTER_MS = 5200;
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const paused = document.hidden || document.body.classList.contains("is-list") || document.querySelector(".drawer.is-open, .overlay.is-open");
  if (!paused) clock += dt;

  if (diving) {
    const k = Math.min(1, (now - diving.t0) / diving.dur);
    dive = k;
    if (k >= 1) finishEnter();
    needsRender = true;
  } else if (dive < 1 && !reducedMotion && now - intro.t0 > AUTO_ENTER_MS && !document.querySelector(".overlay.is-open") && !document.body.classList.contains("is-list")) {
    enter(null);
  }

  // Intro: rows sweep into place from opposite directions.
  const introK = reducedMotion ? 1 : Math.min(1, (now - intro.t0) / 1700);
  rows.forEach((g, r) => {
    const u = g.userData;
    if (u.tween) {
      const k = Math.min(1, (now - u.tween.t0) / u.tween.dur);
      u.rot = u.tween.from + u.tween.by * ease(k);
      if (k >= 1) u.tween = null;
    } else if (!drag || (drag.row && drag.row !== g)) {
      if (Math.abs(u.vel) > 0.00002) { u.rot += u.vel; u.vel *= 0.94; }
      else if (!reducedMotion && !paused && !hover && !lit) u.rot += u.drift * dt * (dive < 1 ? 2.2 : 1);
    }
    const sweep = (1 - ease(introK)) * (r % 2 ? -2.2 : 2.2);
    g.rotation.y = u.rot + sweep;
  });

  // Cards: hovered or lit ones lean out of the wall.
  cards.forEach((c) => {
    const want = c === hover || c === lit ? 1 : 0;
    const u = c.userData;
    u.hover += (want - u.hover) * (reducedMotion ? 1 : 0.15);
    const s = 1 + u.hover * 0.06;
    c.scale.set(s, s, s);
    c.position.set(0, 0, 0);
    // pull toward the centre along the card's facing direction
    const pull = u.hover * 0.9;
    c.position.x = Math.sin(u.theta) * pull;
    c.position.z = Math.cos(u.theta) * pull;
    const dim = (hover || lit) && !want && hover !== character ? 0.55 : 1;
    const target = new Color(0xffffff).multiplyScalar(c.material.map ? dim : 0.15);
    c.material.color.lerp(target, reducedMotion ? 1 : 0.18);
  });

  // Character: always facing the camera, alive through the rig.
  if (character) {
    charGroup.quaternion.copy(camera.quaternion);
    if (dive >= 0.6) {
      // Once level, only turn around the vertical axis so the feet stay planted.
      const yaw = Math.atan2(camera.position.x - charGroup.position.x, camera.position.z - charGroup.position.z);
      charGroup.rotation.set(0, yaw * 0.85, 0);
    }
    if (!paused) { animateCharacter(dt); needsRender = true; }
  }
  if (!paused && !reducedMotion) animateDust(dt);

  mouseSmooth.lerp(mouse, 0.05);
  placeCamera();

  // Keep the hover right when cards move under a still mouse.
  if (lastPointer && lastPointer.mouse && !drag && dive >= 1 && Math.round(now) % 3 === 0) setHover(pick(lastPointer.x, lastPointer.y));

  if (!paused || needsRender) renderer.render(scene, camera);
  needsRender = false;
  requestAnimationFrame(frame);
}

resize();
requestAnimationFrame(frame);
hintEl && hintEl.classList.add("is-ready");
document.body.classList.add("room-ready");

/* ---------- API for app.js and the tests ---------- */
window.room = {
  ready: true,
  enter: () => enter("api"),
  skipIntro: () => { intro.t0 -= 1e5; dive = 1; diving = null; finishEnter(); },
  get inside() { return dive >= 1; },
  get loaded() { return loaded; },
  light, focus,
  // Where a project's card is on screen right now (for tests).
  screenOf(i) {
    const c = i === "cta" ? cards.find((x) => !x.userData.item.p) : cardFor(i);
    if (!c) return null;
    const u = c.userData, a = u.theta + rows[u.row].rotation.y;
    // A card at angle a sits at (-R sin a, y, -R cos a); it faces the camera when cos a is large.
    const v = new Vector3(-R * Math.sin(a), rows[u.row].position.y, -R * Math.cos(a));
    const p = v.clone().project(camera);
    return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, front: p.z < 1 && Math.cos(a) > 0.4 };
  },
  rows: () => rows.map((g) => g.userData.rot),
};
