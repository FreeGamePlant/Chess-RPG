/**
 * Chess RPG - Companion Follow
 *
 * IA de acompanhamento do Makemake: calcula um caminho por casas,
 * desloca uma casa por vez e usa o mesmo salto visual do Joker Pawn.
 */

import { getTileKey, isTileAvailable, reserveTileMove, completeTileMove, cancelTileMove, unregisterTileOccupant, teleportTileOccupant } from "./tileOccupancy.js";
import { formatKingdomCoordinate, parseKingdomCoordinate, AI_RESERVED_COORDINATES } from "./kingdomMapConfig.js";

function getBoardDoorPair(board, coordinate) {
  return board?.resources?.doorPairs?.find((pair) => pair.a === coordinate || pair.b === coordinate) ?? null;
}
function getBoardDoorExit(board, coordinate) {
  const pair = getBoardDoorPair(board, coordinate);
  if (!pair) return null;
  return pair.a === coordinate ? (pair.exitA ?? pair.b) : (pair.exitB ?? pair.a);
}
function getBoardDoorEntryOrientation(board, coordinate) {
  const pair = getBoardDoorPair(board, coordinate);
  if (!pair) return null;
  const explicit = pair.a === coordinate ? pair.orientationA : pair.orientationB;
  if (explicit === "horizontal" || explicit === "vertical") return explicit;
  const source = parseKingdomCoordinate(coordinate, board.rows);
  const destination = parseKingdomCoordinate(getBoardDoorExit(board, coordinate), board.rows);
  if (!source || !destination) return null;
  return source.row === destination.row ? "horizontal"
    : source.column === destination.column ? "vertical" : null;
}

const sessions = new WeakSet();

function getBoardLocalPosition(THREE, board, worldPosition) {
  board.group.updateWorldMatrix(true, false);
  return board.group.worldToLocal(new THREE.Vector3(
    worldPosition.x,
    worldPosition.y,
    worldPosition.z
  ));
}

function getSquareAtPosition(THREE, board, position) {
  const local = getBoardLocalPosition(THREE, board, position);
  const columns = board.columns ?? 8;
  const rows = board.rows ?? 8;
  const column = Math.round(local.x / board.tileSize + (columns - 1) / 2);
  const row = Math.round(local.z / board.tileSize + (rows - 1) / 2);
  if (column < 0 || column >= columns || row < 0 || row >= rows) return null;

  const centerX = (column - (columns - 1) / 2) * board.tileSize;
  const centerZ = (row - (rows - 1) / 2) * board.tileSize;
  if (Math.hypot(local.x - centerX, local.z - centerZ) > board.tileSize * 0.48) {
    return null;
  }
  return { column, row };
}

function getSquareWorldPosition(THREE, board, square, y) {
  const local = new THREE.Vector3(
    (square.column - ((board.columns ?? 8) - 1) / 2) * board.tileSize,
    board.tileHeight,
    (square.row - ((board.rows ?? 8) - 1) / 2) * board.tileSize
  );
  board.group.updateWorldMatrix(true, false);
  const world = board.group.localToWorld(local);
  return { x: world.x, y: Number.isFinite(y) ? y : world.y, z: world.z };
}

function getLeaderForward(leader) {
  const x = Math.sin(leader.rotation?.y ?? 0);
  const z = Math.cos(leader.rotation?.y ?? 0);
  return Math.abs(x) > Math.abs(z)
    ? { column: Math.sign(x), row: 0 }
    : { column: 0, row: Math.sign(z) };
}

function getFollowerPathProfile(actorId) {
  // Bispos, cavalos e os protagonistas especiais mantêm seus perfis próprios.
  if (actorId === "black-bishop-a" ||
      actorId === "black-horse-a" ||
      actorId === "black-horse-b" ||
      actorId === "makemake" ||
      actorId === "M" ||
      actorId === "joker-pawn" ||
      actorId === "joker-pawn-player" ||
      actorId === "JP") {
    return getPieceMoveDirections(actorId);
  }
  // O restante do Bando pode usar diagonais de uma casa para acompanhar
  // o líder por rotas mais diretas. findPath continua impedindo cortar cantos.
  return {
    directions: [
      { column: 1, row: 0 }, { column: -1, row: 0 },
      { column: 0, row: 1 }, { column: 0, row: -1 },
      { column: 1, row: 1 }, { column: 1, row: -1 },
      { column: -1, row: 1 }, { column: -1, row: -1 },
    ],
    maxDistance: 1,
    mode: "step",
  };
}

