/**
 * Phase 21 WebXR augmented reality (Android Chrome and other WebXR AR browsers).
 * Opens an "immersive-ar" session, shows a ring on detected surfaces (hit-test) and
 * places the car at real scale where the user taps. A DOM overlay offers "Exit AR".
 * Loaded on demand only when the user starts AR.
 */
import * as THREE from "three";
import { prepareExport } from "@/components/customizer/export-model";

type XRNav = Navigator & { xr?: { isSessionSupported: (m: string) => Promise<boolean>; requestSession: (m: string, o?: unknown) => Promise<XRSession> } };

export async function arSupported(): Promise<boolean> {
  const xr = (navigator as XRNav).xr;
  if (!xr || !window.isSecureContext) return false;
  try { return await xr.isSessionSupported("immersive-ar"); } catch { return false; }
}

/** Starts AR with a copy of `source`; resolves when the session ends. */
export async function startAr(source: THREE.Object3D, onMessage: (text: string) => void): Promise<void> {
  const xr = (navigator as XRNav).xr;
  if (!xr) throw new Error("WebXR is not available in this browser.");

  const overlay = document.createElement("div");
  overlay.setAttribute("role", "dialog");
  overlay.setAttribute("aria-label", "Augmented reality view");
  overlay.style.cssText = "position:fixed;inset:0;pointer-events:none;font:600 13px 'DM Sans',sans-serif;color:#fff";
  const hint = document.createElement("div");
  hint.textContent = "Move the phone slowly to find the floor, then tap to place the car.";
  hint.style.cssText = "position:absolute;left:16px;right:16px;top:16px;padding:10px 12px;border-radius:12px;background:rgba(20,22,24,.72);text-align:center";
  const exit = document.createElement("button");
  exit.type = "button";
  exit.textContent = "Exit AR";
  exit.style.cssText = "position:absolute;left:50%;bottom:28px;transform:translateX(-50%);pointer-events:auto;padding:12px 22px;border-radius:999px;border:0;background:#F4F3EF;color:#20252A;font:700 14px 'DM Sans',sans-serif";
  overlay.append(hint, exit);
  document.body.appendChild(overlay);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.xr.enabled = true;
  renderer.domElement.style.display = "none";
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.01, 60);
  scene.add(new THREE.HemisphereLight("#ffffff", "#8a8578", 1.6));
  const sun = new THREE.DirectionalLight("#ffffff", 1.4);
  sun.position.set(2, 5, 3);
  scene.add(sun);

  const reticle = new THREE.Mesh(new THREE.RingGeometry(0.22, 0.28, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#F4D58A" }));
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  const { object: car, dispose } = prepareExport(source);
  car.visible = false;
  scene.add(car);

  const session = await xr.requestSession("immersive-ar", {
    requiredFeatures: ["hit-test"], optionalFeatures: ["dom-overlay", "local-floor"], domOverlay: { root: overlay },
  });
  await renderer.xr.setSession(session as unknown as XRSession);
  const viewer = await session.requestReferenceSpace("viewer");
  const hitSource = await session.requestHitTestSource?.({ space: viewer });

  session.addEventListener("select", () => {
    if (!reticle.visible) return;
    car.visible = true;
    car.position.setFromMatrixPosition(reticle.matrix);
    // Face the car side-on to the viewer.
    const cam = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    car.rotation.y = Math.atan2(cam.x - car.position.x, cam.z - car.position.z) - Math.PI / 2;
    hint.textContent = "Tap again to move the car. Walk around it to look closer.";
    onMessage("Car placed in AR.");
  });
  exit.addEventListener("click", () => { void session.end(); });

  renderer.setAnimationLoop((_t, frame) => {
    if (frame && hitSource) {
      const ref = renderer.xr.getReferenceSpace();
      const hits = ref ? frame.getHitTestResults(hitSource) : [];
      const pose = hits.length && ref ? hits[0].getPose(ref) : null;
      reticle.visible = !!pose;
      if (pose) reticle.matrix.fromArray(pose.transform.matrix);
    }
    renderer.render(scene, camera);
  });

  await new Promise<void>((resolve) => session.addEventListener("end", () => resolve()));
  renderer.setAnimationLoop(null);
  hitSource?.cancel();
  dispose();
  reticle.geometry.dispose();
  (reticle.material as THREE.Material).dispose();
  renderer.dispose();
  renderer.domElement.remove();
  overlay.remove();
  onMessage("AR session ended.");
}
