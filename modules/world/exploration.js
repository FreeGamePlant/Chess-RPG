/**
 * Chess RPG - Exploration
 *
 * Movimentação por casas do tabuleiro: cada passo termina centralizado
 * em uma casa e usa um pequeno salto visual entre a origem e o destino.
 */

import { updateWorld } from "./world.js";
import {
  setWorldControlsEnabled,
} from "./controlWorld.js";
import { canOccupyPosition } from "./worldLimitationsBoxes.js";
import { getTileKey, reserveTileMove, completeTileMove, isTileAvailable, teleportTileOccupant, cancelTileMove, unregisterTileOccupant, registerTileOccupant } from "./tileOccupancy.js";
import { formatKingdomCoordinate, parseKingdomCoordinate, getPairedDoorExit, getDoorEntryOrientation, isGuardedDoorApproach } from "./kingdomMapConfig.js?doorGuardZone01";

export const EXPLORATION_DEFAULTS = Object.freeze({
  characterRadius: 0.35,
  characterHeight: 1.8,
  rotationSpeed: 10,
  maxDeltaTime: 0.1,
  tileSize: 2,
  tileArrivalTolerance: 0.035,
  jumpHeight: 0.42,
  collisionSamples: 8,
});

const explorationSessions = new WeakSet();

function assertObject3D(object, label) {
  if (!object || typeof object !== "object" || !object.position) {
    throw new TypeError(`${label} precisa ser um objeto 3D com position.`);
  }
}

function assertSession(session) {
  if (!session || typeof session !== "object" || !explorationSessions.has(session)) {
    throw new TypeError("Sessão de exploração inválida. Use createExploration().");
  }
}

function validateDeltaTime(deltaTime, maxDeltaTime) {
  if (!Number.isFinite(deltaTime) || deltaTime < 0) {
    throw new RangeError("deltaTime precisa ser um número positivo ou zero.");
  }
  return Math.min(deltaTime, maxDeltaTime);
}

function getBoardLocalPosition(THREE, board, worldPosition) {
  board.group.updateWorldMatrix(true, false);
  return board.group.worldToLocal(new THREE.Vector3(
    worldPosition.x,
    worldPosition.y,
    worldPosition.z
  ));
}

function getSquareWorldPosition(THREE, board, column, row, y) {
  const local = new THREE.Vector3(
    (column - ((board.columns ?? 8) - 1) / 2) * board.tileSize,
    board.tileHeight,
    (row - ((board.rows ?? 8) - 1) / 2) * board.tileSize
  );
  board.group.updateWorldMatrix(true, false);
  const world = board.group.localToWorld(local);
  return { x: world.x, y: y ?? world.y, z: world.z };
}

function findCurrentSquare(THREE, board, position) {
  const local = getBoardLocalPosition(THREE, board, position);
  const columns = board.columns ?? 8;
  const rows = board.rows ?? 8;
  const column = Math.round(local.x / board.tileSize + (columns - 1) / 2);
  const row = Math.round(local.z / board.tileSize + (rows - 1) / 2);

  if (column < 0 || column >= columns || row < 0 || row >= rows) return null;

  const centerX = (column - (columns - 1) / 2) * board.tileSize;
  const centerZ = (row - (rows - 1) / 2) * board.tileSize;
  const offset = Math.hypot(local.x - centerX, local.z - centerZ);

  return offset <= board.tileSize * 0.45 ? { column, row } : null;
}

function getGridDirection(inputDirection) {
  if (inputDirection.lengthSq() === 0) return null;
  const x = Math.abs(inputDirection.x) < 0.2 ? 0 : Math.sign(inputDirection.x);
  const z = Math.abs(inputDirection.z) < 0.2 ? 0 : Math.sign(inputDirection.z);
  if (!x && !z) return null;
  return { column: x, row: z, x, z, diagonal: Boolean(x && z) };
}

function getPieceMovementProfile(actorId, direction) {
  if (actorId === "joker-pawn" || actorId === "joker-pawn-player") {
    return { maxDistance: 3 };
  }
  if (actorId === "makemake") {
    return { maxDistance: direction.diagonal ? 1 : 2 };
  }
  // Bispos percorrem apenas diagonais. O destino é escolhido pelo jogador;
  // a rota é validada e executada em pulos individuais, casa por casa.
  if (actorId === "black-bishop-a") {
    return { maxDistance: direction.diagonal ? 7 : 0 };
  }
  return { maxDistance: 1 };
}

