import * as THREE from 'three';

/** Shared low-poly building blocks. Everything in the game is made from these, so it keeps one look. */
export const COLORS = {
  ink: '#e8e2d0', amber: 0xf2b134, red: 0xd9503f, steel: 0x59616d, dark: 0x23282f,
  wood: 0x9a6b3f, leaf: 0x5f9a4a, skin: 0xd8a47f, rumor: 0x7fd6e8, bone: 0xcfc8b4,
};

const materials = new Map<string, THREE.MeshLambertMaterial>();
export function mat(color: number, glow = 0): THREE.MeshLambertMaterial {
  const key = `${color}/${glow}`;
  let m = materials.get(key);
  if (!m) {
    m = new THREE.MeshLambertMaterial({ color, flatShading: true, emissive: color, emissiveIntensity: glow });
    materials.set(key, m);
  }
  return m;
}

const geometries = new Map<string, THREE.BufferGeometry>();
function shared(key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry {
  let g = geometries.get(key);
  if (!g) geometries.set(key, (g = make()));
  return g;
}

export function box(w: number, h: number, d: number, color: number, x = 0, y = 0, z = 0, glow = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(shared(`b${w},${h},${d}`, () => new THREE.BoxGeometry(w, h, d)), mat(color, glow));
  mesh.position.set(x, y, z);
  return mesh;
}

export function cone(r: number, h: number, sides: number, color: number, x = 0, y = 0, z = 0, glow = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(shared(`c${r},${h},${sides}`, () => new THREE.ConeGeometry(r, h, sides)), mat(color, glow));
  mesh.position.set(x, y, z);
  return mesh;
}

export function crate(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(0.5, 0.4, 0.5, COLORS.wood, 0, 0.2, 0), box(0.54, 0.06, 0.54, 0x6e4a2a, 0, 0.06, 0), box(0.54, 0.06, 0.54, 0x6e4a2a, 0, 0.36, 0));
  g.add(cone(0.1, 0.12, 6, COLORS.leaf, -0.1, 0.45, 0.05), cone(0.1, 0.12, 6, COLORS.red, 0.1, 0.45, -0.05));
  return g;
}

export function spear(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(0.05, 1.7, 0.05, COLORS.wood, 0, 0.85, 0), cone(0.09, 0.3, 4, 0xc4ccd6, 0, 1.85, 0));
  return g;
}

export function rumorOrb(): THREE.Group {
  const g = new THREE.Group();
  const orb = new THREE.Mesh(shared('orb', () => new THREE.IcosahedronGeometry(0.16, 0)), mat(COLORS.rumor, 0.9));
  orb.position.y = 1;
  orb.name = 'orb';
  g.add(box(0.3, 0.7, 0.3, COLORS.dark, 0, 0.35, 0), orb);
  return g;
}

export function grave(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(0.5, 0.16, 1.1, 0x4b4439, 0, 0.08, 0), box(0.08, 0.7, 0.08, COLORS.bone, 0, 0.35, -0.5), box(0.36, 0.08, 0.08, COLORS.bone, 0, 0.5, -0.5));
  return g;
}

export interface Look { clothes: number; thin: boolean; angry: boolean; armed: boolean; teller?: boolean }

/** A person whose pose and build show how the floor is doing. */
export function person(look: Look): THREE.Group {
  const g = new THREE.Group();
  const width = look.thin ? 0.28 : 0.42;
  const skin = look.thin ? 0xb9a492 : COLORS.skin;
  g.add(box(0.13, 0.6, 0.16, 0x2f3540, -0.1, 0.3, 0), box(0.13, 0.6, 0.16, 0x2f3540, 0.1, 0.3, 0));
  g.add(box(width, 0.62, 0.26, look.clothes, 0, 0.9, 0));
  const head = box(0.25, 0.28, 0.25, skin, 0, 1.38, look.thin ? 0.06 : 0);
  head.add(box(0.05, 0.05, 0.02, 0x16181c, -0.06, 0.03, 0.13), box(0.05, 0.05, 0.02, 0x16181c, 0.06, 0.03, 0.13));
  if (look.angry) {
    const brow = box(0.2, 0.03, 0.02, 0x16181c, 0, 0.09, 0.14);
    head.add(brow);
  }
  if (look.teller) head.add(cone(0.24, 0.34, 5, 0x35506b, 0, 0.2, -0.02));
  g.add(head);
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * (width / 2 + 0.07), 1.16, 0);
    arm.add(box(0.1, 0.55, 0.12, look.clothes, 0, -0.26, 0), box(0.1, 0.1, 0.12, skin, 0, -0.56, 0));
    arm.rotation.x = look.angry ? -2.6 : 0;
    arm.rotation.z = side * (look.angry ? -0.25 : 0.08);
    arm.name = 'arm';
    g.add(arm);
  }
  if (look.armed) {
    const s = spear();
    s.position.set(width / 2 + 0.16, 0.3, 0.16);
    g.add(s);
  }
  return g;
}

/** Text painted onto a flat panel in the world. */
export function sign(lines: { text: string; color?: string; size?: number }[], w: number, h: number, background: string | null): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(w * 220);
  canvas.height = Math.round(h * 220);
  const ctx = canvas.getContext('2d')!;
  if (background !== null) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const total = lines.reduce((n, l) => n + (l.size ?? 40) * 1.25, 0);
  let y = (canvas.height - total) / 2;
  for (const line of lines) {
    const size = line.size ?? 40;
    ctx.font = `bold ${size}px monospace`;
    ctx.fillStyle = line.color ?? COLORS.ink;
    ctx.fillText(line.text, canvas.width / 2, y + size * 0.62, canvas.width - 12);
    y += size * 1.25;
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: background === null }));
}

/** Frees what a discarded group owned. Shared boxes, cones and materials are kept for reuse. */
export function discard(group: THREE.Object3D): void {
  group.removeFromParent();
  group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material instanceof THREE.MeshBasicMaterial)) return;
    o.material.map?.dispose();
    o.material.dispose();
    o.geometry.dispose();
  });
}