function getPieceMoveDirections(pieceType, pieceColor) {
  const all = [
    { column: 1, row: 0 }, { column: -1, row: 0 },
    { column: 0, row: 1 }, { column: 0, row: -1 },
    { column: 1, row: 1 }, { column: 1, row: -1 },
    { column: -1, row: 1 }, { column: -1, row: -1 },
  ];
  const orthogonal = all.filter((direction) => Boolean(direction.column) !== Boolean(direction.row));
  const diagonal = all.filter((direction) => direction.column && direction.row);
  switch (pieceType) {
    case "JP":
    case "joker-pawn":
    case "joker-pawn-player":
      return { directions: all, maxDistance: 3, mode: "slide" };
    case "M":
    case "makemake":
      return {
        directions: [
          ...orthogonal,
          ...diagonal,
        ],
        maxDistance: 3,
        mode: "magician",
      };
    case "B":
    case "black-bishop-a":
      // O Bispo mantém o movimento clássico também como acompanhante:
      // somente diagonais, deslizando até encontrar um bloqueio.
      return { directions: diagonal, maxDistance: 7, mode: "slide" };
    case "R":
      return { directions: orthogonal, maxDistance: 7, mode: "slide" };
    case "Q":
    case "D":
      return { directions: all, maxDistance: 7, mode: "slide" };
    case "N":
    case "black-horse-a":
    case "black-horse-b":
      return {
        directions: [
          { column: 1, row: 2 }, { column: 2, row: 1 },
          { column: 2, row: -1 }, { column: 1, row: -2 },
          { column: -1, row: -2 }, { column: -2, row: -1 },
          { column: -2, row: 1 }, { column: -1, row: 2 },
        ],
        maxDistance: 1,
        mode: "jump",
      };
    case "P":
      // Durante o acompanhamento, o peão continua avançando uma casa por
      // etapa, mas pode recuar para alcançar o grupo quando o líder fica
      // do outro lado. Isso é comportamento de navegação, não ataque.
      return {
        directions: [{ column: 0, row: 1 }, { column: 0, row: -1 }],
        maxDistance: 1,
        mode: "pawn",
      };
    case "K":
      return { directions: all, maxDistance: 1, mode: "step" };
    default:
      return { directions: all, maxDistance: 1, mode: "step" };
  }
}

function isCrowdedWithOtherAlly(session, square) {
  const members = session.getPartyMembers?.() ?? [];
  for (const member of members) {
    const model = member?.model ?? member;
    if (!model?.position || model === session.follower || model === session.leader) continue;
    const otherSquare = getSquareAtPosition(session.THREE, session.board, model.position);
    if (!otherSquare) continue;
    const separation = Math.max(
      Math.abs(square.column - otherSquare.column),
      Math.abs(square.row - otherSquare.row)
    );
    // Mantém uma casa de espaço entre aliados que não são o líder direto.
    if (separation < 2) return true;
  }
  return false;
}