function canTravelToSquare(session, start, target) {
  const { THREE, limitations, options } = session;
  for (let sample = 1; sample <= options.collisionSamples; sample += 1) {
    const amount = sample / options.collisionSamples;
    const position = {
      x: start.x + (target.x - start.x) * amount,
      y: start.y,
      z: start.z + (target.z - start.z) * amount,
    };
    const result = canOccupyPosition(THREE, limitations, position, {
      radius: options.characterRadius,
      height: options.characterHeight,
    });
    if (!result.allowed) return result;
  }
  return { allowed: true, reason: null, obstacleId: null };
}

function releaseDefeatedPieceOccupant(session, coordinate, tileKey) {
  if (!session.tileOccupancy || !tileKey) return;
  const occupantId = session.tileOccupancy.occupants.get(tileKey);
  if (occupantId?.startsWith("map-piece-") &&
      !session.board.isSquareOccupiedByPiece?.(coordinate)) {
    unregisterTileOccupant(session.tileOccupancy, occupantId);
  }
}

function canEnterPairedDoor(session, coordinate) {
  const cell = session.board.getCell?.(coordinate);
  if (cell?.decor !== "gateOpen") return { allowed: true, exitCoordinate: null, exitPosition: null, exitKey: null };
  const exitCoordinate = getPairedDoorExit(coordinate, session.board.rows);
  const exitCell = exitCoordinate && session.board.getCell?.(exitCoordinate);
  const exitPosition = exitCoordinate && session.board.getWorldPosition?.(exitCoordinate);
  if (!exitCoordinate || !exitCell || !exitPosition || !session.board.isWalkable?.(exitCoordinate)) {
    return { allowed: false, reason: "door-exit-unavailable" };
  }
  if (session.board.isSquareOccupiedByPiece?.(exitCoordinate)) {
    return { allowed: false, reason: "door-exit-occupied-by-piece", exitCoordinate };
  }
  const exitKey = session.tileOccupancy ? getTileKey(session.tileOccupancy, exitPosition) : null;
  releaseDefeatedPieceOccupant(session, exitCoordinate, exitKey);
  if (session.tileOccupancy && (!exitKey || !isTileAvailable(session.tileOccupancy, session.actorId, exitKey))) {
    return { allowed: false, reason: "door-exit-occupied", exitCoordinate, exitKey };
  }
  const collision = canOccupyPosition(session.THREE, session.limitations, exitPosition, {
    radius: session.options.characterRadius,
    height: session.options.characterHeight,
  });
  if (!collision.allowed) return { allowed: false, reason: "door-exit-blocked", exitCoordinate, collision };
  return { allowed: true, exitCoordinate, exitPosition, exitKey };
}

export function createExploration({
  THREE,
  world,
  controller,
  camera,
  limitations,
  character,
  board,
  tileOccupancy = null,
  actorId = "joker-pawn",
  options = {},
}) {
  if (!THREE || typeof THREE.Vector3 !== "function") {
    throw new TypeError("A biblioteca Three.js é necessária.");
  }
  if (!world || world.status !== "active") {
    throw new Error("O mundo precisa estar ativo antes de iniciar a exploração.");
  }
  if (!controller || !controller.actions || !controller.keyBindings) {
    throw new TypeError("Um controlador de mundo válido é necessário.");
  }
  if (!camera || typeof camera.getWorldDirection !== "function") {
    throw new TypeError("Uma câmera 3D válida é necessária.");
  }
  if (!limitations || !(limitations.obstacles instanceof Map)) {
    throw new TypeError("As limitações do mundo precisam ser inicializadas.");
  }
  if (!board || board.status !== "active" || !board.squares || !Number.isInteger(board.columns ?? 8) || !Number.isInteger(board.rows ?? 8)) {
    throw new TypeError("Um mapa ativo com grade válida é necessário para a exploração.");
  }
  assertObject3D(character, "character");

  const config = { ...EXPLORATION_DEFAULTS, ...options, tileSize: board.tileSize };
  for (const key of ["characterRadius", "characterHeight", "rotationSpeed", "maxDeltaTime", "tileSize", "tileArrivalTolerance", "jumpHeight", "collisionSamples"]) {
    if (!Number.isFinite(config[key]) || config[key] < 0) {
      throw new RangeError(`${key} precisa ser um número positivo ou zero.`);
    }
  }
  if (config.characterHeight === 0 || config.maxDeltaTime === 0 || config.tileSize === 0 || config.collisionSamples < 1) {
    throw new RangeError("Altura, tempo, tamanho da casa e amostras de colisão precisam ser maiores que zero.");
  }

  const session = {
    THREE, world, controller, camera, limitations, character, board,
    tileOccupancy, actorId,
    options: config,
    stepTarget: null,
    status: "active",
    elapsedTime: 0,
    lastResult: null,
    pendingMove: null,
    moveQueue: [],
  };
  explorationSessions.add(session);
  setWorldControlsEnabled(controller, true);
  return session;
}

