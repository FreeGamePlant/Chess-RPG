// modules/characters/jester.js
// Peça Jester. Seu movimento é definido em chess/movement.js.

export const JESTER_CHARACTER = Object.freeze({
  id: "jester",
  name: "Jester",
  displayName: "Bobo da Corte",
  pieceType: "jester",
  role: "special-chess-piece",
  movementProfile: "jester",
  description: "Peça especial que percorre até três casas em qualquer uma das oito direções.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar um Jester.");
  }
}

function createFigure(THREE, options = {}) {
  const primary = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0xb34c62,
    roughness: 0.78,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0xe2c76c,
    roughness: 0.62,
  });
  const root = new THREE.Group();
  root.name = "Jester";

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.36, 0.78, 16),
    primary
  );
  body.name = "body";
  body.position.y = 0.6;
  root.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.26, 18, 14),
    primary
  );
  head.name = "head";
  head.position.y = 1.2;
  root.add(head);

  const cap = new THREE.Mesh(
    new THREE.SphereGeometry(0.29, 14, 10),
    accent
  );
  cap.name = "cap";
  cap.position.y = 1.43;
  root.add(cap);

  for (const side of [-1, 1]) {
    const tip = new THREE.Mesh(
      new THREE.ConeGeometry(0.09, 0.48, 10),
      accent
    );
    tip.name = side < 0 ? "leftCapTip" : "rightCapTip";
    tip.position.set(side * 0.2, 1.72, 0);
    tip.rotation.z = side * -0.55;
    root.add(tip);
  }

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  root.userData.characterId = JESTER_CHARACTER.id;
  return root;
}

export function createJesterWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "JesterWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createJesterBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "JesterBattleModel";
  model.userData.characterId = JESTER_CHARACTER.id;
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

export function getJesterDefinition() {
  return { ...JESTER_CHARACTER };
}
