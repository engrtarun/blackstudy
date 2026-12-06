"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import * as THREE from "three";

type AuthMode = "login" | "signup";

const subscribeMotion = (callback: () => void) => {
  const query = window.matchMedia("(prefers-reduced-motion: reduce)");
  query.addEventListener("change", callback);
  return () => query.removeEventListener("change", callback);
};

const getMotionSnapshot = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const getServerMotionSnapshot = () => false;

/**
 * Animated 3D WebGL scene for /login and /signup built with Three.js using
 * BlackStudy palette tokens (#0B0D0C ink, #111512 forest, #C8F169 lime, #F1F0E8 paper).
 * Uses opaque clear alpha + NormalBlending so lime geometry glows cleanly on every GPU/compositor.
 */
export default function AuthConstellation({ mode }: { mode: AuthMode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const modeRef = useRef<AuthMode>(mode);
  const prefersReducedMotion = useSyncExternalStore(
    subscribeMotion,
    getMotionSnapshot,
    getServerMotionSnapshot,
  );
  const [webglFailed, setWebglFailed] = useState(false);
  const fallback = prefersReducedMotion || webglFailed;

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    if (fallback) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: window.innerWidth >= 768,
        powerPreference: "high-performance",
      });
    } catch {
      queueMicrotask(() => setWebglFailed(true));
      return;
    }

    const isMobile = window.innerWidth < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.75));
    renderer.setClearColor(0x0b0d0c, 1);
    renderer.setSize(window.innerWidth, window.innerHeight, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d0c);
    scene.fog = new THREE.FogExp2(0x0b0d0c, 0.014);

    const camera = new THREE.PerspectiveCamera(
      52,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      70,
    );
    camera.position.set(0, 0.4, 9.6);

    const root = new THREE.Group();
    scene.add(root);

    const lime = new THREE.Color(0xc8f169);
    const softSage = new THREE.Color(0x88b865);
    const ivory = new THREE.Color(0xf1f0e8);
    const forestAccent = new THREE.Color(0x4b703d);

    // 1. Floating 3D orbital beacons placed cleanly in uncovered viewport wings:
    //    sides on wide desktop screens, and top/bottom sky bands above/below mobile card deck.
    const leftBaseY = isMobile ? 4.0 : 1.3;
    const leftBeacon = new THREE.Group();
    leftBeacon.position.set(isMobile ? -1.05 : -7.65, leftBaseY, -1.2);

    const icoGeo = new THREE.IcosahedronGeometry(isMobile ? 1.05 : 1.55, 1);
    const icoWire = new THREE.WireframeGeometry(icoGeo);
    const icoMat = new THREE.LineBasicMaterial({
      color: 0xc8f169,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
    });
    const icoMesh = new THREE.LineSegments(icoWire, icoMat);
    leftBeacon.add(icoMesh);

    const ringGeoA = new THREE.TorusGeometry(isMobile ? 1.48 : 2.15, 0.036, 10, 96);
    const ringMatA = new THREE.MeshBasicMaterial({
      color: 0xc8f169,
      transparent: true,
      opacity: 0.82,
    });
    const ringA = new THREE.Mesh(ringGeoA, ringMatA);
    ringA.rotation.x = Math.PI * 0.35;
    ringA.rotation.y = 0.25;
    leftBeacon.add(ringA);
    root.add(leftBeacon);

    const rightBaseY = isMobile ? -3.9 : -1.15;
    const rightBeacon = new THREE.Group();
    rightBeacon.position.set(isMobile ? 1.05 : 7.65, rightBaseY, -1.2);

    const octGeo = new THREE.OctahedronGeometry(isMobile ? 1.0 : 1.45, 1);
    const octWire = new THREE.WireframeGeometry(octGeo);
    const octMat = new THREE.LineBasicMaterial({
      color: 0xf1f0e8,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
    });
    const octMesh = new THREE.LineSegments(octWire, octMat);
    rightBeacon.add(octMesh);

    const ringGeoB = new THREE.TorusGeometry(isMobile ? 1.4 : 2.0, 0.028, 10, 96);
    const ringMatB = new THREE.MeshBasicMaterial({
      color: 0x99cc66,
      transparent: true,
      opacity: 0.72,
    });
    const ringB = new THREE.Mesh(ringGeoB, ringMatB);
    ringB.rotation.x = -Math.PI * 0.32;
    ringB.rotation.z = 0.4;
    rightBeacon.add(ringB);
    root.add(rightBeacon);

    // 2. Full-width flowing 3D wave terrain across foreground & lower stage.
    const cols = isMobile ? 26 : 48;
    const rows = isMobile ? 16 : 26;
    const waveCount = cols * rows;
    const wavePositions = new Float32Array(waveCount * 3);
    const waveBase = new Float32Array(waveCount * 3);
    const waveColors = new Float32Array(waveCount * 3);

    let wIdx = 0;
    const spanX = isMobile ? 13 : 24;
    const spanZ = isMobile ? 11 : 16;
    for (let iz = 0; iz < rows; iz += 1) {
      for (let ix = 0; ix < cols; ix += 1) {
        const x = (ix / (cols - 1) - 0.5) * spanX;
        const z = (iz / (rows - 1) - 0.5) * spanZ - 1.2;
        const y = -2.1;

        wavePositions[wIdx * 3] = x;
        wavePositions[wIdx * 3 + 1] = y;
        wavePositions[wIdx * 3 + 2] = z;
        waveBase[wIdx * 3] = x;
        waveBase[wIdx * 3 + 1] = y;
        waveBase[wIdx * 3 + 2] = z;

        const tone = (ix + iz) % 5 === 0 ? lime : (ix + iz) % 2 === 0 ? softSage : forestAccent;
        waveColors[wIdx * 3] = tone.r;
        waveColors[wIdx * 3 + 1] = tone.g;
        waveColors[wIdx * 3 + 2] = tone.b;
        wIdx += 1;
      }
    }

    const waveGeo = new THREE.BufferGeometry();
    waveGeo.setAttribute("position", new THREE.BufferAttribute(wavePositions, 3));
    waveGeo.setAttribute("color", new THREE.BufferAttribute(waveColors, 3));
    const waveMat = new THREE.PointsMaterial({
      size: isMobile ? 3.5 : 4.2,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    const wavePoints = new THREE.Points(waveGeo, waveMat);
    root.add(wavePoints);

    // 3. Ambient luminous constellation starfield across whole viewport.
    const starCount = isMobile ? 72 : 168;
    const starPos = new Float32Array(starCount * 3);
    const starBase = new Float32Array(starCount * 3);
    const starColors = new Float32Array(starCount * 3);
    const starPhases = new Float32Array(starCount);

    for (let i = 0; i < starCount; i += 1) {
      const angle = i * 0.46;
      const radius = 2.0 + Math.sqrt(i / starCount) * (isMobile ? 4.8 : 9.2);
      const x = Math.cos(angle) * radius + (Math.random() - 0.5) * 1.4;
      const y = (Math.random() - 0.5) * (isMobile ? 7.2 : 8.4);
      const z = Math.sin(angle) * radius * 0.55 - 1.6;

      starPos[i * 3] = x;
      starPos[i * 3 + 1] = y;
      starPos[i * 3 + 2] = z;
      starBase[i * 3] = x;
      starBase[i * 3 + 1] = y;
      starBase[i * 3 + 2] = z;
      starPhases[i] = Math.random() * Math.PI * 2;

      const tone = i % 3 === 0 ? lime : i % 2 === 0 ? ivory : softSage;
      starColors[i * 3] = tone.r;
      starColors[i * 3 + 1] = tone.g;
      starColors[i * 3 + 2] = tone.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));
    const starMat = new THREE.PointsMaterial({
      size: isMobile ? 3.8 : 4.4,
      sizeAttenuation: false,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });
    const constellation = new THREE.Group();
    constellation.add(new THREE.Points(starGeo, starMat));

    let disposeLines: (() => void) | null = null;
    {
      const edgePositions: number[] = [];
      const maxDistSq = (isMobile ? 2.2 : 2.95) ** 2;
      for (let a = 0; a < starCount; a += 1) {
        let connections = 0;
        for (let b = a + 1; b < starCount; b += 1) {
          const dx = starBase[a * 3]! - starBase[b * 3]!;
          const dy = starBase[a * 3 + 1]! - starBase[b * 3 + 1]!;
          const dz = starBase[a * 3 + 2]! - starBase[b * 3 + 2]!;
          if (dx * dx + dy * dy + dz * dz < maxDistSq) {
            edgePositions.push(
              starBase[a * 3]!,
              starBase[a * 3 + 1]!,
              starBase[a * 3 + 2]!,
              starBase[b * 3]!,
              starBase[b * 3 + 1]!,
              starBase[b * 3 + 2]!,
            );
            connections += 1;
            if (connections >= (isMobile ? 2 : 3)) break;
          }
        }
      }
      if (edgePositions.length > 0) {
        const lineGeo = new THREE.BufferGeometry();
        lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(edgePositions, 3));
        const lineMat = new THREE.LineBasicMaterial({
          color: 0x86ba5c,
          transparent: true,
          opacity: isMobile ? 0.38 : 0.48,
          depthWrite: false,
        });
        constellation.add(new THREE.LineSegments(lineGeo, lineMat));
        disposeLines = () => {
          lineGeo.dispose();
          lineMat.dispose();
        };
      }
    }
    root.add(constellation);

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const onPointerMove = (event: PointerEvent) => {
      pointer.targetX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      pointer.targetY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
    };
    const onResize = () => {
      if (!canvas.isConnected) return;
      const w = window.innerWidth;
      const h = Math.max(1, window.innerHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("resize", onResize);

    let frame = 0;
    let disposed = false;
    const start = performance.now();

    const tick = (now: number) => {
      if (disposed || !canvas.isConnected) return;
      const elapsed = (now - start) / 1000;
      const isSignup = modeRef.current === "signup";

      pointer.x += (pointer.targetX - pointer.x) * 0.055;
      pointer.y += (pointer.targetY - pointer.y) * 0.055;

      const targetCamX = (isSignup ? 0.55 : -0.55) + pointer.x * 0.7;
      const targetCamY = 0.35 - pointer.y * 0.45;
      const targetCamZ = isSignup ? 8.9 : 9.6;

      camera.position.x += (targetCamX - camera.position.x) * 0.05;
      camera.position.y += (targetCamY - camera.position.y) * 0.05;
      camera.position.z += (targetCamZ - camera.position.z) * 0.05;
      camera.lookAt(0, -0.2, -1.2);

      // Animate peripheral wireframe beacons & rings smoothly.
      icoMesh.rotation.y = elapsed * (isSignup ? 0.32 : 0.22);
      icoMesh.rotation.x = Math.sin(elapsed * 0.45) * 0.28;
      ringA.rotation.z = elapsed * 0.35;
      leftBeacon.position.y = leftBaseY + Math.sin(elapsed * 0.9) * 0.24;

      octMesh.rotation.y = -elapsed * (isSignup ? 0.28 : 0.2);
      octMesh.rotation.z = Math.cos(elapsed * 0.38) * 0.24;
      ringB.rotation.y = -elapsed * 0.28;
      rightBeacon.position.y = rightBaseY + Math.cos(elapsed * 0.85) * 0.22;

      const wavePosAttr = waveGeo.attributes.position;
      const waveArr = wavePosAttr.array as Float32Array;
      for (let i = 0; i < waveCount; i += 1) {
        const bx = waveBase[i * 3]!;
        const bz = waveBase[i * 3 + 2]!;
        waveArr[i * 3 + 1] =
          waveBase[i * 3 + 1]! +
          Math.sin(bx * 0.42 + elapsed * 1.35) * 0.38 +
          Math.cos(bz * 0.5 - elapsed * 1.05) * 0.32;
      }
      wavePosAttr.needsUpdate = true;

      constellation.rotation.y = elapsed * 0.05 + (isSignup ? 0.35 : 0);
      const starAttr = starGeo.attributes.position;
      const starArr = starAttr.array as Float32Array;
      for (let i = 0; i < starCount; i += 1) {
        starArr[i * 3 + 1] =
          starBase[i * 3 + 1]! + Math.sin(elapsed * 0.95 + starPhases[i]!) * 0.16;
      }
      starAttr.needsUpdate = true;

      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", onResize);
      icoGeo.dispose();
      icoWire.dispose();
      icoMat.dispose();
      ringGeoA.dispose();
      ringMatA.dispose();
      octGeo.dispose();
      octWire.dispose();
      octMat.dispose();
      ringGeoB.dispose();
      ringMatB.dispose();
      waveGeo.dispose();
      waveMat.dispose();
      starGeo.dispose();
      starMat.dispose();
      disposeLines?.();
      renderer.dispose();
    };
  }, [fallback]);

  if (fallback) {
    return (
      <div
        aria-hidden="true"
        className="dot-grid pointer-events-none absolute inset-0 z-0 opacity-60"
      />
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    />
  );
}
