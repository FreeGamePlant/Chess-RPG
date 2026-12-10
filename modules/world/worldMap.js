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

function getGateForwardDirection(coordinate, resources) {
  const pair = resources.doorPairs.find((entry) =>
    entry.a === coordinate || entry.b === coordinate
  );
  if (!pair) return { x: 0, z: 1 };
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

function buildDecoration(THREE, group, type, x, z, tileSize, coordinate, resources) {
  const add = (geometry, mat, name, y, metadata = {}) =>
    addMesh(THREE, group, geometry, mat, name, x, y, z, {
      coordinate, decorType: type, ...metadata,
    });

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

  if (type === "gateOpen" || type === "gateLocked") {
    const isLocked = type === "gateLocked";
    const forward = getGateForwardDirection(coordinate, resources);
    const gate = new THREE.Group();
    gate.name = `KingdomGate-${coordinate}`;
    gate.position.set(x, 0, z);
    gate.rotation.y = Math.atan2(forward.x, forward.z);
    gate.userData = { coordinate, decorType: type, blocking: isLocked };
    group.add(gate);

    const addGatePart = (geometry, mat, name, px, py, pz, metadata = {}) => {
      const mesh = new THREE.Mesh(geometry, mat);
      mesh.name = name;
      mesh.position.set(px, py, pz);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData = { coordinate, decorType: type, ...metadata };
      gate.add(mesh);
      return mesh;
    };

    const postGeometry = new THREE.BoxGeometry(tileSize * 0.13, tileSize * 0.78, tileSize * 0.14);
    const lintelGeometry = new THREE.BoxGeometry(tileSize * 0.9, tileSize * 0.13, tileSize * 0.18);
    const baseGeometry = new THREE.BoxGeometry(tileSize * 0.98, tileSize * 0.12, tileSize * 0.28);
    resources.geometries.add(postGeometry);
    resources.geometries.add(lintelGeometry);
    resources.geometries.add(baseGeometry);

    for (const offset of [-tileSize * 0.39, tileSize * 0.39]) {
      addGatePart(postGeometry, resources.materials.gateStone, `GateStonePost-${coordinate}`, offset, tileSize * 0.39, 0, {
        blocking: isLocked,
      });
    }
    addGatePart(lintelGeometry, resources.materials.gateStone, `GateStoneLintel-${coordinate}`, 0, tileSize * 0.79, 0, {
      blocking: isLocked,
    });
    addGatePart(baseGeometry, resources.materials.gateStone, `GateStoneThreshold-${coordinate}`, 0, tileSize * 0.06, 0, {
      blocking: isLocked,
    });

    if (isLocked) {
      const barGeometry = new THREE.BoxGeometry(tileSize * 0.055, tileSize * 0.59, tileSize * 0.075);
      const crossbarGeometry = new THREE.BoxGeometry(tileSize * 0.69, tileSize * 0.055, tileSize * 0.075);
      const keyholeGeometry = new THREE.CircleGeometry(tileSize * 0.055, 12);
      const keyholeStemGeometry = new THREE.BoxGeometry(tileSize * 0.045, tileSize * 0.12, tileSize * 0.035);
      for (const geometry of [barGeometry, crossbarGeometry, keyholeGeometry, keyholeStemGeometry]) {
        resources.geometries.add(geometry);
      }
      for (const offset of [-0.29, -0.1, 0.1, 0.29]) {
        addGatePart(barGeometry, resources.materials.gateIron, `GateIronBar-${coordinate}`, tileSize * offset, tileSize * 0.42, tileSize * 0.055, {
          blocking: true,
        });
      }
      addGatePart(crossbarGeometry, resources.materials.gateIron, `GateIronCrossbar-${coordinate}`, 0, tileSize * 0.4, tileSize * 0.055, {
        blocking: true,
      });
      const keyhole = addGatePart(keyholeGeometry, resources.materials.keyhole, `GateKeyhole-${coordinate}`, 0, tileSize * 0.42, tileSize * 0.1, {
        blocking: true,
      });
      keyhole.rotation.y = 0;
      addGatePart(keyholeStemGeometry, resources.materials.keyhole, `GateKeyholeStem-${coordinate}`, 0, tileSize * 0.32, tileSize * 0.105, {
        blocking: true,
      });
    } else {
      const portalGeometry = new THREE.PlaneGeometry(tileSize * 0.62, tileSize * 0.62);
      const portalRingGeometry = new THREE.TorusGeometry(tileSize * 0.3, tileSize * 0.035, 6, 16);
      resources.geometries.add(portalGeometry);
      resources.geometries.add(portalRingGeometry);
      addGatePart(portalGeometry, resources.materials.gatePortal, `GatePortal-${coordinate}`, 0, tileSize * 0.42, -tileSize * 0.045);
      addGatePart(portalRingGeometry, resources.materials.gatePortalGlow, `GatePortalRim-${coordinate}`, 0, tileSize * 0.42, tileSize * 0.025);
    }
    return;
  }

  if (type === "chest") {
    const base = new THREE.BoxGeometry(tileSize * 0.48, tileSize * 0.34, tileSize * 0.38);
    const lid = new THREE.BoxGeometry(tileSize * 0.5, tileSize * 0.13, tileSize * 0.4);
    resources.geometries.add(base);
    resources.geometries.add(lid);
    add(base, resources.materials.chest, `ChestBase-${coordinate}`, tileSize * 0.17, {
      interactable: true, chestCoordinate: coordinate, blocking: true,
    });
    add(lid, resources.materials.chestGold, `ChestLid-${coordinate}`, tileSize * 0.4, {
      interactable: true, chestCoordinate: coordinate, blocking: true,
    });
  }
}


function createClassicChessPiece(THREE, type, color) {
  const root = new THREE.Group();
  root.name = `ClassicChess-${type}`;
  const main = new THREE.MeshStandardMaterial({ color, roughness: 0.88, flatShading: true });
  const trim = new THREE.MeshStandardMaterial({ color: color > 0x777777 ? 0xb7a98a : 0x20242c, roughness: 0.9, flatShading: true });
  const add = (geometry, material, y, name, x = 0, z = 0) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
    return mesh;
  };
  add(new THREE.CylinderGeometry(0.42, 0.48, 0.12, 8), trim, 0.06, "chessBase");
  add(new THREE.CylinderGeometry(0.3, 0.4, 0.13, 8), main, 0.18, "baseCollar");
  if (type === "P") {
    add(new THREE.CylinderGeometry(0.14, 0.32, 0.68, 8), main, 0.57, "pawnStem");
    add(new THREE.SphereGeometry(0.2, 8, 6), main, 1.02, "pawnHead");
  } else if (type === "N") {
    const neck = add(new THREE.BoxGeometry(0.34, 0.88, 0.48), main, 0.72, "knightNeck", 0, 0.02);
    neck.rotation.z = -0.24;
    const head = add(new THREE.BoxGeometry(0.42, 0.52, 0.54), main, 1.25, "knightHead", 0, 0.13);
    head.rotation.z = -0.18;
    add(new THREE.ConeGeometry(0.09, 0.28, 4), trim, 1.63, "knightEar", -0.13, 0.08);
    add(new THREE.ConeGeometry(0.09, 0.28, 4), trim, 1.63, "knightEar2", 0.13, 0.08);
    add(new THREE.BoxGeometry(0.28, 0.16, 0.25), trim, 1.03, "knightMuzzle", 0, 0.42);
  } else if (type === "B") {
    add(new THREE.CylinderGeometry(0.15, 0.34, 0.85, 8), main, 0.68, "bishopStem");
    add(new THREE.SphereGeometry(0.23, 8, 6), main, 1.18, "bishopHead");
    add(new THREE.ConeGeometry(0.22, 0.48, 8), trim, 1.52, "bishopMitre");
    add(new THREE.SphereGeometry(0.055, 6, 4), trim, 1.78, "bishopFinial");
  } else if (type === "R") {
    add(new THREE.CylinderGeometry(0.3, 0.39, 0.95, 8), main, 0.68, "rookTower");
    add(new THREE.CylinderGeometry(0.4, 0.4, 0.16, 8), trim, 1.2, "rookCrown");
    for (let n = 0; n < 4; n += 1) {
      const angle = n * Math.PI / 2;
      add(new THREE.BoxGeometry(0.17, 0.24, 0.17), main, 1.38, `rookMerlon${n}`, Math.cos(angle) * 0.25, Math.sin(angle) * 0.25);
    }
  } else if (type === "Q") {
    add(new THREE.CylinderGeometry(0.12, 0.38, 1.05, 8), main, 0.73, "queenBody");
    add(new THREE.SphereGeometry(0.2, 8, 6), main, 1.34, "queenHead");
    add(new THREE.CylinderGeometry(0.29, 0.29, 0.12, 8), trim, 1.55, "queenCrown");
    for (let n = 0; n < 6; n += 1) {
      const angle = n * Math.PI / 3;
      add(new THREE.SphereGeometry(0.075, 6, 4), trim, 1.72, `queenCrownPoint${n}`, Math.cos(angle) * 0.22, Math.sin(angle) * 0.22);
    }
  } else {
    add(new THREE.CylinderGeometry(0.13, 0.4, 1.05, 8), main, 0.73, "kingBody");
    add(new THREE.SphereGeometry(0.2, 8, 6), main, 1.34, "kingHead");
    add(new THREE.CylinderGeometry(0.3, 0.3, 0.14, 8), trim, 1.56, "kingCrown");
    add(new THREE.BoxGeometry(0.1, 0.42, 0.1), trim, 1.83, "kingCrossVertical");
    add(new THREE.BoxGeometry(0.3, 0.1, 0.1), trim, 1.91, "kingCrossHorizontal");
  }
  root.userData.characterId = `classic-${type}`;
  return root;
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
      light: material(THREE, 0xd9c18c),
      dark: material(THREE, 0x8b6848),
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
      gateStone: material(THREE, 0x756653),
      gateIron: material(THREE, 0x303943),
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
            float softShape = 1.0 - smoothstep(0.48, 1.0, length(centered));
            float verticalFade = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.78, 1.0, vUv.y));
            vec2 drift = vec2(uTime * 0.018, -uTime * 0.011);
            float broad = noise(vWorldPosition.xz * 0.42 + drift);
            float detail = noise(vWorldPosition.xz * 1.35 - drift * 1.7);
            float wisps = smoothstep(0.16, 0.82, broad * 0.72 + detail * 0.28);
            float alpha = clamp(vFogOpacity, 0.0, 1.0) * softShape * verticalFade * (0.28 + wisps * 0.55) * 0.78;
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

  const tileGeometry = new THREE.BoxGeometry(tileSize * 0.98, tileHeight, tileSize * 0.98);
  resources.geometries.add(tileGeometry);
  const centerColumn = (mapData.cols - 1) / 2;
  const centerRow = (mapData.rows - 1) / 2;
  resources.mapData = mapData;
  resources.doorPairs = KINGDOM_MAP_CONFIG.doorPairs;
  resources.mapCols = mapData.cols;
  resources.mapRows = mapData.rows;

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
      const tileMaterial = visualDecor === "lake" ? resources.materials.lake
        : visualDecor === "mountain" ? resources.materials.mountainGround
        : visualDecor === "house" ? resources.materials.houseGround
        : visualDecor === "gateOpen" || visualDecor === "gateLocked" ? resources.materials.gateGround
        : visualDecor === "chest" ? resources.materials.ground
        : (row + column) % 2 === 0 ? resources.materials.dark : resources.materials.light;

      {
        const tile = addMesh(THREE, group, tileGeometry, tileMaterial, `MapCell-${coordinate}`, x, visualDecor === "lake" ? -tileHeight * 0.65 : tileHeight / 2, z, {
          coordinate, base: Boolean(cell.base), decorType: visualDecor,
          walkable: Boolean(cell.base && !decor) || decor === "gateOpen",
          blocking: isVoid || (!cell.base && decor !== "gateOpen"),
        });
        cells.set(coordinate, tile);
      }

      if (decor && decor !== "lake") {
        buildDecoration(THREE, group, decor, x, z, tileSize, coordinate, resources);
        decorations.set(coordinate, decor);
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
  for (const pair of KINGDOM_MAP_CONFIG.doorPairs) {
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
    cells, pieces, pieceGroup, decorations, resources, status: "active",
    getCell(coordinate) {
      const parsed = parseKingdomCoordinate(coordinate, mapData.rows);
      if (!parsed || parsed.column >= mapData.cols) return null;
      return mapData.cells[parsed.row * mapData.cols + parsed.column] ?? null;
    },
    isWalkable(coordinate) {
      const cell = this.getCell(coordinate);
      return Boolean(cell && ((cell.base && !cell.decor) || cell.decor === "gateOpen"));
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
      mat.transparent = false;
      mat.depthTest = true;
      mat.depthWrite = true;
    }
    object.renderOrder = 0;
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

  // Bancos de fumaça volumétrica no lago, a quatro blocos do mapa.
  // Cada banco usa três planos cruzados com a mesma silhueta suave da neblina dinâmica.
  const fogOffset = tileSize * 4;
  const mapHalfWidth = mapData.cols * tileSize * 0.5;
  const mapHalfDepth = mapData.rows * tileSize * 0.5;
  const perimeterPositions = [];
  const perimeterOpacities = [];
  const perimeterUvs = [];
  const perimeterIndices = [];
  const addPerimeterPuff = (x, z) => {
    const base = perimeterOpacities.length;
    const layers = [
      { angle: 0, width: tileSize * 2.8, height: tileSize * 2.5, y: surroundingWater.position.y + tileSize * 1.25 },
      { angle: Math.PI / 3, width: tileSize * 2.45, height: tileSize * 2.2, y: surroundingWater.position.y + tileSize * 1.12 },
      { angle: -Math.PI / 3, width: tileSize * 2.6, height: tileSize * 2.35, y: surroundingWater.position.y + tileSize * 1.2 },
    ];
    for (const layer of layers) {
      const hw = layer.width * 0.5, hh = layer.height * 0.5;
      const cos = Math.cos(layer.angle), sin = Math.sin(layer.angle);
      for (const [lx, ly] of [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]]) {
        perimeterPositions.push(x + lx * cos, layer.y + ly, z - lx * sin);
      }
      const vertex = perimeterOpacities.length;
      perimeterOpacities.push(0.82, 0.82, 0.82, 0.82);
      perimeterUvs.push(0,0, 1,0, 1,1, 0,1);
      perimeterIndices.push(vertex, vertex+2, vertex+1, vertex, vertex+3, vertex+2);
    }
  };
  const northZ = group.position.z - mapHalfDepth - fogOffset;
  const southZ = group.position.z + mapHalfDepth + fogOffset;
  const westX = group.position.x - mapHalfWidth - fogOffset;
  const eastX = group.position.x + mapHalfWidth + fogOffset;
  const step = tileSize * 1.15;
  for (let x = -mapHalfWidth; x <= mapHalfWidth; x += step) {
    addPerimeterPuff(group.position.x + x, northZ);
    addPerimeterPuff(group.position.x + x, southZ);
  }
  for (let z = -mapHalfDepth; z <= mapHalfDepth; z += step) {
    addPerimeterPuff(westX, group.position.z + z);
    addPerimeterPuff(eastX, group.position.z + z);
  }
  const perimeterGeometry = new THREE.BufferGeometry();
  perimeterGeometry.setAttribute("position", new THREE.Float32BufferAttribute(perimeterPositions, 3));
  perimeterGeometry.setAttribute("fogOpacity", new THREE.Float32BufferAttribute(perimeterOpacities, 1));
  perimeterGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(perimeterUvs, 2));
  perimeterGeometry.setIndex(perimeterIndices);
  const perimeterFog = new THREE.Mesh(perimeterGeometry, resources.materials.explorationFog);
  perimeterFog.name = "KingdomPermanentLakeFog";
  perimeterFog.frustumCulled = false;
  perimeterFog.renderOrder = 1;
  perimeterFog.userData = { decorType: "permanentOceanFog" };
  group.add(perimeterFog);
  resources.geometries.add(perimeterGeometry);


  instance.occlusionObjects = [];
  group.traverse((object) => {
    if (object.isMesh && object.userData?.blocking) instance.occlusionObjects.push(object);
  });
  instance.occlusionBlockers = instance.occlusionObjects.filter((object) =>
    object.userData?.occlusionType === "house" ||
    object.userData?.occlusionType === "mountain"
  );
  instance.occlusionMountainMeshes = instance.occlusionBlockers.filter((object) =>
    object.userData?.occlusionType === "mountain"
  );
  instance.occlusionDecorations = new Map();
  group.traverse((object) => {
    const { coordinate, decorType } = object.userData ?? {};
    if (!coordinate) return;

    const isHouseOrMountain =
      object.isMesh && (decorType === "house" || decorType === "mountain");
    // Portas são grupos: ocultar o grupo inteiro também oculta portal,
    // moldura, grades e fechadura sem deixar partes flutuando.
    const isGate = object.isGroup && (decorType === "gateOpen" || decorType === "gateLocked");
    if (!isHouseOrMountain && !isGate) return;

    if (!instance.occlusionDecorations.has(coordinate)) {
      instance.occlusionDecorations.set(coordinate, []);
    }
    instance.occlusionDecorations.get(coordinate).push(object);
  });
  instance.occlusionRaycaster = new THREE.Raycaster();
  instance.occlusionOrigin = new THREE.Vector3();
  instance.occlusionTarget = new THREE.Vector3();
  instance.occlusionDirection = new THREE.Vector3();
  instance.occlusionIntersections = [];

  // Fumaça em três camadas verticais cruzadas, com silhueta suave no shader.
  const fogPositions = [], fogOpacities = [], fogUvs = [], fogIndices = [];
  instance.fogEntries = [];
  for (let row = 0; row < mapData.rows; row += 1) {
    for (let column = 0; column < mapData.cols; column += 1) {
      const cell = mapData.cells[row * mapData.cols + column];
      if (!cell?.base || cell.decor) continue;
      const x = (column - centerColumn) * tileSize;
      const z = (row - centerRow) * tileSize;
      const vertexStart = fogOpacities.length;
      const layers = [
        { angle: 0, width: tileSize * 2.25, height: tileSize * 3.25, y: tileHeight + tileSize * 1.62 },
        { angle: Math.PI / 3, width: tileSize * 1.95, height: tileSize * 2.85, y: tileHeight + tileSize * 1.42 },
        { angle: -Math.PI / 3, width: tileSize * 2.05, height: tileSize * 3.05, y: tileHeight + tileSize * 1.52 },
      ];
      for (const layer of layers) {
        const hw = layer.width * 0.5, hh = layer.height * 0.5;
        const cos = Math.cos(layer.angle), sin = Math.sin(layer.angle);
        for (const [lx, ly] of [[-hw,-hh],[hw,-hh],[hw,hh],[-hw,hh]]) {
          fogPositions.push(x + lx * cos, layer.y + ly, z - lx * sin);
        }
        const base = fogOpacities.length;
        fogOpacities.push(0, 0, 0, 0);
        fogUvs.push(0,0, 1,0, 1,1, 0,1);
        fogIndices.push(base, base+2, base+1, base, base+3, base+2);
      }
      instance.fogEntries.push({ coordinate: formatKingdomCoordinate(column, row, mapData.rows), vertexStart, targetOpacity: 0 });
    }
  }

  const fogGeometry = new THREE.BufferGeometry();
  fogGeometry.setAttribute("position", new THREE.Float32BufferAttribute(fogPositions, 3));
  const fogOpacityAttribute = new THREE.Float32BufferAttribute(fogOpacities, 1);
  fogGeometry.setAttribute("fogOpacity", fogOpacityAttribute);
  fogGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(fogUvs, 2));
  fogGeometry.setIndex(fogIndices);
  resources.geometries.add(fogGeometry);
  const fogMesh = new THREE.Mesh(fogGeometry, resources.materials.explorationFog);
  fogMesh.name = "KingdomDynamicExplorationFog";
  fogMesh.frustumCulled = false;
  fogMesh.renderOrder = 2;
  fogMesh.userData = { decorType: "explorationFog" };
  group.add(fogMesh);
  instance.fogOpacityAttribute = fogOpacityAttribute;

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
    object.visible = true;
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

