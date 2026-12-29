import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface MissionGardenCanvas3DProps {
  correctBurstKey: number;
}

interface FloatingMesh {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  speed: number;
  phase: number;
}

interface SparkleParticle {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

const GARDEN_COLORS = [0x86efac, 0xfde047, 0x6ee7b7, 0xa7f3d0, 0xfca5a5];

export function MissionGardenCanvas3D({ correctBurstKey }: MissionGardenCanvas3DProps) {
  const { is3DEnabled, prefersReducedMotion } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const burstQueueRef = useRef(0);
  const boostTimerRef = useRef(0);

  useEffect(() => {
    if (correctBurstKey > 0) {
      burstQueueRef.current += 1;
      boostTimerRef.current = 1.0;
    }
  }, [correctBurstKey]);

  useEffect(() => {
    if (!is3DEnabled || prefersReducedMotion) return;
    if (!isWebGLSupported()) return;

    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let resizeObserver: ResizeObserver | null = null;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 50);
    camera.position.z = 8;

    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      container.appendChild(renderer.domElement);
    } catch {
      return;
    }

    const ambient = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambient);

    const geometries = [
      new THREE.BoxGeometry(0.32, 0.32, 0.32),
      new THREE.OctahedronGeometry(0.24, 0),
      new THREE.TetrahedronGeometry(0.26, 0),
    ];

    const floaters: FloatingMesh[] = [];
    for (let i = 0; i < 14; i++) {
      const geo = geometries[i % geometries.length];
      const mat = new THREE.MeshBasicMaterial({
        color: GARDEN_COLORS[i % GARDEN_COLORS.length],
        transparent: true,
        opacity: 0.28,
      });
      const mesh = new THREE.Mesh(geo, mat);
      const baseX = (Math.random() - 0.5) * 10;
      const baseY = (Math.random() - 0.5) * 6;
      mesh.position.set(baseX, baseY, (Math.random() - 0.5) * 2.5);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
      scene.add(mesh);
      floaters.push({
        mesh,
        baseX,
        baseY,
        speed: 0.45 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
      });
    }

    const sparkleGeo = new THREE.OctahedronGeometry(0.12, 0);
    const sparkles: SparkleParticle[] = [];

    const spawnBurst = () => {
      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 1.8 + Math.random() * 2.2;
        const mat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xfbbf24 : 0x34d399,
          transparent: true,
          opacity: 0.9,
        });
        const mesh = new THREE.Mesh(sparkleGeo, mat);
        mesh.position.set(0, 0, 1);
        scene.add(mesh);
        sparkles.push({
          mesh,
          mat,
          vx: Math.cos(angle) * spd,
          vy: Math.sin(angle) * spd,
          life: 0,
          maxLife: 0.95,
        });
      }
    };

    const syncSize = () => {
      if (!renderer || !container) return;
      const w = container.clientWidth || 300;
      const h = container.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    syncSize();
    resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(container);

    let lastTime = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (burstQueueRef.current > 0) {
        burstQueueRef.current -= 1;
        spawnBurst();
      }

      if (boostTimerRef.current > 0) {
        boostTimerRef.current = Math.max(0, boostTimerRef.current - dt);
      }
      const speedMult = boostTimerRef.current > 0 ? 2.4 : 1;

      const t = now * 0.001;
      for (const f of floaters) {
        f.mesh.position.y = f.baseY + Math.sin(t * f.speed + f.phase) * 0.45;
        f.mesh.position.x = f.baseX + Math.cos(t * f.speed * 0.7 + f.phase) * 0.25;
        f.mesh.rotation.x += dt * 0.4 * speedMult;
        f.mesh.rotation.y += dt * 0.55 * speedMult;
      }

      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i];
        s.life += dt;
        s.mesh.position.x += s.vx * dt;
        s.mesh.position.y += s.vy * dt;
        s.mesh.rotation.z += dt * 4;
        const progress = s.life / s.maxLife;
        s.mat.opacity = Math.max(0, 1 - progress);
        if (s.life >= s.maxLife) {
          scene.remove(s.mesh);
          s.mat.dispose();
          sparkles.splice(i, 1);
        }
      }

      renderer?.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      disposeObject3D(scene);
      sparkleGeo.dispose();
      geometries.forEach((g) => g.dispose());
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        renderer.domElement.remove();
      }
    };
  }, [is3DEnabled, prefersReducedMotion]);

  if (!is3DEnabled || prefersReducedMotion) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 overflow-hidden"
    />
  );
}
