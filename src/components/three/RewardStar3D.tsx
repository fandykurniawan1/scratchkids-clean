import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Star } from "lucide-react";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface RewardStar3DProps {
  active: boolean;
  label?: string;
  onComplete?: () => void;
}

interface ConfettiParticle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
}

function createStarGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const points = 5;
  const outerRadius = 0.95;
  const innerRadius = 0.44;

  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = (i * Math.PI) / points + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function RewardStar3D({ active, label = "Hebat! +1 Bintang", onComplete }: RewardStar3DProps) {
  const { is3DEnabled } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  // Auto-dismiss timer for fallback / overall duration (~2.4s)
  useEffect(() => {
    if (!active) return;
    const duration = !is3DEnabled ? 1500 : 2400;
    const timer = window.setTimeout(() => {
      onComplete?.();
    }, duration);
    return () => window.clearTimeout(timer);
  }, [active, is3DEnabled, onComplete]);

  useEffect(() => {
    if (!active || !is3DEnabled) return;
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

    const width = container.clientWidth || 320;
    const height = container.clientHeight || 320;
    renderer.setSize(width, height);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 50);
    camera.position.set(0, 0.2, 5.2);

    // Bright cheerful lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.9);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.3);
    dirLight.position.set(3, 5, 4);
    scene.add(dirLight);

    const pointLight = new THREE.PointLight(0xfbbf24, 1.8, 8);
    pointLight.position.set(0, 0, 2);
    scene.add(pointLight);

    // 3D Star
    const starGeo = createStarGeometry();
    const starMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      roughness: 0.25,
      metalness: 0.2,
    });
    const starMesh = new THREE.Mesh(starGeo, starMat);
    starMesh.scale.setScalar(0.01);
    scene.add(starMesh);

    // Confetti burst particles
    const confettiColors = [0x6366f1, 0x34d399, 0xfbbf24, 0x38bdf8, 0xf472b6];
    const boxGeo = new THREE.BoxGeometry(0.14, 0.14, 0.05);
    const octaGeo = new THREE.OctahedronGeometry(0.09, 0);
    const particles: ConfettiParticle[] = [];

    for (let i = 0; i < 34; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: confettiColors[i % confettiColors.length],
        emissive: confettiColors[i % confettiColors.length],
        emissiveIntensity: 0.2,
        roughness: 0.4,
      });
      const mesh = new THREE.Mesh(i % 2 === 0 ? boxGeo : octaGeo, mat);
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const speed = 2.6 + Math.random() * 2.6;

      mesh.position.set(0, 0, 0);
      scene.add(mesh);

      particles.push({
        mesh,
        vx: Math.sin(phi) * Math.cos(theta) * speed,
        vy: Math.abs(Math.cos(phi)) * speed + 1.2,
        vz: Math.sin(phi) * Math.sin(theta) * speed * 0.6,
        rx: (Math.random() - 0.5) * 10,
        ry: (Math.random() - 0.5) * 10,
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

    let lastTime = performance.now();
    let elapsed = 0;
    const totalDuration = 2.4;

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      // Pop-in & fade-out curve for the star
      let scale = 1;
      if (elapsed < 0.35) {
        const t = elapsed / 0.35;
        // Slight overshoot bounce
        scale = t < 0.7 ? (t / 0.7) * 1.18 : 1.18 - ((t - 0.7) / 0.3) * 0.18;
      } else if (elapsed > totalDuration - 0.4) {
        const t = Math.max(0, (totalDuration - elapsed) / 0.4);
        scale = t;
      }

      starMesh.scale.setScalar(Math.max(0.001, scale));
      starMesh.rotation.y += dt * 3.4;
      starMesh.rotation.z = Math.sin(elapsed * 5) * 0.12;
      starMesh.position.y = Math.sin(elapsed * 4) * 0.12;

      // Confetti physics
      const gravity = 5.2;
      const fadeOut = elapsed > totalDuration - 0.5 ? Math.max(0, (totalDuration - elapsed) / 0.5) : 1;
      for (const p of particles) {
        p.vy -= gravity * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += p.rx * dt;
        p.mesh.rotation.y += p.ry * dt;
        p.mesh.scale.setScalar(Math.max(0.001, fadeOut));
      }

      renderer?.render(scene, camera);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver?.disconnect();
      disposeObject3D(scene);
      boxGeo.dispose();
      octaGeo.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [active, is3DEnabled]);

  if (!active) return null;

  // Fallback when 3D is disabled or WebGL fails
  if (!is3DEnabled || webglFailed) {
    return (
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-20 z-50 flex justify-center px-4"
      >
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-5 py-2.5 text-sm font-extrabold text-amber-800 shadow-lg">
          <Star className="size-5 fill-amber-400 text-amber-500" />
          <span>{label}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center"
    >
      <div ref={containerRef} className="size-72 sm:size-80" />
      <div className="-mt-6 rounded-full border border-amber-200 bg-white/95 px-5 py-2 text-sm font-extrabold text-amber-700 shadow-lg backdrop-blur-xs">
        ✨ {label}
      </div>
    </div>
  );
}
