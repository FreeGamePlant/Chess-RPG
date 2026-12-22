// Batalhas do Ato 2 — arenas recortadas pelo mapa original.
import { PIECE_TYPES, PIECE_COLORS, createPiece, getPieceById, getActivePieces } from "../chess/pieces.js";
import { performMakemakeAbility, filterMakemakeAbilityRestrictions, releaseMakemakeEffectsAfterMove } from "./makemakeAbilities.js?v=abilities11";
import { createBattle, performBattleMove, updateBattleTimer, getBattleTimerSnapshot, BATTLE_STATUS, skipBattleTurn } from "./battleSystem.js?v=playerFirstRound01";

const MAP_FILES = "abcdefghijklmnopqrstuvwxyz{|}~[]";
const LOCAL_FILES = "abcdefghijklmnop";
const ENEMY_VISUAL = 0xe9e5dc;
const ENEMY_ACCENT = 0xb8b0a2;
const DARK_VISUAL = 0x181818;
const DARK_ACCENT = 0x050505;

const RECT = (from, to) => ({ from, to });
export const ACT_TWO_BATTLE_ARENAS = Object.freeze([
  {
    id: "act-two-white-rooks-b21-l23",
    title: "CONFRONTO: AS QUATRO TORRES BRANCAS",
    enemyLabel: "Esquadrão das Torres Brancas",
    mapPieces: [
      { coordinate: "f21", type: PIECE_TYPES.ROOK, color: "white", name: "Torre Branca A" },
      { coordinate: "h21", type: PIECE_TYPES.ROOK, color: "white", name: "Torre Branca B" },
      { coordinate: "f23", type: PIECE_TYPES.ROOK, color: "white", name: "Torre Branca C" },
      { coordinate: "h23", type: PIECE_TYPES.ROOK, color: "white", name: "Torre Branca D" },
    ],
    areas: [RECT("b20", "l23")],
    recruitable: false,
  },
  {
    id: "act-two-white-bishops-f10-k16",
    title: "CONFRONTO: OS DOIS BISPOS BRANCOS",
    enemyLabel: "Dupla dos Bispos Brancos",
    mapPieces: [
      { coordinate: "f16", type: PIECE_TYPES.BISHOP, color: "white", name: "Bispo Branco A" },
      { coordinate: "h16", type: PIECE_TYPES.BISHOP, color: "white", name: "Bispo Branco B" },
    ],
    areas: [RECT("f10", "h16"), RECT("f10", "k12")],
    recruitable: false,
  },
  {
    id: "act-two-black-pawns-l1-t6",
    title: "CONFRONTO: OS CINCO PEÕES PRETOS",
    enemyLabel: "Grupo dos Peões Pretos",
    mapPieces: [
      { coordinate: "o5", type: PIECE_TYPES.PAWN, color: "black", name: "Peão Preto A" },
      { coordinate: "p5", type: PIECE_TYPES.PAWN, color: "black", name: "Peão Preto B" },
      { coordinate: "q5", type: PIECE_TYPES.PAWN, color: "black", name: "Peão Preto C" },
      { coordinate: "o6", type: PIECE_TYPES.PAWN, color: "black", name: "Peão Preto D" },
      { coordinate: "p6", type: PIECE_TYPES.PAWN, color: "black", name: "Peão Preto E" },
    ],
    areas: [RECT("l1", "t5"), RECT("o6", "q6")],
    recruitable: false,
  },
  {
    id: "act-two-white-bishop-j14-m16",
    title: "CONFRONTO: BISPO BRANCO",
    enemyLabel: "Bispo Branco",
    mapPieces: [
      { coordinate: "l16", type: PIECE_TYPES.BISHOP, color: "white", name: "Bispo Branco" },
    ],
    areas: [RECT("j14", "m16")],
    recruitable: false,
  },
  {
    id: "act-two-white-bishop-z6-tilde10",
    title: "CONFRONTO: BISPO BRANCO RECRUTÁVEL",
    enemyLabel: "Bispo Branco",
    mapPieces: [
      { coordinate: "|8", type: PIECE_TYPES.BISHOP, color: "white", name: "Bispo Branco" },
    ],
    areas: [RECT("z6", "~10")],
    recruitable: true,
  },
  {
    id: "act-two-black-rook-v8-w10",
    title: "CONFRONTO: TORRE E PEÕES PRETOS",
    enemyLabel: "Guarda da Torre Preta",
    mapPieces: [
      { coordinate: "v8", type: PIECE_TYPES.ROOK, color: "black", name: "Torre Preta" },
      { coordinate: "v9", type: PIECE_TYPES.PAWN, color: "black", name: "Peão Preto A" },
      { coordinate: "v10", type: PIECE_TYPES.PAWN, color: "black", name: "Peão Preto B" },
    ],
    areas: [RECT("t8", "w10")],
    recruitable: false,
  },
  {
    id: "act-two-white-knight-x16-brace20",
    title: "CONFRONTO: CAVALO BRANCO",
    enemyLabel: "Cavalo Branco",
    mapPieces: [
      { coordinate: "y18", type: PIECE_TYPES.KNIGHT, color: "white", name: "Cavalo Branco" },
    ],
    areas: [RECT("x16", "}20")],
    recruitable: false,
  },
  {
    id: "act-two-white-rook-w1-tilde4",
    title: "CONFRONTO: TORRE BRANCA RECRUTÁVEL",
    enemyLabel: "Torre Branca",
    mapPieces: [
      { coordinate: "y2", type: PIECE_TYPES.ROOK, color: "white", name: "Torre Branca" },
    ],
    areas: [RECT("w1", "~2"), RECT("w1", "z4")],
    recruitable: true,
  },
]);

