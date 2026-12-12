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
    // Argola de pescoço: une visualmente a cabeça ao corpo, evitando o efeito flutuante.
    add(new THREE.TorusGeometry(0.235, 0.045, 10, 28), accentMaterial, 0, 1.105, 0, { x: Math.PI / 2 });
    add(new THREE.SphereGeometry(0.32, 24, 18), bodyMaterial, 0, 1.39, 0);
  } else if (type === "bishop") {
    // Corpo Staunton com pé largo, bojo e haste estreita.
    const bishopProfile = [
      new THREE.Vector2(0.46, 0.16), new THREE.Vector2(0.53, 0.21),
      new THREE.Vector2(0.51, 0.27), new THREE.Vector2(0.39, 0.33),
      new THREE.Vector2(0.34, 0.4), new THREE.Vector2(0.27, 0.48),
      new THREE.Vector2(0.22, 0.66), new THREE.Vector2(0.19, 0.9),
      new THREE.Vector2(0.21, 1.08), new THREE.Vector2(0.29, 1.18),
      new THREE.Vector2(0.32, 1.27), new THREE.Vector2(0.29, 1.34),
      new THREE.Vector2(0.22, 1.4), new THREE.Vector2(0.16, 1.46),
    ];
    add(new THREE.LatheGeometry(bishopProfile, 40), bodyMaterial, 0, 0, 0);
    add(new THREE.TorusGeometry(0.405, 0.035, 10, 32), accentMaterial, 0, 0.34, 0, { x: Math.PI / 2 });
    add(new THREE.TorusGeometry(0.285, 0.035, 10, 32), accentMaterial, 0, 1.2, 0, { x: Math.PI / 2 });

    // Cúpula arredondada e cortada na base.
    add(new THREE.SphereGeometry(0.205, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), bodyMaterial, 0, 1.49, 0);
    // Duas divisões triangulares encaixadas na cúpula, sem quinas sobrando.
    // A frontal é maior; a traseira fica próxima e um pouco mais baixa.
    const frontMitra = add(new THREE.ConeGeometry(0.155, 0.49, 4), bodyMaterial, 0, 1.735, 0.055);
    frontMitra.rotation.y = Math.PI / 4;
    const rearMitra = add(new THREE.ConeGeometry(0.125, 0.34, 4), bodyMaterial, 0, 1.68, -0.055);
    rearMitra.rotation.y = Math.PI / 4;
    add(new THREE.SphereGeometry(0.075, 18, 14), accentMaterial, 0, 2.0, 0.055);
  } else if (type === "rook") {
    // Torre Staunton robusta, com fuste cilíndrico e coroa de ameias.
    const rookProfile = [
      new THREE.Vector2(0.46,0.16), new THREE.Vector2(0.53,0.22),
      new THREE.Vector2(0.48,0.31), new THREE.Vector2(0.39,0.38),
      new THREE.Vector2(0.35,0.52), new THREE.Vector2(0.34,1.38),
      new THREE.Vector2(0.4,1.48), new THREE.Vector2(0.43,1.56),
    ];
    add(new THREE.LatheGeometry(rookProfile, 36), bodyMaterial, 0, 0, 0);
    add(new THREE.TorusGeometry(0.39,0.035,10,32), accentMaterial, 0, 0.38, 0, {x:Math.PI/2});
    add(new THREE.CylinderGeometry(0.44,0.44,0.12,24), accentMaterial, 0, 1.57, 0);
    add(new THREE.CylinderGeometry(0.39,0.39,0.12,24), bodyMaterial, 0, 1.69, 0);
    for(let n=0;n<8;n++){
      const a=n*Math.PI/4;
      const block=add(new THREE.BoxGeometry(0.15,0.25,0.15),bodyMaterial,Math.cos(a)*0.3,1.95,Math.sin(a)*0.3);
      block.rotation.y=a;
    }
  } else if (type === "horse") {
    // Cavalo Staunton alinhado: pescoço firme, cabeça apoiada e orelhas encaixadas.
    add(new THREE.CylinderGeometry(0.24, 0.34, 0.98, 18), bodyMaterial, 0, 0.99, 0);
    add(new THREE.SphereGeometry(0.255, 20, 16), bodyMaterial, 0, 1.49, 0.09);
    add(new THREE.BoxGeometry(0.27, 0.22, 0.39), bodyMaterial, 0, 1.405, 0.285, { x: -0.08 });
    // As orelhas começam dentro do topo da cabeça, sem peças desconectadas.
    add(new THREE.ConeGeometry(0.072, 0.43, 10), bodyMaterial, -0.125, 1.86, 0.015, { z: -0.12 });
    add(new THREE.ConeGeometry(0.072, 0.43, 10), bodyMaterial, 0.125, 1.86, 0.015, { z: -0.12 });
    // Narinas discretas e embutidas no focinho: substituem a antiga esfera
    // lateral, que parecia uma bolinha solta. As duas ficam simétricas e rasas.
    const leftNostril = add(
      new THREE.SphereGeometry(0.024, 10, 8),
      accentMaterial,
      -0.075,
      1.45,
      0.477
    );
    leftNostril.scale.set(1.15, 0.55, 0.22);
    const rightNostril = add(
      new THREE.SphereGeometry(0.024, 10, 8),
      accentMaterial,
      0.075,
      1.45,
      0.477
    );
    rightNostril.scale.set(1.15, 0.55, 0.22);
    for (let n = 0; n < 4; n += 1) {
      add(new THREE.ConeGeometry(0.075, 0.2, 8), accentMaterial, 0, 1.46 - n * 0.16, -0.19, { x: Math.PI / 2 });
    }
    // O conjunto do cavalo estava suspenso: a parte inferior do pescoço
    // começava acima da base. Reunimos as peças e baixamos o conjunto
    // para que o tronco encoste na base sem alterar suas proporções.
    const horseAssembly = new THREE.Group();
    const horseParts = model.children.splice(model.children.length - 11);
    for (const part of horseParts) horseAssembly.add(part);
    horseAssembly.position.y = -0.37;
    model.add(horseAssembly);
  } else if (type === "queen") {
    add(new THREE.TorusGeometry(0.2,0.045,10,28),accentMaterial,0,1.0,0);
    add(new THREE.SphereGeometry(0.09,18,14),bodyMaterial,0,1.13,0);
    for(let n=0;n<6;n++){const a=n*Math.PI/3;add(new THREE.SphereGeometry(0.055,14,10),accentMaterial,Math.cos(a)*0.19,1.19,Math.sin(a)*0.19);}
  } else if (type === "king") {
    add(new THREE.SphereGeometry(0.09,18,14),bodyMaterial,0,1.02,0);
    add(new THREE.BoxGeometry(0.09,0.36,0.09),accentMaterial,0,1.2,0);
    add(new THREE.BoxGeometry(0.29,0.09,0.09),accentMaterial,0,1.24,0);
  }
  // O bispo deve se destacar claramente das demais peças tradicionais.
  if (type === "bishop") model.scale.set(1.5, 1.8, 1.5);
  else if (["rook", "horse"].includes(type)) model.scale.setScalar(1.5);
  model.traverse(object=>{if(object.isMesh){object.castShadow=true;object.receiveShadow=true;}});
  return model;
}
