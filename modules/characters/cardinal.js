// modules/characters/cardinal.js
// Modelo visual inicial da peça Cardeal.
// Seu visual é provisório e neutro: a identidade estética definitiva
// continua aberta para definição pelo criador do Chess RPG.

export const CARDINAL_CHARACTER = Object.freeze({
  id: "cardinal",
  name: "Cardeal",
  pieceType: "cardinal",
  role: "chess-piece",
  movementProfile: "cardinal",
  description: "Modelo visual provisório da peça Cardeal. Movimento diagonal ilimitado e um passo horizontal para cada lado.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar um Cardeal.");
  }
}

function createFigure(THREE, options = {}) {
  const primary = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0x777b86,
    roughness: 0.78,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0xc5a45c,
    metalness: 0.2,
    roughness: 0.58,
  });

  const root = new THREE.Group();
  root.name = "Cardinal";

  const mantle = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.43, 0.96, 18),
    primary
  );
  mantle.name = "cardinalMantle";
  mantle.position.y = 0.62;
  root.add(mantle);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 18, 14),
    primary
  );
  head.name = "cardinalHead";
  head.position.y = 1.27;
  root.add(head);

  const circlet = new THREE.Mesh(
    new THREE.TorusGeometry(0.25, 0.055, 8, 20),
    accent
  );
  circlet.name = "cardinalCirclet";
  circlet.position.y = 1.49;
  root.add(circlet);

  const emblem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.13, 0),
    accent
  );
  emblem.name = "cardinalEmblem";
  emblem.position.set(0, 0.93, 0.34);
  root.add(emblem);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.39, 0.46, 0.16, 20),
    accent
  );
  base.name = "cardinalBase";
  base.position.y = 0.08;
  root.add(base);

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });

  root.userData.characterId = CARDINAL_CHARACTER.id;
  root.userData.visualStatus = "placeholder";
  return root;
}

export function createCardinalWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "CardinalWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createCardinalBattleModel(THREE, options = {}) {
  validateThree(THREE);

  const model = new THREE.Group();
  model.name = "CardinalBattleModel";
  model.userData.characterId = CARDINAL_CHARACTER.id;
  model.userData.renderMode = "battle";
  model.userData.visualStatus = "placeholder";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.64, 0.14, 20),
    new THREE.MeshStandardMaterial({
      color: options.baseColor ?? 0x444444,
    })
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

export function getCardinalDefinition() {
  return { ...CARDINAL_CHARACTER };
}