const ARENAS_BY_ID = new Map(ACT_TWO_BATTLE_ARENAS.map((entry) => [entry.id, entry]));
const ENEMY_PREFIX = "act-two-enemy-";
const PROTAGONISTS = Object.freeze(["joker-pawn-battle", "makemake-battle"]);

function parseMapCoordinate(coordinate, rows) {
  const match = /^([a-z{|}~\[\]])(\d+)$/.exec(String(coordinate ?? ""));
  if (!match) return null;
  const file = MAP_FILES.indexOf(match[1]);
  const rank = Number(match[2]);
  const row = rows - rank;
  return file >= 0 && row >= 0 && row < rows ? { file, rank, row } : null;
}

function mapCoordinateAt(file, rank) {
  return MAP_FILES[file] ? MAP_FILES[file] + rank : null;
}

function isInsideArea(coordinate, areas, rows) {
  const point = parseMapCoordinate(coordinate, rows);
  if (!point) return false;
  return areas.some(({ from, to }) => {
    const a = parseMapCoordinate(from, rows);
    const b = parseMapCoordinate(to, rows);
    return a && b && point.file >= Math.min(a.file, b.file) &&
      point.file <= Math.max(a.file, b.file) &&
      point.rank >= Math.min(a.rank, b.rank) &&
      point.rank <= Math.max(a.rank, b.rank);
  });
}

function mapDecorType(cell) {
  const decor = cell?.decor;
  if (!decor || decor === "chest") return null;
  if (decor === "gateSegment" || decor === "gateLocked") return "gate";
  return decor;
}

