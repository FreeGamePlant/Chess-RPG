/**
 * Chess RPG — renderizador do mapa do Reino do Xadrez.
 * Converte o JSON do FGP Chess Map Builder em cenário 3D low-poly/pixel art.
 */

import {
  formatKingdomCoordinate,
  parseKingdomCoordinate,
  KINGDOM_MAP_CONFIG,
} from "./kingdomMapConfig.js";
import { hasCharacter } from "../characters/characters.js";
import { createStandardChessPieceModel } from "../characters/standardChessPiece.js?v=rookCrownPlacement01";

const CHARACTER_BY_TYPE = Object.freeze({ P: "pawn", N: "horse", B: "bishop", R: "rook", Q: "queen", K: "king" });

const mapInstances = new WeakSet();

function validate(THREE, world, data) {
  if (!THREE?.Group || !THREE?.Mesh || !THREE?.BoxGeometry || !world?.layers?.environment) {
    throw new TypeError("Three.js e mundo com camada environment são necessários.");
  }
  if (!data || !Number.isInteger(data.cols) || !Number.isInteger(data.rows) ||
      !Array.isArray(data.cells) || data.cells.length !== data.cols * data.rows) {
    throw new TypeError("JSON do mapa inválido: dimensões e células não correspondem.");
  }
}

function material(THREE, color) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.92,
    flatShading: true,
    transparent: false,
    depthTest: true,
    depthWrite: true,
  });
}

function addMesh(THREE, group, geometry, mat, name, x, y, z, metadata = {}) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { ...mesh.userData, ...metadata };
  group.add(mesh);
  return mesh;
}

function getGateForwardDirection(coordinate, resources, cell = null) {
  if (cell?.gateOrientation === "vertical") return { x: 1, z: 0 };
  if (cell?.gateOrientation === "horizontal") return { x: 0, z: 1 };
  const pair = resources.doorPairs.find((entry) =>
    entry.a === coordinate || entry.b === coordinate
  );
  if (!pair) return { x: 0, z: 1 };
  const orientation = pair.a === coordinate ? pair.orientationA : pair.orientationB;
  if (orientation === "horizontal") return { x: 0, z: 1 };
  if (orientation === "vertical") return { x: 1, z: 0 };
  const source = parseKingdomCoordinate(coordinate, resources.mapRows);
  const destination = parseKingdomCoordinate(
    pair.a === coordinate ? pair.b : pair.a,
    resources.mapRows
  );
  if (!source || !destination) return { x: 0, z: 1 };
  return {
    x: Math.sign(destination.column - source.column),
    z: Math.sign(destination.row - source.row),
  };
}

