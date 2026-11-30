const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.join(__dirname, 'dist');
if (!fs.existsSync(path.join(root, 'index.html'))) {
  console.error('Brak gotowej aplikacji. Rozpakuj caly ZIP razem z folderem dist.');
  process.exit(1);
}
const mime = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png' };
let port = Number(process.env.PLAYLISTLAB_PORT) || 5173;
const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405); return res.end();
  }
  let file;
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root + path.sep)) throw new Error('Invalid path');
  } catch { res.writeHead(400); return res.end(); }
  fs.stat(file, (error, stat) => {
    if (error || !stat.isFile()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).on('error', () => res.destroy()).pipe(res);
  });
});
server.on('error', (error) => {
  if (error.code === 'EADDRINUSE' && port < 5273) {
    port++; server.listen(port, '127.0.0.1');
  } else { console.error('Nie mozna uruchomic aplikacji:', error.message); process.exit(1); }
});
server.on('listening', () => {
  const url = `http://127.0.0.1:${port}/#/library`;
  console.log(`PlaylistLab AI dziala: ${url}\nPozostaw to okno otwarte podczas korzystania z aplikacji.\nAby zakonczyc, zamknij to okno.`);
  if (process.platform === 'win32' && !process.argv.includes('--no-open')) {
    const browser = spawn('explorer.exe', [url], { detached: true, stdio: 'ignore' });
    browser.on('error', () => console.log('Otworz powyzszy adres w przegladarce.'));
    browser.unref();
  }
});
server.listen(port, '127.0.0.1');
