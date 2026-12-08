// modules/characters/queen.js
// Modelo visual inicial da peça Rainha.

export const QUEEN_CHARACTER = Object.freeze({
  id: "queen",
  name: "Rainha",
  pieceType: "queen",
  role: "chess-piece",
  movementProfile: "queen",
  description: "Personagem-base para representar a peça Rainha.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar uma Rainha.");
  }
}

function createFigure(THREE, options = {}) {
  const primary = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0x8f6cab,
    roughness: 0.72,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0xe0c56e,
    metalness: 0.3,
    roughness: 0.55,
  });
  const root = new THREE.Group();
  root.name = "Queen";

  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.48, 1.05, 20),
    primary
  );
  robe.name = "robe";
  robe.position.y = 0.68;
  root.add(robe);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 18, 14),
    primary
  );
  head.name = "head";
  head.position.y = 1.38;
  root.add(head);

  const crownBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.32, 0.12, 16),
    accent
  );
  crownBase.name = "crownBase";
  crownBase.position.y = 1.65;
  root.add(crownBase);

  for (let index = 0; index < 5; index += 1) {
    const angle = (index / 5) * Math.PI * 2;
    const point = new THREE.Mesh(
      new THREE.ConeGeometry(0.07, 0.28, 8),
      accent
    );
    point.name = `crownPoint${index + 1}`;
    point.position.set(Math.cos(angle) * 0.22, 1.82, Math.sin(angle) * 0.22);
    root.add(point);
  }

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  root.userData.characterId = QUEEN_CHARACTER.id;
  return root;
}

export function createQueenWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "QueenWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createQueenBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "QueenBattleModel";
  model.userData.characterId = QUEEN_CHARACTER.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.6, 0.66, 0.14, 24),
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

export function getQueenDefinition() {
  return { ...QUEEN_CHARACTER };
}
