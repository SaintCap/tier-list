# Тир-лист прохождений

Одностраничное приложение: 5 уровней, пул карточек, drag & drop, модалка с игрой, автосохранение прогресса в `localStorage` и финальный экран «Итоги года». Данные берутся из `Список вариантов.xlsx`, картинки — из `Картинки вариантов/`. Бэкенда нет.

## Стек

- Vite + React + TypeScript
- `xlsx` (SheetJS, mini-сборка) — парсинг Excel в браузере
- `@dnd-kit/core` + `@dnd-kit/sortable` — drag & drop (мышь и тач)
- Один глобальный `styles.css`, без UI-китов

## Локальный запуск

Требования: Node.js **22.12+** (проверено на 22.23.5) и npm.

```powershell
npm install
```

```powershell
npm run dev
```

Откройте http://localhost:5173.

Production-сборка и её локальный просмотр:

```powershell
npm run build
```

```powershell
npm run preview
```

`vite preview` поднимет собранный `dist` на http://localhost:4173.

`predev` и `prebuild` автоматически копируют `Картинки вариантов` в `public/Картинки вариантов` (папка в `public` не хранится в git). Поэтому после изменения картинок достаточно перезапустить `npm run dev` или пересобрать проект.

## Данные

- `Список вариантов.xlsx` в корне, лист с колонками **Название**, **Ссылка**, **Картинка**.
- В колонке «Картинка» важен только **имя файла** (например, `Pathologic_3.jpeg`); абсолютный путь из Excel игнорируется.
- Файл картинки кладётся в `Картинки вариантов/`. Путь на сайте: `./Картинки вариантов/<имя файла>`.
- После правки Excel запустите `npm run dev` (перезапуск синка картинок) либо `npm run build`.

Прогресс хранится в `localStorage` под ключом `tierlist.v1`. При старте сохранённые позиции существующих игр сохраняются, новые игры из Excel попадают в пул. Кнопка «Сброс» удаляет сохранение (с подтверждением).

## Публикация на Render.com

Нужен GitHub-репозиторий с проектом (включительно с `Список вариантов.xlsx` и `Картинки вариантов/`).

### Шаг 1. Загрузить проект на GitHub

```powershell
git init
```

```powershell
git add .
```

```powershell
git commit -m "Tier list app"
```

```powershell
git branch -M main
```

```powershell
git remote add origin https://github.com/<ваш-логин>/<ваш-репозиторий>.git
```

```powershell
git push -u origin main
```

### Шаг 2. Создать сервис на Render

**Вариант А — Blueprint (рекомендуется).** В репозитории уже есть `render.yaml`:

1. Render Dashboard → **New** → **Blueprint**.
2. Подключите GitHub и выберите репозиторий.
3. Нажмите **Apply**. Render создаст Static Site с командами из `render.yaml`.

**Вариант Б — вручную.**

1. Render Dashboard → **New** → **Static Site**.
2. Подключите репозиторий, ветка `main`.
3. **Build Command**: `npm ci && npm run build`
4. **Publish Directory**: `dist`
5. **Create Static Site**. Версию Node Render возьмёт из `.node-version` (22.23.5).

После сборки сайт будет доступен по адресу вида `https://<имя>.onrender.com`.

### Что учитывает конфигурация

- `render.yaml`: тип `static`, сборка `npm ci && npm run build`, публикация `./dist`.
- `.node-version`: Node 22.23.5 (при недоступности на Render замените на любую версию ≥ 22.12).
- `vite.config.ts` использует `base: './'`, поэтому собранные ассеты и картинки работают и в корне домена, и в подкаталоге.
- SPA-роутера нет — rewrite-правила на `index.html` не нужны.
- `public/Картинки вариантов` генерируется на этапе сборки (`prebuild`), в git не коммитится; исходная папка `Картинки вариантов/` — в репозитории.
- Каждый `git push` в `main` пересобирает и публикует сайт автоматически.

## Скрипты

| Команда | Что делает |
| --- | --- |
| `npm run dev` | Дев-сервер Vite + синк картинок |
| `npm run build` | Типчек, синк картинок и production-сборка в `dist` |
| `npm run preview` | Локальный просмотр `dist` |
| `npm run sync:images` | Только синхронизация картинок в `public` (ручной запуск не обязателен) |

## Структура

```
├─ Список вариантов.xlsx      # данные
├─ Картинки вариантов/        # обложки (источник)
├─ public/                    # генерируется: картинки для dev/build
├─ scripts/sync-images.mjs    # копирование картинок в public
├─ src/
│  ├─ App.tsx                 # доска, DnD, localStorage, модалка
│  ├─ Finale.tsx              # экран «Итоги года»
│  ├─ data.ts                 # xlsx → Game[], уровни, цвета
│  └─ styles.css
├─ render.yaml                # Render Blueprint
├─ .node-version
└─ .gitignore
```

## Замечания

- Excel читается только из файла, лежащего в репозитории; внешних запросов к данным нет.
- `npm audit` может показывать advisories для `xlsx` 0.18.5 (последняя версия в npm). Здесь он парсит доверенный локальный файл, поэтому риск ограничен.
