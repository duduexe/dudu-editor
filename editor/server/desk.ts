// "Ask the developer" desk. Off in this version: the page asks /api/desk/status and hides or greys the tab.
// Requests about the editor itself can go to the project's GitHub page (Issues) instead.
import type {Plugin} from 'vite';

export type EngineerItem = {id: string; text: string; pictures: string[]; project?: string; created: string; status: 'draft' | 'sent' | 'removed'; sent?: string};

const json = (res: import('node:http').ServerResponse, code: number, body: unknown) => {
  res.statusCode = code;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(body));
};

export const deskPlugin = (_root: string): Plugin => ({
  name: 'editor-desk-off',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = (req.url ?? '').split('?')[0];
      if (url === '/api/desk/status') return json(res, 200, {on: false});
      if (url === '/api/desk/engineer') return req.method === 'GET' ? json(res, 200, []) : json(res, 400, {error: 'Not set up in this version.'});
      next();
    });
  },
});
