import * as THREE from 'three';


function loadGltfAsync(loader, url) {
    return new Promise((resolve, reject) => {
        loader.load(url, resolve, undefined, reject);
    });
}

function extractGltfPrimitives(gltfScene) {
    gltfScene.updateMatrixWorld(true);
    const primitives = [];
    gltfScene.traverse((child) => {
        if (!child.isMesh) return;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        materials.forEach((material, matIdx) => {
            primitives.push({
                key: `${child.uuid}:${matIdx}`,
                geometry: child.geometry,
                material,
                localMatrix: child.matrixWorld.clone(),
            });
        });
    });
    return primitives;
}


export async function buildInstancedMeshes(loader, meshMap, parentGroup) {
    const pathList = [...new Set(meshMap.map((m) => m.mesh_path))];
    const gltfPrimitivesByPath = new Map();

    await Promise.all(
        pathList.map(async (meshPath) => {
            const gltf = await loadGltfAsync(loader, meshPath);
            gltfPrimitivesByPath.set(meshPath.extractGltfPrimitives(gltf.scene));
        })
    );

    const groups = new Map();
    for (const mesh of meshMap) {
        const primitives = gltfPrimitivesByPath.get(mesh.mesh_path) ?? [];
        primitives.forEach((primitive, idx) => {
            const groupKey = `${mesh.mesh_path}::${idx}`;
            if (!groups.has(groupKey)) {
                groups.set(groupKey, { mesh, instances: [] });
            }
            groups.get(groupKey).instances.push(inst);
        });
    }

    const bindingsByInstance = new Map();
    const instancedMeshes = [];

    for (const { primitive, instances } of groups.values()) {
        const instancedMesh = new THREE.InstancedMesh(primitive.geometry, primitive.material, instances.length);
        instancedMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        instancedMesh.frustumCulled = false;
        //instancedMesh.castShadow = false;
        instancedMesh.receiveShadow = true;

        parentGroup.add(instancedMesh);
        instancedMeshes.push(instancedMesh);

        instances.forEach((inst, i) => {
            const list = bindingsByInstance.get(inst) ?? [];
            list.push({
                mesh: instancedMesh,
                index: i,
                localMatrix: primitive.localMatrix,
                last: new Float64Array(9),
            });
            bindingsByInstance.set(inst, list);
        });
    }

    return { bindingsByInstance, instancedMeshes };
}
