/**
 * Haris Aniruth — Portfolio Website Scripts
 * Features:
 * - Intro splash screen with typewriter animation, theme sync, and sessionStorage guard
 * - Site-wide animated blue bubble background with throttled desktop mouse parallax
 * - Scroll reveal pop-ups, animated timeline line, and stat number counters
 * - Project and Achievement filter chips & dual-track milestone marquee
 * - Accessible centered detail modal with focus trap and scroll lock
 * - Theme switcher (Light / Dark) with system preference detection and localStorage persistence
 * - Hire Me scroll + focus and Contact Form clipboard copy + LinkedIn handoff
 */

async function bootstrapPortfolio() {
  initIntroSplash();
  initThemeSwitcher();
  initBubbleBackground();
  initDetailModal();
  initHireMeButton();
  initResumeButton();
  initContactForm();
  initNavScrollSpy();

  const data = await fetchPortfolioDataWithTimeout(1200);
  if (data) {
    applyPortfolioData(data);
  }

  initMusicPlayer(data && data.music ? data.music : null);
  initStatsMarquee();
  initScrollReveal();
  initStatCounters();
  initProjectFilters();
  initAchievementFilters();
  initPhotoHandler();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrapPortfolio);
} else {
  bootstrapPortfolio();
}

/* ==========================================================================
   0. Intro Splash Screen
   ========================================================================== */
function initIntroSplash() {
  const root = document.documentElement;
  const splash = document.getElementById('intro-splash');
  const typedEl = document.getElementById('splash-typed');
  const splashKey = 'aniruth-splash-shown';

  if (!splash || !typedEl) {
    root.classList.remove('splash-active', 'splash-scroll-lock');
    root.classList.add('home-revealed');
    return;
  }

  let alreadyShown = false;
  try {
    alreadyShown = sessionStorage.getItem(splashKey) === 'true';
  } catch (e) { }

  if (alreadyShown || !root.classList.contains('splash-active')) {
    splash.remove();
    root.classList.remove('splash-active', 'splash-scroll-lock');
    root.classList.add('home-revealed');
    return;
  }

  try {
    sessionStorage.setItem(splashKey, 'true');
  } catch (e) { }

  const fullText = 'Welcome to the portfolio of Haris Aniruth';
  const prefersReducedMotion =
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let cleanedUp = false;
  function cleanupSplash() {
    if (cleanedUp) return;
    cleanedUp = true;
    splash.remove();
    root.classList.remove('splash-active', 'splash-scroll-lock');
    root.classList.add('home-revealed', 'has-splash-reveal');
  }

  function startFadeOut(fadeMs) {
    splash.classList.add('is-fading');
    const onTransitionEnd = (e) => {
      if (e.target === splash && e.propertyName === 'opacity') {
        splash.removeEventListener('transitionend', onTransitionEnd);
        cleanupSplash();
      }
    };
    splash.addEventListener('transitionend', onTransitionEnd);
    setTimeout(cleanupSplash, fadeMs + 80);
  }

  if (prefersReducedMotion) {
    typedEl.textContent = fullText;
    splash.classList.add('is-reduced-enter');
    setTimeout(() => startFadeOut(350), 800);
    return;
  }

  const typingDuration = 1500;
  const holdDuration = 500;
  let startTime = null;
  let lastCount = -1;

  function step(timestamp) {
    if (startTime === null) startTime = timestamp;
    const elapsed = timestamp - startTime;
    const progress = Math.min(elapsed / typingDuration, 1);
    const charCount = Math.floor(progress * fullText.length);

    if (charCount !== lastCount) {
      typedEl.textContent = fullText.slice(0, charCount);
      lastCount = charCount;
    }

    if (progress < 1) {
      requestAnimationFrame(step);
    } else {
      typedEl.textContent = fullText;
      setTimeout(() => startFadeOut(500), holdDuration);
    }
  }

  requestAnimationFrame(step);
}

/* ==========================================================================
   1. Theme Switcher
   ========================================================================== */
function initThemeSwitcher() {
  const lightBtn = document.getElementById('theme-light-btn');
  const darkBtn = document.getElementById('theme-dark-btn');
  const root = document.documentElement;
  const storageKey = 'aniruth-theme-choice';

  if (!lightBtn || !darkBtn) return;

  const prefersDarkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  function syncRootTheme(theme) {
    root.setAttribute('data-theme', theme);
    root.classList.remove('theme-dark', 'theme-light');
    root.classList.add(theme === 'dark' ? 'theme-dark' : 'theme-light');
  }

  function updateButtons(theme) {
    if (theme === 'dark') {
      darkBtn.setAttribute('aria-pressed', 'true');
      lightBtn.setAttribute('aria-pressed', 'false');
    } else {
      lightBtn.setAttribute('aria-pressed', 'true');
      darkBtn.setAttribute('aria-pressed', 'false');
    }
  }

  function applyTheme(theme, save = true) {
    syncRootTheme(theme);
    updateButtons(theme);
    if (save) {
      try {
        localStorage.setItem(storageKey, theme);
      } catch (e) { }
    }
  }

  let savedTheme = null;
  try {
    savedTheme = localStorage.getItem(storageKey);
  } catch (e) { }

  if (savedTheme === 'dark' || savedTheme === 'light') {
    applyTheme(savedTheme, false);
  } else {
    const initialTheme = prefersDarkQuery.matches ? 'dark' : 'light';
    syncRootTheme(initialTheme);
    updateButtons(initialTheme);
  }

  lightBtn.addEventListener('click', () => applyTheme('light', true));
  darkBtn.addEventListener('click', () => applyTheme('dark', true));

  prefersDarkQuery.addEventListener('change', (e) => {
    let currentSaved = null;
    try {
      currentSaved = localStorage.getItem(storageKey);
    } catch (err) { }

    if (!currentSaved) {
      const newSysTheme = e.matches ? 'dark' : 'light';
      syncRootTheme(newSysTheme);
      updateButtons(newSysTheme);
    }
  });
}

/* ==========================================================================
   2. Site-Wide Animated Bubble Background + Desktop Mouse Parallax
   ========================================================================== */
function initBubbleBackground() {
  const container = document.getElementById('bubble-bg');
  if (!container) return;

  const specs = [
    { x: 6, size: 180, dur: 24, delay: -3, sway: 24, blur: 5, color: 'var(--bubble-primary)', depth: 14 },
    { x: 76, size: 150, dur: 20, delay: -11, sway: -20, blur: 4, color: 'var(--bubble-secondary)', depth: 10 },
    { x: 22, size: 88, dur: 17, delay: -6, sway: 18, blur: 3, color: 'var(--bubble-primary)', depth: 18 },
    { x: 62, size: 210, dur: 28, delay: -17, sway: -26, blur: 6, color: 'var(--bubble-secondary)', depth: 8 },
    { x: 10, size: 130, dur: 22, delay: -14, sway: 22, blur: 4, color: 'var(--bubble-secondary)', depth: 12 },
    { x: 80, size: 165, dur: 25, delay: -8, sway: -18, blur: 5, color: 'var(--bubble-primary)', depth: 15 },
    { x: 44, size: 68, dur: 15, delay: -4, sway: 16, blur: 2, color: 'var(--bubble-primary)', depth: 20 },
    { x: 48, size: 195, dur: 29, delay: -21, sway: 24, blur: 6, color: 'var(--bubble-primary)', depth: 9 },
    { x: 32, size: 108, dur: 19, delay: -12, sway: -18, blur: 3, color: 'var(--bubble-secondary)', depth: 16 },
    { x: 70, size: 82, dur: 16, delay: -2, sway: 15, blur: 3, color: 'var(--bubble-primary)', depth: 19 },
    { x: 16, size: 175, dur: 27, delay: -19, sway: -22, blur: 5, color: 'var(--bubble-primary)', depth: 11 },
    { x: 84, size: 58, dur: 14, delay: -9, sway: 14, blur: 2, color: 'var(--bubble-secondary)', depth: 22 },
    { x: 5, size: 74, dur: 18, delay: -7, sway: -15, blur: 3, color: 'var(--bubble-primary)', depth: 17 },
    { x: 56, size: 126, dur: 23, delay: -15, sway: 19, blur: 4, color: 'var(--bubble-secondary)', depth: 13 },
    { x: 38, size: 142, dur: 26, delay: -23, sway: -21, blur: 4, color: 'var(--bubble-secondary)', depth: 12 },
    { x: 68, size: 50, dur: 15, delay: -1, sway: 12, blur: 2, color: 'var(--bubble-primary)', depth: 21 }
  ];

  const wrappers = [];
  const frag = document.createDocumentFragment();

  specs.forEach((b) => {
    const wrap = document.createElement('div');
    wrap.className = 'bubble-parallax';
    wrap.style.setProperty('--bx', `${b.x}%`);
    wrap.style.setProperty('--bsize', `${b.size}px`);
    wrap.dataset.depth = String(b.depth);

    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.style.setProperty('--bdur', `${b.dur}s`);
    bubble.style.setProperty('--bdelay', `${b.delay}s`);
    bubble.style.setProperty('--bsway', `${b.sway}px`);
    bubble.style.setProperty('--bblur', `${b.blur}px`);
    bubble.style.setProperty('--bcolor', b.color);

    wrap.appendChild(bubble);
    frag.appendChild(wrap);
    wrappers.push(wrap);
  });

  container.appendChild(frag);

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  if (reducedMotion || !finePointer) return;

  let ticking = false;
  let normX = 0;
  let normY = 0;

  window.addEventListener('mousemove', (e) => {
    normX = (e.clientX / window.innerWidth - 0.5) * 2;
    normY = (e.clientY / window.innerHeight - 0.5) * 2;
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(() => {
        for (let i = 0; i < wrappers.length; i++) {
          const depth = Number(wrappers[i].dataset.depth) || 12;
          const tx = (normX * depth).toFixed(1);
          const ty = (normY * depth).toFixed(1);
          wrappers[i].style.transform = `translate3d(${tx}px, ${ty}px, 0)`;
        }
        ticking = false;
      });
    }
  }, { passive: true });
}

