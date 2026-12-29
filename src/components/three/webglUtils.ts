import * as THREE from "three";

let cachedWebGLSupported: boolean | null = null;

/**
 * Safely checks whether WebGL is supported in the current browser environment.
 * Caches the result and immediately releases the probe context so it never leaks.
 */
export function isWebGLSupported(): boolean {
  if (cachedWebGLSupported !== null) return cachedWebGLSupported;
  if (typeof window === "undefined" || typeof document === "undefined") {
    cachedWebGLSupported = false;
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (gl) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      cachedWebGLSupported = true;
      return true;
    }
    cachedWebGLSupported = false;
    return false;
  } catch {
    cachedWebGLSupported = false;
    return false;
  }
}

/**
 * Recursively disposes geometries and materials inside a Three.js Object3D tree.
 */
export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Points || obj instanceof THREE.Line) {
      obj.geometry?.dispose();
      const mat = obj.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else if (mat) {
        mat.dispose();
      }
    }
  });
}
