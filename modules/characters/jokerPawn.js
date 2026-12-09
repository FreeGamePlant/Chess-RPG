// modules/characters/jokerPawn.js
// Joker Pawn — protagonista em forma de peça de xadrez antropomórfica.
// Sem braços ou pernas: corpo de peão arredondado, capa e chapéu de duas pontas.

export const JOKER_PAWN = Object.freeze({
  id: "joker-pawn",
  name: "Joker Pawn",
  pieceType: "jokerPawn",
  role: "protagonist",
  archetype: "jester-pawn",
  description: "O filho mais novo de Iales: brincalhão, inocente e desajeitado, determinado a explorar as dimensões do multiverso dos mortos.",
  weapon: "dice-staff",
  movementProfile: "pawn",
  control: "player",
  appearance: [
    "chapéu de bobo da corte com duas pontas",
    "metade direita da cabeça preta",
    "metade esquerda da cabeça branca",
    "corpo cinza em formato de peão",
    "capa cinza-clara",
  ],
  progression: { evolutionTrigger: "coringada", permanentAfterEvolution: true },
});

const COLORS = Object.freeze({
  black: 0x17171b,
  white: 0xf3f0e8,
  gray: 0x777b83,
  lightGray: 0xc9cbd0,
  darkGray: 0x555961,
  staff: 0x8b7355,
  dice: 0xf2f0e9,
  base: 0x44464c,
});

function makeMaterial(THREE, color, roughness = 0.78) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

function addMesh(THREE, parent, geometry, mat, name, position, rotation = null) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = name;
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createCapePanel(THREE, parent, mat, name, side) {
  const shape = new THREE.Shape();
  shape.moveTo(side * 0.06, 1.18);
  shape.lineTo(side * 0.25, 1.1);
  shape.lineTo(side * 0.49, 0.2);
  shape.lineTo(side * 0.08, 0.16);
  shape.closePath();
  const panel = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
  panel.name = name;
  panel.position.z = -0.25;
  panel.material.side = THREE.DoubleSide;
  panel.castShadow = true;
  panel.receiveShadow = true;
  parent.add(panel);
}

function createCharacterBody(THREE, options = {}) {
  const colors = { ...COLORS, ...(options.colors ?? {}) };
  const black = makeMaterial(THREE, colors.black);
  const white = makeMaterial(THREE, colors.white);
  const gray = makeMaterial(THREE, colors.gray);
  const lightGray = makeMaterial(THREE, colors.lightGray);
  const darkGray = makeMaterial(THREE, colors.darkGray);
  const staff = makeMaterial(THREE, colors.staff);
  const dice = makeMaterial(THREE, colors.dice);

  const root = new THREE.Group();
  root.name = "JokerPawnChessPiece";

  // Capa cinza-clara em duas abas atrás do corpo.
  createCapePanel(THREE, root, lightGray, "leftLightGrayCape", -1);
  createCapePanel(THREE, root, lightGray, "rightLightGrayCape", 1);

  // Base larga e corpo afunilado: silhueta clássica de um peão.
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.23, 0.52, 0.78, 24),
    gray,
    "roundedPawnBody",
    [0, 0.58, 0]
  );
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.47, 0.5, 0.13, 24),
    darkGray,
    "pawnBase",
    [0, 0.16, 0]
  );
  addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.29, 24, 18),
    gray,
    "neckBall",
    [0, 1.08, 0]
  );

  // Cabeça dividida em duas metades verticais: esquerda branca, direita preta.
  const leftHalf = addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.32, 24, 18),
    white,
    "whiteLeftHalfHead",
    [-0.16, 1.48, 0]
  );
  leftHalf.scale.set(0.5, 1, 1.02);

  const rightHalf = addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.32, 24, 18),
    black,
    "blackRightHalfHead",
    [0.16, 1.48, 0]
  );
  rightHalf.scale.set(0.5, 1, 1.02);

  // Chapéu de bobo da corte com exatamente duas pontas.
  addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.3, 20, 12),
    darkGray,
    "jesterHatCap",
    [0, 1.72, 0]
  );
  const leftTip = addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.12, 0.48, 12),
    white,
    "whiteLeftHatTip",
    [-0.22, 2.0, 0]
  );
  leftTip.rotation.z = 0.48;
  const rightTip = addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.12, 0.48, 12),
    black,
    "blackRightHatTip",
    [0.22, 2.0, 0]
  );
  rightTip.rotation.z = -0.48;

  // Cajado dos dados preservado como acessório lateral, sem braço.
  const staffObject = new THREE.Group();
  staffObject.name = "floatingDiceStaff";
  staffObject.position.set(0.58, 0.76, 0.02);
  staffObject.rotation.z = -0.12;
  root.add(staffObject);
  addMesh(
    THREE, staffObject,
    new THREE.CylinderGeometry(0.025, 0.035, 1.05, 8),
    staff,
    "diceStaffHandle",
    [0, 0.25, 0]
  );
  addMesh(
    THREE, staffObject,
    new THREE.BoxGeometry(0.23, 0.23, 0.23),
    dice,
    "staffDice",
    [0, 0.88, 0]
  );

  root.userData.characterId = JOKER_PAWN.id;
  root.userData.visualStyle = "two-tone-jester-chess-piece";
  return root;
}

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh || !THREE?.Shape) {
    throw new TypeError("Informe o namespace Three.js para criar Joker Pawn.");
  }
}

export function createJokerPawnWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createCharacterBody(THREE, options);
  model.name = "JokerPawnWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createJokerPawnBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "JokerPawnBattleModel";
  model.userData.characterId = JOKER_PAWN.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.16, 24),
    makeMaterial(THREE, options.baseColor ?? COLORS.base)
  );
  base.name = "battleBase";
  base.position.y = 0.08;
  base.castShadow = true;
  base.receiveShadow = true;
  model.add(base);

  const character = createCharacterBody(THREE, options);
  character.name = "battleCharacter";
  character.position.y = 0.16;
  character.scale.setScalar(0.55);
  model.add(character);
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function getJokerPawnDefinition() {
  return { ...JOKER_PAWN, appearance: [...JOKER_PAWN.appearance], progression: { ...JOKER_PAWN.progression } };
}
