import { robot_obj } from './robot_obj.js';
import * as THREE from 'three';

export const mate_type = Object.freeze({
    FIXED: 'fixed',
    CONTINUOUS: 'continuous',
    PRISMATIC: 'prismatic'
})

export class robot_mate {
    child_obj = null; //The actual child object the mate applies to
  /**
   * @param {string} name - The name of the mate.
   * @param {mate_type} type - The type of mate.
   * @param {number[]} origin - The origin of the mate.
   * @param {number[]} axis - The relative axis the mate applies in.
   * @param {any} parent - The owner of the mate.
   * @param {robot_obj} child - The child object(s) constrained to the mate owner by the mate.
   * @param {any} limit - The limitation of the mate.
   */
    constructor(name, type, origin, axis, parent, child, limit = null) {
        this.name = name;
        this.type = type;
        this.origin = origin;
        this.axis = axis;
        this.parent = parent;
        this.child = child;
        this.limit = limit;
    }

    toString(print_meshes = true, print_mates = true) {
        var return_string = `Mate: ${this.name} Type: ${this.type} \nOrigin xyz: ${this.origin.slice(0, 3)} rpy: ${this.origin.slice(3, 6)}\n`;
        return_string += `Axis: ${this.axis} \nChild Object: ${this.child_obj.toString(print_meshes, print_mates)}\nLimit: ${this.limit}`;
        return return_string;
    }

  /**
    * @param {number[]} motion - The requested change in position of the child object.
    */
      check_motion(motion) {
        //to be implemented
      }

    get_child_position(relative) {
        return this.child.get_position(relative);
    }

    set_child_obj(child_obj) {
        this.child_obj = child_obj;
    }

    get_child_obj() {
        return this.child_obj;
    }

    transform(listTransforms) {
        const totalMatrix = new THREE.Matrix4();
        const stepMatrix = new THREE.Matrix4();
        var pos = new THREE.Vector3();
        var euler = new THREE.Euler();
        var quat = new THREE.Quaternion();
        var scale = new THREE.Vector3(1, 1, 1);

        for (const transform of [...listTransforms, this.origin]) {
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

        this.origin = [
            pos.x,
            pos.y,
            pos.z,
            euler.x,
            euler.y,
            euler.z
        ];
    }

}
















// mates is a list of robot_mate objects
function construct_tree(objects_list, mates_list) {
    temp_list = structuredClone(mates_list);
    while (length(temp_list) > 0) {
        curr_mate = temp_list.pop();
        for (const object in objects_list) {
            if (object.name == curr_mate.parent) {
                object.mates.push(curr_mate);
            }

            if (object.name == curr_mate.child) {
                curr_mate.child
            }
        }
    }



    for (const mate in mates_list) {
        if (mate.parent == parent) {
            if (mate.type == mate_type.FIXED || mate.type == mate_type.FASTENED) {

            }
            parent.mates.push(mate);
        }
        construct_tree(mate.child, mates_list);
  }
}

function condense_tree(parent, mates_list) {
    for (const mate in mates_list) {

  }
}
