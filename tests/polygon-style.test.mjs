import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { applyPolygonStyle } from '../src/graphics/PolygonStyle.ts';
import { EnemyManager } from '../src/game/EnemyManager.ts';
import { StageManager } from '../src/game/StageManager.ts';

test('faceting shared armor preserves source geometry and excludes decorative edges from raycasts', () => {
  const geometry = new THREE.BoxGeometry(2, 2, 2);
  const material = new THREE.MeshBasicMaterial({ color: 0xff287e, wireframe: true });
  const root = new THREE.Group();
  const meshes = [new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material)];
  root.add(...meshes);
  applyPolygonStyle(root);
  assert.ok(geometry.index, 'shared source is not modified');
  for (const mesh of meshes) {
    assert.equal(mesh.material.wireframe, false);
    assert.equal(mesh.material.vertexColors, true);
    assert.equal(mesh.geometry.index, null);
    const colors = mesh.geometry.getAttribute('color');
    assert.equal(colors.count, mesh.geometry.getAttribute('position').count);
    assert.ok([...colors.array].every(value => Number.isFinite(value) && value > 0 && value <= 1));
    const hits = [];
    mesh.children[0].raycast(new THREE.Raycaster(), hits);
    assert.equal(hits.length, 0);
  }
  assert.notEqual(meshes[0].geometry, meshes[1].geometry);
  applyPolygonStyle(root);
  assert.equal(meshes[0].children.length, 1, 'styling is idempotent');
});

test('solid enemies still respond to scan and hit reactions in both quality modes', () => {
  for (const low of [false, true]) {
    const manager = new EnemyManager(new THREE.Scene(), low);
    manager.reset();
    for (const enemy of manager.enemies) {
      enemy.group.traverse(object => {
        if (object instanceof THREE.Mesh) {
          assert.equal(object.material.wireframe, false);
          assert.equal(object.material.fog, false, 'distance fog must not erase the solid hostile hull');
          const colors = object.geometry.getAttribute('color');
          assert.ok([...colors.array].every(value => value > 0.5), 'even unlit enemy faces retain a readable fill');
          const edges = object.children.find(child => child instanceof THREE.LineSegments);
          assert.ok(edges.material.opacity < 0.3, 'edges must not overpower the solid faces');
        }
      });
      enemy.scan();
      assert.equal(enemy.revealed, true);
      enemy.registerHit(new THREE.Vector3(1, 0, 0), 1);
      enemy.updateHitReaction(0.2);
      assert.equal(enemy.revealed, true);
      enemy.tickReveal(10);
      assert.equal(enemy.revealed, false);
    }
  }
});

test('neon scenery does not add traversal surfaces and all stage modes remain selectable', () => {
  for (const low of [false, true]) {
    const stage = new StageManager(new THREE.Scene(), low);
    const surfaces = stage.activateBuilding();
    assert.equal(surfaces.length, 6);
    assert.ok(surfaces.every(mesh => mesh.material.wireframe === false));
    stage.activateTunnel();
    assert.equal(stage.tunnelGroup.visible, true);
    assert.equal(stage.buildingGroup.visible, false);
  }
});