function findPath(start, target, blocked, columns = 8, rows = 8, getPortalNeighbor = null, movement = null, canEnterPortal = null, avoidFirstStep = null, canEnterOpenGate = null) {
  const key = (square) => `${square.column},${square.row}`;
  const queue = [start];
  let queueIndex = 0;
  const previous = new Map([[key(start), null]]);
  const profile = movement ?? { directions: [
    { column: 1, row: 0 }, { column: -1, row: 0 },
    { column: 0, row: 1 }, { column: 0, row: -1 },
  ], maxDistance: 1, mode: "step" };

  while (queueIndex < queue.length) {
    const current = queue[queueIndex++];
    if (current.column === target.column && current.row === target.row) {
      const path = [];
      let cursor = key(current);
      while (cursor !== key(start)) {
        const [column, row] = cursor.split(",").map(Number);
        path.unshift({ column, row });
        cursor = previous.get(cursor);
      }

      // Desdobra movimentos deslizantes em etapas de uma casa.
      // Assim, uma torre/bispo/rainha/Jester/Magician anima um pulinho
      // por quadrado, em vez de fazer um único salto longo.
      if (profile.mode !== "jump" && path.length) {
        const steppedPath = [];
        let from = start;
        for (const destination of path) {
          const deltaColumn = destination.column - from.column;
          const deltaRow = destination.row - from.row;
          const distance = Math.max(Math.abs(deltaColumn), Math.abs(deltaRow));
          const stepColumn = Math.sign(deltaColumn);
          const stepRow = Math.sign(deltaRow);
          for (let step = 1; step <= distance; step += 1) {
            steppedPath.push({
              column: from.column + stepColumn * step,
              row: from.row + stepRow * step,
            });
          }
          from = destination;
        }
        return steppedPath;
      }

      return path;
    }

    const neighbors = [];
    const cardinalDoorDirections = [
      { column: 1, row: 0 }, { column: -1, row: 0 },
      { column: 0, row: 1 }, { column: 0, row: -1 },
    ];
    const directionKey = (direction) => `${direction.column},${direction.row}`;
    const movementDirections = [...profile.directions];
    for (const direction of cardinalDoorDirections) {
      if (!movementDirections.some((item) => directionKey(item) === directionKey(direction))) {
        movementDirections.push(direction);
      }
    }
    for (const direction of movementDirections) {
      const normalDirection = profile.directions.some((item) => directionKey(item) === directionKey(direction));
      const limit = normalDirection
        ? (profile.mode === "magician" && direction.column && direction.row ? 1 : profile.maxDistance)
        : 1;
      for (let distance = 1; distance <= limit; distance += 1) {
        const next = {
          column: current.column + direction.column * distance,
          row: current.row + direction.row * distance,
        };
        if (next.column < 0 || next.column >= columns || next.row < 0 || next.row >= rows) break;
        if (profile.mode !== "jump" && distance > 1) {
          const previousSquare = {
            column: current.column + direction.column * (distance - 1),
            row: current.row + direction.row * (distance - 1),
          };
          if (blocked(previousSquare)) break;
        }
        const portalExit = getPortalNeighbor?.(next);
        const openGateTraversal = canEnterOpenGate?.(current, next) === true;
        // Portais pareados e portões comuns abertos permitem aproximação
        // cardinal mesmo para bispos/cavalos; o portão comum não teletransporta.
        if (!normalDirection && !openGateTraversal &&
            (!portalExit || distance !== 1 || !canEnterPortal?.(current, next))) continue;
        if (openGateTraversal && distance !== 1) continue;
        if (portalExit && (distance !== 1 || !canEnterPortal?.(current, next))) {
          if (profile.mode === "jump") continue;
          break;
        }
        if (blocked(next)) {
          if (profile.mode === "jump") continue;
          break;
        }

        // A navegação dos aliados considera a própria casa diagonal como
        // destino válido. Em mapas com plataformas/caminhos diagonais, as
        // duas casas ortogonais laterais podem ser água ou vazio; exigir que
        // ambas estejam livres desconecta essas rotas e deixa o aliado preso.
        // A colisão real continua sendo validada em blocked(next). Para peças
        // deslizantes, preservamos a regra conservadora contra cortar cantos.
        if (direction.column && direction.row &&
            profile.mode === "slide" && profile.mode !== "jump") {
          const previousStep = {
            column: current.column + direction.column * (distance - 1),
            row: current.row + direction.row * (distance - 1),
          };
          const horizontalSide = {
            column: previousStep.column + direction.column,
            row: previousStep.row,
          };
          const verticalSide = {
            column: previousStep.column,
            row: previousStep.row + direction.row,
          };
          if (blocked(horizontalSide) || blocked(verticalSide)) break;
        }
        neighbors.push(next);
        if (portalExit) break;
      }
    }

    // Desempate determinístico: não troca aleatoriamente de rota durante
    // a perseguição, evitando oscilações e ciclos visuais de pulos.
    neighbors.sort((a, b) => {
      const aDistance = Math.abs(a.column - target.column) + Math.abs(a.row - target.row);
      const bDistance = Math.abs(b.column - target.column) + Math.abs(b.row - target.row);
      return aDistance - bDistance || a.row - b.row || a.column - b.column;
    });
    for (const next of neighbors) {
      if (current === start && avoidFirstStep &&
          next.column === avoidFirstStep.column && next.row === avoidFirstStep.row) continue;
      const nextKey = key(next);
      if (previous.has(nextKey)) continue;
      previous.set(nextKey, key(current));
      queue.push(next);
    }

    const portalExit = getPortalNeighbor?.(current);
    if (portalExit &&
        !(current === start && avoidFirstStep &&
          portalExit.column === avoidFirstStep.column && portalExit.row === avoidFirstStep.row) &&
        portalExit.column >= 0 && portalExit.column < columns &&
        portalExit.row >= 0 && portalExit.row < rows) {
      const portalKey = key(portalExit);
      if (!previous.has(portalKey) && !blocked(portalExit)) {
        previous.set(portalKey, key(current));
        queue.push(portalExit);
      }
    }
  }
  return [];
}
function releaseDefeatedPieceOccupant(session, coordinate, tileKey) {
  if (!session.tileOccupancy || !tileKey) return;
  const occupantId = session.tileOccupancy.occupants.get(tileKey);
  if (occupantId?.startsWith("map-piece-") &&
      !session.board.isSquareOccupiedByPiece?.(coordinate)) {
    unregisterTileOccupant(session.tileOccupancy, occupantId);
  }
}

