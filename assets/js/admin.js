/**
 * Portfolio Admin Studio
 * - Last-character-peek masked password input (shows only each character as typed, then masks)
 * - Cookie-based auth via /api/auth
 * - Full CRUD editor for every portfolio section backed by /api/portfolio
 *   (SQLite locally via server.js, or GitHub Memory on Vercel)
 */

(function () {
  let portfolioData = null;
  let storageInfo = null;
  let activeTab = 'profile';
  let hasUnsavedChanges = false;
  let passwordController = null;

  function initTheme() {
    const lightBtn = document.getElementById('theme-light-btn');
    const darkBtn = document.getElementById('theme-dark-btn');
    const root = document.documentElement;
    const key = 'aniruth-theme-choice';

    function apply(theme, save) {
      root.setAttribute('data-theme', theme);
      root.classList.remove('theme-dark', 'theme-light');
      root.classList.add(theme === 'dark' ? 'theme-dark' : 'theme-light');
      if (lightBtn) lightBtn.setAttribute('aria-pressed', theme === 'light' ? 'true' : 'false');
      if (darkBtn) darkBtn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
      if (save) {
        try { localStorage.setItem(key, theme); } catch {}
      }
    }

    const current = root.getAttribute('data-theme') || 'light';
    apply(current, false);
    if (lightBtn) lightBtn.addEventListener('click', () => apply('light', true));
    if (darkBtn) darkBtn.addEventListener('click', () => apply('dark', true));
  }

  /* ------------------------------------------------------------------------
     Masked Password Input: hides all characters except the one just typed
     ------------------------------------------------------------------------ */
  function createMaskedPasswordInput(inputEl) {
    const MASK_CHAR = '•';
    const REVEAL_MS = 650;

    let realValue = '';
    let lastRendered = '';
    let peekIndex = -1;
    let peekTimer = null;
    let pendingRange = null;

    function buildMaskedString(revealIdx) {
      let out = '';
      for (let i = 0; i < realValue.length; i++) {
        out += i === revealIdx ? realValue[i] : MASK_CHAR;
      }
      return out;
    }

    function render(caretPos, revealIdx) {
      const masked = buildMaskedString(revealIdx);
      inputEl.value = masked;
      lastRendered = masked;
      if (typeof caretPos === 'number') {
        const clamped = Math.max(0, Math.min(caretPos, masked.length));
        try {
          inputEl.setSelectionRange(clamped, clamped);
        } catch {}
      }
    }

    function scheduleHide() {
      if (peekTimer) clearTimeout(peekTimer);
      peekTimer = setTimeout(() => {
        peekIndex = -1;
        const pos = inputEl.selectionStart;
        render(pos, -1);
      }, REVEAL_MS);
    }

    inputEl.addEventListener('beforeinput', () => {
      pendingRange = {
        start: inputEl.selectionStart ?? realValue.length,
        end: inputEl.selectionEnd ?? realValue.length
      };
    });

    inputEl.addEventListener('input', (e) => {
      const rawVal = inputEl.value;
      const inputType = e.inputType || '';

      if (peekTimer) {
        clearTimeout(peekTimer);
        peekTimer = null;
      }

      if (pendingRange && inputType === 'insertText' && typeof e.data === 'string') {
        const { start, end } = pendingRange;
        realValue = realValue.slice(0, start) + e.data + realValue.slice(end);
        const caret = start + e.data.length;
        if (e.data.length === 1) {
          peekIndex = start;
          render(caret, peekIndex);
          scheduleHide();
        } else {
          peekIndex = -1;
          render(caret, -1);
        }
        pendingRange = null;
        return;
      }

      if (pendingRange && inputType === 'deleteContentBackward') {
        const { start, end } = pendingRange;
        if (start !== end) {
          realValue = realValue.slice(0, start) + realValue.slice(end);
          render(start, -1);
        } else if (start > 0) {
          realValue = realValue.slice(0, start - 1) + realValue.slice(start);
          render(start - 1, -1);
        } else {
          render(0, -1);
        }
        peekIndex = -1;
        pendingRange = null;
        return;
      }

      if (pendingRange && inputType === 'deleteContentForward') {
        const { start, end } = pendingRange;
        if (start !== end) {
          realValue = realValue.slice(0, start) + realValue.slice(end);
          render(start, -1);
        } else if (start < realValue.length) {
          realValue = realValue.slice(0, start) + realValue.slice(start + 1);
          render(start, -1);
        } else {
          render(start, -1);
        }
        peekIndex = -1;
        pendingRange = null;
        return;
      }

      // Generic fallback (paste, autofill, mobile IME, etc.)
      let prefix = 0;
      const minLen = Math.min(lastRendered.length, rawVal.length);
      while (prefix < minLen && lastRendered[prefix] === rawVal[prefix]) {
        prefix++;
      }

      let suffix = 0;
      while (
        suffix < lastRendered.length - prefix &&
        suffix < rawVal.length - prefix &&
        lastRendered[lastRendered.length - 1 - suffix] === rawVal[rawVal.length - 1 - suffix]
      ) {
        suffix++;
      }

      const inserted = rawVal.slice(prefix, rawVal.length - suffix);
      realValue = realValue.slice(0, prefix) + inserted + realValue.slice(realValue.length - suffix);

      const caret = prefix + inserted.length;
      if (inserted.length === 1) {
        peekIndex = prefix;
        render(caret, peekIndex);
        scheduleHide();
      } else {
        peekIndex = -1;
        render(caret, -1);
      }
      pendingRange = null;
    });

    inputEl.addEventListener('blur', () => {
      if (peekTimer) {
        clearTimeout(peekTimer);
        peekTimer = null;
      }
      peekIndex = -1;
      render(null, -1);
    });

    return {
      getValue: () => realValue,
      clear: () => {
        if (peekTimer) clearTimeout(peekTimer);
        realValue = '';
        peekIndex = -1;
        render(0, -1);
      }
    };
  }

  /* ------------------------------------------------------------------------
     Helpers
     ------------------------------------------------------------------------ */
  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showStatus(elId, msg, type) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.textContent = msg;
    el.className = `form-status show ${type}`;
  }

  function clearStatus(elId) {
    const el = document.getElementById(elId);
    if (!el) return;
    el.className = 'form-status';
    el.textContent = '';
  }

  function markDirty() {
    hasUnsavedChanges = true;
    const badge = document.getElementById('unsaved-badge');
    if (badge) badge.hidden = false;
  }

  function clearDirty() {
    hasUnsavedChanges = false;
    const badge = document.getElementById('unsaved-badge');
    if (badge) badge.hidden = true;
  }

  function updateStorageBadge(info) {
    storageInfo = info || storageInfo;
    const pill = document.getElementById('storage-status-pill');
    const text = document.getElementById('storage-status-text');
    const banner = document.getElementById('vercel-setup-banner');
    if (!pill || !text || !storageInfo) return;

    text.textContent = storageInfo.message || 'Storage ready';
    pill.classList.toggle('is-warning', !storageInfo.configured);
    if (banner) {
      banner.hidden = storageInfo.configured;
    }
  }

  function moveItem(arr, index, delta) {
    const next = index + delta;
    if (next < 0 || next >= arr.length) return;
    const [item] = arr.splice(index, 1);
    arr.splice(next, 0, item);
    markDirty();
    renderEditor();
  }

  function setNestedValue(obj, pathStr, val) {
    const parts = pathStr.split('.');
    let cur = obj;
    for (let i = 0; i < parts.length - 1; i++) {
      const k = parts[i];
      if (!(k in cur) || cur[k] === null || typeof cur[k] !== 'object') {
        cur[k] = {};
      }
      cur = cur[k];
    }
    cur[parts[parts.length - 1]] = val;
  }

  function splitLines(text) {
    return String(text || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  function splitComma(text) {
    return String(text || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
  }

  /* ------------------------------------------------------------------------
     API Calls
     ------------------------------------------------------------------------ */
  async function checkSession() {
    try {
      const resp = await fetch('/api/auth', { cache: 'no-store' });
      if (!resp.ok) return { authenticated: false };
      return await resp.json();
    } catch {
      return { authenticated: false };
    }
  }

  function mediaFallbackAttr() {
    return `onerror="if(!this.dataset.mf && this.getAttribute('src') && !this.getAttribute('src').startsWith('http')){this.dataset.mf='1';this.src='/api/media?path='+encodeURIComponent(this.getAttribute('src'));}"`;
  }

  async function prepareImageBase64(file) {
    const readAsDataUrl = (f) =>
      new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(f);
      });

    const dataUrl = await readAsDataUrl(file);
    // Keep small files intact (<= 1.5 MB)
    if (file.size <= 1.5 * 1024 * 1024) {
      return { filename: file.name, contentBase64: dataUrl };
    }

    // Resize/compress large photos to stay well under Vercel's 4.5 MB payload cap
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', 0.86);
        resolve({
          filename: file.name.replace(/\.[^.]+$/, '') + '.jpg',
          contentBase64: compressed
        });
      };
      img.onerror = () => resolve({ filename: file.name, contentBase64: dataUrl });
      img.src = dataUrl;
    });
  }

  async function parseJsonResponse(resp, fallbackLabel) {
    const raw = await resp.text();
    try {
      return raw ? JSON.parse(raw) : {};
    } catch {
      if (resp.status === 403 && raw.trim() === 'Forbidden') {
        throw new Error(
          `${fallbackLabel} returned 403 Forbidden. If running locally, restart your server (Ctrl+C, then npm start) so the latest API routes are loaded.`
        );
      }
      throw new Error(`${fallbackLabel} failed (HTTP ${resp.status}): ${raw.slice(0, 140) || 'Invalid server response'}`);
    }
  }

  async function uploadBinaryFile(target, filename, contentBase64, label) {
    const resp = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target, filename, contentBase64 })
    });
    const result = await parseJsonResponse(resp, label);
    if (!resp.ok) {
      if (resp.status === 401) {
        showLoginView();
        showStatus('login-status', 'Session expired. Please sign in again.', 'error');
      }
      throw new Error(result.error || `${label} failed.`);
    }
    return result;
  }

  async function uploadImageFile(file, target) {
    const prepared = await prepareImageBase64(file);
    return uploadBinaryFile(target, prepared.filename, prepared.contentBase64, 'Image upload');
  }

  async function uploadResumeFile(file) {
    if (file.size > 4 * 1024 * 1024) {
      throw new Error('Resume file must be 4 MB or smaller.');
    }
    const contentBase64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read resume file.'));
      reader.readAsDataURL(file);
    });
    return uploadBinaryFile('resume', file.name, contentBase64, 'Resume upload');
  }

  async function uploadMusicFile(file) {
    if (file.size > 4 * 1024 * 1024) {
      throw new Error('Audio file must be 4 MB or smaller.');
    }
    const contentBase64 = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Failed to read audio file.'));
      reader.readAsDataURL(file);
    });
    return uploadBinaryFile('music', file.name, contentBase64, 'Music upload');
  }

  async function loadPortfolioFromApi() {
    const resp = await fetch('/api/portfolio', { cache: 'no-store' });
    const json = await parseJsonResponse(resp, 'Load portfolio');
    if (!resp.ok) {
      throw new Error(json.error || 'Could not load portfolio data from /api/portfolio.');
    }
    portfolioData = json.data || json;
    if (json.storage) updateStorageBadge(json.storage);
    clearDirty();
  }

  async function savePortfolioToApi() {
    clearStatus('admin-save-status');
    const saveBtn = document.getElementById('btn-save-all');
    if (saveBtn) {
      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';
    }

    try {
      if (activeTab === 'raw') {
        const rawArea = document.getElementById('raw-json-input');
        if (rawArea) {
          portfolioData = JSON.parse(rawArea.value);
        }
      }

      const resp = await fetch('/api/portfolio', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: portfolioData })
      });
      const result = await parseJsonResponse(resp, 'Save portfolio');
      if (!resp.ok) {
        if (resp.status === 401) {
          showLoginView();
          showStatus('login-status', 'Session expired. Please sign in again.', 'error');
          return;
        }
        throw new Error(result.error || 'Failed to save changes.');
      }

      if (result.storage) updateStorageBadge(result.storage);
      clearDirty();
      const suffix = result.commitSha
        ? ` Committed to GitHub (${result.commitSha.slice(0, 7)}).`
        : ' Saved to local SQLite & portfolio.json.';
      showStatus('admin-save-status', `All changes saved successfully.${suffix}`, 'success');
    } catch (err) {
      showStatus('admin-save-status', err.message || 'Save failed.', 'error');
    } finally {
      if (saveBtn) {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Changes';
      }
    }
  }

  /* ------------------------------------------------------------------------
     View Switching
     ------------------------------------------------------------------------ */
  function showLoginView() {
    document.getElementById('admin-login-view').hidden = false;
    document.getElementById('admin-dashboard-view').hidden = true;
    const pwEl = document.getElementById('admin-password');
    if (pwEl) pwEl.focus();
  }

  async function showDashboardView() {
    document.getElementById('admin-login-view').hidden = true;
    document.getElementById('admin-dashboard-view').hidden = false;
    try {
      await loadPortfolioFromApi();
      renderEditor();
    } catch (err) {
      showStatus('admin-save-status', err.message, 'error');
    }
  }

  /* ------------------------------------------------------------------------
     Section Renderers
     ------------------------------------------------------------------------ */
  function renderProfileTab() {
    const p = portfolioData.profile;
    return `
      <div class="editor-section-head">
        <div>
          <h2>Profile, Hero &amp; Social Links</h2>
          <p>Manage hero copy, portrait photo, and LinkedIn / GitHub buttons shown across Hero and About.</p>
        </div>
      </div>

      <div class="editor-grid">
        <div class="form-group">
          <label class="form-label">Brand Name</label>
          <input class="form-input" data-bind="profile.brandName" value="${esc(p.brandName)}">
        </div>
        <div class="form-group">
          <label class="form-label">Browser Page Title</label>
          <input class="form-input" data-bind="profile.pageTitle" value="${esc(p.pageTitle)}">
        </div>
        <div class="form-group full-span">
          <label class="form-label">Meta Description</label>
          <input class="form-input" data-bind="profile.metaDescription" value="${esc(p.metaDescription)}">
        </div>
        <div class="form-group full-span">
          <label class="form-label">Hero Badge Pill</label>
          <input class="form-input" data-bind="profile.badge" value="${esc(p.badge)}">
        </div>
        <div class="form-group">
          <label class="form-label">Hero Heading Prefix</label>
          <input class="form-input" data-bind="profile.heroHeadingPrefix" value="${esc(p.heroHeadingPrefix)}">
        </div>
        <div class="form-group">
          <label class="form-label">Hero Heading Accent Name</label>
          <input class="form-input" data-bind="profile.heroHeadingAccent" value="${esc(p.heroHeadingAccent)}">
        </div>
        <div class="form-group full-span">
          <label class="form-label">Hero Heading Suffix</label>
          <input class="form-input" data-bind="profile.heroHeadingSuffix" value="${esc(p.heroHeadingSuffix)}">
        </div>
        <div class="form-group full-span">
          <label class="form-label">Hero Description</label>
          <textarea class="form-input form-textarea" rows="3" data-bind="profile.heroDescription">${esc(p.heroDescription)}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">LinkedIn URL</label>
          <input class="form-input" type="url" data-bind="profile.linkedinUrl" value="${esc(p.linkedinUrl)}">
        </div>
        <div class="form-group">
          <label class="form-label">GitHub URL</label>
          <input class="form-input" type="url" data-bind="profile.githubUrl" value="${esc(p.githubUrl)}">
        </div>
        <div class="form-group full-span">
          <label class="form-label">Portrait Photo</label>
          <div class="portrait-upload-card">
            <img class="portrait-thumb" id="portrait-preview-img" src="${esc(p.photoSrc)}" alt="Portrait preview" ${mediaFallbackAttr()}>
            <div style="flex:1;min-width:200px;">
              <input class="form-input" data-bind="profile.photoSrc" value="${esc(p.photoSrc)}" placeholder="assets/images/photo.jpg">
              <p class="field-hint">Upload an image from your device or enter a path/URL.</p>
            </div>
            <label class="btn btn-surface btn-sm upload-btn">
              <span>Upload Photo</span>
              <input type="file" accept="image/*" id="upload-portrait-input" hidden>
            </label>
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Fallback Monogram</label>
          <input class="form-input" data-bind="profile.photoMonogram" value="${esc(p.photoMonogram)}">
        </div>
        <div class="form-group">
          <label class="form-label">Portrait Role Label</label>
          <input class="form-input" data-bind="profile.photoRoleLabel" value="${esc(p.photoRoleLabel)}">
        </div>
      </div>
    `;
  }

  function renderResumeTab() {
    const p = portfolioData.profile || {};
    const resumeUrl = p.resumeUrl || '';
    const resumeFileName = p.resumeFileName || 'Haris-Aniruth-Resume.pdf';
    const previewHref = resumeUrl
      ? (resumeUrl.startsWith('assets/resume/')
          ? `/api/media?path=${encodeURIComponent(resumeUrl)}&download=1&filename=${encodeURIComponent(resumeFileName)}`
          : resumeUrl)
      : '';

    return `
      <div class="editor-section-head">
        <div>
          <h2>Resume Upload &amp; Download Link</h2>
          <p>Upload a PDF, DOC, or DOCX resume (max 4 MB) for the Hero "Download Resume" button.</p>
        </div>
        <div class="editor-header-actions">
          <label class="btn btn-primary btn-sm upload-btn">
            <span>Upload New Resume</span>
            <input type="file" accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" id="upload-resume-input" hidden>
          </label>
        </div>
      </div>

      <div class="item-card">
        <div class="item-card-head">
          <span class="item-card-title">${resumeUrl ? 'Resume Active' : 'No Resume Uploaded Yet'}</span>
          <div class="item-card-controls">
            ${previewHref ? `<a href="${esc(previewHref)}" download="${esc(resumeFileName)}" target="_blank" rel="noopener noreferrer" class="btn btn-surface btn-sm">Download Current</a>` : ''}
            ${resumeUrl ? `<button type="button" class="btn-danger-ghost" data-action="clear-resume">Clear</button>` : ''}
          </div>
        </div>
        <div class="editor-grid">
          <div class="form-group full-span">
            <label class="form-label">Resume File Path / External URL</label>
            <input class="form-input" data-bind="profile.resumeUrl" placeholder="Upload a file above or paste a URL (e.g. assets/resume/resume.pdf)" value="${esc(resumeUrl)}">
          </div>
          <div class="form-group full-span">
            <label class="form-label">Download Filename (shown when visitors download)</label>
            <input class="form-input" data-bind="profile.resumeFileName" placeholder="Haris-Aniruth-Resume.pdf" value="${esc(resumeFileName)}">
          </div>
        </div>
      </div>
    `;
  }

  function renderMusicTab() {
    const m = portfolioData.music || { enabled: true, autoplay: true, title: 'Midnight Focus (Ambient)', src: '', volume: 35 };
    const autoplayEnabled = m.autoplay !== false;
    const musicSrc = (m.src || '').trim();
    const previewSrc = musicSrc
      ? (musicSrc.startsWith('assets/audio/') ? `/api/media?path=${encodeURIComponent(musicSrc)}` : musicSrc)
      : '';
    return `
      <div class="editor-section-head">
        <div>
          <h2>Background Music Settings</h2>
          <p>Upload an audio file (MP3, WAV, OGG, M4A, AAC, or WebM, max 4 MB), enter a URL, or leave blank to use the built-in ambient synth.</p>
        </div>
        <div class="editor-header-actions">
          <label class="btn btn-primary btn-sm upload-btn">
            <span>Upload Music</span>
            <input type="file" accept=".mp3,.wav,.ogg,.m4a,.aac,.webm,audio/*" id="upload-music-input" hidden>
          </label>
          ${musicSrc ? `<button type="button" class="btn-danger-ghost" data-action="clear-music">Clear Audio</button>` : ''}
        </div>
      </div>

      <div class="editor-grid">
        <div class="form-group full-span">
          <label class="checkbox-row">
            <input type="checkbox" data-bind-bool="music.enabled" ${m.enabled ? 'checked' : ''}>
            <span>Show background music toggle button in site header</span>
          </label>
        </div>
        <div class="form-group full-span">
          <label class="checkbox-row">
            <input type="checkbox" data-bind-bool="music.autoplay" ${autoplayEnabled ? 'checked' : ''}>
            <span>Default Music ON (play automatically when visitors open or reload the site)</span>
          </label>
        </div>
        <div class="form-group">
          <label class="form-label">Track Display Title</label>
          <input class="form-input" data-bind="music.title" value="${esc(m.title)}">
        </div>
        <div class="form-group">
          <label class="form-label">Default Volume (${esc(m.volume)}%)</label>
          <div class="range-row">
            <input type="range" min="0" max="100" data-bind-num="music.volume" value="${esc(m.volume)}">
            <span class="range-val" id="music-volume-val">${esc(m.volume)}%</span>
          </div>
        </div>
        <div class="form-group full-span">
          <label class="form-label">Custom Audio File Path / URL (Optional)</label>
          <div class="portrait-upload-card">
            <div style="flex:1;min-width:200px;">
              <input class="form-input" placeholder="e.g. assets/audio/theme.mp3 or https://..." data-bind="music.src" value="${esc(m.src)}">
              <p class="field-hint">Upload an audio track or paste a path/URL. Leave empty for ambient synth.</p>
            </div>
            <label class="btn btn-surface btn-sm upload-btn">
              <span>Choose File</span>
              <input type="file" accept=".mp3,.wav,.ogg,.m4a,.aac,.webm,audio/*" id="upload-music-inline-input" hidden>
            </label>
          </div>
          ${previewSrc ? `<audio controls preload="metadata" src="${esc(previewSrc)}" style="width:100%;margin-top:10px;"></audio>` : ''}
        </div>
      </div>
    `;
  }

  function renderAboutTab() {
    const a = portfolioData.about;
    const paragraphsHtml = (a.paragraphs || [])
      .map(
        (text, idx) => `
        <div class="item-card">
          <div class="item-card-head">
            <span class="item-card-title">Paragraph ${idx + 1}</span>
            <button type="button" class="btn-danger-ghost" data-action="remove-about-para" data-index="${idx}">Remove</button>
          </div>
          <textarea class="form-input form-textarea" rows="3" data-about-para="${idx}">${esc(text)}</textarea>
        </div>`
      )
      .join('');

    const statsHtml = (a.stats || [])
      .map(
        (st, idx) => `
        <div class="item-card">
          <div class="item-card-head">
            <span class="item-card-title">Stat Card ${idx + 1}</span>
            <button type="button" class="btn-danger-ghost" data-action="remove-about-stat" data-index="${idx}">Remove</button>
          </div>
          <div class="editor-grid">
            <div class="form-group">
              <label class="form-label">Target Number</label>
              <input class="form-input" type="number" data-about-stat="${idx}" data-field="target" value="${esc(st.target)}">
            </div>
            <div class="form-group">
              <label class="form-label">Suffix (e.g. "st Prize", " Days", "+")</label>
              <input class="form-input" data-about-stat="${idx}" data-field="suffix" value="${esc(st.suffix)}">
            </div>
            <div class="form-group">
              <label class="form-label">Prefix (Optional)</label>
              <input class="form-input" data-about-stat="${idx}" data-field="prefix" value="${esc(st.prefix || '')}">
            </div>
            <div class="form-group">
              <label class="form-label">Label</label>
              <input class="form-input" data-about-stat="${idx}" data-field="label" value="${esc(st.label)}">
            </div>
          </div>
        </div>`
      )
      .join('');

    return `
      <div class="editor-section-head">
        <div>
          <h2>About &amp; Technical Skills</h2>
          <p>Edit bio paragraphs, skill chips, and About marquee stat cards.</p>
        </div>
      </div>

      <div class="form-group">
        <label class="form-label">Technical Skills (comma-separated)</label>
        <input class="form-input" id="about-skills-input" value="${esc((a.skills || []).join(', '))}">
      </div>

      <div class="admin-subblock">
        <div class="admin-subblock-head">
          <h3>Bio Paragraphs</h3>
          <button type="button" class="btn btn-surface btn-sm" data-action="add-about-para">+ Add Paragraph</button>
        </div>
        ${paragraphsHtml}
      </div>

      <div class="admin-subblock">
        <div class="admin-subblock-head">
          <h3>About Stat Cards</h3>
          <button type="button" class="btn btn-surface btn-sm" data-action="add-about-stat">+ Add Stat Card</button>
        </div>
        ${statsHtml}
      </div>
    `;
  }

  function renderExperienceTab() {
    const exp = portfolioData.experience;
    const timelineHtml = (exp.timeline || [])
      .map(
        (item, idx) => `
        <div class="item-card">
          <div class="item-card-head">
            <span class="item-card-title">${esc(item.title || `Role ${idx + 1}`)}</span>
            <div class="item-card-controls">
              <button type="button" class="btn-move" data-action="move-exp" data-index="${idx}" data-dir="-1">↑</button>
              <button type="button" class="btn-move" data-action="move-exp" data-index="${idx}" data-dir="1">↓</button>
              <button type="button" class="btn-danger-ghost" data-action="remove-exp" data-index="${idx}">Delete</button>
            </div>
          </div>
          <div class="editor-grid">
            <div class="form-group">
              <label class="form-label">Role / Position Title</label>
              <input class="form-input" data-exp="${idx}" data-field="title" value="${esc(item.title)}">
            </div>
            <div class="form-group">
              <label class="form-label">Date Tag</label>
              <input class="form-input" data-exp="${idx}" data-field="dateTag" value="${esc(item.dateTag)}">
            </div>
            <div class="form-group">
              <label class="form-label">Badge / Category Label</label>
              <input class="form-input" data-exp="${idx}" data-field="label" value="${esc(item.label)}">
            </div>
            <div class="form-group" style="display:flex;align-items:flex-end;">
              <label class="checkbox-row">
                <input type="checkbox" data-exp-bool="${idx}" data-field="isHighlight" ${item.isHighlight ? 'checked' : ''}>
                <span>Highlight Card (Leadership Star)</span>
              </label>
            </div>
            <div class="form-group full-span">
              <label class="form-label">Bullet Points (one per line)</label>
              <textarea class="form-input form-textarea" rows="3" data-exp-bullets="${idx}">${esc((item.bullets || []).join('\n'))}</textarea>
            </div>
          </div>
        </div>`
      )
      .join('');

    return `
      <div class="editor-section-head">
        <div>
          <h2>Experience &amp; Soft Skills</h2>
          <p>Add, reorder, or modify timeline entries and soft skills.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-action="add-exp">+ Add Experience</button>
      </div>

      <div class="form-group" style="margin-bottom: 18px;">
        <label class="form-label">Soft Skills (comma-separated)</label>
        <input class="form-input" id="soft-skills-input" value="${esc((exp.softSkills || []).join(', '))}">
      </div>

      ${timelineHtml}
    `;
  }

  function renderProjectsTab() {
    const projects = portfolioData.projects || [];
    const cardsHtml = projects
      .map((proj, idx) => {
        const m = proj.modal || {};
        return `
          <div class="item-card">
            <div class="item-card-head">
              <span class="item-card-title">${esc(proj.title || `Project ${idx + 1}`)}</span>
              <div class="item-card-controls">
                <button type="button" class="btn-move" data-action="move-proj" data-index="${idx}" data-dir="-1">↑</button>
                <button type="button" class="btn-move" data-action="move-proj" data-index="${idx}" data-dir="1">↓</button>
                <button type="button" class="btn-danger-ghost" data-action="remove-proj" data-index="${idx}">Delete</button>
              </div>
            </div>
            <div class="editor-grid">
              <div class="form-group">
                <label class="form-label">Project Title</label>
                <input class="form-input" data-proj="${idx}" data-field="title" value="${esc(proj.title)}">
              </div>
              <div class="form-group">
                <label class="form-label">Unique ID (for modal)</label>
                <input class="form-input" data-proj="${idx}" data-field="id" value="${esc(proj.id)}">
              </div>
              <div class="form-group">
                <label class="form-label">Year</label>
                <input class="form-input" data-proj="${idx}" data-field="year" value="${esc(proj.year)}">
              </div>
              <div class="form-group">
                <label class="form-label">Event / Context Tag</label>
                <input class="form-input" data-proj="${idx}" data-field="tag" value="${esc(proj.tag)}">
              </div>
              <div class="form-group">
                <label class="form-label">Filter Categories (comma: web, ai, iot)</label>
                <input class="form-input" data-proj-comma="${idx}" data-field="categories" value="${esc((proj.categories || []).join(', '))}">
              </div>
              <div class="form-group">
                <label class="form-label">Card Tech Chips (comma-separated)</label>
                <input class="form-input" data-proj-comma="${idx}" data-field="techChips" value="${esc((proj.techChips || []).join(', '))}">
              </div>
              <div class="form-group full-span">
                <label class="form-label">Card Short Description</label>
                <textarea class="form-input form-textarea" rows="2" data-proj="${idx}" data-field="description">${esc(proj.description)}</textarea>
              </div>
              <div class="form-group full-span">
                <label class="form-label">My Role Summary</label>
                <input class="form-input" data-proj="${idx}" data-field="role" value="${esc(proj.role)}">
              </div>
              <div class="form-group">
                <label class="form-label">Modal Meta Tags (comma-separated)</label>
                <input class="form-input" data-proj-modal-comma="${idx}" data-field="meta" value="${esc((m.meta || []).join(', '))}">
              </div>
              <div class="form-group">
                <label class="form-label">Modal Demo Link URL (Optional)</label>
                <input class="form-input" data-proj-modal-link="${idx}" data-field="url" value="${esc(m.link ? m.link.url : '')}">
              </div>
              <div class="form-group full-span">
                <label class="form-label">Modal Paragraphs (one per line)</label>
                <textarea class="form-input form-textarea" rows="3" data-proj-modal-lines="${idx}" data-field="paragraphs">${esc((m.paragraphs || []).join('\n'))}</textarea>
              </div>
              <div class="form-group full-span">
                <label class="form-label">Modal Bullets (one per line)</label>
                <textarea class="form-input form-textarea" rows="3" data-proj-modal-lines="${idx}" data-field="bullets">${esc((m.bullets || []).join('\n'))}</textarea>
              </div>
              <div class="form-group">
                <label class="form-label">Modal Chips (comma-separated)</label>
                <input class="form-input" data-proj-modal-comma="${idx}" data-field="chips" value="${esc((m.chips || []).join(', '))}">
              </div>
              <div class="form-group">
                <label class="form-label">Modal Closing Quote</label>
                <input class="form-input" data-proj-modal="${idx}" data-field="closing" value="${esc(m.closing || '')}">
              </div>
            </div>
          </div>
        `;
      })
      .join('');

    return `
      <div class="editor-section-head">
        <div>
          <h2>Projects &amp; Modals</h2>
          <p>Add, edit, delete, or reorder selected projects and their detailed modal content.</p>
        </div>
        <button type="button" class="btn btn-primary btn-sm" data-action="add-proj">+ Add Project</button>
      </div>
      ${cardsHtml}
    `;
  }

  function renderAchievementsTab() {
    const ach = portfolioData.achievements;

    const spotlightsHtml = (ach.spotlights || [])
      .map(
        (sp, idx) => `
        <div class="item-card">
          <div class="item-card-head">
            <span class="item-card-title">Spotlight: ${esc(sp.title)}</span>
            <button type="button" class="btn-danger-ghost" data-action="remove-spot" data-index="${idx}">Delete</button>
          </div>
          <div class="editor-grid">
            <div class="form-group">
              <label class="form-label">Title</label>
              <input class="form-input" data-spot="${idx}" data-field="title" value="${esc(sp.title)}">
            </div>
            <div class="form-group">
              <label class="form-label">Date Tag</label>
              <input class="form-input" data-spot="${idx}" data-field="dateTag" value="${esc(sp.dateTag)}">
            </div>
            <div class="form-group">
              <label class="form-label">Label</label>
              <input class="form-input" data-spot="${idx}" data-field="label" value="${esc(sp.label)}">
            </div>
            <div class="form-group">
              <label class="form-label">Icon</label>
              <select class="form-input" data-spot="${idx}" data-field="icon">
                <option value="trophy" ${sp.icon === 'trophy' ? 'selected' : ''}>Trophy</option>
                <option value="award" ${sp.icon === 'award' ? 'selected' : ''}>Award / Medal</option>
              </select>
            </div>
            <div class="form-group full-span">
              <label class="form-label">Description</label>
              <textarea class="form-input form-textarea" rows="3" data-spot="${idx}" data-field="description">${esc(sp.description)}</textarea>
            </div>
          </div>
        </div>`
      )
      .join('');

    const milestonesHtml = (ach.milestones || [])
      .map(
        (ms, idx) => `
        <div class="item-card">
          <div class="item-card-head">
            <span class="item-card-title">${esc(ms.title || `Milestone ${idx + 1}`)}</span>
            <div class="item-card-controls">
              <button type="button" class="btn-move" data-action="move-ms" data-index="${idx}" data-dir="-1">↑</button>
              <button type="button" class="btn-move" data-action="move-ms" data-index="${idx}" data-dir="1">↓</button>
              <button type="button" class="btn-danger-ghost" data-action="remove-ms" data-index="${idx}">Delete</button>
            </div>
          </div>
          <div class="editor-grid">
            <div class="form-group">
              <label class="form-label">Title</label>
              <input class="form-input" data-ms="${idx}" data-field="title" value="${esc(ms.title)}">
            </div>
            <div class="form-group">
              <label class="form-label">Category</label>
              <select class="form-input" data-ms="${idx}" data-field="category">
                <option value="awards" ${ms.category === 'awards' ? 'selected' : ''}>Awards</option>
                <option value="hackathons" ${ms.category === 'hackathons' ? 'selected' : ''}>Hackathons</option>
                <option value="leadership" ${ms.category === 'leadership' ? 'selected' : ''}>Leadership</option>
                <option value="learning" ${ms.category === 'learning' ? 'selected' : ''}>Learning</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">Date</label>
              <input class="form-input" data-ms="${idx}" data-field="date" value="${esc(ms.date)}">
            </div>
            <div class="form-group full-span">
              <label class="form-label">Description</label>
              <textarea class="form-input form-textarea" rows="2" data-ms="${idx}" data-field="description">${esc(ms.description)}</textarea>
            </div>
          </div>
        </div>`
      )
      .join('');

    const certsHtml = (ach.certifications || [])
      .map(
        (c, idx) => `
        <div class="item-card">
          <div class="item-card-head">
            <span class="item-card-title">Certification ${idx + 1}</span>
            <button type="button" class="btn-danger-ghost" data-action="remove-cert" data-index="${idx}">Delete</button>
          </div>
          <div class="editor-grid">
            <div class="form-group">
              <label class="form-label">Title</label>
              <input class="form-input" data-cert="${idx}" data-field="title" value="${esc(c.title)}">
            </div>
            <div class="form-group">
              <label class="form-label">Detail / Issuer</label>
              <input class="form-input" data-cert="${idx}" data-field="detail" value="${esc(c.detail)}">
            </div>
          </div>
        </div>`
      )
      .join('');

    return `
      <div class="editor-section-head">
        <div>
          <h2>Achievements, Milestones &amp; Certifications</h2>
          <p>Update spotlight cards, filterable marquee milestones, and certifications.</p>
        </div>
      </div>

      <div class="admin-subblock" style="margin-top:0;padding-top:0;border-top:none;">
        <div class="admin-subblock-head">
          <h3>Spotlight Cards</h3>
          <button type="button" class="btn btn-surface btn-sm" data-action="add-spot">+ Add Spotlight</button>
        </div>
        ${spotlightsHtml}
      </div>

      <div class="admin-subblock">
        <div class="admin-subblock-head">
          <h3>Milestones &amp; Recognition</h3>
          <button type="button" class="btn btn-primary btn-sm" data-action="add-ms">+ Add Milestone</button>
        </div>
        ${milestonesHtml}
      </div>

      <div class="admin-subblock">
        <div class="admin-subblock-head">
          <h3>Training &amp; Certifications</h3>
          <button type="button" class="btn btn-surface btn-sm" data-action="add-cert">+ Add Certification</button>
        </div>
        ${certsHtml}
      </div>
    `;
  }

  function renderEducationTab() {
    const edu = portfolioData.education;
    return `
      <div class="editor-section-head">
        <div>
          <h2>Education &amp; Focus Areas</h2>
          <p>Update degree details, campus highlights, and focus area chips.</p>
        </div>
      </div>
      <div class="editor-grid">
        <div class="form-group full-span">
          <label class="form-label">Department / Location Label</label>
          <input class="form-input" data-bind="education.label" value="${esc(edu.label)}">
        </div>
        <div class="form-group">
          <label class="form-label">Degree</label>
          <input class="form-input" data-bind="education.degree" value="${esc(edu.degree)}">
        </div>
        <div class="form-group">
          <label class="form-label">Institution</label>
          <input class="form-input" data-bind="education.institution" value="${esc(edu.institution)}">
        </div>
        <div class="form-group full-span">
          <label class="form-label">Activity Bullets (one per line)</label>
          <textarea class="form-input form-textarea" rows="4" id="edu-bullets-input">${esc((edu.bullets || []).join('\n'))}</textarea>
        </div>
        <div class="form-group full-span">
          <label class="form-label">Focus Areas (comma-separated)</label>
          <input class="form-input" id="edu-focus-input" value="${esc((edu.focusAreas || []).join(', '))}">
        </div>
      </div>
    `;
  }

  function renderGalleryTab() {
    const items = portfolioData.gallery || [];
    const cardsHtml = items
      .map(
        (g, idx) => `
        <div class="item-card">
          <div class="item-card-head">
            <span class="item-card-title">${esc(g.caption || `Photo ${idx + 1}`)}</span>
            <div class="item-card-controls">
              <button type="button" class="btn-move" data-action="move-gal" data-index="${idx}" data-dir="-1">↑</button>
              <button type="button" class="btn-move" data-action="move-gal" data-index="${idx}" data-dir="1">↓</button>
              <button type="button" class="btn-danger-ghost" data-action="remove-gal" data-index="${idx}">Delete</button>
            </div>
          </div>
          <div class="gallery-preview-row">
            <img class="gallery-thumb" src="${esc(g.src)}" alt="${esc(g.alt)}" ${mediaFallbackAttr()}>
            <div class="form-group" style="flex:1;min-width:200px;">
              <label class="form-label">Image Path / URL</label>
              <input class="form-input" data-gal="${idx}" data-field="src" value="${esc(g.src)}">
            </div>
            <label class="btn btn-surface btn-sm upload-btn">
              <span>Upload Image</span>
              <input type="file" accept="image/*" data-upload-gal="${idx}" hidden>
            </label>
          </div>
          <div class="editor-grid">
            <div class="form-group">
              <label class="form-label">Tile Caption</label>
              <input class="form-input" data-gal="${idx}" data-field="caption" value="${esc(g.caption)}">
            </div>
            <div class="form-group">
              <label class="form-label">Lightbox Title</label>
              <input class="form-input" data-gal="${idx}" data-field="lightboxTitle" value="${esc(g.lightboxTitle)}">
            </div>
            <div class="form-group full-span">
              <label class="form-label">Lightbox Caption</label>
              <input class="form-input" data-gal="${idx}" data-field="lightboxCaption" value="${esc(g.lightboxCaption)}">
            </div>
            <div class="form-group full-span">
              <label class="form-label">Alt Text (Accessibility)</label>
              <input class="form-input" data-gal="${idx}" data-field="alt" value="${esc(g.alt)}">
            </div>
          </div>
        </div>`
      )
      .join('');

    return `
      <div class="editor-section-head">
        <div>
          <h2>Photo Gallery</h2>
          <p>Upload photos from your device or manage existing gallery tiles, captions, and lightbox details.</p>
        </div>
        <div class="editor-header-actions">
          <label class="btn btn-primary btn-sm upload-btn">
            <span>+ Upload Photo(s)</span>
            <input type="file" accept="image/*" multiple id="upload-gallery-add-input" hidden>
          </label>
          <button type="button" class="btn btn-surface btn-sm" data-action="add-gal">+ Add by URL</button>
        </div>
      </div>
      ${cardsHtml}
    `;
  }

  function renderContactTab() {
    const c = portfolioData.contact;
    return `
      <div class="editor-section-head">
        <div>
          <h2>Contact Details</h2>
          <p>Update your public contact details, GitHub/LinkedIn labels, and form disclaimer.</p>
        </div>
      </div>
      <div class="editor-grid">
        <div class="form-group full-span">
          <label class="form-label">Reach Me Directly Description</label>
          <textarea class="form-input form-textarea" rows="3" data-bind="contact.description">${esc(c.description)}</textarea>
        </div>
        <div class="form-group">
          <label class="form-label">LinkedIn URL</label>
          <input class="form-input" data-bind="contact.linkedinUrl" value="${esc(c.linkedinUrl)}">
        </div>
        <div class="form-group">
          <label class="form-label">LinkedIn Display Label</label>
          <input class="form-input" data-bind="contact.linkedinLabel" value="${esc(c.linkedinLabel)}">
        </div>
        <div class="form-group">
          <label class="form-label">GitHub URL</label>
          <input class="form-input" data-bind="contact.githubUrl" value="${esc(c.githubUrl)}">
        </div>
        <div class="form-group">
          <label class="form-label">GitHub Display Label</label>
          <input class="form-input" data-bind="contact.githubLabel" value="${esc(c.githubLabel)}">
        </div>
        <div class="form-group">
          <label class="form-label">Email (Optional)</label>
          <input class="form-input" type="email" placeholder="you@example.com" data-bind="contact.email" value="${esc(c.email || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Phone (Optional)</label>
          <input class="form-input" type="tel" placeholder="83300370670" data-bind="contact.phone" value="${esc(c.phone || '')}">
        </div>
        <div class="form-group">
          <label class="form-label">Roles</label>
          <input class="form-input" data-bind="contact.roles" value="${esc(c.roles)}">
        </div>
        <div class="form-group">
          <label class="form-label">Position</label>
          <input class="form-input" data-bind="contact.position" value="${esc(c.position)}">
        </div>
        <div class="form-group">
          <label class="form-label">College</label>
          <input class="form-input" data-bind="contact.college" value="${esc(c.college)}">
        </div>
        <div class="form-group">
          <label class="form-label">Location</label>
          <input class="form-input" data-bind="contact.location" value="${esc(c.location)}">
        </div>
        <div class="form-group full-span">
          <label class="form-label">Form Disclaimer</label>
          <input class="form-input" data-bind="contact.disclaimer" value="${esc(c.disclaimer)}">
        </div>
      </div>
    `;
  }

  function renderRawJsonTab() {
    return `
      <div class="editor-section-head">
        <div>
          <h2>Raw Portfolio JSON</h2>
          <p>Inspect or edit the full JSON structure directly before saving.</p>
        </div>
        <button type="button" class="btn btn-surface btn-sm" id="btn-apply-raw">Apply JSON to Visual Editor</button>
      </div>
      <textarea class="form-input form-textarea raw-json-textarea" id="raw-json-input">${esc(JSON.stringify(portfolioData, null, 2))}</textarea>
    `;
  }

  function renderEditor() {
    const pane = document.getElementById('admin-editor-pane');
    if (!pane || !portfolioData) return;

    const renderers = {
      profile: renderProfileTab,
      resume: renderResumeTab,
      music: renderMusicTab,
      about: renderAboutTab,
      experience: renderExperienceTab,
      projects: renderProjectsTab,
      achievements: renderAchievementsTab,
      education: renderEducationTab,
      gallery: renderGalleryTab,
      contact: renderContactTab,
      raw: renderRawJsonTab
    };

    pane.innerHTML = (renderers[activeTab] || renderProfileTab)();
  }

  /* ------------------------------------------------------------------------
     Editor Input Binding & Actions
     ------------------------------------------------------------------------ */
  function bindEditorEvents() {
    const pane = document.getElementById('admin-editor-pane');
    if (!pane) return;

    pane.addEventListener('input', (e) => {
      if (!portfolioData) return;
      const t = e.target;

      if (t.dataset.bind) {
        setNestedValue(portfolioData, t.dataset.bind, t.value);
        markDirty();
      } else if (t.dataset.bindNum) {
        const num = Number(t.value) || 0;
        setNestedValue(portfolioData, t.dataset.bindNum, num);
        if (t.dataset.bindNum === 'music.volume') {
          const valEl = document.getElementById('music-volume-val');
          if (valEl) valEl.textContent = `${num}%`;
        }
        markDirty();
      } else if (t.id === 'about-skills-input') {
        portfolioData.about.skills = splitComma(t.value);
        markDirty();
      } else if (t.dataset.aboutPara !== undefined) {
        portfolioData.about.paragraphs[Number(t.dataset.aboutPara)] = t.value;
        markDirty();
      } else if (t.dataset.aboutStat !== undefined) {
        const idx = Number(t.dataset.aboutStat);
        const field = t.dataset.field;
        portfolioData.about.stats[idx][field] = field === 'target' ? Number(t.value) || 0 : t.value;
        markDirty();
      } else if (t.id === 'soft-skills-input') {
        portfolioData.experience.softSkills = splitComma(t.value);
        markDirty();
      } else if (t.dataset.exp !== undefined) {
        portfolioData.experience.timeline[Number(t.dataset.exp)][t.dataset.field] = t.value;
        markDirty();
      } else if (t.dataset.expBullets !== undefined) {
        portfolioData.experience.timeline[Number(t.dataset.expBullets)].bullets = splitLines(t.value);
        markDirty();
      } else if (t.dataset.proj !== undefined) {
        portfolioData.projects[Number(t.dataset.proj)][t.dataset.field] = t.value;
        markDirty();
      } else if (t.dataset.projComma !== undefined) {
        portfolioData.projects[Number(t.dataset.projComma)][t.dataset.field] = splitComma(t.value);
        markDirty();
      } else if (t.dataset.projModal !== undefined) {
        const p = portfolioData.projects[Number(t.dataset.projModal)];
        p.modal = p.modal || {};
        p.modal[t.dataset.field] = t.value;
        markDirty();
      } else if (t.dataset.projModalComma !== undefined) {
        const p = portfolioData.projects[Number(t.dataset.projModalComma)];
        p.modal = p.modal || {};
        p.modal[t.dataset.field] = splitComma(t.value);
        markDirty();
      } else if (t.dataset.projModalLines !== undefined) {
        const p = portfolioData.projects[Number(t.dataset.projModalLines)];
        p.modal = p.modal || {};
        p.modal[t.dataset.field] = splitLines(t.value);
        markDirty();
      } else if (t.dataset.projModalLink !== undefined) {
        const p = portfolioData.projects[Number(t.dataset.projModalLink)];
        p.modal = p.modal || {};
        const url = t.value.trim();
        p.modal.link = url ? { label: (p.modal.link && p.modal.link.label) || 'Watch Project Demo', url } : null;
        markDirty();
      } else if (t.dataset.spot !== undefined) {
        portfolioData.achievements.spotlights[Number(t.dataset.spot)][t.dataset.field] = t.value;
        markDirty();
      } else if (t.dataset.ms !== undefined) {
        portfolioData.achievements.milestones[Number(t.dataset.ms)][t.dataset.field] = t.value;
        markDirty();
      } else if (t.dataset.cert !== undefined) {
        portfolioData.achievements.certifications[Number(t.dataset.cert)][t.dataset.field] = t.value;
        markDirty();
      } else if (t.id === 'edu-bullets-input') {
        portfolioData.education.bullets = splitLines(t.value);
        markDirty();
      } else if (t.id === 'edu-focus-input') {
        portfolioData.education.focusAreas = splitComma(t.value);
        markDirty();
      } else if (t.dataset.gal !== undefined) {
        const idx = Number(t.dataset.gal);
        portfolioData.gallery[idx][t.dataset.field] = t.value;
        if (t.dataset.field === 'src') {
          const thumb = t.closest('.item-card')?.querySelector('.gallery-thumb');
          if (thumb) thumb.src = t.value;
        }
        markDirty();
      } else if (t.id === 'raw-json-input') {
        markDirty();
      }
    });

    pane.addEventListener('change', async (e) => {
      if (!portfolioData) return;
      const t = e.target;
      if (t.dataset.bindBool) {
        setNestedValue(portfolioData, t.dataset.bindBool, Boolean(t.checked));
        markDirty();
      } else if (t.dataset.expBool !== undefined) {
        portfolioData.experience.timeline[Number(t.dataset.expBool)][t.dataset.field] = Boolean(t.checked);
        markDirty();
      } else if (t.id === 'upload-resume-input' && t.files && t.files[0]) {
        const file = t.files[0];
        try {
          showStatus('admin-save-status', `Uploading ${file.name}...`, 'success');
          const result = await uploadResumeFile(file);
          portfolioData.profile.resumeUrl = result.path;
          const extMatch = (result.path || '').match(/\.(pdf|doc|docx)$/i);
          if (extMatch) {
            const currentBase = (portfolioData.profile.resumeFileName || 'Haris-Aniruth-Resume').replace(/\.(pdf|doc|docx)$/i, '');
            portfolioData.profile.resumeFileName = `${currentBase}.${extMatch[1].toLowerCase()}`;
          }
          markDirty();
          renderEditor();
          await savePortfolioToApi();
        } catch (err) {
          showStatus('admin-save-status', err.message || 'Resume upload failed.', 'error');
        } finally {
          t.value = '';
        }
      } else if ((t.id === 'upload-music-input' || t.id === 'upload-music-inline-input') && t.files && t.files[0]) {
        const file = t.files[0];
        try {
          showStatus('admin-save-status', `Uploading ${file.name}...`, 'success');
          const result = await uploadMusicFile(file);
          if (!portfolioData.music || typeof portfolioData.music !== 'object') {
            portfolioData.music = { enabled: true, title: 'Portfolio Theme', src: '', volume: 45 };
          }
          portfolioData.music.enabled = true;
          portfolioData.music.src = result.path;
          if (!portfolioData.music.title) {
            portfolioData.music.title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Portfolio Theme';
          }
          markDirty();
          renderEditor();
          await savePortfolioToApi();
        } catch (err) {
          showStatus('admin-save-status', err.message || 'Music upload failed.', 'error');
        } finally {
          t.value = '';
        }
      } else if (t.id === 'upload-portrait-input' && t.files && t.files[0]) {
        const file = t.files[0];
        try {
          showStatus('admin-save-status', `Uploading ${file.name}...`, 'success');
          const result = await uploadImageFile(file, 'portrait');
          portfolioData.profile.photoSrc = result.path;
          markDirty();
          renderEditor();
          await savePortfolioToApi();
        } catch (err) {
          showStatus('admin-save-status', err.message || 'Portrait upload failed.', 'error');
        } finally {
          t.value = '';
        }
      } else if (t.dataset.uploadGal !== undefined && t.files && t.files[0]) {
        const idx = Number(t.dataset.uploadGal);
        const file = t.files[0];
        try {
          showStatus('admin-save-status', `Uploading ${file.name}...`, 'success');
          const result = await uploadImageFile(file, 'gallery');
          portfolioData.gallery[idx].src = result.path;
          markDirty();
          renderEditor();
          await savePortfolioToApi();
        } catch (err) {
          showStatus('admin-save-status', err.message || 'Gallery upload failed.', 'error');
        } finally {
          t.value = '';
        }
      } else if (t.id === 'upload-gallery-add-input' && t.files && t.files.length) {
        const files = Array.from(t.files);
        try {
          for (let i = 0; i < files.length; i++) {
            const file = files[i];
            showStatus('admin-save-status', `Uploading ${i + 1} of ${files.length}: ${file.name}...`, 'success');
            const result = await uploadImageFile(file, 'gallery');
            const title = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').trim() || 'Event Photo';
            portfolioData.gallery.unshift({
              src: result.path,
              alt: title,
              caption: title,
              lightboxTitle: title,
              lightboxCaption: title
            });
          }
          markDirty();
          renderEditor();
          await savePortfolioToApi();
        } catch (err) {
          showStatus('admin-save-status', err.message || 'Gallery upload failed.', 'error');
        } finally {
          t.value = '';
        }
      }
    });

    pane.addEventListener('click', (e) => {
      if (!portfolioData) return;
      const btn = e.target.closest('button');
      if (!btn) return;

      if (btn.id === 'btn-apply-raw') {
        try {
          const parsed = JSON.parse(document.getElementById('raw-json-input').value);
          portfolioData = parsed;
          markDirty();
          showStatus('admin-save-status', 'Raw JSON applied to editor. Click Save Changes to persist.', 'success');
        } catch (err) {
          showStatus('admin-save-status', `Invalid JSON: ${err.message}`, 'error');
        }
        return;
      }

      const action = btn.dataset.action;
      const idx = Number(btn.dataset.index);
      const dir = Number(btn.dataset.dir);
      if (!action) return;

      switch (action) {
        case 'add-about-para':
          portfolioData.about.paragraphs.push('New paragraph...');
          break;
        case 'remove-about-para':
          portfolioData.about.paragraphs.splice(idx, 1);
          break;
        case 'add-about-stat':
          portfolioData.about.stats.push({ target: 1, prefix: '', suffix: '+', label: 'New Stat' });
          break;
        case 'remove-about-stat':
          portfolioData.about.stats.splice(idx, 1);
          break;
        case 'add-exp':
          portfolioData.experience.timeline.unshift({
            dateTag: '2026',
            label: 'ROLE · TEAM',
            isHighlight: false,
            title: 'New Experience Title',
            bullets: ['Describe your key contribution here.']
          });
          break;
        case 'remove-exp':
          portfolioData.experience.timeline.splice(idx, 1);
          break;
        case 'move-exp':
          moveItem(portfolioData.experience.timeline, idx, dir);
          return;
        case 'add-proj': {
          const slug = `proj-custom-${Date.now().toString(36)}`;
          portfolioData.projects.unshift({
            id: slug,
            title: 'New Project',
            year: '2026',
            tag: 'Project',
            categories: ['web'],
            description: 'Short description of the project.',
            role: 'Developer',
            techChips: ['Java', 'Web'],
            modal: {
              meta: ['2026', 'Project'],
              subtitle: 'My role: Developer',
              paragraphs: ['Detailed overview of the project.'],
              bullets: ['Key feature or outcome.'],
              link: null,
              chips: ['Java', 'Web'],
              closing: ''
            }
          });
          break;
        }
        case 'remove-proj':
          portfolioData.projects.splice(idx, 1);
          break;
        case 'move-proj':
          moveItem(portfolioData.projects, idx, dir);
          return;
        case 'add-spot':
          portfolioData.achievements.spotlights.push({
            id: `spot-${Date.now().toString(36)}`,
            icon: 'trophy',
            dateTag: '2026',
            label: 'SPOTLIGHT · AWARD',
            title: 'New Spotlight Achievement',
            description: 'Describe this highlight achievement.',
            modal: { meta: ['Spotlight', '2026'], subtitle: '', paragraphs: [], bullets: [], chips: [], closing: '' }
          });
          break;
        case 'remove-spot':
          portfolioData.achievements.spotlights.splice(idx, 1);
          break;
        case 'add-ms':
          portfolioData.achievements.milestones.unshift({
            category: 'awards',
            date: '2026',
            title: 'New Milestone',
            description: 'Short description of this milestone.'
          });
          break;
        case 'remove-ms':
          portfolioData.achievements.milestones.splice(idx, 1);
          break;
        case 'move-ms':
          moveItem(portfolioData.achievements.milestones, idx, dir);
          return;
        case 'add-cert':
          portfolioData.achievements.certifications.push({
            title: 'New Certification',
            detail: 'Organization / Year'
          });
          break;
        case 'remove-cert':
          portfolioData.achievements.certifications.splice(idx, 1);
          break;
        case 'add-gal':
          portfolioData.gallery.push({
            src: 'assets/images/gallery/gallery-03.jpg',
            alt: 'Event photo description',
            caption: 'New Event Photo',
            lightboxTitle: 'New Event Photo',
            lightboxCaption: 'Event photo caption'
          });
          break;
        case 'remove-gal':
          portfolioData.gallery.splice(idx, 1);
          break;
        case 'move-gal':
          moveItem(portfolioData.gallery, idx, dir);
          return;
        case 'clear-resume':
          portfolioData.profile.resumeUrl = '';
          break;
        case 'clear-music':
          if (portfolioData.music) portfolioData.music.src = '';
          break;
        default:
          return;
      }

      markDirty();
      renderEditor();
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap Admin Page
     ------------------------------------------------------------------------ */
  async function initAdmin() {
    initTheme();
    bindEditorEvents();

    const pwInput = document.getElementById('admin-password');
    if (pwInput) {
      passwordController = createMaskedPasswordInput(pwInput);
    }

    const loginForm = document.getElementById('admin-login-form');
    if (loginForm) {
      loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        clearStatus('login-status');
        const password = passwordController ? passwordController.getValue() : '';
        if (!password) {
          showStatus('login-status', 'Please enter your admin password.', 'error');
          return;
        }

        const loginBtn = document.getElementById('admin-login-btn');
        if (loginBtn) {
          loginBtn.disabled = true;
          loginBtn.textContent = 'Verifying...';
        }

        try {
          const resp = await fetch('/api/auth', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ password })
          });
          const result = await parseJsonResponse(resp, 'Sign in');
          if (!resp.ok || !result.authenticated) {
            throw new Error(result.error || 'Invalid password.');
          }
          if (passwordController) passwordController.clear();
          if (result.storage) updateStorageBadge(result.storage);
          await showDashboardView();
        } catch (err) {
          showStatus('login-status', err.message || 'Sign in failed.', 'error');
        } finally {
          if (loginBtn) {
            loginBtn.disabled = false;
            loginBtn.textContent = 'Unlock Admin Dashboard';
          }
        }
      });
    }

    const tabsEl = document.getElementById('admin-tabs');
    if (tabsEl) {
      tabsEl.addEventListener('click', (e) => {
        const tabBtn = e.target.closest('.admin-tab');
        if (!tabBtn) return;

        if (activeTab === 'raw') {
          const rawArea = document.getElementById('raw-json-input');
          if (rawArea) {
            try {
              portfolioData = JSON.parse(rawArea.value);
            } catch {}
          }
        }

        activeTab = tabBtn.dataset.tab;
        tabsEl.querySelectorAll('.admin-tab').forEach((b) => b.classList.toggle('active', b === tabBtn));
        renderEditor();
      });
    }

    document.getElementById('btn-save-all')?.addEventListener('click', savePortfolioToApi);
    document.getElementById('btn-reload-data')?.addEventListener('click', async () => {
      clearStatus('admin-save-status');
      await loadPortfolioFromApi();
      renderEditor();
      showStatus('admin-save-status', 'Reloaded latest data from database.', 'success');
    });

    document.getElementById('btn-download-json')?.addEventListener('click', () => {
      if (!portfolioData) return;
      const blob = new Blob([`${JSON.stringify(portfolioData, null, 2)}\n`], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'portfolio.json';
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('btn-logout')?.addEventListener('click', async () => {
      await fetch('/api/auth', { method: 'DELETE' });
      clearStatus('admin-save-status');
      showLoginView();
    });

    const session = await checkSession();
    if (session.storage) updateStorageBadge(session.storage);
    if (session.authenticated) {
      await showDashboardView();
    } else {
      showLoginView();
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAdmin);
  } else {
    initAdmin();
  }
})();
