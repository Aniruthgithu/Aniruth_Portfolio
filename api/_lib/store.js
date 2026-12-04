const fs = require('fs');
const path = require('path');

const PORTFOLIO_JSON_PATH = path.join(process.cwd(), 'data', 'portfolio.json');
const GITHUB_DATA_FILE = 'data/portfolio.json';

function readBundledJson() {
  const raw = fs.readFileSync(PORTFOLIO_JSON_PATH, 'utf8');
  return JSON.parse(raw);
}

function writeBundledJson(data) {
  fs.mkdirSync(path.dirname(PORTFOLIO_JSON_PATH), { recursive: true });
  fs.writeFileSync(PORTFOLIO_JSON_PATH, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}

function getGitHubConfig() {
  const token = (process.env.GITHUB_TOKEN || '').trim();
  const owner = (process.env.GITHUB_OWNER || process.env.VERCEL_GIT_REPO_OWNER || 'shernika06-ux').trim();
  const repo = (process.env.GITHUB_REPO || process.env.VERCEL_GIT_REPO_SLUG || 'h_portfolio').trim();
  const branch = (process.env.GITHUB_BRANCH || process.env.VERCEL_GIT_COMMIT_REF || 'main').trim();
  return {
    token,
    owner,
    repo,
    branch,
    configured: Boolean(token && owner && repo)
  };
}

function getStorageStatus() {
  const isVercel = process.env.VERCEL === '1';
  const gh = getGitHubConfig();

  if (gh.configured) {
    return {
      mode: 'github-memory',
      configured: true,
      repo: `${gh.owner}/${gh.repo}@${gh.branch}`,
      message: `Connected to GitHub Memory (${gh.owner}/${gh.repo} · ${gh.branch})`
    };
  }

  if (!isVercel) {
    return {
      mode: 'sqlite-local',
      configured: true,
      repo: null,
      message: 'Local SQLite database (data/portfolio.db) + JSON sync'
    };
  }

  return {
    mode: 'github-memory-unconfigured',
    configured: false,
    repo: `${gh.owner}/${gh.repo}@${gh.branch}`,
    message: 'Set GITHUB_TOKEN in Vercel Environment Variables to enable persistent GitHub Memory saves.'
  };
}

async function fetchGitHubPath(gh, filePath) {
  const url = `https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/contents/${filePath}?ref=${encodeURIComponent(gh.branch)}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'h-portfolio-admin'
  };
  if (gh.token) {
    headers.Authorization = `Bearer ${gh.token}`;
  }
  const resp = await fetch(url, { headers, cache: 'no-store' });
  if (!resp.ok) {
    throw new Error(`GitHub read failed (${resp.status})`);
  }
  const json = await resp.json();
  return {
    buffer: Buffer.from(json.content || '', 'base64'),
    sha: json.sha
  };
}

async function fetchGitHubFile(gh) {
  const result = await fetchGitHubPath(gh, GITHUB_DATA_FILE);
  return {
    data: JSON.parse(result.buffer.toString('utf8')),
    sha: result.sha
  };
}

async function commitGitHubPath(gh, filePath, encodedContent, message) {
  let sha;
  try {
    const existing = await fetchGitHubPath(gh, filePath);
    sha = existing.sha;
  } catch (err) {
    if (!String(err.message).includes('404')) {
      throw err;
    }
  }

  const url = `https://api.github.com/repos/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/contents/${filePath}`;
  const resp = await fetch(url, {
    method: 'PUT',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${gh.token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'h-portfolio-admin'
    },
    body: JSON.stringify({
      message: message || 'chore(portfolio): update content via Admin Panel',
      content: encodedContent,
      branch: gh.branch,
      ...(sha ? { sha } : {})
    })
  });

  if (!resp.ok) {
    const detail = await resp.text();
    throw new Error(`GitHub write failed (${resp.status}): ${detail.slice(0, 220)}`);
  }

  const result = await resp.json();
  return {
    commitSha: result.commit && result.commit.sha ? result.commit.sha : null,
    updatedAt: new Date().toISOString()
  };
}

async function commitGitHubFile(gh, data, message) {
  const encodedContent = Buffer.from(`${JSON.stringify(data, null, 2)}\n`, 'utf8').toString('base64');
  return commitGitHubPath(gh, GITHUB_DATA_FILE, encodedContent, message);
}

function validatePortfolioData(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return 'Portfolio payload must be a JSON object.';
  }
  const requiredSections = [
    'profile',
    'music',
    'about',
    'experience',
    'projects',
    'achievements',
    'education',
    'gallery',
    'contact'
  ];
  for (const key of requiredSections) {
    if (!(key in data)) {
      return `Missing required section: ${key}`;
    }
  }
  if (!Array.isArray(data.projects) || !Array.isArray(data.gallery)) {
    return 'Projects and gallery must be arrays.';
  }
  return null;
}

