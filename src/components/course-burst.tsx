import * as THREE from "three";

const MAX_LIFE = 1; // seconds — the whole burst, start to fully faded

/**
 * One-shot lime particle burst from the course slot in the headline.
 * Procedural motion (radial launch, gravity, quadratic fade) — no clip files,
 * per the threejs-animation skill. three.js itself arrives via the dynamic
 * import in course-heading, so it never blocks first paint; the renderer is
 * disposed as soon as the last particle dies or the heading unmounts.
 */
export function playCourseBurst(host: HTMLElement) {
  const slot = host.querySelector<HTMLElement>("[data-course-slot]");
  if (!slot) return;

  // A second pick mid-burst drops the old canvas; its loop sees the detach
  // and disposes on the next frame.
  host.querySelector("[data-course-burst]")?.remove();

  const hostRect = host.getBoundingClientRect();
  const slotRect = slot.getBoundingClientRect();
  const width = Math.round(hostRect.width);
  const height = Math.round(hostRect.height);
  if (width < 40 || height < 20 || slotRect.width === 0) return;

  const canvas = document.createElement("canvas");
  canvas.dataset.courseBurst = "";
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";
  host.appendChild(canvas);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    canvas.remove();
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(width, height, false);

  const scene = new THREE.Scene();
  // Pixel-space camera: x right, y up from the bottom of the heading block.
  const camera = new THREE.OrthographicCamera(0, width, height, 0, -1000, 1000);

  const originX = slotRect.left - hostRect.left + slotRect.width / 2;
  const originY = height - (slotRect.top - hostRect.top + slotRect.height / 2);

  const COUNT = 46;
  const positions = new Float32Array(COUNT * 3);
  const velocities = new Float32Array(COUNT * 2);

  for (let index = 0; index < COUNT; index += 1) {
    positions[index * 3] = originX;
    positions[index * 3 + 1] = originY;
    positions[index * 3 + 2] = 0;
    const angle = Math.random() * Math.PI * 2;
    const speed = 70 + Math.random() * 230; // px/s
    velocities[index * 2] = Math.cos(angle) * speed;
    // Upward bias so the spray arcs over the word instead of sinking into it.
    velocities[index * 2 + 1] = Math.sin(angle) * speed + 60 + Math.random() * 120;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xc8f169, // acid lime, the site's one accent
    size: 3,
    sizeAttenuation: false,
    transparent: true,
    depthWrite: false,
  });
  scene.add(new THREE.Points(geometry, material));

  let frame = 0;
  let disposed = false;
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    canvas.remove();
  };

  const start = performance.now();
  let last = start;

  const tick = (now: number) => {
    if (disposed) return;
    if (!canvas.isConnected) {
      dispose();
      return;
    }
    const elapsed = (now - start) / 1000;
    if (elapsed >= MAX_LIFE) {
      dispose();
      return;
    }
    const delta = Math.min((now - last) / 1000, 1 / 30);
    last = now;

    const attribute = geometry.attributes.position as THREE.BufferAttribute;
    const points = attribute.array as Float32Array;
    for (let index = 0; index < COUNT; index += 1) {
      velocities[index * 2 + 1] -= 620 * delta; // gravity, px/s²
      points[index * 3] += velocities[index * 2] * delta;
      points[index * 3 + 1] += velocities[index * 2 + 1] * delta;
    }
    attribute.needsUpdate = true;
    const progress = elapsed / MAX_LIFE;
    material.opacity = 1 - progress * progress;
    renderer.render(scene, camera);
    frame = requestAnimationFrame(tick);
  };

  frame = requestAnimationFrame(tick);
}
