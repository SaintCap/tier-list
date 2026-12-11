import sheetUrl from '../Список вариантов.xlsx?url';

export type Game = { id: string; title: string; link: string; image: string };
export type LevelState = { id: string; name: string; gameIds: string[] };
export type Board = { levels: LevelState[]; pool: string[] };

export const DEFAULT_LEVELS = [
  { id: 'tier-1', name: 'Волосы', color: '#ff3d81' },
  { id: 'tier-2', name: 'Лицо', color: '#00e5ff' },
  { id: 'tier-3', name: 'Сиси', color: '#b967ff' },
  { id: 'tier-4', name: 'Попа', color: '#39ff14' },
  { id: 'tier-5', name: 'Ножки', color: '#ffb800' },
] as const;

const LEVEL_COLORS: Record<string, string> = Object.fromEntries(
  DEFAULT_LEVELS.map((l) => [l.id, l.color]),
);

export const colorOf = (id: string) => LEVEL_COLORS[id] ?? '#7c7cff';

const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
};

export async function loadGames(): Promise<Game[]> {
  const [{ default: XLSX }, res] = await Promise.all([
    import('xlsx/dist/xlsx.mini.min.js'),
    fetch(sheetUrl),
  ]);
  if (!res.ok) throw new Error('Не удалось загрузить Excel');
  const wb = XLSX.read(await res.arrayBuffer());
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[wb.SheetNames[0]], {
    defval: '',
  });
  return rows
    .map((r) => {
      const title = String(r['Название'] ?? '').trim();
      const link = String(r['Ссылка'] ?? '').trim();
      const file = String(r['Картинка'] ?? '').split(/[\\/]/).pop()?.trim();
      return {
        id: hash(title + '|' + link),
        title,
        link,
        image: './Картинки вариантов/' + encodeURIComponent(file || title + '.jpg'),
      };
    })
    .filter((g) => g.title);
}
