import { getTypeFromLength } from "three/src/nodes/core/NodeUtils.js";
import { getNestedAttribute } from "./URDFparser";
import { mate_type, robot_mate } from "./robot_mate";
import { robot_obj, mesh_instance } from "./robot_obj";


function jointToMate(joint, links) {
    const parent_link = links.find(el => el.getAttribute('name') === getNestedAttribute(joint, "link", ["parent"]));
    const child_link = links.find(el => el.getAttribute('name') === getNestedAttribute(joint, "link", ["child"]));

    var limit = null;
    if (getNestedAttribute(joint, "effort", ["limit"]) != null) {
        limit = [
            getNestedAttribute(joint, "effort", ["limit"]), //effort
            getNestedAttribute(joint, "velocity", ["limit"]), //velocity
            getNestedAttribute(joint, "lower", ["limit"]), //lower bound
            getNestedAttribute(joint, "upper", ["limit"]) //upper bound
        ].map(Number);
    }
    const origin = [
        ...getNestedAttribute(joint, "xyz", ["origin"]).trim().split(/\s+/).map(Number),
        ...getNestedAttribute(joint, "rpy", ["origin"]).trim().split(/\s+/).map(Number)
    ]
    const mate = new robot_mate(
        joint.getAttribute('name'), //name
        joint.getAttribute('type'), //type
        origin, //origin
        getNestedAttribute(joint, "xyz", ["axis"]).trim().split(/\s+/).map(Number), //axis
        parent_link, //parent
        child_link, //child
        limit //limit data
    )
    return mate;
}



function linkToObj(link, mates) {
    var mates_list = [];
    for (const mate of mates) {
        if (mate.parent == link) {
            mates_list.push(mate);
      }
    }
    var mesh_list = [];
    for (const mesh of link.querySelectorAll('visual')) {
        const origin = [
            ...getNestedAttribute(mesh, "xyz", ["origin"]).trim().split(/\s+/).map(Number),
            ...getNestedAttribute(mesh, "rpy", ["origin"]).trim().split(/\s+/).map(Number)
        ]
        mesh_list.push(new mesh_instance(
            origin, //origin
            getNestedAttribute(mesh, "filename", ["geometry", "mesh"]), //mesh filepath
            getNestedAttribute(mesh, "scale", ["geometry", "mesh"]).trim().split(/\s+/).map(Number) //mesh scale
        ))
    }
    var origin = null;
    if (getNestedAttribute(link, "xyz", ["inertial", "origin"]) != null) {
      origin = [
          ...getNestedAttribute(link, "xyz", ["inertial", "origin"]).trim().split(/\s+/).map(Number),
          ...getNestedAttribute(link, "rpy", ["inertial", "origin"]).trim().split(/\s+/).map(Number)
      ]
    }


    const obj = new robot_obj(
        link.getAttribute("name"), //name
        Number(getNestedAttribute(link, "value", ["inertial", "mass"])), //mass
        origin, //origin
        mesh_list, //meshes
        mates_list //mates
    )

    return obj;
}



export function xmlToRobotTree(links, joints) {
    var root = null;
    var mates = [];
    var objects = [];
    for (const joint of joints) {
        mates.push(jointToMate(joint, links));
    }
    for (const link of links) {
        objects.push(linkToObj(link, mates));
    }

    for (const mate of mates) {
        for (const object of objects) {
            if (mate.child.getAttribute("name") == object.name) {
                mate.set_child_obj(object);
            }

            if (object.name == "root" && root == null) {
                root = object;
            }
        }
    }
    root.origin = [0, 0, 0, 0, 0, 0];
    return root;
}

export function condenseRobotTree(root) {
    if (root.mates.length > 0) {
        const originalMates = [...root.mates];
        for (const mate of originalMates) {
            condenseRobotTree(mate.child_obj);
            if (mate.type == mate_type.FIXED) {
                for (const mesh of mate.child_obj.meshes) {
                    mesh.transform([mate.origin], true);
                    root.meshes.push(mesh);
                }
                for (const child_mate of mate.child_obj.mates) {
                    child_mate.transform([mate.origin]);
                    root.mates.push(child_mate);
                }
                root.mates = root.mates.filter(item => item !== mate);

            }
        }
    }
}

export function updateMeshPaths(root, oldPath, newPath) {
    if (root.mates.length > 0) {
        for (const mate of root.mates) {
            updateMeshPaths(mate.child_obj, oldPath, newPath);
        }
    }
    for (const mesh of root.meshes) {
        mesh.changePath(oldPath, newPath);
  }
}

export function updateMeshOrigins(root, listTransforms) {
    if (root.mates.length > 0) {
        for (const mate of root.mates) {
            updateMeshOrigins(mate.child_obj, [...listTransforms, mate.origin]);
        }
    }
    if (root.name != "root") {
        for (const mesh of root.meshes) {
            mesh.transform([...listTransforms]);
        }
  }
}
