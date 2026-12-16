const http = require('http');
const fs = require('fs');
const path = require('path');

const MIME = {
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.gif': 'image/gif', '.webp': 'image/webp',
  '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
  '.mp4': 'video/mp4', '.webm': 'video/webm', '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8', '.json': 'application/json; charset=utf-8'
};
const EMPTY = { museum: 'Музей', baseUrl: '/static/', categories: [], items: [], history: [] };

function createServer(dir) {
  dir = path.resolve(dir);
  const mf = path.join(dir, 'manifest.json');
  return http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,PUT,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    const u = new URL(req.url, 'http://x');
    const json = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };

    if (u.pathname === '/api/manifest') {
      if (req.method === 'GET') {
        try {
          const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
          (m.items || []).forEach((it) => {
            if (/^https?:\/\//i.test(it.src)) return;
            try { const st = fs.statSync(path.join(dir, it.src)); it.size = st.size; it.mtime = st.mtimeMs; } catch {}
          });
          return json(200, m);
        } catch { return json(200, EMPTY); }
      }
      if (req.method === 'PUT') {
        let body = '';
        req.on('data', (c) => (body += c));
        req.on('end', () => {
          try {
            const data = JSON.parse(body);
            fs.writeFileSync(mf + '.tmp', JSON.stringify(data, null, 2));
            fs.renameSync(mf + '.tmp', mf);
            json(200, { ok: true });
          } catch { json(400, { ok: false }); }
        });
        return;
      }
    }

    if (u.pathname === '/api/scan') {
      const out = [];
      (function walk(d) {
        for (const it of fs.readdirSync(d, { withFileTypes: true })) {
          if (it.name.startsWith('.')) continue;
          const p = path.join(d, it.name);
          if (it.isDirectory()) walk(p);
          else if (path.relative(dir, p) !== 'manifest.json' && !it.name.endsWith('.tmp')) out.push(path.relative(dir, p).split(path.sep).join('/'));
        }
      })(dir);
      return json(200, out);
    }

    if (u.pathname.startsWith('/static/')) {
      const file = path.resolve(dir, decodeURIComponent(u.pathname.slice(8)));
      if (!file.startsWith(dir + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      return fs.createReadStream(file).pipe(res);
    }
    res.writeHead(404); res.end('Not found');
  });
}

module.exports = { createServer };
if (require.main === module) {
  const dir = process.argv[2] || './museum', port = +process.argv[3] || 3210;
  createServer(dir).listen(port, () => console.log(`Музей: http://localhost:${port}  (папка ${path.resolve(dir)})`));
}
