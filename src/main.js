import './style.css'
import { loadOverlay } from './overlay.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { extractURDFBlocks, getNestedAttribute } from './URDFparser.js';
import { getFileText } from './file_management.js';
import { condenseRobotTree, updateMeshPaths, updateMeshOrigins, xmlToRobotTree, combineRobotMeshes } from './robot_conversion.js';
import { loadURDFZip, setupZipUploadHandler } from './urdf_unzip.js';
import { StorageTexture3DNode } from 'three/src/nodes/Nodes.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.01, 1000);
const renderer = new THREE.WebGLRenderer();

const controls = new OrbitControls(camera, renderer.domElement);
const keys = new Set();

const dirLight = new THREE.DirectionalLight(0xffffff, 2);
const ambientLight = new THREE.AmbientLight(0xffffff);

var statusText, mesh_list, mesh_map, robot_root = null;
const fullRobotMeshGroup = new THREE.Group;
var lastTime = performance.now();
var keysToMates = new Map();

async function build_robot(urdfXml, manager, fileName) {
    clearGroup(fullRobotMeshGroup);
    console.log(urdfXml);
    mesh_list = null;
    mesh_map = new Map();
    robot_root = null;
    const loader = new GLTFLoader(manager);
    //console.log(typeof urdfXml, urdfXml);
    //const text = await getFileText(urdfXml);
    //console.log(text);
    const { links, joints } = extractURDFBlocks(urdfXml);

    robot_root = xmlToRobotTree(links, joints);
    updateMeshPaths(robot_root, /^package:\/\//, `./`); //Update mesh paths to be from the "./robot/meshes" folder instead of a non-existent package
    console.log(robot_root);
    updateMeshOrigins(robot_root, []);
    console.log(loader);
    condenseRobotTree(robot_root);
    updateMeshOrigins(robot_root, []);
    robot_root.buildMateMap()
    mesh_list = robot_root.get_meshes();
    await combineRobotMeshes(robot_root, loader);
    updateMeshOrigins(robot_root, []);
    mesh_list = robot_root.get_meshes();
    console.log(mesh_list);
    //console.log(manager);

    for (const mesh_instance of mesh_list) {
        if (mesh_instance.mesh_path instanceof THREE.BufferGeometry) {
            console.log("buffer");
            const wrapper = new THREE.Group();
            wrapper.add(new THREE.Mesh(mesh_instance.mesh_path, new THREE.MeshStandardMaterial({
                color: 0x3B82f6,
                roughness: 0.4,
                metalness: 0.1
            })));

            wrapper.position.set(...mesh_instance.live_origin.slice(0, 3));
            wrapper.rotation.set(...mesh_instance.live_origin.slice(3, 6), 'ZYX');
            wrapper.scale.set(...mesh_instance.scale);

            mesh_map.set(mesh_instance, wrapper);
            fullRobotMeshGroup.add(wrapper);
            continue;
        }
        console.log(mesh_instance);
        loader.load(mesh_instance.mesh_path, function (gltf) {
          const wrapper = new THREE.Group();
          wrapper.add(gltf.scene);

          wrapper.position.set(...mesh_instance.live_origin.slice(0, 3));
          wrapper.rotation.set(...mesh_instance.live_origin.slice(3, 6), 'ZYX');
            mesh_map.set(mesh_instance, wrapper);
          wrapper.scale.set(...mesh_instance.scale);
          fullRobotMeshGroup.add(wrapper);
      }, undefined, function (error) {
          console.error(error);
      });
    }
    scene.add(fullRobotMeshGroup);
    statusText.textContent = `Loaded: ${fileName}`;
    renderer.setAnimationLoop(loop);

}

async function handle_motion_inputs(keysToMates, dt) {
    for (const key of keysToMates) {
      if (keys.has(key)) {
          robot_root.move([[keysToMates.get(key)[0], keysToMates.get(key)[1] * dt],]);
          //console.log(robot_root.toString(false));
      }
    }
    updateMeshPosition(mesh_map);
    updateMeshOrigins(robot_root, []);
}

async function init() {
    window.addEventListener("keydown", (e) => keys.add(e.code));
    window.addEventListener("keyup", (e) => keys.delete(e.code));
    window.addEventListener("blur", () => keys.clear());
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);
    dirLight.position.set(0, 0, 2);
    scene.add(dirLight);
    scene.add(ambientLight);
    scene.background = new THREE.Color(0x5F5F5F);
    camera.position.set(0, .25, .25);
    controls.update();
    await loadOverlay('./overlay.html');

    statusText = document.getElementById('status-text');
    const zipInput = document.getElementById('urdf-zip-input');
    console.log("Page Initialized");
    setupZipUploadHandler(zipInput, build_robot);
}

