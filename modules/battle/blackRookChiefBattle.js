// Batalha final do Ato 1: Torre Preta Chefe.
// Arena local m1-y5 (13x5), preservando as coordenadas da região do mapa.
// A montanha x3 é o único obstáculo.
import { PIECE_TYPES, PIECE_COLORS, createPiece, getPieceById, getActivePieces } from "../chess/pieces.js";
import { performMakemakeAbility, filterMakemakeAbilityRestrictions, releaseMakemakeEffectsAfterMove } from "./makemakeAbilities.js?v=abilities11";
import { createBattle, performBattleMove, updateBattleTimer, getBattleTimerSnapshot, resetBattleFormation, addBattleTimeBonus, BATTLE_STATUS, skipBattleTurn } from "./battleSystem.js?v=playerFirstRound01";

const FILES = "mnopqrstuvwxy";
const RANKS = Object.freeze(["1","2","3","4","5"]);
const ENEMY_ID = "black-rook-chief-battle";
const OBSTACLES = Object.freeze([{ square: "x3", mapCoordinate: "x3", type: "mountain" }]);
const FILE_INDEX = new Map([...FILES].map((file,index)=>[file,index]));
const RANK_INDEX = new Map(RANKS.map((rank,index)=>[rank,index]));
const DIRECTIONS = [[1,0],[-1,0],[0,1],[0,-1]];
const squareAt = (file,rank) => file<0||file>=FILES.length||rank<0||rank>=RANKS.length ? null : FILES[file]+RANKS[rank];
const isArenaSquare = square => typeof square==="string" && FILE_INDEX.has(square[0]) && RANK_INDEX.has(String(square).slice(1)) && !OBSTACLES.some(o=>o.square===square);

