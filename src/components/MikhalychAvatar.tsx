import React from 'react';

interface MikhalychAvatarProps {
  mood?: 'neutral' | 'happy' | 'thinking' | 'confused';
  size?: number;
  className?: string;
}

export const MikhalychAvatar: React.FC<MikhalychAvatarProps> = ({
  mood = 'neutral',
  size = 48,
  className = '',
}) => {
  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 rounded-2xl overflow-hidden bg-gradient-to-b from-slate-700 via-slate-800 to-slate-900 border-2 border-amber-400/50 shadow-lg ${className}`}
      style={{ width: size, height: size }}
      title="Дед Михалыч в сером пальто"
    >
      <svg
        viewBox="0 0 100 100"
        className="w-full h-full select-none"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Background glow */}
        <circle cx="50" cy="50" r="48" fill="url(#avatarGlow)" opacity="0.4" />

        {/* Grey Coat / Jacket (Пальто профессора-дворового) */}
        <path
          d="M 18 100 L 24 74 L 38 68 L 50 78 L 62 68 L 76 74 L 82 100 Z"
          fill="#475569"
          stroke="#334155"
          strokeWidth="2"
        />
        {/* Coat Lapels & Scarf */}
        <path
          d="M 38 68 L 50 84 L 62 68 L 56 64 L 50 72 L 44 64 Z"
          fill="#64748b"
          stroke="#475569"
          strokeWidth="1.5"
        />
        {/* Scarf knot */}
        <circle cx="50" cy="74" r="4" fill="#94a3b8" />

        {/* Neck */}
        <rect x="42" y="58" width="16" height="12" rx="4" fill="#fed7aa" />

        {/* Head */}
        <ellipse cx="50" cy="46" rx="22" ry="24" fill="#fed7aa" />

        {/* Silver hair / sideburns */}
        <path
          d="M 28 42 C 26 34 32 24 50 24 C 68 24 74 34 72 42 C 70 34 65 28 50 28 C 35 28 30 34 28 42 Z"
          fill="#e2e8f0"
        />
        <path
          d="M 27 40 C 25 45 26 54 28 58 C 30 54 30 46 29 40 Z"
          fill="#cbd5e1"
        />
        <path
          d="M 73 40 C 75 45 74 54 72 58 C 70 54 70 46 71 40 Z"
          fill="#cbd5e1"
        />

        {/* Courtyard flat cap (Дворовая кепка) */}
        <path
          d="M 26 34 C 28 22 40 18 50 18 C 60 18 72 22 74 34 C 68 31 58 30 50 30 C 42 30 32 31 26 34 Z"
          fill="#334155"
        />
        <path
          d="M 22 35 C 24 33 34 31 50 31 C 66 31 76 33 78 35 C 72 38 62 39 50 39 C 38 39 28 38 22 35 Z"
          fill="#1e293b"
        />

        {/* Ears */}
        <circle cx="28" cy="48" r="5" fill="#fbcfe8" />
        <circle cx="72" cy="48" r="5" fill="#fbcfe8" />

        {/* Round Spectacles / Glasses (Очки в тонкой оправе) */}
        <circle
          cx="41"
          cy="44"
          r="8"
          fill="#bae6fd"
          fillOpacity="0.3"
          stroke="#0284c7"
          strokeWidth="2"
        />
        <circle
          cx="59"
          cy="44"
          r="8"
          fill="#bae6fd"
          fillOpacity="0.3"
          stroke="#0284c7"
          strokeWidth="2"
        />
        <line x1="49" y1="44" x2="51" y2="44" stroke="#0284c7" strokeWidth="2" />
        <line x1="33" y1="44" x2="28" y2="44" stroke="#0284c7" strokeWidth="1.5" />
        <line x1="67" y1="44" x2="72" y2="44" stroke="#0284c7" strokeWidth="1.5" />

        {/* Eyes based on mood */}
        {mood === 'happy' ? (
          <>
            <path d="M 37 45 Q 41 40 45 45" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M 55 45 Q 59 40 63 45" stroke="#1e293b" strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : mood === 'thinking' ? (
          <>
            <circle cx="42" cy="42" r="2.5" fill="#1e293b" />
            <circle cx="60" cy="42" r="2.5" fill="#1e293b" />
            <path d="M 36 34 Q 41 33 46 36" stroke="#475569" strokeWidth="2" strokeLinecap="round" />
            <path d="M 54 36 Q 59 33 64 34" stroke="#475569" strokeWidth="2" strokeLinecap="round" />
          </>
        ) : mood === 'confused' ? (
          <>
            <circle cx="41" cy="45" r="2.5" fill="#1e293b" />
            <circle cx="59" cy="45" r="2.5" fill="#1e293b" />
            <path d="M 35 34 Q 41 36 46 37" stroke="#475569" strokeWidth="2" strokeLinecap="round" />
            <path d="M 54 34 Q 59 31 65 30" stroke="#475569" strokeWidth="2.5" strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx="41" cy="44" r="2.5" fill="#1e293b" />
            <circle cx="59" cy="44" r="2.5" fill="#1e293b" />
            <circle cx="42" cy="43" r="0.8" fill="#ffffff" />
            <circle cx="60" cy="43" r="0.8" fill="#ffffff" />
            <path d="M 36 36 Q 41 34 46 36" stroke="#475569" strokeWidth="2" strokeLinecap="round" />
            <path d="M 54 36 Q 59 34 64 36" stroke="#475569" strokeWidth="2" strokeLinecap="round" />
          </>
        )}

        {/* Nose */}
        <path d="M 50 44 Q 52 50 48 53 Q 50 54 52 53" stroke="#f97316" strokeWidth="1.5" strokeLinecap="round" />

        {/* Grandfather White Mustache (Пышные дедушкины усы) */}
        <path
          d="M 50 55 C 44 52 36 54 32 60 C 38 61 46 59 50 57 C 54 59 62 61 68 60 C 64 54 56 52 50 55 Z"
          fill="#f1f5f9"
          stroke="#cbd5e1"
          strokeWidth="1"
        />

        {/* Mouth below mustache */}
        {mood === 'happy' ? (
          <path d="M 44 62 Q 50 67 56 62" stroke="#dc2626" strokeWidth="2.5" strokeLinecap="round" />
        ) : mood === 'confused' ? (
          <path d="M 46 63 Q 50 60 54 62" stroke="#dc2626" strokeWidth="2" strokeLinecap="round" />
        ) : (
          <path d="M 46 62 Q 50 64 54 62" stroke="#dc2626" strokeWidth="1.5" strokeLinecap="round" />
        )}
      </svg>
    </div>
  );
};
