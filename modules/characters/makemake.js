// modules/characters/makemake.js
// Define Makemake e cria suas representações para exploração e batalha.
// O comportamento de acompanhamento e o uso efetivo dos poderes pertencem
// aos sistemas de mundo e batalha, não ao módulo de renderização.

export const MAKEMAKE = Object.freeze({
  id: "makemake",
  name: "Makemake",
  pieceType: "magician",
  role: "companion",
  description:
    "Filho mais velho de Iales, irmão de Joker Pawn. É uma raposa antropomórfica vermelha, inteligente, séria, sarcástica e racional.",
  appearance: [
    "corpo vermelho",
    "cartola",
    "terno preto",
    "gravata-borboleta vermelha",
    "varinha mágica",
    "tentáculos negros",
    "capa negra",
  ],
  control: "automatic",
  followTarget: "joker-pawn",
  movementProfile: "magician",
  resource: "aura",
  abilities: [
    "tentaculada",
    "ilusionismo",
    "extensao-sombria",
    "truque",
    "aprisionamento",
  ],
});

const DEFAULT_COLORS = Object.freeze({
  red: 0xc62828,
  darkRed: 0x8e1717,
  black: 0x171717,
  bowTie: 0xb51224,
  wand: 0x262626,
  eye: 0xf2f2f2,
});

function validateThree(THREE) {
  if (!THREE || typeof THREE.Group !== "function" || typeof THREE.Mesh !== "function") {
    throw new TypeError("Informe o namespace Three.js para criar Makemake.");
  }
}

function makeMaterial(THREE, color, roughness = 0.72) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function addMesh(THREE, group, geometry, material, name, position, rotation) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);

  if (rotation) {
    mesh.rotation.set(...rotation);
  }

  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function createFigure(THREE, colors) {
  const palette = { ...DEFAULT_COLORS, ...colors };
  const materials = {
    red: makeMaterial(THREE, palette.red),
    darkRed: makeMaterial(THREE, palette.darkRed),
    black: makeMaterial(THREE, palette.black),
    bowTie: makeMaterial(THREE, palette.bowTie),
    wand: makeMaterial(THREE, palette.wand),
    eye: makeMaterial(THREE, palette.eye, 0.35),
  };

  const root = new THREE.Group();
  root.name = "Makemake";

  // Capa negra atrás do corpo.
  addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.72, 1.65, 4),
    materials.black,
    "blackCape",
    [0, 1.05, -0.34],
    [Math.PI / 2, 0, Math.PI / 4]
  );

  // Pernas e terno.
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.19, 0.24, 0.78, 12),
    materials.black,
    "suitBody",
    [0, 1.12, 0]
  );
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.105, 0.13, 0.55, 10),
    materials.black,
    "leftLeg",
    [-0.14, 0.38, 0]
  );
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.105, 0.13, 0.55, 10),
    materials.black,
    "rightLeg",
    [0.14, 0.38, 0]
  );

  // Cabeça e focinho da raposa vermelha.
  addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.34, 20, 16),
    materials.red,
    "foxHead",
    [0, 1.86, 0]
  );
  addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.13, 0.35, 12),
    materials.darkRed,
    "foxMuzzle",
    [0, 1.75, 0.29],
    [Math.PI / 2, 0, 0]
  );
  addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.13, 0.42, 12),
    materials.red,
    "leftFoxEar",
    [-0.22, 2.2, 0]
  );
  addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.13, 0.42, 12),
    materials.red,
    "rightFoxEar",
    [0.22, 2.2, 0]
  );

  // Cartola.
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.38, 0.38, 0.08, 20),
    materials.black,
    "hatBrim",
    [0, 2.22, 0]
  );
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.25, 0.29, 0.48, 20),
    materials.black,
    "topHat",
    [0, 2.48, 0]
  );

  // Gravata-borboleta vermelha.
  addMesh(
    THREE, root,
    new THREE.BoxGeometry(0.16, 0.12, 0.08),
    materials.bowTie,
    "bowTieCenter",
    [0, 1.47, 0.2]
  );
  addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.11, 12, 10),
    materials.bowTie,
    "bowTieLeft",
    [-0.13, 1.47, 0.2]
  );
  addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.11, 12, 10),
    materials.bowTie,
    "bowTieRight",
    [0.13, 1.47, 0.2]
  );

  // Braços do terno.
  const leftArm = addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.08, 0.1, 0.62, 10),
    materials.black,
    "leftArm",
    [-0.32, 1.17, 0]
  );
  leftArm.rotation.z = -0.5;

  const rightArm = addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.08, 0.1, 0.62, 10),
    materials.black,
    "rightArm",
    [0.32, 1.17, 0]
  );
  rightArm.rotation.z = 0.5;

  // Varinha mágica.
  const wand = addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.025, 0.035, 0.82, 8),
    materials.wand,
    "magicWand",
    [0.63, 1.28, 0.02]
  );
  wand.rotation.z = -0.35;

  // Tentáculos negros estilizados atrás e nas laterais.
  const tentacleMaterial = materials.black;
  const tentacleCurves = [
    [[-0.18, 1.25, -0.35], [-0.72, 1.55, -0.62], [-0.9, 1.15, -0.7]],
    [[0.18, 1.25, -0.35], [0.72, 1.55, -0.62], [0.9, 1.15, -0.7]],
    [[-0.12, 0.85, -0.38], [-0.72, 0.72, -0.72], [-0.82, 0.38, -0.78]],
    [[0.12, 0.85, -0.38], [0.72, 0.72, -0.72], [0.82, 0.38, -0.78]],
  ];

  tentacleCurves.forEach((points, index) => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    );
    const tentacle = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 16, 0.045, 7, false),
      tentacleMaterial
    );
    tentacle.name = `shadowTentacle${index + 1}`;
    tentacle.castShadow = true;
    tentacle.receiveShadow = true;
    root.add(tentacle);
  });

  root.userData.characterId = MAKEMAKE.id;
  return root;
}

export function createMakemakeWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options.colors);
  model.name = "MakemakeWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createMakemakeBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "MakemakeBattleModel";
  model.userData.characterId = MAKEMAKE.id;
  model.userData.renderMode = "battle";

  const baseMaterial = makeMaterial(THREE, options.baseColor ?? 0x333333, 0.85);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.16, 24),
    baseMaterial
  );
  base.name = "battleBase";
  base.position.y = 0.08;
  base.castShadow = true;
  base.receiveShadow = true;
  model.add(base);

  const character = createFigure(THREE, options.colors);
  character.name = "battleCharacter";
  character.position.y = 0.16;
  character.scale.setScalar(0.55);
  model.add(character);

  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function getMakemakeDefinition() {
  return {
    ...MAKEMAKE,
    appearance: [...MAKEMAKE.appearance],
    abilities: [...MAKEMAKE.abilities],
  };
}
