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

  const pieceVal = PIECE_VALUES[moveDetails.piece.toLowerCase()] || 0;
  const capturedVal = moveDetails.captured ? (PIECE_VALUES[moveDetails.captured.toLowerCase()] || 0) : 0;
  const isMajorPiece = pieceVal >= 300; // Minor piece, Rook or Queen

  // 1. Strict Brilliant Move (!!)
  // A true brilliant move requires:
  // - The move is the engine's #1 move or within 4 centipawns (evalDrop <= 4)
  // - Position after the move is clearly winning or strong (evalAfter >= 120 cp)
  // - NEVER a checkmate move! Delivering checkmate is always 'best', not a sacrifice
  // - Opponent must have a real LEGAL capture of the sacrificed piece
  let isTrueSacrifice = false;
  if (isMajorPiece && (isTopMove || evalDrop <= 4) && evalAfter >= 120 && !moveDetails.san.includes('#')) {
    try {
      const testChess = new Chess(chessBefore.fen());
      const res = testChess.move({
        from: moveDetails.from,
        to: moveDetails.to,
        promotion: moveDetails.promotion,
      });

      if (res && !testChess.isCheckmate()) {
        // Check opponent's real legal moves (cannot be in check or illegal king capture)
        const opponentLegalMoves = testChess.moves({ verbose: true });
        const capturingMoves = opponentLegalMoves.filter((m) => m.to === moveDetails.to);

        if (capturingMoves.length > 0) {
          const isDefendedByPlayer = testChess.isAttacked(moveDetails.to, playerColor);

          // If the piece is completely undefended and left hanging
          if (!isDefendedByPlayer && capturedVal < pieceVal) {
            isTrueSacrifice = true;
          } else if (isDefendedByPlayer) {
            // If defended, opponent must capture with a piece of lesser value (e.g. Queen sac taken by pawn/knight/bishop/rook)
            const lowestAttackerVal = Math.min(
              ...capturingMoves.map((m) => PIECE_VALUES[m.piece] || 100)
            );
            if (pieceVal > lowestAttackerVal + 150 && capturedVal < pieceVal) {
              isTrueSacrifice = true;
            }
          }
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
  if (isTopMove || evalDrop <= 10 || moveDetails.san.includes('#')) {
    return {
      quality: 'best',
      explanation: moveDetails.san.includes('#')
        ? 'Мат! Лучший ход, завершающий партию победой.'
        : 'Лучший ход по первой линии движка.',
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