function createArenaLayout(definition, mapData) {
  if (!mapData?.cells || !Number.isInteger(mapData.cols) || !Number.isInteger(mapData.rows)) {
    throw new TypeError("O mapa do Ato 2 não está disponível para montar a arena.");
  }
  const occupiedCoordinates = definition.mapPieces.map((piece) => piece.coordinate);
  const coordinates = [];
  for (let rank = 1; rank <= mapData.rows; rank += 1) {
    for (let file = 0; file < mapData.cols; file += 1) {
      const coordinate = mapCoordinateAt(file, rank);
      if (coordinate && isInsideArea(coordinate, definition.areas, mapData.rows)) {
        const parsed = parseMapCoordinate(coordinate, mapData.rows);
        const cell = mapData.cells[parsed.row * mapData.cols + parsed.file];
        if (cell?.base) coordinates.push(coordinate);
      }
    }
  }
  const minFile = Math.min(...coordinates.map((coordinate) => MAP_FILES.indexOf(coordinate[0])));
  const maxFile = Math.max(...coordinates.map((coordinate) => MAP_FILES.indexOf(coordinate[0])));
  const minRank = Math.min(...coordinates.map((coordinate) => Number(coordinate.slice(1))));
  const maxRank = Math.max(...coordinates.map((coordinate) => Number(coordinate.slice(1))));
  const width = maxFile - minFile + 1;
  const height = maxRank - minRank + 1;
  const files = LOCAL_FILES.slice(0, width);
  const ranks = Array.from({ length: height }, (_, index) => String(index + 1));
  const toLocal = (coordinate) => {
    const parsed = parseMapCoordinate(coordinate, mapData.rows);
    if (!parsed) return null;
    const file = parsed.file - minFile;
    const rank = parsed.rank - minRank + 1;
    return files[file] && ranks.includes(String(rank)) ? files[file] + rank : null;
  };
  const activeSquares = coordinates.map(toLocal).filter(Boolean);
  const activeSet = new Set(activeSquares);
  const blockedMapCoordinates = new Set(occupiedCoordinates);
  const obstacles = [];
  for (const coordinate of coordinates) {
    const localSquare = toLocal(coordinate);
    const parsed = parseMapCoordinate(coordinate, mapData.rows);
    const cell = mapData.cells[parsed.row * mapData.cols + parsed.file];
    const type = mapDecorType(cell);
    if (!type || blockedMapCoordinates.has(coordinate)) continue;
    obstacles.push({
      square: localSquare,
      mapCoordinate: coordinate,
      type,
      blocking: !["lamp", "fog", "gateOpen"].includes(type),
      gateStatic: Boolean(cell.gateStatic),
    });
  }
  const enemyCoordinates = new Set(occupiedCoordinates);
  const freeSquares = activeSquares.filter((square) => !obstacles.some((obstacle) =>
    obstacle.square === square
  ));
  const toWorldPiece = (entry, index) => {
    const mapPoint = parseMapCoordinate(entry.coordinate, mapData.rows);
    const mapCell = mapPoint ? mapData.cells[mapPoint.row * mapData.cols + mapPoint.file] : null;
    const expectedMapType = ({
      [PIECE_TYPES.PAWN]: "P",
      [PIECE_TYPES.KNIGHT]: "N",
      [PIECE_TYPES.BISHOP]: "B",
      [PIECE_TYPES.ROOK]: "R",
      [PIECE_TYPES.QUEEN]: "Q",
      [PIECE_TYPES.KING]: "K",
    })[entry.type];
    const expectedMapColor = entry.color === "white" ? "w" : "b";
    if (mapCell?.piece?.type !== expectedMapType || mapCell?.piece?.color !== expectedMapColor) {
      throw new Error(`A peça ${entry.name} em ${entry.coordinate} não corresponde ao registro físico do mapa.`);
    }
    const position = toLocal(entry.coordinate);
    if (!position || !activeSet.has(position) || !freeSquares.includes(position)) {
      throw new Error(`A peça ${entry.name} em ${entry.coordinate} não está numa casa livre da arena.`);
    }
    const isDark = entry.color === "black";
    return createArenaPiece({
      id: ENEMY_PREFIX + entry.coordinate,
      type: entry.type,
      color: PIECE_COLORS.BLACK,
      position,
      name: entry.name,
      attributes: {
        characterId: entry.type === PIECE_TYPES.KNIGHT ? "horse" : entry.type,
        mapCoordinate: entry.coordinate,
        arenaId: definition.id,
        primaryColor: isDark ? DARK_VISUAL : ENEMY_VISUAL,
        accentColor: isDark ? DARK_ACCENT : ENEMY_ACCENT,
        movementDirection: -1,
        isActTwoEnemy: true,
        mapPieceIndex: index,
      },
    });
  };
  const enemyPieces = definition.mapPieces.map(toWorldPiece);
  const enemySquares = new Set(enemyPieces.map((piece) => piece.position));
  const protagonistSquares = freeSquares.filter((square) => !enemySquares.has(square));
  const playerStarts = protagonistSquares.slice(0, 2);
  if (playerStarts.length < 2) throw new Error(`Arena ${definition.id} não possui espaço para os protagonistas.`);
  return {
    files, ranks, activeSquares, obstacles, minFile, maxFile, minRank, maxRank, toLocal,
    enemyPieces,
    playerStarts,
    mapArea: { from: definition.areas[0].from, to: definition.areas[0].to },
  };
}

