import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Chess } from 'chess.js';
import type { Square, PieceSymbol, Color } from 'chess.js';
import { PieceSvg } from './PieceSvg';
import type { BoardTheme, MoveAnalysis, PieceStyleId, BoardArrow } from '../../types/chess';
import { MOVE_BADGES } from '../../constants/chessData';
import { sounds } from '../../services/sound';
import { Lightbulb } from 'lucide-react';
import { MoveBadgeIcon } from '../MoveBadgeIcon';

interface Chessboard2DProps {
  chess: Chess;
  boardTheme: BoardTheme;
  pieceStyle: PieceStyleId;
  flipped: boolean;
  onMove: (from: Square, to: Square, promotion?: string) => boolean | Promise<boolean>;
  lastAnalysis?: MoveAnalysis;
  arrows?: BoardArrow[];
  hintMove?: { from: Square; to: Square } | null;
  disabled?: boolean;
  moveMethod?: 'both' | 'drag' | 'click';
  moveAnimation?: 'smooth' | 'instant';
}

interface DragState {
  square: Square;
  piece: { type: PieceSymbol; color: Color };
  x: number;
  y: number;
  startX: number;
  startY: number;
  isDragging: boolean;
}

interface AnimatingMove {
  from: Square;
  to: Square;
  piece: PieceSymbol;
  color: Color;
  deltaX: number; // percentage of square width
  deltaY: number; // percentage of square height
  fromCol: number;
  fromRow: number;
}

