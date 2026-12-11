import { memo, useEffect, useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCenter,
  pointerWithin,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { CollisionDetection, DragEndEvent, DragOverEvent, DragStartEvent } from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import Finale from './Finale';
import { DEFAULT_LEVELS, colorOf, loadGames } from './data';
import type { Board, Game, LevelState } from './data';

const KEY = 'tierlist.v1';

const ZONES = new Set<string>(['pool', ...DEFAULT_LEVELS.map((l) => l.id)]);

const collisionDetection: CollisionDetection = (args) => {
  const containers = args.droppableContainers.filter(
    (c) => String(c.id) !== String(args.active.id),
  );
  const cards = containers.filter((c) => !ZONES.has(String(c.id)));
  const zones = containers.filter((c) => ZONES.has(String(c.id)));

  // живые прямоугольники: dnd-kit кэширует их на старте, а автоскролл и переносы их двигают
  const rects = new Map(args.droppableRects);
  for (const c of containers) {
    const el = c.node.current;
    if (el) rects.set(c.id, el.getBoundingClientRect());
  }

  const cardHits = pointerWithin({ ...args, droppableContainers: cards, droppableRects: rects });
  if (cardHits.length) return cardHits;

  const zoneHits = pointerWithin({ ...args, droppableContainers: zones, droppableRects: rects });
  if (zoneHits.length) return zoneHits;

  return closestCenter({ ...args, droppableContainers: zones, droppableRects: rects });
};

const isBoard = (v: unknown): v is Board => {
  const b = v as Board;
  return (
    !!b &&
    Array.isArray(b.levels) &&
    Array.isArray(b.pool) &&
    b.levels.every(
      (l) =>
        !!l && typeof l.id === 'string' && typeof l.name === 'string' && Array.isArray(l.gameIds),
    )
  );
};

const readSaved = (): Board | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    return isBoard(saved) ? saved : null;
  } catch {
    return null;
  }
};

function merge(games: Game[], saved: Board | null): Board {
  const valid = new Set(games.map((g) => g.id));
  const seen = new Set<string>();
  const levels = DEFAULT_LEVELS.map((def) => {
    const s = saved?.levels.find((l) => l.id === def.id);
    return {
      id: def.id,
      name: s?.name?.trim() ? s.name : def.name,
      gameIds: (s?.gameIds ?? []).filter((id) => {
        if (!valid.has(id) || seen.has(id)) return false;
        seen.add(id);
        return true;
      }),
    };
  });
  const pool: string[] = [];
  for (const id of saved?.pool ?? []) {
    if (valid.has(id) && !seen.has(id)) {
      pool.push(id);
      seen.add(id);
    }
  }
  for (const g of games) if (!seen.has(g.id)) pool.push(g.id);
  return { levels, pool };
}

const containerOf = (b: Board, id: string): string | null => {
  if (id === 'pool' || b.levels.some((l) => l.id === id)) return id;
  if (b.pool.includes(id)) return 'pool';
  return b.levels.find((l) => l.gameIds.includes(id))?.id ?? null;
};

const idsIn = (b: Board, container: string): string[] =>
  container === 'pool' ? b.pool : b.levels.find((l) => l.id === container)?.gameIds ?? [];

const moveCard = (b: Board, id: string, to: string, index: number): Board => {
  const levels = b.levels.map((l) => ({ ...l, gameIds: l.gameIds.filter((g) => g !== id) }));
  const pool = b.pool.filter((g) => g !== id);
  const target = to === 'pool' ? pool : levels.find((l) => l.id === to)?.gameIds;
  if (!target) return b;
  target.splice(Math.max(0, Math.min(index, target.length)), 0, id);
  return { levels, pool };
};

const withIds = (b: Board, container: string, ids: string[]): Board =>
  container === 'pool'
    ? { ...b, pool: ids }
    : { ...b, levels: b.levels.map((l) => (l.id === container ? { ...l, gameIds: ids } : l)) };

