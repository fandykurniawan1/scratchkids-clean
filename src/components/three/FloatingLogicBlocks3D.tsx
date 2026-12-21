import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface FloatingLogicBlocks3DProps {
  className?: string;
}

interface FloatingShape {
  mesh: THREE.Mesh;
  baseY: number;
  floatSpeed: number;
  floatAmp: number;
  rotSpeedX: number;
  rotSpeedY: number;
  phase: number;
}

export function FloatingLogicBlocks3D({ className = "" }: FloatingLogicBlocks3DProps) {
  const { is3DEnabled } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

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
    const height = container.clientHeight || 400;
    renderer.setSize(width, height);

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 50);
    camera.position.set(0, 0, 10);

    // Soft pastel toy lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.95);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xfef3c7, 0.7);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
    dirLight.position.set(4, 6, 5);
    scene.add(dirLight);

    // Geometries shared or lightweight
    const cubeGeo = new THREE.BoxGeometry(0.75, 0.75, 0.75, 2, 2, 2);
    const octaGeo = new THREE.OctahedronGeometry(0.55, 0);
    const torusGeo = new THREE.TorusGeometry(0.45, 0.18, 10, 22);
    const icoGeo = new THREE.IcosahedronGeometry(0.52, 0);

    // Positioned mostly around outer edges/top/bottom so center headline text stays crisp
    const specs: {
      geo: THREE.BufferGeometry;
      color: number;
      pos: [number, number, number];
      scale: number;
      opacity: number;
    }[] = [
      { geo: cubeGeo, color: 0x818cf8, pos: [-5.4, 2.3, -1.5], scale: 1.0, opacity: 0.45 },
      { geo: torusGeo, color: 0x6ee7b7, pos: [-4.8, -2.1, -1.0], scale: 1.1, opacity: 0.5 },
      { geo: octaGeo, color: 0xfcd34d, pos: [-1.2, 2.9, -2.5], scale: 0.9, opacity: 0.4 },
      { geo: icoGeo, color: 0x7dd3fc, pos: [1.5, -2.7, -2.2], scale: 0.95, opacity: 0.45 },
      { geo: torusGeo, color: 0x818cf8, pos: [5.2, 2.2, -1.2], scale: 1.05, opacity: 0.45 },
      { geo: cubeGeo, color: 0x6ee7b7, pos: [5.6, -2.0, -1.8], scale: 0.9, opacity: 0.45 },
      { geo: octaGeo, color: 0x7dd3fc, pos: [0.2, 2.5, -3.2], scale: 0.85, opacity: 0.35 },
      { geo: icoGeo, color: 0xfcd34d, pos: [-2.6, -2.6, -2.8], scale: 0.85, opacity: 0.4 },
    ];

    const shapes: FloatingShape[] = specs.map((spec, idx) => {
      const mat = new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.55,
        metalness: 0.05,
        transparent: true,
        opacity: spec.opacity,
        flatShading: true,
      });
      const mesh = new THREE.Mesh(spec.geo, mat);
      mesh.position.set(spec.pos[0], spec.pos[1], spec.pos[2]);
      mesh.scale.setScalar(spec.scale);
      mesh.rotation.set(idx * 0.7, idx * 1.1, 0);
      scene.add(mesh);

      return {
        mesh,
        baseY: spec.pos[1],
        floatSpeed: 0.5 + (idx % 4) * 0.15,
        floatAmp: 0.22 + (idx % 3) * 0.08,
        rotSpeedX: (idx % 2 === 0 ? 1 : -1) * (0.15 + (idx % 3) * 0.05),
        rotSpeedY: (idx % 2 === 0 ? -1 : 1) * (0.2 + (idx % 4) * 0.05),
        phase: idx * 0.9,
      };
    });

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
      elapsed += dt;

      for (const s of shapes) {
        s.mesh.position.y = s.baseY + Math.sin(elapsed * s.floatSpeed + s.phase) * s.floatAmp;
        s.mesh.rotation.x += dt * s.rotSpeedX;
        s.mesh.rotation.y += dt * s.rotSpeedY;
      }

      renderer?.render(scene, camera);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver?.disconnect();
      disposeObject3D(scene);
      cubeGeo.dispose();
      octaGeo.dispose();
      torusGeo.dispose();
      icoGeo.dispose();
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
      className={`pointer-events-none absolute inset-0 overflow-hidden opacity-75 ${className}`}
    />
  );
}