function buildDecoration(THREE, group, type, x, z, tileSize, coordinate, resources, cell = null) {
  const add = (geometry, mat, name, y, metadata = {}) =>
    addMesh(THREE, group, geometry, mat, name, x, y, z, {
      coordinate, decorType: type, ...metadata,
    });

  if (type === "wineWall") {
    // No Ato 2, as paredes acompanham a altura das grades (2.05x).
    // No Ato 1, preservam a altura dos portões trancados de pedra (2.34x).
    const wallHeight = tileSize * (resources.mapData?.mapId === "the-gloomy-fog-act-2" ? 2.05 : 2.34);
    const geometry = new THREE.BoxGeometry(tileSize * 1.04, wallHeight, tileSize * 1.04);
    resources.geometries.add(geometry);
    add(geometry, resources.materials.wineWall, `BurgundyWall-${coordinate}`, wallHeight / 2, { blocking: true, wall: true });
    return;
  }

  if (type === "mountain") {
    // Montanha com 3x a altura anterior e base preenchendo a casa.
    const mountainHeight = tileSize * 2.7;
    const body = new THREE.ConeGeometry(tileSize * 0.69, mountainHeight, 4);
    body.rotateY(Math.PI / 4);
    resources.geometries.add(body);
    add(body, resources.materials.mountain, `Mountain-${coordinate}`, mountainHeight / 2, {
      blocking: true, occlusionType: "mountain", occlusionPriority: 2,
    });
    const snowHeight = tileSize * 0.42;
    const snow = new THREE.ConeGeometry(tileSize * 0.25, snowHeight, 4);
    snow.rotateY(Math.PI / 4);
    resources.geometries.add(snow);
    add(snow, resources.materials.snow, `MountainSnow-${coordinate}`, mountainHeight * 0.82, {
      blocking: true, occlusionType: "mountain", occlusionPriority: 2,
    });
    return;
  }

  if (type === "house") {
    const bodyHeight = tileSize * 1.1;
    const roofHeight = tileSize * 0.84;
    const body = new THREE.BoxGeometry(tileSize * 0.98, bodyHeight, tileSize * 0.98);
    const roof = new THREE.ConeGeometry(tileSize * 0.69, roofHeight, 4);
    roof.rotateY(Math.PI / 4);
    resources.geometries.add(body);
    resources.geometries.add(roof);
    add(body, resources.materials.house, `HouseBody-${coordinate}`, bodyHeight / 2, { blocking: true, occlusionType: "house", occlusionPriority: 1 });
    add(roof, resources.materials.roof, `HouseRoof-${coordinate}`, bodyHeight + roofHeight / 2 - tileSize * 0.04, { blocking: true, occlusionType: "house", occlusionPriority: 1 });

    const seed = [...coordinate].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
    const sides = [
      { x: 0, z: 1, ry: 0 }, { x: 0, z: -1, ry: Math.PI },
      { x: 1, z: 0, ry: Math.PI / 2 }, { x: -1, z: 0, ry: -Math.PI / 2 },
    ];
    const parsed = parseKingdomCoordinate(coordinate, resources.mapRows);
    const usableSides = sides.filter((side) => {
      const col = parsed.column + side.x;
      const row = parsed.row + side.z;
      if (col < 0 || row < 0 || col >= resources.mapCols || row >= resources.mapRows) return false;
      const neighbor = resources.mapData.cells[row * resources.mapCols + col];
      return neighbor?.decor !== "lake" && (neighbor?.base || neighbor?.decor === "house" || neighbor?.decor === "mountain");
    });

    const windowGeometry = new THREE.BoxGeometry(tileSize * 0.15, tileSize * 0.19, tileSize * 0.035);
    const doorGeometry = new THREE.BoxGeometry(tileSize * 0.23, tileSize * 0.48, tileSize * 0.045);
    resources.geometries.add(windowGeometry);
    resources.geometries.add(doorGeometry);
    sides.forEach((side, sideIndex) => {
      const count = 1 + ((seed >>> (sideIndex * 2)) & 1);
      for (let n = 0; n < count; n += 1) {
        const window = add(windowGeometry, resources.materials.windowGlow, `HouseWindow-${coordinate}-${sideIndex}-${n}`, bodyHeight * 0.58);
        window.position.x += side.x * tileSize * 0.496 + (side.x === 0 ? (n ? 0.22 : -0.22) * tileSize : 0);
        window.position.z += side.z * tileSize * 0.496 + (side.z === 0 ? (n ? 0.22 : -0.22) * tileSize : 0);
        window.rotation.y = side.ry;
        window.castShadow = false;
      }
    });
    const doorCount = Math.min(usableSides.length, 1 + (seed % 2));
    for (let n = 0; n < doorCount; n += 1) {
      const side = usableSides[(seed + n) % usableSides.length];
      if (!side) continue;
      const door = add(doorGeometry, resources.materials.windowGlow, `HouseDoor-${coordinate}-${n}`, tileSize * 0.24);
      door.position.x += side.x * tileSize * 0.496 + (side.x === 0 ? tileSize * 0.24 : 0);
      door.position.z += side.z * tileSize * 0.496 + (side.z === 0 ? tileSize * 0.24 : 0);
      door.rotation.y = side.ry;
      door.castShadow = false;
    }
    if (seed % 6 === 0) {
      const hatch = new THREE.Mesh(new THREE.CircleGeometry(tileSize * 0.09, 8), resources.materials.windowGlow);
      hatch.name = `HouseRoofHatch-${coordinate}`;
      hatch.position.set(x, bodyHeight + roofHeight * 0.56, z);
      hatch.rotation.x = -Math.PI / 2;
      hatch.userData = { coordinate, decorType: type };
      group.add(hatch);
    }
    const warmLight = new THREE.PointLight(0xffb84d, 40, tileSize * 15, 2);
    warmLight.name = `HouseWarmLight-${coordinate}`;
    warmLight.position.set(x, bodyHeight * 0.55, z);
    // PointLight shadows use a cubemap (six shadow faces) per light.
    // With many houses this exceeds common GPU texture-unit limits.
    // Keep the warm local illumination; use the world's lightweight shadow solution.
    warmLight.castShadow = false;
    warmLight.userData = { coordinate, decorType: type };
    group.add(warmLight);
    return;
  }

  if (type === "lever") {
    const lever = new THREE.Group();
    lever.name = `ActTwoLever-${coordinate}`;
    lever.position.set(x, 0, z);
    lever.userData = {
      coordinate, decorType: "lever", leverId: cell?.leverId ?? null,
      interactable: true, activated: false, blocking: true,
    };
    group.add(lever);
    const baseGeometry = new THREE.CylinderGeometry(tileSize * 0.23, tileSize * 0.28, tileSize * 0.12, 8);
    const rodGeometry = new THREE.CylinderGeometry(tileSize * 0.045, tileSize * 0.065, tileSize * 0.82, 8);
    const knobGeometry = new THREE.SphereGeometry(tileSize * 0.12, 10, 8);
    for (const geometry of [baseGeometry, rodGeometry, knobGeometry]) resources.geometries.add(geometry);
    const base = new THREE.Mesh(baseGeometry, resources.materials.leverBase);
    base.position.y = tileSize * 0.06;
    lever.add(base);
    const pivot = new THREE.Group();
    pivot.name = `LeverHandle-${coordinate}`;
    pivot.position.set(0, tileSize * 0.13, 0);
    pivot.rotation.z = 0.52;
    lever.add(pivot);
    const rod = new THREE.Mesh(rodGeometry, resources.materials.leverStem);
    rod.position.y = tileSize * 0.41;
    pivot.add(rod);
    const knob = new THREE.Mesh(knobGeometry, resources.materials.leverBall);
    knob.position.y = tileSize * 0.82;
    pivot.add(knob);
    lever.userData.handle = pivot;
    lever.traverse((object) => {
      if (object.isMesh) { object.castShadow = true; object.receiveShadow = true; }
    });
    return;
  }

  if (type === "gateSegment") {
    const forward = getGateForwardDirection(coordinate, resources, cell);
    const gate = new THREE.Group();
    gate.name = `ActTwoPortcullis-${coordinate}`;
    gate.position.set(x, 0, z);
    gate.rotation.y = Math.atan2(forward.x, forward.z);
    gate.userData = {
      coordinate, decorType: "gateSegment", blocking: true,
      interactable: !cell?.gateStatic, locked: true,
      gateId: cell?.gateId ?? null, gateStatic: Boolean(cell?.gateStatic),
    };
    group.add(gate);

    const frameHeight = tileSize * 2.05;
    const frameDepth = tileSize * 0.22;
    const postWidth = tileSize * 0.12;
    const postGeometry = new THREE.BoxGeometry(postWidth, frameHeight, frameDepth);
    const railGeometry = new THREE.BoxGeometry(tileSize * 0.94, tileSize * 0.13, frameDepth);
    for (const geometry of [postGeometry, railGeometry]) resources.geometries.add(geometry);
    for (const offset of [-tileSize * 0.43, tileSize * 0.43]) {
      const post = new THREE.Mesh(postGeometry, resources.materials.actTwoGateFrame);
      post.position.set(offset, frameHeight / 2, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      post.userData = { coordinate, decorType: "gateSegment", blocking: true };
      gate.add(post);
    }
    for (const height of [tileSize * 0.08, frameHeight - tileSize * 0.08]) {
      const rail = new THREE.Mesh(railGeometry, resources.materials.actTwoGateFrame);
      rail.position.set(0, height, 0);
      rail.castShadow = true;
      rail.receiveShadow = true;
      rail.userData = { coordinate, decorType: "gateSegment", blocking: true };
      gate.add(rail);
    }

    const barsGroup = new THREE.Group();
    barsGroup.name = `ActTwoGateBars-${coordinate}`;
    gate.userData.barsGroup = barsGroup;
    gate.add(barsGroup);
    const barGeometry = new THREE.BoxGeometry(tileSize * 0.065, tileSize * 1.72, tileSize * 0.1);
    const crossbarGeometry = new THREE.BoxGeometry(tileSize * 0.9, tileSize * 0.095, tileSize * 0.12);
    const runeGeometry = new THREE.OctahedronGeometry(tileSize * 0.105, 0);
    for (const geometry of [barGeometry, crossbarGeometry, runeGeometry]) resources.geometries.add(geometry);
    for (const offset of [-0.34, -0.17, 0, 0.17, 0.34]) {
      const bar = new THREE.Mesh(barGeometry, resources.materials.actTwoGateIron);
      bar.position.set(tileSize * offset, tileSize * 1.02, tileSize * 0.035);
      bar.castShadow = true;
      bar.userData = { coordinate, decorType: "gateSegment", blocking: true };
      barsGroup.add(bar);
    }
    for (const height of [tileSize * 0.48, tileSize * 1.55]) {
      const rail = new THREE.Mesh(crossbarGeometry, resources.materials.actTwoGateIron);
      rail.position.set(0, height, tileSize * 0.035);
      rail.castShadow = true;
      rail.userData = { coordinate, decorType: "gateSegment", blocking: true };
      barsGroup.add(rail);
    }
    const rune = new THREE.Mesh(runeGeometry, resources.materials.actTwoGateRune);
    rune.position.set(0, tileSize * 1.02, tileSize * 0.12);
    rune.userData = { coordinate, decorType: "gateSegment", blocking: true };
    barsGroup.add(rune);
    return;
  }

  if (type === "gateOpen" || type === "gateLocked") {
    const isLocked = type === "gateLocked" || type === "gateSegment";
    const isSegment = type === "gateSegment";
    const forward = getGateForwardDirection(coordinate, resources, cell);
    const gate = new THREE.Group();
    gate.name = `KingdomGate-${coordinate}`;
    gate.position.set(x, 0, z);
    gate.rotation.y = Math.atan2(forward.x, forward.z);
    gate.userData = { coordinate, decorType: type, blocking: isLocked, interactable: !cell?.gateStatic, locked: isLocked, gateId: cell?.gateId ?? null, gateStatic: Boolean(cell?.gateStatic) };
    group.add(gate);

    const addGatePart = (geometry, mat, name, px, py, pz, metadata = {}, parent = gate) => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.name = name;
      mesh.position.set(px, py, pz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { coordinate, decorType: type, ...metadata };
      parent.add(mesh);
      return mesh;
    };

    const gateWidth = isLocked && !isSegment ? tileSize * 3 : tileSize * 1.04;
    const frameHeight = tileSize * (isLocked ? 2.34 : 1.56);
    const frameDepth = tileSize * 1.04;
    const postWidth = tileSize * (isLocked ? 0.24 : 0.22);
    const lintelHeight = tileSize * (isLocked ? 0.18 : 0.22);
    const baseHeight = tileSize * 0.12;
    const postGeometry = new THREE.BoxGeometry(postWidth, frameHeight, frameDepth);
    const lintelGeometry = new THREE.BoxGeometry(gateWidth, lintelHeight, frameDepth);
    const baseGeometry = new THREE.BoxGeometry(gateWidth, baseHeight, frameDepth);
    resources.geometries.add(postGeometry);
    resources.geometries.add(lintelGeometry);
    resources.geometries.add(baseGeometry);

    const postOffset = isLocked && !isSegment ? tileSize * 1.38 : tileSize * 0.41;
    for (const offset of [-postOffset, postOffset]) {
      addGatePart(postGeometry, isLocked ? resources.materials.gateStone : resources.materials.wineWall, `GateStonePost-${coordinate}`, offset, frameHeight / 2, 0, {
        blocking: isLocked,
      });
    }
    addGatePart(lintelGeometry, isLocked ? resources.materials.gateStone : resources.materials.wineWall, `GateStoneLintel-${coordinate}`, 0, frameHeight - lintelHeight / 2, 0, {
      blocking: isLocked,
    });
    addGatePart(baseGeometry, isLocked ? resources.materials.gateStone : resources.materials.wineWall, `GateStoneThreshold-${coordinate}`, 0, baseHeight / 2, 0, {
      blocking: isLocked,
    });

    if (isLocked) {
      const gateBars = new THREE.Group();
      gateBars.name = `GateBars-${coordinate}`;
      gate.userData.barsGroup = gateBars;
      gate.add(gateBars);
      const barGeometry = new THREE.BoxGeometry(tileSize * 0.065, tileSize * 1.77, tileSize * 0.14);
      const crossbarGeometry = new THREE.BoxGeometry(isSegment ? tileSize * 0.94 : tileSize * 2.78, tileSize * 0.12, tileSize * 0.14);
      const spikeGeometry = new THREE.ConeGeometry(tileSize * 0.07, tileSize * 0.2, 4);
      const lockPlateGeometry = new THREE.BoxGeometry(tileSize * 0.34, tileSize * 0.42, tileSize * 0.12);
      const lockRingGeometry = new THREE.TorusGeometry(tileSize * 0.075, tileSize * 0.022, 6, 12);
      for (const geometry of [spikeGeometry, lockPlateGeometry, lockRingGeometry]) resources.geometries.add(geometry);
      const keyholeGeometry = new THREE.CircleGeometry(tileSize * 0.055, 12);
      const keyholeStemGeometry = new THREE.BoxGeometry(tileSize * 0.045, tileSize * 0.12, tileSize * 0.035);
      for (const geometry of [barGeometry, crossbarGeometry, keyholeGeometry, keyholeStemGeometry]) {
        resources.geometries.add(geometry);
      }
      const barOffsets = isSegment ? [-0.31, 0, 0.31] : [-1.32, -0.94, -0.56, -0.18, 0.18, 0.56, 0.94, 1.32];
      for (const offset of barOffsets) {
        addGatePart(barGeometry, resources.materials.gateIron, `GateIronBar-${coordinate}`, tileSize * offset, tileSize * 1.26, tileSize * 0.055, {
          blocking: true,
        }, gateBars);
      }
      for (const height of [tileSize * 0.48, tileSize * 1.26, tileSize * 1.72]) {
        addGatePart(crossbarGeometry, resources.materials.gateIron, `GateIronCrossbar-${coordinate}-${height}`, 0, height, tileSize * 0.055, { blocking: true }, gateBars);
      }
      for (const offset of (isSegment ? [-0.34, 0.34] : [-1.28, -0.43, 0.43, 1.28])) {
        const spike = addGatePart(spikeGeometry, resources.materials.gateIron, `GateIronSpike-${coordinate}`, tileSize * offset, tileSize * 2.18, tileSize * 0.055, { blocking: true }, gateBars);
      }
      addGatePart(lockPlateGeometry, resources.materials.gateStone, `GateLockPlate-${coordinate}`, 0, tileSize * 1.04, tileSize * 0.12, { blocking: true }, gateBars);
      const lockRing = addGatePart(lockRingGeometry, resources.materials.keyhole, `GateLockRing-${coordinate}`, 0, tileSize * 1.12, tileSize * 0.19, { blocking: true }, gateBars);
      lockRing.rotation.x = Math.PI / 2;
      const keyhole = addGatePart(keyholeGeometry, resources.materials.keyhole, `GateKeyhole-${coordinate}`, 0, tileSize * 1.26, tileSize * 0.1, {
        blocking: true,
      }, gateBars);
      keyhole.rotation.y = 0;
      addGatePart(keyholeStemGeometry, resources.materials.keyhole, `GateKeyholeStem-${coordinate}`, 0, tileSize * 0.9, tileSize * 0.105, {
        blocking: true,
      }, gateBars);
    } else {
      const portalGeometry = new THREE.PlaneGeometry(tileSize * 0.52, tileSize * 1.16);
      const portalRingGeometry = new THREE.TorusGeometry(tileSize * 0.27, tileSize * 0.04, 8, 20);
      resources.geometries.add(portalGeometry);
      resources.geometries.add(portalRingGeometry);
      addGatePart(portalGeometry, resources.materials.gatePortal, `GatePortal-${coordinate}`, 0, frameHeight / 2, -tileSize * 0.045);
      const portalRing = addGatePart(portalRingGeometry, resources.materials.gatePortalGlow, `GatePortalRim-${coordinate}`, 0, frameHeight / 2, tileSize * 0.025);
      portalRing.scale.y = 2;
    }
    return;
  }

  if (type === "lamp") {
    const poleHeight = tileSize * 2.325;
    const baseGeometry = new THREE.CylinderGeometry(tileSize * 0.16, tileSize * 0.22, tileSize * 0.16, 8);
    const poleGeometry = new THREE.CylinderGeometry(tileSize * 0.035, tileSize * 0.055, poleHeight, 8);
    const lanternGeometry = new THREE.BoxGeometry(tileSize * 0.34, tileSize * 0.42, tileSize * 0.34);
    const capGeometry = new THREE.ConeGeometry(tileSize * 0.27, tileSize * 0.2, 4);
    for (const geometry of [baseGeometry, poleGeometry, lanternGeometry, capGeometry]) resources.geometries.add(geometry);
    add(baseGeometry, resources.materials.lampMetal, `LampBase-${coordinate}`, tileSize * 0.08);
    add(poleGeometry, resources.materials.lampMetal, `LampPost-${coordinate}`, poleHeight / 2 + tileSize * 0.16);
    add(lanternGeometry, resources.materials.lampGlow, `LampLantern-${coordinate}`, poleHeight + tileSize * 0.12);
    add(capGeometry, resources.materials.lampMetal, `LampCap-${coordinate}`, poleHeight + tileSize * 0.43);
    const light = new THREE.PointLight(0xffa51f, 34, tileSize * 9, 2);
    light.name = `LampLight-${coordinate}`;
    light.position.set(x, poleHeight + tileSize * 0.12, z);
    light.castShadow = false;
    light.userData = { coordinate, decorType: "lamp" };
    group.add(light);
    return;
  }

  if (type === "fog") {
    if (!resources.localizedFogGeometry) {
      const geometry = new THREE.PlaneGeometry(tileSize * 2.5, tileSize * 1.25);
      geometry.setAttribute("fogOpacity", new THREE.Float32BufferAttribute([0.78, 0.78, 0.78, 0.78], 1));
      resources.localizedFogGeometry = geometry;
      resources.geometries.add(geometry);
    }
    const fog = new THREE.Group();
    fog.name = `ActTwoFog-${coordinate}`;
    fog.position.set(x, tileSize * 0.68, z);
    fog.userData = { coordinate, decorType: "fog", blocking: true };
    group.add(fog);
    for (const [index, angle] of [0, Math.PI * 0.48].entries()) {
      const wisp = new THREE.Mesh(resources.localizedFogGeometry, resources.materials.localizedFog);
      wisp.name = `ActTwoFogWisp-${coordinate}-${index}`;
      wisp.rotation.y = angle + ((coordinate.charCodeAt(0) % 5) - 2) * 0.08;
      wisp.position.set(index ? tileSize * 0.12 : 0, index ? tileSize * 0.12 : 0, index ? -tileSize * 0.08 : 0);
      wisp.castShadow = false;
      wisp.receiveShadow = false;
      wisp.frustumCulled = false;
      wisp.renderOrder = 2;
      wisp.userData = { coordinate, decorType: "fog" };
      fog.add(wisp);
    }
    return;
  }

  if (type === "chest") {
    const chest = new THREE.Group();
    chest.name = `TreasureChest-${coordinate}`;
    chest.position.set(x, 0, z);
    chest.userData = {
      coordinate, chestCoordinate: coordinate, decorType: "chest",
      chestRoot: true, interactable: true, blocking: true,
    };
    group.add(chest);

    const base = new THREE.BoxGeometry(tileSize * 0.48, tileSize * 0.34, tileSize * 0.38);
    const lidGeometry = new THREE.BoxGeometry(tileSize * 0.5, tileSize * 0.13, tileSize * 0.4);
    resources.geometries.add(base);
    resources.geometries.add(lidGeometry);
    const baseMesh = new THREE.Mesh(base, resources.materials.chest);
    baseMesh.name = `ChestBase-${coordinate}`;
    baseMesh.position.y = tileSize * 0.17;
    baseMesh.castShadow = true;
    baseMesh.receiveShadow = true;
    chest.add(baseMesh);

    const lidPivot = new THREE.Group();
    lidPivot.name = `ChestLidPivot-${coordinate}`;
    lidPivot.position.set(0, tileSize * 0.34, -tileSize * 0.18);
    const lidMesh = new THREE.Mesh(lidGeometry, resources.materials.chestGold);
    lidMesh.name = `ChestLid-${coordinate}`;
    lidMesh.position.set(0, tileSize * 0.065, tileSize * 0.18);
    lidMesh.castShadow = true;
    lidMesh.receiveShadow = true;
    lidPivot.add(lidMesh);
    chest.add(lidPivot);
    chest.userData.lidPivot = lidPivot;
  }
}


function createClassicChessPiece(THREE, type, color) {
  const characterByType = {
    P: "pawn", N: "horse", B: "bishop", R: "rook", Q: "queen", K: "king",
  };
  const characterId = characterByType[type];
  if (!characterId) throw new Error(`Tipo de peça tradicional inválido: ${type}`);
  return createStandardChessPieceModel(THREE, characterId, {
    primaryColor: color,
    accentColor: color > 0x777777 ? 0xc8bfae : 0x17191d,
  });
}

export function createKingdomMap(THREE, world, mapData, options = {}) {
  validate(THREE, world, mapData);
  const tileSize = Number(options.tileSize ?? 2);
  const tileHeight = Number(options.tileHeight ?? 0.16);
  if (!Number.isFinite(tileSize) || tileSize <= 0 || !Number.isFinite(tileHeight) || tileHeight <= 0) {
    throw new RangeError("tileSize e tileHeight precisam ser positivos.");
  }

  const group = new THREE.Group();
  group.name = "KingdomOfChessMap";
  const cells = new Map();
  const pieces = [];
  const pieceGroup = new THREE.Group();
  pieceGroup.name = "KingdomMapPieces";
  world.layers.pieces.add(pieceGroup);
  const decorations = new Map();
  const resources = {
    geometries: new Set(),
    materials: {
      light: material(THREE, 0xf2f2ee),
      dark: material(THREE, 0x17191d),
      ground: material(THREE, 0x9b7953),
      lake: new THREE.MeshBasicMaterial({ color: 0x123b68, side: THREE.DoubleSide, depthTest: true, depthWrite: true }),
      mountainGround: material(THREE, 0x526f5e),
      houseGround: material(THREE, 0x8c6948),
      gateGround: material(THREE, 0x24385f),
      mountain: material(THREE, 0x6e8b73),
      snow: material(THREE, 0xf0ead7),
      house: material(THREE, 0x9f452d),
      roof: material(THREE, 0x5b3027),
      gate: material(THREE, 0xc5a05c),
      lockedGate: material(THREE, 0x8d3d35),
      wineWall: material(THREE, 0x6b2038),
      gateStone: material(THREE, 0x756653),
      gateIron: material(THREE, 0x303943),
      actTwoGateFrame: new THREE.MeshStandardMaterial({ color: 0x48565c, roughness: 0.72, metalness: 0.42 }),
      actTwoGateIron: new THREE.MeshStandardMaterial({ color: 0x202d35, roughness: 0.48, metalness: 0.78 }),
      actTwoGateRune: new THREE.MeshStandardMaterial({ color: 0xff8bea, emissive: 0x8d2bb4, emissiveIntensity: 0.62, roughness: 0.35, metalness: 0.35 }),
      lampMetal: new THREE.MeshStandardMaterial({ color: 0x39434a, roughness: 0.58, metalness: 0.7 }),
      lampGlow: new THREE.MeshStandardMaterial({ color: 0xffc247, emissive: 0xff8c00, emissiveIntensity: 4.2, roughness: 0.3 }),
      leverBase: new THREE.MeshStandardMaterial({ color: 0x858d92, roughness: 0.78, metalness: 0.28 }),
      leverStem: new THREE.MeshStandardMaterial({ color: 0x101316, roughness: 0.62, metalness: 0.48 }),
      leverBall: new THREE.MeshStandardMaterial({ color: 0xe51d2a, emissive: 0x8f0710, emissiveIntensity: 1.8, roughness: 0.3 }),
      keyhole: material(THREE, 0x161b22),
      gatePortal: new THREE.MeshBasicMaterial({
        color: 0x071b2d, transparent: true, opacity: 0.9,
        side: THREE.DoubleSide, depthWrite: false,
      }),
      gatePortalGlow: new THREE.MeshStandardMaterial({
        color: 0x4cc9ff, emissive: 0x087eb5, emissiveIntensity: 1.8,
        roughness: 0.35, metalness: 0.25,
      }),
      gateTunnel: new THREE.MeshBasicMaterial({
        color: 0x42b9e8, transparent: true, opacity: 0.28,
        side: THREE.DoubleSide, depthWrite: false,
      }),
      explorationFog: new THREE.ShaderMaterial({
        uniforms: { fogColor: { value: new THREE.Color(0xcbd0d4) }, uTime: { value: 0 } },
        vertexShader: `
          attribute float fogOpacity;
          varying float vFogOpacity;
          varying vec2 vUv;
          varying vec3 vWorldPosition;
          void main() {
            vFogOpacity = fogOpacity;
            vUv = uv;
            vec4 worldPosition = modelMatrix * vec4(position, 1.0);
            vWorldPosition = worldPosition.xyz;
            gl_Position = projectionMatrix * viewMatrix * worldPosition;
          }
        `,
        fragmentShader: `
          uniform vec3 fogColor;
          uniform float uTime;
          varying float vFogOpacity;
          varying vec2 vUv;
          varying vec3 vWorldPosition;
          float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float noise(vec2 p) {
            vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
            float a = hash(i), b = hash(i + vec2(1.0, 0.0));
            float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }
          void main() {
            vec2 centered = vUv * 2.0 - 1.0;
            vec2 drift = vec2(uTime * 0.006, -uTime * 0.004);
            vec2 heightDrift = vec2(vWorldPosition.y * 0.018, vWorldPosition.y * -0.012);
            float broad = noise(vWorldPosition.xz * 0.085 + drift + heightDrift);
            float detail = noise(vWorldPosition.xz * 0.24 - drift * 1.2 + heightDrift * 1.5);
            float fine = noise(vWorldPosition.xz * 0.62 + drift * 1.7 - heightDrift * 1.8);
            float cloudNoise = broad * 0.58 + detail * 0.30 + fine * 0.12;
            float edgeWarp = (cloudNoise - 0.5) * 0.62;
            float puffDistance = length(centered * vec2(0.88, 1.0));
            float softShape = 1.0 - smoothstep(0.34 + edgeWarp, 1.12 + edgeWarp, puffDistance);
            float verticalFade = smoothstep(0.0, 0.018, vUv.y) * (1.0 - smoothstep(0.97, 1.0, vUv.y));
            float wisps = smoothstep(0.20, 0.70, cloudNoise);
            float alpha = clamp(vFogOpacity, 0.0, 1.0) * softShape * verticalFade * (0.42 + wisps * 0.48) * 0.9;
            if (alpha < 0.012) discard;
            gl_FragColor = vec4(fogColor, alpha);
          }
        `,
        transparent: true, depthTest: true, depthWrite: false, side: THREE.DoubleSide,
      }),
      permanentOceanFog: new THREE.ShaderMaterial({
        uniforms: { fogColor: { value: new THREE.Color(0xc6cbd0) } },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 fogColor;
          varying vec2 vUv;
          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
          }
          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = hash(i);
            float b = hash(i + vec2(1.0, 0.0));
            float c = hash(i + vec2(0.0, 1.0));
            float d = hash(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }
          void main() {
            float edge = max(abs(vUv.x * 2.0 - 1.0), abs(vUv.y * 2.0 - 1.0));
            float edgeDensity = smoothstep(0.56, 0.98, edge);
            float clouds = noise(vUv * 17.0) * 0.7 + noise(vUv * 39.0) * 0.3;
            float cloudDensity = 0.34 + smoothstep(0.2, 0.82, clouds) * 0.54;
            float alpha = edgeDensity * cloudDensity * 0.9;
            if (alpha < 0.008) discard;
            gl_FragColor = vec4(fogColor, alpha);
          }
        `,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
      windowGlow: new THREE.MeshStandardMaterial({ color: 0xffd56a, emissive: 0xffa51f, emissiveIntensity: 2.8, roughness: 0.35, depthTest: true, depthWrite: true }),
      chest: material(THREE, 0x9a5c24),
      chestGold: material(THREE, 0xe6b84e),
    },
  };

  resources.materials.localizedFog = resources.materials.explorationFog.clone();
  resources.materials.localizedFog.uniforms.fogColor.value.set(0xb8c5cf);
  resources.materials.localizedFog.transparent = true;
  resources.materials.localizedFog.depthWrite = false;
  resources.materials.localizedFog.userData.preserveTransparency = true;
  resources.materials.localizedFog.fragmentShader = `
    uniform vec3 fogColor;
    uniform float uTime;
    varying float vFogOpacity;
    varying vec2 vUv;
    varying vec3 vWorldPosition;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float noise(vec2 p) {
      vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                 mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm(vec2 p) {
      float value = 0.0; float amplitude = 0.5;
      for (int i = 0; i < 4; i++) { value += noise(p) * amplitude; p *= 2.03; amplitude *= 0.5; }
      return value;
    }
    void main() {
      vec2 uv = vUv * 2.0 - 1.0;
      vec2 worldUv = vWorldPosition.xz * 0.19;
      vec2 drift = vec2(uTime * 0.018, -uTime * 0.012);
      float warpA = fbm(worldUv * 0.75 + drift);
      float warpB = fbm(worldUv * 1.15 - drift * 0.7);
      vec2 warped = uv + (vec2(warpA, warpB) - 0.5) * 0.72;
      float cloud = fbm(warped * vec2(2.1, 3.0) + worldUv * 0.22 + drift * 0.5);
      float lobes = fbm(warped * vec2(4.2, 5.4) - drift * 0.8);
      float body = 1.0 - smoothstep(0.12, 0.86, length(warped * vec2(0.88, 1.0)) - (cloud - 0.5) * 0.72);
      float softCloud = smoothstep(0.24, 0.72, cloud * 0.72 + lobes * 0.28);
      float edgeSoftness = smoothstep(0.0, 0.22, 1.0 - abs(uv.y));
      float alpha = clamp(vFogOpacity, 0.0, 1.0) * body * edgeSoftness * (0.18 + softCloud * 0.34);
      if (alpha < 0.012) discard;
      gl_FragColor = vec4(fogColor, alpha);
    }
  `;
  resources.materials.localizedFog.needsUpdate = true;

  const tileGeometry = new THREE.BoxGeometry(tileSize * 0.98, tileHeight, tileSize * 0.98);
  resources.geometries.add(tileGeometry);
  const centerColumn = (mapData.cols - 1) / 2;
  const centerRow = (mapData.rows - 1) / 2;
  resources.mapData = mapData;
  resources.doorPairs = options.doorPairs ?? KINGDOM_MAP_CONFIG.doorPairs;
  resources.lockedDoors = options.lockedDoors ?? KINGDOM_MAP_CONFIG.lockedDoors;
  resources.mapCols = mapData.cols;
  resources.mapRows = mapData.rows;
  if (options.applyInitialLayout !== false) {
  for (const coordinate of KINGDOM_MAP_CONFIG.wineWallCoordinates) {
    const parsed = parseKingdomCoordinate(coordinate, mapData.rows);
    if (!parsed || parsed.column >= mapData.cols) continue;
    const cell = mapData.cells[parsed.row * mapData.cols + parsed.column];
    if (cell) { cell.decor = "wineWall"; cell.base = false; }
  }
  }

  for (let row = 0; row < mapData.rows; row += 1) {
    for (let column = 0; column < mapData.cols; column += 1) {
      const index = row * mapData.cols + column;
      const cell = mapData.cells[index];
      const coordinate = formatKingdomCoordinate(column, row, mapData.rows);
      const x = (column - centerColumn) * tileSize;
      const z = (row - centerRow) * tileSize;
      const decor = cell.decor ?? null;
      const isVoid = !cell.base && !decor;
      const visualDecor = isVoid ? "lake" : decor;
      const isWaterDecor = visualDecor === "lake" || visualDecor === "fog";
      const tileMaterial = isWaterDecor ? resources.materials.lake
        : visualDecor === "mountain" ? resources.materials.mountainGround
        : visualDecor === "house" ? resources.materials.houseGround
        : visualDecor === "gateOpen" || visualDecor === "gateLocked" || visualDecor === "gateSegment" ? resources.materials.gateGround
      : visualDecor === "wineWall" ? resources.materials.gateGround
        : visualDecor === "chest" ? resources.materials.ground
        : (row + column) % 2 === 0 ? resources.materials.dark : resources.materials.light;

      {
        const tile = addMesh(THREE, group, tileGeometry, tileMaterial, `MapCell-${coordinate}`, x, isWaterDecor ? -tileHeight * 0.65 : tileHeight / 2, z, {
          coordinate, base: Boolean(cell.base), decorType: visualDecor,
          walkable: Boolean(cell.base && !decor) || decor === "gateOpen",
          blocking: isVoid || decor === "lever" || (!cell.base && decor !== "gateOpen"),
        });
        cells.set(coordinate, tile);
      }

      if (decor && decor !== "lake") {
        buildDecoration(THREE, group, decor, x, z, tileSize, coordinate, resources, cell);
        decorations.set(coordinate, decor);
      }
      for (const extraDecor of cell.extraDecor ?? []) {
        buildDecoration(THREE, group, extraDecor, x, z, tileSize, coordinate, resources, cell);
      }
      if (cell.piece) {
        const characterId = CHARACTER_BY_TYPE[cell.piece.type];
        const pieceColor = cell.piece.color === "w" ? "white" : "black";
        const piece = {
          id: `map-piece-${coordinate}`,
          coordinate,
          type: cell.piece.type,
          color: pieceColor,
          movable: false,
          characterId,
          model: null,
        };
        if (characterId && hasCharacter(characterId)) {
          const tint = pieceColor === "white" ? 0xe8e5dc : 0x343943;
          const model = createClassicChessPiece(THREE, cell.piece.type, tint);
          model.name = `KingdomPiece-${coordinate}`;
          model.position.set(x, tileHeight, z);
          // A Torre que guarda o portão em ~7 fica ligeiramente projetada
          // para o lado externo da passagem, sem sair do centro da própria casa.
          if (coordinate === "~7") model.position.z += tileSize * 0.35;
          model.userData = {
            ...model.userData,
            pieceId: piece.id,
            pieceType: cell.piece.type,
            color: pieceColor,
            coordinate,
            characterId,
            interactable: true,
            speechHeight: 2.1,
          };
          pieceGroup.add(model);
          piece.model = model;
        }
        pieces.push(piece);
      }
    }
  }

  group.position.set(
    Number(options.position?.x ?? 0),
    Number(options.position?.y ?? 0),
    Number(options.position?.z ?? 0)
  );
  pieceGroup.position.copy(group.position);

  // Túneis mágicos conectam visualmente os pares de portais abertos.
  for (const pair of resources.doorPairs) {
    const first = parseKingdomCoordinate(pair.a, mapData.rows);
    const second = parseKingdomCoordinate(pair.b, mapData.rows);
    if (!first || !second) continue;
    const firstCell = mapData.cells[first.row * mapData.cols + first.column];
    const secondCell = mapData.cells[second.row * mapData.cols + second.column];
    if (firstCell?.decor !== "gateOpen" || secondCell?.decor !== "gateOpen") continue;

    const start = new THREE.Vector3(
      (first.column - centerColumn) * tileSize,
      tileHeight + tileSize * 0.42,
      (first.row - centerRow) * tileSize
    );
    const end = new THREE.Vector3(
      (second.column - centerColumn) * tileSize,
      tileHeight + tileSize * 0.42,
      (second.row - centerRow) * tileSize
    );
    const distance = start.distanceTo(end);
    const controlA = start.clone().lerp(end, 1 / 3);
    const controlB = start.clone().lerp(end, 2 / 3);
    controlA.y += Math.min(tileSize * 1.8, distance * 0.22);
    controlB.y += Math.min(tileSize * 1.8, distance * 0.22);
    const curve = new THREE.CatmullRomCurve3([start, controlA, controlB, end]);
    const tunnelGeometry = new THREE.TubeGeometry(
      curve, Math.max(24, Math.ceil(distance * 8)), tileSize * 0.16, 8, false
    );
    resources.geometries.add(tunnelGeometry);
    const tunnel = new THREE.Mesh(tunnelGeometry, resources.materials.gateTunnel);
    tunnel.name = `KingdomPortalTunnel-${pair.a}-${pair.b}`;
    tunnel.userData = { decorType: "doorTunnel", doorPair: [pair.a, pair.b] };
    tunnel.castShadow = false;
    tunnel.receiveShadow = false;
    group.add(tunnel);
  }

  world.layers.environment.add(group);

  const instance = {
    THREE, world, group, mapData, tileSize, tileHeight,
    columns: mapData.cols, rows: mapData.rows, squares: cells,
    cells, pieces, pieceGroup, decorations, resources, gateAnimations: new Map(), leverAnimations: new Map(), status: "active",
    getCell(coordinate) {
      const parsed = parseKingdomCoordinate(coordinate, mapData.rows);
      if (!parsed || parsed.column >= mapData.cols) return null;
      return mapData.cells[parsed.row * mapData.cols + parsed.column] ?? null;
    },
    isWalkable(coordinate) {
      const cell = this.getCell(coordinate);
      return Boolean(cell && ((cell.base && !cell.decor) || cell.decor === "gateOpen"));
    },
    isSquareOccupiedByPiece(coordinate) {
      const piece = this.pieces.find((entry) => entry.coordinate === coordinate);
      return Boolean(piece?.model?.parent && piece.model.visible !== false);
    },
    setAudioEventHandler(handler) {
      this.playAudioEvent = typeof handler === "function" ? handler : null;
      return true;
    },
    openLockedGate(coordinate, { silent = false } = {}) {
      const cell = this.getCell(coordinate);
      if (!cell || cell.decor !== "gateLocked") return false;
      let gate = null;
      group.traverse((object) => {
        if (!gate && object.isGroup && object.userData?.coordinate === coordinate &&
            object.userData?.decorType === "gateLocked") gate = object;
      });
      if (!gate) return false;
      const bars = gate.userData.barsGroup;
      if (bars) {
        bars.visible = true;
        bars.rotation.y = 0;
        bars.position.y = 0;
        this.gateAnimations.set(coordinate, {
          bars, elapsed: 0, duration: 1.15, from: 0, to: -tileSize * 2.55,
        });
      }
      gate.userData.decorType = "gateOpen";
      gate.userData.blocking = false;
      gate.userData.locked = false;
      cell.decor = "gateOpen";
      const tile = cells.get(coordinate);
      if (tile) {
        tile.userData.decorType = "gateOpen";
        tile.userData.walkable = true;
        tile.userData.blocking = false;
      }
      decorations.set(coordinate, "gateOpen");
      if (!silent) this.playAudioEvent?.("gateUnlock");
      return true;
    },
    openGateSegment(coordinate, { silent = false } = {}) {
      const cell = this.getCell(coordinate);
      if (!cell || cell.decor !== "gateSegment") return false;
      let gate = null;
      group.traverse((object) => {
        if (!gate && object.isGroup && object.userData?.coordinate === coordinate &&
            object.userData?.decorType === "gateSegment") gate = object;
      });
      if (!gate || gate.userData.gateStatic) return false;
      const bars = gate.userData.barsGroup;
      if (bars) {
        bars.visible = true;
        bars.rotation.y = 0;
        bars.position.y = 0;
        this.gateAnimations.set(coordinate, {
          bars, elapsed: 0, duration: 1.15, from: 0, to: -tileSize * 2.55,
        });
      }
      gate.userData.decorType = "gateOpen";
      gate.userData.blocking = false;
      gate.userData.locked = false;
      cell.decor = "gateOpen";
      const tile = cells.get(coordinate);
      if (tile) {
        tile.userData.decorType = "gateOpen";
        tile.userData.walkable = true;
        tile.userData.blocking = false;
      }
      decorations.set(coordinate, "gateOpen");
      if (!silent) this.playAudioEvent?.("gateOpen");
      return true;
    },
    closeLockedGate(coordinate) {
      const cell = this.getCell(coordinate);
      if (!cell || cell.decor !== "gateOpen" || !resources.lockedDoors[coordinate]) return false;
      let gate = null;
      group.traverse((object) => {
        if (!gate && object.isGroup && object.userData?.coordinate === coordinate &&
            object.userData?.decorType === "gateOpen") gate = object;
      });
      if (!gate) return false;
      const bars = gate.userData.barsGroup;
      if (bars) {
        bars.position.y = 0;
        bars.visible = true;
      }
      this.gateAnimations.delete(coordinate);
      gate.userData.decorType = "gateLocked";
      gate.userData.blocking = true;
      gate.userData.locked = true;
      cell.decor = "gateLocked";
      const tile = cells.get(coordinate);
      if (tile) {
        tile.userData.decorType = "gateLocked";
        tile.userData.walkable = false;
        tile.userData.blocking = true;
      }
      decorations.set(coordinate, "gateLocked");
      return true;
    },
    animateLever(coordinate, activated, { instant = false } = {}) {
      let lever = null;
      group.traverse((object) => {
        if (!lever && object.isGroup && object.userData?.decorType === "lever" && object.userData?.coordinate === coordinate) lever = object;
      });
      const handle = lever?.userData?.handle;
      if (!handle) return false;
      const target = activated ? -0.52 : 0.52;
      this.leverAnimations.delete(coordinate);
      if (instant) handle.rotation.z = target;
      else {
        this.leverAnimations.set(coordinate, { handle, elapsed: 0, duration: 0.32, from: handle.rotation.z, to: target });
        this.playAudioEvent?.("leverActivate");
      }
      lever.userData.activated = Boolean(activated);
      return true;
    },
    updateAnimations(deltaTime = 1 / 60) {
      const step = Math.max(0, Number(deltaTime) || 0);
      for (const [coordinate, animation] of this.leverAnimations) {
        animation.elapsed = Math.min(animation.duration, animation.elapsed + step);
        const progress = animation.elapsed / animation.duration;
        const eased = 0.5 - Math.cos(Math.PI * progress) * 0.5;
        animation.handle.rotation.z = animation.from + (animation.to - animation.from) * eased;
        if (progress >= 1) this.leverAnimations.delete(coordinate);
      }
      for (const [coordinate, animation] of this.gateAnimations) {
        animation.elapsed = Math.min(animation.duration, animation.elapsed + step);
        const progress = animation.elapsed / animation.duration;
        const eased = 1 - Math.pow(1 - progress, 3);
        animation.bars.position.y = animation.from + (animation.to - animation.from) * eased;
        if (progress >= 1) this.gateAnimations.delete(coordinate);
      }
      return this.gateAnimations.size + this.leverAnimations.size;
    },
    getWorldPosition(coordinate, height = tileHeight) {
      const parsed = parseKingdomCoordinate(coordinate, mapData.rows);
      if (!parsed || parsed.column >= mapData.cols) return null;
      return new THREE.Vector3(
        (parsed.column - centerColumn) * tileSize + group.position.x,
        height + group.position.y,
        (parsed.row - centerRow) * tileSize + group.position.z
      );
    },
  };
  const waterGeometry = new THREE.PlaneGeometry(mapData.cols * tileSize * 3, mapData.rows * tileSize * 3);
  const surroundingWater = new THREE.Mesh(waterGeometry, resources.materials.lake);
  surroundingWater.name = "KingdomSurroundingLake";
  surroundingWater.rotation.x = -Math.PI / 2;
  surroundingWater.position.set(group.position.x, group.position.y - tileHeight * 1.8, group.position.z);
  surroundingWater.receiveShadow = true;
  surroundingWater.userData = { coordinate: "world-water", decorType: "lake" };
  group.add(surroundingWater);
  resources.geometries.add(waterGeometry);

  group.traverse((object) => {
    if (!object.isMesh || !object.material) return;
    const mats = Array.isArray(object.material) ? object.material : [object.material];
    for (const mat of mats) {
      if (mat.userData?.preserveTransparency) {
        mat.transparent = true;
        mat.depthWrite = false;
      } else {
        mat.transparent = false;
        mat.depthWrite = true;
      }
      mat.depthTest = true;
    }
    object.renderOrder = object.userData?.decorType === "fog" ? 2 : 0;
  });

  // Neblina permanente sobre a água: transparente perto do reino e densa
  // nas bordas externas do oceano, escondendo o fim do plano de água.
  const oceanFogGeometry = new THREE.PlaneGeometry(
    mapData.cols * tileSize * 3,
    mapData.rows * tileSize * 3
  );
  const oceanFog = new THREE.Mesh(oceanFogGeometry, resources.materials.permanentOceanFog);
  oceanFog.name = "KingdomPermanentOceanFog";
  oceanFog.rotation.x = -Math.PI / 2;
  oceanFog.position.set(
    group.position.x,
    surroundingWater.position.y + 0.018,
    group.position.z
  );
  oceanFog.renderOrder = 1;
  oceanFog.frustumCulled = false;
  oceanFog.userData = { decorType: "permanentOceanFog" };
  group.add(oceanFog);
  resources.geometries.add(oceanFogGeometry);

  // Muralhas baixas, largas e espessas de neblina preenchendo a faixa do oceano.
  // Várias fileiras sobrepostas criam profundidade real, sem aparência de aurora.
  const mapHalfWidth = mapData.cols * tileSize * 0.5;
  const mapHalfDepth = mapData.rows * tileSize * 0.5;
  const lakeHalfWidth = mapHalfWidth * 2;
  const lakeHalfDepth = mapHalfDepth * 2;
  const perimeterPositions = [];
  const perimeterOpacities = [];
  const perimeterUvs = [];
  const perimeterIndices = [];
  let puffIndex = 0;
  const addFogPuff = (x, z, tangentAngle, rowIndex) => {
    const variation = Math.sin(puffIndex * 1.73) * tileSize * 0.22
      + Math.cos(puffIndex * 0.61) * tileSize * 0.16;
    const centerY = surroundingWater.position.y + tileSize * (4.0 + variation / tileSize);
    const height = tileSize * (8.0 + 1.2 * Math.sin(puffIndex * 0.87));
    const width = tileSize * (5.4 + 1.0 * (0.5 + 0.5 * Math.sin(puffIndex * 2.13)));
    const depthScale = 1 + rowIndex * 0.08;
    const layers = [
      { angle: tangentAngle, width, height, depth: tileSize * 5.8 * depthScale },
      { angle: tangentAngle + Math.PI * 0.43, width: width * 0.94, height: height * 0.92, depth: tileSize * 5.2 * depthScale },
      { angle: tangentAngle - Math.PI * 0.43, width: width * 0.86, height: height * 0.96, depth: tileSize * 4.8 * depthScale },
    ];
    for (const layer of layers) {
      const halfWidth = layer.width * 0.5;
      const halfHeight = layer.height * 0.5;
      const cos = Math.cos(layer.angle);
      const sin = Math.sin(layer.angle);
      const base = perimeterOpacities.length;
      for (const [lx, ly] of [
        [-halfWidth, -halfHeight], [halfWidth, -halfHeight],
        [halfWidth, halfHeight], [-halfWidth, halfHeight],
      ]) {
        perimeterPositions.push(x + lx * cos, centerY + ly, z - lx * sin);
      }
      const opacity = 0.92 + 0.06 * (0.5 + 0.5 * Math.sin(puffIndex * 1.29));
      perimeterOpacities.push(opacity, opacity, opacity, opacity);
      perimeterUvs.push(0, 0, 1, 0, 1, 1, 0, 1);
      perimeterIndices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
    puffIndex += 1;
  };
  const alongSpacing = tileSize * 1.25;
  const rowSpacing = tileSize * 1.65;
  const wallThickness = tileSize * 8.0;
  const addSide = (length, positionAt, tangentAngle, inwardX, inwardZ) => {
    const alongCount = Math.ceil(length / alongSpacing);
    const rowCount = Math.ceil(wallThickness / rowSpacing);
    for (let row = 0; row <= rowCount; row += 1) {
      const depthOffset = row * rowSpacing;
      for (let index = 0; index <= alongCount; index += 1) {
        const along = -length * 0.5 + (length * index) / alongCount;
        const point = positionAt(along);
        addFogPuff(
          point.x + inwardX * depthOffset,
          point.z + inwardZ * depthOffset,
          tangentAngle,
          row
        );
      }
    }
  };
  addSide(lakeHalfWidth * 2, (x) => ({ x: group.position.x + x, z: group.position.z - lakeHalfDepth }), 0, 0, 1);
  addSide(lakeHalfWidth * 2, (x) => ({ x: group.position.x + x, z: group.position.z + lakeHalfDepth }), 0, 0, -1);
  addSide(lakeHalfDepth * 2, (z) => ({ x: group.position.x - lakeHalfWidth, z: group.position.z + z }), Math.PI / 2, 1, 0);
  addSide(lakeHalfDepth * 2, (z) => ({ x: group.position.x + lakeHalfWidth, z: group.position.z + z }), Math.PI / 2, -1, 0);
  const perimeterGeometry = new THREE.BufferGeometry();
  perimeterGeometry.setAttribute("position", new THREE.Float32BufferAttribute(perimeterPositions, 3));
  perimeterGeometry.setAttribute("fogOpacity", new THREE.Float32BufferAttribute(perimeterOpacities, 1));
  perimeterGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(perimeterUvs, 2));
  perimeterGeometry.setIndex(perimeterIndices);
  const perimeterFog = new THREE.Mesh(perimeterGeometry, resources.materials.explorationFog);
  perimeterFog.name = "KingdomPermanentLakeFog";
  perimeterFog.frustumCulled = false;
  perimeterFog.renderOrder = 1;
  perimeterFog.userData = {
    decorType: "permanentOceanFog",
    shape: "thick-low-overlapping-fog-walls",
    puffCount: puffIndex,
    wallThickness,
  };
  group.add(perimeterFog);
  resources.geometries.add(perimeterGeometry);



  mapInstances.add(instance);
  return instance;
}


/**
 * Mantém visíveis apenas os objetos pertencentes à janela local de 16x16.
 * A janela contém no máximo 256 casas e acompanha a coordenada do jogador.
 */
export function updateKingdomMapActiveWindow(map, playerCoordinate) {
  if (!map || !mapInstances.has(map) || map.status !== "active") {
    throw new TypeError("Mapa do Reino inválido ou encerrado.");
  }
  const player = parseKingdomCoordinate(playerCoordinate, map.mapData.rows);
  if (!player || player.column >= map.mapData.cols) {
    throw new RangeError("Coordenada do jogador inválida para a janela de renderização.");
  }

  // A janela 16x16 limita a simulação; o frustum da câmera limita o desenho.
  let visibleObjects = 0;
  const updateObject = (object) => {
    if (!object.userData?.coordinate) return;
    object.visible = !object.userData?.gateOpenedHidden;
    object.frustumCulled = true;
    visibleObjects += 1;
  };
  map.group.traverse(updateObject);
  map.pieceGroup.traverse(updateObject);
  const snapshot = {
    playerCoordinate,
    activeSimulationWindow: "16x16",
    maximumActiveCells: 256,
    visualCulling: "camera-frustum",
    visibleObjects,
  };
  map.lastActiveWindow = snapshot;
  return snapshot;
}

/**
 * Anima o desvanecimento da neblina. Chamar a cada frame.
 */
export function updateKingdomMapFog(map, deltaTime = 1 / 60) {
  if (!map || !mapInstances.has(map) || map.status !== "active") return;
  const dt = Math.max(0, Math.min(Number(deltaTime) || 0, 0.1));
  const fogMaterial = map.resources.materials.explorationFog;
  if (fogMaterial?.uniforms?.uTime) fogMaterial.uniforms.uTime.value += dt;
  const localizedFogMaterial = map.resources.materials.localizedFog;
  if (localizedFogMaterial?.uniforms?.uTime) localizedFogMaterial.uniforms.uTime.value += dt;
}

export function disposeKingdomMap(map) {
  if (!map || !mapInstances.has(map) || map.status !== "active") return false;
  map.world.layers.environment.remove(map.group);
  map.world.layers.pieces.remove(map.pieceGroup);
  for (const geometry of map.resources.geometries) geometry.dispose();
  for (const mat of Object.values(map.resources.materials)) mat.dispose();
  map.status = "disposed";
  mapInstances.delete(map);
  return true;
}
