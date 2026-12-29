import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { LevelId } from "@/data/logicData";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface WorldAtmosphere3DProps {
  visibleZone: LevelId;
  burstKey?: number;
}

interface FloatingElement {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseX: number;
  baseY: number;
  baseZ: number;
  speed: number;
  phase: number;
  paletteSlot: 0 | 1 | 2;
  kind: "petal" | "bubble" | "star" | "cloud";
}

interface BurstParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const ZONE_PALETTES: Record<LevelId, [number, number, number]> = {
  1: [0xfbbf24, 0xf472b6, 0x86efac], // Zona 1: kunang-kunang emas, kelopak bunga pink, serbuk hijau
  2: [0x38bdf8, 0x2dd4bf, 0xe0f2fe], // Zona 2: gelembung biru, kristal toska, awan lembut
  3: [0xfde047, 0xa78bfa, 0x22d3ee], // Zona 3: bintang emas puncak, aurora ungu, kilau cyan
};

export function WorldAtmosphere3D({ visibleZone, burstKey = 0 }: WorldAtmosphere3DProps) {
  const { is3DEnabled, prefersReducedMotion } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const zoneRef = useRef<LevelId>(visibleZone);
  const pointerRef = useRef({ x: 0, y: 0 });
  const scrollYRef = useRef(0);
  const burstSignalRef = useRef(0);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    zoneRef.current = visibleZone;
  }, [visibleZone]);

  useEffect(() => {
    if (burstKey > 0) {
      burstSignalRef.current += 1;
    }
  }, [burstKey]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (window.innerWidth === 0 || window.innerHeight === 0) return;
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    const onScroll = () => {
      scrollYRef.current = window.scrollY || 0;
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!is3DEnabled || prefersReducedMotion) return;
    if (!isWebGLSupported()) {
      setWebglFailed(true);
      return;
    }

    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let animationFrameId = 0;
    let resizeObserver: ResizeObserver | null = null;

    const scene = new THREE.Scene();

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "low-power",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 800;
    const height = container.clientHeight || 600;
    renderer.setSize(width, height);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 50);
    camera.position.set(0, 0, 10);

    scene.add(new THREE.AmbientLight(0xffffff, 1.1));
    const dir = new THREE.DirectionalLight(0xffffff, 0.85);
    dir.position.set(3, 5, 4);
    scene.add(dir);

    const particleGroup = new THREE.Group();
    scene.add(particleGroup);

    // Distinct lightweight geometries
    const petalGeo = new THREE.SphereGeometry(0.14, 8, 6);
    petalGeo.scale(1.3, 0.35, 0.85);

    const bubbleGeo = new THREE.SphereGeometry(0.14, 12, 10);
    const starGeo = new THREE.OctahedronGeometry(0.16, 0);
    const cloudGeo = new THREE.IcosahedronGeometry(0.42, 1);
    cloudGeo.scale(1.5, 0.7, 0.7);

    const confettiGeo = new THREE.OctahedronGeometry(0.09, 0);

    const elements: FloatingElement[] = [];
    const initialPalette = ZONE_PALETTES[zoneRef.current];

    const kinds: FloatingElement["kind"][] = [
      "petal",
      "bubble",
      "star",
      "petal",
      "bubble",
      "star",
      "cloud",
    ];

    for (let i = 0; i < 26; i++) {
      const kind = kinds[i % kinds.length];
      const slot = (i % 3) as 0 | 1 | 2;
      const mat = new THREE.MeshStandardMaterial({
        color: initialPalette[slot],
        emissive: initialPalette[slot],
        emissiveIntensity: kind === "cloud" ? 0.25 : 0.6,
        transparent: true,
        opacity: kind === "cloud" ? 0.32 : 0.72,
        roughness: kind === "bubble" ? 0.15 : 0.4,
        metalness: kind === "star" ? 0.25 : 0.05,
      });

      const geo =
        kind === "petal"
          ? petalGeo
          : kind === "bubble"
            ? bubbleGeo
            : kind === "cloud"
              ? cloudGeo
              : starGeo;

      const mesh = new THREE.Mesh(geo, mat);
      const baseX = (Math.random() - 0.5) * 14.5;
      const baseY = (Math.random() - 0.5) * 9.5;
      const baseZ = kind === "cloud" ? -3.5 - Math.random() * 1.5 : -0.8 - Math.random() * 3;
      mesh.position.set(baseX, baseY, baseZ);
      particleGroup.add(mesh);

      elements.push({
        mesh,
        mat,
        baseX,
        baseY,
        baseZ,
        speed: kind === "cloud" ? 0.15 + Math.random() * 0.15 : 0.4 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        paletteSlot: slot,
        kind,
      });
    }

    // Burst confetti pool
    const burstParticles: BurstParticle[] = [];
    const burstGroup = new THREE.Group();
    scene.add(burstGroup);

    const spawnBurst = () => {
      const palette = ZONE_PALETTES[zoneRef.current];
      for (let i = 0; i < 14; i++) {
        const col = palette[i % 3];
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.75,
          transparent: true,
          opacity: 0.95,
          roughness: 0.25,
        });
        const mesh = new THREE.Mesh(confettiGeo, mat);
        const angle = (i / 14) * Math.PI * 2 + Math.random() * 0.3;
        const speed = 2.2 + Math.random() * 2.0;
        mesh.position.set(0, 0.2, 1.5);
        burstGroup.add(mesh);
        burstParticles.push({
          mesh,
          mat,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed + 0.8,
          life: 0,
          maxLife: 0.85,
        });
      }
    };

    resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = entry.contentRect.width;
        const h = entry.contentRect.height;
        if (w > 0 && h > 0 && renderer) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      }
    });
    resizeObserver.observe(container);

    const targetColors = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
    let lastTime = performance.now();
    let elapsed = 0;
    let handledBurst = burstSignalRef.current;

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      if (burstSignalRef.current !== handledBurst) {
        handledBurst = burstSignalRef.current;
        spawnBurst();
      }

      const activeZone = zoneRef.current;
      const palette = ZONE_PALETTES[activeZone];
      targetColors[0].setHex(palette[0]);
      targetColors[1].setHex(palette[1]);
      targetColors[2].setHex(palette[2]);

      const lerpAlpha = Math.min(1, dt * 3.5);
      const scrollParallaxY = ((scrollYRef.current % 1200) / 1200 - 0.5) * 0.6;

      for (const el of elements) {
        const tCol = targetColors[el.paletteSlot];
        el.mat.color.lerp(tCol, lerpAlpha);
        el.mat.emissive.lerp(tCol, lerpAlpha);

        if (el.kind === "cloud") {
          el.mesh.position.x = el.baseX + Math.sin(elapsed * el.speed + el.phase) * 0.9;
          el.mesh.position.y = el.baseY + scrollParallaxY * 0.4;
          el.mat.opacity += ((activeZone === 2 ? 0.38 : 0.14) - el.mat.opacity) * lerpAlpha;
        } else if (el.kind === "bubble") {
          const rise = ((elapsed * el.speed * 0.8 + el.phase) % 10) - 5;
          el.mesh.position.y = activeZone === 2 ? rise : el.baseY + Math.sin(elapsed * el.speed + el.phase) * 0.6;
          el.mesh.position.x = el.baseX + Math.cos(elapsed * 0.6 + el.phase) * 0.35;
        } else if (el.kind === "petal") {
          el.mesh.position.y = el.baseY + Math.sin(elapsed * el.speed + el.phase) * 0.65;
          el.mesh.position.x = el.baseX + Math.cos(elapsed * el.speed * 0.7 + el.phase) * 0.5;
          el.mesh.rotation.z += dt * 0.9;
          el.mesh.rotation.x += dt * 0.6;
          // Firefly warm pulse in Zona 1
          el.mat.emissiveIntensity =
            activeZone === 1 ? 0.45 + 0.45 * Math.sin(elapsed * 2.5 + el.phase) : 0.5;
        } else {
          el.mesh.position.y = el.baseY + Math.sin(elapsed * el.speed + el.phase) * 0.55;
          el.mesh.position.x = el.baseX + Math.cos(elapsed * 0.5 + el.phase) * 0.3;
          el.mesh.rotation.y += dt * (activeZone === 3 ? 1.5 : 0.8);
          el.mesh.rotation.x += dt * 0.6;
        }
      }

      // Update burst confetti
      for (let i = burstParticles.length - 1; i >= 0; i--) {
        const bp = burstParticles[i];
        bp.life += dt;
        if (bp.life >= bp.maxLife) {
          burstGroup.remove(bp.mesh);
          bp.mat.dispose();
          burstParticles.splice(i, 1);
          continue;
        }
        bp.vy -= 4.5 * dt;
        bp.mesh.position.x += bp.vx * dt;
        bp.mesh.position.y += bp.vy * dt;
        bp.mesh.rotation.x += dt * 6;
        bp.mesh.rotation.y += dt * 6;
        bp.mat.opacity = 1 - bp.life / bp.maxLife;
      }

      // Gentle pointer + scroll parallax across all zones (stronger in Zona 3)
      const strength = activeZone === 3 ? 0.5 : 0.25;
      const targetGroupX = pointerRef.current.x * strength;
      const targetGroupY = pointerRef.current.y * (strength * 0.7) - scrollParallaxY * 0.35;
      particleGroup.position.x += (targetGroupX - particleGroup.position.x) * Math.min(1, dt * 4);
      particleGroup.position.y += (targetGroupY - particleGroup.position.y) * Math.min(1, dt * 4);

      renderer?.render(scene, camera);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver?.disconnect();
      disposeObject3D(scene);
      petalGeo.dispose();
      bubbleGeo.dispose();
      starGeo.dispose();
      cloudGeo.dispose();
      confettiGeo.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [is3DEnabled, prefersReducedMotion]);

  if (!is3DEnabled || prefersReducedMotion || webglFailed) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] overflow-hidden opacity-85"
    />
  );
}