/* ==========================================================================
   2B. Stats Marquee (Right-to-Left, Pause on Hover/Touch)
   ========================================================================== */
function initStatsMarquee() {
  const marquees = document.querySelectorAll('.stats-marquee');
  if (!marquees.length) return;

  marquees.forEach((wrapper) => {
    const grid = wrapper.querySelector('.stats-grid');
    if (!grid) return;

    const originals = Array.from(grid.children);
    originals.forEach((card, idx) => {
      const counter = card.querySelector('.stat-counter');
      if (counter) {
        counter.dataset.statIndex = String(idx);
      }
    });

    originals.forEach((card, idx) => {
      const clone = card.cloneNode(true);
      clone.dataset.clone = 'true';
      clone.setAttribute('aria-hidden', 'true');
      clone.classList.add('is-visible');
      const cloneCounter = clone.querySelector('.stat-counter');
      if (cloneCounter) {
        cloneCounter.dataset.statIndex = String(idx);
        cloneCounter.dataset.isCloneCounter = 'true';
      }
      grid.appendChild(clone);
    });

    grid.classList.add('is-marquee');

    wrapper.addEventListener('pointerdown', () => wrapper.classList.add('is-paused'));
    wrapper.addEventListener('pointerup', () => wrapper.classList.remove('is-paused'));
    wrapper.addEventListener('pointercancel', () => wrapper.classList.remove('is-paused'));
    wrapper.addEventListener('pointerleave', () => wrapper.classList.remove('is-paused'));
  });
}

/* ==========================================================================
   3. Scroll Reveal Pop-ups & Timeline Line
   ========================================================================== */
function initScrollReveal() {
  const staggerGroups = document.querySelectorAll('.reveal-stagger');
  staggerGroups.forEach((group) => {
    const items = group.querySelectorAll('.reveal');
    items.forEach((item, idx) => {
      const delay = Math.min(idx * 0.06, 0.36);
      item.style.setProperty('--reveal-delay', `${delay}s`);
    });
  });

  const revealEls = document.querySelectorAll('.reveal');
  const timeline = document.getElementById('experience-timeline');

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-visible'));
    if (timeline) timeline.classList.add('line-drawn');
    return;
  }

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -30px 0px' });

  revealEls.forEach((el) => observer.observe(el));

  if (timeline) {
    const tlObserver = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          timeline.classList.add('line-drawn');
          obs.unobserve(timeline);
        }
      });
    }, { threshold: 0.08 });
    tlObserver.observe(timeline);
  }
}

/* ==========================================================================
   4. Animated Stat Counters
   ========================================================================== */
function initStatCounters() {
  const counters = document.querySelectorAll('.stat-counter:not([data-is-clone-counter="true"])');
  if (!counters.length) return;

  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function syncCounterText(el, text) {
    el.textContent = text;
    const marquee = el.closest('.stats-marquee');
    const idx = el.dataset.statIndex;
    if (marquee && idx !== undefined) {
      const clones = marquee.querySelectorAll(
        `.stat-counter[data-is-clone-counter="true"][data-stat-index="${idx}"]`
      );
      clones.forEach((c) => {
        c.textContent = text;
      });
    }
  }

  function setFinalValue(el) {
    const target = el.dataset.target || '0';
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    syncCounterText(el, `${prefix}${target}${suffix}`);
  }

  function animateCounter(el) {
    if (el.dataset.counted === 'true') return;
    el.dataset.counted = 'true';

    if (reducedMotion) {
      setFinalValue(el);
      return;
    }

    const targetNum = parseInt(el.dataset.target, 10) || 0;
    const prefix = el.dataset.prefix || '';
    const suffix = el.dataset.suffix || '';
    const duration = Math.min(900 + targetNum * 15, 1400);
    let start = null;

    function tick(ts) {
      if (start === null) start = ts;
      const progress = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(eased * targetNum);
      syncCounterText(el, `${prefix}${current}${suffix}`);
      if (progress < 1) {
        requestAnimationFrame(tick);
      } else {
        setFinalValue(el);
      }
    }

    syncCounterText(el, `${prefix}0${suffix}`);
    requestAnimationFrame(tick);
  }

  if (!('IntersectionObserver' in window) || reducedMotion) {
    counters.forEach(setFinalValue);
    return;
  }

  const observer = new IntersectionObserver((entries, obs) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        animateCounter(entry.target);
        obs.unobserve(entry.target);
      }
    });
  }, { threshold: 0.3 });

  counters.forEach((c) => observer.observe(c));
}

/* ==========================================================================
   5. Project & Achievement Filter Chips
   ========================================================================== */
function initProjectFilters() {
  const buttons = document.querySelectorAll('[data-filter]');
  const cards = document.querySelectorAll('#projects-grid .project-card');
  if (!buttons.length || !cards.length) return;

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.filter;
      buttons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });

      cards.forEach((card) => {
        const cats = (card.dataset.category || '').split(/\s+/);
        const show = filter === 'all' || cats.includes(filter);
        card.classList.remove('is-filtering-in');
        if (show) {
          card.classList.remove('is-hidden', 'is-filtering-out');
          card.classList.add('is-visible');
          void card.offsetWidth;
          card.classList.add('is-filtering-in');
        } else {
          card.classList.add('is-hidden');
        }
      });
    });
  });
}