async function loadPortfolio() {
  const storage = getStorageStatus();
  const gh = getGitHubConfig();
  const bundled = readBundledJson();

  if (gh.configured) {
    try {
      const ghFile = await fetchGitHubFile(gh);
      return {
        data: ghFile.data,
        storage,
        source: 'github-memory'
      };
    } catch {
      return {
        data: bundled,
        storage,
        source: 'bundled-fallback'
      };
    }
  }

  if (process.env.VERCEL !== '1') {
    try {
      const { readPortfolioFromSqlite } = require('../../lib/sqlite-store');
      const sqliteResult = readPortfolioFromSqlite(bundled);
      if (sqliteResult && sqliteResult.data) {
        return {
          data: sqliteResult.data,
          updatedAt: sqliteResult.updatedAt,
          storage,
          source: 'sqlite-local'
        };
      }
    } catch {
      // Fallback to bundled JSON if sqlite is unavailable
    }
  }

  return {
    data: bundled,
    storage,
    source: 'bundled-json'
  };
}

async function savePortfolio(data) {
  const validationError = validatePortfolioData(data);
  if (validationError) {
    const err = new Error(validationError);
    err.statusCode = 400;
    throw err;
  }

  const gh = getGitHubConfig();
  const storage = getStorageStatus();

  if (gh.configured) {
    const ghResult = await commitGitHubFile(gh, data);
    if (process.env.VERCEL !== '1') {
      try {
        writeBundledJson(data);
        const { writePortfolioToSqlite } = require('../../lib/sqlite-store');
        writePortfolioToSqlite(data);
      } catch {
        // Optional local mirror
      }
    }
    return {
      ok: true,
      storage,
      ...ghResult
    };
  }

  if (process.env.VERCEL === '1') {
    const err = new Error(
      'GitHub Memory is not configured. Add GITHUB_TOKEN in Vercel Project Settings -> Environment Variables.'
    );
    err.statusCode = 503;
    throw err;
  }

  const { writePortfolioToSqlite } = require('../../lib/sqlite-store');
  const sqliteResult = writePortfolioToSqlite(data);
  writeBundledJson(data);

  return {
    ok: true,
    storage,
    updatedAt: sqliteResult.updatedAt
  };
}

async function saveImageFile(relPath, buffer, commitMessage) {
  const gh = getGitHubConfig();
  const storage = getStorageStatus();

  if (gh.configured) {
    const ghResult = await commitGitHubPath(
      gh,
      relPath,
      buffer.toString('base64'),
      commitMessage || `chore(portfolio): upload ${relPath}`
    );
    if (process.env.VERCEL !== '1') {
      const localPath = path.join(process.cwd(), relPath);
      fs.mkdirSync(path.dirname(localPath), { recursive: true });
      fs.writeFileSync(localPath, buffer);
    }
    return {
      ok: true,
      path: relPath,
      storage,
      ...ghResult
    };
  }

  if (process.env.VERCEL === '1') {
    const err = new Error(
      'GitHub Memory is not configured. Add GITHUB_TOKEN in Vercel Project Settings -> Environment Variables.'
    );
    err.statusCode = 503;
    throw err;
  }

  const localPath = path.join(process.cwd(), relPath);
  fs.mkdirSync(path.dirname(localPath), { recursive: true });
  fs.writeFileSync(localPath, buffer);
  return {
    ok: true,
    path: relPath,
    storage,
    updatedAt: new Date().toISOString()
  };
}

async function loadMediaFile(relPath) {
  const localPath = path.join(process.cwd(), relPath);
  if (fs.existsSync(localPath)) {
    return fs.readFileSync(localPath);
  }
  const gh = getGitHubConfig();
  if (gh.configured || process.env.VERCEL === '1') {
    const result = await fetchGitHubPath(gh, relPath);
    return result.buffer;
  }
  return null;
}

module.exports = {
  loadPortfolio,
  savePortfolio,
  saveImageFile,
  loadMediaFile,
  getStorageStatus
};
