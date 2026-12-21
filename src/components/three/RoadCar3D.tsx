import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import type { CarColor } from "@/data/logicData";
import { useAnimation3D } from "@/hooks/useAnimation3D";
import { disposeObject3D, isWebGLSupported } from "@/components/three/webglUtils";

interface RoadCar3DProps {
  carColor: CarColor;
  carName: string;
  driveTrigger: number;
}

const CAR_HEX: Record<CarColor, { body: number; roof: number }> = {
  green: { body: 0x22c55e, roof: 0x86efac },
  orange: { body: 0xf97316, roof: 0xfdba74 },
  pink: { body: 0xec4899, roof: 0xf9a8d4 },
  yellow: { body: 0xeab308, roof: 0xfde047 },
  red: { body: 0xef4444, roof: 0xfca5a5 },
};

export function RoadCar3D({ carColor, carName, driveTrigger }: RoadCar3DProps) {
  const { is3DEnabled } = useAnimation3D();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const colorRef = useRef<CarColor>(carColor);
  const boostTimerRef = useRef(0);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    colorRef.current = carColor;
  }, [carColor]);

  useEffect(() => {
    if (driveTrigger > 0) {
      boostTimerRef.current = 1.5;
    }
  }, [driveTrigger]);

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

    const width = container.clientWidth || 520;
    const height = container.clientHeight || 160;
    renderer.setSize(width, height);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 60);
    camera.position.set(0, 2.3, 6.2);
    camera.lookAt(0, 0.4, 0);

    // Soft toy lighting
    scene.add(new THREE.AmbientLight(0xffffff, 0.95));
    const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x86efac, 0.7);
    scene.add(hemi);
    const dir = new THREE.DirectionalLight(0xffffff, 1.1);
    dir.position.set(4, 7, 5);
    scene.add(dir);

    // Grass ground
    const grassGeo = new THREE.BoxGeometry(20, 0.4, 7);
    const grassMat = new THREE.MeshStandardMaterial({
      color: 0x86efac,
      roughness: 0.85,
      flatShading: true,
    });
    const grass = new THREE.Mesh(grassGeo, grassMat);
    grass.position.y = -0.25;
    scene.add(grass);

    // Asphalt road
    const roadGeo = new THREE.BoxGeometry(20, 0.12, 2.3);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.75,
    });
    const road = new THREE.Mesh(roadGeo, roadMat);
    road.position.y = 0;
    scene.add(road);

    // White dashed road markings (scrolling)
    const dashGeo = new THREE.BoxGeometry(0.95, 0.03, 0.16);
    const dashMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
    const dashes: THREE.Mesh[] = [];
    for (let i = -4; i <= 4; i++) {
      const dash = new THREE.Mesh(dashGeo, dashMat);
      dash.position.set(i * 2.1, 0.07, 0);
      scene.add(dash);
      dashes.push(dash);
    }

    // Small low-poly trees along roadside
    const trunkGeo = new THREE.CylinderGeometry(0.1, 0.14, 0.55, 6);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x92400e, flatShading: true });
    const crownGeo = new THREE.ConeGeometry(0.48, 1.0, 6);
    const crownMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, flatShading: true });
    const trees: THREE.Group[] = [];
    [-5.5, -1.8, 2.4, 5.8].forEach((tx, idx) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.y = 0.28;
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = 0.9;
      tree.add(trunk, crown);
      tree.position.set(tx, 0, idx % 2 === 0 ? -1.8 : -2.2);
      scene.add(tree);
      trees.push(tree);
    });

    // 3D Toy Car
    const carGroup = new THREE.Group();
    scene.add(carGroup);

    const bodyGeo = new THREE.BoxGeometry(2.1, 0.62, 1.15);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: CAR_HEX[colorRef.current].body,
      roughness: 0.35,
      metalness: 0.1,
    });
    const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
    bodyMesh.position.y = 0.5;
    carGroup.add(bodyMesh);

    const roofGeo = new THREE.BoxGeometry(1.15, 0.48, 0.95);
    const roofMat = new THREE.MeshStandardMaterial({
      color: CAR_HEX[colorRef.current].roof,
      roughness: 0.35,
      metalness: 0.1,
    });
    const roofMesh = new THREE.Mesh(roofGeo, roofMat);
    roofMesh.position.set(-0.08, 0.98, 0);
    carGroup.add(roofMesh);

    const glassGeo = new THREE.BoxGeometry(1.2, 0.32, 0.85);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.15 });
    const glassMesh = new THREE.Mesh(glassGeo, glassMat);
    glassMesh.position.set(-0.06, 0.96, 0);
    carGroup.add(glassMesh);

    const lightGeo = new THREE.BoxGeometry(0.08, 0.16, 0.22);
    const lightMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.6,
    });
    [-0.36, 0.36].forEach((lz) => {
      const hl = new THREE.Mesh(lightGeo, lightMat);
      hl.position.set(1.06, 0.5, lz);
      carGroup.add(hl);
    });

    const wheelGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.18, 12);
    wheelGeo.rotateX(Math.PI / 2);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
    const wheels: THREE.Mesh[] = [];
    [
      [-0.64, 0.26, 0.62],
      [0.64, 0.26, 0.62],
      [-0.64, 0.26, -0.62],
      [0.64, 0.26, -0.62],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, wy, wz);
      carGroup.add(w);
      wheels.push(w);
    });

    // Celebration stars/confetti particles
    const starGeo = new THREE.OctahedronGeometry(0.11, 0);
    const starColors = [0xfbbf24, 0x34d399, 0x38bdf8, 0xf472b6, 0xa78bfa];
    const stars: { mesh: THREE.Mesh; vx: number; vy: number; vz: number }[] = [];
    for (let i = 0; i < 16; i++) {
      const sMat = new THREE.MeshStandardMaterial({
        color: starColors[i % starColors.length],
        emissive: starColors[i % starColors.length],
        emissiveIntensity: 0.4,
      });
      const sMesh = new THREE.Mesh(starGeo, sMat);
      sMesh.visible = false;
      scene.add(sMesh);
      stars.push({
        mesh: sMesh,
        vx: (Math.random() - 0.5) * 4,
        vy: 1.5 + Math.random() * 2.5,
        vz: (Math.random() - 0.5) * 2.5,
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
    let wasBoosting = false;

    const animate = (now: number) => {
      animationFrameId = requestAnimationFrame(animate);
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;
      elapsed += dt;

      // Sync car color smoothly
      const palette = CAR_HEX[colorRef.current];
      bodyMat.color.setHex(palette.body);
      roofMat.color.setHex(palette.roof);

      const isBoosting = boostTimerRef.current > 0;
      if (isBoosting) {
        boostTimerRef.current = Math.max(0, boostTimerRef.current - dt);
      }

      // Initialize confetti burst when boost starts
      if (isBoosting && !wasBoosting) {
        for (const s of stars) {
          s.mesh.visible = true;
          s.mesh.position.set(carGroup.position.x, 1.1, 0);
        }
      } else if (!isBoosting && wasBoosting) {
        for (const s of stars) {
          s.mesh.visible = false;
        }
      }
      wasBoosting = isBoosting;

      const roadSpeed = isBoosting ? 7.5 : 1.6;

      // Scroll dashes & trees leftward
      for (const d of dashes) {
        d.position.x -= dt * roadSpeed;
        if (d.position.x < -9.5) d.position.x += 18.9;
      }
      for (const t of trees) {
        t.position.x -= dt * (roadSpeed * 0.75);
        if (t.position.x < -7.5) t.position.x += 15;
      }

      // Spin wheels
      for (const w of wheels) {
        w.rotation.z -= dt * roadSpeed * 2.5;
      }

      // Car idle sway & drive forward on boost
      carGroup.position.y = Math.sin(elapsed * 4.5) * 0.04;
      carGroup.rotation.z = Math.sin(elapsed * 3.5) * 0.025;
      const targetX = isBoosting ? Math.sin(((1.5 - boostTimerRef.current) / 1.5) * Math.PI) * 1.4 : 0;
      carGroup.position.x += (targetX - carGroup.position.x) * Math.min(1, dt * 8);

      // Update celebration stars during boost
      if (isBoosting) {
        for (const s of stars) {
          s.mesh.position.x += s.vx * dt;
          s.mesh.position.y += s.vy * dt * 0.6;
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
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      }
    };
  }, [is3DEnabled]);

  if (!is3DEnabled || webglFailed) {
    const fallbackBg: Record<CarColor, string> = {
      green: "from-emerald-100 to-green-200 border-emerald-300",
      orange: "from-orange-100 to-amber-200 border-orange-300",
      pink: "from-pink-100 to-rose-200 border-pink-300",
      yellow: "from-amber-100 to-yellow-200 border-amber-300",
      red: "from-rose-100 to-red-200 border-rose-300",
    };

    return (
      <div
        className={`relative flex h-36 w-full flex-col items-center justify-end overflow-hidden rounded-2xl border bg-gradient-to-b sm:h-44 ${fallbackBg[carColor]}`}
      >
        <div className="mb-4 flex flex-col items-center">
          <span className="rounded-full bg-white/90 px-3 py-1 text-xs font-extrabold text-slate-800 shadow-xs">
            {carName} siap melaju!
          </span>
        </div>
        <div className="h-8 w-full bg-slate-700 flex items-center justify-center">
          <div className="w-11/12 border-t-2 border-dashed border-white/75" />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-label={`Panggung 3D ${carName}`}
      className="h-36 w-full overflow-hidden rounded-2xl border border-emerald-200/90 bg-gradient-to-b from-sky-100 via-sky-50 to-emerald-100 shadow-inner sm:h-44"
    />
  );
}
