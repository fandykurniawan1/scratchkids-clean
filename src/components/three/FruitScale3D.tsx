import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Scale } from "lucide-react";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface FruitScale3DProps {
  leftWeight: number;
  rightWeight: number;
  burstTrigger: number;
  activeLabel?: string;
}

export function FruitScale3D({
  leftWeight,
  rightWeight,
  burstTrigger,
  activeLabel = "Timbangan Buah 3D",
}: FruitScale3DProps) {
  const { is3DEnabled } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const targetTiltRef = useRef(0);
  const burstRef = useRef(0);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    if (leftWeight > rightWeight) targetTiltRef.current = 0.22;
    else if (leftWeight < rightWeight) targetTiltRef.current = -0.22;
    else targetTiltRef.current = 0;
  }, [leftWeight, rightWeight]);

  useEffect(() => {
    if (burstTrigger > 0) {
      burstRef.current = 1.4;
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
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = container.clientWidth || 480;
    const height = container.clientHeight || 150;
    renderer.setSize(width, height);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(0, 1.8, 5.2);
    camera.lookAt(0, 0.5, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const hemi = new THREE.HemisphereLight(0xfef3c7, 0xfde68a, 0.65);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(3, 6, 4);
    scene.add(dir);

    // Base & Pillar
    const baseGeo = new THREE.CylinderGeometry(0.85, 1.0, 0.25, 12);
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      roughness: 0.5,
      flatShading: true,
    });
    const base = new THREE.Mesh(baseGeo, woodMat);
    base.position.y = -0.5;
    scene.add(base);

    const pillarGeo = new THREE.CylinderGeometry(0.14, 0.18, 1.5, 10);
    const pillar = new THREE.Mesh(pillarGeo, woodMat);
    pillar.position.y = 0.3;
    scene.add(pillar);

    // Tilting Beam Group
    const beamGroup = new THREE.Group();
    beamGroup.position.y = 1.05;
    scene.add(beamGroup);

    const beamGeo = new THREE.BoxGeometry(3.2, 0.14, 0.18);
    const beamMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 });
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beamGroup.add(beam);

    // Left & Right Pans (stay level while beam tilts)
    const panGeo = new THREE.CylinderGeometry(0.62, 0.48, 0.12, 12);
    const panMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.35 });

    const leftPanGroup = new THREE.Group();
    leftPanGroup.position.set(-1.4, -0.35, 0);
    const leftPan = new THREE.Mesh(panGeo, panMat);
    leftPanGroup.add(leftPan);
    // Low-poly fruit sphere on left pan
    const fruitLeftGeo = new THREE.IcosahedronGeometry(0.28, 0);
    const fruitLeftMat = new THREE.MeshStandardMaterial({
      color: 0xec4899,
      roughness: 0.35,
      flatShading: true,
    });
    const fruitLeft = new THREE.Mesh(fruitLeftGeo, fruitLeftMat);
    fruitLeft.position.y = 0.3;
    leftPanGroup.add(fruitLeft);
    beamGroup.add(leftPanGroup);

    const rightPanGroup = new THREE.Group();
    rightPanGroup.position.set(1.4, -0.35, 0);
    const rightPan = new THREE.Mesh(panGeo, panMat);
    rightPanGroup.add(rightPan);
    const fruitRightGeo = new THREE.IcosahedronGeometry(0.26, 0);
    const fruitRightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.35,
      flatShading: true,
    });
    const fruitRight = new THREE.Mesh(fruitRightGeo, fruitRightMat);
    fruitRight.position.y = 0.28;
    rightPanGroup.add(fruitRight);
    beamGroup.add(rightPanGroup);

    // Celebration Star Particles
    const starGeo = new THREE.OctahedronGeometry(0.11, 0);
    const starColors = [0xfbbf24, 0x34d399, 0x38bdf8, 0xf472b6];
    const stars: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
    for (let i = 0; i < 14; i++) {
      const mat = new THREE.MeshStandardMaterial({
        color: starColors[i % starColors.length],
        emissive: starColors[i % starColors.length],
        emissiveIntensity: 0.45,
      });
      const mesh = new THREE.Mesh(starGeo, mat);
      mesh.visible = false;
      scene.add(mesh);
      stars.push({
        mesh,
        vx: (Math.random() - 0.5) * 3.8,
        vy: 1.4 + Math.random() * 2.2,
        vz: (Math.random() - 0.5) * 2.2,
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
    let currentTilt = 0;
    let wasBursting = false;

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      const isBursting = burstRef.current > 0;
      if (isBursting) {
        burstRef.current = Math.max(0, burstRef.current - dt);
      }

      if (isBursting && !wasBursting) {
        for (const s of stars) {
          s.mesh.visible = true;
          s.mesh.position.set(0, 1.1, 0);
        }
      } else if (!isBursting && wasBursting) {
        for (const s of stars) {
          s.mesh.visible = false;
        }
      }
      wasBursting = isBursting;

      const idleWobble = Math.sin(elapsed * 2.4) * 0.03;
      const desiredTilt = targetTiltRef.current + idleWobble;
      currentTilt += (desiredTilt - currentTilt) * Math.min(1, dt * 6);
      beamGroup.rotation.z = currentTilt;
      leftPanGroup.rotation.z = -currentTilt;
      rightPanGroup.rotation.z = -currentTilt;

      if (isBursting) {
        for (const s of stars) {
          s.mesh.position.x += s.vx * dt;
          s.mesh.position.y += s.vy * dt * 0.55;
          s.mesh.position.z += s.vz * dt;
          s.mesh.rotation.y += dt * 5;
        }
      }

      renderer?.render(scene, camera);
    };

    animationFrameId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver?.disconnect();
      disposeObject3D(scene);
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [is3DEnabled]);

  if (!is3DEnabled || webglFailed) {
    return (
      <div className="flex h-28 w-full items-center justify-center gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 px-4">
        <span className="inline-flex size-11 items-center justify-center rounded-2xl bg-amber-400 text-white shadow-sm">
          <Scale className="size-6" />
        </span>
        <div>
          <p className="text-xs font-extrabold text-amber-900 sm:text-sm">{activeLabel}</p>
          <p className="text-[11px] font-semibold text-amber-700">
            Berat Kiri: {leftWeight} • Berat Kanan: {rightWeight}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label={activeLabel}
      className="h-36 w-full overflow-hidden rounded-2xl border border-amber-200/90 bg-gradient-to-b from-amber-50/90 via-orange-50/50 to-white shadow-inner sm:h-40"
    />
  );
}
