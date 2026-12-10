// modules/characters/wizard.js
// Wizard é uma classe distinta de Magician: utiliza Mana e se move como Rei.

export const WIZARD_CHARACTER = Object.freeze({
  id: "wizard",
  name: "Wizard",
  displayName: "Mago",
  pieceType: "wizard",
  role: "special-chess-piece",
  movementProfile: "king",
  resource: "mana",
  description: "Peça mágica Wizard, distinta da classe Magician.",
});

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh) {
    throw new TypeError("Informe o namespace Three.js para criar um Wizard.");
  }
}

function createFigure(THREE, options = {}) {
  const robe = new THREE.MeshStandardMaterial({
    color: options.primaryColor ?? 0x465b9b,
    roughness: 0.82,
  });
  const trim = new THREE.MeshStandardMaterial({
    color: options.accentColor ?? 0x9dc9e8,
    metalness: 0.2,
    roughness: 0.55,
  });
  const root = new THREE.Group();
  root.name = "Wizard";

  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.46, 1.05, 18),
    robe
  );
  body.name = "wizardRobe";
  body.position.y = 0.62;
  root.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 18, 14),
    robe
  );
  head.name = "head";
  head.position.y = 1.3;
  root.add(head);

  const hat = new THREE.Mesh(
    new THREE.ConeGeometry(0.34, 0.62, 16),
    robe
  );
  hat.name = "wizardHat";
  hat.position.y = 1.72;
  root.add(hat);

  const staff = new THREE.Mesh(
    new THREE.CylinderGeometry(0.035, 0.045, 1.25, 8),
    trim
  );
  staff.name = "staff";
  staff.position.set(0.52, 0.72, 0);
  staff.rotation.z = -0.12;
  root.add(staff);

  const orb = new THREE.Mesh(
    new THREE.SphereGeometry(0.13, 14, 12),
    trim
  );
  orb.name = "staffOrb";
  orb.position.set(0.52, 1.38, 0);
  root.add(orb);

  root.traverse((object) => {
    if (object.isMesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  root.userData.characterId = WIZARD_CHARACTER.id;
  return root;
}

export function createWizardWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "WizardWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1);
  return model;
}

export function createWizardBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "WizardBattleModel";
  model.userData.characterId = WIZARD_CHARACTER.id;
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

export function getWizardDefinition() {
  return { ...WIZARD_CHARACTER };
}
