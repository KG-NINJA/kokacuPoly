import * as THREE from "three";
import { GAME } from "../config/gameConfig";
import { COLORS } from "../config/graphicsConfig";
import { applyPolygonStyle } from "../graphics/PolygonStyle";

export class StageManager {
  readonly tunnelGroup = new THREE.Group();
  readonly buildingGroup = new THREE.Group();
  readonly buildingSurfaces: THREE.Mesh[] = [];
  readonly buildingStart = new THREE.Vector3(0, 3, 8);

  getBuildingStart(stage: 2 | 3 | 4): THREE.Vector3 {
    if (stage === 3) return new THREE.Vector3(-4, 3, 14);
    if (stage === 4) return new THREE.Vector3(4, 3, 14);
    return this.buildingStart.clone();
  }

  constructor(scene: THREE.Scene, lowPerformance: boolean) {
    this.createTunnel(lowPerformance);
    this.createBuildingComplex(lowPerformance);
    this.buildingGroup.visible = false;
    scene.add(this.tunnelGroup, this.buildingGroup);
  }

  activateTunnel(): void {
    this.tunnelGroup.visible = true;
    this.buildingGroup.visible = false;
  }

  activateBuilding(): THREE.Mesh[] {
    this.tunnelGroup.visible = false;
    this.buildingGroup.visible = true;
    this.buildingGroup.updateMatrixWorld(true);
    return this.buildingSurfaces;
  }

