"use client";

import { useEffect, useRef, useState } from "react";

// La bustina in 3D vero (WebGL), modellata sul pacchetto vero: ondeggia piano a destra e sinistra
// e si può girare col dito o col mouse. Fronte = file di stampa Pixart (con i filtri nella finestrella),
// retro = file di stampa del retro. Il film è opaco, la finestrella lucida.
// three.js si carica solo quando la bustina sta per entrare nello schermo; senza WebGL resta l'immagine.
export function Bustina3D({ alt }: { alt: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    let stop: (() => void) | undefined;
    let cancelled = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        start(el, () => !cancelled, () => setReady(true))
          .then((s) => { if (cancelled) s(); else stop = s; })
          .catch(() => setFailed(true));
      },
      { rootMargin: "300px" },
    );
    io.observe(el);
    return () => { cancelled = true; io.disconnect(); stop?.(); };
  }, []);

  return (
    <div ref={box} className={`sx-3d${ready ? " on" : ""}`} role="img" aria-label={alt}>
      {failed && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/sito/bustina-3d.webp" alt="" width={620} height={1101} />
      )}
      <span className="sx-3d-floor" aria-hidden="true" />
    </div>
  );
}

// Misure in decimetri: busta 1,6 × 2,5 con soffietto sul fondo.
const W = 1.6;
const H = 2.5;
const NU = 56;
const NV = 160;

const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

// Quanto si gonfia la busta in quel punto (metà spessore), come il pacchetto vero (video di fede, 15 dic 2026):
// busta piatta con saldature piatte sui lati, sopra e sotto, leggermente imbottita al centro dai filtri,
// e la zip che fa un piccolo rilievo a circa il 18% dall'alto.
const SIDE = 0.052;
const TOP = 0.035;
const BOTTOM = 0.03;
const ZIP = 1 - 0.181;
// Finestrella (coordinate u,v della texture del fronte).
const WIN = { u0: 0.176, u1: 0.82, v0: 0.2, v1: 0.405 };

function depth(u: number, v: number): number {
  const iu = (u - SIDE) / (1 - 2 * SIDE);
  const iv = (v - BOTTOM) / (1 - BOTTOM - TOP);
  let z = 0.0015;
  if (iu > 0 && iu < 1 && iv > 0 && iv < 1) {
    // Imbottitura: piena sotto la zip, quasi piatta sopra.
    const below = 1 - smooth((v - (ZIP - 0.06)) / 0.08) * 0.82;
    z += 0.095 * Math.pow(Math.sin(Math.PI * iu), 0.7) * Math.pow(Math.sin(Math.PI * iv), 0.55) * below;
    // Il binario della zip.
    z += 0.012 * Math.exp(-Math.pow((v - ZIP) / 0.006, 2)) * Math.pow(Math.sin(Math.PI * iu), 0.15);
    // Leggere ondulazioni del film.
    z += 0.0035 * Math.sin(u * 19 + v * 7) * Math.sin(v * 23) * Math.sin(Math.PI * iu);
  }
  // Base con volume: il soffietto sul fondo apre la busta, che così sta in piedi.
  if (iu > 0 && iu < 1) z += 0.17 * Math.pow(1 - smooth(v / 0.42), 1.6) * Math.pow(Math.sin(Math.PI * iu), 0.45);
  return z;
}