function initAchievementFilters() {
  const buttons = document.querySelectorAll('[data-achieve-filter]');
  const sourceList = document.getElementById('achieve-timeline');
  const marqueeWrapper = document.getElementById('milestones-marquee');
  if (!sourceList || !marqueeWrapper) return;

  const sourceRows = Array.from(sourceList.querySelectorAll('.achieve-row'));
  if (!sourceRows.length) return;

  sourceList.classList.add('is-source-hidden');

  function createTrack(items, direction) {
    const track = document.createElement('div');
    track.className = `milestones-track milestones-track--${direction}`;
    const dur = Math.max(items.length * 6, 18);
    track.style.setProperty('--marquee-dur', `${dur}s`);

    items.forEach((item) => {
      const node = item.cloneNode(true);
      node.classList.add('is-visible');
      track.appendChild(node);
    });

    items.forEach((item) => {
      const clone = item.cloneNode(true);
      clone.dataset.clone = 'true';
      clone.setAttribute('aria-hidden', 'true');
      clone.classList.add('is-visible');
      track.appendChild(clone);
    });

    return track;
  }

  function renderMarquee(filter) {
    marqueeWrapper.querySelectorAll('.milestones-track').forEach((t) => t.remove());

    const matching = sourceRows.filter((row) => {
      const cat = row.dataset.achieveCat || '';
      return filter === 'all' || cat === filter;
    });

    if (!matching.length) return;

    if (matching.length >= 4) {
      const mid = Math.ceil(matching.length / 2);
      const row1 = matching.slice(0, mid);
      const row2 = matching.slice(mid);
      marqueeWrapper.appendChild(createTrack(row1, 'rtl'));
      marqueeWrapper.appendChild(createTrack(row2, 'ltr'));
    } else {
      marqueeWrapper.appendChild(createTrack(matching, 'rtl'));
    }
  }

  renderMarquee('all');

  marqueeWrapper.addEventListener('pointerdown', () => marqueeWrapper.classList.add('is-paused'));
  marqueeWrapper.addEventListener('pointerup', () => marqueeWrapper.classList.remove('is-paused'));
  marqueeWrapper.addEventListener('pointercancel', () => marqueeWrapper.classList.remove('is-paused'));
  marqueeWrapper.addEventListener('pointerleave', () => marqueeWrapper.classList.remove('is-paused'));
  marqueeWrapper.addEventListener('touchstart', () => marqueeWrapper.classList.add('is-paused'), { passive: true });
  marqueeWrapper.addEventListener('touchend', () => marqueeWrapper.classList.remove('is-paused'), { passive: true });
  marqueeWrapper.addEventListener('touchcancel', () => marqueeWrapper.classList.remove('is-paused'), { passive: true });

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const filter = btn.dataset.achieveFilter;
      buttons.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('active', active);
        b.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
      renderMarquee(filter);
    });
  });
}

/* ==========================================================================
   6. Accessible Modal Pop-Up (Projects & Spotlights)
   ========================================================================== */
const MODAL_DATA = {
  'spot-dream2reality': {
    meta: ['Spotlight', '2026', '1st Prize'],
    title: '1st Prize, Dream2Reality Idea Competition',
    subtitle: 'CSR initiative supported by Atlas Copco Group, Trident & PSG STEP · Conducted at SXCCE',
    paragraphs: [
      'Secured 1st Prize in the Dream2Reality – Idea Competition conducted at St. Xavier\'s Catholic College of Engineering. Although we didn\'t spend weeks preparing specifically for this single event, every earlier hackathon—mistakes, rejections, last-minute pivots, and late-night discussions—prepared us to win.',
      'Guided by Department Hackathon Cell Coordinator Dr. Geo Jenefer and built alongside amazing teammates Ariya Sree S, Shernika S.S, and Haris Aswath.'
    ],
    bullets: [
      'Attended the Dream2Reality Idea Validation Workshop mentored by Pradeep Manoj Sir prior to the finale.',
      'Progressed from Participation Certificate → Appreciation Certificate → 1st Prize.',
      'Supported by Atlas Copco Group, Trident, and PSG STEP.'
    ],
    chips: ['1st Prize', 'Idea Validation', 'Teamwork', 'SXCCE'],
    closing: 'Keep participating. Keep learning. Keep improving. Trust the process.'
  },
  'spot-brigitz': {
    meta: ['Spotlight', '2026–27', 'Leadership'],
    title: 'Joint Secretary, BRIGITZ Association of IT',
    subtitle: 'Department of Information Technology · St. Xavier\'s Catholic College of Engineering',
    paragraphs: [
      'Stepped into my first official leadership position in the BRIGITZ Association during our Department Inauguration—built through behind-the-scenes planning, late-night coordination, and teamwork.',
      'Worked alongside Secretary Altrin Benser, Treasurer Absara C.S, Joint Treasurer Shernika S.S, and the entire BRIGITZ team to run department-level technical initiatives.'
    ],
    bullets: [
      'Co-coordinated the WWW Day technical competition—a 1-hour Figma/Canva webpage recreation challenge.',
      'Managed event flow, competition rules, participant coordination, time management, and on-the-spot decisions.',
      'Supported TECHBETA 2026 National Level Technical Symposium under BRIGITZ.'
    ],
    chips: ['Joint Secretary', 'BRIGITZ IT', 'Event Coordination', 'WWW Day', 'TECHBETA 2026'],
    closing: 'Plan clearly, take ownership, and grow together as a team.'
  },
  'proj-shadow-network': {
    meta: ['2025–2026', 'MSME Hackathon 6.0', 'IoT · AI · Web'],
    title: 'Emergency Shadow Network',
    subtitle: 'My role: System architecture, mesh rescue workflow & expo presenter',
    paragraphs: [
      'A local-first disaster communication and AI rescue intelligence platform built to create temporary connectivity inside flood, earthquake, cyclone, and industrial accident zones when cellular networks collapse.',
      'Core Architecture: Victim → Shadow Node → LoRa Mesh → Gateway → Local Command Server → Local AI → Rescue Station → Rescue Team.'
    ],
    bullets: [
      'Wi-Fi & Physical SOS: Smartphones connect to nearby "Emergency-Help" Shadow Nodes via captive portal, while people without phones can press a physical SOS button.',
      'Self-Healing LoRa Mesh & GPS/GNSS: Long-range node-to-node routing with automatic rerouting, blinking LED, siren, and silent/damaged node alerts at ₹1500–₹2200 per drone-deployable node.',
      'Local AI & Offline Dashboard: Prioritizes cases by severity, waiting time, victim clustering, location confidence, and rescue accessibility, with AWS synchronization when connectivity returns.',
      'Evolved from IEEE MOVE-A-THON 2025 (Team Shadow Net) to a Frontend Web Simulation, Project Expo 2K26 (IEEE SXCCE), and MSME Hackathon 6.0.'
    ],
    chips: ['Wi-Fi Captive Portal', 'LoRa Mesh', 'GPS/GNSS', 'Local AI', 'Offline Dashboard', 'AWS Sync'],
    closing: 'When the network disappears, we create one.'
  },
  'proj-smart-home': {
    meta: ['2026', 'IEEE SSCS Arduino Challenge', 'IoT · AI'],
    title: 'Smart Home – IoT-Based Automation',
    subtitle: 'My role: Arduino/ESP32 automation, servo control & ML drying analysis',
    paragraphs: [
      'Hands-on IoT and Machine Learning home automation prototype built for the IEEE SSCS Arduino Proficiency Challenge using Arduino, ESP32, sensors, and servo motors.'
    ],
    bullets: [
      'Smart Clothes Drying: Automatically moves the drying rack outside when conditions are suitable and retracts it when rain is detected.',
      'Smart Entry & Exit: Detects people entering and leaving, controls the door automatically, and manages room lighting based on occupancy.',
      'ML-Based Drying Analysis: Analyses environmental sensor conditions to estimate suitable drying conditions.',
      'Mentored by Dr. A. Darwin Jose Raju, Anunitha C, and Ashmi Sylus alongside teammates Shernika S.S and Brindha K.'
    ],
    link: {
      label: 'Watch Project Demo',
      url: 'https://lnkd.in/gYDRVzrk'
    },
    chips: ['Arduino', 'ESP32', 'Servo Motors', 'IoT Sensors', 'Machine Learning'],
    closing: 'Real learning happens when we build, experiment, and solve problems together.'
  },
  'proj-bizai': {
    meta: ['2026', 'Hackathon 360° 4.0', 'AI · Web'],
    title: 'Biz AI',
    subtitle: 'My role: Core software developer & Round 1 international qualifier',
    paragraphs: [
      'AI-powered smart business management platform created during our first international-level online hackathon—Hackathon 360° 4.0—even while balancing university exams.'
    ],
    bullets: [
      'Cleared Round 1 of Hackathon 360° 4.0 alongside teammates Shernika S.S, Haris Aswath, Ariya Sree S, Shibani M, and Priyadharsan.',
      'Designed to help businesses boost operational efficiency through intelligent automation, AI-based recommendations, inventory tracking, and analytics.'
    ],
    chips: ['AI Integration', 'Business Automation', 'Inventory Tracking', 'Analytics', 'Hackathon 360° 4.0'],
    closing: ''
  },
  'proj-eit-auth': {
    meta: ['2026', '30-Day Internship', 'Java · Spring Security'],
    title: 'Java Spring Security Web System',
    subtitle: 'My role: Full-stack Java backend & authentication developer @ EIT LLP',
    paragraphs: [
      'Practical backend authentication and client-to-database web engineering exercises completed during a 30-day internship (15 days onsite + 15 days online) at Ethical Intelligent Technologies LLP.'
    ],
    bullets: [
      'Built hands-on workflows with Java, Java Spring, and Java Spring Security—connecting client interfaces, servers, request/response lifecycles, and databases.',
      'Explored practical web cybersecurity concepts including malware, man-in-the-middle (MITM) attacks, and proxy servers.',
      'Mentored by CEO Mr. Rafiq Ahamed, focusing on understanding the logic behind every line of code and asking "Why?" instead of copy-pasting.'
    ],
    chips: ['Java', 'Java Spring', 'Spring Security', 'Authentication', 'Cybersecurity'],
    closing: ''
  },
  'proj-bytathon-agri': {
    meta: ['2026', 'BYTATHON 2026', 'AI · Web'],
    title: 'AgriTech Post-Harvest Solution',
    subtitle: 'My role: 24-hour hackathon full-stack & problem-solving teammate',
    paragraphs: [
      'Built during BYTATHON 2026, a 24-hour hackathon organized by Noorul Islam Centre for Higher Education (NICHE).'
    ],
    bullets: [
      'Addressed real-world agricultural challenges—helping farmers become digitally accessible and reducing food spoilage and post-harvest losses through technology.',
      'Collaborated across 24 hours with teammates Shernika S.S, Haris Aswath, and Shibani M, encouraged by faculty mentors Angelin Monisha Sharean T M and Dr. Geo Jenefer.'
    ],
    chips: ['AgriTech', '24-Hour Hackathon', 'NICHE', 'Teamwork'],
    closing: ''
  },
  'proj-capextreme': {
    meta: ['2026', 'CapeXtreme 24-Hour National', 'AI · Web'],
    title: 'CapeXtreme Web Scraping App',
    subtitle: 'My role: Technical breakthrough & rapid debugging lead',
    paragraphs: [
      'Selected among just 30 teams out of roughly 370 applicants for the CapeXtreme 24-Hour National Level Hackathon.'
    ],
    bullets: [
      'Pivoted at the venue into a completely new domain—Web Scraping—and built an early prototype that impressed mentors ("Go ahead, it\'s too good").',
      'Overcame persistent system errors and time pressure by devising a new technical approach that got the application ready 2 minutes before final judging.',
      'Built with teammates Shernika S.S, Priya Dharshan K, Hafeela Fathima S, and Shibani M.'
    ],
    chips: ['Web Scraping', 'Top 30 of ~370', 'Rapid Prototyping', 'National Hackathon'],
    closing: ''
  },
  'proj-dream2reality': {
    meta: ['2026', '1st Prize Winner', 'Product Design'],
    title: 'Dream2Reality Winning Prototype',
    subtitle: 'My role: Winning team builder & product pitch presenter',
    paragraphs: [
      'Winning entry at the Dream2Reality – Idea Competition (supported by Atlas Copco Group, Trident, and PSG STEP) hosted at St. Xavier\'s Catholic College of Engineering.'
    ],
    bullets: [
      'Refined and validated the product idea at the Dream2Reality Idea Validation Workshop with Pradeep Manoj Sir.',
      'Built and pitched alongside teammates Ariya Sree S, Shernika S.S, and Haris Aswath under the mentorship of Dr. Geo Jenefer.'
    ],
    chips: ['1st Prize', 'Idea Validation', 'Real-Time Implementation', 'SXCCE'],
    closing: 'Participation Certificate → Appreciation Certificate → 1st Prize.'
  },
  'proj-funzone': {
    meta: ['2026', 'IntelliTech 2026', 'AI · IoT · Games'],
    title: 'IntelliTech 2026 FunZone',
    subtitle: 'My role: Interactive game developer & science exhibition presenter',
    paragraphs: [
      'Designed and ran the Department of Information Technology "FunZone" and welcome board at IntelliTech 2026—making technology intuitive and exciting for visiting school students.'
    ],
    bullets: [
      'Gesture-controlled Fruit Ninja (camera + hand movements) and Hand-Gesture Hill Climbing Car Game (accelerator & brake with no keyboard).',
      'Computer-vision Invisible Cloak illusion, Steering-Based Car Game (cardboard steering wheel + mouse), Football Game, and interactive Tech & Logo Quizzes.'
    ],
    chips: ['Computer Vision', 'Hand-Gesture Games', 'Interactive Hardware', 'STEM Outreach'],
    closing: ''
  }
};