function isBlocked(session, square) {
  const coordinate = formatKingdomCoordinate(square.column, square.row, session.board.rows ?? 8);
  const traversal = session.lastDoorTraversal;
  if (traversal?.stepsRemaining > 0 &&
      (coordinate === traversal.entryCoordinate || coordinate === traversal.exitCoordinate)) {
    // Mantém o par de portas temporariamente fora da rota para a IA se afastar
    // da saída antes de considerar uma nova travessia.
    return true;
  }
  const position = getSquareWorldPosition(
    session.THREE,
    session.board,
    square,
    session.follower.position.y
  );
  if (AI_RESERVED_COORDINATES.includes(coordinate)) return true;
  if (typeof session.board.isWalkable === "function" && !session.board.isWalkable(coordinate)) return true;
  const cell = session.board.getCell?.(coordinate);
  if (cell?.decor === "gateOpen") {
    const exitCoordinate = getBoardDoorExit(session.board, coordinate);
    if (!exitCoordinate) {
      // Portões de grades do Ato 2 são passagens normais, não portais.
      // A animação remove as grades para baixo; ignoramos a colisão residual
      // dos pilares/estrutura e validamos apenas a ocupação da casa.
      if (session.board.isSquareOccupiedByPiece?.(coordinate)) return true;
      if (session.tileOccupancy) {
        const tileKey = getTileKey(session.tileOccupancy, position);
        if (!tileKey || !isTileAvailable(session.tileOccupancy, session.actorId, tileKey)) return true;
      }
      return false;
    }
    const exitCell = session.board.getCell?.(exitCoordinate);
    const exitPosition = exitCoordinate && session.board.getWorldPosition?.(exitCoordinate);
    if (AI_RESERVED_COORDINATES.includes(exitCoordinate) ||
        !exitCell || !exitPosition || !session.board.isWalkable?.(exitCoordinate)) return true;
    if (session.board.isSquareOccupiedByPiece?.(exitCoordinate)) return true;
    if (session.tileOccupancy) {
      const exitKey = getTileKey(session.tileOccupancy, exitPosition);
      releaseDefeatedPieceOccupant(session, exitCoordinate, exitKey);
      if (!exitKey || !isTileAvailable(session.tileOccupancy, session.actorId, exitKey)) return true;
    }
    if (session.limitations) {
      const exitCollision = session.canOccupyPosition(session.THREE, session.limitations, exitPosition, {
        radius: session.options.characterRadius, height: session.options.characterHeight,
      });
      if (!exitCollision.allowed) return true;
    }
    // Portais validam a saída; não aplicamos colisões residuais do arco na entrada.
    return false;
  }
  if (session.tileOccupancy) {
    const tileKey = getTileKey(session.tileOccupancy, position);
    if (!tileKey || !isTileAvailable(session.tileOccupancy, session.actorId, tileKey)) return true;
  }
  if (!session.limitations) return false;
  const result = session.canOccupyPosition(
    session.THREE, session.limitations, position,
    { radius: session.options.characterRadius, height: session.options.characterHeight }
  );
  return !result.allowed;
}

