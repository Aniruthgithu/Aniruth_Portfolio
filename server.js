const http = require('http');
const fs = require('fs');
const path = require('path');

const authHandler = require('./api/auth');
const portfolioHandler = require('./api/portfolio');
const uploadHandler = require('./api/upload');
const mediaHandler = require('./api/media');

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = process.cwd();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
};

function enhanceResponse(res) {
  res.status = function status(code) {
    res.statusCode = code;
    return res;
  };
  res.json = function json(obj) {
    if (!res.getHeader('Content-Type')) {
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
    }
    res.end(JSON.stringify(obj));
    return res;
  };
  return res;
}

function resolveStaticPath(pathname) {
  let cleanPath = decodeURIComponent(pathname.split('?')[0]);
  if (cleanPath === '/') cleanPath = '/index.html';
  if (cleanPath === '/admin' || cleanPath === '/admin/') cleanPath = '/admin.html';

  const normalized = path.normalize(cleanPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(ROOT_DIR, normalized);

  if (!fullPath.startsWith(ROOT_DIR)) {
    return null;
  }

  // Block direct access to server internals / SQLite db
  const rel = path.relative(ROOT_DIR, fullPath).replace(/\\/g, '/');
  if (
    rel.startsWith('api/') ||
    rel.startsWith('lib/') ||
    rel.startsWith('.git') ||
    rel === 'server.js' ||
    rel === 'package.json' ||
    rel === 'data/portfolio.db'
  ) {
    return null;
  }

  return fullPath;
}

const server = http.createServer(async (req, res) => {
  enhanceResponse(res);
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/auth') {
    await authHandler(req, res);
    return;
  }

  if (urlPath === '/api/portfolio') {
    await portfolioHandler(req, res);
    return;
  }

  if (urlPath === '/api/upload') {
    await uploadHandler(req, res);
    return;
  }

  if (urlPath === '/api/media') {
    await mediaHandler(req, res);
    return;
  }

  const filePath = resolveStaticPath(req.url || '/');
  if (!filePath) {
    res.statusCode = 403;
    res.end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.statusCode = 404;
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.setHeader('Content-Type', MIME_TYPES[ext] || 'application/octet-stream');
    if (ext === '.json') {
      res.setHeader('Cache-Control', 'no-store');
    }
    fs.createReadStream(filePath).pipe(res);
  });
});

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`Portfolio server running at http://localhost:${PORT}`);
    console.log(`Admin panel available at http://localhost:${PORT}/admin`);
  });
}

module.exports = server;