/**
 * Troca o personagem controlado sem deixar reservas de movimento presas.
 * Se a troca ocorrer durante um salto, o personagem retorna à casa de origem.
 */
export function switchExplorationCharacter(session, character, actorId) {
  assertSession(session);
  assertObject3D(character, "character");
  if (session.status !== "active") return false;
  if (session.stepTarget) {
    character === session.character && session.tileOccupancy &&
      cancelTileMove(session.tileOccupancy, session.actorId);
    if (session.character.position) {
      session.character.position.set(
        session.stepTarget.start.x,
        session.stepTarget.start.y,
        session.stepTarget.start.z
      );
    }
    if (session.tileOccupancy) cancelTileMove(session.tileOccupancy, session.actorId);
    session.stepTarget = null;
    session.moveQueue = [];
  }
  session.character = character;
  session.actorId = String(actorId);
  return true;
}

/** Atualiza a exploração respeitando o alcance e as direções da peça controlada. */
export function updateExploration(session, deltaTime, updateOptions = {}) {
  assertSession(session);
  if (session.status !== "active") return { updated: false, reason: "session-inactive" };
  if (session.world.status !== "active") return { updated: false, reason: "world-inactive" };

  const dt = validateDeltaTime(deltaTime, session.options.maxDeltaTime);
  if (dt === 0) return { updated: false, reason: "zero-delta" };
  if (!session.options.skipWorldUpdate) updateWorld(session.world, dt);

  const input = session.pendingMove ? new session.THREE.Vector3(session.pendingMove.dx, 0, session.pendingMove.dz) : new session.THREE.Vector3();
  const movement = {
    moved: false, blocked: false, running: false, distance: 0,
    direction: { x: 0, z: 0 }, collision: null, stepCompleted: false,
    teleported: false, teleportBlocked: false,
    jumping: Boolean(session.stepTarget),
  };
  const { options, character, board } = session;
  const running = session.controller.actions.has("run");
  const requestedMultiplier = typeof options.getMovementSpeedMultiplier === "function"
    ? options.getMovementSpeedMultiplier()
    : 1;
  // Segurança contra valores inválidos ou multiplicadores antigos acima de 1:
  // carregar moedas/itens jamais pode acelerar o personagem além da velocidade base.
  const movementMultiplier = Number.isFinite(requestedMultiplier)
    ? Math.min(1, Math.max(0.25, requestedMultiplier))
    : 1;
  const speed = session.controller.moveSpeed *
    (running ? session.controller.runMultiplier : 1) *
    movementMultiplier;

  const isControlledKnight = session.actorId === "black-horse-a" ||
    session.actorId === "black-horse-b";
  if (!updateOptions.completeCurrentStepOnly && isControlledKnight &&
      !session.stepTarget && input.lengthSq() > 0) {
    const requested = getGridDirection(input);
    const current = findCurrentSquare(session.THREE, board, character.position);
    const available = current ? getExplorationAvailableMoves(session) : [];
    if (!requested || !available.length) {
      movement.blocked = true;
      movement.collision = { reason: "knight-no-legal-L-move" };
    } else {
      const inputLength = Math.hypot(requested.column, requested.row) || 1;
      const facingX = Math.sin(character.rotation?.y ?? 0);
      const facingZ = Math.cos(character.rotation?.y ?? 0);
      const ranked = available.map((move) => {
        const dx = move.column - current.column;
        const dz = move.row - current.row;
        const length = Math.hypot(dx, dz) || 1;
        const forwardScore = (dx / length) * (requested.column / inputLength) +
          (dz / length) * (requested.row / inputLength);
        const facingScore = (dx / length) * facingX + (dz / length) * facingZ;
        return { move, forwardScore, facingScore };
      }).sort((a, b) =>
        b.forwardScore - a.forwardScore || b.facingScore - a.facingScore
      );
      const selected = ranked[0]?.move;
      if (selected && requestExplorationMove(session, selected.coordinate)) {
        movement.moved = true;
        movement.direction = {
          x: Math.sign(selected.column - current.column),
          z: Math.sign(selected.row - current.row),
        };
        movement.distance = Math.hypot(
          selected.column - current.column,
          selected.row - current.row
        ) * board.tileSize;
      } else {
        movement.blocked = true;
        movement.collision = { reason: "knight-destination-unavailable" };
      }
    }
  }

  // Cada personagem usa seu próprio padrão de movimento de xadrez.
  // O trajeto é validado casa por casa para impedir atravessar peças, terreno
  // bloqueado, portas ou obstáculos; somente a casa final recebe reserva.
  if (!updateOptions.completeCurrentStepOnly && !isControlledKnight && !session.stepTarget && input.lengthSq() > 0) {
    const direction = getGridDirection(input);
    const currentSquare = findCurrentSquare(session.THREE, board, character.position);

    if (!currentSquare || !direction) {
      movement.blocked = true;
      movement.collision = { reason: "character-not-centered-on-board-square" };
    } else {
      const profile = getPieceMovementProfile(session.actorId, direction);
      if (session.pendingMove) profile.maxDistance = session.pendingMove.distance;

      // Regra universal: qualquer peça pode entrar diretamente numa porta
      // aberta, mesmo quando a direção não pertence ao movimento normal dela.
      const frontCoordinate = formatKingdomCoordinate(
        currentSquare.column + direction.column,
        currentSquare.row + direction.row,
        board.rows
      );
      const frontCell = frontCoordinate && board.getCell?.(frontCoordinate);
      const doorOrientation = frontCoordinate
        ? getDoorEntryOrientation(frontCoordinate, board.rows)
        : null;
      const alignedDoorEntry = doorOrientation === "horizontal"
        ? direction.row === 0
        : doorOrientation === "vertical"
          ? direction.column === 0
          : false;
      const enteringOpenDoor = frontCell?.decor === "gateOpen" && alignedDoorEntry;
      if (enteringOpenDoor) {
        profile.maxDistance = 1;
      } else if (session.actorId === "black-bishop-a" && !direction.diagonal) {
        profile.maxDistance = 0;
        movement.blocked = true;
        movement.collision = { reason: "bishop-must-move-diagonally-or-enter-door" };
      }
      const start = {
        x: character.position.x,
        y: character.position.y,
        z: character.position.z,
      };
      let destination = null;
      let destinationCoordinate = null;
      let previousPosition = start;
      let blockedReason = null;
      let travelled = 0;

      for (let distance = 1; distance <= profile.maxDistance; distance += 1) {
        const column = currentSquare.column + direction.column * distance;
        const row = currentSquare.row + direction.row * distance;
        const outsideGrid = column < 0 || column >= (board.columns ?? 8) ||
          row < 0 || row >= (board.rows ?? 8);
        if (outsideGrid) {
          blockedReason = { reason: "board-boundary" };
          break;
        }

        const coordinate = formatKingdomCoordinate(column, row, board.rows);
        if (session.actorId !== "black-bishop-a" && coordinate && isGuardedDoorApproach(
          coordinate,
          (guardCoordinate) => Boolean(board.isSquareOccupiedByPiece?.(guardCoordinate)),
          board.rows
        )) {
          blockedReason = { reason: "door-approach-guarded", coordinate };
          break;
        }
        if (!coordinate || !board.isWalkable?.(coordinate)) {
          blockedReason = { reason: "terrain-blocked", coordinate };
          break;
        }

        const candidate = board.getWorldPosition?.(coordinate);
        if (!candidate) {
          blockedReason = { reason: "destination-unavailable", coordinate };
          break;
        }

        const cell = board.getCell?.(coordinate);
        if (cell?.decor === "gateOpen") {
          if (distance !== 1) {
            blockedReason = { reason: "door-must-be-entered-directly", coordinate };
            break;
          }
          const entryOrientation = getDoorEntryOrientation(coordinate, board.rows);
          const alignedEntry = entryOrientation === "horizontal"
            ? direction.row === 0
            : entryOrientation === "vertical"
              ? direction.column === 0
              : false;
          if (!alignedEntry) {
            blockedReason = { reason: "door-entry-misaligned", coordinate, entryOrientation };
            break;
          }
        }

        const collision = canTravelToSquare(session, previousPosition, candidate);
        if (!collision.allowed) {
          blockedReason = collision;
          break;
        }

        if (board.isSquareOccupiedByPiece?.(coordinate)) {
          blockedReason = { reason: "tile-occupied-by-piece", coordinate };
          break;
        }

        const candidateKey = session.tileOccupancy
          ? getTileKey(session.tileOccupancy, candidate)
          : null;
        if (session.tileOccupancy) {
          releaseDefeatedPieceOccupant(session, coordinate, candidateKey);
          if (!candidateKey || !isTileAvailable(session.tileOccupancy, session.actorId, candidateKey)) {
            blockedReason = { reason: "tile-occupied-or-reserved", coordinate, tile: candidateKey };
            break;
          }
        }

        destination = candidate;
        destinationCoordinate = coordinate;
        previousPosition = candidate;
        travelled = distance;
      }

      if (!destination || (session.pendingMove && destinationCoordinate !== session.pendingMove.coordinate)) {
        movement.blocked = true;
        movement.direction = { x: direction.x, z: direction.z };
        movement.collision = blockedReason ?? { reason: "no-reachable-square" };
      } else {
        const destinationKey = session.tileOccupancy
          ? getTileKey(session.tileOccupancy, destination)
          : null;
        const reserved = !session.tileOccupancy ||
          Boolean(destinationKey && reserveTileMove(session.tileOccupancy, session.actorId, destinationKey));

        if (!reserved) {
          movement.blocked = true;
          movement.direction = { x: direction.x, z: direction.z };
          movement.collision = { reason: "tile-occupied-or-reserved", tile: destinationKey };
        } else {
          const distance = Math.hypot(destination.x - start.x, destination.z - start.z);
          session.stepTarget = {
            start, destination, direction,
            destinationCoordinate,
            duration: distance / Math.max(speed, 0.01),
            elapsed: 0,
            distance,
            travelledSquares: travelled,
          };
          session.pendingMove = null;
        }
      }
    }
  }

  // Mantém a velocidade do trajeto por clique sincronizada com Shift.
  // Ao alternar corrida no meio de um salto, preserva o progresso já feito.
  session.moveSpeed = speed;
  if (session.stepTarget) {
    const step = session.stepTarget;
    const previousProgress = step.duration > 0 ? step.elapsed / step.duration : 1;
    const nextDuration = step.distance / Math.max(speed, 0.01);
    if (Math.abs(nextDuration - step.duration) > 0.0001) {
      step.duration = nextDuration;
      step.elapsed = Math.min(step.duration, previousProgress * step.duration);
    }
    step.elapsed = Math.min(step.duration, step.elapsed + dt);
    const progress = step.duration > 0 ? step.elapsed / step.duration : 1;
    const eased = progress * progress * (3 - 2 * progress);
    const jump = Math.sin(progress * Math.PI) * options.jumpHeight;

    character.position.x = step.start.x + (step.destination.x - step.start.x) * eased;
    character.position.z = step.start.z + (step.destination.z - step.start.z) * eased;
    character.position.y = step.start.y + jump;

    const targetAngle = Math.atan2(step.direction.x, step.direction.z);
    let difference = targetAngle - character.rotation.y;
    while (difference > Math.PI) difference -= Math.PI * 2;
    while (difference < -Math.PI) difference += Math.PI * 2;
    const maxRotation = options.rotationSpeed * dt;
    character.rotation.y += Math.max(-maxRotation, Math.min(maxRotation, difference));

    movement.moved = true;
    movement.running = running;
    movement.distance = step.distance * Math.max(0, progress);
    movement.direction = { x: step.direction.x, z: step.direction.z };
    movement.jumping = progress < 1;

    if (progress >= 1) {
      character.position.set(
        step.destination.x,
        step.destination.y,
        step.destination.z
      );
      const occupancyCompleted = !session.tileOccupancy ||
        completeTileMove(session.tileOccupancy, session.actorId);
      if (!occupancyCompleted) {
        // Se a reserva perdeu validade, o personagem retorna à origem e
        // nenhuma etapa restante da rota é executada.
        character.position.set(step.start.x, step.start.y, step.start.z);
        cancelTileMove(session.tileOccupancy, session.actorId);
        session.stepTarget = null;
        session.moveQueue = [];
        movement.blocked = true;
        movement.jumping = false;
        movement.collision = { reason: "movement-reservation-expired" };
        session.lastResult = { updated: true, deltaTime: dt, elapsedTime: session.elapsedTime, movement };
        return session.lastResult;
      }

      const enteredCell = typeof board.getCell === "function"
        ? board.getCell(step.destinationCoordinate)
        : null;
      if (enteredCell?.decor === "gateOpen") {
        const doorAccess = canEnterPairedDoor(session, step.destinationCoordinate);
        if (doorAccess.allowed && doorAccess.exitPosition) {
          const occupancyMoved = !session.tileOccupancy ||
            teleportTileOccupant(session.tileOccupancy, session.actorId, doorAccess.exitKey);
          if (occupancyMoved) {
            character.position.set(doorAccess.exitPosition.x, doorAccess.exitPosition.y, doorAccess.exitPosition.z);
            movement.teleported = true;
          } else {
            movement.teleportBlocked = true;
          }
        } else {
          movement.teleportBlocked = true;
        }
      }

      session.stepTarget = null;
      movement.stepCompleted = true;
      movement.jumping = false;

      // Movimentos longos são executados como uma sequência de pulos
      // independentes: pousa nesta casa, reserva a próxima e então salta.
      const nextStep = updateOptions.completeCurrentStepOnly ? null : session.moveQueue?.shift();
      if (nextStep) {
        const nextKey = session.tileOccupancy
          ? getTileKey(session.tileOccupancy, nextStep.destination)
          : null;
        const nextReserved = !session.tileOccupancy || Boolean(
          nextKey && reserveTileMove(session.tileOccupancy, session.actorId, nextKey)
        );
        if (nextReserved) {
          const nextStart = {
            x: character.position.x,
            y: character.position.y,
            z: character.position.z,
          };
          const nextDistance = Math.hypot(
            nextStep.destination.x - nextStart.x,
            nextStep.destination.z - nextStart.z
          );
          session.stepTarget = {
            start: nextStart,
            destination: nextStep.destination,
            direction: nextStep.direction,
            destinationCoordinate: nextStep.coordinate,
            duration: nextDistance / Math.max(session.moveSpeed ?? speed, 0.01),
            elapsed: 0,
            distance: nextDistance,
            travelledSquares: 1,
          };
        } else {
          session.moveQueue = [];
        }
      }
    }
  }

  session.elapsedTime += dt;
  session.lastResult = {
    updated: true,
    deltaTime: dt,
    elapsedTime: session.elapsedTime,
    movement,
  };
  return session.lastResult;
}


