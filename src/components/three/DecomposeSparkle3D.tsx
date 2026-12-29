import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface DecomposeSparkle3DProps {
  burstTrigger?: number;
  celebrateTrigger?: number;
}

interface FloatingShape {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  speed: number;
  phase: number;
}

interface ConfettiPiece {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const PASTEL_COLORS = [0xfbbf24, 0x34d399, 0x60a5fa, 0xf472b6, 0xa78bfa];

export function DecomposeSparkle3D({
  burstTrigger = 0,
  celebrateTrigger = 0,
}: DecomposeSparkle3DProps) {
  const { is3DEnabled, prefersReducedMotion } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const burstRef = useRef(0);
  const celebrateRef = useRef(0);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    if (burstTrigger > 0) burstRef.current += 1;
  }, [burstTrigger]);

  useEffect(() => {
    if (celebrateTrigger > 0) celebrateRef.current += 1;
  }, [celebrateTrigger]);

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

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 400;
    renderer.setSize(width, height);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 40);
    camera.position.set(0, 0, 9);

    scene.add(new THREE.AmbientLight(0xffffff, 1.15));
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(3, 5, 4);
    scene.add(dir);

    const cubeGeo = new THREE.BoxGeometry(0.26, 0.26, 0.26);
    const sphereGeo = new THREE.SphereGeometry(0.16, 12, 10);
    const pyramidGeo = new THREE.ConeGeometry(0.18, 0.3, 4);
    const starGeo = new THREE.OctahedronGeometry(0.17, 0);
    const confettiGeo = new THREE.OctahedronGeometry(0.1, 0);

    const geos = [cubeGeo, sphereGeo, pyramidGeo, starGeo];
    const floatingShapes: FloatingShape[] = [];
    const bgGroup = new THREE.Group();
    scene.add(bgGroup);

    // Place 12 pastel 3D shapes along the outer edges so center content stays clear
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const baseX = side * (3.3 + Math.random() * 1.4);
      const baseY = (Math.random() - 0.5) * 5.6;
      const col = PASTEL_COLORS[i % PASTEL_COLORS.length];
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.3,
        transparent: true,
        opacity: 0.52,
        roughness: 0.35,
      });
      const mesh = new THREE.Mesh(geos[i % geos.length], mat);
      mesh.position.set(baseX, baseY, -1.2 - Math.random() * 1.5);
      bgGroup.add(mesh);

      floatingShapes.push({
        mesh,
        baseX,
        baseY,
        speed: 0.45 + Math.random() * 0.4,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const confettiGroup = new THREE.Group();
    scene.add(confettiGroup);
    const confetti: ConfettiPiece[] = [];

    const spawnBurst = (count: number) => {
      for (let i = 0; i < count; i++) {
        const col = PASTEL_COLORS[i % PASTEL_COLORS.length];
        const mat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.75,
          transparent: true,
          opacity: 0.95,
          roughness: 0.25,
        });
        const mesh = new THREE.Mesh(confettiGeo, mat);
        const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
        const spd = 2.0 + Math.random() * 2.2;
        mesh.position.set(0, 0.2, 1.5);
        confettiGroup.add(mesh);
        confetti.push({
          mesh,
          mat,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd + 1.0,
          life: 0,
          maxLife: 0.95,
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

    let lastTime = performance.now();
    let elapsed = 0;
    let handledBurst = burstRef.current;
    let handledCelebrate = celebrateRef.current;

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      if (burstRef.current !== handledBurst) {
        handledBurst = burstRef.current;
        spawnBurst(14);
      }
      if (celebrateRef.current !== handledCelebrate) {
        handledCelebrate = celebrateRef.current;
        spawnBurst(26);
      }

      for (const s of floatingShapes) {
        s.mesh.position.y = s.baseY + Math.sin(elapsed * s.speed + s.phase) * 0.35;
        s.mesh.rotation.x += dt * 0.55;
        s.mesh.rotation.y += dt * 0.7;
      }

      for (let i = confetti.length - 1; i >= 0; i--) {
        const c = confetti[i];
        c.life += dt;
        if (c.life >= c.maxLife) {
          confettiGroup.remove(c.mesh);
          c.mat.dispose();
          confetti.splice(i, 1);
          continue;
        }
        c.vy -= 4.2 * dt;
        c.mesh.position.x += c.vx * dt;
        c.mesh.position.y += c.vy * dt;
        c.mesh.rotation.x += dt * 6;
        c.mesh.rotation.y += dt * 6;
        c.mat.opacity = 1 - c.life / c.maxLife;
      }

      renderer?.render(scene, camera);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver?.disconnect();
      disposeObject3D(scene);
      cubeGeo.dispose();
      sphereGeo.dispose();
      pyramidGeo.dispose();
      starGeo.dispose();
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
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    />
  );
}