function initDetailModal() {
  const modal = document.getElementById('detail-modal');
  const closeBtn = document.getElementById('modal-close-btn');
  const metaEl = document.getElementById('modal-meta');
  const titleEl = document.getElementById('modal-title');
  const subtitleEl = document.getElementById('modal-subtitle');
  const imageWrapEl = document.getElementById('modal-image-wrap');
  const imageEl = document.getElementById('modal-image');
  const bodyEl = document.getElementById('modal-body');
  const chipsEl = document.getElementById('modal-chips');
  const closingEl = document.getElementById('modal-closing');
  const root = document.documentElement;

  if (!modal || !closeBtn) return;

  let lastTrigger = null;

  function showModalElement(triggerEl) {
    lastTrigger = triggerEl || document.activeElement;
    modal.hidden = false;
    root.classList.add('modal-open');
    requestAnimationFrame(() => {
      modal.classList.add('is-open');
      closeBtn.focus();
    });
  }

  function openGalleryModal(triggerEl) {
    const src = triggerEl.dataset.lightboxSrc;
    if (!src) return;
    const title = triggerEl.dataset.lightboxTitle || 'Event Photo';
    const caption = triggerEl.dataset.lightboxCaption || '';
    const imgAlt = triggerEl.querySelector('img')?.getAttribute('alt') || title;

    metaEl.innerHTML = '<span class="project-tag">Gallery</span>';
    titleEl.textContent = title;
    subtitleEl.textContent = caption;
    if (imageWrapEl && imageEl) {
      imageEl.dataset.mf = '';
      imageEl.onerror = () => {
        const rawSrc = imageEl.getAttribute('src') || '';
        if (!imageEl.dataset.mf && rawSrc.startsWith('assets/images/')) {
          imageEl.dataset.mf = '1';
          imageEl.src = `/api/media?path=${encodeURIComponent(rawSrc)}`;
        }
      };
      imageEl.src = src;
      imageEl.alt = imgAlt;
      imageWrapEl.hidden = false;
    }
    bodyEl.innerHTML = '';
    chipsEl.innerHTML = '';
    closingEl.textContent = '';

    showModalElement(triggerEl);
  }

  function openModal(id, triggerEl) {
    const data = MODAL_DATA[id];
    if (!data) return;

    if (imageWrapEl && imageEl) {
      imageWrapEl.hidden = true;
      imageEl.removeAttribute('src');
    }

    metaEl.innerHTML = data.meta
      .map((m, i) => `<span class="${i === 0 ? 'project-tag' : 'year-tag'}">${m}</span>`)
      .join('');
    titleEl.textContent = data.title;
    subtitleEl.textContent = data.subtitle;

    bodyEl.innerHTML = '';
    data.paragraphs.forEach((p) => {
      const pEl = document.createElement('p');
      pEl.textContent = p;
      bodyEl.appendChild(pEl);
    });
    if (data.bullets && data.bullets.length) {
      const ul = document.createElement('ul');
      ul.className = 'bullet-list';
      data.bullets.forEach((b) => {
        const li = document.createElement('li');
        li.innerHTML = `<span class="bullet-dot" aria-hidden="true"></span><span></span>`;
        li.querySelector('span:last-child').textContent = b;
        ul.appendChild(li);
      });
      bodyEl.appendChild(ul);
    }

    if (data.link && data.link.url) {
      const linkWrap = document.createElement('p');
      const a = document.createElement('a');
      a.href = data.link.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.className = 'btn btn-surface';
      a.textContent = data.link.label || 'View Demo';
      linkWrap.appendChild(a);
      bodyEl.appendChild(linkWrap);
    }

    chipsEl.innerHTML = (data.chips || [])
      .map((c) => `<span class="tech-chip">${c}</span>`)
      .join('');

    closingEl.textContent = data.closing || '';

    showModalElement(triggerEl);
  }

  function closeModal() {
    if (modal.hidden) return;
    modal.classList.remove('is-open');
    root.classList.remove('modal-open');

    const finish = () => {
      modal.hidden = true;
      if (lastTrigger && typeof lastTrigger.focus === 'function') {
        lastTrigger.focus();
      }
    };

    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      finish();
    } else {
      setTimeout(finish, 240);
    }
  }

  document.addEventListener('click', (e) => {
    const galleryBtn = e.target.closest('.gallery-trigger');
    if (galleryBtn) {
      openGalleryModal(galleryBtn);
      return;
    }

    const detailBtn = e.target.closest('[data-modal-target]');
    if (detailBtn) {
      e.stopPropagation();
      openModal(detailBtn.dataset.modalTarget, detailBtn);
      return;
    }

    const trigger = e.target.closest('.modal-trigger');
    if (trigger && trigger.dataset.modalId) {
      openModal(trigger.dataset.modalId, trigger);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (modal.hidden) {
      const galleryBtn = e.target.closest('.gallery-trigger');
      if (galleryBtn && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        openGalleryModal(galleryBtn);
        return;
      }

      const trigger = e.target.closest('.modal-trigger');
      if (trigger && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        openModal(trigger.dataset.modalId, trigger);
      }
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      closeModal();
      return;
    }

    if (e.key === 'Tab') {
      const focusable = modal.querySelectorAll(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  closeBtn.addEventListener('click', closeModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) {
      closeModal();
    }
  });
}

/* ==========================================================================
   7. Hire Me Smooth Scroll & Input Focus
   ========================================================================== */
function initHireMeButton() {
  const hireBtn = document.getElementById('btn-hire-me');
  const contactSection = document.getElementById('contact');
  const nameInput = document.getElementById('contact-name');

  if (!hireBtn || !contactSection) return;

  hireBtn.addEventListener('click', (e) => {
    e.preventDefault();
    contactSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (nameInput) {
      setTimeout(() => {
        nameInput.focus({ preventScroll: true });
      }, 450);
    }
  });
}

function initResumeButton() {
  const btn = document.getElementById('hero-resume-btn');
  if (!btn) return;

  btn.addEventListener('click', (e) => {
    const resumePath = (btn.dataset.resumePath || '').trim();
    if (!resumePath) {
      e.preventDefault();
      window.alert('Resume is not uploaded yet. Upload your resume in Admin -> Resume.');
    }
  });
}

/* ==========================================================================
   8. Contact Form — Clipboard Copy + LinkedIn Direct Handoff
   ========================================================================== */
function initContactForm() {
  const form = document.getElementById('contact-form');
  const statusEl = document.getElementById('form-status');
  const sendBtn = document.getElementById('send-btn');

  if (!form || !statusEl || !sendBtn) return;

  let timer = null;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const linkedInUrl = window.__PORTFOLIO_LINKEDIN_URL__ || 'https://www.linkedin.com/in/aniruth17/';

    const name = (document.getElementById('contact-name').value || '').trim();
    const email = (document.getElementById('contact-email').value || '').trim();
    const subject = (document.getElementById('contact-subject').value || '').trim();
    const message = (document.getElementById('contact-message').value || '').trim();

    if (!name || !email || !subject || !message) {
      showStatus('Please fill in all fields before copying your message.', 'error');
      return;
    }

    const payloadText =
      `Subject: ${subject}
From: ${name} <${email}>
To: Haris Aniruth

Message:
${message}`;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(payloadText);
      } else {
        fallbackCopyText(payloadText);
      }
    } catch (err) {
      fallbackCopyText(payloadText);
    }

    const originalBtnHTML = sendBtn.innerHTML;
    sendBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
      <span>Copied!</span>
    `;
    setTimeout(() => {
      sendBtn.innerHTML = originalBtnHTML;
    }, 2500);

    showStatusWithLinkedIn(
      'Message formatted and copied to clipboard! ',
      linkedInUrl
    );
  });

  function fallbackCopyText(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    let success = false;
    try {
      success = document.execCommand('copy');
    } catch (e) {
      success = false;
    }
    document.body.removeChild(textarea);
    return success;
  }

  function showStatus(msg, type) {
    if (timer) clearTimeout(timer);
    statusEl.textContent = msg;
    statusEl.className = `form-status show ${type}`;
    timer = setTimeout(() => {
      statusEl.className = 'form-status';
    }, 7000);
  }

  function showStatusWithLinkedIn(msg, url) {
    if (timer) clearTimeout(timer);
    statusEl.textContent = '';
    statusEl.appendChild(document.createTextNode(msg));

    const link = document.createElement('a');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Message Haris Aniruth on LinkedIn';
    link.style.color = 'var(--accent)';
    link.style.fontWeight = '600';
    statusEl.appendChild(link);

    statusEl.className = 'form-status show success';
    timer = setTimeout(() => {
      statusEl.className = 'form-status';
    }, 12000);
  }
}

/* ==========================================================================
   9. Photo Fallback Handler
   ========================================================================== */
function initPhotoHandler() {
  const img = document.getElementById('profile-img');
  const fallback = document.getElementById('photo-fallback');

  if (!img || !fallback) return;

  img.addEventListener('load', () => {
    img.style.display = 'block';
    fallback.style.display = 'none';
  });

  img.addEventListener('error', () => {
    const rawSrc = img.getAttribute('src') || '';
    if (!img.dataset.mf && rawSrc.startsWith('assets/images/')) {
      img.dataset.mf = '1';
      img.src = `/api/media?path=${encodeURIComponent(rawSrc)}`;
      return;
    }
    img.style.display = 'none';
    fallback.style.display = 'flex';
  });

  if (img.complete && img.naturalWidth > 0) {
    img.style.display = 'block';
    fallback.style.display = 'none';
  } else if (img.complete && img.naturalWidth === 0) {
    const rawSrc = img.getAttribute('src') || '';
    if (!img.dataset.mf && rawSrc.startsWith('assets/images/')) {
      img.dataset.mf = '1';
      img.src = `/api/media?path=${encodeURIComponent(rawSrc)}`;
    } else {
      img.style.display = 'none';
      fallback.style.display = 'flex';
    }
  }
}

/* ==========================================================================
   10. Active Navigation Scroll Spy
   ========================================================================== */
function initNavScrollSpy() {
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-links .nav-item');

  if (!sections.length || !navLinks.length) return;

  const observerOptions = {
    root: null,
    rootMargin: '-80px 0px -60% 0px',
    threshold: 0
  };

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const id = entry.target.getAttribute('id');
        navLinks.forEach((link) => {
          const href = link.getAttribute('href');
          if (href === `#${id}`) {
            link.classList.add('active');
          } else {
            link.classList.remove('active');
          }
        });
      }
    });
  }, observerOptions);

  sections.forEach((section) => observer.observe(section));
}