export const Chessboard2D: React.FC<Chessboard2DProps> = ({
  chess,
  boardTheme,
  pieceStyle,
  flipped,
  onMove,
  lastAnalysis,
  arrows = [],
  hintMove = null,
  disabled = false,
  moveMethod = 'both',
  moveAnimation = 'smooth',
}) => {
  const boardRef = useRef<HTMLDivElement>(null);
  const [selectedSquare, setSelectedSquare] = useState<Square | null>(null);
  const [legalMoves, setLegalMoves] = useState<{ to: Square; captured: boolean }[]>([]);
  const [pendingPromotion, setPendingPromotion] = useState<{ from: Square; to: Square } | null>(null);

  // Drag-and-drop state
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [hoverSquare, setHoverSquare] = useState<Square | null>(null);
  const floatingPieceRef = useRef<HTMLDivElement>(null);
  const hoverSquareRef = useRef<Square | null>(null);
  const dragInfoRef = useRef<{
    square: Square;
    piece: { type: PieceSymbol; color: Color };
    startX: number;
    startY: number;
    isDragging: boolean;
  } | null>(null);
  const lastMoveWasDragRef = useRef<boolean>(false);
  const justSelectedOnPointerDownRef = useRef<Square | null>(null);

  // Chess.com gliding animation state
  const [animatingMove, setAnimatingMove] = useState<AnimatingMove | null>(null);
  const prevLastAnalysisRef = useRef<MoveAnalysis | undefined>(undefined);

  // Cancel any animation when lastAnalysis is cleared or game resets
  useEffect(() => {
    if (!lastAnalysis) {
      setAnimatingMove(null);
      prevLastAnalysisRef.current = undefined;
    }
  }, [lastAnalysis]);

  const files = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const ranks = ['8', '7', '6', '5', '4', '3', '2', '1'];

  const displayFiles = flipped ? [...files].reverse() : files;
  const displayRanks = flipped ? [...ranks].reverse() : ranks;

  const getColRow = useCallback(
    (square: Square) => {
      const f = square[0];
      const r = square[1];
      const col = displayFiles.indexOf(f);
      const row = displayRanks.indexOf(r);
      return { col, row };
    },
    [displayFiles, displayRanks]
  );

  // Detect when a move happened to trigger chess.com sliding animation
  useEffect(() => {
    if (moveAnimation === 'instant') return;

    if (lastAnalysis && lastAnalysis !== prevLastAnalysisRef.current) {
      prevLastAnalysisRef.current = lastAnalysis;

      // If user moved the piece manually via drag-and-drop, do not animate (prevents duplication)
      if (lastMoveWasDragRef.current) {
        lastMoveWasDragRef.current = false;
        return;
      }

      const { col: fromCol, row: fromRow } = getColRow(lastAnalysis.from);
      const { col: toCol, row: toRow } = getColRow(lastAnalysis.to);

      if (fromCol >= 0 && fromRow >= 0 && toCol >= 0 && toRow >= 0) {
        const deltaX = (toCol - fromCol) * 100;
        const deltaY = (toRow - fromRow) * 100;

        setAnimatingMove({
          from: lastAnalysis.from,
          to: lastAnalysis.to,
          piece: lastAnalysis.piece,
          color: lastAnalysis.color,
          deltaX,
          deltaY,
          fromCol,
          fromRow,
        });

        const timer = setTimeout(() => {
          setAnimatingMove(null);
        }, 230);

        return () => clearTimeout(timer);
      }
    }
  }, [lastAnalysis, getColRow]);

  // Find checked king square
  const inCheckSquare: Square | null = React.useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const board = chess.board();
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.type === 'k' && p.color === turn) {
          return `${files[c]}${ranks[r]}` as Square;
        }
      }
    }
    return null;
  }, [chess, chess.fen()]);

  // Square click handler (click-to-move)
  const handleSquareClick = async (square: Square) => {
    if (disabled || pendingPromotion) return;

    // If drag was actually completed, ignore trailing click event
    if (lastMoveWasDragRef.current) {
      lastMoveWasDragRef.current = false;
      return;
    }

    // Check if this click was from the pointerdown that just initiated selection
    const wasJustSelected = justSelectedOnPointerDownRef.current === square;
    justSelectedOnPointerDownRef.current = null;

    // If drag-only mode is selected, clicking destination is disabled (must drag)
    if (moveMethod === 'drag' && selectedSquare && selectedSquare !== square) {
      return;
    }

    if (selectedSquare) {
      // If user clicked the same square that was ALREADY selected before this click -> deselect
      if (selectedSquare === square && !wasJustSelected) {
        setSelectedSquare(null);
        setLegalMoves([]);
        return;
      }

      // If clicked one of the legal move dots -> make the move!
      const isLegal = legalMoves.some((m) => m.to === square);
      if (isLegal) {
        const piece = chess.get(selectedSquare);
        if (
          piece &&
          piece.type === 'p' &&
          ((piece.color === 'w' && square.endsWith('8')) || (piece.color === 'b' && square.endsWith('1')))
        ) {
          setPendingPromotion({ from: selectedSquare, to: square });
          setSelectedSquare(null);
          setLegalMoves([]);
          return;
        }

        const sourceSq = selectedSquare;
        setSelectedSquare(null);
        setLegalMoves([]);
        await onMove(sourceSq, square);
        return;
      }
    }

    // Selecting a piece of the current turn player
    const piece = chess.get(square);
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare(square);
      const moves = chess.moves({ square, verbose: true });
      setLegalMoves(
        moves.map((m) => ({
          to: m.to as Square,
          captured: !!m.captured,
        }))
      );
    } else {
      setSelectedSquare(null);
      setLegalMoves([]);
    }
  };

  // Drag-and-drop pointer down
  const handlePointerDown = (e: React.PointerEvent, square: Square) => {
    if (disabled || pendingPromotion) return;
    if (e.button !== 0) return; // Only main left click

    const piece = chess.get(square);
    if (piece && piece.color === chess.turn()) {
      // Prevent browser native image/svg ghost drag
      e.preventDefault();

      // Track if this square wasn't selected yet so click handler won't immediately deselect it
      if (selectedSquare !== square) {
        justSelectedOnPointerDownRef.current = square;
      } else {
        justSelectedOnPointerDownRef.current = null;
      }

      setSelectedSquare(square);
      const moves = chess.moves({ square, verbose: true });
      const computedLegalMoves = moves.map((m) => ({
        to: m.to as Square,
        captured: !!m.captured,
      }));
      setLegalMoves(computedLegalMoves);

      // If click-only mode is selected, do not initiate dragging
      if (moveMethod === 'click') {
        return;
      }

      dragInfoRef.current = {
        square,
        piece,
        startX: e.clientX,
        startY: e.clientY,
        isDragging: false,
      };

      setDragState({
        square,
        piece,
        x: e.clientX,
        y: e.clientY,
        startX: e.clientX,
        startY: e.clientY,
        isDragging: false,
      });

      sounds.playPick();
    }
  };

  // Window pointer listeners during active drag
  useEffect(() => {
    if (!dragState) return;

    const handlePointerMove = (e: PointerEvent) => {
      const info = dragInfoRef.current;
      if (!info) return;

      const dist = Math.hypot(e.clientX - info.startX, e.clientY - info.startY);
      if (dist > 4 && !info.isDragging) {
        info.isDragging = true;
        setDragState((prev) => (prev ? { ...prev, isDragging: true } : null));
      }

      // Direct GPU transform - instant 120+ FPS response with ZERO React re-render!
      if (floatingPieceRef.current) {
        floatingPieceRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%) scale(1.15)`;
      }

      // Calculate hovered square mathematically and only update state on square boundary change
      if (boardRef.current) {
        const rect = boardRef.current.getBoundingClientRect();
        const sqW = rect.width / 8;
        const sqH = rect.height / 8;
        const col = Math.floor((e.clientX - rect.left) / sqW);
        const row = Math.floor((e.clientY - rect.top) / sqH);
        let currentHover: Square | null = null;
        if (col >= 0 && col < 8 && row >= 0 && row < 8) {
          currentHover = `${displayFiles[col]}${displayRanks[row]}` as Square;
        }

        if (currentHover !== hoverSquareRef.current) {
          hoverSquareRef.current = currentHover;
          setHoverSquare(currentHover);
        }
      }
    };

    const handlePointerUp = async (e: PointerEvent) => {
      const info = dragInfoRef.current;
      if (info && info.isDragging && boardRef.current) {
        const rect = boardRef.current.getBoundingClientRect();
        const sqW = rect.width / 8;
        const sqH = rect.height / 8;
        const col = Math.floor((e.clientX - rect.left) / sqW);
        const row = Math.floor((e.clientY - rect.top) / sqH);

        if (col >= 0 && col < 8 && row >= 0 && row < 8) {
          const targetSquare = `${displayFiles[col]}${displayRanks[row]}` as Square;
          if (targetSquare !== info.square) {
            const isLegal = legalMoves.some((m) => m.to === targetSquare);
            if (isLegal) {
              const piece = info.piece;
              if (
                piece.type === 'p' &&
                ((piece.color === 'w' && targetSquare.endsWith('8')) ||
                  (piece.color === 'b' && targetSquare.endsWith('1')))
              ) {
                setPendingPromotion({ from: info.square, to: targetSquare });
                setSelectedSquare(null);
                setLegalMoves([]);
                dragInfoRef.current = null;
                hoverSquareRef.current = null;
                setDragState(null);
                setHoverSquare(null);
                return;
              }

              // Flag that move was manually dragged so no duplicate slide animation is triggered
              lastMoveWasDragRef.current = true;
              const sourceSq = info.square;

              // Clear drag state immediately to eliminate any ghost
              dragInfoRef.current = null;
              hoverSquareRef.current = null;
              setDragState(null);
              setHoverSquare(null);
              setSelectedSquare(null);
              setLegalMoves([]);

              await onMove(sourceSq, targetSquare);
              return;
            }
          }
        }
      }

      dragInfoRef.current = null;
      hoverSquareRef.current = null;
      setDragState(null);
      setHoverSquare(null);
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [dragState, legalMoves, displayFiles, displayRanks, onMove]);

  const handlePromotionSelect = async (promoPiece: 'q' | 'r' | 'b' | 'n') => {
    if (pendingPromotion) {
      await onMove(pendingPromotion.from, pendingPromotion.to, promoPiece);
      setPendingPromotion(null);
    }
  };

  return (
    <div
      ref={boardRef}
      className="relative aspect-square w-full max-h-[calc(100dvh-190px)] sm:max-h-[calc(100dvh-170px)] select-none rounded-lg sm:rounded-xl p-1 sm:p-1.5 shadow-2xl transition-colors duration-300"
      style={{ backgroundColor: boardTheme.boardBorder, touchAction: 'none' }}
    >
      {/* Dynamic Keyframes for smooth Chess.com piece gliding */}
      {animatingMove && (
        <style>{`
          @keyframes chessPieceGlide {
            0% {
              transform: translate3d(0, 0, 0) scale(1.12);
              filter: drop-shadow(0 14px 18px rgba(0,0,0,0.55));
            }
            100% {
              transform: translate3d(${animatingMove.deltaX}%, ${animatingMove.deltaY}%, 0) scale(1.0);
              filter: drop-shadow(0 2px 4px rgba(0,0,0,0.25));
            }
          }
        `}</style>
      )}

      {/* 8x8 Grid */}
      <div className="relative grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-lg">
        {displayRanks.map((rank, rankIdx) =>
          displayFiles.map((file, fileIdx) => {
            const square = `${file}${rank}` as Square;
            const piece = chess.get(square);
            const isLight = (fileIdx + rankIdx) % 2 === (flipped ? 1 : 0);
            const isSelected = selectedSquare === square;
            const isHovered = hoverSquare === square && dragState?.isDragging;
            const legalMove = legalMoves.find((m) => m.to === square);
            const isLastMoveFrom = lastAnalysis && lastAnalysis.from === square;
            const isLastMoveTo = lastAnalysis && lastAnalysis.to === square;
            const isKingInCheck = inCheckSquare === square;
            const isHintFrom = hintMove && hintMove.from === square;
            const isHintTo = hintMove && hintMove.to === square;
            const isBeingDragged = dragState?.square === square && dragState.isDragging;
            const isHiddenBySlide = animatingMove && animatingMove.to === square;

            // Square background color
            const squareBg = isLight ? boardTheme.lightSquare : boardTheme.darkSquare;

            return (
              <div
                key={square}
                onClick={() => handleSquareClick(square)}
                onPointerDown={(e) => handlePointerDown(e, square)}
                className="relative flex items-center justify-center cursor-pointer transition-colors duration-150"
                style={{ backgroundColor: squareBg }}
              >
                {/* Last Move Highlight */}
                {(isLastMoveFrom || isLastMoveTo) && (
                  <div className="absolute inset-0 bg-yellow-400/35 pointer-events-none transition-opacity" />
                )}

                {/* Selected Square Highlight */}
                {isSelected && (
                  <div className="absolute inset-0 bg-cyan-400/40 ring-4 ring-cyan-400/80 ring-inset pointer-events-none" />
                )}

                {/* Drag Hover Target Glow */}
                {isHovered && (
                  <div className="absolute inset-0 bg-emerald-400/40 ring-4 ring-emerald-400 ring-inset pointer-events-none animate-pulse" />
                )}

                {/* Hint Source Square Halo */}
                {isHintFrom && (
                  <div className="absolute inset-0 bg-amber-400/35 ring-4 ring-amber-400 ring-inset animate-pulse pointer-events-none z-10" />
                )}

                {/* King in Check Glow */}
                {isKingInCheck && (
                  <div className="absolute inset-0 bg-red-600/50 animate-pulse pointer-events-none" />
                )}

                {/* Piece SVG (with smooth drag elevation & slide suppression) */}
                {piece && (
                  <div
                    className={`z-10 h-[88%] w-[88%] transition-transform duration-150 ${
                      isBeingDragged
                        ? 'opacity-0 pointer-events-none'
                        : isHiddenBySlide
                        ? 'opacity-0'
                        : 'hover:scale-105 active:scale-95'
                    }`}
                  >
                    <PieceSvg type={piece.type} color={piece.color} styleId={pieceStyle} />
                  </div>
                )}

                {/* Hint Bulb Badge on Origin Piece */}
                {isHintFrom && (
                  <div
                    className="absolute -top-1.5 -left-1.5 z-20 flex h-6 w-6 items-center justify-center rounded-full border-2 border-amber-300 bg-amber-500 text-white shadow-lg animate-bounce pointer-events-none"
                    title="Совет Деда Михалыча: ходи этой фигурой!"
                  >
                    <Lightbulb className="h-3.5 w-3.5 fill-white stroke-amber-200" />
                  </div>
                )}

                {/* Hint Target Pulsing Marker */}
                {isHintTo && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                    <div className="h-7 w-7 rounded-full bg-amber-400/50 border-2 border-amber-300 ring-4 ring-amber-400/40 animate-ping" />
                    <div className="absolute h-3.5 w-3.5 rounded-full bg-amber-400 border border-amber-200 shadow-md" />
                  </div>
                )}

                {/* Move Quality Badge on Target Square (Vector SVG Icon) */}
                {isLastMoveTo && lastAnalysis && !animatingMove && (
                  <div
                    className={`absolute -top-2 -right-2 z-20 flex h-6 w-6 items-center justify-center rounded-full border-2 shadow-lg animate-bounce ${
                      MOVE_BADGES[lastAnalysis.quality].bg
                    } ${MOVE_BADGES[lastAnalysis.quality].border}`}
                    title={`${MOVE_BADGES[lastAnalysis.quality].label}: ${lastAnalysis.explanation || ''}`}
                  >
                    <MoveBadgeIcon quality={lastAnalysis.quality} size={12} />
                  </div>
                )}

                {/* Legal Move Indicators (Chess.com style dots & capture rings) */}
                {legalMove && (
                  <div className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none">
                    {legalMove.captured || piece ? (
                      <div className="h-full w-full rounded-full border-4 border-black/35 ring-4 ring-white/40 ring-inset" />
                    ) : (
                      <div className="h-4 w-4 rounded-full bg-black/30 ring-2 ring-white/50" />
                    )}
                  </div>
                )}

                {/* Coordinates (Files along bottom, Ranks along left) */}
                {rankIdx === 7 && (
                  <span
                    className="absolute bottom-0.5 right-1 text-[10px] font-bold opacity-60 pointer-events-none"
                    style={{ color: isLight ? boardTheme.darkSquare : boardTheme.lightSquare }}
                  >
                    {file}
                  </span>
                )}
                {fileIdx === 0 && (
                  <span
                    className="absolute top-0.5 left-1 text-[10px] font-bold opacity-60 pointer-events-none"
                    style={{ color: isLight ? boardTheme.darkSquare : boardTheme.lightSquare }}
                  >
                    {rank}
                  </span>
                )}
              </div>
            );
          })
        )}

        {/* Animated Flying Piece Overlay (Chess.com smooth flight) */}
        {animatingMove && (
          <div
            className="absolute z-40 pointer-events-none"
            style={{
              left: `${animatingMove.fromCol * 12.5}%`,
              top: `${animatingMove.fromRow * 12.5}%`,
              width: '12.5%',
              height: '12.5%',
              animation: 'chessPieceGlide 230ms cubic-bezier(0.2, 0, 0.2, 1) forwards',
              willChange: 'transform',
            }}
          >
            <div className="h-[88%] w-[88%] m-auto flex items-center justify-center">
              <PieceSvg
                type={animatingMove.piece}
                color={animatingMove.color}
                styleId={pieceStyle}
              />
            </div>
          </div>
        )}

        {/* SVG Analysis Arrows Overlay */}
        {arrows && arrows.length > 0 && (
          <svg
            className="absolute inset-0 z-20 pointer-events-none h-full w-full"
            viewBox="0 0 800 800"
          >
            {arrows.map((arrow, idx) => {
              const file1 = arrow.from.charCodeAt(0) - 97;
              const rank1 = parseInt(arrow.from[1], 10) - 1;
              const file2 = arrow.to.charCodeAt(0) - 97;
              const rank2 = parseInt(arrow.to[1], 10) - 1;

              const col1 = flipped ? 7 - file1 : file1;
              const row1 = flipped ? rank1 : 7 - rank1;
              const col2 = flipped ? 7 - file2 : file2;
              const row2 = flipped ? rank2 : 7 - rank2;

              const x1 = col1 * 100 + 50;
              const y1 = row1 * 100 + 50;
              const x2 = col2 * 100 + 50;
              const y2 = row2 * 100 + 50;

              const dx = x2 - x1;
              const dy = y2 - y1;
              const angle = Math.atan2(dy, dx);
              const length = Math.sqrt(dx * dx + dy * dy);

              // Shorten slightly so arrow head lands nicely on square center
              const targetX = x1 + Math.cos(angle) * (length - 18);
              const targetY = y1 + Math.sin(angle) * (length - 18);

              const arrowHeadId = `arrowhead-2d-${idx}`;

              return (
                <g key={`${arrow.from}-${arrow.to}-${idx}`}>
                  <defs>
                    <marker
                      id={arrowHeadId}
                      markerWidth="4"
                      markerHeight="4"
                      refX="2"
                      refY="2"
                      orient="auto"
                    >
                      <path d="M 0 0.5 L 3.5 2 L 0 3.5 z" fill={arrow.color} />
                    </marker>
                  </defs>
                  <line
                    x1={x1}
                    y1={y1}
                    x2={targetX}
                    y2={targetY}
                    stroke={arrow.color}
                    strokeWidth="6"
                    strokeLinecap="round"
                    opacity="0.8"
                    markerEnd={`url(#${arrowHeadId})`}
                  />
                  {arrow.label && (
                    <text
                      x={(x1 + x2) / 2}
                      y={(y1 + y2) / 2 - 8}
                      fill={arrow.color}
                      fontSize="12"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="drop-shadow-sm select-none"
                    >
                      {arrow.label}
                    </text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* Floating Dragged Piece (Follows cursor with ZERO lag via direct GPU transform) */}
      {dragState?.isDragging && (
        <div
          ref={floatingPieceRef}
          className="fixed top-0 left-0 pointer-events-none z-50 flex items-center justify-center"
          style={{
            width: boardRef.current ? boardRef.current.clientWidth / 8 : 64,
            height: boardRef.current ? boardRef.current.clientHeight / 8 : 64,
            transform: `translate3d(${dragState.x}px, ${dragState.y}px, 0) translate(-50%, -50%) scale(1.15)`,
            filter: 'drop-shadow(0 16px 22px rgba(0,0,0,0.65))',
            transition: 'none',
            willChange: 'transform',
          }}
        >
          <div className="h-[90%] w-[90%]">
            <PieceSvg
              type={dragState.piece.type}
              color={dragState.piece.color}
              styleId={pieceStyle}
            />
          </div>
        </div>
      )}

      {/* Pawn Promotion Modal Selector */}
      {pendingPromotion && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs rounded-lg animate-in fade-in duration-200">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-amber-500/50 bg-slate-900/95 p-4 shadow-2xl">
            <h4 className="text-sm font-bold text-amber-300">Выберите фигуру превращения:</h4>
            <div className="flex items-center gap-2">
              {(['q', 'r', 'b', 'n'] as const).map((pType) => (
                <button
                  key={pType}
                  onClick={() => handlePromotionSelect(pType)}
                  className="flex h-14 w-14 items-center justify-center rounded-xl border border-slate-700 bg-slate-800 p-2 hover:border-amber-400 hover:bg-slate-700 hover:scale-110 active:scale-95 transition cursor-pointer shadow-lg"
                >
                  <PieceSvg
                    type={pType}
                    color={chess.turn()}
                    styleId={pieceStyle}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
