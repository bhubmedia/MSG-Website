// Local preview server for the Meridian site. NOT for upload to production.
// Usage (from the site root):  node tools/dev-server.js [port]     ->  http://localhost:8080/
// Mimics the production Apache setup: "/" -> Landing-page.html, branded 404, and CASE-SENSITIVE file names
// (Windows is case-insensitive, Linux hosting is not, so a wrong-case link fails here just like it would live).
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const PORT = +process.argv[2] || 8080;
const TYPES = { '.html':'text/html; charset=utf-8', '.css':'text/css', '.js':'text/javascript', '.json':'application/json',
  '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.png':'image/png', '.webp':'image/webp', '.svg':'image/svg+xml', '.ico':'image/x-icon',
  '.mp4':'video/mp4', '.webm':'video/webm', '.pdf':'application/pdf', '.xml':'application/xml', '.txt':'text/plain; charset=utf-8',
  '.woff2':'font/woff2', '.woff':'font/woff', '.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
const BLOCKED = /^(ig-data|tools|\.git)(\/|$)|^(header\.html|l\.html|meridian-landingpage\.html|meridian-wireframe-design\.html|README\.md|\.htaccess|\.ftpquota)$/;

function exactFile(rel) { // case-sensitive resolve
  let cur = ROOT;
  for (const seg of rel.split('/').filter(Boolean)) {
    if (!fs.readdirSync(cur).includes(seg)) return null;
    cur = path.join(cur, seg);
  }
  return cur;
}
function send404(res) {
  const f = exactFile('404.html');
  res.writeHead(404, { 'Content-Type': TYPES['.html'] });
  res.end(f ? fs.readFileSync(f) : 'Not found');
}
http.createServer((req, res) => {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400); return res.end('Bad request'); }
  let rel = p.replace(/^\/+/, '');
  if (rel === '' || rel.endsWith('/')) rel += 'Landing-page.html';
  if (rel.includes('..') || BLOCKED.test(rel)) return send404(res);
  if (/\.php$/.test(rel)) { res.writeHead(501, {'Content-Type':'text/plain'}); return res.end('PHP is not run by this dev server (instagram-feed.php needs real hosting).'); }
  const file = exactFile(rel);
  if (!file || !fs.statSync(file).isFile()) return send404(res);
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Meridian dev server: http://localhost:${PORT}/`));
