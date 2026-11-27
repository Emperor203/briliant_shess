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
  ArrowLeft,
  CheckCircle2,
  BookOpen,
  ChevronRight,
  Target,
  GraduationCap,
  Trophy,
  ListFilter,
  Sparkles,
} from 'lucide-react';
import { MikhalychAvatar } from '../MikhalychAvatar';
import { MoveBadgeIcon } from '../MoveBadgeIcon';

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
  const [isLessonListOpen, setIsLessonListOpen] = useState<boolean>(false);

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
    if (count >= 24) return { title: 'Дворовый Гроссмейстер', color: 'text-amber-300' };
    if (count >= 16) return { title: 'Гроза Скамейки', color: 'text-purple-300' };
    if (count >= 8) return { title: 'Дворовый Тактик', color: 'text-cyan-300' };
    return { title: 'Новичок со Двора', color: 'text-emerald-300' };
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
            setSpeechText('Супостат сделал ответный ход! Теперь добей позицию, внучок!');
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
            particleCount: 70,
            spread: 60,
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
      setTimeout(() => setIsWrongMove(false), 700);
      return false;
    }
  };

  // Move to next lesson
  const handleNextLesson = () => {
    const currentIndex = COURSE_LESSONS.findIndex((l) => l.id === currentLesson.id);
    if (currentIndex >= 0 && currentIndex < COURSE_LESSONS.length - 1) {
      loadLesson(COURSE_LESSONS[currentIndex + 1]);
    } else {
      loadLesson(COURSE_LESSONS[0]);
    }
  };

  // Move to previous lesson
  const handlePrevLesson = () => {
    const currentIndex = COURSE_LESSONS.findIndex((l) => l.id === currentLesson.id);
    if (currentIndex > 0) {
      loadLesson(COURSE_LESSONS[currentIndex - 1]);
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
        label: 'Ход Деда',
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
  const currentCategoryLessonIndex = currentCategoryLessons.findIndex((l) => l.id === currentLesson.id);
  const totalLessonIndex = COURSE_LESSONS.findIndex((l) => l.id === currentLesson.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-md p-1.5 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="relative w-full max-w-5xl rounded-2xl sm:rounded-3xl border border-amber-500/30 bg-slate-950/95 shadow-2xl flex flex-col max-h-[96dvh] overflow-hidden text-slate-200">
        
        {/* Chess.com Top Navigation Header */}
        <header className="flex items-center justify-between border-b border-slate-800 bg-gradient-to-r from-slate-900 via-amber-950/25 to-slate-900 px-3 sm:px-6 py-2.5 sm:py-3 shrink-0">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <div className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 shadow-md shrink-0">
              <GraduationCap className="h-5 w-5 sm:h-5 sm:w-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm sm:text-lg font-black text-amber-200 tracking-wide m-0 truncate">
                  Академия Деда Михалыча
                </h2>
                <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-amber-500/20 border border-amber-400/30 px-2 py-0.5 text-[10px] font-bold text-amber-300 shrink-0">
                  <Sparkles className="h-3 w-3 text-amber-400" />
                  <span>Chess.com стиль</span>
                </span>
              </div>
              <p className="text-[10px] sm:text-xs text-slate-400 m-0 truncate">
                Урок {totalLessonIndex + 1} из {COURSE_LESSONS.length}: {currentLesson.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Toggle Lesson Catalog Drawer */}
            <button
              onClick={() => setIsLessonListOpen(!isLessonListOpen)}
              className={`flex items-center gap-1.5 rounded-xl border px-2.5 sm:px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                isLessonListOpen
                  ? 'border-amber-400 bg-amber-500 text-slate-950 shadow-md'
                  : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
              title="Список уроков"
            >
              <ListFilter className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Все уроки</span>
              <span className="text-[10px] opacity-80">({completedLessons.length}/{COURSE_LESSONS.length})</span>
            </button>

            {/* Close Button */}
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
                className={`flex items-center gap-1.5 rounded-xl px-2.5 sm:px-3 py-1 text-xs font-bold transition cursor-pointer shrink-0 ${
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

        {/* Lesson Step Progress Dots (Chess.com Style) */}
        <div className="flex items-center justify-between px-3 sm:px-6 py-1.5 border-b border-slate-800/60 bg-slate-950/40 text-[11px] text-slate-400 shrink-0">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="font-semibold text-amber-300 truncate">
              {COURSE_CATEGORIES.find((c) => c.id === activeCategory)?.name}:
            </span>
            <span className="text-slate-300 font-bold">
              Шаг {currentCategoryLessonIndex + 1} из {currentCategoryLessons.length}
            </span>
          </div>

          {/* Stepper Dots */}
          <div className="flex items-center gap-1 py-1">
            {currentCategoryLessons.map((l, idx) => {
              const isCur = l.id === currentLesson.id;
              const isDone = completedLessons.includes(l.id);
              return (
                <button
                  key={l.id}
                  onClick={() => loadLesson(l)}
                  title={`${idx + 1}. ${l.title}`}
                  className="relative flex items-center justify-center p-1.5 cursor-pointer group"
                  style={{ WebkitTapHighlightColor: 'transparent' }}
                >
                  <span
                    className={`block rounded-full transition-all duration-200 ${
                      isCur
                        ? 'w-5 sm:w-6 h-2 sm:h-2.5 bg-amber-400 shadow-sm'
                        : isDone
                        ? 'w-2 sm:w-2.5 h-2 sm:h-2.5 bg-emerald-400 group-hover:scale-125'
                        : 'w-2 sm:w-2.5 h-2 sm:h-2.5 bg-slate-600 group-hover:bg-slate-400 group-hover:scale-125'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Content Area (Responsive Split Layout: Board + Coach Card) */}
        <div className="flex-1 flex flex-col md:flex-row overflow-y-auto overflow-x-hidden min-h-0 relative">
          
          {/* Collapsible Drawer for All Lessons */}
          {isLessonListOpen && (
            <div className="absolute inset-y-0 left-0 z-30 w-full sm:w-72 bg-slate-950/98 border-r border-slate-800 p-3 overflow-y-auto shadow-2xl animate-in slide-in-from-left duration-200">
              <div className="flex items-center justify-between pb-2 border-b border-slate-800 mb-2">
                <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                  Уроки категории ({currentCategoryLessons.length})
                </span>
                <button
                  onClick={() => setIsLessonListOpen(false)}
                  className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-1">
                {currentCategoryLessons.map((lesson, idx) => {
                  const isSelected = lesson.id === currentLesson.id;
                  const isDone = completedLessons.includes(lesson.id);

                  return (
                    <button
                      key={lesson.id}
                      onClick={() => {
                        loadLesson(lesson);
                        setIsLessonListOpen(false);
                      }}
                      className={`w-full flex items-center justify-between gap-2 rounded-xl p-2 text-left text-xs transition cursor-pointer ${
                        isSelected
                          ? 'border border-amber-500/60 bg-amber-500/15 text-amber-200 font-bold shadow-xs'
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
            </div>
          )}

          {/* Left Column: Interactive Chessboard */}
          <div className="flex-1 flex items-center justify-center p-2 sm:p-4 min-w-0">
            <div className="w-full max-w-[min(100%,460px)] aspect-square shrink-0">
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
          </div>

          {/* Right Column: Coach Ded Mikhalych + Task + Takeaway (Never cut off!) */}
          <div className="w-full md:w-[360px] lg:w-[420px] p-2 sm:p-4 border-t md:border-t-0 md:border-l border-slate-800/80 flex flex-col gap-2.5 sm:gap-3 shrink-0 min-w-0 bg-slate-950/40">
            
            {/* Ded Mikhalych Coach Card */}
            <div className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-slate-900 via-amber-950/20 to-slate-900 p-3 sm:p-3.5 shadow-xl min-w-0">
              <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-800/80">
                <div className="relative shrink-0">
                  <MikhalychAvatar mood={grandfatherMood} size={48} />
                  <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-500 text-[9px] text-slate-950 font-black">
                    ★
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-sm font-black text-amber-200 m-0 truncate">
                      Дед Михалыч
                    </h3>
                    <span className="rounded bg-slate-800 border border-slate-700 px-1.5 py-0.2 text-[9px] font-bold text-slate-300">
                      В сером пальто
                    </span>
                  </div>
                  <p className="text-[10px] sm:text-[11px] text-amber-400/80 font-medium m-0 truncate">
                    Дворовый наставник • Академия шахмат
                  </p>
                </div>
              </div>

              {/* Grandfather Speech Bubble */}
              <div className="mt-2.5 relative rounded-xl bg-slate-950/70 border border-slate-800/80 p-2.5 sm:p-3 text-xs sm:text-[13px] text-slate-200 leading-relaxed min-h-[64px] break-words">
                <p className="m-0 italic">{speechText}</p>
              </div>
            </div>

            {/* Task Banner (Chess.com Style) */}
            <div className={`rounded-xl border p-2.5 sm:p-3 text-xs flex items-center justify-between gap-2 min-w-0 transition-colors ${
              isCompleted
                ? 'border-emerald-500/50 bg-emerald-950/30 text-emerald-200'
                : 'border-cyan-500/40 bg-cyan-950/30 text-cyan-200'
            }`}>
              <div className="flex items-center gap-2 min-w-0">
                <span className={`flex h-6 w-6 items-center justify-center rounded-lg border shrink-0 ${
                  isCompleted
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-cyan-500/20 border-cyan-400/40 text-cyan-300'
                }`}>
                  {isCompleted ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Target className="h-3.5 w-3.5 text-cyan-300" />
                  )}
                </span>
                <div className="min-w-0">
                  <span className="text-[10px] opacity-75 font-bold uppercase tracking-wider block">
                    {isCompleted ? 'Задача выполнена!' : `Ход ${currentLesson.playerColor === 'w' ? 'белых' : 'черных'}:`}
                  </span>
                  <strong className="text-white text-xs block break-words">{currentLesson.goal}</strong>
                </div>
              </div>

              {isCompleted && (
                <div className="flex items-center gap-1 shrink-0">
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-500/20 border border-cyan-400 shadow-sm animate-bounce">
                    <MoveBadgeIcon quality="brilliant" size={12} />
                  </div>
                  <span className="text-[11px] font-black text-emerald-300">Решено!</span>
                </div>
              )}
            </div>

            {/* Theory Takeaway Rule */}
            {(isCompleted || showHint) && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-2.5 text-[11px] text-slate-300 animate-in fade-in min-w-0">
                <div className="flex items-center gap-1.5 font-bold text-amber-300 mb-1">
                  <BookOpen className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">Правило Деда Михалыча на заметку:</span>
                </div>
                <p className="m-0 text-slate-300/90 leading-relaxed break-words">{currentLesson.takeaway}</p>
              </div>
            )}

            {/* Action Buttons: Prev, Hint, Reset, Next */}
            <div className="flex items-center gap-1.5 pt-1 mt-auto">
              {/* Prev Lesson Button */}
              <button
                onClick={handlePrevLesson}
                disabled={totalLessonIndex === 0}
                className="flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700 hover:text-white disabled:opacity-30 disabled:pointer-events-none transition cursor-pointer"
                title="Предыдущий урок"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
              </button>

              {/* Hint Button */}
              <button
                onClick={() => setShowHint(!showHint)}
                className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition cursor-pointer shadow-xs ${
                  showHint
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20 hover:border-amber-400'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span className="truncate">{showHint ? 'Скрыть ход' : 'Подсказка Деда'}</span>
              </button>

              {/* Reset Button */}
              <button
                onClick={() => loadLesson(currentLesson)}
                className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-bold text-slate-300 hover:bg-slate-700 hover:text-white transition cursor-pointer"
                title="Сбросить позицию"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>

              {/* Next Lesson Button */}
              {isCompleted ? (
                <button
                  onClick={handleNextLesson}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 py-2 text-xs font-bold text-white shadow-lg shadow-emerald-950/40 transition cursor-pointer animate-pulse"
                >
                  <span className="truncate">Следующий</span>
                  <ArrowRight className="h-3.5 w-3.5 shrink-0" />
                </button>
              ) : (
                <button
                  onClick={handleNextLesson}
                  className="flex items-center justify-center gap-1 rounded-xl border border-slate-800 bg-slate-900/60 px-2.5 py-2 text-xs font-bold text-slate-400 hover:bg-slate-800 hover:text-white transition cursor-pointer"
                  title="Пропустить урок"
                >
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {/* Grandfather Rank Footer */}
            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1 border-t border-slate-800/60">
              <span className="flex items-center gap-1">
                <Trophy className="h-3 w-3 text-amber-400" />
                <span>Звание:</span>
                <span className={`font-bold ${rank.color}`}>{rank.title}</span>
              </span>
              <span>Пройдено {completedLessons.length}/{COURSE_LESSONS.length}</span>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};
