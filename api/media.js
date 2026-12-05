const path = require('path');
const { loadMediaFile } = require('./_lib/store');

const SAFE_MEDIA_PATH =
  /^(?:assets\/images\/(?:gallery\/)?[a-zA-Z0-9._-]+\.(?:jpg|jpeg|png|webp|gif)|assets\/resume\/[a-zA-Z0-9._-]+\.(?:pdf|doc|docx)|assets\/audio\/[a-zA-Z0-9._-]+\.(?:mp3|wav|ogg|m4a|aac|webm))$/;

const CONTENT_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.pdf': 'application/pdf',
  '.doc': 'application/msword',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.webm': 'audio/webm'
};

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const urlObj = new URL(req.url, 'http://localhost');
    const relPath = (urlObj.searchParams.get('path') || '').replace(/^\/+/, '');
    if (!SAFE_MEDIA_PATH.test(relPath)) {
      return res.status(400).json({ error: 'Invalid media path.' });
    }

    const buffer = await loadMediaFile(relPath);
    if (!buffer) {
      return res.status(404).end('Not Found');
    }

    const ext = path.extname(relPath).toLowerCase();
    const wantDownload = urlObj.searchParams.get('download') === '1';
    const requestedName = path.basename(urlObj.searchParams.get('filename') || path.basename(relPath));
    const safeDownloadName = requestedName.replace(/[^a-zA-Z0-9._-]/g, '_') || path.basename(relPath);

    res.statusCode = 200;
    res.setHeader('Content-Type', CONTENT_TYPES[ext] || 'application/octet-stream');
    if (wantDownload) {
      res.setHeader('Content-Disposition', `attachment; filename="${safeDownloadName}"`);
      res.setHeader('Cache-Control', 'no-store');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=60');
    }
    res.end(buffer);
  } catch {
    res.statusCode = 404;
    res.end('Not Found');
  }
};
