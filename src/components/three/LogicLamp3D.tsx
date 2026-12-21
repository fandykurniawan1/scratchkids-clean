import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Lightbulb } from "lucide-react";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface LogicLamp3DProps {
  isOn: boolean;
  className?: string;
}

export function LogicLamp3D({ isOn, className = "" }: LogicLamp3DProps) {
  const { is3DEnabled } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const isOnRef = useRef(isOn);
  const pointerRef = useRef({ x: 0, y: 0 });
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    isOnRef.current = isOn;
  }, [isOn]);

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

    const width = container.clientWidth || 160;
    const height = container.clientHeight || 160;
    renderer.setSize(width, height);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 50);
    camera.position.set(0, 0.85, 4.1);
    camera.lookAt(0, 0.15, 0);

    // Soft toy/clay lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.85);
    scene.add(ambientLight);

    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xc7d2fe, 0.75);
    scene.add(hemiLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1.1);
    dirLight.position.set(2.5, 4, 3);
    scene.add(dirLight);

    // Main group for parallax
    const rootGroup = new THREE.Group();
    scene.add(rootGroup);

    // 1. Mini circuit base (low-poly octagon)
    const baseGeo = new THREE.CylinderGeometry(0.82, 0.92, 0.22, 8);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x6366f1, // indigo pastel
      roughness: 0.55,
      metalness: 0.1,
      flatShading: true,
    });
    const baseMesh = new THREE.Mesh(baseGeo, baseMat);
    baseMesh.position.y = -0.75;
    rootGroup.add(baseMesh);

    // Circuit ring on top of base
    const ringGeo = new THREE.TorusGeometry(0.62, 0.055, 8, 20);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x10b981,
      emissiveIntensity: 0.3,
      roughness: 0.4,
      metalness: 0.15,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2;
    ringMesh.position.y = -0.62;
    rootGroup.add(ringMesh);

    // 4 small circuit pins around base
    const pinGeo = new THREE.BoxGeometry(0.14, 0.1, 0.14);
    const pinMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.45,
      metalness: 0.1,
    });
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2 + Math.PI / 4;
      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.position.set(Math.cos(angle) * 0.72, -0.62, Math.sin(angle) * 0.72);
      pin.rotation.y = angle;
      rootGroup.add(pin);
    }

    // 2. Floating Logic Crystal / Bulb Group
    const bulbGroup = new THREE.Group();
    bulbGroup.position.y = 0.25;
    rootGroup.add(bulbGroup);

    // Collar / socket
    const collarGeo = new THREE.CylinderGeometry(0.24, 0.18, 0.22, 8);
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.4,
      metalness: 0.2,
      flatShading: true,
    });
    const collarMesh = new THREE.Mesh(collarGeo, collarMat);
    collarMesh.position.y = -0.52;
    bulbGroup.add(collarMesh);

    // Outer low-poly crystal bulb
    const bulbGeo = new THREE.IcosahedronGeometry(0.58, 1);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.6,
      roughness: 0.3,
      metalness: 0.08,
      flatShading: true,
    });
    const bulbMesh = new THREE.Mesh(bulbGeo, bulbMat);
    bulbGroup.add(bulbMesh);

    // Inner glowing core
    const coreGeo = new THREE.OctahedronGeometry(0.28, 0);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.9,
      roughness: 0.2,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    bulbGroup.add(coreMesh);

    // PointLight for golden glow
    const bulbLight = new THREE.PointLight(0xfbbf24, 2.2, 6);
    bulbLight.position.set(0, 0.25, 0.3);
    rootGroup.add(bulbLight);

    // 3. Orbiting star particles
    const particleCount = 10;
    const particleGroup = new THREE.Group();
    particleGroup.position.y = 0.25;
    rootGroup.add(particleGroup);

    const starGeo = new THREE.OctahedronGeometry(0.07, 0);
    const particleColors = [0xfbbf24, 0x34d399, 0x38bdf8, 0xfde68a];
    const particles: {
      mesh: THREE.Mesh;
      mat: THREE.MeshStandardMaterial;
      radius: number;
      speed: number;
      offset: number;
      yAmp: number;
    }[] = [];

    for (let i = 0; i < particleCount; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: particleColors[i % particleColors.length],
        emissive: particleColors[i % particleColors.length],
        emissiveIntensity: 0.5,
        roughness: 0.3,
      });
      const mesh = new THREE.Mesh(starGeo, mat);
      const angle = (i / particleCount) * Math.PI * 2;
      const radius = 0.9 + (i % 3) * 0.14;
      mesh.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);
      particleGroup.add(mesh);
      particles.push({
        mesh,
        mat,
        radius,
        speed: 0.7 + (i % 3) * 0.25,
        offset: angle,
        yAmp: 0.18 + (i % 2) * 0.12,
      });
    }

    // ResizeObserver for responsiveness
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

    // Smooth animation state
    let currentGlow = isOnRef.current ? 1 : 0;
    let elapsed = 0;
    let lastTime = performance.now();

    const colorOn = new THREE.Color(0xfbbf24);
    const emissiveOn = new THREE.Color(0xf59e0b);
    const colorOff = new THREE.Color(0x94a3b8);
    const emissiveOff = new THREE.Color(0x38bdf8);
    const ringOn = new THREE.Color(0x34d399);
    const ringOff = new THREE.Color(0x64748b);

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const targetGlow = isOnRef.current ? 1 : 0;
      currentGlow += (targetGlow - currentGlow) * Math.min(1, dt * 6);

      const speedFactor = 0.35 + currentGlow * 0.95;
      elapsed += dt * speedFactor;

      // Bulb float & cheerful sway
      bulbGroup.position.y = 0.25 + Math.sin(elapsed * 2.2) * (0.06 + currentGlow * 0.06);
      bulbMesh.rotation.y += dt * (0.3 + currentGlow * 0.9);
      bulbMesh.rotation.z = Math.sin(elapsed * 1.8) * (0.04 + currentGlow * 0.08);
      coreMesh.rotation.y -= dt * (0.6 + currentGlow * 1.4);
      coreMesh.rotation.x += dt * 0.5;

      // Interpolate materials
      bulbMat.color.lerpColors(colorOff, colorOn, currentGlow);
      bulbMat.emissive.lerpColors(emissiveOff, emissiveOn, currentGlow);
      bulbMat.emissiveIntensity = 0.08 + currentGlow * 0.78;

      coreMat.emissiveIntensity = 0.1 + currentGlow * 1.0;
      bulbLight.intensity = 0.15 + currentGlow * 2.4;

      ringMat.color.lerpColors(ringOff, ringOn, currentGlow);
      ringMat.emissive.lerpColors(ringOff, ringOn, currentGlow);
      ringMat.emissiveIntensity = 0.05 + currentGlow * 0.45;

      // Orbiting particles
      for (const p of particles) {
        const a = p.offset + elapsed * p.speed;
        const r = p.radius * (0.85 + currentGlow * 0.2);
        p.mesh.position.set(
          Math.cos(a) * r,
          Math.sin(elapsed * 2 + p.offset) * p.yAmp,
          Math.sin(a) * r,
        );
        p.mesh.rotation.y += dt * 2;
        p.mesh.rotation.x += dt * 1.5;
        const scale = 0.55 + currentGlow * 0.65;
        p.mesh.scale.setScalar(scale);
        p.mat.emissiveIntensity = 0.15 + currentGlow * 0.85;
      }

      // Smooth pointer parallax
      const targetRotY = pointerRef.current.x * 0.3;
      const targetRotX = -pointerRef.current.y * 0.2;
      rootGroup.rotation.y += (targetRotY - rootGroup.rotation.y) * Math.min(1, dt * 8);
      rootGroup.rotation.x += (targetRotX - rootGroup.rotation.x) * Math.min(1, dt * 8);

      renderer?.render(scene, camera);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver?.disconnect();
      disposeObject3D(scene);
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [is3DEnabled]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    pointerRef.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointerRef.current.y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
  };

  const handlePointerLeave = () => {
    pointerRef.current.x = 0;
    pointerRef.current.y = 0;
  };

  // Safe CSS fallback when 3D is disabled or WebGL is unavailable
  if (!is3DEnabled || webglFailed) {
    return (
      <div className={`flex flex-col items-center justify-center ${className}`}>
        <div
          className={`flex size-12 items-center justify-center rounded-full transition-all duration-300 ${
            isOn
              ? "scale-110 bg-amber-400 text-white shadow-lg shadow-amber-400/60"
              : "bg-slate-200 text-slate-400"
          }`}
        >
          <Lightbulb className="size-6" />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`h-28 w-full cursor-grab active:cursor-grabbing ${className}`}
      aria-label={isOn ? "Model 3D Lampu Logika Menyala" : "Model 3D Lampu Logika Mati"}
    />
  );
}
