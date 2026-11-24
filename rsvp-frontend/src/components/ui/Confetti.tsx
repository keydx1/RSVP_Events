import { useMemo, type CSSProperties } from 'react';
import './Confetti.css';

const COLORS = ['#0f766e', '#16a34a', '#f59e0b', '#ef4444', '#2563eb', '#a855f7'];

interface Piece {
  left: number;
  delay: number;
  duration: number;
  width: number;
  height: number;
  drift: number;
  color: string;
  round: boolean;
}

function makePieces(count: number): Piece[] {
  return Array.from({ length: count }, () => {
    const round = Math.random() > 0.65;

    return {
      left: Math.random() * 100,
      delay: Math.random() * 1.1,
      duration: 2.6 + Math.random() * 2,
      width: 6 + Math.random() * 7,
      height: round ? 6 + Math.random() * 7 : 3 + Math.random() * 4,
      drift: (Math.random() - 0.5) * 160,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      round,
    };
  });
}

/**
 * Celebration confetti for a single moment (organizer activation). Purely
 * decorative: `aria-hidden`, no pointer events, one short animation pass and
 * nothing at all under `prefers-reduced-motion`.
 */
export function Confetti({ count = 70, className = '' }: { count?: number; className?: string }) {
  const pieces = useMemo(() => makePieces(count), [count]);

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none overflow-hidden ${className}`}
      data-testid="confetti"
    >
      {pieces.map((piece, index) => (
        <span
          key={index}
          className={`rsvp-confetti-piece${piece.round ? ' rounded-full' : ''}`}
          style={
            {
              left: `${piece.left}%`,
              width: `${piece.width}px`,
              height: `${piece.height}px`,
              backgroundColor: piece.color,
              animationDelay: `${piece.delay}s`,
              animationDuration: `${piece.duration}s`,
              '--rsvp-confetti-drift': `${piece.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
