import { robot_mate } from './robot_mate.js';
import { getRelativeTransform } from './vector_math.js';
import * as THREE from 'three';

export class mesh_instance {
    constructor(origin, mesh, scale) {
        this.origin = origin;
        this.mesh_path = mesh;
        this.scale = scale;
        this.live_origin = origin;
    }

    toString() {
        return `Mesh ${this.mesh_path} at Origin xyz: ${this.live_origin.slice(0, 3)} rpy: ${this.live_origin.slice(3, 6)} and Scale: ${this.scale}`;
    }

    changePath(oldPath, newPath) {
        this.mesh_path = this.mesh_path.replace(oldPath, newPath);
    }

    transform(listTransforms, apply_to_true_origin = false) {
        const totalMatrix = new THREE.Matrix4();
        const stepMatrix = new THREE.Matrix4();
        var pos = new THREE.Vector3();
        var euler = new THREE.Euler();
        var quat = new THREE.Quaternion();
        var scale = new THREE.Vector3(1, 1, 1);

        for (const transform of [...listTransforms, this.origin]) {
            if (transform == this.origin && !apply_to_true_origin) {
                pos.setFromMatrixPosition(totalMatrix);

                const isAlreadyWorldBaked =
                    Math.abs(pos.x - this.origin[0]) < 1e-3 &&
                    Math.abs(pos.y - this.origin[1]) < 1e-3 &&
                    Math.abs(pos.z - this.origin[2]) < 1e-3;

                if (isAlreadyWorldBaked) {
                    this.live_origin = [...this.origin];
                    this.origin = [0,0,0,0,0,0];
                    return;
                }
            }
            if (transform != null) {
                pos.set(...transform.slice(0, 3));
                euler.set(...transform.slice(3, 6), 'ZYX');
                quat.setFromEuler(euler);

                stepMatrix.compose(pos, quat, scale);
                totalMatrix.multiply(stepMatrix);
            }
        }

        totalMatrix.decompose(pos, quat, scale);
        euler = new THREE.Euler().setFromQuaternion(quat, 'ZYX');

        if (apply_to_true_origin) {
            this.origin = [
                pos.x,
                pos.y,
                pos.z,
                euler.x,
                euler.y,
                euler.z
            ];
            return;
        }

        this.live_origin = [
            pos.x,
            pos.y,
            pos.z,
            euler.x,
            euler.y,
            euler.z
        ];
    }
}

export class robot_obj {
  /**
   * @param {string} name - The name of the object.
   * @param {number} mass - The mass of the object.
   * @param {[number, number, number, number, number, number]} origin - The origin of the object.
   * @param {mesh_instance} meshes - The meshes attached to the object.
   * @param {robot_mate[]} mates - The mates parented by the object.
   */
    constructor(name, mass, origin, meshes, mates = []) {
        this.name = name;
        this.mass = mass;
        this.origin = origin;
        this.meshes = meshes;
        this.mates = mates;
        this.position = origin;
        this.mate_map = new Map();
        this.mergedMesh = null;
    }

    toString(print_meshes = true, print_mates = true) {
        var return_string = `${this.name} (${this.mass})\n`
        if (this.origin != null) {
            return_string += `Origin xyz: ${this.origin.slice(0,3)} rpy: ${this.origin.slice(3,6)}\n`;
        }
        else {
            return_string += `Origin: ${this.origin}\n`;
        }
        if (print_meshes) {
            return_string += `Merged Mesh: \n${this.mergedMesh}\n`;
            return_string += "Meshes:\n";
            for (const mesh of this.meshes) {
                return_string += mesh.toString() + "\n";
            }
        }
        if (print_mates) {
            return_string += "Mates:\n";
            for (const mate of this.mates) {
                return_string += mate.toString(print_meshes, print_mates);
            }
        }
        return return_string;
    }

    get_meshes() {
        var mesh_list = [];
        for (const mate of this.mates) {
            mesh_list = [...mesh_list, ...mate.child_obj.get_meshes()];
        }
        if (this.mergedMesh != null) {
            return [this.mergedMesh, ...mesh_list];
        } else return [...this.meshes, ...mesh_list];
    }

    get_position(relative = null) {
        if (relative == null) {
            return this.position;
        }
        if (length(relative) == 6) {
            return getRelativeTransform(this.position, relative);
        }
        return null;
    }

    get_mates() {
        return this.mates;
    }

    buildMateMap(mate_map = this.mate_map) {

        for (const mate of this.mates) {
            mate_map.set(mate.name, mate);
            mate.child_obj.buildMateMap(mate_map);
        }
        //console.log(this.mate_map);
    }

    move(move_matrix) {
        for (const move_mate of move_matrix) {
            const mate = this.mate_map.get(move_mate[0])
            mate.origin[4] += move_mate[1];
        }
    }
}
