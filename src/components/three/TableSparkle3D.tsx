import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface TableSparkle3DProps {
  burstTrigger?: number;
}

interface SparkleItem {
  mesh: THREE.Mesh;
  baseX: number;
  baseY: number;
  speed: number;
  phase: number;
}

export function TableSparkle3D({ burstTrigger = 0 }: TableSparkle3DProps) {
  const { is3DEnabled } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const boostRef = useRef(0);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    if (burstTrigger > 0) {
      boostRef.current = 1;
    }
  }, [burstTrigger]);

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

    const width = container.clientWidth || 600;
    const height = container.clientHeight || 140;
    renderer.setSize(width, height);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 40);
    camera.position.set(0, 0, 8);

    const ambient = new THREE.AmbientLight(0xffffff, 1.0);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.9);
    dirLight.position.set(2, 4, 5);
    scene.add(dirLight);

    const starGeo = new THREE.OctahedronGeometry(0.16, 0);
    const bubbleGeo = new THREE.IcosahedronGeometry(0.14, 1);
    const colors = [0xa5b4fc, 0x6ee7b7, 0xfde68a, 0x7dd3fc, 0xf9a8d4];

    const sparkles: SparkleItem[] = [];
    const count = 14;

    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: colors[i % colors.length],
        emissive: colors[i % colors.length],
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.45,
        roughness: 0.4,
      });
      const mesh = new THREE.Mesh(i % 2 === 0 ? starGeo : bubbleGeo, mat);
      const baseX = ((i / (count - 1)) * 2 - 1) * 5.8;
      const baseY = ((i % 3) - 1) * 1.1;
      const baseZ = -1 - (i % 3) * 0.8;
      mesh.position.set(baseX, baseY, baseZ);
      scene.add(mesh);

      sparkles.push({
        mesh,
        baseX,
        baseY,
        speed: 0.6 + (i % 4) * 0.2,
        phase: i * 0.8,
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

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      boostRef.current = Math.max(0, boostRef.current - dt * 0.9);
      const speedMult = 1 + boostRef.current * 2.2;
      elapsed += dt * speedMult;

      for (const s of sparkles) {
        s.mesh.position.y = s.baseY + Math.sin(elapsed * s.speed + s.phase) * 0.3;
        s.mesh.rotation.y += dt * 0.9 * speedMult;
        s.mesh.rotation.x += dt * 0.6 * speedMult;
        const scale = 0.85 + boostRef.current * 0.35;
        s.mesh.scale.setScalar(scale);
      }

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
      className="pointer-events-none absolute inset-0 overflow-hidden opacity-75"
    />
  );
}
