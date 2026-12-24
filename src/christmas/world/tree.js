import * as THREE from 'three';
import { FRAG_END, glowTexture, halo, seeded } from './util';

export const TREE_H = 14.4;
const BASE = 1.5;
/** Tree radius at height fraction t, with a hint of tiers. */
const radius = (t) => 5.3 * (1 - t) ** 0.86 * (0.93 + 0.09 * Math.cos(t * 44));
const yAt = (t) => BASE + t * (TREE_H - BASE);

/** One fir branch along +x: twigs bristling with needles, frosted on top. */
function branchGeometry(rnd) {
  const pos = [];
  const nor = [];
  const col = [];
  const dark = new THREE.Color('#04301d');
  const mid = new THREE.Color('#0f6e42');
  const frost = new THREE.Color('#cfe4f0');
  const c = new THREE.Color();
  const a = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const tip = new THREE.Vector3();
  const twig = (o, d, len, needles) => {
    for (let i = 0; i < needles; i++) {
      const f = (i + 0.5) / needles;
      a.copy(o).addScaledVector(d, len * f);
      const spin = i * 2.4 + rnd();
      dir.set(d.x, 0, d.z).multiplyScalar(0.75);
      dir.x += -d.z * Math.cos(spin);
      dir.z += d.x * Math.cos(spin);
      dir.y += Math.sin(spin) * 0.7;
      dir.normalize();
      const l = 0.13 * (1.15 - f * 0.45);
      tip.copy(a).addScaledVector(dir, l);
      side.crossVectors(dir, new THREE.Vector3(0.2, 1, 0.1)).normalize().multiplyScalar(0.0155);
      pos.push(a.x - side.x, a.y - side.y, a.z - side.z, a.x + side.x, a.y + side.y, a.z + side.z, tip.x, tip.y, tip.z);
      const up = dir.y > 0.05 && rnd() < 0.16;
      for (let k = 0; k < 3; k++) {
        nor.push(dir.x * 0.5 + 0.35, 0.75, dir.z * 0.5);
        c.copy(dark).lerp(mid, 0.2 + a.x * 0.6 + (k === 2 ? 0.25 : 0));
        if (up) c.lerp(frost, k === 2 ? 0.85 : 0.4);
        col.push(c.r, c.g, c.b);
      }
    }
  };
  const O = new THREE.Vector3();
  const X = new THREE.Vector3(1, 0, 0);
  twig(O, X, 1, 26);
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
      const f = 0.12 + i * 0.145;
      twig(new THREE.Vector3(f, 0, 0), new THREE.Vector3(0.72, -0.05, s * 0.7).normalize(), 0.42 * (1.05 - f * 0.75), 11);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}

function starShape(outer, inner) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? inner : outer;
    s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  return s;
}

function rayTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.translate(128, 128);
  for (let i = 0; i < 4; i++) {
    g.rotate(Math.PI / 4);
    const long = i % 2 ? 126 : 74;
    const gr = g.createLinearGradient(-long, 0, long, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.5, 'rgba(255,255,255,.9)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(0, 0, long, i % 2 ? 2.4 : 1.5, 0, 0, 7);
    g.fill();
  }
  return new THREE.CanvasTexture(c);
}

export const ORNAMENT_COLORS = ['#e8b64c', '#1f8f5f', '#2f62c4', '#f3e3c0'];
// angle (radians, 0 faces the visitor) and height fraction
const ORNAMENTS = [
  [-0.72, 0.1], [0.0, 0.08], [0.74, 0.11],
  [-0.36, 0.23], [0.42, 0.25], [-0.86, 0.3],
  [0.9, 0.34], [0.02, 0.39], [-0.55, 0.47],
  [0.58, 0.5], [-0.05, 0.61], [0.32, 0.74],
];