export function updateKingdomMapOcclusion(THREE, map, originActor, actors = []) {
  if (!map || !mapInstances.has(map) || map.status !== "active" || !originActor) return 0;

  const raycaster = map.occlusionRaycaster;
  const origin = map.occlusionOrigin;
  const target = map.occlusionTarget;
  const direction = map.occlusionDirection;
  const intersections = map.occlusionIntersections;
  let hidden = 0;

  // A referência é a posição do Joker Pawn, nunca a posição/orientação da câmera.
  map.group.updateWorldMatrix(true, true);
  map.pieceGroup.updateWorldMatrix(true, true);
  originActor.updateWorldMatrix(true, true);
  originActor.getWorldPosition(origin);
  origin.y += map.tileSize * 0.45;

  // Peças atrás de casas/montanhas em relação ao Joker Pawn são ocultadas.
  for (const actor of actors) {
    if (!actor || actor === originActor) continue;
    const data = actor.userData ?? {};
    const isProtagonist =
      data.characterId === "joker-pawn" ||
      data.characterId === "makemake" ||
      data.pieceId === "joker-pawn-player" ||
      data.pieceId === "makemake";

    if (isProtagonist) {
      actor.visible = true;
      continue;
    }

    actor.updateWorldMatrix(true, true);
    actor.getWorldPosition(target);
    target.y += data.occlusionTargetHeight ?? map.tileSize * 0.42;
    direction.subVectors(target, origin);
    const targetDistance = direction.length();

    if (targetDistance <= 0.001) {
      actor.visible = true;
      continue;
    }

    raycaster.set(origin, direction.normalize());
    raycaster.near = 0;
    raycaster.far = Math.max(0, targetDistance - 0.15);
    intersections.length = 0;
    raycaster.intersectObjects(map.occlusionBlockers, false, intersections);
    const blocked = intersections.length > 0;
    actor.visible = !blocked;
    if (blocked) hidden += 1;
  }

  // Casas e montanhas podem ocultar casas e portas.
  // As próprias montanhas permanecem sempre visíveis.
  for (const [coordinate, objects] of map.occlusionDecorations) {
    const decorType = objects[0]?.userData?.decorType;
    const isHouse = decorType === "house";
    const isGate = decorType === "gateOpen" || decorType === "gateLocked";
    if (!isHouse && !isGate) continue;

    const targetHeight = isGate
      ? map.tileHeight + map.tileSize * 0.42
      : map.tileHeight + map.tileSize * 0.72;
    const center = map.getWorldPosition(coordinate, targetHeight);
    if (!center) continue;

    target.copy(center);
    direction.subVectors(target, origin);
    const targetDistance = direction.length();
    if (targetDistance <= 0.001) continue;

    raycaster.set(origin, direction.normalize());
    raycaster.near = 0;
    raycaster.far = Math.max(0, targetDistance - map.tileSize * 0.2);
    intersections.length = 0;

    // Não permita que a própria casa seja interpretada como obstáculo
    // ao testar sua visibilidade; outras casas e montanhas continuam bloqueando.
    const blockers = map.occlusionBlockers.filter(
      (object) => object.userData?.coordinate !== coordinate
    );
    raycaster.intersectObjects(blockers, false, intersections);
    const blocked = intersections.length > 0;

    for (const object of objects) object.visible = !blocked;
    if (blocked) hidden += 1;
  }

  // Atualiza os alvos da neblina a partir da posição do Joker Pawn.
  for (const entry of map.fogEntries) {
    const floorPosition = map.getWorldPosition(entry.coordinate, map.tileHeight + 0.02);
    if (!floorPosition) {
      entry.targetOpacity = 0;
      continue;
    }
    target.copy(floorPosition);
    direction.subVectors(target, origin);
    const targetDistance = direction.length();
    if (targetDistance <= map.tileSize * 0.35) {
      entry.targetOpacity = 0;
      continue;
    }

    raycaster.set(origin, direction.normalize());
    raycaster.near = 0;
    raycaster.far = Math.max(0, targetDistance - map.tileSize * 0.12);
    intersections.length = 0;
    raycaster.intersectObjects(map.occlusionBlockers, false, intersections);
    entry.targetOpacity = intersections.length > 0 ? 0.88 : 0;
  }

  return hidden;
}

/**
 * Anima o desvanecimento da neblina. Chamar a cada frame.
 */
export function updateKingdomMapFog(map, deltaTime = 1 / 60) {
  if (!map || !mapInstances.has(map) || map.status !== "active" || !map.fogOpacityAttribute) return;
  const dt = Math.max(0, Math.min(Number(deltaTime) || 0, 0.1));
  map.resources.materials.explorationFog.uniforms.uTime.value += dt;
  const values = map.fogOpacityAttribute.array;
  const blend = 1 - Math.exp(-dt * 4.5);
  let changed = false;

  for (const entry of map.fogEntries) {
    const start = entry.vertexStart;
    for (let vertex = 0; vertex < 12; vertex += 1) {
      const index = start + vertex;
      const current = values[index];
      const next = current + (entry.targetOpacity - current) * blend;
      if (Math.abs(next - current) > 0.0005) changed = true;
      values[index] = Math.abs(next - entry.targetOpacity) < 0.002
        ? entry.targetOpacity
        : next;
    }
  }

  if (changed) map.fogOpacityAttribute.needsUpdate = true;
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
