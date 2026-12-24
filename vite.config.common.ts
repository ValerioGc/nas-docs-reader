import { fileURLToPath, URL } from 'node:url';
import { readdirSync, readFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import vue from '@vitejs/plugin-vue';
import purgecss from '@fullhuman/postcss-purgecss';
import cssnano from 'cssnano';
import defaultPreset from 'cssnano/presets/default';
import combineSelectors from 'postcss-combine-duplicated-selectors';
import type { Plugin, UserConfig } from 'vite';
import {
  frontendBoundary,
  nasPurgeSafelist,
  stripTestIds,
  stripTestIdsNodeTransform,
} from '@valeriogc/nas-base-app/vite';

const { app } = JSON.parse(readFileSync(new URL('./nas-app.json', import.meta.url), 'utf8')) as {
  app: { id: string };
};

const pdfjs = new URL('./node_modules/pdfjs-dist/', import.meta.url);
const { version: pdfjsVersion } = JSON.parse(
  readFileSync(new URL('package.json', pdfjs), 'utf8'),
) as { version: string };

/** Folder of the PDF.js data, named by version because the browser keeps assets for good. */
const pdfjsData = `assets/pdfjs-${pdfjsVersion}/`;

export const commonConfig: UserConfig = {
  plugins: [vue()],
  define: {
    'import.meta.env.VITE_NAS_APP_ID': JSON.stringify(app.id),
    'import.meta.env.VITE_PDFJS_DATA': JSON.stringify(pdfjsData),
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@tests': fileURLToPath(new URL('./src/tests', import.meta.url)),
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: (source, filename) =>
          filename.endsWith('.vue') ? '@use "@/styles/global.scss" as *;\n' + source : source,
      },
    },
  },
};

/** Character maps, fonts and decoders PDF.js asks for only when a document needs them. */
function pdfjsAssets(): Plugin {
  const files = new Map(
    ['cmaps', 'standard_fonts', 'wasm', 'iccs'].flatMap((folder) =>
      readdirSync(new URL(`${folder}/`, pdfjs))
        // It runs the scripts of a document, which the reader leaves out.
        .filter((name) => !/quickjs/i.test(name))
        .map((name) => [`${pdfjsData}${folder}/${name}`, new URL(`${folder}/${name}`, pdfjs)]),
    ),
  );
  return {
    name: 'nas-pdfjs-assets',
    configureServer(server) {
      server.middlewares.use((incoming, outgoing, next) => {
        const file = files.get((incoming.url ?? '').slice(1));
        if (!file) {
          return next();
        }
        outgoing.end(readFileSync(file));
      });
    },
    generateBundle() {
      files.forEach((file, fileName) => {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(file) });
      });
    },
  };
}

function socketProxy(): Plugin {
  return {
    name: 'nas-api-development-proxy',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((incoming, outgoing, next) => {
        if (!incoming.url?.startsWith('/api/')) {
          return next();
        }
        const upstream = request(
          {
            socketPath: process.env.NAS_APP_SOCKET ?? join(tmpdir(), `${app.id}-dev.sock`),
            path: incoming.url,
            method: incoming.method,
            headers: incoming.headers,
          },
          (response) => {
            outgoing.writeHead(response.statusCode ?? 502, response.headers);
            response.pipe(outgoing);
          },
        );
        upstream.on('error', () => {
          if (!outgoing.headersSent) {
            outgoing.writeHead(502, { 'Content-Type': 'application/json' });
          }
          outgoing.end(JSON.stringify({ error: 'Application backend unavailable' }));
        });
        incoming.pipe(upstream);
      });
    },
  };
}

export function frontendConfig(
  command: 'build' | 'serve',
  target: 'axum' | 'tauri' = 'axum',
): UserConfig {
  return {
    ...commonConfig,
    base: './',
    define: { ...commonConfig.define, 'import.meta.env.VITE_APP_MODE': JSON.stringify(target) },
    plugins: [
      frontendBoundary(target),
      pdfjsAssets(),
      vue(
        command === 'build'
          ? { template: { compilerOptions: { nodeTransforms: [stripTestIdsNodeTransform] } } }
          : {},
      ),
      ...(command === 'build' ? [stripTestIds()] : [socketProxy()]),
    ],
    css: {
      ...commonConfig.css,
      ...(command === 'build'
        ? {
            postcss: {
              plugins: [
                combineSelectors({ removeDuplicatedProperties: true }),
                purgecss({
                  content: ['./index.html', './src/**/*.vue', './src/**/*.ts'],
                  safelist: {
                    standard: [
                      // Classes and elements brought by the @valeriogc/nas-base-app components.
                      ...nasPurgeSafelist,
                      // Line breaks of the text PDF.js lays over a page.
                      'br',
                      /^v-/,
                      /^dark/,
                      /^tone_/,
                      /^app_/,
                      /^nas_/,
                      /^icon_/,
                      /^is_/,
                      /^theme_/,
                      /^preview_/,
                      /^no_/,
                      /^has_/,
                    ],
                    greedy: [/data-theme/],
                    // The pages, their text and their links are built by PDF.js.
                    deep: [/^pdfViewer$/, /^textLayer$/, /^annotationLayer$/],
                  },
                  // Bound with a colon in the templates, where they are not recognized.
                  dynamicAttributes: ['aria-current', 'aria-pressed', 'aria-selected'],
                  defaultExtractor: (content) =>
                    content
                      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
                      .match(/[\w-/:]+(?<!:)/g) ?? [],
                }),
                cssnano({ preset: defaultPreset }),
              ],
            },
          }
        : {}),
    },
    build: {
      outDir: `dist/${target}`,
      emptyOutDir: true,
      sourcemap: false,
      // PDF.js alone is larger than the default, and it is loaded with the first document.
      chunkSizeWarningLimit: 600,
    },
    server: {
      host: '127.0.0.1',
      port: 1420,
      strictPort: true,
      watch: { ignored: ['**/backend/target/**', '**/.git/**'] },
    },
  };
}
