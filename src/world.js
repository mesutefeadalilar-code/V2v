import * as THREE from 'three';

const rand = (seed) => {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
};

const material = (color, roughness = 0.85) => new THREE.MeshStandardMaterial({ color, roughness });
const box = (w, h, d, mat, x, y, z, parent) => {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = h < 20;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

export function createWorld(scene) {
  const city = new THREE.Group();
  scene.add(city);
  const grass = material('#66816b');
  const asphalt = material('#343b40');
  const sidewalk = material('#a8a99d');
  const lane = material('#d8cda2');
  const buildingMats = ['#d3bda1', '#a8b8ba', '#d2d0c4', '#ba9b82', '#9dabb1', '#e0cfb0'].map((c) => material(c));
  const glassMats = ['#45626d', '#3e5962', '#526d73'].map((c) => material(c, 0.3));
  const roofMats = ['#b95e4f', '#596d74', '#86755e'].map((c) => material(c));
  const dark = material('#343b3c');
  const treeMaterials = [material('#365e4b'), material('#547553'), material('#78834e')];
  const windowPositions = glassMats.map(() => []);
  const windowGeometry = new THREE.BoxGeometry(0.6, 0.72, 0.035);
  const random = rand(80421);

  box(260, 1, 225, grass, 0, -0.55, 0, city);
  const waterMat = new THREE.MeshStandardMaterial({ color: '#347d8d', roughness: 0.25, metalness: 0.1 });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(340, 90), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(0, -0.25, -150);
  city.add(water);
  box(265, 0.3, 21, sidewalk, 0, -0.02, -103, city);
  box(265, 0.12, 4, material('#dfc69a'), 0, 0.08, -113, city);

  const roadLines = [];
  for (let x = -112; x <= 112; x += 28) roadLines.push({ x, z: 0, vertical: true });
  for (let z = -84; z <= 84; z += 28) roadLines.push({ x: 0, z, vertical: false });
  for (const road of roadLines) {
    if (road.vertical) {
      box(8.5, 0.13, 210, asphalt, road.x, 0.04, -3, city);
      box(0.13, 0.02, 198, lane, road.x, 0.12, -3, city);
      for (let z = -96; z < 94; z += 11) box(0.18, 0.025, 4, material('#8d9897'), road.x + 4.4, 0.13, z, city);
    } else {
      box(260, 0.13, 8.5, asphalt, 0, 0.04, road.z, city);
      box(258, 0.02, 0.13, lane, 0, 0.12, road.z, city);
      for (let x = -120; x < 120; x += 11) box(4, 0.025, 0.18, material('#8d9897'), x, 0.13, road.z + 4.4, city);
    }
  }

  const buildings = [];
  for (let ix = 0; ix < 8; ix++) {
    for (let iz = 0; iz < 6; iz++) {
      const centerX = -98 + ix * 28;
      const centerZ = -75 + iz * 28;
      const district = centerZ > 25 && centerX > -40 ? 'downtown' :
        centerZ < -30 && centerX < 0 ? 'industrial' :
        centerZ < 0 && centerX > 35 ? 'coastal' : 'residential';
      const isPark = (ix === 2 && iz === 3) || (ix === 6 && iz === 1);
      box(19, 0.28, 19, isPark ? grass : sidewalk, centerX, 0.08, centerZ, city);
      if (isPark) {
        for (let i = 0; i < 6; i++) {
          const tx = centerX + (random() - 0.5) * 13;
          const tz = centerZ + (random() - 0.5) * 13;
          box(0.35, 2.4, 0.35, dark, tx, 1.3, tz, city);
          const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.3 + random(), 1), treeMaterials[Math.floor(random() * 3)]);
          crown.position.set(tx, 3.2, tz);
          crown.castShadow = true;
          city.add(crown);
        }
        continue;
      }

      const count = district === 'downtown' ? 1 : (random() > 0.5 ? 2 : 1);
      for (let n = 0; n < count; n++) {
        const w = count === 1 ? 12 + random() * 4 : 7 + random() * 2;
        const d = count === 1 ? 12 + random() * 4 : 7 + random() * 2;
        const bx = centerX + (n ? (random() > 0.5 ? 4.6 : -4.6) : 0);
        const bz = centerZ + (count > 1 ? (n ? 3 : -3) : 0);
        const floors = district === 'downtown' ? 7 + Math.floor(random() * 15) : district === 'industrial' ? 1 : 2 + Math.floor(random() * 3);
        const height = district === 'industrial' ? 4 + random() * 2 : floors * (district === 'downtown' ? 1.6 : 1.25);
        const bodyMat = district === 'downtown' ? glassMats[Math.floor(random() * glassMats.length)] : buildingMats[Math.floor(random() * buildingMats.length)];
        const body = box(w, height, d, bodyMat, bx, height / 2 + 0.23, bz, city);
        buildings.push({ x: bx, z: bz, halfX: w / 2 + 0.45, halfZ: d / 2 + 0.45 });
        const roof = district === 'residential' ? roofMats[Math.floor(random() * roofMats.length)] : dark;
        box(w + 0.18, 0.25, d + 0.18, roof, bx, height + 0.35, bz, city);
        if (district !== 'industrial') {
          const rows = Math.max(1, Math.floor(height / 1.7));
          for (let row = 0; row < rows; row++) {
            for (let col = 0; col < Math.max(2, Math.floor(w / 1.7)); col++) {
              const wx = bx - w / 2 + 0.85 + col * ((w - 1.2) / Math.max(1, Math.floor(w / 1.7) - 1));
              const wy = 0.8 + row * 1.55;
              if (wy < height - 0.2) {
                windowPositions[(row + col) % glassMats.length].push([wx, wy, bz + d / 2 + 0.025]);
              }
            }
          }
        }
        if (n === 0 && district !== 'downtown') box(1.3, 1.9, 0.12, material('#745a48'), bx, 1.18, bz + d / 2 + 0.08, city);
        body.userData.district = district;
      }
      if (district === 'residential' || district === 'coastal') {
        const treeX = centerX + (random() > 0.5 ? 8.6 : -8.6);
        box(0.25, 1.8, 0.25, dark, treeX, 1, centerZ, city);
        const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 1), treeMaterials[Math.floor(random() * treeMaterials.length)]);
        crown.position.set(treeX, 2.3, centerZ);
        city.add(crown);
      }
    }
  }

  const instanceTransform = new THREE.Object3D();
  for (let index = 0; index < windowPositions.length; index++) {
    const positions = windowPositions[index];
    const windows = new THREE.InstancedMesh(windowGeometry, glassMats[index], positions.length);
    windows.receiveShadow = true;
    for (let i = 0; i < positions.length; i++) {
      instanceTransform.position.set(...positions[i]);
      instanceTransform.updateMatrix();
      windows.setMatrixAt(i, instanceTransform.matrix);
    }
    city.add(windows);
  }

  const lights = [];
  for (const road of roadLines) {
    for (let step = -3; step <= 3; step += 2) {
      const x = road.vertical ? road.x + 5.2 : step * 14;
      const z = road.vertical ? step * 14 : road.z + 5.2;
      box(0.13, 5.3, 0.13, dark, x, 2.7, z, city);
      box(0.9, 0.12, 0.3, material('#f4dfa5'), x, 5.2, z, city);
      const light = new THREE.PointLight('#f0d7a1', 0, 9);
      light.position.set(x, 5, z);
      city.add(light);
      lights.push(light);
    }
  }

  const traffic = [];
  const carColors = ['#c75d4d', '#315b6b', '#d4c9ac', '#363b40', '#ba9b56'];
  const makeVehicle = (color, scale = 1) => {
    const root = new THREE.Group();
    const paint = material(color, 0.42);
    box(1.8 * scale, 0.55 * scale, 3.5 * scale, paint, 0, 0.55 * scale, 0, root);
    box(1.4 * scale, 0.55 * scale, 1.65 * scale, glassMats[0], 0, 1.04 * scale, -0.15 * scale, root);
    for (const sx of [-0.85, 0.85]) for (const sz of [-1.12, 1.12]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34 * scale, 0.34 * scale, 0.18 * scale, 12), dark);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(sx * scale, 0.36 * scale, sz * scale);
      root.add(wheel);
    }
    return root;
  };
  for (let i = 0; i < 9; i++) {
    const x = -112 + (i % 5) * 28;
    const z = -92 + Math.floor(i / 5) * 35;
    const car = makeVehicle(carColors[i % carColors.length], 0.82);
    car.position.set(x, 0, z);
    car.rotation.y = Math.PI / 2;
    city.add(car);
    traffic.push({ mesh: car, axis: 'x', direction: i % 2 ? 1 : -1, speed: 5 + random() * 2, homeZ: z });
  }

  const pedestrians = [];
  const skinMats = ['#c89773', '#e1b695', '#825c49', '#d1a17f'].map((c) => material(c));
  const outfitMats = ['#31525c', '#9f5548', '#d3b986', '#465846', '#5b526d'].map((c) => material(c));
  for (let i = 0; i < 24; i++) {
    const person = new THREE.Group();
    const shirt = outfitMats[i % outfitMats.length];
    const skin = skinMats[i % skinMats.length];
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.28, 0.58, 3, 7), shirt);
    torso.position.y = 0.85;
    person.add(torso);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), skin);
    head.position.y = 1.45;
    person.add(head);
    const startX = -108 + random() * 216;
    const startZ = -96 + random() * 185;
    person.position.set(startX, 0.2, startZ);
    city.add(person);
    pedestrians.push({ mesh: person, targetX: startX + (random() - 0.5) * 14, targetZ: startZ + (random() - 0.5) * 14, speed: 0.45 + random() * 0.4, phase: random() * 8 });
  }

  const missionMarker = new THREE.Group();
  missionMarker.position.set(-84, 0, -56);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.09, 8, 32), material('#ff715b', 0.35));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.18;
  missionMarker.add(ring);
  const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 8), material('#ff715b'));
  beacon.position.y = 1.35;
  missionMarker.add(beacon);
  city.add(missionMarker);

  const shopMarker = new THREE.Group();
  shopMarker.position.set(84, 0, -10);
  const shopBase = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.14, 20), material('#e6c77e'));
  shopBase.position.y = 0.12;
  shopMarker.add(shopBase);
  const shopIcon = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.2, 0.34), material('#e6c77e'));
  shopIcon.position.y = 0.8;
  shopMarker.add(shopIcon);
  city.add(shopMarker);

  const props = { traffic, pedestrians, missionMarker, shopMarker, lights, buildings, playerVehicle: null };
  return {
    group: city,
    props,
    vehicleFactory: (color) => makeVehicle(color, 1),
    update(delta, elapsed, night) {
      for (const car of traffic) {
        car.mesh.position.x += car.direction * car.speed * delta;
        car.mesh.position.z = car.homeZ + Math.sin(elapsed * 0.8 + car.homeZ) * 0.15;
        if (car.mesh.position.x > 124) car.mesh.position.x = -124;
        if (car.mesh.position.x < -124) car.mesh.position.x = 124;
      }
      for (const person of pedestrians) {
        const dx = person.targetX - person.mesh.position.x;
        const dz = person.targetZ - person.mesh.position.z;
        const distance = Math.hypot(dx, dz);
        if (distance < 0.8 || Math.abs(person.targetX) > 115 || Math.abs(person.targetZ) > 98) {
          person.targetX = THREE.MathUtils.clamp(person.mesh.position.x + (random() - 0.5) * 18, -112, 112);
          person.targetZ = THREE.MathUtils.clamp(person.mesh.position.z + (random() - 0.5) * 16, -95, 92);
        } else {
          person.mesh.position.x += (dx / distance) * person.speed * delta;
          person.mesh.position.z += (dz / distance) * person.speed * delta;
          person.mesh.rotation.y = Math.atan2(dx, dz);
        }
        person.phase += delta * 7;
        person.mesh.children[0].scale.x = 1 + Math.sin(person.phase) * 0.035;
      }
      const pulse = 1 + Math.sin(elapsed * 2.4) * 0.12;
      missionMarker.scale.setScalar(pulse);
      missionMarker.rotation.y += delta * 0.35;
      shopMarker.rotation.y += delta * 0.5;
      for (const light of lights) light.intensity = night ? 1.6 : 0;
    },
    isBlocked(x, z, radius = 0.6) {
      return buildings.some((building) =>
        Math.abs(x - building.x) < building.halfX + radius &&
        Math.abs(z - building.z) < building.halfZ + radius
      );
    }
  };
}

export function createVehicle(scene, factory, position, color = '#d5a25f') {
  const vehicle = factory(color);
  vehicle.position.copy(position);
  scene.add(vehicle);
  return vehicle;
}
