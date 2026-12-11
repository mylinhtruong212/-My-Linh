import fs from 'node:fs';
import path from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { build } from 'vite';

const rootDir = path.resolve('.');
const tmpDir = path.join(rootDir, '.tmp-singlefile');
const publicDir = path.join(rootDir, 'public');
const outHtmlPath = path.join(publicDir, 'hanngu-master.html');

async function generateSingleFile() {
  process.env.NODE_ENV = 'production';
  await build({
    configFile: false,
    mode: 'production',
    root: rootDir,
    publicDir: false,
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': rootDir,
      },
    },
    build: {
      outDir: tmpDir,
      emptyOutDir: true,
      cssCodeSplit: false,
      assetsInlineLimit: 100_000_000,
      rollupOptions: {
        output: {
          format: 'iife',
          inlineDynamicImports: true,
        },
      },
    },
  });

  const builtHtmlPath = path.join(tmpDir, 'index.html');
  let html = fs.readFileSync(builtHtmlPath, 'utf8');

  const assetsDir = path.join(tmpDir, 'assets');
  const assetFiles = fs.existsSync(assetsDir) ? fs.readdirSync(assetsDir) : [];

  const cssFiles = assetFiles.filter((f) => f.endsWith('.css'));
  const jsFiles = assetFiles.filter((f) => f.endsWith('.js'));

  const combinedCss = cssFiles
    .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
    .join('\n')
    .replace(/<\/style/gi, '\\3c/style');

  const combinedJs = jsFiles
    .map((f) => fs.readFileSync(path.join(assetsDir, f), 'utf8'))
    .join('\n')
    .replace(/<\/script/gi, '\\x3c/script');

  // Remove external stylesheet link tags and module script tags emitted by Vite
  html = html.replace(/<link[^>]*rel=["']stylesheet["'][^>]*>/gi, '');
  html = html.replace(/<script[^>]*type=["']module["'][^>]*><\/script>/gi, '');
  html = html.replace(/<script[^>]*type=["']module["'][^>]*>[\s\S]*?<\/script>/gi, '');

  // Inline styles in head
  if (combinedCss) {
    html = html.replace('</head>', () => `<style>${combinedCss}</style>\n</head>`);
  }

  // Inline classic IIFE script at end of body so file:// works without CORS module errors
  if (combinedJs) {
    html = html.replace(
      '</body>',
      () => `<script data-standalone="true">\n${combinedJs}\n</script>\n</body>`
    );
  }

  fs.mkdirSync(publicDir, { recursive: true });
  fs.writeFileSync(outHtmlPath, html, 'utf8');
  fs.rmSync(tmpDir, { recursive: true, force: true });

  console.log(`Generated ${outHtmlPath} (${(Buffer.byteLength(html, 'utf8') / 1024).toFixed(1)} KB)`);
}

generateSingleFile().catch((err) => {
  console.error(err);
  process.exit(1);
});