  private createTunnel(lowPerformance: boolean): void {
    const tunnelGeometry = new THREE.CylinderGeometry(
      GAME.tunnelRadius, GAME.tunnelRadius, GAME.tunnelLength, lowPerformance ? 12 : 24, 26, true
    );
    tunnelGeometry.rotateX(Math.PI / 2);
    const faces = tunnelGeometry.toNonIndexed();
    const faceColors = new Float32Array(faces.getAttribute("position").count * 3);
    const palette = [0x10132f, 0x1d123e, 0x162641, 0x291843];
    for (let face = 0; face < faceColors.length / 9; face += 1) {
      const color = new THREE.Color(palette[(face * 7 + Math.floor(face / 11)) % palette.length]!);
      for (let vertex = 0; vertex < 3; vertex += 1) color.toArray(faceColors, face * 9 + vertex * 3);
    }
    faces.setAttribute("color", new THREE.BufferAttribute(faceColors, 3));
    tunnelGeometry.dispose();
    const tunnel = new THREE.Mesh(faces, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
    tunnel.position.z = GAME.tunnelLength / 2;
    this.tunnelGroup.add(tunnel);

    const ringMaterial = new THREE.LineBasicMaterial({ color: COLORS.terrain, transparent: true, opacity: 0.5 });
    for (let z = 0; z <= GAME.tunnelLength; z += 10) {
      const points: THREE.Vector3[] = [];
      const segments = lowPerformance ? 12 : 24;
      for (let i = 0; i <= segments; i += 1) {
        const a = (i / segments) * Math.PI * 2;
        points.push(new THREE.Vector3(Math.cos(a) * GAME.tunnelRadius, Math.sin(a) * GAME.tunnelRadius, z));
      }
      this.tunnelGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), ringMaterial));
      if (z % 30 === 0) this.tunnelGroup.add(this.createGate(z, z % 60 === 0 ? COLORS.magenta : COLORS.terrain));
    }

    const railMaterial = new THREE.LineBasicMaterial({ color: COLORS.terrainDim, transparent: true, opacity: 0.5 });
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      this.tunnelGroup.add(new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(Math.cos(a) * GAME.tunnelRadius, Math.sin(a) * GAME.tunnelRadius, 0),
          new THREE.Vector3(Math.cos(a) * GAME.tunnelRadius, Math.sin(a) * GAME.tunnelRadius, GAME.tunnelLength)
        ]),
        railMaterial
      ));
    }

    this.createTunnelLights(lowPerformance);
    const obstacleMaterial = new THREE.MeshBasicMaterial({ color: COLORS.target, wireframe: true });
    for (const [theta, z] of [[-1.2, 45], [-2.2, 82], [0.2, 124], [2.4, 166]] as const) {
      const obstacle = new THREE.Mesh(new THREE.BoxGeometry(5, 1.4, 3, 4, 1, 2), obstacleMaterial);
      const radius = GAME.tunnelRadius - 0.7;
      obstacle.position.set(Math.cos(theta) * radius, Math.sin(theta) * radius, z);
      const inward = new THREE.Vector3(-Math.cos(theta), -Math.sin(theta), 0);
      obstacle.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), inward);
      this.tunnelGroup.add(obstacle);
    }
    applyPolygonStyle(this.tunnelGroup);
    this.tunnelGroup.add(this.createGate(3, COLORS.terrain), this.createGate(GAME.bossZ + 15, COLORS.target));
  }

  private createBuildingComplex(lowPerformance: boolean): void {
    const terrain = new THREE.MeshBasicMaterial({
      color: COLORS.terrainDim, wireframe: true, transparent: true, opacity: 0.62
    });
    const accent = new THREE.MeshBasicMaterial({
      color: COLORS.terrain, wireframe: true, transparent: true, opacity: 0.7
    });
    this.addSurfaceBox(new THREE.Vector3(36, 6, 176), new THREE.Vector3(0, 0, 82), terrain, lowPerformance);
    this.addSurfaceBox(new THREE.Vector3(14, 24, 34), new THREE.Vector3(-15, 12, 46), accent, lowPerformance);
    this.addSurfaceBox(new THREE.Vector3(16, 32, 38), new THREE.Vector3(14, 16, 91), terrain, lowPerformance);
    this.addSurfaceBox(new THREE.Vector3(26, 14, 28), new THREE.Vector3(-5, 7, 130), accent, lowPerformance);
    this.addSurfaceBox(new THREE.Vector3(34, 20, 24), new THREE.Vector3(0, 10, 161), terrain, lowPerformance);
    this.addSurfaceBox(new THREE.Vector3(10, 6, 42), new THREE.Vector3(0, 22, 91), accent, lowPerformance);

    const beaconMaterial = new THREE.LineBasicMaterial({ color: COLORS.target, transparent: true, opacity: 0.8 });
    for (let z = 12; z < 170; z += 16) {
      const geometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-18, 3.2, z), new THREE.Vector3(18, 3.2, z)
      ]);
      this.buildingGroup.add(new THREE.Line(geometry, beaconMaterial));
    }

    const goal = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(7, 1)),
      new THREE.LineBasicMaterial({ color: COLORS.target })
    );
    goal.position.set(0, 22, 164);
    this.buildingGroup.add(goal);
    this.createNeonCity(lowPerformance);
  }

  private createNeonCity(lowPerformance: boolean): void {
    // Distant scenery is decorative, never part of the traversable surfaces.
    const count = lowPerformance ? 20 : 44;
    const towers = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), count);
    const windows = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), count * 3);
    const transform = new THREE.Object3D();
    for (let i = 0; i < count; i += 1) {
      const side = i % 2 === 0 ? -1 : 1;
      const height = 14 + (i * 17 % 47);
      const x = side * (38 + i * 7 % 32);
      const z = Math.floor(i / 2) * 14 - 18;
      transform.position.set(x, height / 2 - 5, z);
      transform.scale.set(8 + i % 5, height, 8);
      transform.updateMatrix();
      towers.setMatrixAt(i, transform.matrix);
      towers.setColorAt(i, new THREE.Color(i % 3 === 0 ? 0x301747 : 0x13223b));
      for (let row = 0; row < 3; row += 1) {
        transform.position.set(x - side * (4.1 + i % 5 / 2), height * (0.25 + row * 0.22) - 5, z);
        transform.scale.set(0.08, 0.22, 6);
        transform.updateMatrix();
        windows.setMatrixAt(i * 3 + row, transform.matrix);
        windows.setColorAt(i * 3 + row, new THREE.Color(i % 2 ? COLORS.terrain : COLORS.magenta).multiplyScalar(1.5));
      }
    }
    this.buildingGroup.add(towers, windows);
    const grid = new THREE.GridHelper(210, lowPerformance ? 24 : 48, COLORS.magenta, 0x362454);
    grid.position.set(0, -5, 85);
    this.buildingGroup.add(grid);
    const moon = new THREE.Mesh(new THREE.IcosahedronGeometry(17, 0), new THREE.MeshBasicMaterial({ color: 0x843aaf, wireframe: true }));
    moon.position.set(-32, 65, 220);
    applyPolygonStyle(moon);
    const halo = new THREE.Mesh(new THREE.TorusGeometry(22, 0.16, 3, 32), new THREE.MeshBasicMaterial({ color: COLORS.magenta }));
    halo.position.copy(moon.position);
    halo.rotation.x = 0.45;
    this.buildingGroup.add(moon, halo);
    // Bright rooftop strips make the playable silhouettes legible against the skyline.
    this.buildingSurfaces.forEach((surface, index) => {
      surface.geometry.computeBoundingBox();
      const size = surface.geometry.boundingBox!.getSize(new THREE.Vector3());
      const strip = new THREE.Mesh(new THREE.BoxGeometry(size.x, 0.1, 0.16), new THREE.MeshBasicMaterial({ color: index % 2 ? COLORS.magenta : COLORS.terrain }));
      strip.position.set(0, size.y / 2 + 0.03, -size.z / 2);
      strip.raycast = () => {};
      surface.add(strip);
    });
  }

  private addSurfaceBox(size: THREE.Vector3, position: THREE.Vector3, material: THREE.MeshBasicMaterial, _lowPerformance: boolean): void {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(size.x, size.y, size.z),
      new THREE.MeshBasicMaterial({ color: size.y <= 6 ? 0x14213c : 0x38235b, wireframe: true })
    );
    applyPolygonStyle(mesh);
    const outline = mesh.children[0] as THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>;
    outline.material.color.copy(material.color);
    mesh.position.copy(position);
    this.buildingSurfaces.push(mesh);
    this.buildingGroup.add(mesh);
  }

  private createGate(z: number, color: number): THREE.Mesh {
    const geometry = new THREE.TorusGeometry(GAME.tunnelRadius - 0.3, 0.085, 3, 12);
    const gate = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6) }));
    gate.position.z = z;
    return gate;
  }

  private createTunnelLights(lowPerformance: boolean): void {
    const lanes = lowPerformance ? 8 : 12;
    const sections = 26;
    const lights = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.12, 0.06, 5.5),
      new THREE.MeshBasicMaterial({ toneMapped: false }), lanes * sections
    );
    const transform = new THREE.Object3D();
    for (let lane = 0; lane < lanes; lane += 1) {
      const angle = lane / lanes * Math.PI * 2;
      for (let section = 0; section < sections; section += 1) {
        const index = lane * sections + section;
        transform.position.set(Math.cos(angle) * (GAME.tunnelRadius - 0.12), Math.sin(angle) * (GAME.tunnelRadius - 0.12), section * 10 + 5);
        transform.rotation.z = angle - Math.PI / 2;
        transform.updateMatrix();
        lights.setMatrixAt(index, transform.matrix);
        lights.setColorAt(index, new THREE.Color(lane % 3 === 0 ? COLORS.magenta : COLORS.terrain).multiplyScalar(1.6));
      }
    }
    this.tunnelGroup.add(lights);
  }
}