function createArenaPiece(data) {
  const piece = createPiece({ ...data, position: null });
  return { ...piece, position: data.position, status: "active" };
}

function createProtagonists(layout, makemakeAura) {
  return [
    createArenaPiece({
      id: PROTAGONISTS[0], type: PIECE_TYPES.JESTER, color: PIECE_COLORS.WHITE,
      position: layout.playerStarts[0], name: "Joker Pawn",
      attributes: { characterId: "joker-pawn", arenaId: "act-two" },
    }),
    createArenaPiece({
      id: PROTAGONISTS[1], type: PIECE_TYPES.MAGICIAN, color: PIECE_COLORS.WHITE,
      position: layout.playerStarts[1], name: "Makemake",
      attributes: { characterId: "makemake", arenaId: "act-two" },
    }),
  ];
}

function isArenaSquare(battle, square) {
  return battle?.board?.activeSquares?.includes(square) &&
    !(battle.board.obstacles ?? []).some((obstacle) => obstacle.square === square && obstacle.blocking !== false);
}

function getOccupant(pieces, square) {
  return pieces.find((piece) => piece.status === "active" && piece.position === square) ?? null;
}

function movesFor(battle, piece) {
  if (!piece || piece.status !== "active" || !piece.position) return [];
  const files = [...battle.board.files];
  const ranks = [...battle.board.ranks];
  const file = files.indexOf(piece.position[0]);
  const rank = ranks.indexOf(String(piece.position).slice(1));
  if (file < 0 || rank < 0) return [];
  const result = [];
  const directions = {
    rook: [[1,0],[-1,0],[0,1],[0,-1]],
    bishop: [[1,1],[1,-1],[-1,1],[-1,-1]],
    queen: [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],
    king: [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],
    jester: [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]],
  };

  // Makemake: até três casas na mesma coluna e apenas uma casa na diagonal.
  // Não possui deslocamento horizontal em linha.
  if (piece.type === PIECE_TYPES.MAGICIAN) {
    for (const dr of [-1, 1]) {
      for (let distance = 1; distance <= 3; distance += 1) {
        if (!add(file, rank + dr * distance)) break;
      }
    }
    for (const [df, dr] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
      add(file + df, rank + dr);
    }
    return result;
  }
  const occupant = (square) => getOccupant(battle.pieces, square);
  const add = (targetFile, targetRank) => {
    const square = files[targetFile] && ranks[targetRank] ? files[targetFile] + ranks[targetRank] : null;
    if (!square || !isArenaSquare(battle, square)) return false;
    if (occupant(square)?.color === piece.color) return false;
    result.push(square);
    return !occupant(square);
  };
  if (piece.type === PIECE_TYPES.KNIGHT) {
    for (const [df, dr] of [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]) add(file + df, rank + dr);
    return result;
  }
  if (piece.type === PIECE_TYPES.PAWN || piece.type === PIECE_TYPES.JOKER_PAWN) {
    const direction = piece.attributes?.movementDirection ?? (piece.color === PIECE_COLORS.WHITE ? 1 : -1);
    const forwardFile = files[file];
    const forwardRank = rank + direction;
    const forward = forwardFile && ranks[forwardRank] ? forwardFile + ranks[forwardRank] : null;
    if (forward && isArenaSquare(battle, forward) && !occupant(forward)) result.push(forward);
    for (const df of [-1,1]) {
      const targetFile = file + df;
      const targetRank = rank + direction;
      const square = files[targetFile] && ranks[targetRank] ? files[targetFile] + ranks[targetRank] : null;
      if (square && isArenaSquare(battle, square) && occupant(square)?.color !== undefined &&
          occupant(square).color !== piece.color) result.push(square);
    }
    return result;
  }
  const rays = directions[piece.type] ?? [];
  // Joker Pawn conserva o movimento Jester de até três casas em oito direções.
  const maxDistance = piece.type === "king" ? 1
    : piece.type === "jester" ? 3
      : Math.max(files.length, ranks.length);
  for (const [df, dr] of rays) {
    for (let distance = 1; distance <= maxDistance; distance += 1) {
      if (!add(file + df * distance, rank + dr * distance)) break;
    }
  }
  return result;
}