/* ==========================================================================
   11. Dynamic Portfolio Data Loader & Renderer
   ========================================================================== */
function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeUrl(url, fallback = '#') {
  const raw = String(url || '').trim();
  if (!raw) return fallback;
  if (/^(https?:\/\/|assets\/|\/)/i.test(raw)) return raw;
  return fallback;
}

async function fetchPortfolioDataWithTimeout(timeoutMs) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  async function tryFetch(url) {
    const resp = await fetch(url, {
      cache: 'no-store',
      signal: controller ? controller.signal : undefined
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = await resp.json();
    return json && json.data ? json.data : json;
  }

  try {
    try {
      return await tryFetch('/api/portfolio');
    } catch {
      return await tryFetch('data/portfolio.json');
    }
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function renderStatCards(container, stats) {
  if (!container || !Array.isArray(stats)) return;
  container.innerHTML = stats
    .map(
      (s) => `
      <div class="stat-card card reveal is-visible">
        <div class="stat-value">
          <span class="stat-counter" data-target="${escapeHtml(s.target)}" data-prefix="${escapeHtml(s.prefix || '')}" data-suffix="${escapeHtml(s.suffix || '')}">${escapeHtml(`${s.prefix || ''}${s.target}${s.suffix || ''}`)}</span>
        </div>
        <div class="stat-label">${escapeHtml(s.label)}</div>
      </div>`
    )
    .join('');
}

function applyPortfolioData(data) {
  if (!data || typeof data !== 'object') return;

  if (data.profile) {
    const p = data.profile;
    if (p.pageTitle) document.title = p.pageTitle;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && p.metaDescription) metaDesc.setAttribute('content', p.metaDescription);

    const brandNameEl = document.querySelector('.brand-name');
    if (brandNameEl && p.brandName) brandNameEl.textContent = p.brandName;

    const badgePill = document.querySelector('.hero-text .badge-pill');
    if (badgePill && p.badge) {
      badgePill.innerHTML = `<span class="badge-dot" aria-hidden="true"></span> ${escapeHtml(p.badge)}`;
    }

    const headingEl = document.querySelector('.hero-heading');
    if (headingEl && (p.heroHeadingPrefix || p.heroHeadingAccent || p.heroHeadingSuffix)) {
      headingEl.innerHTML = `${escapeHtml(p.heroHeadingPrefix || '')}<span class="text-accent">${escapeHtml(p.heroHeadingAccent || '')}</span>${escapeHtml(p.heroHeadingSuffix || '')}`;
    }

    const heroDescEl = document.querySelector('.hero-desc');
    if (heroDescEl && p.heroDescription) heroDescEl.textContent = p.heroDescription;

    const linkedinUrl = normalizeUrl(p.linkedinUrl, 'https://www.linkedin.com/in/aniruth17/');
    const githubUrl = normalizeUrl(p.githubUrl, 'https://github.com/Aniruthgithu');
    window.__PORTFOLIO_LINKEDIN_URL__ = linkedinUrl;

    ['hero-linkedin-btn', 'about-linkedin-btn'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.href = linkedinUrl;
    });
    ['hero-github-btn', 'about-github-btn'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.href = githubUrl;
    });

    const resumeBtn = document.getElementById('hero-resume-btn');
    if (resumeBtn) {
      const resumeUrl = p.resumeUrl ? normalizeUrl(p.resumeUrl, '') : '';
      const resumeFileName = p.resumeFileName || 'Haris-Aniruth-Resume.pdf';
      if (resumeUrl) {
        resumeBtn.dataset.resumePath = resumeUrl;
        resumeBtn.setAttribute('download', resumeFileName);
        if (resumeUrl.startsWith('assets/resume/')) {
          resumeBtn.href = `/api/media?path=${encodeURIComponent(resumeUrl)}&download=1&filename=${encodeURIComponent(resumeFileName)}`;
          resumeBtn.removeAttribute('target');
          resumeBtn.removeAttribute('rel');
        } else {
          resumeBtn.href = resumeUrl;
          if (/^https?:\/\//i.test(resumeUrl)) {
            resumeBtn.target = '_blank';
            resumeBtn.rel = 'noopener noreferrer';
          }
        }
      } else {
        resumeBtn.href = '#';
        resumeBtn.dataset.resumePath = '';
        resumeBtn.removeAttribute('download');
      }
    }

    const imgEl = document.getElementById('profile-img');
    if (imgEl && p.photoSrc) {
      imgEl.dataset.mf = '';
      imgEl.style.display = 'block';
      imgEl.src = p.photoSrc;
    }
    const letterEl = document.querySelector('.photo-letter');
    if (letterEl && p.photoMonogram) letterEl.textContent = p.photoMonogram;
    const fallbackName = document.querySelector('.photo-fallback-name');
    if (fallbackName && p.brandName) fallbackName.textContent = p.brandName;
    const roleLabel = document.querySelector('.photo-label');
    if (roleLabel && p.photoRoleLabel) roleLabel.textContent = p.photoRoleLabel;
  }

  if (data.about) {
    const aboutCard = document.querySelector('#about .about-card');
    if (aboutCard && Array.isArray(data.about.paragraphs)) {
      aboutCard.querySelectorAll('.about-text').forEach((node) => node.remove());
      const skillsGroup = document.getElementById('about-skills-chips');
      data.about.paragraphs.forEach((text) => {
        const p = document.createElement('p');
        p.className = 'about-text';
        p.textContent = text;
        if (skillsGroup) {
          aboutCard.insertBefore(p, skillsGroup);
        } else {
          aboutCard.prepend(p);
        }
      });
    }

    const skillsEl = document.getElementById('about-skills-chips');
    if (skillsEl && Array.isArray(data.about.skills)) {
      skillsEl.innerHTML = data.about.skills
        .map((skill) => `<span class="chip">${escapeHtml(skill)}</span>`)
        .join('');
    }

    const aboutStatsGrid = document.querySelector('#about .stats-grid');
    if (aboutStatsGrid && Array.isArray(data.about.stats)) {
      renderStatCards(aboutStatsGrid, data.about.stats);
    }
  }

  if (data.experience) {
    const timeline = document.getElementById('experience-timeline');
    if (timeline && Array.isArray(data.experience.timeline)) {
      const itemsHtml = data.experience.timeline
        .map((item) => {
          const highlight = Boolean(item.isHighlight);
          const headerRight = highlight
            ? `<span class="highlight-badge">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                </svg>
                <span>${escapeHtml(item.label)}</span>
              </span>`
            : `<span class="card-label">${escapeHtml(item.label)}</span>`;

          const bulletsHtml = (item.bullets || [])
            .map(
              (b) => `<li><span class="bullet-dot" aria-hidden="true"></span><span>${escapeHtml(b)}</span></li>`
            )
            .join('');

          return `
            <article class="timeline-item reveal is-visible">
              <span class="timeline-dot${highlight ? ' timeline-dot-highlight' : ''}" aria-hidden="true"></span>
              <div class="card exp-card${highlight ? ' exp-card-highlight' : ''}">
                <div class="exp-header">
                  <span class="date-tag">${escapeHtml(item.dateTag)}</span>
                  ${headerRight}
                </div>
                <h3 class="card-title">${escapeHtml(item.title)}</h3>
                <ul class="bullet-list">${bulletsHtml}</ul>
              </div>
            </article>`;
        })
        .join('');

      timeline.innerHTML = `<div class="timeline-line" aria-hidden="true"></div>${itemsHtml}`;
    }

    const softSkillsGroup = document.querySelector('.soft-skills-card .chips-group');
    if (softSkillsGroup && Array.isArray(data.experience.softSkills)) {
      softSkillsGroup.innerHTML = data.experience.softSkills
        .map((s) => `<span class="chip">${escapeHtml(s)}</span>`)
        .join('');
    }
  }

  if (Array.isArray(data.projects)) {
    const projectsGrid = document.getElementById('projects-grid');
    if (projectsGrid) {
      projectsGrid.innerHTML = data.projects
        .map((proj) => {
          const cats = Array.isArray(proj.categories) ? proj.categories.join(' ') : '';
          const chipsHtml = (proj.techChips || [])
            .map((c) => `<span class="tech-chip">${escapeHtml(c)}</span>`)
            .join('');
          return `
            <article class="card project-card reveal is-visible modal-trigger" data-category="${escapeHtml(cats)}" data-modal-id="${escapeHtml(proj.id)}" tabindex="0" role="button" aria-label="View details for ${escapeHtml(proj.title)}">
              <div>
                <div class="project-header">
                  <h3 class="project-title">${escapeHtml(proj.title)}</h3>
                  <div class="project-meta-tags">
                    <span class="year-tag">${escapeHtml(proj.year)}</span>
                    <span class="project-tag">${escapeHtml(proj.tag)}</span>
                  </div>
                </div>
                <p class="project-desc">${escapeHtml(proj.description)}</p>
                <p class="project-role"><strong>My role:</strong> ${escapeHtml(proj.role)}</p>
              </div>
              <div class="project-footer">
                <div class="tech-chips">${chipsHtml}</div>
                <button type="button" class="view-details-btn" data-modal-target="${escapeHtml(proj.id)}">
                  <span>View details</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <polyline points="9 18 15 12 9 6"></polyline>
                  </svg>
                </button>
              </div>
            </article>`;
        })
        .join('');
    }

    data.projects.forEach((proj) => {
      if (!proj.id) return;
      const m = proj.modal || {};
      MODAL_DATA[proj.id] = {
        meta: Array.isArray(m.meta) ? m.meta : [proj.year || '', proj.tag || ''],
        title: proj.title || '',
        subtitle: m.subtitle || (proj.role ? `My role: ${proj.role}` : ''),
        paragraphs: Array.isArray(m.paragraphs) ? m.paragraphs : [proj.description || ''],
        bullets: Array.isArray(m.bullets) ? m.bullets : [],
        link: m.link && m.link.url ? m.link : undefined,
        chips: Array.isArray(m.chips) ? m.chips : proj.techChips || [],
        closing: m.closing || ''
      };
    });
  }

  if (data.achievements) {
    const spotlightGrid = document.querySelector('#achievements .spotlight-grid');
    if (spotlightGrid && Array.isArray(data.achievements.spotlights)) {
      spotlightGrid.innerHTML = data.achievements.spotlights
        .map((sp) => {
          const iconSvg = sp.icon === 'award'
            ? `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="6"></circle><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"></path></svg>`
            : `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path></svg>`;

          return `
            <article class="card spotlight-card reveal is-visible modal-trigger" data-modal-id="${escapeHtml(sp.id)}" tabindex="0" role="button" aria-label="View details for ${escapeHtml(sp.title)}">
              <div class="spotlight-top">
                <div class="spotlight-badge-icon" aria-hidden="true">${iconSvg}</div>
                <span class="date-tag">${escapeHtml(sp.dateTag)}</span>
              </div>
              <div class="card-label">${escapeHtml(sp.label)}</div>
              <h3 class="spotlight-title">${escapeHtml(sp.title)}</h3>
              <p class="spotlight-desc">${escapeHtml(sp.description)}</p>
              <div class="spotlight-cta">
                <span>Read full story</span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                  <polyline points="12 5 19 12 12 19"></polyline>
                </svg>
              </div>
            </article>`;
        })
        .join('');

      data.achievements.spotlights.forEach((sp) => {
        if (!sp.id) return;
        const m = sp.modal || {};
        MODAL_DATA[sp.id] = {
          meta: Array.isArray(m.meta) ? m.meta : ['Spotlight', sp.dateTag || ''],
          title: sp.title || '',
          subtitle: m.subtitle || '',
          paragraphs: Array.isArray(m.paragraphs) ? m.paragraphs : [sp.description || ''],
          bullets: Array.isArray(m.bullets) ? m.bullets : [],
          chips: Array.isArray(m.chips) ? m.chips : [],
          closing: m.closing || ''
        };
      });
    }

    const achieveStatsGrid = document.querySelector('#achievements .stats-grid');
    if (achieveStatsGrid && Array.isArray(data.achievements.stats)) {
      renderStatCards(achieveStatsGrid, data.achievements.stats);
    }

    const achieveTimeline = document.getElementById('achieve-timeline');
    if (achieveTimeline && Array.isArray(data.achievements.milestones)) {
      const catNames = {
        awards: 'Awards',
        hackathons: 'Hackathons',
        leadership: 'Leadership',
        learning: 'Learning'
      };
      achieveTimeline.innerHTML = data.achievements.milestones
        .map((ms) => {
          const cat = ms.category || 'learning';
          const badge = catNames[cat] || cat;
          return `
            <article class="achieve-row card reveal is-visible" data-achieve-cat="${escapeHtml(cat)}">
              <div class="achieve-row-top">
                <span class="achieve-cat-badge">${escapeHtml(badge)}</span>
                <span class="date-tag">${escapeHtml(ms.date)}</span>
              </div>
              <h4 class="achieve-row-title">${escapeHtml(ms.title)}</h4>
              <p class="achieve-row-desc">${escapeHtml(ms.description)}</p>
            </article>`;
        })
        .join('');
    }

    const certsList = document.querySelector('.learning-card .bullet-list');
    if (certsList && Array.isArray(data.achievements.certifications)) {
      certsList.innerHTML = data.achievements.certifications
        .map(
          (cert) => `
          <li>
            <span class="bullet-dot" aria-hidden="true"></span>
            <span><strong>${escapeHtml(cert.title)}</strong>${cert.detail ? ` — ${escapeHtml(cert.detail)}` : ''}</span>
          </li>`
        )
        .join('');
    }
  }

  if (data.education) {
    const eduGrid = document.querySelector('#education .two-col-grid');
    if (eduGrid && eduGrid.children.length >= 2) {
      const leftCard = eduGrid.children[0];
      const rightCard = eduGrid.children[1];

      const lbl = leftCard.querySelector('.card-label');
      if (lbl && data.education.label) lbl.textContent = data.education.label;
      const deg = leftCard.querySelector('.card-title');
      if (deg && data.education.degree) deg.textContent = data.education.degree;
      const inst = leftCard.querySelector('.institution-name');
      if (inst && data.education.institution) inst.textContent = data.education.institution;
      const bulletsEl = leftCard.querySelector('.bullet-list');
      if (bulletsEl && Array.isArray(data.education.bullets)) {
        bulletsEl.innerHTML = data.education.bullets
          .map((b) => `<li><span class="bullet-dot" aria-hidden="true"></span><span>${escapeHtml(b)}</span></li>`)
          .join('');
      }

      const focusChips = rightCard.querySelector('.chips-group');
      if (focusChips && Array.isArray(data.education.focusAreas)) {
        focusChips.innerHTML = data.education.focusAreas
          .map((f) => `<span class="chip">${escapeHtml(f)}</span>`)
          .join('');
      }
    }
  }

  if (Array.isArray(data.gallery)) {
    const galleryGrid = document.querySelector('#gallery .gallery-grid');
    if (galleryGrid) {
      galleryGrid.innerHTML = data.gallery
        .map(
          (g) => `
          <figure class="gallery-tile reveal is-visible gallery-trigger" tabindex="0" role="button" data-lightbox-src="${escapeHtml(g.src)}" data-lightbox-title="${escapeHtml(g.lightboxTitle || g.caption)}" data-lightbox-caption="${escapeHtml(g.lightboxCaption || '')}" aria-label="View photo: ${escapeHtml(g.lightboxTitle || g.caption)}">
            <img src="${escapeHtml(g.src)}" alt="${escapeHtml(g.alt || g.caption)}" loading="lazy" onerror="if(!this.dataset.mf && this.getAttribute('src') && this.getAttribute('src').startsWith('assets/images/')){this.dataset.mf='1';this.src='/api/media?path='+encodeURIComponent(this.getAttribute('src'));}">
            <figcaption class="gallery-caption">${escapeHtml(g.caption)}</figcaption>
          </figure>`
        )
        .join('');
    }
  }

  if (data.contact) {
    const c = data.contact;
    if (c.linkedinUrl) window.__PORTFOLIO_LINKEDIN_URL__ = normalizeUrl(c.linkedinUrl, window.__PORTFOLIO_LINKEDIN_URL__);
    const directDesc = document.querySelector('.contact-direct-card .direct-desc');
    if (directDesc && c.description) directDesc.textContent = c.description;

    const details = document.getElementById('contact-details');
    if (details) {
      const phoneVal = c.phone !== undefined ? String(c.phone).trim() : '83300370670';
      const items = [
        { label: 'LinkedIn:', href: normalizeUrl(c.linkedinUrl, 'https://www.linkedin.com/in/aniruth17/'), text: c.linkedinLabel || 'linkedin.com/in/aniruth17' },
        { label: 'GitHub:', href: normalizeUrl(c.githubUrl, 'https://github.com/Aniruthgithu'), text: c.githubLabel || 'github.com/Aniruthgithu' },
        phoneVal ? { label: 'Phone:', href: `tel:${phoneVal.replace(/[^+\d]/g, '')}`, text: phoneVal } : null,
        c.email ? { label: 'Email:', href: `mailto:${c.email}`, text: c.email } : null,
        { label: 'Roles:', text: c.roles || '' },
        { label: 'Position:', text: c.position || '' },
        { label: 'College:', text: c.college || '' },
        { label: 'Location:', text: c.location || '' }
      ].filter(Boolean);

      details.innerHTML = items
        .map((item) => {
          const valHtml = item.href
            ? `<a href="${escapeHtml(item.href)}" ${item.href.startsWith('http') ? 'target="_blank" rel="noopener noreferrer"' : ''} class="detail-val detail-link">${escapeHtml(item.text)}</a>`
            : `<span class="detail-val">${escapeHtml(item.text)}</span>`;
          return `<div class="contact-item"><span class="detail-label">${escapeHtml(item.label)}</span>${valHtml}</div>`;
        })
        .join('');
    }

    const disclaimerSpan = document.querySelector('.direct-disclaimer span');
    if (disclaimerSpan && c.disclaimer) disclaimerSpan.textContent = c.disclaimer;
  }
}

