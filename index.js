import * as THREE from 'three';
import getLayer from './getLayer.js';
import { OrbitControls } from 'jsm/controls/OrbitControls.js';
import { OBJLoader } from 'jsm/loaders/OBJLoader.js';
import { DecalGeometry } from 'jsm/geometries/DecalGeometry.js';
import { LineMaterial } from "jsm/lines/LineMaterial.js";
import { Line2 } from "jsm/lines/Line2.js";
import { LineSegmentsGeometry } from "jsm/lines/LineSegmentsGeometry.js";

let mesh;
let raycaster;
let line;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setAnimationLoop(animate);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
// scene.background = new THREE.Color(0x101010);
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 1, 1000);
camera.position.z = 120;

const controls = new OrbitControls(camera, renderer.domElement);
controls.minDistance = 50;
controls.maxDistance = 200;
controls.enableDamping = true;
function enableOrbitCtrls(enabled) {
  controls.enabled = enabled;
}

const intersection = {
  intersects: false,
  point: new THREE.Vector3(),
  normal: new THREE.Vector3()
};
const mousePos = new THREE.Vector2();
let isPointerDown = false;
const intersects = [];

const textureLoader = new THREE.TextureLoader();
const brushes = [
  textureLoader.load('../assets/textures/brushes/s1.png'),
  textureLoader.load('../assets/textures/brushes/s2.png'),
  textureLoader.load('../assets/textures/brushes/s3.png'),
  textureLoader.load('../assets/textures/brushes/s4.png')
];

const decalMaterial = new THREE.MeshLambertMaterial({
  transparent: true,
  depthTest: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -4,
  wireframe: false
});

const decals = [];
const position = new THREE.Vector3();
const orientation = new THREE.Euler();
const size = new THREE.Vector3(10, 10, 10);

scene.add(new THREE.AmbientLight(0x666666));

const dirLight1 = new THREE.DirectionalLight(0xffddcc, 3);
dirLight1.position.set(1, 0.75, 0.5);
scene.add(dirLight1);

const dirLight2 = new THREE.DirectionalLight(0xccccff, 3);
dirLight2.position.set(- 1, 0.75, - 0.5);
scene.add(dirLight2);

// helper line
const geometry = new THREE.BufferGeometry();
geometry.setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
geometry.setAttribute('color', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1], 3));
const lineMat = new THREE.LineBasicMaterial({
  transparent: true,
  opacity: 1,
  vertexColors: true
});
line = new THREE.Line(geometry, lineMat);
scene.add(line);

loadModel();

raycaster = new THREE.Raycaster();

const mouseHelper = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 10), new THREE.MeshNormalMaterial());
mouseHelper.visible = false;
scene.add(mouseHelper);


window.addEventListener('pointerdown', (evt) => {
  mousePos.set(
    (evt.clientX / window.innerWidth) * 2 - 1,
    -(evt.clientY / window.innerHeight) * 2 + 1
  );
  handleRaycast();
  if (intersection.intersects) {
    enableOrbitCtrls(false);
    shoot();
    isPointerDown = true;
  }
});
window.addEventListener('pointerup', () => {
  enableOrbitCtrls(true);
  isPointerDown = false;
});

window.addEventListener('pointermove', function (evt) {
  mousePos.set(
    (evt.clientX / window.innerWidth) * 2 - 1,
    -(evt.clientY / window.innerHeight) * 2 + 1
  );
  handleRaycast();
  if (intersection.intersects && isPointerDown) {
    shoot();
  }
});

function handleRaycast() {
  raycaster.setFromCamera(mousePos, camera);
  raycaster.intersectObject(mesh, false, intersects);
  if (intersects.length > 0) {
    const p = intersects[0].point;
    mouseHelper.position.copy(p);
    intersection.point.copy(p);

    // NORMAL / HELPER STUFF
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld);

    const n = intersects[0].face.normal.clone();
    n.applyNormalMatrix(normalMatrix);
    n.multiplyScalar(5);
    n.add(intersects[0].point);

    intersection.normal.copy(intersects[0].face.normal);
    mouseHelper.lookAt(n);

    const positions = line.geometry.attributes.position;
    positions.setXYZ(0, p.x, p.y, p.z);
    positions.setXYZ(1, n.x, n.y, n.z);
    positions.needsUpdate = true;

    intersection.intersects = true;

    intersects.length = 0;

  } else {
    intersection.intersects = false;
  }
}

function loadModel() {

  const loader = new OBJLoader();
  loader.load('../assets/models/asaro_head.obj', function (obj) {
    mesh = obj.children[0];
    mesh.geometry.center();
    mesh.material = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 1,
    });
    // LINES
    // const lineMat = new LineMaterial({
    //   color: 0xffffff,
    //   linewidth: 0.2,
    //   transparent: true,
    //   opacity: 0.5,
    //   worldUnits: true,
    // });
    // const edges = new THREE.EdgesGeometry( mesh.geometry, 2); 
    // const lineGeo = new LineSegmentsGeometry();
    // lineGeo.fromEdgesGeometry(edges);
    // const lines = new Line2(lineGeo, lineMat);
    // // lines.scale.setScalar(1.01);
    // mesh.add(lines);

    scene.add(mesh);
    mesh.scale.multiplyScalar(40);
  });
}

function shoot() {
  position.copy(intersection.point);
  orientation.copy(mouseHelper.rotation);

  orientation.z = Math.random() * 2 * Math.PI;

  const minScale = 10;
  const maxScale = 20;
  const scale = minScale + Math.random() * (maxScale - minScale);
  size.set(scale, scale, scale);

  const material = decalMaterial.clone();
  material.map = brushes[Math.floor(Math.random() * brushes.length)];
  material.color.setHex(Math.random() * 0xffffff);

  const m = new THREE.Mesh(new DecalGeometry(mesh, position, orientation, size), material);
  m.renderOrder = decals.length; // give decals a fixed render order

  decals.push(m);
  mesh.attach(m);
}

const bgGradient = getLayer({ 
  
  hue: 0.6,
  numSprites: 18,
  opacity: 0.05,
  radius: 80,
  size: 160,
  z: -100,
});
scene.add(bgGradient);

function animate() {
  renderer.render(scene, camera);
  controls.update();
}

function onWindowResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
window.addEventListener('resize', onWindowResize);

window.addEventListener('keydown', function (evt) {
  if (evt.key === ' ') {
    mesh.material.opacity = mesh.material.opacity === 1 ? 0.0 : 1;
  }
});