async function start(el: HTMLElement, alive: () => boolean, onReady: () => void): Promise<() => void> {
  const THREE = await import("three");
  const { RoomEnvironment } = await import("three/examples/jsm/environments/RoomEnvironment.js");
  if (!alive()) return () => {};

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2.5));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  el.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.42;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.set(0, 0.35, 7.1);
  camera.lookAt(0, 0, 0);

  const key = new THREE.DirectionalLight(0xffffff, 1.25);
  key.position.set(-3, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xd8bf8c, 0.9);
  rim.position.set(4, 2, -4);
  scene.add(rim);

  const loader = new THREE.TextureLoader();
  const load = (src: string, srgb = true) =>
    new Promise<import("three").Texture>((ok, ko) =>
      loader.load(src, (t) => {
        if (srgb) t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = renderer.capabilities.getMaxAnisotropy();
        ok(t);
      }, undefined, ko),
    );
  const [front, back, win, alpha, filtri] = await Promise.all([
    load("/sito/bustina-fronte.webp"),
    load("/sito/bustina-retro.webp"),
    load("/sito/bustina-finestra.webp", false),
    load("/sito/bustina-alpha.webp", false),
    load("/sito/bustina-filtri.webp"),
  ]);
  if (!alive()) { renderer.dispose(); return () => {}; }

  // Una faccia della busta: griglia u,v con lo spessore che cresce verso il fondo.
  function panel(sign: 1 | -1) {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let j = 0; j <= NV; j++) {
      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        const v = j / NV;
        const x = (u - 0.5) * W;
        pos.push(x, v * H - H / 2, sign * depth(u, v));
        uv.push(sign === 1 ? u : 1 - u, v);
      }
    }
    for (let j = 0; j < NV; j++) {
      for (let i = 0; i < NU; i++) {
        const a = j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
        if (sign === 1) idx.push(a, b, d, a, d, c);
        else idx.push(a, d, b, a, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // Film nero opaco satinato (riflessi morbidi come nel video), finestrella trasparente lucida.
  // Il fondo (soffietto aperto): chiude lo spazio tra fronte e retro.
  function bottom() {
    const pos: number[] = [];
    const idx: number[] = [];
    const NT = 8;
    for (let t = 0; t <= NT; t++) {
      for (let i = 0; i <= NU; i++) {
        const u = i / NU;
        pos.push((u - 0.5) * W, -H / 2, depth(u, 0) * (1 - (2 * t) / NT));
      }
    }
    for (let t = 0; t < NT; t++) {
      for (let i = 0; i < NU; i++) {
        const a = t * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
        idx.push(a, d, b, a, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  // I filtri veri dietro la finestrella (fotogramma del video del pacchetto), un po' più indietro del film:
  // girando la busta si muovono rispetto al bordo della finestrella, come nella realtà.
  function inside() {
    const ww = (WIN.u1 - WIN.u0) * W * 1.04;
    const img = filtri.image as { width: number; height: number };
    const hh = ww / (img.width / img.height);
    const cu = (WIN.u0 + WIN.u1) / 2;
    const cv = (WIN.v0 + WIN.v1) / 2;
    const g = new THREE.PlaneGeometry(ww, hh, 24, 12);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = cu + p.getX(i) / W;
      const v = cv + p.getY(i) / H;
      p.setXYZ(i, p.getX(i) + (cu - 0.5) * W, p.getY(i) + cv * H - H / 2, depth(u, v) * 0.45);
    }
    g.computeVertexNormals();
    return g;
  }

  const film = { roughness: 0.4, metalness: 0, sheen: 0.32, sheenRoughness: 0.55, sheenColor: new THREE.Color(0x9a9aa2) };
  const pouch = new THREE.Group();
  const frontGeo = panel(1);
  // Fronte: film nero opaco, trasparente solo nella finestrella (velatura leggera).
  pouch.add(new THREE.Mesh(frontGeo, new THREE.MeshPhysicalMaterial({ ...film, map: front, alphaMap: alpha, transparent: true })));
  // Il film lucido della finestrella: solo riflessi, sommati sopra (blending additivo).
  const gloss = new THREE.Mesh(frontGeo, new THREE.MeshPhysicalMaterial({
    color: 0x000000, roughness: 0.14, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 0.85,
    alphaMap: win, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  gloss.renderOrder = 2;
  pouch.add(gloss);
  pouch.add(new THREE.Mesh(inside(), new THREE.MeshStandardMaterial({ map: filtri, roughness: 0.85 })));
  pouch.add(new THREE.Mesh(panel(-1), new THREE.MeshPhysicalMaterial({ ...film, map: back })));
  pouch.add(new THREE.Mesh(bottom(), new THREE.MeshPhysicalMaterial({ color: 0x141416, roughness: 0.5 })));
  
  scene.add(pouch);

  // Dimensioni del riquadro.
  const fit = () => {
    const w = el.clientWidth;
    const h = el.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  fit();
  const ro = new ResizeObserver(fit);
  ro.observe(el);

  // Ondeggia piano a destra e sinistra (come girarla in mano, mai di taglio); col dito o col mouse
  // la giri tu anche sul retro, poi torna con calma all'ondeggio.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sway = (t: number) => (still ? -0.25 : Math.sin(t / 2600) * 0.5 - 0.12);
  let angle = sway(performance.now());
  let drag: { last: number } | null = null;
  let idleAt = -1e9;
  const down = (e: PointerEvent) => {
    drag = { last: e.clientX };
    el.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    angle += (e.clientX - drag.last) * 0.012;
    drag.last = e.clientX;
  };
  const up = () => { drag = null; idleAt = performance.now(); };
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("pointerup", up);
  el.addEventListener("pointercancel", up);

  // Si ferma quando non è a schermo.
  let visible = true;
  const vis = new IntersectionObserver((e) => { visible = e.some((x) => x.isIntersecting); });
  vis.observe(el);

  let raf = 0;
  let last = performance.now();
  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!visible) return;
    if (!drag) {
      // Torna all'ondeggio per la via più corta.
      const target = sway(now);
      let diff = (target - angle) % (Math.PI * 2);
      if (diff > Math.PI) diff -= Math.PI * 2;
      if (diff < -Math.PI) diff += Math.PI * 2;
      const pull = now - idleAt < 1200 ? 0.6 : 2.2;
      angle += diff * Math.min(1, pull * dt);
    }
    pouch.rotation.y = angle;
    pouch.position.y = still ? 0 : Math.sin(now / 1600) * 0.03;
    renderer.render(scene, camera);
  };
  raf = requestAnimationFrame(tick);
  onReady();

  return () => {
    cancelAnimationFrame(raf);
    ro.disconnect();
    vis.disconnect();
    el.removeEventListener("pointerdown", down);
    el.removeEventListener("pointermove", move);
    el.removeEventListener("pointerup", up);
    el.removeEventListener("pointercancel", up);
    pouch.traverse((o) => {
      const m = o as import("three").Mesh;
      m.geometry?.dispose();
      (m.material as import("three").Material | undefined)?.dispose?.();
    });
    [front, back, win, alpha, filtri, env].forEach((t) => t.dispose());
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
