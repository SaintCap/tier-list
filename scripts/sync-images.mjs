import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const src = 'Картинки вариантов';
const dest = 'public/Картинки вариантов';

if (!existsSync(src)) {
  console.error(`Не найдена папка «${src}» в корне проекта`);
  process.exit(1);
}

mkdirSync(dest, { recursive: true });

let copied = 0;
for (const name of readdirSync(src)) {
  const from = join(src, name);
  if (statSync(from).isFile()) {
    copyFileSync(from, join(dest, name));
    copied++;
  }
}

console.log(`Картинки синхронизированы: ${copied} файлов → ${dest}`);