/** Retorna as casas alcançáveis pela peça atualmente controlada. */
export function getExplorationAvailableMoves(session) {
  assertSession(session);
  const current = findCurrentSquare(session.THREE, session.board, session.character.position);
  if (!current || session.status !== "active" || session.stepTarget) return [];
  const moves = [];
  if (session.actorId === "black-horse-a" || session.actorId === "black-horse-b") {
    // Cavalos percorrem exatamente os oito destinos em L do xadrez.
    // Peças intermediárias podem ser saltadas; o pouso continua validado.
    const knightOffsets = [
      [1, 2], [2, 1], [2, -1], [1, -2],
      [-1, -2], [-2, -1], [-2, 1], [-1, 2],
    ];
    for (const [dx, dz] of knightOffsets) {
      const column = current.column + dx;
      const row = current.row + dz;
      if (column < 0 || column >= (session.board.columns ?? 8) ||
          row < 0 || row >= (session.board.rows ?? 8)) continue;
      const coordinate = formatKingdomCoordinate(column, row, session.board.rows);
      if (!coordinate || !session.board.isWalkable?.(coordinate) ||
          session.board.isSquareOccupiedByPiece?.(coordinate)) continue;
      const position = session.board.getWorldPosition?.(coordinate);
      if (!position) continue;
      const collision = canOccupyPosition(session.THREE, session.limitations, position, {
        radius: session.options.characterRadius,
        height: session.options.characterHeight,
      });
      if (!collision.allowed) continue;
      const key = session.tileOccupancy ? getTileKey(session.tileOccupancy, position) : null;
      if (session.tileOccupancy &&
          (!key || !isTileAvailable(session.tileOccupancy, session.actorId, key))) continue;
      moves.push({ coordinate, distance: 1, column, row, knightJump: true });
    }
    return moves;
  }
  const directions = [
    [-1, -1], [0, -1], [1, -1], [-1, 0],
    [1, 0], [-1, 1], [0, 1], [1, 1],
  ];
  for (const [dx, dz] of directions) {
    const direction = { x: dx, z: dz, diagonal: Boolean(dx && dz) };
    const profile = getPieceMovementProfile(session.actorId, direction);
    if (session.actorId === "black-bishop-a" && !direction.diagonal) {
      const doorCoordinate = formatKingdomCoordinate(
        current.column + dx, current.row + dz, session.board.rows
      );
      const doorCell = doorCoordinate && session.board.getCell?.(doorCoordinate);
      const orientation = doorCoordinate
        ? getDoorEntryOrientation(doorCoordinate, session.board.rows) : null;
      const aligned = orientation === "horizontal" ? dz === 0
        : orientation === "vertical" ? dx === 0 : false;
      if (doorCell?.decor !== "gateOpen" || !aligned) continue;
      profile.maxDistance = 1;
    }
    let previous = {
      x: session.character.position.x, y: session.character.position.y,
      z: session.character.position.z,
    };
    for (let distance = 1; distance <= profile.maxDistance; distance += 1) {
      const column = current.column + dx * distance;
      const row = current.row + dz * distance;
      if (column < 0 || column >= (session.board.columns ?? 8) ||
          row < 0 || row >= (session.board.rows ?? 8)) break;
      const coordinate = formatKingdomCoordinate(column, row, session.board.rows);
      if (!coordinate || !session.board.isWalkable?.(coordinate) ||
          session.board.isSquareOccupiedByPiece?.(coordinate)) break;
      const candidateCell = session.board.getCell?.(coordinate);
      if (candidateCell?.decor === "gateOpen" &&
          session.actorId !== "black-bishop-a" &&
          session.options.canUseDoor?.(coordinate) === false) break;
      const position = session.board.getWorldPosition?.(coordinate);
      if (!position || !canTravelToSquare(session, previous, position).allowed) break;
      const key = session.tileOccupancy ? getTileKey(session.tileOccupancy, position) : null;
      if (session.tileOccupancy && (!key ||
          !isTileAvailable(session.tileOccupancy, session.actorId, key))) break;
      moves.push({ coordinate, distance, column, row });
      previous = position;
    }
  }
  return moves;
}

