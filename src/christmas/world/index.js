import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { createDust, createSnow, createSparks, sampleText } from './particles';
import { createMountains, createSky, MOON } from './sky';
import { createSmoke, createVillage } from './village';
import { createTree, ORNAMENT_COLORS } from './tree';
import { createGifts } from './gifts';
import { clamp01, ease, halo, rand } from './util';

const FOV = 45;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

/**
 * Where the camera stands for each chapter. `fit` is how many metres must stay
 * visible across the screen, so narrow phones step back instead of cropping.
 * `side` slides the picture sideways on wide screens to make room for a panel.
 */
const STATIONS = {
  letter: { pos: V(-2, 5, 29), look: V(0, 7.6, 0), fit: 13, side: -0.21 },
  gifts: { pos: V(0, 4.8, 21), look: V(0, 2.5, 7.4), fit: 10.4 },
  tree: { pos: V(0, 7.2, 25), look: V(0, 8.2, 0), fit: 12.6, side: -0.17 },
  wish: { pos: V(2, 4, 35), look: V(0, 17.5, 0), fit: 12 },
  last: { pos: V(5, 5, 33), look: V(0, 10, 0), fit: 13 },
  sky: { pos: V(0, 3.5, 36), look: V(0, 27, -6), fit: 12 },
  finale: { pos: V(0, 6.5, 41), look: V(0, 4.6, 0), fit: 15 },
};

const FIRE = ['#ffa726', '#ffcf70', '#10d873', '#4f9dff', '#ffb52e', '#ff3b5c'].map((c) => new THREE.Color(c));
const GOLD = new THREE.Color('#ffc04a');
const CHAMPAGNE = new THREE.Color('#ffe9bd');

function pickQuality() {
  const small = Math.min(window.innerWidth, window.innerHeight) < 700 || window.matchMedia('(pointer: coarse)').matches;
  return small
    ? { small, dpr: 1.25, snow: 1300, sparks: 8000, dust: 4200, burst: 80, branches: 560, lights: 380, beads: 220, pines: 110, sky: 8, skySize: 384, shadow: 1024, samples: 0 }
    : { small, dpr: 1.25, snow: 3200, sparks: 20000, dust: 8000, burst: 170, branches: 1000, lights: 560, beads: 380, pines: 200, sky: 11, skySize: 640, shadow: 1536, samples: 2 };
}

export class World {
  constructor(canvas, { onBoom, onLaunch, reduced = false } = {}) {
    this.canvas = canvas;
    this.onBoom = onBoom || (() => {});
    this.onLaunch = onLaunch || (() => {});
    this.reduced = reduced;
    this.q = pickQuality();
    this.keepQuality = new URLSearchParams(window.location.search).get('quality') === 'high';

    const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer = r;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.shadowMap.autoUpdate = false; // nothing that casts a visible shadow moves
    this.dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#010208');
    this.scene.fog = new THREE.FogExp2('#0e2242', 0.0062);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 900);
    this.scene.add(this.camera);
    this.shared = { uTime: { value: 0 }, uH: { value: 800 } };

    this.time = 0;
    this.jobs = []; // tweens, in world time
    this.waits = [];
    this.booms = [];
    this.hotspots = new Map();
    this.view = { pos: V(0, 300, 60), look: V(0, 300, 0), side: 0 };
    this.pointer = { x: 0, y: 0, sx: 0, sy: 0 };
    this.station = null;
    this.showUntil = 0;
    this.nextShell = 0;

    this.flashLight = new THREE.DirectionalLight('#fff', 0); // fireworks lighting the snow
    this.flashLight.position.set(0, 40, 14);
    this.buildStarlight();