function createArenaPiece(data) {
  const piece=createPiece({...data,position:null});
  return {...piece,position:data.position,status:"active"};
}
function movesFor(pieces,id) {
  const piece=pieces.find(p=>p.id===id&&p.status==="active");
  if(!piece) return [];
  const file=FILE_INDEX.get(piece.position[0]), rank=RANK_INDEX.get(String(piece.position).slice(1));
  if(file===undefined||rank===undefined) return [];
  const moves=[];
  const occupant=square=>pieces.find(p=>p.status==="active"&&p.position===square)??null;
  if(piece.type===PIECE_TYPES.JESTER) {
    // Joker Pawn: movimento da dama, limitado a 3 casas em cada uma das 8 direções.
    const allDirections=[...DIRECTIONS,[1,1],[1,-1],[-1,1],[-1,-1]];
    for(const [df,dr] of allDirections) for(let distance=1;distance<=3;distance++) {
      const square=squareAt(file+df*distance,rank+dr*distance);
      if(!square||!isArenaSquare(square)) break;
      const target=occupant(square); if(target?.color===piece.color) break;
      moves.push(square); if(target) break;
    }
    return moves;
  }
  if(piece.type===PIECE_TYPES.MAGICIAN) {
    // Makemake: até 3 casas verticalmente pela coluna.
    for(const dr of [-1,1]) for(let distance=1;distance<=3;distance++) {
      const square=squareAt(file,rank+dr*distance);
      if(!square||!isArenaSquare(square)) break;
      const target=occupant(square); if(target?.color===piece.color) break;
      moves.push(square); if(target) break;
    }
    // Nas diagonais, somente 1 casa em qualquer direção.
    for(const [df,dr] of [[1,1],[1,-1],[-1,1],[-1,-1]]) {
      const square=squareAt(file+df,rank+dr);
      if(!square||!isArenaSquare(square)) continue;
      const target=occupant(square);
      if(!target||target.color!==piece.color) moves.push(square);
    }
    return moves;
  }
  if(piece.type===PIECE_TYPES.PAWN) {
    const direction=piece.attributes?.movementDirection??(piece.color===PIECE_COLORS.WHITE?1:-1);
    const forward=squareAt(file,rank+direction);
    if(forward&&isArenaSquare(forward)&&!occupant(forward)) moves.push(forward);
    for(const df of [-1,1]) {
      const diagonal=squareAt(file+df,rank+direction);
      const target=diagonal&&isArenaSquare(diagonal)?occupant(diagonal):null;
      if(target&&target.color!==piece.color) moves.push(diagonal);
    }
    return moves;
  }
  if(piece.type===PIECE_TYPES.KING) {
    for(let df=-1;df<=1;df++) for(let dr=-1;dr<=1;dr++) {
      if(!df&&!dr) continue;
      const square=squareAt(file+df,rank+dr), target=square&&isArenaSquare(square)?occupant(square):null;
      if(square&&isArenaSquare(square)&&(!target||target.color!==piece.color)) moves.push(square);
    }
    return moves;
  }
  if(piece.type===PIECE_TYPES.KNIGHT) {
    for(const [df,dr] of [[1,2],[2,1],[-1,2],[-2,1],[1,-2],[2,-1],[-1,-2],[-2,-1]]) {
      const square=squareAt(file+df,rank+dr), target=square&&isArenaSquare(square)?occupant(square):null;
      if(square&&isArenaSquare(square)&&(!target||target.color!==piece.color)) moves.push(square);
    }
    return moves;
  }
  const directions=piece.type===PIECE_TYPES.ROOK?DIRECTIONS:
    piece.type===PIECE_TYPES.BISHOP?[[1,1],[1,-1],[-1,1],[-1,-1]]:
    piece.type===PIECE_TYPES.QUEEN?[...DIRECTIONS,[1,1],[1,-1],[-1,1],[-1,-1]]:[];
  for(const [df,dr] of directions) for(let distance=1;distance<=Math.max(FILES.length,RANKS.length);distance++) {
    const square=squareAt(file+df*distance,rank+dr*distance);
    if(!square||!isArenaSquare(square)) break;
    const target=occupant(square); if(target?.color===piece.color) break;
    moves.push(square); if(target) break;
  }
  return moves;
}
function isThreatened(battle,target,position=target.position) {
  const pieces=battle.pieces.filter(p=>!(p.color===PIECE_COLORS.WHITE&&p.status==="active"&&p.position===position))
    .map(p=>p.id===target.id?{...p,position}:p);
  const simulated={...battle,pieces};
  return pieces.some(p=>p.color===PIECE_COLORS.WHITE&&p.status==="active"&&
    filterMakemakeAbilityRestrictions(simulated,p.id,movesFor(pieces,p.id)).includes(position));
}
function getSafeMoves(battle,target) {
  if(!target||target.status!=="active") return [];
  return filterMakemakeAbilityRestrictions(battle,target.id,movesFor(battle.pieces,target.id))
    .filter(square=>!isThreatened(battle,target,square));
}
function isMated(battle,target) {
  return target?.status==="active"&&isThreatened(battle,target)&&getSafeMoves(battle,target).length===0;
}
function isStalemated(battle,target) {
  return target?.status==="active"&&filterMakemakeAbilityRestrictions(battle,target.id,movesFor(battle.pieces,target.id)).length===0&&!isThreatened(battle,target);
}
function isPlayerDefeated(battle) {
  return ["joker-pawn-battle","makemake-battle"].some(id=>getPieceById(battle.pieces,id)?.status==="captured");
}
function updateProgress(battle,wasMated,nowMated,winningPieceId) {
  if(!nowMated||wasMated) return battle;
  const current=battle.metadata?.checkmateProgress??{count:0,required:2};
  const count=Math.min(current.required,current.count+1);
  const next={...battle,metadata:{...battle.metadata,checkmateProgress:{...current,count}}};
  return addBattleTimeBonus({
    ...next,
    lastEvaluation:{...(next.lastEvaluation??{}),movedPieceId:winningPieceId,analyzedAt:Date.now(),
      indicators:[
        ...(next.lastEvaluation?.indicators??[]),
        {symbol:"💔",label:"Xeque-mate na Torre Preta Chefe",pieceIds:[ENEMY_ID],priority:10,duration:3200},
        {symbol:"🌟",label:"Lance extraordinário: xeque-mate",pieceIds:[winningPieceId],priority:11,duration:3200},
      ]},
    metadata:{...next.metadata,preVictoryNotice: count>=current.required
      ? "A Torre Preta Chefe recebeu o xeque-mate final!"
      : "Xeque-mate contabilizado! Falta mais um para concluir o desafio."},
  },1);
}
function finalize(battle) {
  const enemyIds=battle.metadata?.enemyPieceIds??[];
  const enemies=enemyIds.map(id=>getPieceById(battle.pieces,id)).filter(Boolean);
  const allEnemiesEliminated=enemies.length===enemyIds.length&&enemies.every(piece=>piece.status==="captured");
  const result=isPlayerDefeated(battle)?"defeat":allEnemiesEliminated?"elimination":"active";
  return {...battle,result,status:result==="active"?BATTLE_STATUS.ACTIVE:
    result==="defeat"?BATTLE_STATUS.ABANDONED:BATTLE_STATUS.ELIMINATION};
}