/** Agenda o deslocamento para uma casa previamente validada. */
export function requestExplorationMove(session, coordinate) {
  assertSession(session);
  if (session.status !== "active" || session.stepTarget) return false;

  const move = getExplorationAvailableMoves(session)
    .find((entry) => entry.coordinate === coordinate);
  if (!move) return false;

  const current = findCurrentSquare(session.THREE, session.board, session.character.position);
  const parsed = parseKingdomCoordinate(coordinate, session.board.rows);
  const destination = session.board.getWorldPosition?.(
    coordinate,
    session.character.position.y
  );
  if (!current || !parsed || !destination) return false;

  // Mantém o registro de ocupação alinhado à posição real do personagem.
  // Isso recupera reservas antigas sem permitir que duas peças ocupem a mesma casa.
  if (session.tileOccupancy) {
    const currentKey = getTileKey(session.tileOccupancy, session.character.position);
    const actor = session.tileOccupancy.actors.get(session.actorId);
    if (!currentKey) return false;
    if (!actor) {
      registerTileOccupant(session.tileOccupancy, session.actorId, session.character.position);
    } else if (!actor.target && actor.tile !== currentKey) {
      unregisterTileOccupant(session.tileOccupancy, session.actorId);
      registerTileOccupant(session.tileOccupancy, session.actorId, session.character.position);
    } else if (actor.target) {
      return false;
    }
  }

  const requestedMultiplier = typeof session.options.getMovementSpeedMultiplier === "function"
    ? session.options.getMovementSpeedMultiplier()
    : 1;
  const movementMultiplier = Number.isFinite(requestedMultiplier)
    ? Math.min(1, Math.max(0.25, requestedMultiplier))
    : 1;
  const running = session.controller.actions.has("run");
  const speed = session.controller.moveSpeed *
    (running ? session.controller.runMultiplier : 1) *
    movementMultiplier;
  const direction = {
    x: Math.sign(parsed.column - current.column),
    z: Math.sign(parsed.row - current.row),
  };
  const route = [];
  if (move.knightJump) {
    // O cavalo executa um único salto até o destino em L, sem casas intermediárias.
    route.push({ coordinate, destination, direction });
  } else {
    for (let step = 1; step <= move.distance; step += 1) {
      const stepCoordinate = formatKingdomCoordinate(
        current.column + direction.x * step,
        current.row + direction.z * step,
        session.board.rows
      );
      const stepPosition = stepCoordinate && session.board.getWorldPosition?.(
        stepCoordinate,
        session.character.position.y
      );
      if (!stepCoordinate || !stepPosition) return false;
      route.push({
        coordinate: stepCoordinate,
        destination: stepPosition,
        direction,
      });
    }
  }
  if (!route.length) return false;

  // Reserva somente a próxima casa. As demais serão reservadas uma a uma
  // depois que a peça pousar, evitando um único salto até o destino final.
  const firstKey = session.tileOccupancy
    ? getTileKey(session.tileOccupancy, route[0].destination)
    : null;
  if (session.tileOccupancy &&
      (!firstKey || !reserveTileMove(session.tileOccupancy, session.actorId, firstKey))) {
    return false;
  }

  const startPosition = {
    x: session.character.position.x,
    y: session.character.position.y,
    z: session.character.position.z,
  };
  const firstDistance = Math.hypot(
    route[0].destination.x - startPosition.x,
    route[0].destination.z - startPosition.z
  );
  session.moveQueue = route.slice(1);
  session.moveSpeed = speed;
  session.stepTarget = {
    start: startPosition,
    destination: route[0].destination,
    direction: route[0].direction,
    destinationCoordinate: route[0].coordinate,
    duration: firstDistance / Math.max(speed, 0.01),
    elapsed: 0,
    distance: firstDistance,
    travelledSquares: 1,
  };
  session.pendingMove = null;
  return true;
}

export function pauseExploration(session) {
  assertSession(session);
  if (session.status !== "active") return false;
  session.status = "paused";
  setWorldControlsEnabled(session.controller, false);
  return true;
}

export function resumeExploration(session) {
  assertSession(session);
  if (session.status !== "paused" || session.world.status !== "active") return false;
  session.status = "active";
  setWorldControlsEnabled(session.controller, true);
  return true;
}

export function stopExploration(session) {
  assertSession(session);
  if (session.status === "stopped") return false;
  session.status = "stopped";
  setWorldControlsEnabled(session.controller, false);
  return true;
}

export function getExplorationSnapshot(session) {
  assertSession(session);
  return {
    status: session.status,
    worldId: session.world.id,
    characterName: session.character.name || null,
    elapsedTime: session.elapsedTime,
    lastResult: session.lastResult
      ? { ...session.lastResult, movement: { ...session.lastResult.movement } }
      : null,
    tileSize: session.options.tileSize,
    movingBetweenSquares: Boolean(session.stepTarget),
    currentSquare: findCurrentSquare(session.THREE, session.board, session.character.position),
  };
}
