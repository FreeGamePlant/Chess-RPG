// Modelos 3D Staunton usados pelas peças tradicionais no mapa.
export function createStandardChessPieceModel(THREE, type, options = {}) {
  const model = new THREE.Group();
  model.name = `Staunton-${type}`;
  model.userData.characterId = type;
  model.userData.renderMode = "chess-piece";
  const primary = options.primaryColor ?? options.color ?? 0xe8e1d1;
  const accent = options.accentColor ?? (primary < 0x777777 ? 0x17191d : 0xc8bfae);
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.34, metalness: 0.06 });
  const accentMaterial = new THREE.MeshStandardMaterial({ color: accent, roughness: 0.3, metalness: 0.1 });
  const add = (geometry, material, x, y, z, rotation = null) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    if (rotation) mesh.rotation.set(rotation.x ?? 0, rotation.y ?? 0, rotation.z ?? 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    model.add(mesh);
    return mesh;
  };
  // Base torneada e corpo clássico comum às seis peças.
  add(new THREE.CylinderGeometry(0.48, 0.54, 0.13, 32), accentMaterial, 0, 0.065, 0);
  add(new THREE.TorusGeometry(0.39, 0.035, 8, 32), bodyMaterial, 0, 0.16, 0, { x: Math.PI / 2 });
  if (type === "pawn") {
    // Mesmo porte e silhueta corporal do Joker Pawn: base larga,
    // cintura afunilada e cabeça esférica; sem chapéu, cajado ou adereços de bobo.
    const pawnProfile = [
      new THREE.Vector2(0.46, 0.16),
      new THREE.Vector2(0.52, 0.22),
      new THREE.Vector2(0.47, 0.32),
      new THREE.Vector2(0.34, 0.48),
      new THREE.Vector2(0.23, 0.7),
      new THREE.Vector2(0.2, 0.88),
      new THREE.Vector2(0.23, 1.0),
      new THREE.Vector2(0.29, 1.08),
    ];
    add(new THREE.LatheGeometry(pawnProfile, 24), bodyMaterial, 0, 0, 0);
    add(new THREE.SphereGeometry(0.32, 24, 18), bodyMaterial, 0, 1.39, 0);
  } else if (type === "bishop") {
    // Bispo Staunton mais alto que Joker Pawn (topo aproximado em Y=2.08).
    const bishopProfile = [
      new THREE.Vector2(0.46, 0.16), new THREE.Vector2(0.52, 0.22),
      new THREE.Vector2(0.47, 0.32), new THREE.Vector2(0.34, 0.52),
      new THREE.Vector2(0.24, 0.78), new THREE.Vector2(0.2, 1.02),
      new THREE.Vector2(0.23, 1.18), new THREE.Vector2(0.3, 1.28),
      new THREE.Vector2(0.24, 1.36), new THREE.Vector2(0.16, 1.43),
    ];
    add(new THREE.LatheGeometry(bishopProfile, 32), bodyMaterial, 0, 0, 0);
    add(new THREE.SphereGeometry(0.12, 20, 16), accentMaterial, 0, 1.47, 0);
    add(new THREE.ConeGeometry(0.19, 0.38, 24), bodyMaterial, 0, 1.69, 0);
    add(new THREE.SphereGeometry(0.075, 18, 14), accentMaterial, 0, 1.91, 0);
    // Fenda diagonal característica na mitra do bispo.
    const slit = add(new THREE.BoxGeometry(0.045, 0.27, 0.055), accentMaterial, 0, 1.7, 0);
    slit.rotation.z = -0.48;
  } else {
    const profile = [
      new THREE.Vector2(0,0),new THREE.Vector2(0.34,0),new THREE.Vector2(0.39,0.06),
      new THREE.Vector2(0.33,0.12),new THREE.Vector2(0.26,0.18),new THREE.Vector2(0.2,0.28),
      new THREE.Vector2(0.16,0.42),new THREE.Vector2(0.2,0.51),new THREE.Vector2(0.24,0.58),
      new THREE.Vector2(0.2,0.66),new THREE.Vector2(0.13,0.72),new THREE.Vector2(0,0.76)
    ];
    add(new THREE.LatheGeometry(profile, 40), bodyMaterial, 0, 0.13, 0);
  }
  if (type === "rook") {
    add(new THREE.CylinderGeometry(0.22,0.25,0.24,24),bodyMaterial,0,1.01,0);
    add(new THREE.CylinderGeometry(0.27,0.27,0.08,24),accentMaterial,0,1.17,0);
    for(let n=0;n<8;n++){const a=n*Math.PI/4;add(new THREE.BoxGeometry(0.12,0.15,0.13),bodyMaterial,Math.cos(a)*0.2,1.27,Math.sin(a)*0.2);}
  } else if (type === "bishop") {
    add(new THREE.SphereGeometry(0.105,18,14),accentMaterial,0,0.94,0);
    add(new THREE.ConeGeometry(0.16,0.3,24),bodyMaterial,0,1.12,0);
    add(new THREE.SphereGeometry(0.055,16,12),accentMaterial,0,1.29,0);
    const cut=add(new THREE.BoxGeometry(0.035,0.2,0.035),accentMaterial,0,1.12,0);
    cut.rotation.z=0.48;
  } else if (type === "queen") {
    add(new THREE.TorusGeometry(0.2,0.045,10,28),accentMaterial,0,1.0,0);
    add(new THREE.SphereGeometry(0.09,18,14),bodyMaterial,0,1.13,0);
    for(let n=0;n<6;n++){const a=n*Math.PI/3;add(new THREE.SphereGeometry(0.055,14,10),accentMaterial,Math.cos(a)*0.19,1.19,Math.sin(a)*0.19);}
  } else if (type === "king") {
    add(new THREE.SphereGeometry(0.09,18,14),bodyMaterial,0,1.02,0);
    add(new THREE.BoxGeometry(0.09,0.36,0.09),accentMaterial,0,1.2,0);
    add(new THREE.BoxGeometry(0.29,0.09,0.09),accentMaterial,0,1.24,0);
  } else if (type === "horse") {
    // Cabeça de cavalo estilizada, inclinada para a frente.
    add(new THREE.CylinderGeometry(0.13,0.19,0.38,16),bodyMaterial,0,0.96,0,{z:-0.34});
    add(new THREE.BoxGeometry(0.22,0.34,0.16),bodyMaterial,0.02,1.15,0.02,{z:-0.42});
    add(new THREE.ConeGeometry(0.07,0.2,12),accentMaterial,-0.08,1.38,0.02,{z:-0.2});
    add(new THREE.ConeGeometry(0.07,0.2,12),accentMaterial,0.09,1.37,0.02,{z:-0.2});
    add(new THREE.SphereGeometry(0.035,12,10),accentMaterial,0.12,1.18,0.105);
    add(new THREE.TorusGeometry(0.13,0.035,8,18),accentMaterial,0,1.03,-0.02,{x:Math.PI/2});
  }
  model.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}});
  return model;
}
