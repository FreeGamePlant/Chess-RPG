// modules/characters/jokerPawn.js
// Define Joker Pawn e cria suas representações 3D.
// As regras de movimento pertencem a modules/chess/;
// este arquivo cuida da identidade do personagem e de sua apresentação visual.

export const JOKER_PAWN = Object.freeze({
  id: "joker-pawn",
  name: "Joker Pawn",
  pieceType: "jokerPawn",
  role: "protagonist",
  archetype: "jester-pawn",
  description:
    "O filho mais novo de Iales: um peão antropomórfico brincalhão, inocente e desajeitado, que deseja explorar as dimensões do multiverso dos mortos.",
  weapon: "dice-staff",
  movementProfile: "pawn",
  control: "player",
  progression: {
    evolutionTrigger: "coringada",
    permanentAfterEvolution: true,
  },
});

const DEFAULT_COLORS = Object.freeze({
  body: 0xd8d8d8,
  accent: 0x777777,
  staff: 0x8b7355,
  dice: 0xf2f2f2,
  base: 0x444444,
});

// Materiais e cores podem ser substituídos quando a identidade visual final
// do personagem for definida. Nenhuma paleta provisória é tratada como canon.
function createMaterials(THREE, colors = {}) {
  const palette = { ...DEFAULT_COLORS, ...colors };

  return {
    body: new THREE.MeshStandardMaterial({
      color: palette.body,
      roughness: 0.72,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: palette.accent,
      roughness: 0.78,
    }),
    staff: new THREE.MeshStandardMaterial({
      color: palette.staff,
      roughness: 0.7,
    }),
    dice: new THREE.MeshStandardMaterial({
      color: palette.dice,
      roughness: 0.55,
    }),
    base: new THREE.MeshStandardMaterial({
      color: palette.base,
      roughness: 0.85,
    }),
  };
}

function addMesh(THREE, group, geometry, material, name, position, scale) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(...position);

  if (scale) {
    mesh.scale.set(...scale);
  }

  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

// Modelo-base em escala de personagem para exploração 3D.
function createCharacterBody(THREE, materials) {
  const group = new THREE.Group();
  group.name = "JokerPawn";

  addMesh(
    THREE, group,
    new THREE.SphereGeometry(0.34, 20, 16),
    materials.body,
    "head",
    [0, 1.72, 0]
  );

  addMesh(
    THREE, group,
    new THREE.CylinderGeometry(0.2, 0.43, 0.78, 16),
    materials.body,
    "pawnBody",
    [0, 1.08, 0]
  );

  addMesh(
    THREE, group,
    new THREE.CylinderGeometry(0.13, 0.16, 0.48, 12),
    materials.body,
    "leftLeg",
    [-0.16, 0.34, 0]
  );

  addMesh(
    THREE, group,
    new THREE.CylinderGeometry(0.13, 0.16, 0.48, 12),
    materials.body,
    "rightLeg",
    [0.16, 0.34, 0]
  );

  addMesh(
    THREE, group,
    new THREE.CylinderGeometry(0.09, 0.11, 0.58, 12),
    materials.body,
    "leftArm",
    [-0.38, 1.12, 0],
    [1, 1, 1]
  ).rotation.z = -0.48;

  addMesh(
    THREE, group,
    new THREE.CylinderGeometry(0.09, 0.11, 0.58, 12),
    materials.body,
    "rightArm",
    [0.38, 1.12, 0],
    [1, 1, 1]
  ).rotation.z = 0.48;

  // Adereços simples de bobo da corte: dois pontas no gorro.
  addMesh(
    THREE, group,
    new THREE.SphereGeometry(0.28, 16, 12),
    materials.accent,
    "jesterCap",
    [0, 2.02, 0]
  );

  const leftTip = addMesh(
    THREE, group,
    new THREE.ConeGeometry(0.11, 0.48, 12),
    materials.accent,
    "leftHatTip",
    [-0.22, 2.28, 0]
  );
  leftTip.rotation.z = 0.55;

  const rightTip = addMesh(
    THREE, group,
    new THREE.ConeGeometry(0.11, 0.48, 12),
    materials.accent,
    "rightHatTip",
    [0.22, 2.28, 0]
  );
  rightTip.rotation.z = -0.55;

  // Cajado com dado na extremidade.
  addMesh(
    THREE, group,
    new THREE.CylinderGeometry(0.035, 0.035, 1.25, 8),
    materials.staff,
    "diceStaff",
    [0.72, 0.86, 0]
  );

  addMesh(
    THREE, group,
    new THREE.BoxGeometry(0.25, 0.25, 0.25),
    materials.dice,
    "staffDice",
    [0.72, 1.56, 0]
  );

  return group;
}

function validateThree(THREE) {
  if (
    !THREE ||
    typeof THREE.Group !== "function" ||
    typeof THREE.Mesh !== "function"
  ) {
    throw new TypeError(
      "Informe o namespace Three.js para criar o modelo de Joker Pawn."
    );
  }
}

// Representação completa usada durante a exploração do mundo.
export function createJokerPawnWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const materials = createMaterials(THREE, options.colors);
  const model = createCharacterBody(THREE, materials);
  model.name = "JokerPawnWorldModel";
  model.userData.characterId = JOKER_PAWN.id;
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

// Representação de batalha: miniatura do personagem sobre uma base.
export function createJokerPawnBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const materials = createMaterials(THREE, options.colors);
  const model = new THREE.Group();
  model.name = "JokerPawnBattleModel";
  model.userData.characterId = JOKER_PAWN.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.16, 24),
    materials.base
  );
  base.name = "battleBase";
  base.position.y = 0.08;
  base.castShadow = true;
  base.receiveShadow = true;
  model.add(base);

  const character = createCharacterBody(THREE, materials);
  character.name = "battleCharacter";
  character.position.y = 0.16;
  character.scale.setScalar(0.55);
  model.add(character);

  model.scale.setScalar(options.scale ?? 1);
  return model;
}

// Retorna uma cópia simples dos dados para sistemas que precisem consultá-los.
export function getJokerPawnDefinition() {
  return {
    ...JOKER_PAWN,
    progression: { ...JOKER_PAWN.progression },
  };
}
