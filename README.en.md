# dsh-550c-skin

[中文](README.md) | [English](README.en.md)

[![npm](https://img.shields.io/npm/v/dsh-550c-skin?style=flat-square&logo=npm&label=npm)](https://www.npmjs.com/package/dsh-550c-skin)
[![npm downloads](https://img.shields.io/npm/dm/dsh-550c-skin?style=flat-square&label=npm%20downloads%2Fmo)](https://www.npmjs.com/package/dsh-550c-skin)
[![npm total](https://img.shields.io/npm/dt/dsh-550c-skin?style=flat-square&label=npm%20downloads)](https://www.npmjs.com/package/dsh-550c-skin)
[![Stars](https://img.shields.io/github/stars/yannicksong0106/dsh-550c-skin?style=flat-square&logo=github&label=Stars)](https://github.com/yannicksong0106/dsh-550c-skin/stargazers)
[![Forks](https://img.shields.io/github/forks/yannicksong0106/dsh-550c-skin?style=flat-square&label=Forks)](https://github.com/yannicksong0106/dsh-550c-skin/forks)
[![Last commit](https://img.shields.io/github/last-commit/yannicksong0106/dsh-550c-skin?style=flat-square&label=last%20commit)](https://github.com/yannicksong0106/dsh-550c-skin/commits/master)
[![License](https://img.shields.io/github/license/yannicksong0106/dsh-550c-skin?style=flat-square&label=license)](LICENSE)

**Repaints the whole DeepSeek Harness shell as a 550C console.**

Five schemes (four 550C phosphor schemes plus a warm Paper light mode), a scan line, a vignette, independently selectable body type, and readout rails - the same look as the `dsh-550c-boot` intro.

![The main screen in amber](docs/preview-amber.png)

![The main screen in cyan](docs/preview-cyan.png)

![Paper (light theme)](docs/preview-paper.png)

---

## Features

### 🎨 Five schemes (calibrated for long coding sessions)

| Scheme | Feel |
| --- | --- |
| **White** | Clean and restrained P4 monochrome phosphor (default). |
| **Amber** | Cool dark ground with warm 550C amber accents. |
| **Green** | Classic P1 green phosphor monitor with separated syntax & diff hues. |
| **Cyan** | Cooler cold-cyan console palette. |
| **Paper** | Light theme: warm archival paper ground with ink-black type. |

Across all five schemes, Shiki syntax tokens, Git Diff add/del rows, error alerts, selection highlights and primary/secondary/tertiary text are individually calibrated to clear WCAG AA (≥ 4.5:1) so long code & log sessions stay comfortable. Choose **off** anytime to restore stock DSH.

### 📺 Screen treatment

- **Scan line**: a very faint horizontal banding, can be turned off
- **Vignette**: corners darkened so the middle draws the eye
- **Body type**: body copy can be sans or mono; code, terminal and HUD always remain monospace
- **Eye care**: a faint warm wash over the whole screen, cuts blue light (works on dark and paper alike)
- **Readout rails**: numbers in the shell are rewritten in console style

### 📊 Right sidebar instrument

The right column becomes a readout panel (each block toggles in settings):

| Block | What it is |
| --- | --- |
| **Dot-matrix mark** | The 550C logotype, lit cell by cell |
| **Point-cloud globe** | 9,500 land points, rotating at 9°/s |
| **Link status** | LINK ESTABLISHED / latency / host route |
| **System load** | CPU bar + a 16-core per-core matrix |

CPU comes from the Windows counter `% Processor Utility` — the same source Task
Manager uses, not `% Processor Time` (which reads 4% on a 16-core box and looks idle).

The panel stops drawing entirely when it is collapsed or the tab is switched away.

### ⚙️ Settings

Under **Settings → 550C → 外观 (Look)**:

- Pick a scheme, adjust the scan line and vignette, toggle monospace and the panel treatment
- **Applies live**, no restart
- **Remembers your choice**: the host half writes a state file and the client keeps a localStorage fallback

### 🔄 Update check

A **version** row in the settings page: it shows what you have, asks npm whether something newer exists, and can update in one click (on the desktop client it points you to Settings → Plugins instead).

### 🎬 Companion intro

The same suite ships a boot intro plugin:

> **[dsh-550c-boot](https://www.npmjs.com/package/dsh-550c-boot)** - the 550C boot animation, followed by an interactive UEG access-permission sequence.

The two plugins **install independently and have no code dependency**; when both are present, whichever loads first creates the 550C settings page and the other only mounts its own rows into that page's child slots. Installed on its own, the skin creates the page itself — the Look entry does not depend on boot.

---

## Stable contract area (cross-repo)

`dsh-550c-skin` and `dsh-550c-boot` ship independently and never import each other. The items below are the **only** cross-repo agreements; changing one means changing both, and both repositories' `scripts/check-skin-contract.mjs` verify them verbatim / structurally. Everything else is free to refactor.

### 1. Page coordination protocol

Both packages carry a byte-identical copy of `src/page-contract.js` (the checker compares a normalised sha).

- Public coordinator object: `window.__dsh550cSettingsPage = { owner, claimants }`
- **Whoever loads first creates** the `settings.section` page (id `550c`); the later one does not steal it and only mounts rows into the slots below
- The page is always registered through `ctx.slots.inject('settings.section', …)`: when the slot is not declared yet the callback simply waits — no timers
- The **first claimant after `settings.section` is declared becomes the owner**
- When the **owner is released** (disposer / plugin teardown / runtime unload), a surviving claimant **re-elects and rebuilds the page immediately**, so the entry never stays blank
- Two plugins claiming at once: JavaScript is single-threaded, so first come first served
- **Repeat apply / hot reload is idempotent**: re-claiming refreshes the same entry in place; registering the same id goes through `dsh550cSafeRegister` and **never throws**

### 2. The three stable slots

| slot | group | who mounts into it |
| --- | --- | --- |
| `settings.550c.item` | Look | skin (band 10..59); boot only places a ≥90 fallback row |
| `settings.550c.anim.550c` | 550C intro | boot (band 50..89) |
| `settings.550c.anim.ueg` | UEG login | boot (band 50..89) |

Third-party plugins may mount their own rows into these three slots. There is no orbit slot.

### 3. Other public symbols

| symbol | owner | meaning |
| --- | --- | --- |
| `--dsh-550c-*` | skin | the skin's published CSS custom properties (selection / code / diff / error / scan line, …), see "Public contract" below |
| `__dsh550cSkinVersion` | skin | the installed version injected by the host half; the only signal boot reads to decide whether the skin is present |
| `splashPlayed` | boot | a flag on `window.__dsh550cState`: whether this page already auto-played the intro |

The page shell (tabs / tablist / tab / tabpanel / summary / pill switcher) and the child slot declarations are deliberately duplicated in both packages, and pinned by the cross-repo tests so they cannot drift.

---

## Versions

| Version | Date | In one line |
| --- | --- | --- |
| **0.1.0-beta.8** | 2026-12-06 | Equal idempotent page election, stable public tokens, calibrated coding/diff palettes, font decoupling, external-skin/wallpaper yielding protocol |
| 0.1.0-beta.7 | 2026-11-15 | Keep look settings row orders inside the 10..59 cross-repo band |
| 0.1.0-beta.6 | 2026-11-11 | Right sidebar instrument; macOS window-drag and TPS readout fixes |
| 0.1.0-beta.5 | 2026-10-28 | Brightness slider + paper theme |
| 0.1.0-beta.4 | 2026-10-26 | Performance release: no more 30% CPU while the skin is on |

Full history in [CHANGELOG.md](CHANGELOG.md).

## Install

```bash
npm i dsh-550c-skin
```

Or inside DSH: **Settings → Plugins → install** `dsh-550c-skin@latest`, then restart the client.

---

## Usage

```
Settings → 550C → 外观 (Look)
  scheme       off / white / amber / green / cyan / paper
  CRT          full / scan line only / vignette only / off
  panels       full / sidebar / grid / off
  body type    sans / mono (code, terminal and HUD always stay mono)
  right dash   master switch · globe / link / system toggles
  brightness   -60 … 60
  eye care     on / off
  version      installed version · check for updates
```

---

## Public contract (for other plugins)

### Stable contract area

These names may be depended on across releases; breaking them is an API break. Colours
are valid CSS colours and fonts are complete `font-family` values.

- Semantic colours: `--dsh-550c-accent`, `--dsh-550c-accent-strong`, `--dsh-550c-accent-dim`
- Surfaces: `--dsh-550c-bg`, `--dsh-550c-panel`, `--dsh-550c-border`
- Text: `--dsh-550c-text`, `--dsh-550c-text-secondary`, `--dsh-550c-text-tertiary`
- Selection: `--dsh-550c-selection-bg`, `--dsh-550c-selection-text`
- Code: `--dsh-550c-code-bg`, `--dsh-550c-code-text`
- Diff: `--dsh-550c-diff-add-bg`, `--dsh-550c-diff-add-text`, `--dsh-550c-diff-del-bg`, `--dsh-550c-diff-del-text`
- Error: `--dsh-550c-error`, `--dsh-550c-error-bg`
- CRT: `--dsh-550c-scanline`
- Fonts: `--dsh-550c-font-body`, `--dsh-550c-font-code`, `--dsh-550c-font-terminal`, `--dsh-550c-font-hud`

They are written on `<html>` only while the 550C skin is active and are all removed
when it is switched off or yields to an external host.

### Free-refactor area

`--c-*`, internal attributes, `.c-*` nodes, settings-row DOM and the skin's instrument
implementation are not public. They may be refactored without a major release and must
not be read or overridden by other plugins.

### Host-yield protocol

- `html[data-dsh-skin]`: when present with a value other than `550c` / `dsh-550c`, 550C
  retracts all public (`--dsh-550c-*`) and private (`--c-*`) tokens, the DSH token ladder,
  stylesheet, dark-mode guard (without clobbering a foreign dark skin's `body[data-ds-dark-theme]`),
  and all 550C DOM decorations; it restores itself cleanly when the attribute disappears.
- `body[data-we-wallpaper]`: suspends CRT scan/vignette/bloom, grid, eye-care and lift
  layers while leaving the palette to 550C.
- Both are continuously observed through `MutationObserver`, so a host loaded after the
  skin still receives the correct yielding behaviour.
- `.c-crt/.c-eye/.c-lift` all remain below the boot splash's `2147482000` z-index.

---

## Known limitations

- **No self-update on the desktop client** (the desktop profile is managed exclusively by the app) - the update check points you to Settings → Plugins
- This is a **beta** (`0.1.0-beta.8`); scheme details will still be adjusted, except for the stable contract area

---

## License and credits

MIT © [Ziyang Song](https://github.com/yannicksong0106)

The colour scheme originated in **[Voidpocket](https://github.com/Voidpocket)**'s 550C intro animation; the skin plugin is by **Ziyang Song**. See [CREDITS.md](CREDITS.md).