    this.composer = new EffectComposer(r, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: this.q.samples }));
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.5, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.resize = this.resize.bind(this);
    this.onMove = (e) => {
      this.pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      this.pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener('resize', this.resize);
    window.addEventListener('pointermove', this.onMove, { passive: true });
    this.resize();
  }

  /** Stars, snow and sparks: all the opening needs, so it can start at once. */
  buildStarlight() {
    const { scene, shared, q } = this;
    this.land = new THREE.Group();
    this.land.visible = false;
    scene.add(this.land);
    this.snow = createSnow(q.snow, shared);
    this.sparks = createSparks(q.sparks, shared);
    this.dust = createDust(q.dust, shared);
    this.dust.points.position.z = -10;
    this.camera.add(this.dust.points);
    this.flash = halo('#ffe2a6', 1, 0);
    this.flash.position.z = -8;
    this.flash.material.depthTest = false;
    this.camera.add(this.flash);
    this.comet = halo('#fff0cc', 2, 0);
    this.comet.material.depthTest = false;
    scene.add(this.snow, this.sparks.points, this.comet);
  }

  /** The village and everything in it, built in small steps between frames. */
  async buildLand() {
    const { scene, shared, q, land } = this;
    const breathe = () => new Promise((r) => setTimeout(r, 24));

    // A tiny lit room, baked into a reflection map for the glass and gold.
    const room = new THREE.Scene();
    room.background = new THREE.Color('#0a1730');
    const card = (color, power, x, y, z, w, h) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    card('#ffdca0', 9, 5, 4, 7, 3.4, 3.4);
    card('#9cc4ff', 4, -7, 6, 2, 4, 5);
    card('#2ad08a', 2.2, 0, 8, -6, 10, 3);
    card('#ffb35a', 2.5, 0, -6, 3, 12, 3);
    for (let i = 0; i < 16; i++) card('#ffd48a', 14, Math.cos(i * 2.4) * 7, Math.sin(i * 1.7) * 4, Math.sin(i * 2.4) * 7, 0.35, 0.35);
    const pm = new THREE.PMREMGenerator(this.renderer);
    scene.environment = pm.fromScene(room, 0.015).texture;
    scene.environmentIntensity = 0.32;
    pm.dispose();
    await breathe();

    const moon = new THREE.DirectionalLight('#a9c6ff', 1.45);
    moon.position.copy(MOON).multiplyScalar(70);
    moon.position.z = 30; // cheat the moon forward so faces catch its light
    moon.castShadow = true;
    moon.shadow.mapSize.setScalar(q.shadow);
    Object.assign(moon.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 180 });
    moon.shadow.bias = -0.0012;
    moon.shadow.normalBias = 0.06;
    land.add(moon, new THREE.HemisphereLight('#4a76c0', '#1a2440', 1.0));
    const warm = new THREE.PointLight('#ffb45e', 70, 26, 1.8);
    warm.position.set(0, 4.5, 12.5);
    const crown = new THREE.PointLight('#ffd08a', 40, 20, 1.8);
    crown.position.set(0, 14, 4.5);
    land.add(warm, crown, this.flashLight);

    this.sky = createSky(shared, q.sky, q.skySize);
    this.sky.userData.paint(this.renderer);
    await breathe();
    const mountains = createMountains();
    await breathe();
    const village = await createVillage(q, breathe);
    await breathe();
    this.tree = createTree(q, shared);
    await breathe();
    this.gifts = createGifts(shared);
    land.add(this.sky, mountains, village.group, createSmoke(village.smoke, shared), this.tree.group, this.gifts.group);

    this.tree.ornaments.forEach((o, i) => this.hotspots.set(`ornament-${i}`, { obj: o, size: 1.05 }));
    this.gifts.gifts.forEach((g, i) => this.hotspots.set(`gift-${i}`, { obj: g, size: g.userData.spec.w * 1.35, lift: g.userData.spec.h * 0.6 }));
    this.hotspots.set('star', { obj: this.tree.star, size: 2.1 });
  }

  /** Resolves when the village can be shown. Safe to call more than once. */
  prepareLand() {
    this.landReady ||= this.buildLand().then(() => this.warmUp());
    return this.landReady;
  }

  /** Compile and upload the village off screen, so its first frame is smooth. */
  async warmUp() {
    const { renderer: r, scene, land } = this;
    const tiny = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType, samples: this.q.samples });
    const eye = new THREE.PerspectiveCamera(FOV, 1.6, 0.1, 900);
    const { pos, look } = this.resolve('finale');
    eye.position.copy(pos);
    eye.lookAt(look);
    // Shaders depend on the lights and the target, so set both while compiling.
    land.visible = true;
    r.setRenderTarget(tiny);
    const compiled = r.compileAsync(scene, eye);
    r.setRenderTarget(null);
    land.visible = false;
    await compiled;
    land.visible = true;
    r.shadowMap.needsUpdate = true;
    r.setRenderTarget(tiny);
    r.render(scene, eye);
    r.setRenderTarget(null);
    land.visible = false;
    tiny.dispose();
  }

  start() {
    this.last = performance.now();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.w = w;
    this.h = h;
    this.renderer.setPixelRatio(this.dpr);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(this.dpr);
    this.composer.setSize(w, h);
    this.bloom.setSize((w * this.dpr) / 2, (h * this.dpr) / 2);
    this.shared.uH.value = h * this.dpr;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    if (this.station && !this.moving) Object.assign(this.view, this.resolve(this.station));
  }

  resolve(name) {
    const s = STATIONS[name];
    const wide = this.w / this.h > 1.05;
    const dir = s.pos.clone().sub(s.look);
    const need = s.fit / 2 / (Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * (this.w / this.h));
    const pos = s.look.clone().addScaledVector(dir.clone().normalize(), Math.max(dir.length(), need));
    pos.y = Math.max(pos.y, 2.6);
    return { pos, look: s.look.clone(), side: wide ? s.side || 0 : 0 };
  }

  /* ---------------------------------------------------------- timekeeping */

  wait(sec) {
    return new Promise((res) => this.waits.push({ at: this.time + sec, res }));
  }

  tween(sec, fn, e = ease.inOut, key) {
    if (key) this.jobs = this.jobs.filter((j) => j.key !== key);
    return new Promise((res) => this.jobs.push({ t0: this.time, sec, fn, e, res, key }));
  }

  frame() {
    const now = performance.now();
    const raw = (now - this.last) / 1000;
    this.last = now;
    this.watchSpeed(raw);
    const dt = Math.min(raw, 0.1);
    this.time += dt;
    this.shared.uTime.value = this.time;

    for (const j of [...this.jobs]) {
      const k = clamp01((this.time - j.t0) / j.sec);
      j.fn(j.e(k), k);
      if (k >= 1) {
        this.jobs = this.jobs.filter((x) => x !== j);
        j.res();
      }
    }
    const due = this.waits.filter((w) => w.at <= this.time);
    if (due.length) {
      this.waits = this.waits.filter((w) => w.at > this.time);
      due.forEach((w) => w.res());
    }
    for (const b of this.booms.filter((x) => x.at <= this.time)) {
      this.flashLight.color.copy(b.color);
      this.flashLight.intensity = Math.min(2.6, this.flashLight.intensity + b.power);
      this.onBoom(b.power);
    }
    this.booms = this.booms.filter((x) => x.at > this.time);
    this.flashLight.intensity *= Math.exp(-dt * 3.2);

    if (this.time < this.showUntil && this.time > this.nextShell) {
      this.shell();
      this.nextShell = this.time + rand(0.12, 0.42) * (this.q.small ? 1.5 : 1);
    }

    if (this.land.visible) {
      this.tree.update(this.time, dt, this.reduced);
      this.gifts.update(this.time, dt);
    }
    this.applyCamera(dt);
    if (this.land.visible) this.placeHotspots();
    this.sparks.flush();
    this.tick = (this.tick || 0) + 1;
    if (this.land.visible && this.tick % 5 === 0) this.sky.userData.paint(this.renderer);
    this.composer.render();
  }

  /** Trade sharpness, then bloom, for smoothness on slower devices. */
  watchSpeed(raw) {
    if (this.keepQuality || raw > 0.5 || !this.land.visible) return;
    this.avg = this.avg ? this.avg * 0.93 + raw * 0.07 : raw;
    this.sinceChange = (this.sinceChange || 0) + raw;
    if (this.sinceChange < 1 || this.avg < 1 / 48) return;
    this.sinceChange = 0;
    this.avg = 0;
    if (this.dpr > 1) this.dpr = Math.max(0.85, this.dpr * 0.78);
    else if (this.bloom.enabled) this.bloom.enabled = false;
    else if (this.dpr > 0.6) this.dpr = 0.6;
    else return;
    this.resize();
  }

  applyCamera(dt) {
    const { camera, view, pointer: p } = this;
    const k = 1 - Math.exp(-dt * 2.4);
    p.sx += (p.x - p.sx) * k;
    p.sy += (p.y - p.sy) * k;
    const a = this.reduced ? 0 : 1;
    camera.position.copy(view.pos);
    camera.position.x += (p.sx * 1.1 + Math.sin(this.time * 0.21) * 0.45) * a;
    camera.position.y += (-p.sy * 0.5 + Math.sin(this.time * 0.29) * 0.18) * a;
    camera.lookAt(view.look);
    if (view.side) camera.setViewOffset(this.w, this.h, view.side * this.w, 0, this.w, this.h);
    else if (camera.view?.enabled) camera.clearViewOffset();
    camera.updateMatrixWorld();
  }

  go(name, sec = 2.6) {
    this.station = name;
    this.moving = true;
    const a = { pos: this.view.pos.clone(), look: this.view.look.clone(), side: this.view.side };
    const b = this.resolve(name);
    return this.tween(
      this.reduced ? 0.6 : sec,
      (k) => {
        this.view.pos.lerpVectors(a.pos, b.pos, k);
        this.view.look.lerpVectors(a.look, b.look, k);
        this.view.side = a.side + (b.side - a.side) * k;
      },
      ease.inOut,
      'camera',
    ).then(() => {
      this.moving = false;
    });
  }

  /* ------------------------------------------- HTML buttons over 3D things */

  bind(id, el) {
    const h = this.hotspots.get(id);
    if (h) h.el = el;
    else if (el) this.prepareLand().then(() => el.isConnected && this.bind(id, el));
  }

  hover(id, on) {
    const h = this.hotspots.get(id);
    if (h) h.obj.userData.want = on ? 1 : 0;
  }

  placeHotspots() {
    const v = this._v || (this._v = V(0, 0, 0));
    for (const h of this.hotspots.values()) {
      if (!h.el) continue;
      h.obj.getWorldPosition(v);
      v.y += h.lift || 0;
      const d = v.distanceTo(this.camera.position);
      v.project(this.camera);
      const px = Math.max(44, (h.size / d / Math.tan(THREE.MathUtils.degToRad(FOV / 2))) * this.h * 0.5);
      const x = (v.x * 0.5 + 0.5) * this.w;
      const y = (-v.y * 0.5 + 0.5) * this.h;
      const size = Math.round(px / 4) * 4;
      if (h.el.offsetSize !== size) {
        h.el.offsetSize = size;
        h.el.style.width = h.el.style.height = `${size}px`;
      }
      h.el.style.transform = `translate(${Math.round(x - size / 2)}px, ${Math.round(y - size / 2)}px)`;
    }
  }

  /* -------------------------------------------------------------- effects */

  burst(p, { n = 200, color = GOLD, color2 = CHAMPAGNE, speed = 6, life = 2, size = 0.22, gravity = 1.6, delay = 0, up = 0, ring = false, tail = 1 } = {}) {
    const d = V(0, 0, 0);
    for (let i = 0; i < n; i++) {
      if (ring) {
        const a = (i / n) * Math.PI * 2;
        d.set(Math.cos(a), Math.sin(a) * 0.35, Math.sin(a) * 0.9);
      } else d.randomDirection();
      d.multiplyScalar(speed * (ring ? 1 : 0.45 + Math.random() ** 0.5 * 0.6));
      d.y += up * Math.random();
      const c = Math.random() < 0.7 ? color : color2;
      const l = life * rand(0.6, 1.15);
      const s = size * rand(0.6, 1.3);
      // a tail is the same spark again, a few moments late
      for (let k = 0; k < tail; k++) this.sparks.emit(p, d, c, this.time + delay + k * 0.045, l, s * (1 - k * 0.2), gravity);
    }
  }

  /** One rocket: a rising trail, then a flower of light behind the village. */
  shell(at) {
    const p = at || V(rand(-34, 34), rand(21, 40), rand(-46, -16));
    const c = FIRE[Math.floor(Math.random() * FIRE.length)];
    const c2 = Math.random() < 0.5 ? CHAMPAGNE : FIRE[Math.floor(Math.random() * FIRE.length)];
    const rise = 0.95;
    const v = V(0, 0, 0);
    const q = V(0, 0, 0);
    for (let i = 0; i < 26; i++) {
      const f = i / 26;
      q.set(p.x + (1 - f) * 2, p.y * (1 - (1 - f) ** 2), p.z);
      v.set(rand(-0.3, 0.3), rand(-1, 0), 0);
      this.sparks.emit(q, v, GOLD, this.time + f * rise, 0.7, 0.3, 1);
    }
    const kind = Math.random();
    const n = this.q.burst;
    if (kind < 0.55) this.burst(p, { n, color: c, color2: c2, speed: rand(15, 22), life: 2.4, size: 0.62, gravity: 2, delay: rise, tail: 4 });
    else if (kind < 0.8) {
      this.burst(p, { n: n * 0.6, color: c, speed: 14, life: 2, size: 0.6, delay: rise, tail: 3 });
      this.burst(p, { n: n * 0.4, color: c2, color2: c2, speed: 21, life: 2.1, size: 0.6, delay: rise, ring: true, tail: 3 });
    } else this.burst(p, { n, color: GOLD, speed: 15, life: 3.5, size: 0.52, gravity: 3.4, delay: rise, tail: 4 }); // golden willow
    this.onLaunch();
    this.booms.push({ at: this.time + rise, color: c, power: 0.45 });
  }

  whiteout(peak, sec) {
    return this.tween(
      sec,
      (_, k) => {
        this.flash.scale.setScalar(6 + ease.out(k) * 46);
        this.flash.material.opacity = peak * (k < 0.08 ? k / 0.08 : (1 - (k - 0.08) / 0.92) ** 2);
      },
      ease.linear,
      'flash',
    );
  }

  /** A shooting star between two points in world space. */
  async shoot(from, to, sec, { size = 2.4, bend = 0, width = 0.3 } = {}) {
    const p = V(0, 0, 0);
    const q = V(0, 0, 0);
    let prev = 0;
    const at = (k, out) => {
      out.lerpVectors(from, to, k);
      out.y += Math.sin(k * Math.PI) * bend;
      return out;
    };
    await this.tween(
      sec,
      (k) => {
        at(k, p);
        this.comet.position.copy(p);
        this.comet.scale.setScalar(size * (1 + Math.sin(this.time * 40) * 0.12));
        this.comet.material.opacity = Math.min(1, k * 8);
        const steps = Math.ceil((k - prev) * (this.q.small ? 340 : 620));
        for (let i = 0; i < steps; i++) {
          at(prev + ((k - prev) * i) / steps, q);
          this.sparks.emit(q, V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).multiplyScalar(width * 2), Math.random() < 0.5 ? GOLD : CHAMPAGNE, this.time, rand(0.4, 1.5), size * rand(0.05, 0.13), 0.5);
        }
        prev = k;
      },
      ease.sine,
    );
    this.comet.material.opacity = 0;
  }

  /* ------------------------------------------------- the writing starlight */

  scatter() {
    const x = 11 * Math.max(0.6, this.camera.aspect);
    this.dust.u.uGain.value = 1.2;
    this.dust.aim(() => [rand(-x, x), rand(-9, 9), rand(-24, 3)]);
  }

  write(lines, { heart, y = 0, maxW = 0.86, maxH = 0.56, ...rest } = {}) {
    const s = sampleText(lines, this.dust.count, { heart, ...rest });
    const vh = 2 * 10 * Math.tan(THREE.MathUtils.degToRad(FOV / 2));
    const vw = vh * this.camera.aspect;
    const k = Math.min((vw * maxW) / s.w, (vh * maxH) / s.h);
    this.dust.u.uSize.value = Math.min(0.075, Math.max(0.034, k * 8));
    this.dust.u.uGain.value = lines[0].length === 1 ? 0.42 : 0.85; // one digit packs every star into a small space
    this.dust.aim((i) => [s.points[i * 3] * k, s.points[i * 3 + 1] * k + y * vh, rand(-0.05, 0.05), s.points[i * 3 + 2]]);
  }

  morph(sec) {
    const u = this.dust.u.uMorph;
    return this.tween(sec, (k) => (u.value = k), ease.linear, 'morph');
  }

  dustTo(opacity, sec) {
    const u = this.dust.u.uOpacity;
    const a = u.value;
    return this.tween(sec, (k) => (u.value = a + (opacity - a) * k), ease.linear, 'dust');
  }

  /* --------------------------------------------------------------- scenes */

  async intro({ onCount, onStreak, onBlast }) {
    const { dust } = this;
    this.scatter();
    dust.u.uMorph.value = 1;
    dust.u.uWarp.value = 0;
    dust.u.uSwirl.value = 1;
    dust.u.uSize.value = 0.06;
    this.dustTo(0.9, 0.5);
    await this.wait(0.35);
    for (const n of ['3', '2', '1']) {
      this.write([n], { maxH: 0.62 });
      onCount(n);
      await this.morph(0.62);
      await this.wait(0.3);
    }
    const s = Math.max(0.55, Math.min(1, this.camera.aspect));
    const from = this.camera.localToWorld(V(-13 * s, 5.4, -12));
    const hit = this.camera.localToWorld(V(0, 0, -12));
    onStreak();
    await this.shoot(from, hit, 0.72, { size: 2.6, bend: 0.6 });
    onBlast();
    this.whiteout(this.reduced ? 0.25 : 1, 1.9);
    this.burst(hit, { n: this.q.small ? 900 : 1900, speed: 11, life: 3, size: 0.17, gravity: 0.5 });
    this.burst(hit, { n: this.q.small ? 160 : 340, speed: 15, life: 1.6, size: 0.2, gravity: 0, ring: true });
    dust.u.uSwirl.value = 2.4;
    this.scatter();
    dust.u.uSize.value = 0.06;
    await this.morph(1.7);
  }

  async reveal() {
    const { dust, view } = this;
    this.burst(this.camera.localToWorld(V(0, -1.2, -9)), { n: 420, speed: 8, life: 1.8, size: 0.14, gravity: 0.4 });
    // rush forward through the stars...
    this.tween(1.5, (k) => (dust.u.uWarp.value = k), ease.in);
    await Promise.all([this.wait(1.05), this.prepareLand()]);
    this.whiteout(this.reduced ? 0.4 : 1.2, 2.4);
    await this.wait(0.28);
    // ...and come out above the valley
    this.land.visible = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.tree.uLit.value = 0;
    this.dustTo(0, 0.4);
    const end = this.resolve('letter');
    this.station = 'letter';
    this.moving = true;
    const path = new THREE.CatmullRomCurve3([V(8, 62, 118), V(30, 40, 84), V(16, 17, 54), end.pos]);
    const eyes = new THREE.CatmullRomCurve3([V(-26, 104, -60), V(-8, 40, -40), V(0, 10, -8), end.look]);
    const sec = this.reduced ? 0.1 : 8.5;
    this.wait(sec * 0.62).then(() => this.tween(2.8, (k) => (this.tree.uLit.value = k), ease.sine));
    await this.tween(
      sec,
      (k) => {
        path.getPoint(k, view.pos);
        eyes.getPoint(k, view.look);
        view.side = end.side * ease.in(k);
      },
      ease.sine,
      'camera',
    );
    this.moving = false;
    this.tree.star.userData.boost = 1;
  }

  openGift(i) {
    const u = this.gifts.gifts[i].userData;
    if (u.opened) return Promise.resolve();
    u.opened = true;
    u.want = 0;
    const p = this.gifts.mouth(i);
    this.tween(1.25, (k) => (u.open = k), ease.out);
    this.burst(p, { n: this.q.small ? 260 : 560, speed: 4.6, up: 9, life: 2.4, size: 0.13, gravity: 4.2 });
    this.burst(p, { n: 120, color: FIRE[2], color2: FIRE[3], speed: 3, up: 6, life: 2.8, size: 0.12, gravity: 3 });
    [-16, 0, 16].forEach((x, k) => this.wait(0.15 + k * 0.32).then(() => this.shell(V(x + rand(-3, 3), rand(17, 24), -14))));
    return this.wait(1.15);
  }

  touchOrnament(i) {
    const o = this.tree.ornaments[i];
    Object.assign(o.userData, { ring: 1, seen: true });
    const c = new THREE.Color(ORNAMENT_COLORS[i % 4]);
    this.burst(o.getWorldPosition(V(0, 0, 0)), { n: 90, color: c, speed: 3, life: 1.3, size: 0.11, gravity: 1.4 });
  }

  touchStar() {
    this.tree.star.userData.boost = 1;
    const p = this.tree.star.getWorldPosition(V(0, 0, 0));
    this.burst(p, { n: this.q.small ? 300 : 700, speed: 9, life: 3, size: 0.16, gravity: 1.8 });
    this.burst(p, { n: 140, speed: 11, life: 1.6, size: 0.16, gravity: 0, ring: true });
  }

  /** The typed wish becomes starlight, gathers to a point, and flies. */
  async wish(lines, onFly) {
    const { dust } = this;
    dust.u.uWarp.value = 0;
    dust.u.uSwirl.value = 1.2;
    dust.aim(() => [rand(-2.4, 2.4), rand(-3.4, -2.4), rand(-1, 0)]);
    dust.u.uMorph.value = 1;
    this.write(lines, { y: 0.12, maxW: 0.82, maxH: 0.42 });
    this.dustTo(1, 0.5);
    await this.morph(2);
    await this.wait(1.9);
    dust.aim(() => [rand(-0.05, 0.05), 2.1 + rand(-0.05, 0.05), 0]);
    await this.morph(1.5);
    const from = this.camera.localToWorld(V(0, 2.1, -10));
    this.dustTo(0, 0.25);
    this.burst(from, { n: 260, speed: 3.4, life: 1.4, size: 0.1, gravity: 0.3 });
    onFly();
    const s = Math.min(1, this.camera.aspect);
    const to = this.camera.localToWorld(V(30 * s, 24, -90));
    await this.shoot(from, to, 2.2, { size: 1.5, bend: 5, width: 0.22 });
    this.burst(to, { n: 200, speed: 9, life: 2, size: 0.5, gravity: 0.6 });
  }

  fireworks(sec) {
    this.showUntil = Math.max(this.showUntil, this.time + sec);
  }

  /** Letters of light across the whole sky. */
  async proclaim(lines) {
    const { dust } = this;
    dust.u.uWarp.value = 0;
    this.scatter();
    dust.u.uMorph.value = 1;
    dust.u.uSwirl.value = 2;
    this.write(lines, { heart: true, maxW: 0.88, maxH: 0.74 });
    this.dustTo(1, 0.6);
    await this.morph(2.4);
  }

  /** Dim the northern lights so the fireworks own the sky. */
  aurora(level, sec = 2) {
    const u = this.sky.children[0].material.uniforms.uAurora;
    const a = u.value;
    return this.tween(sec, (k) => (u.value = a + (level - a) * k), ease.linear, 'aurora');
  }

  /** Development shortcut: stand in a chapter without the opening. */
  async jump(name) {
    await this.prepareLand();
    this.land.visible = true;
    this.renderer.shadowMap.needsUpdate = true;
    this.station = name;
    Object.assign(this.view, this.resolve(name));
  }

  async disperse() {
    this.dust.u.uSwirl.value = 1.6;
    this.scatter();
    this.dustTo(0.55, 2);
    await this.morph(2.2);
  }

  async rewind() {
    this.showUntil = 0;
    this.whiteout(this.reduced ? 0.2 : 1, 1.6);
    await this.wait(0.16);
    this.jobs = this.jobs.filter((j) => j.key === 'flash');
    this.land.visible = false;
    this.sky.children[0].material.uniforms.uAurora.value = 1;
    this.station = null;
    this.moving = false;
    this.gifts.reset();
    for (const o of this.tree.ornaments) o.userData.seen = false;
    this.view.pos.set(0, 300, 60);
    this.view.look.set(0, 300, 0);
    this.view.side = 0;
    await this.wait(0.9);
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('pointermove', this.onMove);
    this.renderer.dispose();
  }
}
