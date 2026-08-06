# forged-kit — Arath Industries brand spec for Forged Tools

Purpose: a single CSS file (`forged.css`, no build step, no external requests) that lets a
standalone tool repo (static GitHub Pages site) adopt the arath.site brand chrome without
importing the portfolio site's Tailwind pipeline.

**Upstream source of truth: the portfolio-website repo**
(`Automation_Station/Projects/portfolio-website/`, deployed at https://www.arath.site).
Every value below was extracted from that source, not invented. If the site's design
changes, this kit follows; the kit never leads.

**Theming: the site is dark-only.** `globals.css` defines no light theme and no
`prefers-color-scheme` handling; `body` background is hardcoded `#030201`. The kit is
therefore dark-only.

## Token table

Provenance paths are relative to `portfolio-website/src/`.

| Token | Value | Provenance |
|---|---|---|
| `--fk-bg` | `#030201` | `app/globals.css` `body` |
| `--fk-surface` | `#090706` | `app/globals.css` `:root --background`; `components/Header.tsx` `bg-[#090706]/80` |
| `--fk-card-bg` | `rgba(13,11,10,0.6)` | `app/globals.css` `.neon-card` |
| `--fk-card-bg-tint` | `rgba(255,136,0,0.02)` | `app/forged/tools/page.tsx` card `bg-[rgba(255,136,0,0.02)]` |
| `--fk-text` | `#e0e0e0` | `app/globals.css` `:root --foreground` |
| `--fk-text-dim` | `#9ca3af` | Tailwind `text-gray-400`, used site-wide for body copy |
| `--fk-text-faint` | `rgba(255,255,255,0.46)` | `app/globals.css` `.white-neon` color (upstream `0.35`; raised 2026-07-25 to the WCAG 4.5:1 floor — see "Contrast divergence" below) |
| `--fk-accent` | `#FF8800` | `app/globals.css` `:root --neon` |
| `--fk-accent-deep` | `#994400` | `app/globals.css` `:root --neon-deep` |
| `--fk-accent-rgb` | `255, 136, 0` | `app/globals.css` `:root --neon-r/g/b` |
| `--fk-accent-dim` | `rgba(255,136,0,0.73)` | `app/forged/tools/page.tsx` chip `color` (upstream `0.7`; raised 2026-07-25 — see "Contrast divergence" below) |
| `--fk-accent-faint` | `rgba(255,136,0,0.71)` | `components/Footer.tsx` copyright color (upstream `0.35`; raised 2026-07-25 — see "Contrast divergence" below) |
| `--fk-border-neutral` | `rgba(255,255,255,0.06)` | `app/globals.css` `.neon-card` border |
| `--fk-border-faint` | `rgba(255,136,0,0.08)` | `components/Header.tsx` `borderBottom` |
| `--fk-border-soft` | `rgba(255,136,0,0.12)` | `app/forged/tools/page.tsx` card border |
| `--fk-border-strong` | `rgba(255,136,0,0.35)` | `app/forged/tools/page.tsx` card hover border |
| `--fk-chip-bg` | `rgba(255,136,0,0.08)` | `app/forged/tools/page.tsx` chip `background` |
| `--fk-btn-filled-bg` | `rgba(255,136,0,0.2)` | `app/globals.css` `.neon-btn-filled` |
| `--fk-btn-filled-bg-hover` | `rgba(255,136,0,0.35)` | `app/globals.css` `.neon-btn-filled:hover` |
| `--fk-btn-bg-hover` | `rgba(255,136,0,0.15)` | `app/globals.css` `.neon-btn:hover` |
| `--fk-font-sans` | Inter + system fallbacks | `app/layout.tsx` (`next/font` Inter → `--font-inter`) |
| `--fk-font-mono` | JetBrains Mono + system fallbacks | `app/layout.tsx` (`next/font` JetBrains_Mono); `globals.css` `h1,h2,h3` |
| `--fk-radius-sm` | `0.25rem` | Tailwind `rounded` on chips (`app/forged/tools/page.tsx`) |
| `--fk-radius-btn` | `0.375rem` | `app/globals.css` `.neon-btn` `border-radius` |
| `--fk-radius-card` | `0.5rem` | `app/globals.css` `.neon-card`; Tailwind `rounded-lg` on tool cards |
| `--fk-glow-btn` / `-hover` | see `forged.css` | `app/globals.css` `.neon-btn` / `:hover` box-shadow |
| `--fk-glow-btn-filled` / `-hover` | see `forged.css` | `app/globals.css` `.neon-btn-filled` / `:hover` |
| `--fk-glow-card-hover` | see `forged.css` | `app/globals.css` `.neon-card:hover` |
| `--fk-glow-divider` | see `forged.css` | `app/globals.css` `.neon-divider`; `components/Footer.tsx` divider |
| `--fk-glow-text` | see `forged.css` | `app/globals.css` `.neon-text` text-shadow |
| `--fk-container-max` | `64rem` | site containers range `max-w-3xl` (48rem) to `max-w-5xl` (64rem) |
| `--fk-pad-x` | `1rem` | Tailwind `px-4` base container padding |
| `--fk-card-pad` | `1.5rem` | Tailwind `p-6` on tool cards |
| `--fk-gap` | `1.5rem` | Tailwind `space-y-6` between tool cards |

Fonts: the kit ships no webfont. On a static Pages site the stacks resolve to Inter /
JetBrains Mono only if the tool loads them itself (self-hosted or Google Fonts `<link>`);
otherwise system-ui / ui-monospace render. Both outcomes are acceptable; the mono/sans
split carries the brand more than the exact face.

## Contrast divergence (2026-07-25)

Three text-token alphas diverge from the upstream site values on purpose. The upstream
figures fail WCAG 2.1 AA (4.5:1) for the small text they color in the kit: `--fk-text-faint`
0.35 computed 3.09:1 on the header band, `--fk-accent-faint` 0.35 computed 1.86:1 on the
page, `--fk-accent-dim` 0.7 computed 4.44:1 on chip fill. The kit values (0.46 / 0.71 /
0.73) are the measured floors that clear 4.5:1 over every dark backdrop those tokens ship
on across the three consumer tools — chip fill on the page, on `.fk-card`, on the card
tint, and on `#0d0b0a` panels; footer text on `--fk-bg` and on `--fk-surface`. The
upstream site (arath.site) has not been changed; if it adopts these floors, restore the
provenance rows above to plain references. Ratios are flat-composite computations —
`backdrop-filter` blur under the sticky header can composite lower with bright content
scrolled beneath (analytic bound ≈4.0:1); treat the header figure as at-rest.

## Component class API

| Class | Element | Purpose |
|---|---|---|
| `.fk-page` | `<body>` or top wrapper | Dark canvas: background, text color, sans stack, column flex (pins footer) |
| `.fk-header` | `<header>` | Slim sticky top band, blurred surface, faint orange hairline bottom |
| `.fk-header-title` | child of header | Tool name, mono bold, neon glow |
| `.fk-header-link` | child of header | Right-side link → https://www.arath.site/forged/tools |
| `.fk-card` | `<article>`/`<div>` | Panel: dark fill, soft orange border, glow on hover |
| `.fk-chip` | `<span>` | Small mono tag (orange tint fill, dim orange text) |
| `.fk-chip-preview` | `<span>` with `.fk-chip` | Status variant ("early preview"): adds hairline accent border. Note: on the live site status and tag chips share identical styling; the border is a kit-level differentiator |
| `.fk-btn` | `<a>`/`<button>` | Outline neon button (site `neon-btn`) |
| `.fk-btn-filled` | `<a>`/`<button>` | Filled neon button (site `neon-btn-filled`) |
| `.fk-footer` | `<footer>` | Maker's mark: gradient hairline divider, mono text "A Forged Tool · © Arath Industries" linking to https://www.arath.site |

## Usage rules

A tool counts as **dressed** when it adopts:

1. `.fk-page` on its body/wrapper (background + text tokens),
2. `.fk-header` with the tool name and the "Forged Tools" link,
3. `.fk-footer` maker's mark,
4. the accent family (`--fk-accent*`, `--fk-border-*`) on its own chrome —
   nav, primary buttons, section headers.

**Stays tool-local:** domain visualization styling (truss diagrams, simplex tableaus,
plots, KaTeX output), the tool's own layout system, and any large existing stylesheet.
The kit deliberately styles nothing outside `.fk-*` selectors, so it can be added to a
tool without overriding existing rules. Load order does not matter; specificity is
single-class throughout.

**Not in scope by design:** brick-wall/grain textures, neon flicker animation, mouse-glow,
white-neon surge effects — those are portfolio-site atmosphere, too heavy for tool chrome.

## Interaction contract — step player

The kit now covers interaction as well as look. Tools whose engines emit worked
step-by-step solutions present them through the shared step player:
`step-player.js` + `step-player.css` (vendored alongside `forged.css`), driven by a
StepScript JSON document. Contract spec, script format, player API, and the
`fk-hl-*` highlight classes: **[PLAYER.md](PLAYER.md)**. End-to-end reference page:
[`player-demo.html`](player-demo.html).

## Favicon registry

One vector mark per property, all on the same geometry: 32×32 viewBox, near-black
rounded square (`#030201`, rx 6), single accent-orange (`#FF8800`) motif drawn at
stroke-width 2.5. Tag convention (every page, after `<title>`):
`<link rel="icon" type="image/svg+xml" href="favicon.svg">` (relative to the page).

| Property | Motif | File | Since |
|---|---|---|---|
| statics-tutor | truss triangle with node dots | `favicon.svg` (repo root) | 2026-07-25 |
| lp-lab | feasible-region polygon, optimum vertex dot | `favicon.svg` (repo root) | 2026-08-06 |
| diffeq-tutor | series sigma | `favicon.svg` (repo root) | 2026-08-06 |
| arathindustries.com | site brand icon (`favicon.ico`, Next.js `src/app/`) | portfolio-website repo | pre-2026-07 |

Not yet marked: modulab, wdwtwa-site (its favicon-404 polish item rides the deferred
wdwtwa batch). New tools copy any of the three SVGs above and swap the motif path.
