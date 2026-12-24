import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FRAG_END, halo } from './util';

/** Foil wrapping paper: small gold stars or snow crystals on a deep ground. */
function paper(ground, ink, kind) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = ground;
  g.fillRect(0, 0, 512, 512);
  g.strokeStyle = g.fillStyle = ink;
  g.lineWidth = 4;
  g.lineCap = 'round';
  for (let y = 0; y < 5; y++)
    for (let x = 0; x < 5; x++) {
      g.save();
      g.translate(x * 102.4 + (y % 2 ? 51 : 0) + 26, y * 102.4 + 51);
      if (kind === 'crystal') {
        for (let k = 0; k < 6; k++) {
          g.rotate(Math.PI / 3);
          g.beginPath();
          g.moveTo(0, 0);
          g.lineTo(0, 27);
          g.moveTo(0, 16);
          g.lineTo(8, 24);
          g.moveTo(0, 16);
          g.lineTo(-8, 24);
          g.stroke();
        }
      } else if (kind === 'star') {
        g.beginPath();
        for (let k = 0; k < 8; k++) {
          const r = k % 2 ? 6 : 25;
          g.lineTo(Math.cos((k * Math.PI) / 4) * r, Math.sin((k * Math.PI) / 4) * r);
        }
        g.fill();
      } else {
        g.rotate(Math.PI / 4);
        g.strokeRect(-18, -18, 36, 36);
        g.fillRect(-5, -5, 10, 10);
      }
      g.restore();
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function bow(mat) {
  const g = new THREE.Group();
  const loop = new THREE.TorusGeometry(0.3, 0.085, 10, 28);
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(loop, mat);
    const a = (i / 6) * Math.PI * 2;
    m.scale.set(1, 0.62, 1.5);
    m.position.set(Math.cos(a) * 0.29, 0.2, Math.sin(a) * 0.29);
    m.rotation.set(0, -a, 0.5, 'YXZ');
    g.add(m);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), mat);
  knot.position.y = 0.24;
  g.add(knot);
  return g;
}

const SPECS = [
  { x: -3.3, z: 7.4, w: 1.9, h: 1.6, ry: 0.32, paper: ['#0d5a3d', '#e7bd62', 'star'], ribbon: '#e9b445' },
  { x: 0, z: 8.3, w: 2.3, h: 2.1, ry: -0.12, paper: ['#d39c31', '#fff0c4', 'crystal'], ribbon: '#0b6b45' },
  { x: 3.3, z: 7.4, w: 1.9, h: 1.7, ry: -0.36, paper: ['#17357e', '#d7e4ff', 'diamond'], ribbon: '#f2ead8' },
];

export function createGifts(shared) {
  const group = new THREE.Group();
  const gifts = SPECS.map((s, i) => {
    const g = new THREE.Group();
    g.position.set(s.x, 0.02, s.z);
    g.rotation.y = s.ry;
    const foil = new THREE.MeshPhysicalMaterial({ map: paper(...s.paper), roughness: 0.34, metalness: 0.35, clearcoat: 0.7, clearcoatRoughness: 0.25 });
    const satin = new THREE.MeshPhysicalMaterial({ color: s.ribbon, roughness: 0.3, metalness: 0.3, clearcoat: 0.25 });

    const body = new THREE.Mesh(new RoundedBoxGeometry(s.w, s.h, s.w, 3, 0.06).translate(0, s.h / 2, 0), foil);
    const band = 0.3;
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(s.w + 0.05, s.h - 0.02, band).translate(0, s.h / 2, 0), satin);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(band, s.h - 0.02, s.w + 0.05).translate(0, s.h / 2, 0), satin);

    const lid = new THREE.Group();
    const lw = s.w + 0.16;
    lid.add(
      new THREE.Mesh(new RoundedBoxGeometry(lw, 0.42, lw, 3, 0.06), foil),
      new THREE.Mesh(new THREE.BoxGeometry(lw + 0.05, 0.46, band), satin),
      new THREE.Mesh(new THREE.BoxGeometry(band, 0.46, lw + 0.05), satin),
    );
    const b = bow(satin);
    b.position.y = 0.2;
    b.scale.setScalar(s.w / 1.75);
    lid.add(b);
    lid.position.y = s.h + 0.1;

    // the light waiting inside
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(s.w * 0.88, s.w * 0.88).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2, 0.8) }));
    inside.position.y = s.h + 0.012;
    inside.visible = false;
    const uBeam = { value: 0 };
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(s.w * 1.25, s.w * 0.46, 7, 28, 1, true).translate(0, s.h + 3.5, 0),
      new THREE.ShaderMaterial({
        uniforms: { ...shared, uBeam },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        vertexShader: `varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
        fragmentShader: `uniform float uBeam,uTime; varying vec2 vU; void main(){
          float s = .6+.4*sin(vU.x*62.+uTime*1.4)*sin(vU.x*25.-uTime);
          gl_FragColor = vec4(vec3(1.,.72,.3), pow(1.-vU.y,2.2)*s*uBeam*.34); ${FRAG_END} }`,
      }),
    );
    beam.visible = false;
    beam.renderOrder = 4;
    const h = halo('#ffce73', s.w * 3.4, 0);
    h.position.y = s.h * 0.75;
    g.add(body, r1, r2, lid, inside, beam, h);
    g.traverse((m) => {
      if (m.isMesh && m !== beam && m !== inside) m.castShadow = true;
    });
    g.userData = { spec: s, lid, inside, beam, uBeam, halo: h, want: 0, hover: 0, open: 0, opened: false, phase: i * 2.1 };
    group.add(g);
    return g;
  });

  return {
    group,
    gifts,
    mouth: (i) => new THREE.Vector3(SPECS[i].x, SPECS[i].h + 0.2, SPECS[i].z),
    reset() {
      for (const g of gifts) Object.assign(g.userData, { want: 0, hover: 0, open: 0, opened: false });
    },
    update(time, dt) {
      for (const g of gifts) {
        const u = g.userData;
        u.hover += (u.want - u.hover) * Math.min(1, dt * 10);
        const { lid, spec } = u;
        const idle = u.opened ? 0 : Math.max(0, Math.sin(time * 0.9 + u.phase) - 0.93) * 6; // an occasional impatient wiggle
        const shake = u.opened ? 0 : u.hover + idle * 0.5;
        g.rotation.z = Math.sin(time * 34) * 0.045 * shake;
        g.rotation.y = spec.ry + Math.sin(time * 27) * 0.05 * shake;
        g.position.y = 0.02 + Math.abs(Math.sin(time * 12)) * 0.1 * shake;
        const o = u.open;
        lid.visible = o < 0.995;
        lid.position.set(o * 2.4 * (spec.x || 0.6) * 0.45, spec.h + 0.1 + Math.sin(o * 2.2) * 6.5 + Math.sin(time * 40) * 0.05 * shake, o * 0.6);
        lid.rotation.set(o * 5, o * 4, o * -3 * Math.sign(spec.x || 1));
        lid.scale.setScalar(1 - Math.max(0, o - 0.55) / 0.46);
        u.inside.visible = u.beam.visible = o > 0;
        u.uBeam.value = Math.min(1, o * 3) * (0.72 + 0.28 * Math.sin(time * 1.7 + u.phase));
        u.halo.material.opacity = u.hover * 0.3 + Math.min(1, o * 4) * 0.4;
      }
    },
  };
}
