// modules/characters/magician.js
// Modelo-base da classe Magician, usada por Makemake.
// Makemake possui aparência e módulo próprios em makemake.js.

export const MAGICIAN_CHARACTER = Object.freeze({
  id: "magician",
  name: "Magician",
  displayName: "Mágico",
  pieceType: "magician",
  role: "special-chess-piece",
  movementProfile: "magician",
  resource: "aura",
  description:
    "Classe Magician: movimenta-se até três casas nas quatro direções retas e uma casa nas quatro diagonais.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar um Magician.");
  }
}

function createFigure(THREE, options = {}) {
  const primary = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0x37313f,
    roughness: 0.78,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0x8d6ac2,
    roughness: 0.6,
  });
  const root = new THREE.Group();
  root.name = "Magician";

  const cape = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 1.45, 5),
    primary
  );
  cape.name = "cape";
  cape.position.set(0, 0.85, -0.28);
  cape.rotation.x = Math.PI / 2;
  root.add(cape);

  const robe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.19, 0.42, 0.95, 18),
    primary
  );
  robe.name = "robe";
  robe.position.y = 0.72;
  root.add(robe);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 18, 14),
    accent
  );
  head.name = "head";
  head.position.y = 1.38;
  root.add(head);

  const hatBrim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.38, 0.38, 0.07, 18),
    primary
  );
  hatBrim.name = "hatBrim";
  hatBrim.position.y = 1.62;
  root.add(hatBrim);

  const hat = new THREE.Mesh(
    new THREE.CylinderGeometry(0.2, 0.28, 0.48, 18),
    primary
  );
  hat.name = "topHat";
  hat.position.y = 1.88;
  root.add(hat);

  const auraOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 14, 12),
    new THREE.MeshStandardMaterial({
      color: options.auraColor ?? 0x9b75e8,
      emissive: options.auraColor ?? 0x6a3da8,
      emissiveIntensity: 0.35,
    })
  );
  auraOrb.name = "auraFocus";
  auraOrb.position.set(0.48, 1.32, 0);
  root.add(auraOrb);

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  root.userData.characterId = MAGICIAN_CHARACTER.id;
  return root;
}

export function createMagicianWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "MagicianWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createMagicianBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "MagicianBattleModel";
  model.userData.characterId = MAGICIAN_CHARACTER.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.58, 0.64, 0.14, 22),
    new THREE.MeshStandardMaterial({ color: options.baseColor ?? 0x333333 })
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

export function getMagicianDefinition() {
  return { ...MAGICIAN_CHARACTER };
}
