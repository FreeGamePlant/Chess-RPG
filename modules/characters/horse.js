// modules/characters/horse.js
// Representação visual da peça Cavalo (Knight no código de xadrez).

export const HORSE_CHARACTER = Object.freeze({
  id: "horse",
  name: "Cavalo",
  pieceType: "knight",
  role: "chess-piece",
  movementProfile: "knight",
  description: "Personagem-base para representar a peça Cavalo.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar um Cavalo.");
  }
}

function createFigure(THREE, options = {}) {
  const primary = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0xb58a62,
    roughness: 0.8,
  });
  const mane = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0x493126,
    roughness: 0.9,
  });
  const root = new THREE.Group();
  root.name = "Horse";

  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.4, 0.95, 16),
    primary
  );
  neck.name = "neck";
  neck.position.set(0, 0.72, 0);
  neck.rotation.z = -0.22;
  root.add(neck);

  const head = new THREE.Mesh(
    new THREE.BoxGeometry(0.48, 0.58, 0.48),
    primary
  );
  head.name = "horseHead";
  head.position.set(0, 1.35, 0.06);
  root.add(head);

  const muzzle = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.25, 0.42),
    primary
  );
  muzzle.name = "muzzle";
  muzzle.position.set(0, 1.18, 0.34);
  root.add(muzzle);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(
      new THREE.ConeGeometry(0.095, 0.38, 10),
      primary
    );
    ear.name = side < 0 ? "leftEar" : "rightEar";
    ear.position.set(side * 0.16, 1.78, 0.02);
    ear.rotation.z = side * 0.18;
    root.add(ear);
  }

  const maneMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.78, 0.54),
    mane
  );
  maneMesh.name = "mane";
  maneMesh.position.set(0, 1.12, -0.25);
  root.add(maneMesh);

  const chest = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 16, 12),
    primary
  );
  chest.name = "chest";
  chest.position.set(0, 0.28, 0);
  chest.scale.set(1, 0.8, 0.9);
  root.add(chest);

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  root.userData.characterId = HORSE_CHARACTER.id;
  return root;
}

export function createHorseWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "HorseWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createHorseBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "HorseBattleModel";
  model.userData.characterId = HORSE_CHARACTER.id;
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

export function getHorseDefinition() {
  return { ...HORSE_CHARACTER };
}