const Card = memo(function Card({
  game,
  color,
  onInfo,
}: {
  game: Game;
  color: string;
  onInfo: (id: string) => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: game.id });
  return (
    <div
      ref={setNodeRef}
      className={'card' + (isDragging ? ' ghost' : '')}
      style={{ transform: CSS.Transform.toString(transform), transition, '--c': color } as CSSProperties}
      title={game.title}
      {...attributes}
      {...listeners}
    >
      <img src={game.image} alt={game.title} draggable={false} loading="lazy" decoding="async" />
      <button
        type="button"
        className="info"
        aria-label={`Подробнее: ${game.title}`}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onInfo(game.id);
        }}
      >
        i
      </button>
    </div>
  );
});

function Tier({
  level,
  color,
  games,
  over,
  onRename,
  onInfo,
  onResetName,
}: {
  level: LevelState;
  color: string;
  games: Map<string, Game>;
  over: boolean;
  onRename: (id: string, name: string) => void;
  onInfo: (id: string) => void;
  onResetName: (id: string) => void;
}) {
  const { setNodeRef } = useDroppable({ id: level.id });
  return (
    <section className={'tier' + (over ? ' over' : '')} style={{ '--c': color } as CSSProperties}>
      <div className="tier-head">
        <span className="tier-bar" />
        <input
          className="tier-name"
          value={level.name}
          spellCheck={false}
          aria-label="Название уровня"
          style={{ width: Math.max(level.name.length, 4) + 2 + 'ch' }}
          onChange={(e) => onRename(level.id, e.target.value)}
          onBlur={() => !level.name.trim() && onResetName(level.id)}
        />
        {level.gameIds.length > 0 && <span className="tier-count">{level.gameIds.length}</span>}
      </div>
      <div ref={setNodeRef} className="tier-drop">
        <SortableContext items={level.gameIds} strategy={rectSortingStrategy}>
          {level.gameIds.map((id) => {
            const game = games.get(id);
            return game ? <Card key={id} game={game} color={color} onInfo={onInfo} /> : null;
          })}
        </SortableContext>
        {level.gameIds.length === 0 && <span className="tier-empty">перетащи сюда</span>}
      </div>
    </section>
  );
}

function Pool({
  ids,
  games,
  over,
  onInfo,
}: {
  ids: string[];
  games: Map<string, Game>;
  over: boolean;
  onInfo: (id: string) => void;
}) {
  const { setNodeRef } = useDroppable({ id: 'pool' });
  return (
    <section className={'pool' + (over ? ' over' : '')}>
      <div className="pool-head">
        <span>Пул</span>
        <span className="count">{ids.length}</span>
      </div>
      <div ref={setNodeRef} className="pool-drop">
        <SortableContext items={ids} strategy={rectSortingStrategy}>
          {ids.map((id) => {
            const game = games.get(id);
            return game ? <Card key={id} game={game} color="#7c7cff" onInfo={onInfo} /> : null;
          })}
        </SortableContext>
        {ids.length === 0 && <span className="tier-empty">пул пуст</span>}
      </div>
    </section>
  );
}

