// Uses the selected Firebird checkout's own Vite/Svelte dependencies and config.
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const themeRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const appRoot = resolve(process.env.FIREBIRD_ROOT || join(themeRoot, '..', 'firebird'));
const require = createRequire(join(appRoot, 'package.json'));
const { createServer } = await import(pathToFileURL(require.resolve('vite')).href);
const html = `<!doctype html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Firebird Legacy Ember preview</title></head>
<body><div id="app"></div><script>
const reportError = error => { document.title = 'theme-error:' + JSON.stringify({caseId: new URLSearchParams(location.search).get('case'), error: String(error)}); };
window.addEventListener('error', e => reportError(e.message));
window.addEventListener('unhandledrejection', e => reportError(e.reason));
</script><script type="module">
import { mount } from 'svelte';
import Preview from '/@fs/${themeRoot}/scripts/Preview.svelte';
import '/src/app.css';
mount(Preview, { target: document.getElementById('app') });
</script></body></html>`;

const assets = new Map([
  ['/__ember/theme.css', ['theme.css', 'text/css']],
  ['/__ember/theme.js', ['theme.js', 'text/javascript']],
  ['/__ember/manifest.json', ['manifest.json', 'application/json']],
  ['/__ember/README.md', ['README.md', 'text/plain']],
]);
const server = await createServer({
  root: appRoot,
  server: {
    host: '127.0.0.1', port: Number(process.env.PORT || 5194), strictPort: true, open: false,
    fs: { allow: [appRoot, themeRoot] },
  },
  plugins: [{
    name: 'ember-component-preview',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = new URL(req.url, 'http://localhost');
        try {
          const asset = assets.get(url.pathname);
          if (asset) {
            res.setHeader('Content-Type', asset[1]);
            res.setHeader('Cache-Control', 'no-store');
            res.end(await readFile(join(themeRoot, asset[0])));
          } else if (url.pathname === '/__ember') {
            res.setHeader('Content-Type', 'text/html');
            res.end(await server.transformIndexHtml(url.pathname, html));
          } else next();
        } catch (error) { next(error); }
      });
    },
  }],
});
await server.listen();
console.log(`Firebird checkout: ${appRoot}`);
console.log(`Theme preview: http://127.0.0.1:${server.config.server.port}/__ember`);
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, async () => { await server.close(); process.exit(0); });
}
