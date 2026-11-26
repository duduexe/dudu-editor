import path from 'node:path';
import {fileURLToPath} from 'node:url';
import react from '@vitejs/plugin-react';
import {defineConfig} from 'vite';
import {apiPlugin} from './server/api';
import {deskPlugin} from './server/desk';

// The editing page: `npm run editor` opens it at http://localhost:5180.
// The project's public/ folder is served as-is, so staticFile() paths work like in renders.
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');

export default defineConfig({
  root: here,
  publicDir: path.join(root, 'public'),
  plugins: [react(), apiPlugin(root), deskPlugin(root)], // deskPlugin: Ask for an editor change (2026-11-13)
  server: {
    port: 5180,
    open: true,
    fs: {allow: [root]},
    watch: {ignored: ['**/public/**', '**/projects/**', '**/exports/**', '**/renders/**', '**/node_modules/**']},
  },
});