function isThreatened(battle, target, position = target.position) {
  const pieces = battle.pieces
    .filter((piece) => !(piece.color === PIECE_COLORS.WHITE && piece.status === "active" && piece.position === position))
    .map((piece) => piece.id === target.id ? { ...piece, position } : piece);
  const simulated = { ...battle, pieces };
  return pieces.some((piece) => piece.color === PIECE_COLORS.WHITE && piece.status === "active" &&
    movesFor(simulated, piece).includes(position));
}

function isMated(battle, target) {
  if (!target || target.status !== "active" || !isThreatened(battle, target)) return false;
  return movesFor(battle, target).filter((square) => {
    const movedTarget = { ...target, position: square };
    const simulatedPieces = battle.pieces.map((piece) =>
      piece.id === target.id ? movedTarget : piece
    );
    return !isThreatened({ ...battle, pieces: simulatedPieces }, movedTarget, square);
  }).length === 0;
}

function finalize(battle) {
  const enemies = battle.metadata.enemyPieceIds.map((id) => getPieceById(battle.pieces, id)).filter(Boolean);
  const captured = enemies.every((piece) => piece.status === "captured");
  const recruitableId = battle.metadata.recruitableEnemyId;
  const recruitable = recruitableId ? getPieceById(battle.pieces, recruitableId) : null;
  const checkmated = recruitable && isMated(battle, recruitable);
  const protagonistsDefeated = PROTAGONISTS.some((id) => getPieceById(battle.pieces, id)?.status === "captured");
  const result = protagonistsDefeated ? "defeat"
    : recruitable && checkmated ? "checkmate"
      : captured ? "elimination" : "active";
  return {
    ...battle,
    result,
    status: result === "active" ? BATTLE_STATUS.ACTIVE
      : result === "defeat" ? BATTLE_STATUS.ABANDONED
        : result === "timeout" ? BATTLE_STATUS.TIME_EXPIRED
          : result === "elimination" ? BATTLE_STATUS.ELIMINATION : BATTLE_STATUS.CHECKMATE,
  };
}

export function getActTwoBattleDefinition(arenaId) {
  return ARENAS_BY_ID.get(arenaId) ?? null;
}

export function getActTwoBattleDefinitionForCoordinate(coordinate, pieceId = "") {
  const stableId = String(pieceId ?? "");
  return ACT_TWO_BATTLE_ARENAS.find((arena) => arena.mapPieces.some((piece) =>
    piece.coordinate === coordinate || (stableId && stableId === `map-piece-${piece.coordinate}`)
  )) ?? null;
}

export function createActTwoBattle({ arenaId, mapData, makemakeAura = null, now } = {}) {
  const definition = ARENAS_BY_ID.get(arenaId);
  if (!definition) throw new Error(`Arena do Ato 2 desconhecida: ${arenaId}`);
  const layout = createArenaLayout(definition, mapData);
  const pieces = [...layout.enemyPieces, ...createProtagonists(layout, makemakeAura)];
  const recruitableEnemy = definition.recruitable ? layout.enemyPieces[0] : null;
  const battle = createBattle({
    id: definition.id,
    pieces,
    firstTurn: PIECE_COLORS.WHITE,
    metadata: {
      arenaId: definition.id,
      participantCharacterIds: ["joker-pawn", "makemake"],
      boardSize: { columns: layout.files.length, rows: layout.ranks.length },
      durationSeconds: 180,
      makemakeAura: makemakeAura ?? undefined,
      enemyPieceIds: layout.enemyPieces.map((piece) => piece.id),
      recruitableEnemyId: recruitableEnemy?.id ?? null,
      recruitableMapCoordinate: recruitableEnemy?.attributes?.mapCoordinate ?? null,
      objective: definition.recruitable ? "checkmate-to-recruit" : "eliminate-all-enemies",
      mapEnemyCoordinates: definition.mapPieces.map((piece) => piece.coordinate),
      arenaAreas: definition.areas,
    },
  });
  battle.board = {
    files: layout.files,
    ranks: layout.ranks,
    size: { columns: layout.files.length, rows: layout.ranks.length },
    mapArea: layout.mapArea,
    activeSquares: layout.activeSquares,
    obstacles: layout.obstacles,
  };
  if (Number.isFinite(now)) {
    battle.metadata.timerStartedAt = now;
    battle.metadata.timerDeadline = now + 180_000;
  }
  return { ...battle, result: "active", layoutId: definition.id };
}

