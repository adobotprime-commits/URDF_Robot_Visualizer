import './style.css'
import { loadOverlay } from './overlay.js';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
//import heroImg from './assets/hero.png'
//import javascriptLogo from './assets/javascript.svg'
//import viteLogo from './assets/vite.svg'
//import { setupCounter } from './counter.js'
import { extractURDFBlocks, getNestedAttribute } from './URDFparser.js';
import { getFileText } from './file_management.js';
import { condenseRobotTree, updateMeshPaths, updateMeshOrigins, xmlToRobotTree } from './robot_conversion.js';

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.01, 1000);

const renderer = new THREE.WebGLRenderer();

//const geometry = new THREE.BoxGeometry(1, 1, 1);
//const material = new THREE.MeshBasicMaterial({ color: 0x00ff00 });
//const cube = new THREE.Mesh(geometry, material);
const fullRobotMeshGroup = new THREE.Group();

const controls = new OrbitControls(camera, renderer.domElement);

const loader = new GLTFLoader();

const dirLight = new THREE.DirectionalLight(0xffffff, 2);
const ambientLight = new THREE.AmbientLight(0xffffff);

var statusText = null;
var actionBtn = null;
//var model1 = null;

async function init() {
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);

    dirLight.position.set(0, 0, 2);
    scene.add(dirLight);
    scene.add(ambientLight);
    scene.background = new THREE.Color(0x5F5F5F);
    /*loader.load('./robot/meshes/Cut_Cylinder.gltf', function (gltf) {
        model1 = gltf.scene;

        scene.add(model1);
    }, undefined, function (error) {
        console.error(error);
    });

    //scene.add(cube);*/

    camera.position.set(0, .25, .25);
    controls.update();

    //Load URDF file text + process to a list of "links" and "joints"
    await loadOverlay('./overlay.html');
    const text = await getFileText("./robot/urdf/sds_mk4i_swerve_module_10_32_neos.urdf");
    const { links, joints } = extractURDFBlocks(text);

    //Process list of "links" and "joints" into a tree of "objects" and "mates" tied together at the robot_root
    //     (Objects store a list of mates which hold the children they constrain. There are currently no checks for infinite loops (their children being the parents of mates that have their parents as children))
    var robot_root = xmlToRobotTree(links, joints);
    updateMeshPaths(robot_root, /^package:\/\/[^/]+\//, "./robot/"); //Update mesh paths to be from the "./robot/meshes" folder instead of a non-existent package
    updateMeshOrigins(robot_root, []);
    condenseRobotTree(robot_root);
    updateMeshOrigins(robot_root, []);
    console.log(robot_root.toString(false, true));

    var mesh_list = robot_root.get_meshes();
    for (const mesh_instance of mesh_list) {
        loader.load(mesh_instance.mesh_path, function (gltf) {
          const wrapper = new THREE.Group();
          wrapper.add(gltf.scene);

          wrapper.position.set(...mesh_instance.live_origin.slice(0, 3));
          wrapper.rotation.order = 'ZYX';
          wrapper.rotation.set(...mesh_instance.live_origin.slice(3, 6));

          wrapper.scale.set(...mesh_instance.scale);
          fullRobotMeshGroup.add(wrapper);
      }, undefined, function (error) {
          console.error(error);
      });
    }
    scene.add(fullRobotMeshGroup);

    statusText = document.getElementById('status-text');
    actionBtn = document.getElementById('action-btn');
    statusText.textContent = robot_root.name;
    actionBtn.addEventListener('click', () => {
        camera.position.set(0, 5, 5);
        camera.lookAt(0, 0, 0);
    });
}

function loop(time) {
    /*if (model1) {
        model1.rotation.x = time / 2000;
        model1.rotation.y = time / 1000;
    }*/
    controls.update();
    renderer.render(scene, camera);
}

init();
renderer.setAnimationLoop(loop);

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
