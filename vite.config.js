import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import { parseContent, renderPage } from './src/content.js';

const file = name => new URL(`./content/${name}`, import.meta.url);
const load = () => parseContent(readFileSync(file('cv.md'), 'utf8'), readFileSync(file('site.md'), 'utf8'));

// content/*.md is the only source of text. It is read here and handed to the page as `virtual:content`.
const content = {
  name: 'markdown-content',
  resolveId: id => (id === 'virtual:content' ? '\0content' : null),
  load(id) {
    if (id !== '\0content') return null;
    const { cv, labels } = load();
    return `export const cv = ${JSON.stringify(cv)}; export const labels = ${JSON.stringify(labels)};`;
  },
  transformIndexHtml: { order: 'pre', handler: html => { const { cv, labels } = load(); return renderPage(html, cv, labels); } },
  configureServer(server) {
    server.watcher.add(['content/cv.md', 'content/site.md']);
    server.watcher.on('change', path => {
      if (!/content[\\/](cv|site)\.md$/.test(path)) return;
      const m = server.moduleGraph.getModuleById('\0content');
      if (m) server.moduleGraph.invalidateModule(m);
      server.ws.send({ type: 'full-reload' });
    });
  },
};

export default defineConfig({ base: './', plugins: [content], build: { chunkSizeWarningLimit: 900 } });