/* ==========================================================================
   12. Background Music Toggle (Custom Audio File or Ambient Web Audio Synth)
   ========================================================================== */
function initMusicPlayer(config) {
  const btn = document.getElementById('music-toggle-btn');
  const labelEl = document.getElementById('music-toggle-label');
  const audioEl = document.getElementById('bg-music-audio');
  if (!btn || !labelEl) return;

  const settings = {
    enabled: config && typeof config.enabled === 'boolean' ? config.enabled : true,
    autoplay: config && typeof config.autoplay === 'boolean' ? config.autoplay : true,
    title: (config && config.title) || 'Portfolio Theme',
    src: config && typeof config.src === 'string' ? config.src.trim() : 'assets/audio/theme.mp3',
    volume: config && typeof config.volume === 'number' ? Math.max(0, Math.min(100, config.volume)) : 45
  };

  if (!settings.enabled) {
    btn.classList.add('is-hidden');
    return;
  }

  btn.classList.remove('is-hidden');
  btn.title = `Background Music: ${settings.title}`;

  let isPlaying = false;
  let isStarting = false;
  let userToggled = false;
  let pendingGestureHandler = null;
  let useExternalAudio = Boolean(settings.src && audioEl);
  let audioCtx = null;
  let masterGain = null;
  let chordTimer = null;
  let activeNodes = [];

  if (useExternalAudio && audioEl) {
    audioEl.dataset.mf = '';
    audioEl.src = settings.src;
    audioEl.volume = settings.volume / 100;
    audioEl.autoplay = settings.autoplay;
    audioEl.addEventListener('error', () => {
      const rawSrc = settings.src || '';
      if (!audioEl.dataset.mf && rawSrc.startsWith('assets/audio/')) {
        audioEl.dataset.mf = '1';
        audioEl.src = `/api/media?path=${encodeURIComponent(rawSrc)}`;
        if (isPlaying || (settings.autoplay && !userToggled)) {
          audioEl.play().then(() => {
            isPlaying = true;
            removeGestureListeners();
            updateButtonUi();
          }).catch(() => {});
        }
        return;
      }
      useExternalAudio = false;
      if (isPlaying) {
        startAmbientSynth();
      }
    });
  }

  function removeGestureListeners() {
    if (!pendingGestureHandler) return;
    document.removeEventListener('click', pendingGestureHandler, true);
    document.removeEventListener('touchend', pendingGestureHandler, true);
    document.removeEventListener('keydown', pendingGestureHandler, true);
    pendingGestureHandler = null;
  }

  function armFirstGestureAutoplay() {
    if (pendingGestureHandler || userToggled || isPlaying || !settings.autoplay) return;
    pendingGestureHandler = (e) => {
      if (userToggled || isPlaying) {
        removeGestureListeners();
        return;
      }
      if (e && e.target && btn.contains(e.target)) {
        return;
      }
      startMusic(true);
    };
    document.addEventListener('click', pendingGestureHandler, true);
    document.addEventListener('touchend', pendingGestureHandler, true);
    document.addEventListener('keydown', pendingGestureHandler, true);
  }

  function updateButtonUi() {
    btn.setAttribute('aria-pressed', isPlaying ? 'true' : 'false');
    btn.setAttribute('aria-label', isPlaying ? `Pause background music (${settings.title})` : `Play background music (${settings.title})`);
    labelEl.textContent = isPlaying ? 'Playing' : 'Music';
  }

  function stopAmbientSynth() {
    if (chordTimer) {
      clearInterval(chordTimer);
      chordTimer = null;
    }
    if (masterGain && audioCtx) {
      const now = audioCtx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setTargetAtTime(0.0001, now, 0.15);
    }
    setTimeout(() => {
      activeNodes.forEach((node) => {
        try {
          if (typeof node.stop === 'function') node.stop();
          node.disconnect();
        } catch {}
      });
      activeNodes = [];
    }, 350);
  }

  function startAmbientSynth() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    stopAmbientSynth();

    masterGain = audioCtx.createGain();
    const targetVol = Math.max(0.02, (settings.volume / 100) * 0.14);
    masterGain.gain.setValueAtTime(0.0001, audioCtx.currentTime);
    masterGain.gain.linearRampToValueAtTime(targetVol, audioCtx.currentTime + 1.2);

    const filter = audioCtx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 440;
    filter.Q.value = 0.7;

    filter.connect(masterGain);
    masterGain.connect(audioCtx.destination);
    activeNodes.push(filter, masterGain);

    // Warm ambient progression: Fmaj7 -> Dm7 -> Bbmaj7 -> C6
    const chords = [
      [174.61, 220.0, 261.63, 329.63],
      [146.83, 220.0, 261.63, 349.23],
      [116.54, 174.61, 220.0, 293.66],
      [130.81, 196.0, 261.63, 329.63]
    ];
    let step = 0;

    function playChord(freqs) {
      if (!audioCtx || !isPlaying) return;
      const now = audioCtx.currentTime;
      freqs.forEach((freq, idx) => {
        const osc = audioCtx.createOscillator();
        const noteGain = audioCtx.createGain();
        osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);

        noteGain.gain.setValueAtTime(0.0001, now);
        noteGain.gain.linearRampToValueAtTime(0.18 / freqs.length, now + 1.1);
        noteGain.gain.setValueAtTime(0.18 / freqs.length, now + 2.8);
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 4.4);

        osc.connect(noteGain);
        noteGain.connect(filter);
        osc.onended = () => {
          try {
            osc.disconnect();
            noteGain.disconnect();
          } catch {}
          activeNodes = activeNodes.filter((n) => n !== osc && n !== noteGain);
        };
        osc.start(now);
        osc.stop(now + 4.5);
        activeNodes.push(osc, noteGain);
      });
    }

    playChord(chords[step]);
    chordTimer = setInterval(() => {
      if (!isPlaying) return;
      step = (step + 1) % chords.length;
      playChord(chords[step]);
    }, 4000);
  }

  async function startMusic(isAuto = false) {
    if (isStarting || isPlaying) return;
    isStarting = true;
    try {
      if (useExternalAudio && audioEl) {
        try {
          await audioEl.play();
          isPlaying = true;
          removeGestureListeners();
          updateButtonUi();
          return;
        } catch (err) {
          if (err && err.name === 'NotAllowedError') {
            isPlaying = false;
            updateButtonUi();
            if (!userToggled) {
              armFirstGestureAutoplay();
            }
            return;
          }
          useExternalAudio = false;
        }
      }

      isPlaying = true;
      startAmbientSynth();
      if (isAuto && audioCtx && audioCtx.state === 'suspended') {
        try {
          await audioCtx.resume();
        } catch {}
        if (audioCtx.state === 'suspended') {
          isPlaying = false;
          stopAmbientSynth();
          updateButtonUi();
          if (!userToggled) {
            armFirstGestureAutoplay();
          }
          return;
        }
      }
      removeGestureListeners();
      updateButtonUi();
    } finally {
      isStarting = false;
    }
  }

  async function toggleMusic() {
    userToggled = true;
    removeGestureListeners();

    if (isPlaying) {
      isPlaying = false;
      if (audioEl && !audioEl.paused) {
        audioEl.pause();
      }
      stopAmbientSynth();
      updateButtonUi();
      return;
    }

    await startMusic(false);
  }

  btn.addEventListener('click', toggleMusic);
  updateButtonUi();
  if (settings.autoplay) {
    startMusic(true);
    if (useExternalAudio && audioEl && audioEl.readyState < 2) {
      audioEl.addEventListener('canplay', () => {
        if (!isPlaying && !userToggled && settings.autoplay) {
          startMusic(true);
        }
      }, { once: true });
    }
  }
}
