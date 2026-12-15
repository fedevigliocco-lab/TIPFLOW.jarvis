"use client";

import { useEffect, useRef, useState } from "react";

// La bustina 15x25 in 3D vero (WebGL), come l'anteprima di Pixartprinting: gira piano su se stessa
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
const NV = 110;

const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x); };

// Quanto si gonfia la busta in quel punto (metà spessore): massimo in basso dove si apre il soffietto,
// zero ai lati saldati e in alto sulla saldatura sopra la zip.
function depth(u: number, v: number): number {
  const side = Math.pow(Math.sin(Math.PI * u), 0.55);
  // Di profilo è un cuneo un po' bombato: largo sul soffietto, piatto in alto.
  const t = Math.min(1, Math.max(0, v / 0.92));
  const body = 0.4 * Math.pow(1 - t, 0.8) * (1 - 0.25 * Math.pow(1 - t, 6));
  const seal = 1 - smooth((v - 0.9) / 0.04);
  return side * body * seal;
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
  scene.environmentIntensity = 0.32;

  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 50);
  camera.position.set(0, 1.1, 7.1);
  camera.lookAt(0, -0.05, 0);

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
  const [front, back, win] = await Promise.all([
    load("/sito/bustina-fronte.webp"),
    load("/sito/bustina-retro.webp"),
    load("/sito/bustina-finestra.webp", false),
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

  const film = { roughness: 0.58, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, clearcoatMap: win, sheen: 0.18, sheenRoughness: 0.7, sheenColor: new THREE.Color(0x8a8a90) };
  const pouch = new THREE.Group();
  pouch.add(new THREE.Mesh(panel(1), new THREE.MeshPhysicalMaterial({ ...film, map: front })));
  pouch.add(new THREE.Mesh(panel(-1), new THREE.MeshPhysicalMaterial({ ...film, map: back, clearcoat: 0 })));
  pouch.add(new THREE.Mesh(bottom(), new THREE.MeshPhysicalMaterial({ color: 0x161618, roughness: 0.7 })));
  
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

  // Gira piano da sola; col dito o col mouse la giri tu, poi riparte con calma.
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let angle = -0.5;
  let speed = still ? 0 : 0.45;
  let drag: { x: number; last: number; t: number } | null = null;
  let vel = 0;
  let idleAt = 0;
  const down = (e: PointerEvent) => {
    drag = { x: e.clientX, last: e.clientX, t: performance.now() };
    vel = 0;
    el.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const now = performance.now();
    const dx = e.clientX - drag.last;
    angle += dx * 0.012;
    vel = (dx * 0.012) / Math.max(1, now - drag.t) * 1000;
    drag.last = e.clientX;
    drag.t = now;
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
      vel *= Math.pow(0.04, dt);
      const back = still ? 0 : smooth((now - idleAt - 900) / 1500) * 0.45;
      speed = Math.abs(vel) > 0.05 ? vel : back;
      angle += speed * dt;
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
    [front, back, win, env].forEach((t) => t.dispose());
    pmrem.dispose();
    renderer.dispose();
    renderer.domElement.remove();
  };
}
