import * as THREE from "three";

/** Baked face lighting keeps the low-poly look cheap, including on mobile GPUs. */
export function applyPolygonStyle(root: THREE.Object3D, profile: "default" | "enemy" = "default"): void {
  const hostile = profile === "enemy";
  const meshes: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[] = [];
  root.traverse(object => {
    if (object instanceof THREE.Mesh && object.material instanceof THREE.MeshBasicMaterial && object.material.wireframe) {
      meshes.push(object as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>);
    }
  });
  const keyLight = new THREE.Vector3(-0.4, 0.85, 0.6).normalize();
  for (const mesh of meshes) {
    // Clone: several legs and armor plates share their original geometry.
    const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    geometry.computeVertexNormals();
    const position = geometry.getAttribute("position");
    const colors = new Float32Array(position.count * 3);
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < position.count; i += 3) {
      a.fromBufferAttribute(position, i);
      b.fromBufferAttribute(position, i + 1);
      c.fromBufferAttribute(position, i + 2);
      const normal = b.sub(a).cross(c.sub(a)).normalize();
      // Hostile hulls need a brighter fill than scenery: outlines alone read as wireframes.
      const light = (hostile ? 0.62 : 0.22) + Math.max(0, normal.dot(keyLight)) * (hostile ? 0.3 : 0.6) + (i % 9) * 0.012;
      for (let vertex = 0; vertex < 3; vertex += 1) colors.set([light * 0.88, light * 0.94, light], (i + vertex) * 3);
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    mesh.geometry = geometry;
    mesh.material.wireframe = false;
    mesh.material.vertexColors = true;
    // Neon enemy armor stays legible through distance fog, but still depth-tests normally.
    if (hostile) mesh.material.fog = false;
    mesh.material.polygonOffset = true;
    mesh.material.polygonOffsetFactor = 1;
    mesh.material.polygonOffsetUnits = 1;
    mesh.material.needsUpdate = true;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry, 24),
      new THREE.LineBasicMaterial({
        color: mesh.material.color.clone().multiplyScalar(hostile ? 0.85 : 1.35),
        transparent: true,
        opacity: hostile ? 0.24 : 0.7
      })
    );
    // Decorative edges must not change weapon/surface raycasts.
    edges.raycast = () => {};
    mesh.add(edges);
  }
}
