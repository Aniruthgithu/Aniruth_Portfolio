const path = require('path');
const { isAuthenticated, readJsonBody } = require('./_lib/auth');
const { saveImageFile } = require('./_lib/store');

const MAX_FILE_BYTES = 4 * 1024 * 1024;

function detectImageType(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return 'png';
  }
  if (buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'webp';
  }
  const gifSig = buffer.subarray(0, 6).toString('ascii');
  if (gifSig === 'GIF87a' || gifSig === 'GIF89a') {
    return 'gif';
  }
  return null;
}

function detectResumeType(buffer, filename) {
  if (!buffer || buffer.length < 8) return null;
  if (buffer.subarray(0, 5).toString('ascii') === '%PDF-') {
    return 'pdf';
  }
  if (buffer[0] === 0xd0 && buffer[1] === 0xcf && buffer[2] === 0x11 && buffer[3] === 0xe0) {
    return 'doc';
  }
  const ext = path.extname(String(filename || '')).toLowerCase();
  if (buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04 && ext === '.docx') {
    return 'docx';
  }
  return null;
}

function sanitizeBaseName(filename, fallback = 'photo') {
  const base = path.basename(String(filename || fallback), path.extname(String(filename || '')));
  const cleaned = base.toLowerCase().replace(/[^a-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return cleaned || fallback;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!isAuthenticated(req)) {
    return res.status(401).json({ error: 'Unauthorized. Please sign in as admin.' });
  }

  try {
    const body = await readJsonBody(req);
    const target = body.target === 'portrait' ? 'portrait' : body.target === 'resume' ? 'resume' : 'gallery';
    const rawBase64 = String(body.contentBase64 || '').replace(/^data:[^;]+;base64,/, '');

    if (!rawBase64) {
      return res.status(400).json({ error: 'No file data received.' });
    }

    const buffer = Buffer.from(rawBase64, 'base64');
    if (buffer.length === 0) {
      return res.status(400).json({ error: 'Empty file.' });
    }
    if (buffer.length > MAX_FILE_BYTES) {
      return res.status(413).json({ error: 'File exceeds 4 MB upload limit.' });
    }

    let relPath;
    if (target === 'resume') {
      const ext = detectResumeType(buffer, body.filename);
      if (!ext) {
        return res.status(400).json({ error: 'Unsupported resume format. Please upload PDF, DOC, or DOCX.' });
      }
      relPath = `assets/resume/${sanitizeBaseName(body.filename, 'resume')}-${Date.now().toString(36)}.${ext}`;
    } else {
      const ext = detectImageType(buffer);
      if (!ext) {
        return res.status(400).json({ error: 'Unsupported image format. Please upload JPG, PNG, WebP, or GIF.' });
      }
      relPath =
        target === 'portrait'
          ? `assets/images/photo.${ext}`
          : `assets/images/gallery/${sanitizeBaseName(body.filename, 'photo')}-${Date.now().toString(36)}.${ext}`;
    }

    const result = await saveImageFile(relPath, buffer);
    return res.status(200).json(result);
  } catch (err) {
    const status = err.statusCode || 500;
    return res.status(status).json({ error: err.message || 'File upload failed.' });
  }
};
