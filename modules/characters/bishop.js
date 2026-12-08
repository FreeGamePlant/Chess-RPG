// modules/characters/bishop.js
// Modelo visual inicial da peça Bispo.

export const BISHOP_CHARACTER = Object.freeze({
  id: "bishop",
  name: "Bispo",
  pieceType: "bishop",
  role: "chess-piece",
  movementProfile: "bishop",
  description: "Personagem-base para representar a peça Bispo.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar um Bispo.");
  }
}

function createFigure(THREE, options = {}) {
  const robe = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0x777b91,
    roughness: 0.82,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0xc4a45c,
    metalness: 0.25,
    roughness: 0.6,
  });
  const root = new THREE.Group();
  root.name = "Bishop";

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.43, 0.95, 18),
    robe
  );
  body.name = "robe";
  body.position.y = 0.65;
  root.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 18, 14),
    robe
  );
  head.name = "head";
  head.position.y = 1.32;
  root.add(head);

  const mitre = new THREE.Mesh(
    new THREE.ConeGeometry(0.25, 0.52, 16),
    trim
  );
  mitre.name = "bishopMitre";
  mitre.position.y = 1.68;
  root.add(mitre);

  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(0.23, 0.045, 8, 18),
    trim
  );
  collar.name = "collar";
  collar.position.y = 1.13;
  root.add(collar);

  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.09, 0.58, 10),
      robe
    );
    arm.name = side < 0 ? "leftArm" : "rightArm";
    arm.position.set(side * 0.31, 0.82, 0);
    arm.rotation.z = side * 0.42;
    root.add(arm);
  }

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  root.userData.characterId = BISHOP_CHARACTER.id;
  return root;
}

export function createBishopWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "BishopWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createBishopBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "BishopBattleModel";
  model.userData.characterId = BISHOP_CHARACTER.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.56, 0.62, 0.14, 20),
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

export function getBishopDefinition() {
  return { ...BISHOP_CHARACTER };
}