function loop(time) {
    var currentTime = performance.now();
    const dt = Math.min((currentTime - lastTime) / 1000, 0.1);
    lastTime = currentTime;
    handle_motion_inputs(keysToMates, dt);
    controls.update();
    renderer.render(scene, camera);
    //console.log(renderer.info.render);
}

function updateMeshPosition(mesh_map) {

    for (const key of mesh_map) {
        if (mesh_map.get(key) != null) {
            mesh_map.get(key).postion.set(...key.live_origin.slice(0, 3));
            mesh_map.get(key).rotation.set(...key.live_origin.slice(3, 6), 'ZYX');
            mesh_map.get(key).scale.set(...mesh_instance.scale);
        }
    }
}

function clearGroup(group) {
    group.traverse((child) => {
        if (child.isMesh) {
            if (child.geometry) {
                child.geometry.dispose();
            }
            if (child.material) {
                const materials = Array.isArray(child.material) ? child.material : [child.material];
                materials.forEach((material) => {
                    for (const key in material) {
                        if (material[key] && material[key].isTexture) {
                            material[key].dispose();
                        }
                    }
                    material.dispose();
                });
            }
        }
    });
    group.clear();
}



await init();


/*
document.querySelector('#app').innerHTML = `
<section id="center">
  <div class="hero">
    <img src="${heroImg}" class="base" width="170" height="179">
    <img src="${javascriptLogo}" class="framework" alt="JavaScript logo"/>
    <img src="${viteLogo}" class="vite" alt="Vite logo" />
  </div>
  <div>
    <h1>Get started</h1>
    <p>Edit <code>src/main.js</code> and save to test <code>HMR</code></p>
  </div>
  <button id="counter" type="button" class="counter"></button>
</section>

<div class="ticks"></div>

<section id="next-steps">
  <div id="docs">
    <svg class="icon" role="presentation" aria-hidden="true"><use href="/icons.svg#documentation-icon"></use></svg>
    <h2>Documentation</h2>
    <p>Your questions, answered</p>
    <ul>
      <li>
        <a href="https://vite.dev/" target="_blank">
          <img class="logo" src="${viteLogo}" alt="" />
          Explore Vite
        </a>
      </li>
      <li>
        <a href="https://developer.mozilla.org/en-US/docs/Web/JavaScript" target="_blank">
          <img class="button-icon" src="${javascriptLogo}" alt="">
          Learn more
        </a>
      </li>
    </ul>
  </div>
  <div id="social">
    <svg class="icon" role="presentation" aria-hidden="true"><use href="/icons.svg#social-icon"></use></svg>
    <h2>Connect with us</h2>
    <p>Join the Vite community</p>
    <ul>
      <li><a href="https://github.com/vitejs/vite" target="_blank"><svg class="button-icon" role="presentation" aria-hidden="true"><use href="/icons.svg#github-icon"></use></svg>GitHub</a></li>
      <li><a href="https://chat.vite.dev/" target="_blank"><svg class="button-icon" role="presentation" aria-hidden="true"><use href="/icons.svg#discord-icon"></use></svg>Discord</a></li>
      <li><a href="https://x.com/vite_js" target="_blank"><svg class="button-icon" role="presentation" aria-hidden="true"><use href="/icons.svg#x-icon"></use></svg>X.com</a></li>
      <li><a href="https://bsky.app/profile/vite.dev" target="_blank"><svg class="button-icon" role="presentation" aria-hidden="true"><use href="/icons.svg#bluesky-icon"></use></svg>Bluesky</a></li>
    </ul>
  </div>
</section>

<div class="ticks"></div>
<section id="spacer"></section>
`

setupCounter(document.querySelector('#counter'))
*/