export function createCompanionFollower(THREE, leader, follower, options = {}) {
  if (!THREE?.Vector3 || !leader?.position || !follower?.position) {
    throw new TypeError("Informe dois objetos 3D e o namespace Three.js.");
  }

  const config = {
    distance: options.distance ?? 2,
    lateralOffset: options.lateralOffset ?? 0,
    smoothness: options.smoothness ?? 5,
    heightOffset: options.heightOffset ?? 0,
    jumpHeight: options.jumpHeight ?? 0.42,
    stepSpeed: options.stepSpeed ?? 4,
    getMovementSpeedMultiplier: options.getMovementSpeedMultiplier ?? null,
    characterRadius: options.characterRadius ?? 0.35,
    characterHeight: options.characterHeight ?? 1.8,
  };

  for (const [key, value] of Object.entries(config)) {
    if (key === "getMovementSpeedMultiplier") continue;
    if (!Number.isFinite(value) || (key !== "lateralOffset" && value < 0)) {
      throw new RangeError(`A opção ${key} possui um valor inválido.`);
    }
  }

  const session = {
    THREE,
    leader,
    follower,
    board: options.board ?? null,
    tileOccupancy: options.tileOccupancy ?? null,
    actorId: options.actorId ?? "makemake",
    limitations: options.limitations ?? null,
    canOccupyPosition: options.canOccupyPosition ?? null,
    options: config,
    stepTarget: null,
    followTarget: null,
    lastDoorTraversal: null,
    previousSquare: null,
    getPartyMembers: typeof options.getPartyMembers === "function" ? options.getPartyMembers : null,
    blockedSeconds: 0,
    status: "active",
    lastLeaderSquare: options.board
      ? getSquareAtPosition(THREE, options.board, leader.position)
      : null,
  };

  if (session.options.getMovementSpeedMultiplier !== null &&
      typeof session.options.getMovementSpeedMultiplier !== "function") {
    throw new TypeError("getMovementSpeedMultiplier precisa ser uma função.");
  }
  if (session.board && (!session.board.group || !Number.isFinite(session.board.tileSize))) {
    throw new TypeError("O acompanhante precisa receber um tabuleiro válido.");
  }
  if (session.limitations && typeof session.canOccupyPosition !== "function") {
    throw new TypeError("A verificação de obstáculos é necessária quando limitations é informado.");
  }

  sessions.add(session);
  return session;
}

