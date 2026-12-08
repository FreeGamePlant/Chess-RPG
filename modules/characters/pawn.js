// modules/characters/pawn.js
// Modelo-base para peões comuns. Joker Pawn possui um módulo próprio.

export const PAWN_CHARACTER = Object.freeze({
  id: "pawn",
  name: "Peão",
  pieceType: "pawn",
  role: "chess-piece",
  movementProfile: "pawn",
  description: "Personagem-base para representar os peões comuns do tabuleiro.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar um Peão.");
  }
}

function createFigure(THREE, options = {}) {
  const primary = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0xc8c8c8,
    roughness: 0.78,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0x666666,
    roughness: 0.78,
  });
  const root = new THREE.Group();
  root.name = "Pawn";

  const parts = [
    ["head", new THREE.SphereGeometry(0.28, 18, 14), primary, [0, 1.55, 0]],
    ["body", new THREE.CylinderGeometry(0.18, 0.34, 0.72, 16), primary, [0, 0.98, 0]],
    ["leftLeg", new THREE.CylinderGeometry(0.1, 0.13, 0.42, 10), primary, [-0.13, 0.38, 0]],
    ["rightLeg", new THREE.CylinderGeometry(0.1, 0.13, 0.42, 10), primary, [0.13, 0.38, 0]],
    ["collar", new THREE.TorusGeometry(0.23, 0.045, 8, 18), accent, [0, 1.35, 0]],
  ];

  for (const [name, geometry, material, position] of parts) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name;
    mesh.position.set(...position);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  root.userData.characterId = PAWN_CHARACTER.id;
  return root;
}

export function createPawnWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "PawnWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createPawnBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "PawnBattleModel";
  model.userData.characterId = PAWN_CHARACTER.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.52, 0.58, 0.14, 20),
    new THREE.MeshStandardMaterial({ color: options.baseColor ?? 0x444444 })
  );
  base.name = "battleBase";
  base.position.y = 0.07;
  base.castShadow = true;
  base.receiveShadow = true;
  model.add(base);

  const figure = createFigure(THREE, options);
  figure.name = "battleCharacter";
  figure.position.y = 0.14;
  figure.scale.setScalar(0.55);
  model.add(figure);

  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function getPawnDefinition() {
  return { ...PAWN_CHARACTER };
}
