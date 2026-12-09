// modules/world/companionFollow.js
// Acompanhamento suave de um personagem por outro no mundo 3D.

const sessions = new WeakSet();

export function createCompanionFollower(THREE, leader, follower, options = {}) {
  if (!THREE?.Vector3 || !leader?.position || !follower?.position) {
    throw new TypeError("Informe dois objetos 3D e o namespace Three.js.");
  }

  const config = {
    distance: options.distance ?? 2.1,
    lateralOffset: options.lateralOffset ?? 0.85,
    smoothness: options.smoothness ?? 5,
    heightOffset: options.heightOffset ?? 0,
  };

  for (const [key, value] of Object.entries(config)) {
    if (!Number.isFinite(value) || (key !== "lateralOffset" && value < 0)) {
      throw new RangeError(`A opção ${key} possui um valor inválido.`);
    }
  }

  const followerState = {
    THREE,
    leader,
    follower,
    options: config,
    target: new THREE.Vector3(),
    direction: new THREE.Vector3(),
    side: new THREE.Vector3(),
    status: "active",
  };

  sessions.add(followerState);
  return followerState;
}

export function updateCompanionFollower(session, deltaTime) {
  if (!session || !sessions.has(session) || session.status !== "active") {
    return false;
  }
  if (!Number.isFinite(deltaTime) || deltaTime < 0) {
    throw new RangeError("deltaTime precisa ser positivo ou zero.");
  }

  const { THREE, leader, follower, options } = session;
  const forwardX = Math.sin(leader.rotation?.y ?? 0);
  const forwardZ = Math.cos(leader.rotation?.y ?? 0);

  // O acompanhante fica atrás e ligeiramente ao lado do protagonista.
  session.target.set(
    leader.position.x - forwardX * options.distance + forwardZ * options.lateralOffset,
    leader.position.y + options.heightOffset,
    leader.position.z - forwardZ * options.distance - forwardX * options.lateralOffset
  );

  const alpha = 1 - Math.exp(-options.smoothness * Math.min(deltaTime, 0.1));
  follower.position.lerp(session.target, alpha);

  const dx = leader.position.x - follower.position.x;
  const dz = leader.position.z - follower.position.z;
  if (Math.abs(dx) + Math.abs(dz) > 0.0001 && follower.rotation) {
    const targetRotation = Math.atan2(dx, dz);
    let difference = targetRotation - follower.rotation.y;
    while (difference > Math.PI) difference -= Math.PI * 2;
    while (difference < -Math.PI) difference += Math.PI * 2;
    follower.rotation.y += difference * alpha;
  }

  return true;
}

export function stopCompanionFollower(session) {
  if (!session || !sessions.has(session) || session.status !== "active") {
    return false;
  }
  session.status = "stopped";
  sessions.delete(session);
  return true;
}
