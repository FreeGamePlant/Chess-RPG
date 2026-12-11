// modules/characters/makemake.js
// Makemake — peça-personagem Magician.
// Silhueta de peça de xadrez: corpo inferior largo, sem braços ou pernas.
// A capa é dividida em duas abas para deixar a cauda livre.

export const MAKEMAKE = Object.freeze({
  id: "makemake",
  name: "Makemake",
  pieceType: "magician",
  pieceTypeName: "Mágico",
  role: "companion",
  description: "Filho mais velho de Iales e irmão de Joker Pawn. Uma raposa vermelha, séria, inteligente e sarcástica.",
  appearance: [
    "pelagem vermelha",
    "cartola preta",
    "orelhas de raposa",
    "cauda vermelha com ponta branca",
    "gravata vermelha",
    "capa preta dividida em duas abas",
    "corpo em formato de peça de xadrez",
  ],
  control: "automatic",
  followTarget: "joker-pawn",
  movementProfile: "magician",
  resource: "aura",
  abilities: ["tentaculada", "ilusionismo", "extensao-sombria", "truque", "aprisionamento"],
});

const COLORS = Object.freeze({
  red: 0xc7192d,
  darkRed: 0x8f1022,
  black: 0x101014,
  tie: 0xd71935,
  white: 0xf4f0e8,
  eye: 0xf8f3e9,
});

function material(THREE, color, roughness = 0.86) {
  return new THREE.MeshStandardMaterial({ color, roughness, flatShading: true });
}

function addMesh(THREE, parent, geometry, mat, name, position, rotation = null) {
  const mesh = new THREE.Mesh(geometry, mat);
  mesh.name = name;
  mesh.position.set(...position);
  if (rotation) mesh.rotation.set(...rotation);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createCapePanel(THREE, parent, mat, name, side) {
  const shape = new THREE.Shape();
  const offset = side * 0.075;
  shape.moveTo(offset, 1.16);
  shape.lineTo(side * 0.27, 1.08);
  shape.lineTo(side * 0.54, 0.25);
  shape.lineTo(side * 0.12, 0.18);
  shape.lineTo(offset, 0.42);
  shape.closePath();

  const panel = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
  panel.name = name;
  panel.position.z = -0.8;
  panel.rotation.x = 0.5;
  panel.material.side = THREE.DoubleSide;
  panel.castShadow = true;
  panel.receiveShadow = true;
  parent.add(panel);
  return panel;
}

function createFoxTail(THREE, parent, redMaterial, whiteMaterial) {
  // Cauda reta para trás, passando pelo espaço entre as duas abas da capa.
  const redCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.56, -0.35),
    new THREE.Vector3(0, 0.56, -0.72),
    new THREE.Vector3(0, 0.56, -1.08),
    new THREE.Vector3(0, 0.56, -1.34),
  ]);
  const whiteCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.56, -1.34),
    new THREE.Vector3(0, 0.56, -1.48),
    new THREE.Vector3(0, 0.56, -1.6),
  ]);

  const tail = new THREE.Mesh(
    new THREE.TubeGeometry(redCurve, 22, 0.16, 10, false),
    redMaterial
  );
  tail.name = "redFoxTail";
  tail.castShadow = true;
  tail.receiveShadow = true;
  parent.add(tail);

  const tip = new THREE.Mesh(
    new THREE.TubeGeometry(whiteCurve, 12, 0.145, 10, false),
    whiteMaterial
  );
  tip.name = "whiteTailTip";
  tip.castShadow = true;
  tip.receiveShadow = true;
  parent.add(tip);
}

