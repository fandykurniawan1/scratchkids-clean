import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { LevelId } from "@/data/logicData";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface WorldAtmosphere3DProps {
  visibleZone: LevelId;
}

interface AtmosphereParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  baseX: number;
  baseY: number;
  speed: number;
  phase: number;
  paletteSlot: 0 | 1 | 2;
}

const ZONE_PALETTES: Record<LevelId, [number, number, number]> = {
  1: [0xfbbf24, 0xfde68a, 0x86efac], // Zona 1: kunang-kunang & serbuk sari emas
  2: [0x38bdf8, 0x2dd4bf, 0xe0f2fe], // Zona 2: gelembung biru-toska & percikan cahaya
  3: [0xa78bfa, 0x22d3ee, 0xf472b6], // Zona 3: bintang & debu kosmik ungu-cyan
};

export function WorldAtmosphere3D({ visibleZone }: WorldAtmosphere3DProps) {
  const { is3DEnabled } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const zoneRef = useRef<LevelId>(visibleZone);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    zoneRef.current = visibleZone;
  }, [visibleZone]);

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      if (window.innerWidth === 0 || window.innerHeight === 0) return;
      pointerRef.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointerRef.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, []);

  useEffect(() => {
    if (!is3DEnabled) return;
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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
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

    scene.add(new THREE.AmbientLight(0xffffff, 1.0));
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(3, 5, 4);
    scene.add(dir);

    const particleGroup = new THREE.Group();
    scene.add(particleGroup);

    const starGeo = new THREE.OctahedronGeometry(0.14, 0);
    const bubbleGeo = new THREE.IcosahedronGeometry(0.12, 1);

    const particles: AtmosphereParticle[] = [];
    const initialPalette = ZONE_PALETTES[zoneRef.current];
    const count = 24;

    for (let i = 0; i < count; i++) {
      const slot = (i % 3) as 0 | 1 | 2;
      const mat = new THREE.MeshStandardMaterial({
        color: initialPalette[slot],
        emissive: initialPalette[slot],
        emissiveIntensity: 0.55,
        transparent: true,
        opacity: 0.65,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(i % 2 === 0 ? starGeo : bubbleGeo, mat);
      const baseX = (Math.random() - 0.5) * 14;
      const baseY = (Math.random() - 0.5) * 9;
      const baseZ = -1 - Math.random() * 3;
      mesh.position.set(baseX, baseY, baseZ);
      particleGroup.add(mesh);

      particles.push({
        mesh,
        mat,
        baseX,
        baseY,
        speed: 0.4 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        paletteSlot: slot,
      });
    }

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

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const activeZone = zoneRef.current;
      const palette = ZONE_PALETTES[activeZone];
      targetColors[0].setHex(palette[0]);
      targetColors[1].setHex(palette[1]);
      targetColors[2].setHex(palette[2]);

      const lerpAlpha = Math.min(1, dt * 3.5);

      for (const p of particles) {
        const tCol = targetColors[p.paletteSlot];
        p.mat.color.lerp(tCol, lerpAlpha);
        p.mat.emissive.lerp(tCol, lerpAlpha);

        p.mesh.position.y = p.baseY + Math.sin(elapsed * p.speed + p.phase) * 0.65;
        p.mesh.position.x = p.baseX + Math.cos(elapsed * (p.speed * 0.7) + p.phase) * 0.35;
        p.mesh.rotation.y += dt * (activeZone === 3 ? 1.2 : 0.7);
        p.mesh.rotation.x += dt * 0.5;
      }

      // Mild parallax in Zona 3 (smoothly returns to 0 in Zona 1 & 2)
      const targetGroupX = activeZone === 3 ? pointerRef.current.x * 0.45 : 0;
      const targetGroupY = activeZone === 3 ? pointerRef.current.y * 0.35 : 0;
      particleGroup.position.x += (targetGroupX - particleGroup.position.x) * Math.min(1, dt * 4);
      particleGroup.position.y += (targetGroupY - particleGroup.position.y) * Math.min(1, dt * 4);

      renderer?.render(scene, camera);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver?.disconnect();
      disposeObject3D(scene);
      starGeo.dispose();
      bubbleGeo.dispose();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [is3DEnabled]);

  if (!is3DEnabled || webglFailed) {
    return null;
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] overflow-hidden opacity-80"
    />
  );
}
