import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const hud = document.getElementById('hud');
window.__sceneReady = false;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#ede8de');

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3.2, 2.3, 4.0);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

// Expose WebGL info for automated verification
const gl = renderer.getContext();
window.__webglInfo = {
  isWebGL2: renderer.capabilities.isWebGL2,
  renderer: gl.getParameter(gl.RENDERER),
  vendor: gl.getParameter(gl.VENDOR),
};

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.target.set(0, 0.15, 0);
controls.update();

// Lighting
scene.add(new THREE.HemisphereLight('#fffdf6', '#6b7e85', 1.1));
const keyLight = new THREE.DirectionalLight('#fff2d6', 2.2);
keyLight.position.set(4, 6, 4);
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight('#9ad1e3', 1.0);
rimLight.position.set(-4, 3, -4);
scene.add(rimLight);

// Subtle grid floor
const grid = new THREE.GridHelper(8, 16, '#b8b1a3', '#d4cec2');
grid.position.y = -0.85;
scene.add(grid);

let modelGroup = null;

const loader = new GLTFLoader();
loader.load(
  `${import.meta.env.BASE_URL}test.glb`,
  (gltf) => {
    modelGroup = gltf.scene;
    scene.add(modelGroup);
    hud.textContent = 'Blender test.glb 載入完成・可拖曳旋轉縮放';
    // Wait a frame so renderer draws the loaded GLB before signaling ready
    requestAnimationFrame(() => {
      renderer.render(scene, camera);
      window.__sceneReady = true;
    });
  },
  undefined,
  (err) => {
    console.error('GLTF load error:', err);
    hud.textContent = '載入 test.glb 失敗，請確認已執行 make:glb';
  }
);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  if (modelGroup) {
    modelGroup.rotation.y += 0.005;
  }
  controls.update();
  renderer.render(scene, camera);
}
animate();
