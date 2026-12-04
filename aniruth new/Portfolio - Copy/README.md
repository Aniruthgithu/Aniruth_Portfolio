# Haris Aniruth — Portfolio Website

A personal portfolio website for **Haris Aniruth**, B.Tech Information Technology student at St. Xavier's Catholic College of Engineering (SXCCE), Java Developer, AI-Powered Software Developer, Freelancer, and Joint Secretary of the BRIGITZ Association of IT.

Built with semantic HTML5, responsive CSS3 design tokens (Blue & Light Blue light theme, Midnight & Sky Blue dark theme), and vanilla JavaScript—without background audio.

---

## Features

- **Blue & Light Blue Light Theme**: Airy sky-blue backdrop (`#EBF4FF`), crisp white elevated cards, light-blue chips/badges (`#D6E9FF`), and high-contrast royal-blue accents (`#1351CE`), paired with a matching Midnight & Sky Blue dark theme.
- **Light & Dark Theme Toggle**: Syncs with visitor device preference on first visit and saves manual theme choices to `localStorage`.
- **Intro Splash Screen**: Typewriter welcome greeting with `sessionStorage` guard and `prefers-reduced-motion` support.
- **Interactive Projects & Achievements**: Category filter chips (`All`, `Web & Java`, `AI`, `IoT`), spotlight cards, dual-track milestone marquees, and accessible detail modals.
- **Event Photo Gallery & Lightbox**: 8 responsive 4:3 tiles showcasing hackathons, project expos, internship mentoring, and BRIGITZ leadership moments.
- **Contact Form**: Formats inquiries and copies them directly to clipboard with a quick LinkedIn messaging link.

---

## File Structure

```text
Portfolio - Copy/
├── index.html        # Complete semantic HTML5 structure
├── style.css         # Blue & Light Blue (Light) + Midnight & Sky Blue (Dark) styles
├── script.js         # Splash, theme toggle, modals, marquees, filters, and contact form
├── gallery/          # Verified team, hackathon, expo, and leadership event photos
└── README.md         # Documentation & customization notes
```

---

## Preview Locally

1. Open `index.html` directly in your browser, or
2. Start a local static server:
   ```bash
   python -m http.server 8000
   ```
   and visit `http://localhost:8000`.

---

## Optional Personalization

- **Portrait Photo**: Drop a portrait image named `photo.jpg` into the folder and reload—the `HA` monogram frame automatically displays `photo.jpg` once present.
- **Resume / GitHub / Email**: Add your resume PDF, GitHub profile link, and personal email in `index.html` and `script.js` whenever ready.