export const BLACK_ROOK_CHIEF_RESULT=Object.freeze({
  ACTIVE:"active",CHECKMATE:"checkmate",ELIMINATION:"elimination",STALEMATE:"stalemate",TIMEOUT:"timeout",DEFEAT:"defeat",
});

export function createBlackRookChiefBattle({makemakeAura=null,now}={}) {
  const enemyPieces=[
    [ENEMY_ID,PIECE_TYPES.ROOK,"w3","Torre Preta Chefe","rook"],
    ["black-rook-guard",PIECE_TYPES.ROOK,"y3","Torre Preta","rook"],
    ["black-knight-a",PIECE_TYPES.KNIGHT,"s5","Cavalo Preto A","knight"],
    ["black-knight-b",PIECE_TYPES.KNIGHT,"v1","Cavalo Preto B","knight"],
    ["black-pawn-a",PIECE_TYPES.PAWN,"p4","Peão Preto A","pawn"],
    ["black-pawn-b",PIECE_TYPES.PAWN,"r4","Peão Preto B","pawn"],
    ["black-pawn-c",PIECE_TYPES.PAWN,"u4","Peão Preto C","pawn"],
    ["black-pawn-d",PIECE_TYPES.PAWN,"x4","Peão Preto D","pawn"],
  ].map(([id,type,position,name,characterId])=>createArenaPiece({
    id,type,color:PIECE_COLORS.BLACK,position,name,
    attributes:{characterId,mapCoordinate:id===ENEMY_ID?"w3":undefined,arenaId:"black-rook-chief-m13-y5"},
  }));
  const pieces=[
    ...enemyPieces,
    createArenaPiece({id:"joker-pawn-battle",type:PIECE_TYPES.JESTER,color:PIECE_COLORS.WHITE,position:"n1",name:"Joker Pawn",
      attributes:{characterId:"joker-pawn",arenaId:"black-rook-chief-m13-y5"}}),
    createArenaPiece({id:"makemake-battle",type:PIECE_TYPES.MAGICIAN,color:PIECE_COLORS.WHITE,position:"o1",name:"Makemake",
      attributes:{characterId:"makemake",arenaId:"black-rook-chief-m13-y5"}}),
  ];
  const battle=createBattle({id:"black-rook-chief-m13-y5",pieces,firstTurn:PIECE_COLORS.WHITE,metadata:{
    participantCharacterIds:["joker-pawn","makemake"],arenaId:"black-rook-chief-m13-y5",
    boardSize:{columns:13,rows:5},durationSeconds:180,enemyPieceIds:enemyPieces.map(piece=>piece.id),
    objective:"eliminate-all-enemies",makemakeAura:makemakeAura??undefined,
  }});
  if(Number.isFinite(now)){battle.metadata.timerStartedAt=now;battle.metadata.timerDeadline=now+180000;}
  return {...battle,result:BLACK_ROOK_CHIEF_RESULT.ACTIVE,
    board:{files:FILES,ranks:RANKS,size:{columns:13,rows:5},mapArea:{from:"m1",to:"y5"},obstacles:OBSTACLES}};
}
export function getBlackRookChiefBattleLegalMoves(battle,pieceId) {
  if(!battle||battle.status!==BATTLE_STATUS.ACTIVE) return [];
  const piece=getPieceById(battle.pieces,pieceId);
  if(!piece||piece.color!==battle.turn||piece.status!=="active") return [];
  return filterMakemakeAbilityRestrictions(battle,pieceId,movesFor(battle.pieces,pieceId));
}
function resolveAfterPlayerAction(_before,after,_winningPieceId) {
  return finalize(after);
}
export function playBlackRookChiefBattleMove(battle,pieceId,destination,options={}) {
  if(!battle||battle.status!==BATTLE_STATUS.ACTIVE) throw new Error("A batalha da Torre Preta Chefe não está ativa.");
  if(!isArenaSquare(destination)) throw new Error("O destino está fora da arena ou bloqueado pela montanha.");
  const legal=getBlackRookChiefBattleLegalMoves(battle,pieceId);
  if(!legal.includes(destination)) throw new Error("Movimento inválido ou bloqueado.");
  const moved=performBattleMove(battle,pieceId,destination,{...options,legalMoves:legal,allowCustomCoordinates:true});
  return resolveAfterPlayerAction(battle,releaseMakemakeEffectsAfterMove(moved,pieceId),pieceId);
}
export function playBlackRookChiefMakemakeAbility(battle,abilityId,params={}) {
  if(!battle||battle.status!==BATTLE_STATUS.ACTIVE) throw new Error("A batalha da Torre Preta Chefe não está ativa.");
  const targets=[params.destination,...(params.destinations??[])].filter(Boolean);
  if(targets.some(square=>!isArenaSquare(square))) throw new Error("O poder não pode ocupar a montanha ou sair da arena.");
  const used=performMakemakeAbility(battle,abilityId,params);
  return resolveAfterPlayerAction(battle,used,used.lastAbility?.pieceId??"makemake-battle");
}
export function chooseBlackRookChiefBotMove(battle) {
  if(!battle||battle.turn!==PIECE_COLORS.BLACK||battle.status!==BATTLE_STATUS.ACTIVE) return null;
  const options=[];
  for(const enemy of battle.pieces.filter(piece=>piece.color===PIECE_COLORS.BLACK&&piece.status==="active")) {
    const moves=movesFor(battle.pieces,enemy.id);
    const safe=moves.filter(square=>!isThreatened(battle,enemy,square));
    for(const destination of (safe.length?safe:moves)) options.push({pieceId:enemy.id,destination});
  }
  if(!options.length) return null;
  const captures=options.filter(option=>battle.pieces.some(piece=>piece.status==="active"&&piece.color===PIECE_COLORS.WHITE&&piece.position===option.destination));
  return (captures.length?captures:options)[Math.floor(Math.random()*(captures.length?captures:options).length)];
}
export function updateBlackRookChiefBattleTimer(battle,now) {
  const updated=updateBattleTimer(battle,now);
  return updated.status===BATTLE_STATUS.TIME_EXPIRED?{...updated,result:BLACK_ROOK_CHIEF_RESULT.TIMEOUT}:updated;
}
export function getBlackRookChiefBattleTimer(battle,now) { return getBattleTimerSnapshot(battle,now); }
export function skipBlackRookChiefBattleTurn(battle,reason="no-legal-moves") {
  const skipped=skipBattleTurn(battle,reason);
  return {...skipped,turn:PIECE_COLORS.WHITE};
}
export function getBlackRookChiefBattleActivePieces(battle) { return getActivePieces(battle.pieces); }