function createFigure(THREE, options = {}) {
  const colors = { ...COLORS, ...(options.colors ?? {}) };
  const red = material(THREE, colors.red);
  const darkRed = material(THREE, colors.darkRed);
  const black = material(THREE, colors.black, 0.9);
  const tie = material(THREE, colors.tie);
  const white = material(THREE, colors.white);
  const eye = material(THREE, colors.eye, 0.3);

  const root = new THREE.Group();
  root.name = "MakemakeChessPiece";

  // Cauda posicionada primeiro para permanecer visível no vão da capa.
  createFoxTail(THREE, root, red, white);

  // Duas abas independentes da capa: o centro fica aberto para a cauda.
  createCapePanel(THREE, root, black, "leftCapePanel", -1);
  createCapePanel(THREE, root, black, "rightCapePanel", 1);

  // Corpo de peça: base larga e topo estreito, sem membros.
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.27, 0.57, 0.88, 10),
    red,
    "roundedChessPieceBody",
    [0, 0.66, 0]
  );
  addMesh(
    THREE, root,
    new THREE.TorusGeometry(0.43, 0.055, 6, 16),
    darkRed,
    "bodyBaseRing",
    [0, 0.22, 0],
    [Math.PI / 2, 0, 0]
  );

  // Cabeça e focinho de raposa.
  addMesh(THREE, root, new THREE.SphereGeometry(0.31, 12, 8), red, "foxHead", [0, 1.42, 0]);
  addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.13, 0.3, 6),
    darkRed,
    "foxMuzzle",
    [0, 1.34, 0.27],
    [Math.PI / 2, 0, 0]
  );

  // Orelhas triangulares vermelhas.
  const leftEar = addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.13, 0.43, 4),
    red,
    "leftFoxEar",
    [-0.2, 1.78, 0]
  );
  leftEar.rotation.z = 0.12;
  const rightEar = addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.13, 0.43, 4),
    red,
    "rightFoxEar",
    [0.2, 1.78, 0]
  );
  rightEar.rotation.z = -0.12;

  // Olhos pequenos voltados para a frente.
  addMesh(THREE, root, new THREE.SphereGeometry(0.035, 6, 4), eye, "leftEye", [-0.115, 1.46, 0.275]);
  addMesh(THREE, root, new THREE.SphereGeometry(0.035, 10, 8), eye, "rightEye", [0.115, 1.46, 0.275]);

  // Gravata vermelha vertical no peito.
  addMesh(
    THREE, root,
    new THREE.BoxGeometry(0.105, 0.28, 0.055),
    tie,
    "redTie",
    [0, 1.05, 0.29]
  );
  addMesh(
    THREE, root,
    new THREE.ConeGeometry(0.09, 0.13, 4),
    tie,
    "tiePoint",
    [0, 0.86, 0.29],
    [Math.PI, 0, 0]
  );

  // Cartola preta com aba e copa.
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.39, 0.39, 0.075, 10),
    black,
    "topHatBrim",
    [0, 1.78, 0]
  );
  addMesh(
    THREE, root,
    new THREE.CylinderGeometry(0.255, 0.29, 0.47, 10),
    black,
    "blackTopHat",
    [0, 2.04, 0]
  );

  root.userData.characterId = MAKEMAKE.id;
  root.userData.visualStyle = "chess-piece-fox";
  return root;
}

function validateThree(THREE) {
  if (!THREE?.Group || !THREE?.Mesh || !THREE?.Shape) {
    throw new TypeError("Informe o namespace Three.js para criar Makemake.");
  }
}

export function createMakemakeWorldModel(THREE, options = {}) {
  validateThree(THREE);
  const model = createFigure(THREE, options);
  model.name = "MakemakeWorldModel";
  model.userData.renderMode = "world";
  model.scale.setScalar(options.scale ?? 1.5);
  // Compensa a altura da argola inferior após a escala de 1,5x.
  // Assim, o ponto mais baixo do modelo encosta no piso do tabuleiro.
  model.children.forEach((child) => { child.position.y -= 0.165; });
  return model;
}

export function createMakemakeBattleModel(THREE, options = {}) {
  validateThree(THREE);
  const model = new THREE.Group();
  model.name = "MakemakeBattleModel";
  model.userData.characterId = MAKEMAKE.id;
  model.userData.renderMode = "battle";

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.16, 24),
    material(THREE, options.baseColor ?? 0x25252b)
  );
  base.name = "battleBase";
  base.position.y = 0.08;
  base.castShadow = true;
  base.receiveShadow = true;
  model.add(base);

  const character = createFigure(THREE, options);
  character.name = "battleCharacter";
  character.position.y = 0.16;
  character.scale.setScalar(0.55);
  model.add(character);
  model.scale.setScalar(options.scale ?? 1.5);
  return model;
}

export function getMakemakeDefinition() {
  return { ...MAKEMAKE, appearance: [...MAKEMAKE.appearance], abilities: [...MAKEMAKE.abilities] };
}