export function createTree(quality, shared) {
  const rnd = seeded(12);
  const group = new THREE.Group();

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.62, 3.4, 10).translate(0, 1.2, 0), new THREE.MeshStandardMaterial({ color: '#2b1b12', roughness: 1 }));
  const core = new THREE.Mesh(
    new THREE.ConeGeometry(2.9, 10.4, 20).translate(0, BASE + 5.2, 0),
    new THREE.MeshStandardMaterial({ color: '#04170f', roughness: 1 }),
  );
  core.castShadow = true;
  group.add(trunk, core);

  const n = quality.branches;
  const branches = new THREE.InstancedMesh(
    branchGeometry(rnd),
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
    n,
  );
  const o = new THREE.Object3D();
  o.rotation.order = 'YZX';
  let placed = 0;
  for (let i = 0; i < n; i++) {
    const t = 1 - (1 - ((i + 0.5) / n) * 0.997) ** 0.62; // even cover, a little denser at the top
    const R = radius(t);
    const a = i * 2.39996;
    if (Math.sin(a) > 0.4) continue; // the far side is never seen
    const len = Math.max(0.65, R * (0.6 + rnd() * 0.16));
    const start = Math.max(0, R - len) * 0.98;
    o.position.set(Math.cos(a) * start, yAt(t) + rnd() * 0.24, -Math.sin(a) * start);
    o.rotation.set((rnd() - 0.5) * 0.7, a, -0.3 + t * 0.75 + (rnd() - 0.5) * 0.2);
    o.scale.set(len, len * 0.95, Math.min(len, 1.9) * (0.9 + rnd() * 0.3));
    o.updateMatrix();
    branches.setMatrixAt(placed++, o.matrix);
  }
  branches.count = placed;
  branches.castShadow = true;
  branches.frustumCulled = false;
  group.add(branches);

  /* fairy lights */
  const L = quality.lights;
  const lp = new Float32Array(L * 3);
  const lc = new Float32Array(L * 3);
  const ls = new Float32Array(L);
  const palette = [[1, 0.72, 0.28], [1, 0.86, 0.6], [1, 0.72, 0.28], [0.35, 1, 0.62], [0.5, 0.75, 1]];
  for (let i = 0; i < L; i++) {
    const t = 1 - Math.sqrt(1 - (i + 0.5) / L);
    const a = t * Math.PI * 2 * 11 + rnd() * 0.12;
    const r = radius(t) * (0.95 + rnd() * 0.07) + 0.06;
    lp.set([Math.sin(a) * r, yAt(t) + Math.sin(a * 6) * 0.08 - r * 0.13 + 0.2, Math.cos(a) * r], i * 3);
    lc.set(palette[Math.floor(rnd() * palette.length)], i * 3);
    ls[i] = rnd() * 60;
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  lg.setAttribute('aC', new THREE.BufferAttribute(lc, 3));
  lg.setAttribute('aS', new THREE.BufferAttribute(ls, 1));
  const uLit = { value: 1 };
  const lights = new THREE.Points(
    lg,
    new THREE.ShaderMaterial({
      uniforms: { ...shared, uLit },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uTime,uH,uLit; attribute vec3 aC; attribute float aS; varying vec3 vC;
        void main(){ vec4 mv = modelViewMatrix*vec4(position,1.);
          float tw = .55 + .45*sin(uTime*(.9+fract(aS)*1.8)+aS);
          // lights climb the tree from the ground when it is switched on
          float on = smoothstep(position.y-.8, position.y, uLit*17.);
          vC = aC*(tw*1.5+.35)*on; gl_Position = projectionMatrix*mv;
          gl_PointSize = (.34+tw*.14)*projectionMatrix[1][1]*uH*.5/-mv.z; }`,
      fragmentShader: `varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.;
        float a = smoothstep(.26,.12,r)*1.5 + pow(smoothstep(1.,0.,r),2.6)*.5;
        gl_FragColor=vec4(vC, a); ${FRAG_END} }`,
    }),
  );
  lights.renderOrder = 3;
  group.add(lights);

  /* gold bead garland, draped in the gaps between the light rows */
  const B = quality.beads;
  const metal = (color, extra) => new THREE.MeshStandardMaterial({ color, metalness: 0.92, roughness: 0.14, envMapIntensity: 1.6, ...extra });
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 6, 5), metal('#e9b445'), B);
  for (let i = 0; i < B; i++) {
    const t = 1 - Math.sqrt(1 - ((i + 0.5) / B) * 0.96);
    const a = t * Math.PI * 2 * 6.5 + 1;
    const r = radius(t) * 1.01 + 0.05;
    o.rotation.set(0, 0, 0);
    o.scale.setScalar(1);
    o.position.set(Math.sin(a) * r, yAt(t) - 0.28 * Math.abs(Math.sin(a * 4)) - r * 0.13 + 0.25, Math.cos(a) * r);
    o.updateMatrix();
    beads.setMatrixAt(i, o.matrix);
  }
  beads.frustumCulled = false;
  group.add(beads);

  /* small glass baubles */
  const S = 110;
  const small = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 12, 9), metal('#ffffff'), S);
  const c = new THREE.Color();
  for (let i = 0; i < S; i++) {
    const t = 1 - Math.sqrt(1 - ((i + 0.5) / S) * 0.94);
    const a = i * 2.39996 + 0.7;
    const r = radius(t) * 0.99;
    o.position.set(Math.sin(a) * r, yAt(t) - r * 0.16, Math.cos(a) * r);
    o.scale.setScalar(0.75 + rnd() * 0.5);
    o.updateMatrix();
    small.setMatrixAt(i, o.matrix);
    small.setColorAt(i, c.set(ORNAMENT_COLORS[i % 4]));
  }
  small.frustumCulled = false;
  group.add(small);

  /* the twelve that hold a message */
  const sphere = new THREE.SphereGeometry(0.42, 28, 20);
  const cap = new THREE.CylinderGeometry(0.1, 0.12, 0.13, 14).translate(0, 0.46, 0);
  const capMat = metal('#f0c766');
  const ornaments = ORNAMENTS.map(([a, t], i) => {
    const g = new THREE.Group();
    const color = ORNAMENT_COLORS[i % 4];
    const mat = metal(color, { emissive: color, emissiveIntensity: 0.12 });
    const h = halo(color, 2.1, 0.35);
    g.add(new THREE.Mesh(sphere, mat), new THREE.Mesh(cap, capMat), h);
    const r = radius(t) + 0.3;
    g.position.set(Math.sin(a) * r, yAt(t) - r * 0.12, Math.cos(a) * r);
    g.userData = { mat, halo: h, hover: 0, want: 0, ring: 0, seen: false, phase: i * 1.7 };
    group.add(g);
    return g;
  });

  /* the star at the top */
  const star = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ExtrudeGeometry(starShape(0.98, 0.42), { depth: 0.1, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.1, bevelSegments: 2 }).translate(0, 0, -0.05),
    new THREE.MeshStandardMaterial({ color: '#ffcf62', metalness: 0.7, roughness: 0.25, emissive: '#ffb02e', emissiveIntensity: 1.1 }),
  );
  const starHalo = halo('#ffc862', 7, 0.6);
  const rays = halo('#ffe2a0', 6.5, 0.75);
  rays.material.map = rayTexture();
  star.add(body, starHalo, rays);
  star.position.set(0, TREE_H + 0.75, 0);
  group.add(star);

  star.userData.boost = 0;
  return {
    group,
    ornaments,
    star,
    uLit,
    update(time, dt, reduced) {
      body.rotation.y = reduced ? 0 : Math.sin(time * 0.5) * 0.55;
      const p = 0.5 + 0.5 * Math.sin(time * 1.6);
      starHalo.scale.setScalar(6.4 + p * 1.8 + star.userData.boost * 9);
      rays.scale.setScalar(5.6 + p * 1.6 + star.userData.boost * 12);
      rays.material.rotation = reduced ? 0 : time * 0.06;
      star.userData.boost *= Math.exp(-dt * 1.4);
      for (const g of ornaments) {
        const u = g.userData;
        u.hover += (u.want - u.hover) * Math.min(1, dt * 9);
        u.ring *= Math.exp(-dt * 1.5);
        const pulse = 0.5 + 0.5 * Math.sin(time * 1.9 + u.phase);
        g.rotation.z = Math.sin(time * 1.1 + u.phase) * 0.05 + Math.sin(time * 9) * u.ring * 0.5;
        g.scale.setScalar(1 + u.hover * 0.22);
        u.halo.material.opacity = (u.seen ? 0.14 : 0.24 + pulse * 0.24) + u.hover * 0.4 + u.ring * 0.4;
        u.mat.emissiveIntensity = 0.1 + u.hover * 0.45 + u.ring * 0.8;
      }
    },
  };
}
