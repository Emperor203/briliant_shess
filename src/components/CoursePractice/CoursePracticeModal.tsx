import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Chess } from 'chess.js';
import type { Square } from 'chess.js';
import { Chessboard2D } from '../Chess2D/Chessboard2D';
import { COURSE_CATEGORIES, COURSE_LESSONS } from '../../data/coursesData';
import type { CourseLesson, CourseCategory } from '../../data/coursesData';
import type { BoardTheme, PieceStyleId, BoardArrow } from '../../types/chess';
import { sounds } from '../../services/sound';
import confetti from 'canvas-confetti';
import {
  X,
  Lightbulb,
  RotateCcw,
  ArrowRight,
  CheckCircle2,
  BookOpen,
  ChevronRight,
  Flame,
} from 'lucide-react';

interface CoursePracticeModalProps {
  isOpen: boolean;
  onClose: () => void;
  boardTheme: BoardTheme;
  pieceStyle: PieceStyleId;
}

export const CoursePracticeModal: React.FC<CoursePracticeModalProps> = ({
  isOpen,
  onClose,
  boardTheme,
  pieceStyle,
}) => {
  // Persisted completed lesson IDs
  const [completedLessons, setCompletedLessons] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('chess_academy_completed');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [activeCategory, setActiveCategory] = useState<CourseCategory['id']>('basics');
  const [currentLessonId, setCurrentLessonId] = useState<string>(COURSE_LESSONS[0].id);

  const currentLesson: CourseLesson =
    COURSE_LESSONS.find((l) => l.id === currentLessonId) || COURSE_LESSONS[0];

  // Active chess instance for current lesson
  const [puzzleChess, setPuzzleChess] = useState<Chess>(() => new Chess(currentLesson.fen));
  const puzzleChessRef = useRef<Chess>(new Chess(currentLesson.fen));

  const [puzzleStepIndex, setPuzzleStepIndex] = useState<number>(0);
  const [isCompleted, setIsCompleted] = useState<boolean>(false);
  const [isWrongMove, setIsWrongMove] = useState<boolean>(false);
  const [showHint, setShowHint] = useState<boolean>(false);
  const [speechText, setSpeechText] = useState<string>(currentLesson.mikhalychIntro);
  const [grandfatherMood, setGrandfatherMood] = useState<'neutral' | 'happy' | 'thinking' | 'confused'>('neutral');

  // Reset or load lesson
  const loadLesson = useCallback((lesson: CourseLesson) => {
    setCurrentLessonId(lesson.id);
    setActiveCategory(lesson.category);
    const newChess = new Chess(lesson.fen);
    puzzleChessRef.current = newChess;
    setPuzzleChess(newChess);
    setPuzzleStepIndex(0);
    setIsCompleted(false);
    setIsWrongMove(false);
    setShowHint(false);
    setSpeechText(lesson.mikhalychIntro);
    setGrandfatherMood('neutral');
  }, []);

  // Update when currentLessonId changes
  useEffect(() => {
    const l = COURSE_LESSONS.find((item) => item.id === currentLessonId);
    if (l) {
      loadLesson(l);
    }
  }, [currentLessonId, loadLesson]);

  // Save completed lessons to LocalStorage
  const markLessonCompleted = (lessonId: string) => {
    setCompletedLessons((prev) => {
      if (!prev.includes(lessonId)) {
        const next = [...prev, lessonId];
        try {
          localStorage.setItem('chess_academy_completed', JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      }
      return prev;
    });
  };

  // Grandfather title rank based on completed lessons
  const getGrandfatherRank = (count: number) => {
    if (count >= 24) return { title: 'Дворовый Гроссмейстер', icon: '🏆', color: 'text-amber-300' };
    if (count >= 16) return { title: 'Гроза Скамейки', icon: '⚡', color: 'text-purple-300' };
    if (count >= 8) return { title: 'Дворовый Тактик', icon: '♟️', color: 'text-cyan-300' };
    return { title: 'Новичок со Двора', icon: '🧢', color: 'text-emerald-300' };
  };

  const rank = getGrandfatherRank(completedLessons.length);

  // Handle player moves in practice puzzle
  const handlePuzzleMove = async (from: Square, to: Square, promotion?: string): Promise<boolean> => {
    if (isCompleted) return false;
    const currentChess = puzzleChessRef.current;

    // Check legality first in chess.js
    let moveResult = null;
    try {
      const clone = new Chess(currentChess.fen());
      moveResult = clone.move({ from, to, promotion: promotion || 'q' });
    } catch {
      return false;
    }

    if (!moveResult) return false;

    // Verify if move matches lesson solution
    const expectedMove = currentLesson.solutionMoves[puzzleStepIndex];
    const isCorrect =
      expectedMove &&
      expectedMove.from === from &&
      expectedMove.to === to &&
      (!expectedMove.promotion || expectedMove.promotion === (promotion || 'q'));

    if (isCorrect) {
      // Apply player move
      currentChess.move({ from, to, promotion: promotion || 'q' });
      setPuzzleChess(new Chess(currentChess.fen()));
      sounds.playMove();
      setIsWrongMove(false);

      // Check if more moves exist in this puzzle
      const nextStepIndex = puzzleStepIndex + 1;
      if (nextStepIndex < currentLesson.solutionMoves.length) {
        setPuzzleStepIndex(nextStepIndex);
        setGrandfatherMood('thinking');
        setSpeechText('Так-так, хороший ход! А теперь смотри, как отвечает соперник...');

        // Bot reply if defined
        if (expectedMove.botReply) {
          setTimeout(() => {
            currentChess.move({
              from: expectedMove.botReply!.from,
              to: expectedMove.botReply!.to,
              promotion: expectedMove.botReply!.promotion,
            });
            setPuzzleChess(new Chess(currentChess.fen()));
            sounds.playMove();
            setSpeechText('Супостат сделал ход! Теперь добей позицию, внучок!');
            setGrandfatherMood('neutral');
          }, 450);
        }
      } else {
        // Puzzle fully completed!
        setIsCompleted(true);
        setGrandfatherMood('happy');
        setSpeechText(currentLesson.successMessage);
        sounds.playSuccess();
        markLessonCompleted(currentLesson.id);

        try {
          confetti({
            particleCount: 80,
            spread: 70,
            origin: { y: 0.6 },
          });
        } catch {
          // ignore
        }
      }
      return true;
    } else {
      // Wrong move attempted
      sounds.playWrong();
      setIsWrongMove(true);
      setGrandfatherMood('confused');
      setSpeechText('Эх, внучок, не то пальто! Попробуй ещё разок, Дед Михалыч верит в тебя!');
      setTimeout(() => setIsWrongMove(false), 800);
      return false;
    }
  };

  // Move to next lesson
  const handleNextLesson = () => {
    const currentIndex = COURSE_LESSONS.findIndex((l) => l.id === currentLesson.id);
    if (currentIndex >= 0 && currentIndex < COURSE_LESSONS.length - 1) {
      loadLesson(COURSE_LESSONS[currentIndex + 1]);
    } else {
      // Loop back or stay
      loadLesson(COURSE_LESSONS[0]);
    }
  };

  // Hint arrow
  const hintArrow: BoardArrow[] = React.useMemo(() => {
    if (!showHint || isCompleted) return [];
    const expected = currentLesson.solutionMoves[puzzleStepIndex];
    if (!expected) return [];
    return [
      {
        from: expected.from,
        to: expected.to,
        color: '#f59e0b',
        label: 'Ход Деда 💡',
      },
    ];
  }, [showHint, isCompleted, currentLesson, puzzleStepIndex]);

  const hintMove = React.useMemo(() => {
    if (!showHint || isCompleted) return null;
    const expected = currentLesson.solutionMoves[puzzleStepIndex];
    if (!expected) return null;
    return { from: expected.from, to: expected.to };
  }, [showHint, isCompleted, currentLesson, puzzleStepIndex]);

  if (!isOpen) return null;

  const currentCategoryLessons = COURSE_LESSONS.filter((l) => l.category === activeCategory);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-2 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-6xl rounded-2xl sm:rounded-3xl border border-amber-500/30 bg-slate-950/95 shadow-2xl flex flex-col max-h-[96dvh] overflow-hidden text-slate-200">
        {/* Top Header */}
        <header className="flex items-center justify-between border-b border-slate-800 bg-gradient-to-r from-slate-900 via-amber-950/30 to-slate-900 px-3 sm:px-6 py-2.5 sm:py-3 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="flex h-9 w-9 sm:h-11 sm:w-11 items-center justify-center rounded-xl sm:rounded-2xl bg-amber-500/20 border border-amber-400/40 text-amber-300 shadow-lg text-lg sm:text-2xl">
              🎓
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-xl font-black text-amber-200 tracking-wide m-0">
                  Академия Деда Михалыча
                </h2>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                  <Flame className="h-3 w-3 text-amber-400" />
                  <span>Курс & Практика</span>
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-slate-400 m-0">
                Дворовые правила, тактика и уроки шахматного мастерства
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Player Grandfather Rank Badge */}
            <div className="hidden md:flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-1 text-xs">
              <span className="text-base">{rank.icon}</span>
              <div className="flex flex-col">
                <span className="text-[9px] text-slate-400 uppercase font-semibold leading-tight">Звание:</span>
                <span className={`font-black ${rank.color} leading-tight`}>{rank.title}</span>
              </div>
              <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-300 ml-1">
                {completedLessons.length} / {COURSE_LESSONS.length}
              </span>
            </div>

            <button
              onClick={onClose}
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-xl bg-slate-800/80 border border-slate-700 text-slate-300 hover:bg-slate-700 hover:text-white transition cursor-pointer"
              title="Закрыть академию"
            >
              <X className="h-4 w-4 sm:h-5 sm:w-5" />
            </button>
          </div>
        </header>

        {/* Categories Bar */}
        <div className="flex items-center gap-1.5 sm:gap-2 px-3 sm:px-6 py-2 border-b border-slate-800/80 bg-slate-900/50 overflow-x-auto no-scrollbar shrink-0">
          {COURSE_CATEGORIES.map((cat) => {
            const catLessons = COURSE_LESSONS.filter((l) => l.category === cat.id);
            const catCompleted = catLessons.filter((l) => completedLessons.includes(l.id)).length;
            const isActive = activeCategory === cat.id;

            return (
              <button
                key={cat.id}
                onClick={() => {
                  setActiveCategory(cat.id);
                  const firstOfCat = COURSE_LESSONS.find((l) => l.category === cat.id);
                  if (firstOfCat) loadLesson(firstOfCat);
                }}
                className={`flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3.5 py-1.5 text-xs font-bold transition cursor-pointer shrink-0 ${
                  isActive
                    ? 'bg-amber-500 text-slate-950 shadow-md ring-2 ring-amber-400/50'
                    : 'border border-slate-800 bg-slate-900/80 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span>{cat.icon}</span>
                <span>{cat.name}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                    isActive ? 'bg-slate-950/20 text-slate-950 font-black' : 'bg-slate-800 text-amber-400'
                  }`}
                >
                  {catCompleted}/{catLessons.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden min-h-0">
          {/* Left Sidebar: Lessons in Category */}
          <div className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-slate-800/80 bg-slate-950/60 p-2 sm:p-3 overflow-y-auto max-h-48 lg:max-h-none shrink-0 space-y-1.5">
            <h4 className="text-[11px] uppercase tracking-wider font-bold text-slate-400 px-2 py-1">
              Уроки категории ({currentCategoryLessons.length}):
            </h4>
            {currentCategoryLessons.map((lesson, idx) => {
              const isSelected = lesson.id === currentLesson.id;
              const isDone = completedLessons.includes(lesson.id);

              return (
                <button
                  key={lesson.id}
                  onClick={() => loadLesson(lesson)}
                  className={`w-full flex items-center justify-between gap-2 rounded-xl p-2 sm:p-2.5 text-left text-xs transition cursor-pointer ${
                    isSelected
                      ? 'border border-amber-500/60 bg-amber-500/15 text-amber-200 font-bold shadow-sm'
                      : 'border border-transparent bg-slate-900/40 text-slate-300 hover:bg-slate-900/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-800 text-[10px] font-mono text-slate-400 shrink-0">
                      {idx + 1}
                    </span>
                    <div className="truncate">
                      <div className="truncate font-semibold">{lesson.title}</div>
                      <div className="text-[10px] text-slate-400 truncate">{lesson.subtitle}</div>
                    </div>
                  </div>
                  {isDone ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Center Arena: Interactive Board + Ded Mikhalych Grandfather Dialogue */}
          <div className="flex-1 flex flex-col md:flex-row items-center justify-center gap-3 sm:gap-6 p-2 sm:p-5 overflow-y-auto">
            {/* Interactive Board with Smooth Drag & Drop + Gliding Animation */}
            <div className="w-full max-w-[min(100%,460px)] md:max-w-[420px] lg:max-w-[460px] shrink-0">
              <div className={isWrongMove ? 'animate-shake' : ''}>
                <Chessboard2D
                  chess={puzzleChess}
                  boardTheme={boardTheme}
                  pieceStyle={pieceStyle}
                  flipped={currentLesson.playerColor === 'b'}
                  onMove={handlePuzzleMove}
                  arrows={hintArrow}
                  hintMove={hintMove}
                  disabled={isCompleted}
                />
              </div>
            </div>

            {/* Right Side: Grandfather Ded Mikhalych Interactive Box */}
            <div className="flex-1 max-w-xl flex flex-col gap-3 w-full">
              {/* Grandfather Speech & Portrait Box */}
              <div className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-slate-900 via-amber-950/20 to-slate-900 p-3 sm:p-4 shadow-xl">
                {/* Ded Mikhalych Avatar Header */}
                <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
                  <div className="relative">
                    {/* Grandfather Avatar in grey coat with dynamic mood expression */}
                    <div className="flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-2xl bg-gradient-to-b from-slate-600 via-slate-700 to-slate-800 border-2 border-amber-400/60 shadow-md text-2xl select-none transition-transform hover:scale-105">
                      {grandfatherMood === 'happy'
                        ? '🥳'
                        : grandfatherMood === 'confused'
                        ? '🤨'
                        : grandfatherMood === 'thinking'
                        ? '🤔'
                        : '👴'}
                    </div>
                    <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] text-slate-950 font-black">
                      ★
                    </span>
                  </div>

                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm sm:text-base font-black text-amber-200 m-0">
                        Дед Михалыч
                      </h3>
                      <span className="rounded bg-slate-800 border border-slate-700 px-1.5 py-0.2 text-[9px] font-bold text-slate-300">
                        В сером пальто
                      </span>
                    </div>
                    <p className="text-[11px] text-amber-400/80 font-medium m-0">
                      Дворовый наставник • Академия шахмат
                    </p>
                  </div>
                </div>

                {/* Grandfather Speech Bubble */}
                <div className="mt-3 relative rounded-xl bg-slate-950/70 border border-slate-800/80 p-3 text-xs sm:text-sm text-slate-200 leading-relaxed min-h-[72px]">
                  <p className="m-0 italic">{speechText}</p>
                </div>
              </div>

              {/* Lesson Objective Banner */}
              <div className="rounded-xl border border-cyan-500/40 bg-cyan-950/30 p-2.5 sm:p-3 text-xs text-cyan-200 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-cyan-300 shrink-0 font-bold">
                    🎯
                  </span>
                  <div className="min-w-0">
                    <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider block">
                      Задача:
                    </span>
                    <strong className="text-white text-xs truncate block">{currentLesson.goal}</strong>
                  </div>
                </div>

                {isCompleted && (
                  <span className="flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/50 px-2 py-1 text-[11px] font-bold text-emerald-300 shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Решено!</span>
                  </span>
                )}
              </div>

              {/* Theory Takeaway (Shown after solve or hint) */}
              {(isCompleted || showHint) && (
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5 text-[11px] text-slate-300 animate-in fade-in">
                  <div className="flex items-center gap-1.5 font-bold text-amber-300 mb-1">
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Правило Деда Михалыча на заметку:</span>
                  </div>
                  <p className="m-0 text-slate-300/90">{currentLesson.takeaway}</p>
                </div>
              )}

              {/* Action Buttons: Hint, Reset, Next Lesson */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => setShowHint(!showHint)}
                  className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition cursor-pointer shadow-sm ${
                    showHint
                      ? 'border-amber-400 bg-amber-500 text-slate-950'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:border-amber-400'
                  }`}
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  <span>{showHint ? 'Скрыть ход' : 'Подсказка Деда'}</span>
                </button>

                <button
                  onClick={() => loadLesson(currentLesson)}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700 hover:text-white transition cursor-pointer"
                  title="Сбросить позицию"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Сброс</span>
                </button>

                {isCompleted && (
                  <button
                    onClick={handleNextLesson}
                    className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-950/40 transition cursor-pointer animate-pulse"
                  >
                    <span>Следующий урок</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
