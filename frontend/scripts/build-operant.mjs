// Builds Operant as one self-contained page for services/operant.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const target = resolve(root, '../services/operant/public/index.html');

const result = await build({
  root,
  configFile: false,
  logLevel: 'warn',
  plugins: [tailwindcss(), react()],
  build: {
    write: false,
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    rolldownOptions: { input: resolve(root, 'operant.html'), output: { codeSplitting: false } },
  },
});
const { output } = Array.isArray(result) ? result[0] : result;
const script = output.find((file) => file.type === 'chunk')?.code;
const style = output.find((file) => file.fileName.endsWith('.css'))?.source;
if (!script || !style) throw new Error('The build did not produce a script and a style sheet.');

const page = (await readFile(resolve(root, 'operant.html'), 'utf8')).replace(
  /<script.*?<\/script>/s,
  () => `<style>${style}</style><script type="module">${script.replace(/<\/script/gi, '<\\/script')}</script>`,
);
await mkdir(dirname(target), { recursive: true });
await writeFile(target, page);
console.log(`Operant page: ${(page.length / 1e6).toFixed(1)} MB`);