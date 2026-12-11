import { useEffect } from 'react';
import type { CSSProperties } from 'react';
import { DEFAULT_LEVELS, colorOf } from './data';
import type { Board, Game } from './data';

export default function Finale({
  board,
  games,
  onClose,
}: {
  board: Board;
  games: Map<string, Game>;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    <div className="finale">
      <button type="button" className="finale-back" onClick={onClose}>
        ← назад
      </button>

      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 32 }, (_, i) => (
          <i
            key={i}
            style={
              {
                '--x': `${(i * 41 + 7) % 100}%`,
                '--c': DEFAULT_LEVELS[i % DEFAULT_LEVELS.length].color,
                '--delay': `${1.3 + (i % 9) * 0.14}s`,
                '--dur': `${2.1 + (i % 6) * 0.35}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>

      <h1 className="finale-title">Итоги года</h1>

      <div className="finale-tiers">
        {board.levels.map((level, i) => (
          <section
            key={level.id}
            className="ftier"
            style={{ '--c': colorOf(level.id), '--d': `${i * 200}ms` } as CSSProperties}
          >
            <h2>{level.name || '—'}</h2>
            <div className="fcards">
              {level.gameIds.map((id, j) => {
                const game = games.get(id);
                return game ? (
                  <figure
                    key={id}
                    className="fcard"
                    title={game.title}
                    style={{ '--d': `${i * 200 + 180 + j * 45}ms` } as CSSProperties}
                  >
                    <img src={game.image} alt={game.title} loading="lazy" decoding="async" />
                  </figure>
                ) : null;
              })}
              {level.gameIds.length === 0 && <span className="ftier-empty">—</span>}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
