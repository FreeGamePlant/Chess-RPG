// modules/characters/joker.js
// Peça Joker: distinta do protagonista Joker Pawn.

export const JOKER_CHARACTER = Object.freeze({
  id: "joker",
  name: "Joker",
  pieceType: "joker",
  role: "special-chess-piece",
  movementProfile: "king",
  description: "Peça especial Joker, distinta de Joker Pawn.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar um Joker.");
  }
}

function createFigure(THREE, options = {}) {
  const primary = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0x6d4aa1,
    roughness: 0.75,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0xe0bd56,
    roughness: 0.65,
  });
  const root = new THREE.Group();
  root.name = "Joker";

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.38, 0.82, 16),
    primary
  );
  body.name = "body";
  body.position.y = 0.62;
  root.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.27, 18, 14),
    primary
  );
  head.name = "head";
  head.position.y = 1.23;
  root.add(head);

  const mask = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.12, 0.08),
    accent
  );
  mask.name = "faceAccent";
  mask.position.set(0, 1.25, 0.23);
  root.add(mask);

  const cap = new THREE.Mesh(
    new THREE.ConeGeometry(0.3, 0.52, 12),
    accent
  );
  cap.name = "cap";
  cap.position.y = 1.62;
  root.add(cap);

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  root.userData.characterId = JOKER_CHARACTER.id;
  return root;
}

export function createJokerWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "JokerWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createJokerBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "JokerBattleModel";
  model.userData.characterId = JOKER_CHARACTER.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.61, 0.14, 20),
    new THREE.MeshStandardMaterial({ color: options.baseColor ?? 0x444444 })
  );
  base.name = "battleBase";
  base.position.y = 0.07;
  model.add(base);

  const figure = createFigure(THREE, options);
  figure.name = "battleCharacter";
  figure.position.y = 0.14;
  figure.scale.setScalar(0.55);
  model.add(figure);

  model.scale.setScalar(options.scale ?? 1);
  model.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return model;
}

export function getJokerDefinition() {
  return { ...JOKER_CHARACTER };
}
