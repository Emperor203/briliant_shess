import { Chess } from 'chess.js';
import type { Square } from 'chess.js';
import type { MoveQuality } from '../types/chess';
import { PIECE_VALUES } from '../constants/chessData';

export function classifyMove(
  chessBefore: Chess,
  moveDetails: {
    from: Square;
    to: Square;
    piece: string;
    captured?: string;
    san: string;
    promotion?: string;
  },
  evalBefore: number, // from moving player perspective (centipawns)
  evalAfter: number, // from moving player perspective (centipawns)
  topEngineMove?: string
): { quality: MoveQuality; explanation: string } {
  const uciMove = moveDetails.from + moveDetails.to + (moveDetails.promotion || '');
  const isTopMove = topEngineMove && topEngineMove.toLowerCase().startsWith(uciMove.toLowerCase());

  // evalDrop: how much advantage the player lost by making this move (higher is worse)
  // Both evalBefore and evalAfter are normalized to moving player's perspective
  const evalDrop = evalBefore - evalAfter;

  const playerColor = chessBefore.turn();
  const opponentColor = playerColor === 'w' ? 'b' : 'w';

  const pieceVal = PIECE_VALUES[moveDetails.piece.toLowerCase()] || 0;
  const capturedVal = moveDetails.captured ? (PIECE_VALUES[moveDetails.captured.toLowerCase()] || 0) : 0;
  const isMajorPiece = pieceVal >= 300; // Minor piece, Rook or Queen

  // 1. Strict Brilliant Move (!!)
  // A true brilliant move requires:
  // - The move is the engine's #1 move or within 4 centipawns (evalDrop <= 4)
  // - Position after the move is clearly winning or strong (evalAfter >= 120 cp)
  // - A genuine piece sacrifice (Knight, Bishop, Rook, Queen):
  //   a) Material sacrifice where pieceVal > capturedVal + 180 (e.g. Bxh7+ or Nxf7)
  //   b) Or moving into a square attacked by opponent with NO friendly defender (piece left hanging for tactics)
  let isTrueSacrifice = false;
  if (isMajorPiece && (isTopMove || evalDrop <= 4) && evalAfter >= 120) {
    try {
      const testChess = new Chess(chessBefore.fen());
      const res = testChess.move({
        from: moveDetails.from,
        to: moveDetails.to,
        promotion: moveDetails.promotion,
      });

      if (res) {
        const isAttackedByOpponent = testChess.isAttacked(moveDetails.to, opponentColor);
        const isDefendedByPlayer = testChess.isAttacked(moveDetails.to, playerColor);

        // Case A: Sacrificed valuable piece for lesser material (e.g. piece takes pawn or empty square sacrifice)
        if (pieceVal > capturedVal + 180 && isAttackedByOpponent) {
          isTrueSacrifice = true;
        }
        // Case B: Piece placed on an undefended square that opponent attacks (hanging piece sacrifice)
        else if (isAttackedByOpponent && !isDefendedByPlayer && capturedVal < pieceVal) {
          isTrueSacrifice = true;
        }
      }
    } catch {
      // ignore
    }
  }

  if (isTrueSacrifice) {
    return {
      quality: 'brilliant',
      explanation: 'Блестящая жертва материала с форсированным выигрышем!',
    };
  }

  // 2. Best Move (★)
  if (isTopMove || evalDrop <= 10) {
    return {
      quality: 'best',
      explanation: 'Лучший ход по первой линии движка.',
    };
  }

  // 3. Excellent (!)
  if (evalDrop <= 28) {
    return {
      quality: 'excellent',
      explanation: 'Отличный ход, сохраняющий точность позиции.',
    };
  }

  // 4. Good (✓)
  if (evalDrop <= 65) {
    return {
      quality: 'good',
      explanation: 'Хороший ход, удерживающий перевес.',
    };
  }

  // 5. Inaccuracy (?!)
  if (evalDrop <= 130) {
    return {
      quality: 'inaccuracy',
      explanation: 'Неточность: упущена часть позиционного преимущества.',
    };
  }

  // 6. Mistake (?)
  if (evalDrop <= 260) {
    return {
      quality: 'mistake',
      explanation: 'Ошибка: позиция заметно ухудшилась.',
    };
  }

  // 7. Blunder (??)
  return {
    quality: 'blunder',
    explanation: 'Грубый зевок: потеря материала или упущенная победа.',
  };
}