function Modal({
  game,
  color,
  levels,
  onMove,
  onClose,
}: {
  game: Game;
  color: string;
  levels: LevelState[];
  onMove: (levelId: string) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="modal" style={{ '--c': color } as CSSProperties} onClick={(e) => e.stopPropagation()}>
        <button type="button" className="modal-x" onClick={onClose} aria-label="Закрыть">
          ✕
        </button>
        <img className="modal-img" src={game.image} alt={game.title} decoding="async" />
        <h2>{game.title}</h2>
        <a className="modal-link" href={game.link} target="_blank" rel="noreferrer">
          Открыть ↗
        </a>
        <div className="modal-move">
          <span>в уровень</span>
          {levels.map((l) => (
            <button
              type="button"
              key={l.id}
              style={{ '--c': colorOf(l.id) } as CSSProperties}
              onClick={() => onMove(l.id)}
            >
              → {l.name || '—'}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [games, setGames] = useState<Game[] | null>(null);
  const [board, setBoard] = useState<Board | null>(null);
  const [error, setError] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [modalId, setModalId] = useState<string | null>(null);
  const [finale, setFinale] = useState(false);

  useEffect(() => {
    loadGames()
      .then((list) => {
        setGames(list);
        setBoard(merge(list, readSaved()));
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (board) localStorage.setItem(KEY, JSON.stringify(board));
  }, [board]);

  const byId = useMemo(() => new Map((games ?? []).map((g) => [g.id, g])), [games]);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const rename = (id: string, name: string) =>
    setBoard((b) => b && { ...b, levels: b.levels.map((l) => (l.id === id ? { ...l, name } : l)) });

  const resetName = (id: string) => {
    const def = DEFAULT_LEVELS.find((l) => l.id === id);
    if (def) rename(id, def.name);
  };

  const onDragStart = ({ active }: DragStartEvent) => {
    setActiveId(String(active.id));
    setHover(null);
  };

  const onDragOver = ({ over }: DragOverEvent) => {
    if (!board) return;
    setHover(over ? containerOf(board, String(over.id)) : null);
  };

  const onDragEnd = ({ active, over }: DragEndEvent) => {
    setActiveId(null);
    setHover(null);
    if (!over) return;
    setBoard((b) => {
      if (!b) return b;
      const id = String(active.id);
      const from = containerOf(b, id);
      const to = containerOf(b, String(over.id));
      if (!from || !to) return b;
      const ids = idsIn(b, to);
      const at = ids.indexOf(id);
      const overIdx = ids.indexOf(String(over.id));
      if (from !== to) return moveCard(b, id, to, overIdx === -1 ? ids.length : overIdx);
      if (overIdx === -1) return moveCard(b, id, to, ids.length - 1);
      if (at < 0 || overIdx < 0 || at === overIdx) return b;
      return withIds(b, from, arrayMove(ids, at, overIdx));
    });
  };

  const reset = () => {
    if (!games || !confirm('Сбросить тир-лист? Все карточки вернутся в пул.')) return;
    localStorage.removeItem(KEY);
    setBoard(merge(games, null));
  };

  const moveFromModal = (levelId: string) => {
    if (!modalId) return;
    setBoard((b) => (b ? moveCard(b, modalId, levelId, idsIn(b, levelId).length) : b));
    setModalId(null);
  };

  if (error) return <div className="status">{error}</div>;
  if (!board || !games) return <div className="status">загрузка…</div>;

  const activeGame = activeId ? byId.get(activeId) : undefined;
  const activeColor = colorOf(containerOf(board, activeId ?? '') ?? '');
  const modalGame = modalId ? byId.get(modalId) : undefined;
  const done = board.pool.length === 0 && games.length > 0;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setHover(null);
      }}
    >
      <main className="app">
        <header className="top">
          <div className="brand">
            <h1>Тир-лист прохождений</h1>
            <p>перетащи карточки в уровни · {games.length} игр</p>
          </div>
          <button type="button" className="reset" onClick={reset}>
            Сброс
          </button>
        </header>
        <div className="pixel-rule" />

        <div className="tiers">
          {board.levels.map((level) => (
            <Tier
              key={level.id}
              level={level}
              color={colorOf(level.id)}
              games={byId}
              over={hover === level.id}
              onRename={rename}
              onInfo={setModalId}
              onResetName={resetName}
            />
          ))}
        </div>

        {done && (
          <button type="button" className="results" onClick={() => setFinale(true)}>
            Итоги года
          </button>
        )}

        <Pool ids={board.pool} games={byId} over={hover === 'pool'} onInfo={setModalId} />
      </main>

      <DragOverlay dropAnimation={null}>
        {activeGame && (
          <div className="card overlay" style={{ '--c': activeColor } as CSSProperties}>
            <img src={activeGame.image} alt="" draggable={false} />
          </div>
        )}
      </DragOverlay>

      {modalGame && (
        <Modal
          game={modalGame}
          color={colorOf(containerOf(board, modalGame.id) ?? '')}
          levels={board.levels}
          onMove={moveFromModal}
          onClose={() => setModalId(null)}
        />
      )}

      {finale && done && <Finale board={board} games={byId} onClose={() => setFinale(false)} />}
    </DndContext>
  );
}
