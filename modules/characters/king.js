// modules/characters/king.js
// Modelo visual inicial da peça Rei.

export const KING_CHARACTER = Object.freeze({
  id: "king",
  name: "Rei",
  pieceType: "king",
  role: "chess-piece",
  movementProfile: "king",
  description: "Personagem-base para representar a peça Rei.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar um Rei.");
  }
}

function createFigure(THREE, options = {}) {
  const primary = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0x657b91,
    roughness: 0.74,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0xd8bd75,
    metalness: 0.28,
    roughness: 0.58,
  });
  const root = new THREE.Group();
  root.name = "King";

  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.46, 1.05, 20),
    primary
  );
  robe.name = "royalRobe";
  robe.position.y = 0.66;
  root.add(robe);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 18, 14),
    primary
  );
  head.name = "head";
  head.position.y = 1.36;
  root.add(head);

  const crown = new THREE.Mesh(
    new THREE.CylinderGeometry(0.29, 0.32, 0.18, 16),
    accent
  );
  crown.name = "crown";
  crown.position.y = 1.65;
  root.add(crown);

  const verticalCross = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.34, 0.09),
    accent
  );
  verticalCross.name = "crownCrossVertical";
  verticalCross.position.y = 1.91;
  root.add(verticalCross);

  const horizontalCross = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.09, 0.09),
    accent
  );
  horizontalCross.name = "crownCrossHorizontal";
  horizontalCross.position.y = 1.96;
  root.add(horizontalCross);

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  root.userData.characterId = KING_CHARACTER.id;
  return root;
}

export function createKingWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "KingWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createKingBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "KingBattleModel";
  model.userData.characterId = KING_CHARACTER.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.14, 24),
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

export function getKingDefinition() {
  return { ...KING_CHARACTER };
}