/** Atualiza a IA: Makemake procura a casa atrás de Joker Pawn e percorre o caminho em saltos. */
export function updateCompanionFollower(session, deltaTime) {
  if (!session || !sessions.has(session) || session.status !== "active") return false;
  if (!Number.isFinite(deltaTime) || deltaTime < 0) {
    throw new RangeError("deltaTime precisa ser positivo ou zero.");
  }
  if (!session.board) return false;

  const { THREE, leader, follower, board, options } = session;
  const leaderSquare = getSquareAtPosition(THREE, board, leader.position);
  const followerSquare = session.stepTarget?.from ?? getSquareAtPosition(THREE, board, follower.position);
  if (!leaderSquare || !followerSquare) return false;

  if (!session.stepTarget) {
    const leaderMoved = !session.lastLeaderSquare ||
      leaderSquare.column !== session.lastLeaderSquare.column ||
      leaderSquare.row !== session.lastLeaderSquare.row;
    if (leaderMoved) session.lastLeaderSquare = { ...leaderSquare };

    // Mantém uma casa vazia entre líder e aliado: a distância ideal é
    // exatamente duas casas no eixo Chebyshev. Distâncias maiores também
    // exigem perseguição, mesmo que o líder permaneça parado.
    const leaderSeparation = Math.max(
      Math.abs(followerSquare.column - leaderSquare.column),
      Math.abs(followerSquare.row - leaderSquare.row)
    );
    const outsideLeaderBuffer = leaderSeparation === 2;
    const followerCoordinate = formatKingdomCoordinate(
      followerSquare.column, followerSquare.row, board.rows ?? 8
    );
    const followerNeedsToLeaveReservedTile = AI_RESERVED_COORDINATES.includes(followerCoordinate);
    const crowdedWithParty = isCrowdedWithOtherAlly(session, followerSquare);
    // A distância mínima é uma condição de formação, não um motivo para
    // ignorar o deslocamento do líder. Se ele avançou, o seguidor recalcula
    // a rota mesmo quando já está a duas ou mais casas de distância.
    if (!leaderMoved && outsideLeaderBuffer && !session.followTarget &&
        !followerNeedsToLeaveReservedTile && !crowdedWithParty) {
      session.followTarget = null;
      return false;
    }

    if (!followerNeedsToLeaveReservedTile && session.followTarget &&
        followerSquare.column === session.followTarget.column &&
        followerSquare.row === session.followTarget.row) {
      session.followTarget = null;
      return false;
    }

    const forward = getLeaderForward(leader);
    const distanceInTiles = Math.max(2, Math.round(options.distance / board.tileSize));
    const lateralInTiles = Math.round(options.lateralOffset / board.tileSize);
    const side = { column: forward.row, row: -forward.column };
    const preferred = {
      column: leaderSquare.column - forward.column * distanceInTiles + side.column * lateralInTiles,
      row: leaderSquare.row - forward.row * distanceInTiles + side.row * lateralInTiles,
    };
    const columns = board.columns ?? 8;
    const rows = board.rows ?? 8;
    const targets = [];
    if (!leaderMoved && session.followTarget) {
      targets.push(session.followTarget);
    } else {
      // Em formação normal, procura até duas casas do líder. Se estiver
      // encostado a outro aliado, amplia só essa busca para encontrar uma
      // casa de recuo sem abandonar o grupo.
      const targetRadius = crowdedWithParty ? 6 : 5;
      for (let dc = -targetRadius; dc <= targetRadius; dc += 1) {
        for (let dr = -targetRadius; dr <= targetRadius; dr += 1) {
          const candidate = { column: leaderSquare.column + dc, row: leaderSquare.row + dr };
          if (candidate.column < 0 || candidate.column >= columns ||
              candidate.row < 0 || candidate.row >= rows ||
              Math.max(Math.abs(dc), Math.abs(dr)) < 2) continue;
          targets.push(candidate);
        }
      }
      targets.sort((a, b) =>
        (Math.abs(a.column - preferred.column) + Math.abs(a.row - preferred.row)) -
        (Math.abs(b.column - preferred.column) + Math.abs(b.row - preferred.row))
      );
    }

    let path = [];
    let bestPathScore = Infinity;
    let bestTarget = null;
    for (const candidate of targets) {
      const leaderSeparation = Math.max(
        Math.abs(candidate.column - leaderSquare.column),
        Math.abs(candidate.row - leaderSquare.row)
      );
      if (leaderSeparation < 2 ||
          isBlocked(session, candidate) ||
          isCrowdedWithOtherAlly(session, candidate)) continue;
      let candidatePath = findPath(
        followerSquare,
        candidate,
        (square) => isBlocked(session, square),
        columns,
        rows,
        (square) => {
          const coordinate = formatKingdomCoordinate(square.column, square.row, rows);
          if (board.getCell?.(coordinate)?.decor !== "gateOpen") return null;
          const exitCoordinate = getBoardDoorExit(board, coordinate);
          return exitCoordinate ? parseKingdomCoordinate(exitCoordinate, rows) : null;
        },
        getFollowerPathProfile(session.actorId),
        (from, door) => {
          const coordinate = formatKingdomCoordinate(door.column, door.row, rows);
          const orientation = getBoardDoorEntryOrientation(board, coordinate);
          const deltaColumn = door.column - from.column;
          const deltaRow = door.row - from.row;
          return orientation === "horizontal"
            ? deltaRow === 0 && Math.abs(deltaColumn) === 1
            : orientation === "vertical"
              ? deltaColumn === 0 && Math.abs(deltaRow) === 1
              : false;
        },
        session.previousSquare,
        (from, to) => [from, to].some((square) => {
          const coordinate = formatKingdomCoordinate(square.column, square.row, rows);
          return board.getCell?.(coordinate)?.decor === "gateOpen" && !getBoardDoorExit(board, coordinate);
        })
      );
      // Se não houver rota sem retorno imediato, libera essa restrição como
      // último recurso para que o aliado não fique permanentemente bloqueado.
      if (!candidatePath.length && session.previousSquare) {
        candidatePath = findPath(
          followerSquare,
          candidate,
          (square) => isBlocked(session, square),
          columns,
          rows,
          (square) => {
            const coordinate = formatKingdomCoordinate(square.column, square.row, rows);
            if (board.getCell?.(coordinate)?.decor !== "gateOpen") return null;
            const exitCoordinate = getBoardDoorExit(board, coordinate);
            return exitCoordinate ? parseKingdomCoordinate(exitCoordinate, rows) : null;
          },
          getFollowerPathProfile(session.actorId),
          (from, door) => {
            const coordinate = formatKingdomCoordinate(door.column, door.row, rows);
            const orientation = getBoardDoorEntryOrientation(board, coordinate);
            const deltaColumn = door.column - from.column;
            const deltaRow = door.row - from.row;
            return orientation === "horizontal"
              ? deltaRow === 0 && Math.abs(deltaColumn) === 1
              : orientation === "vertical"
                ? deltaColumn === 0 && Math.abs(deltaRow) === 1
                : false;
          },
          null,
          (from, to) => [from, to].some((square) => {
            const coordinate = formatKingdomCoordinate(square.column, square.row, rows);
            return board.getCell?.(coordinate)?.decor === "gateOpen" && !getBoardDoorExit(board, coordinate);
          })
        );
      }
      if (!candidatePath.length) continue;
      const offsetFromIdeal = Math.abs(candidate.column - preferred.column) +
        Math.abs(candidate.row - preferred.row);
      const score = candidatePath.length + offsetFromIdeal * 0.65;
      if (score < bestPathScore) {
        bestPathScore = score;
        path = candidatePath;
        bestTarget = candidate;
      }
    }
    if (!path.length || !bestTarget) {
      session.followTarget = null;
      session.blockedSeconds += Math.min(deltaTime, 0.1);
      // Regra de recuperação: uma peça presa a pelo menos 10 casas por 10 s
      // procura uma casa livre a até 5 casas de um dos protagonistas.
      const separation = Math.max(
        Math.abs(followerSquare.column - leaderSquare.column),
        Math.abs(followerSquare.row - leaderSquare.row)
      );
      if (separation >= 10 && session.blockedSeconds >= 10 && session.tileOccupancy) {
        const candidates = [];
        for (let dc = -5; dc <= 5; dc += 1) {
          for (let dr = -5; dr <= 5; dr += 1) {
            const radius = Math.max(Math.abs(dc), Math.abs(dr));
            if (radius < 1 || radius > 5) continue;
            const square = { column: leaderSquare.column + dc, row: leaderSquare.row + dr };
            if (square.column < 0 || square.column >= columns || square.row < 0 || square.row >= rows) continue;
            if (isBlocked(session, square)) continue;
            const coordinate = formatKingdomCoordinate(square.column, square.row, rows);
            const position = board.getWorldPosition?.(coordinate);
            const key = position && getTileKey(session.tileOccupancy, position);
            if (position && key && isTileAvailable(session.tileOccupancy, session.actorId, key)) {
              candidates.push({ position, key, radius });
            }
          }
        }
        candidates.sort((a, b) => a.radius - b.radius);
        const destination = candidates[0];
        if (destination && teleportTileOccupant(session.tileOccupancy, session.actorId, destination.key)) {
          follower.position.set(destination.position.x, destination.position.y, destination.position.z);
          session.blockedSeconds = 0;
          session.followTarget = null;
          return true;
        }
      }
      return true;
    }
    session.blockedSeconds = 0;
    session.followTarget = { ...bestTarget };

    const nextSquare = path[0];
    const groundedStart = getSquareWorldPosition(THREE, board, followerSquare);
    if (groundedStart) follower.position.y = groundedStart.y;
    const start = {
      x: follower.position.x,
      y: groundedStart?.y ?? follower.position.y,
      z: follower.position.z,
    };
    const destination = getSquareWorldPosition(THREE, board, nextSquare);
    const destinationKey = session.tileOccupancy ? getTileKey(session.tileOccupancy, destination) : null;
    if (session.tileOccupancy && (!destinationKey || !reserveTileMove(session.tileOccupancy, session.actorId, destinationKey))) {
      session.blockedSeconds += Math.min(deltaTime, 0.1);
      return true;
    }
    const distance = Math.hypot(destination.x - start.x, destination.z - start.z);
    const movementMultiplier = options.getMovementSpeedMultiplier
      ? options.getMovementSpeedMultiplier()
      : 1;
    session.stepTarget = {
      from: followerSquare,
      destinationSquare: nextSquare,
      start,
      destination,
      duration: distance / Math.max(options.stepSpeed * movementMultiplier, 0.01),
      elapsed: 0,
      distance,
    };
  }

  const step = session.stepTarget;
  step.elapsed = Math.min(step.duration, step.elapsed + Math.min(deltaTime, 0.1));
  const progress = step.duration > 0 ? step.elapsed / step.duration : 1;
  const eased = progress * progress * (3 - 2 * progress);
  const jump = Math.sin(progress * Math.PI) * options.jumpHeight;

  follower.position.x = step.start.x + (step.destination.x - step.start.x) * eased;
  follower.position.z = step.start.z + (step.destination.z - step.start.z) * eased;
  follower.position.y = step.start.y + jump;

  const dx = leader.position.x - follower.position.x;
  const dz = leader.position.z - follower.position.z;
  if (Math.abs(dx) + Math.abs(dz) > 0.0001 && follower.rotation) {
    const targetRotation = Math.atan2(dx, dz);
    let difference = targetRotation - follower.rotation.y;
    while (difference > Math.PI) difference -= Math.PI * 2;
    while (difference < -Math.PI) difference += Math.PI * 2;
    const turn = Math.min(1, options.smoothness * Math.min(deltaTime, 0.1));
    follower.rotation.y += difference * turn;
  }

  if (progress >= 1) {
    let movementCommitted = !session.tileOccupancy;
    follower.position.set(
      step.destination.x,
      step.destination.y,
      step.destination.z
    );
    const enteredCoordinate = formatKingdomCoordinate(
      step.destinationSquare.column, step.destinationSquare.row, board.rows ?? 8
    );
    const enteredCell = board.getCell?.(enteredCoordinate);
    let finalCoordinate = enteredCoordinate;
    if (enteredCell?.decor === "gateOpen" && getBoardDoorExit(board, enteredCoordinate)) {
      const exitCoordinate = getBoardDoorExit(board, enteredCoordinate);
      const exitCell = exitCoordinate && board.getCell?.(exitCoordinate);
      const exitPosition = exitCoordinate && board.getWorldPosition?.(exitCoordinate);
      const exitKey = session.tileOccupancy && exitPosition ? getTileKey(session.tileOccupancy, exitPosition) : null;
      releaseDefeatedPieceOccupant(session, exitCoordinate, exitKey);
      const exitClear = Boolean(exitCoordinate && exitCell && exitPosition &&
        board.isWalkable?.(exitCoordinate) &&
        !board.isSquareOccupiedByPiece?.(exitCoordinate) &&
        (!session.tileOccupancy || (exitKey && isTileAvailable(session.tileOccupancy, session.actorId, exitKey))));
      if (exitClear) {
        if (session.tileOccupancy) {
          const completed = completeTileMove(session.tileOccupancy, session.actorId);
          if (!completed || !teleportTileOccupant(session.tileOccupancy, session.actorId, exitKey)) {
            follower.position.set(step.start.x, step.start.y, step.start.z);
            cancelTileMove(session.tileOccupancy, session.actorId);
            session.stepTarget = null;
            session.blockedSeconds += Math.min(deltaTime, 0.1);
            return true;
          }
        }
        follower.position.set(exitPosition.x, exitPosition.y, exitPosition.z);
        finalCoordinate = exitCoordinate;
        movementCommitted = true;
        session.lastDoorTraversal = { entryCoordinate: enteredCoordinate, exitCoordinate, stepsRemaining: 2 };
      } else {
        follower.position.set(step.start.x, step.start.y, step.start.z);
        if (session.tileOccupancy) cancelTileMove(session.tileOccupancy, session.actorId);
        session.blockedSeconds += Math.min(deltaTime, 0.1);
      }
    } else if (session.tileOccupancy) {
      const completed = completeTileMove(session.tileOccupancy, session.actorId);
      if (!completed) {
        follower.position.set(step.start.x, step.start.y, step.start.z);
        cancelTileMove(session.tileOccupancy, session.actorId);
        session.blockedSeconds += Math.min(deltaTime, 0.1);
      } else {
        session.blockedSeconds = 0;
        movementCommitted = true;
      }
    }
    if (movementCommitted) session.previousSquare = { ...step.from };
    if (session.lastDoorTraversal && finalCoordinate !== session.lastDoorTraversal.exitCoordinate &&
        finalCoordinate !== session.lastDoorTraversal.entryCoordinate) {
      session.lastDoorTraversal.stepsRemaining -= 1;
      if (session.lastDoorTraversal.stepsRemaining <= 0) session.lastDoorTraversal = null;
    }
    session.stepTarget = null;
  }

  return true;
}

/** Cancela um passo incompleto do acompanhante e libera sua casa reservada. */
export function resetCompanionFollower(session) {
  if (!session || !sessions.has(session) || session.status !== "active") return false;
  if (session.stepTarget) {
    session.follower.position.set(
      session.stepTarget.start.x,
      session.stepTarget.start.y,
      session.stepTarget.start.z
    );
    if (session.tileOccupancy) cancelTileMove(session.tileOccupancy, session.actorId);
    session.stepTarget = null;
  }
  session.followTarget = null;
  session.lastDoorTraversal = null;
  session.previousSquare = null;
  session.lastLeaderSquare = session.board
    ? getSquareAtPosition(session.THREE, session.board, session.leader.position)
    : null;
  return true;
}

export function stopCompanionFollower(session) {
  if (!session || !sessions.has(session) || session.status !== "active") return false;
  session.status = "stopped";
  sessions.delete(session);
  return true;
}
