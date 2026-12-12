// modules/characters/jokerPawn.js
// Joker Pawn — protagonista em forma de peão de xadrez e bobo da corte.

export const JOKER_PAWN = Object.freeze({
  id: "joker-pawn",
  name: "Joker Pawn",
  pieceType: "jester",
  pieceTypeName: "Bobo da Corte",
  role: "protagonist",
  archetype: "jester-pawn",
  description: "O filho mais novo de Iales: brincalhão, inocente e desajeitado, determinado a explorar as dimensões do multiverso dos mortos.",
  weapon: "dice-staff",
  movementProfile: "jester",
  control: "player",
  appearance: [
    "chapéu de bobo da corte preto e branco com duas pontas longas",
    "cabeça esférica dividida verticalmente em branco e preto",
    "corpo cinza com silhueta clássica de peão",
    "argola de pescoço cinza-escura em formato de gola de bobo da corte",
    "capa cinza-clara inclinada para trás",
    "cajado com dado de seis faces apoiado no chão",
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

function makeMaterial(THREE, color, roughness = 0.86) {
  return new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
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

function createCape(THREE, parent, mat) {
  const shape = new THREE.Shape();
  shape.moveTo(-0.19, 1.14);
  shape.lineTo(0.19, 1.14);
  shape.lineTo(0.43, 0.2);
  shape.lineTo(-0.43, 0.2);
  shape.closePath();

  const cape = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
  cape.name = "lightGrayCape";
  cape.position.set(0, 0, -0.7);
  cape.rotation.x = 0.50;
  cape.material.side = THREE.DoubleSide;
  cape.castShadow = true;
  cape.receiveShadow = true;
  parent.add(cape);
}

function createJesterCollar(THREE, parent, material) {
  const collar = new THREE.Group();
  collar.name = "darkGrayJesterRuff";
  collar.position.set(0, 1.12, 0);
  collar.rotation.z = 0.08;
  collar.rotation.x = -0.05;
  parent.add(collar);

  const ring = addMesh(
    THREE, collar,
    new THREE.TorusGeometry(0.285, 0.065, 7, 16),
    material,
    "ruffBaseRing",
    [0, 0, 0],
    [Math.PI / 2, 0, 0]
  );
  ring.scale.set(1, 1, 0.82);

  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * Math.PI * 2;
    const ruffle = addMesh(
      THREE, collar,
      new THREE.ConeGeometry(0.075, 0.16, 4),
      material,
      `ruffFold${i + 1}`,
      [Math.cos(angle) * 0.29, Math.sin(angle) * 0.035, Math.sin(angle) * 0.29]
    );
    ruffle.rotation.z = -Math.cos(angle) * 0.45;
    ruffle.rotation.x = Math.sin(angle) * 0.45;
  }
}

function createHatSymbol(THREE, parent, black, white) {
  // Símbolo de Iales: lua escura acompanhada pelos pontos branco e preto.
  addMesh(
    THREE, parent,
    new THREE.SphereGeometry(0.105, 8, 6),
    black,
    "ialesMoonSymbol",
    [0, 1.68, 0.285]
  );
  addMesh(
    THREE, parent,
    new THREE.SphereGeometry(0.075, 8, 6),
    white,
    "ialesMoonCutout",
    [0.055, 1.72, 0.335]
  );
  addMesh(
    THREE, parent,
    new THREE.SphereGeometry(0.035, 6, 4),
    black,
    "ialesBlackDot",
    [-0.105, 1.64, 0.31]
  );
  addMesh(
    THREE, parent,
    new THREE.SphereGeometry(0.035, 6, 4),
    white,
    "ialesWhiteDot",
    [0.105, 1.64, 0.31]
  );
}

function createHatTip(THREE, parent, black, white, side) {
  const tip = addMesh(
    THREE, parent,
    new THREE.ConeGeometry(0.145, 0.62, 6),
    black,
    side < 0 ? "leftBlackJesterHatTip" : "rightBlackJesterHatTip",
    [side * 0.31, 2.04, 0],
    [0, 0, -side * 0.58]
  );

  // Ponto solar branco no meio da ponta preta.
  addMesh(
    THREE, parent,
    new THREE.SphereGeometry(0.045, 6, 4),
    white,
    side < 0 ? "leftSunWhiteDot" : "rightSunWhiteDot",
    [side * 0.32, 2.1, 0.125]
  );

  // Pom-pom branco arredondado na extremidade exterior.
  addMesh(
    THREE, parent,
    new THREE.SphereGeometry(0.105, 8, 6),
    white,
    side < 0 ? "leftWhitePomPom" : "rightWhitePomPom",
    [side * 0.48, 2.31, 0]
  );
  tip.userData.bendsOutward = true;
}

function addDicePips(THREE, parent, black) {
  const offset = 0.117;
  const radius = 0.018;
  const faces = [
    { normal: [0, 0, 1], right: [1, 0, 0], up: [0, 1, 0], count: 1 },
    { normal: [0, 0, -1], right: [-1, 0, 0], up: [0, 1, 0], count: 2 },
    { normal: [1, 0, 0], right: [0, 0, -1], up: [0, 1, 0], count: 3 },
    { normal: [-1, 0, 0], right: [0, 0, 1], up: [0, 1, 0], count: 4 },
    { normal: [0, 1, 0], right: [1, 0, 0], up: [0, 0, -1], count: 5 },
    { normal: [0, -1, 0], right: [1, 0, 0], up: [0, 0, 1], count: 6 },
  ];
  const patterns = {
    1: [[0, 0]],
    2: [[-1, -1], [1, 1]],
    3: [[-1, -1], [0, 0], [1, 1]],
    4: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
    5: [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]],
    6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
  };

  for (const face of faces) {
    for (const [u, v] of patterns[face.count]) {
      const position = [
        face.normal[0] * offset + face.right[0] * u * 0.052 + face.up[0] * v * 0.052,
        face.normal[1] * offset + face.right[1] * u * 0.052 + face.up[1] * v * 0.052,
        face.normal[2] * offset + face.right[2] * u * 0.052 + face.up[2] * v * 0.052,
      ];
      const pip = addMesh(
        THREE, parent,
        new THREE.SphereGeometry(radius, 6, 4),
        black,
        `diceFace${face.count}Pip`,
        position
      );
      pip.scale.set(1, 1, 0.35);
      if (Math.abs(face.normal[0]) > 0) pip.rotation.y = Math.PI / 2;
      if (Math.abs(face.normal[1]) > 0) pip.rotation.x = Math.PI / 2;
    }
  }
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

  createCape(THREE, root, lightGray);

  // Corpo com perfil de peão: base larga, cintura afunilada e pescoço estreito.
  const pawnProfile = [
    new THREE.Vector2(0.46, 0.16),
    new THREE.Vector2(0.52, 0.22),
    new THREE.Vector2(0.47, 0.32),
    new THREE.Vector2(0.34, 0.48),
    new THREE.Vector2(0.23, 0.7),
    new THREE.Vector2(0.2, 0.88),
    new THREE.Vector2(0.23, 1.0),
    new THREE.Vector2(0.29, 1.08),
  ];
  addMesh(
    THREE, root,
    new THREE.LatheGeometry(pawnProfile, 10),
    gray,
    "classicPawnSilhouetteBody",
    [0, 0, 0]
  );
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.47, 0.5, 0.13, 10),
    darkGray,
    "pawnBase",
    [0, 0.16, 0]
  );

  createJesterCollar(THREE, root, darkGray);

  // Cabeça esférica: vista de frente (+Z), a metade esquerda é preta e a direita é branca.
  addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.32, 12, 8, Math.PI / 2, Math.PI),
    black,
    "blackLeftFrontHalfHead",
    [0, 1.39, 0]
  );
  addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.32, 12, 8, Math.PI * 1.5, Math.PI),
    white,
    "whiteRightFrontHalfHead",
    [0, 1.39, 0]
  );

  // Olhos ovais e planos na face frontal (+Z), com cores invertidas em cada metade.
  const blackEye = addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.052, 12, 8),
    black,
    "blackEyeOnWhiteFace",
    [-0.155, 1.405, 0.278]
  );
  blackEye.scale.set(1, 1.35, 0.22);
  const whiteEye = addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.052, 12, 8),
    white,
    "whiteEyeOnBlackFace",
    [0.155, 1.405, 0.278]
  );
  whiteEye.scale.set(1, 1.35, 0.22);

  // Centro branco do chapéu e seus símbolos.
  addMesh(
    THREE, root,
    new THREE.SphereGeometry(0.3, 10, 7),
    white,
    "whiteCentralJesterHat",
    [0, 1.63, 0]
  );
  createHatSymbol(THREE, root, black, white);
  createHatTip(THREE, root, black, white, -1);
  createHatTip(THREE, root, black, white, 1);

  // Cajado vertical apoiado no chão, com dado cúbico e seis faces numeradas.
  const staffObject = new THREE.Group();
  staffObject.name = "groundedSixSidedDiceStaff";
  staffObject.position.set(0.58, 0.76, 0.02);
  staffObject.rotation.z = -0.08;
  root.add(staffObject);

  addMesh(
    THREE, staffObject,
    new THREE.CylinderGeometry(0.025, 0.035, 1.5, 6),
    staff,
    "diceStaffHandle",
    [0, -0.01, 0]
  );
  const die = addMesh(
    THREE, staffObject,
    new THREE.BoxGeometry(0.23, 0.23, 0.23),
    dice,
    "sixSidedDice",
    [0, 0.84, 0]
  );
  die.rotation.set(0.12, 0.18, 0.08);
  addDicePips(THREE, die, black);

  const eyeGlows = [-0.155, 0.155].map((x, index) => {
    const glow = new THREE.PointLight(0xffffff, 0.15, 0.62);
    glow.name = index === 0 ? "jokerPawnLeftEyeGlow" : "jokerPawnRightEyeGlow";
    glow.position.set(x, 1.405, 0.34);
    root.add(glow);
    return glow;
  });
  const diceGlow = new THREE.PointLight(0xaedfff, 0.55, 1.15);
  diceGlow.name = "jokerPawnDiceGlow";
  diceGlow.position.set(0.58, 1.6, 0.12);
  staffObject.add(diceGlow);
  const diceGlowMaterial = new THREE.MeshBasicMaterial({ color: 0xd8f4ff, transparent: true, opacity: 0.08 });
  const diceHalo = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), diceGlowMaterial);
  diceHalo.name = "diceSoftBlueHalo";
  diceHalo.position.copy(die.position);
  staffObject.add(diceHalo);

  root.userData.characterId = JOKER_PAWN.id;
  root.userData.visualStyle = "low-poly-3d-pixel-jester-pawn";
  root.userData.updateAnimation = (timeSeconds) => {
    const t = Number(timeSeconds) || 0;
    // Piscadas lentas e desencontradas, sem alterar a geometria da cabeça.
    const blink = (phase, duration = 0.22) => {
      const cycle = (t + phase) % 5.8;
      if (cycle > 5.8 - duration) return Math.max(0.08, Math.abs((cycle - (5.8 - duration / 2)) / (duration / 2)));
      return 1;
    };
    blackEye.scale.y = 1.35 * blink(0);
    whiteEye.scale.y = 1.35 * blink(0.12);
    eyeGlows.forEach((glow, index) => {
      glow.intensity = 0.14 + Math.sin(t * 1.3 + index * 0.25) * 0.025;
    });
    diceGlow.intensity = 0.48 + Math.sin(t * 1.7) * 0.12;
    diceHalo.material.opacity = 0.06 + (Math.sin(t * 1.7) + 1) * 0.025;
    diceHalo.scale.setScalar(0.9 + (Math.sin(t * 1.7) + 1) * 0.08);
  };
  return root;
}

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh || !THREE?.Shape || !THREE?.LatheGeometry) {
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
    new THREE.CylinderGeometry(0.62, 0.68, 0.16, 10),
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