export function getActTwoBattleLegalMoves(battle, pieceId) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) return [];
  const piece = getPieceById(battle.pieces, pieceId);
  if (!piece || piece.color !== battle.turn || piece.status !== "active") return [];
  return filterMakemakeAbilityRestrictions(battle, pieceId, movesFor(battle, piece));
}

export function playActTwoBattleMove(battle, pieceId, destination, options = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha do Ato 2 não está ativa.");
  if (!isArenaSquare(battle, destination)) throw new Error("O destino está fora da arena ou bloqueado por um elemento do mapa.");
  const legalMoves = getActTwoBattleLegalMoves(battle, pieceId);
  if (!legalMoves.includes(destination)) throw new Error("Movimento inválido ou bloqueado.");
  const moved = performBattleMove(battle, pieceId, destination, {
    ...options, legalMoves, allowCustomCoordinates: true, boardRanks: battle.board.ranks,
  });
  const released = releaseMakemakeEffectsAfterMove(moved, pieceId);
  const next = { ...released, metadata: { ...released.metadata, preVictoryNotice: null } };
  return finalize(next);
}

export function playActTwoMakemakeAbility(battle, abilityId, params = {}) {
  if (!battle || battle.status !== BATTLE_STATUS.ACTIVE) throw new Error("A batalha do Ato 2 não está ativa.");
  const destinations = [params.destination, ...(params.destinations ?? [])].filter(Boolean);
  if (destinations.some((square) => !isArenaSquare(battle, square))) {
    throw new Error("O poder não pode ocupar uma casa bloqueada ou sair dos limites da arena.");
  }
  return finalize(performMakemakeAbility(battle, abilityId, params));
}

export function chooseActTwoBotMove(battle) {
  if (!battle || battle.turn !== PIECE_COLORS.BLACK || battle.status !== BATTLE_STATUS.ACTIVE) return null;
  const options = battle.metadata.enemyPieceIds.flatMap((id) => {
    const piece = getPieceById(battle.pieces, id);
    if (!piece || piece.status !== "active") return [];
    return filterMakemakeAbilityRestrictions(battle, id, movesFor(battle, piece)).map((destination) => ({
      pieceId: id,
      destination,
      capture: battle.pieces.some((entry) => entry.status === "active" &&
        entry.color === PIECE_COLORS.WHITE && entry.position === destination),
    }));
  });
  if (!options.length) return null;
  const safeOptions = options.filter((option) => {
    const piece = getPieceById(battle.pieces, option.pieceId);
    if (!piece) return false;
    const movedPiece = { ...piece, position: option.destination };
    const simulatedPieces = battle.pieces
      .filter((entry) => !(entry.color === PIECE_COLORS.WHITE &&
        entry.status === "active" && entry.position === option.destination))
      .map((entry) => entry.id === piece.id ? movedPiece : entry);
    return !isThreatened({ ...battle, pieces: simulatedPieces }, movedPiece, option.destination);
  });
  const candidates = safeOptions.length ? safeOptions : options;
  const captures = candidates.filter((entry) => entry.capture);
  const choices = captures.length ? captures : candidates;
  return choices[Math.floor(Math.random() * choices.length)];
}

export function updateActTwoBattleTimer(battle, now) {
  const updated = updateBattleTimer(battle, now);
  return updated.status === BATTLE_STATUS.TIME_EXPIRED ? { ...updated, result: "timeout" } : updated;
}
export function getActTwoBattleTimer(battle, now) {
  return getBattleTimerSnapshot(battle, now);
}
export function skipActTwoBattleTurn(battle, reason = "no-legal-moves") {
  return finalize(skipBattleTurn(battle, reason));
}
export function getActTwoBattleActivePieces(battle) {
  return getActivePieces(battle?.pieces ?? []);
}
