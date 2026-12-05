import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const root = new URL('../', import.meta.url);
const output = new URL('dist/omnia-demo/', root);
const seed = new URL('lib/seed-content.json', root);
const snapshot = JSON.parse(await readFile(seed, 'utf8'));
snapshot.events = snapshot.events.filter(event => event.publicationStatus === 'published');
await mkdir(output, { recursive: true });
await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: { app: 'demo/main.tsx' },
  bundle: true,
  minify: true,
  format: 'esm',
  outdir: fileURLToPath(output),
  legalComments: 'linked',
  conditions: ['style'],
  plugins: [{
    name: 'public-snapshot',
    setup(builder) {
      builder.onLoad({ filter: /seed-content\.json$/ }, ({ path }) => {
        if (path !== fileURLToPath(seed)) return;
        return { contents: JSON.stringify(snapshot), loader: 'json' };
      });
    },
  }],
  loader: { '.png': 'file', '.svg': 'file' },
  define: { 'process.env.NODE_ENV': '"production"' },
});
await copyFile(new URL('demo/index.html', root), new URL('index.html', output));
await copyFile(new URL('public/favicon.svg', root), new URL('favicon.svg', output));
await copyFile(new URL('vendor/shadcn-tailwind-4.13.0.LICENSE.md', root), new URL('SHADCN-LICENSE.md', output));
await copyFile(new URL('node_modules/leaflet/LICENSE', root), new URL('LEAFLET-LICENSE', output));
await writeFile(new URL('.nojekyll', output), '');
