import React from 'react';
import type { MoveQuality } from '../types/chess';
import {
  Sparkles,
  Star,
  Check,
  CheckCheck,
  HelpCircle,
  AlertTriangle,
  X,
  BookOpen,
} from 'lucide-react';

interface MoveBadgeIconProps {
  quality: MoveQuality;
  size?: number;
  className?: string;
  showBadgeBackground?: boolean;
}

export const MoveBadgeIcon: React.FC<MoveBadgeIconProps> = ({
  quality,
  size = 14,
  className = '',
  showBadgeBackground = false,
}) => {
  const getIconElement = () => {
    switch (quality) {
      case 'brilliant':
        // Double exclamation / Diamond sparkles
        return <Sparkles style={{ width: size, height: size }} className="text-cyan-300 stroke-[2.5]" />;
      case 'best':
        // Five-pointed solid star
        return <Star style={{ width: size, height: size }} className="fill-green-400 text-green-400 stroke-none" />;
      case 'excellent':
        // Double checkmark
        return <CheckCheck style={{ width: size, height: size }} className="text-emerald-400 stroke-[2.5]" />;
      case 'good':
        // Single checkmark
        return <Check style={{ width: size, height: size }} className="text-lime-400 stroke-[2.5]" />;
      case 'book':
        // Book vector
        return <BookOpen style={{ width: size, height: size }} className="text-purple-300 stroke-[2]" />;
      case 'inaccuracy':
        // Question mark / help circle
        return <HelpCircle style={{ width: size, height: size }} className="text-yellow-400 stroke-[2.5]" />;
      case 'mistake':
        // Warning triangle
        return <AlertTriangle style={{ width: size, height: size }} className="text-orange-400 stroke-[2.5]" />;
      case 'blunder':
        // Red cross
        return <X style={{ width: size, height: size }} className="text-red-400 stroke-[3]" />;
      default:
        return <Check style={{ width: size, height: size }} className="text-slate-400" />;
    }
  };

  if (!showBadgeBackground) {
    return <span className={`inline-flex items-center justify-center ${className}`}>{getIconElement()}</span>;
  }

  // Circular badge with background & border matching Chess.com style
  const getBadgeStyle = () => {
    switch (quality) {
      case 'brilliant':
        return 'bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow-cyan-500/30';
      case 'best':
        return 'bg-emerald-600/30 border-emerald-400 text-emerald-200 shadow-emerald-500/30';
      case 'excellent':
        return 'bg-teal-500/25 border-teal-400 text-teal-200 shadow-teal-500/30';
      case 'good':
        return 'bg-lime-500/25 border-lime-400 text-lime-200 shadow-lime-500/30';
      case 'book':
        return 'bg-purple-500/25 border-purple-400 text-purple-200 shadow-purple-500/30';
      case 'inaccuracy':
        return 'bg-yellow-500/25 border-yellow-400 text-yellow-200 shadow-yellow-500/30';
      case 'mistake':
        return 'bg-orange-500/25 border-orange-400 text-orange-200 shadow-orange-500/30';
      case 'blunder':
        return 'bg-red-500/30 border-red-500 text-red-200 shadow-red-500/30';
    }
  };

  return (
    <div
      className={`inline-flex items-center justify-center rounded-full border shadow-md transition-transform ${getBadgeStyle()} ${className}`}
      style={{ width: size * 1.6, height: size * 1.6 }}
    >
      {getIconElement()}
    </div>
  );
};
