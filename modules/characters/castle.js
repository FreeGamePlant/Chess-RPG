// modules/characters/castle.js
// Representação visual da peça Torre (Rook no código de xadrez).

export const CASTLE_CHARACTER = Object.freeze({
  id: "castle",
  name: "Torre",
  pieceType: "rook",
  role: "chess-piece",
  movementProfile: "rook",
  description: "Personagem-base para representar a peça Torre.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar uma Torre.");
  }
}

function createFigure(THREE, options = {}) {
  const stone = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0x9299a3,
    roughness: 0.88,
  });
  const detail = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0x555d68,
    roughness: 0.82,
  });
  const root = new THREE.Group();
  root.name = "Castle";

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.46, 1.18, 20),
    stone
  );
  body.name = "towerBody";
  body.position.y = 0.68;
  root.add(body);

  const top = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.42, 0.18, 20),
    detail
  );
  top.name = "towerTop";
  top.position.y = 1.36;
  root.add(top);

  // Quatro ameias simples no topo da torre.
  const battlementPositions = [
    [-0.27, 1.55, 0],
    [0.27, 1.55, 0],
    [0, 1.55, -0.27],
    [0, 1.55, 0.27],
  ];

  battlementPositions.forEach((position, index) => {
    const block = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.28, 0.2),
      stone
    );
    block.name = `battlement${index + 1}`;
    block.position.set(...position);
    root.add(block);
  });

  const baseRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.4, 0.06, 8, 20),
    detail
  );
  baseRing.name = "baseRing";
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.18;
  root.add(baseRing);

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  root.userData.characterId = CASTLE_CHARACTER.id;
  return root;
}

export function createCastleWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "CastleWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createCastleBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "CastleBattleModel";
  model.userData.characterId = CASTLE_CHARACTER.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.64, 0.14, 20),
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

export function getCastleDefinition() {
  return { ...CASTLE_CHARACTER };
}
