<div align="center">

# dsh-550c-skin

**Repaints DeepSeek Harness into a classic 550C phosphor console — or a standalone UEG aerospace command workspace.**

[简体中文](README.md) · [English](README.en.md)

[![npm](https://img.shields.io/npm/v/dsh-550c-skin?style=flat-square&logo=npm&label=npm&color=d97706)](https://www.npmjs.com/package/dsh-550c-skin)
[![npm downloads](https://img.shields.io/npm/dm/dsh-550c-skin?style=flat-square&label=downloads%2Fmo)](https://www.npmjs.com/package/dsh-550c-skin)
[![npm total](https://img.shields.io/npm/dt/dsh-550c-skin?style=flat-square&label=total%20downloads)](https://www.npmjs.com/package/dsh-550c-skin)
[![Stars](https://img.shields.io/github/stars/yannicksong0106/dsh-550c-skin?style=flat-square&logo=github&label=Stars)](https://github.com/yannicksong0106/dsh-550c-skin/stargazers)
[![Forks](https://img.shields.io/github/forks/yannicksong0106/dsh-550c-skin?style=flat-square&label=Forks)](https://github.com/yannicksong0106/dsh-550c-skin/forks)
[![License](https://img.shields.io/badge/license-MITNC--1.0-red?style=flat-square)](LICENSE)

[Gallery](#-gallery) · [UEG Workspace](#-standalone-ueg-aerospace-skin) · [550C Palettes](#-five-classic-550c-palettes) · [Dashboard](#-screen-treatment--right-sidebar-instrument) · [Install](#-install) · [Settings](#-settings-overview) · [Public Contract](#-public-contract--host-yield-protocol) · [Changelog](CHANGELOG.md)

<br>

<img src="docs/preview-amber.png" alt="550C Amber phosphor console" width="100%" />

<sub>Five coding-calibrated classic 550C schemes (including warm Paper daylight mode, CRT treatment &amp; 16-thread telemetry) plus a brand-new standalone UEG aerospace skin (5 dark/light palettes, live Wandering Earth backdrop, 620ms portable identity workbench &amp; interactive photoreal / 32K GPU particle 3D Earth) — matching <code>dsh-550c-boot</code>.</sub>

</div>

---

## 🖼 Gallery

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/preview-amber.png" alt="Amber scheme" width="100%" /><br>
      <sub><b>Amber</b> · Cool dark ground with warm 550C phosphor highlights</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/preview-cyan.png" alt="Cyan scheme" width="100%" /><br>
      <sub><b>Cyan</b> · Crisp, modern telemetry console tone</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="middle">
      <img src="docs/dash-real.png" alt="Right sidebar telemetry instrument" height="420" /><br>
      <sub><b>Right Sidebar Instrument · Dark</b> · 9,500-dot globe &amp; 16-thread CPU matrix</sub>
    </td>
    <td width="50%" align="center" valign="middle">
      <img src="docs/dash-paper.png" alt="Paper daylight theme" height="420" /><br>
      <sub><b>Paper · Daylight Mode</b> · Warm archival ground with high-contrast ink</sub>
    </td>
  </tr>
</table>

---

## 🛰️ Standalone UEG Aerospace Skin

A completely independent modern aerospace visual system with its own dedicated section under **Settings → 550C → 外观 (Look)** — fully isolated from classic 550C CRT scan lines and paired naturally with `dsh-550c-boot`'s three-act UEG boot sequence:

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🪪 620ms Portable Identity Workbench &amp; 5 Palettes</h3>
      <ul>
        <li><b>Streaming Access Verification</b>: expanding the left sidebar plays a smooth 620ms <code>UEG ACCESS PERMIT</code> biometric wave → layered mount stream → portable workbench transition</li>
        <li><b>Expandable Credentials Drawer</b>: compact ID bar stays pinned at top; click anytime to reveal full permit metadata, theme-adaptive QR code, and quick palette dots</li>
        <li><b>Zero-Flicker 5-Palette Hot-Swap</b>: <b>Deep Black (default) / Deep Blue / Dark Red / Warm Gold / Light Gray (daylight mode)</b> — syncing titlebar, both sidebars, emblem &amp; QR seamlessly</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🌍 Live Wandering Earth &amp; 32K GPU Particle Globe</h3>
      <ul>
        <li><b>Thrust-Pole Dynamic Backdrop</b>: bundled Blender-rendered Wandering Earth thrust-pole loop with frameless <code>UEG // COMMAND LINK</code> composer telemetry</li>
        <li><b>Reasoning effort</b> — Drag the Wandering Earth and release to apply a level, click a diamond, or use the arrow keys. The slider fills the space between the toolbar controls. While it is available, it replaces the effort row in the model menu and the level beside the model name. The top strip shows throughput independently.</li>
        <li><b>Right-Sidebar <code>UEG // OPS DECK</code></b>: real-time WebGL 3D Wandering Earth with pointer-drag 3D orbit controls and live <code>NEURAL UPLINK</code> waveform</li>
        <li><b>Dual Render Modes</b>: one-click toggle between <b>Photoreal</b> (atmosphere, city lights &amp; equatorial engine belt) and <b>32,000 Pure GPU Particles</b> with hardware depth sorting</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🎨 Five Classic 550C Palettes

Across all five schemes, Shiki syntax tokens, Git Diff add/del rows, error alerts, selection highlights, and primary/secondary/tertiary text are individually calibrated to clear **WCAG AA (≥ 4.5:1)** for long coding and log-reading sessions. Switch to **off** anytime to restore stock DSH.

| Scheme | Tone | Character |
| --- | :---: | --- |
| **White (default)** | Dark | Clean, restrained P4 monochrome phosphor for everyday coding |
| **Amber** | Dark | Cool dark ground with signature 550C amber accents |
| **Green** | Dark | Classic P1 green phosphor monitor with distinct syntax &amp; diff channels |
| **Cyan** | Dark | Cold-cyan modern console palette |
| **Paper** | Light | Warm archival paper (`#f3efe6`) with ink-black text (`#1c1b19`), zero bloom |

---

## ✨ Screen Treatment & Right Sidebar Instrument

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📺 Screen &amp; Typography</h3>
      <ul>
        <li><b>CRT Treatment</b>: toggle scan line and vignette together or independently</li>
        <li><b>Decoupled Body Type</b>: pick sans or mono for prose while code, terminal &amp; HUD always stay monospace</li>
        <li><b>Full-Screen Brightness</b>: dark schemes brighten via <code>screen</code> (<code>0…+60</code>); Paper dims via <code>multiply</code> (<code>-60…0</code>)</li>
        <li><b>Eye Care Wash</b>: subtle warm multiply wash reducing blue light across dark &amp; light modes</li>
        <li><b>Zero Idle Burn</b>: pauses CSS animations when backgrounded and halts canvas drawing when collapsed</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📊 Right Sidebar Instrument</h3>
      <ul>
        <li><b>550C Dot-Matrix Mark</b>: lights cell by cell and breathes subtly while active</li>
        <li><b>Point-Cloud Globe</b>: 9,500 Natural Earth land points rotating smoothly at 9°/s</li>
        <li><b>Link Status</b>: live host-route latency &amp; real-time model throughput readouts</li>
        <li><b>System Load</b>: CPU bar + 16-core matrix backed by Windows <code>% Processor Utility</code> (matching Task Manager)</li>
        <li><b>Modular Toggles</b>: independently enable/hide the globe, link, and system blocks</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🚀 Install

### In DSH (Recommended)

Open **Settings → Plugins → Install**:

```text
dsh-550c-skin@latest
```

Restart the client after installation.

### Via CLI

```bash
npm i dsh-550c-skin
```

---

## 🎛️ Settings Overview

All controls live under **Settings → 550C → 外观 (Look)** and apply immediately without restart:

| Control | Options |
| --- | --- |
| **Standalone UEG Skin** | Dedicated section: master toggle, **5 palettes (Deep Black / Deep Blue / Dark Red / Warm Gold / Light Gray)**, live Earth backdrop, UEG brand swap, command bar &amp; portable sidebar |
| **Classic 550C Scheme** | `off` / `white` / `amber` / `green` / `cyan` / `paper` |
| **CRT** | `full` / `scan line only` / `vignette only` / `off` (classic 550C only) |
| **Panels** | `full` / `sidebar` / `grid` / `off` |
| **Body type** | `sans` / `mono` (code, terminal &amp; HUD always stay monospace) |
| **Right dash** | Master switch + individual toggles for globe / link / system (switches automatically to `UEG // OPS DECK` 3D Wandering Earth in UEG mode) |
| **Brightness** | Slider `-60 … +60` (range adapts automatically to dark vs light modes) |
| **Eye care** | `on` / `off` |
| **Version** | Installed version &amp; live npm update check |

---

## 🎬 Companion Intro & Releases

<table>
  <tr>
    <td>
      <b><a href="https://github.com/yannicksong0106/dsh-550c-boot">dsh-550c-boot</a></b>
      &nbsp;·&nbsp;
      <a href="https://www.npmjs.com/package/dsh-550c-boot">npm</a><br>
      Companion boot intro plugin: 550C splash (5 speed presets + 200 MB IndexedDB music library) + interactive 3-act UEG authorization (bilingual EN/ZH voices + voice-ducking BGM).<br>
      <sub>Zero code dependency between the two plugins — standalone skin creates the full 550C settings page on its own, and co-installed plugins coordinate via equal page election.</sub>
    </td>
  </tr>
</table>

### Recent Versions

| Version | Date | Highlights |
| --- | --- | --- |
| **0.1.0-beta.11** | 2026-12-20 | UEG Earth slider for reasoning effort, a cleaner model menu, improved model detection and version-aware theme checks |
| **0.1.0-beta.10** | 2026-12-14 | Fix issue #4 (dynamic model-catalog reasoning efforts with `medium`/`xhigh`/`max`, DSH 0.3.x &amp; 0.2.x + Cordis v4 safe), cold-steel heavy-industry UEG sidebars, and physically accurate 3D Earth propulsion engine clusters |
| 0.1.0-beta.9 | 2026-12-12 | Standalone UEG aerospace skin: 5 zero-flicker dark/light palettes, 620ms portable identity workbench, live Wandering Earth backdrop, WebGL photoreal &amp; 32K pure GPU particle 3D Earth (with frameless daylight optical rendering), full desktop titlebar/rightbar tone sync |
| 0.1.0-beta.8 | 2026-12-06 | Equal idempotent page election, stable public `--dsh-550c-*` tokens, WCAG AA coding palettes, font decoupling, external-skin/wallpaper yield protocol |
| 0.1.0-beta.7 | 2026-11-15 | Keep Look settings row orders inside the `10..59` cross-repo band |
| 0.1.0-beta.6 | 2026-11-11 | Right sidebar instrument; macOS window-drag and DSH 0.2.2 TPS readout fixes |
| 0.1.0-beta.5 | 2026-10-28 | Brightness exposure slider + Paper daylight theme + eye care wash |
| 0.1.0-beta.4 | 2026-10-26 | Performance release: eliminates compositor repaint churn and pauses in background |

Full history in [CHANGELOG.md](CHANGELOG.md).

---

## 🧩 Public Contract & Host-Yield Protocol

<details>
<summary><b>Expand public CSS token API, host-yield protocol, and cross-repo coordination contract</b></summary>

### 1. Stable Public Tokens (for other plugins)

Written on `<html>` only while the 550C skin is active and completely cleared when switched off or yielding to an external host:

| Group | Custom Properties |
| --- | --- |
| **Accent** | `--dsh-550c-accent`, `--dsh-550c-accent-strong`, `--dsh-550c-accent-dim` |
| **Surfaces** | `--dsh-550c-bg`, `--dsh-550c-panel`, `--dsh-550c-border` |
| **Text** | `--dsh-550c-text`, `--dsh-550c-text-secondary`, `--dsh-550c-text-tertiary` |
| **Selection &amp; Code** | `--dsh-550c-selection-bg`, `--dsh-550c-selection-text`, `--dsh-550c-code-bg`, `--dsh-550c-code-text` |
| **Git Diff** | `--dsh-550c-diff-add-bg`, `--dsh-550c-diff-add-text`, `--dsh-550c-diff-del-bg`, `--dsh-550c-diff-del-text` |
| **Error &amp; CRT** | `--dsh-550c-error`, `--dsh-550c-error-bg`, `--dsh-550c-scanline` |
| **Typography** | `--dsh-550c-font-body`, `--dsh-550c-font-code`, `--dsh-550c-font-terminal`, `--dsh-550c-font-hud` |

> `--c-*`, internal attributes, `.c-*` DOM nodes, and dashboard internals are private and may be refactored without notice.

### 2. Host-Yield Protocol

- **`html[data-dsh-skin]`**: when present with any value other than `550c` / `dsh-550c`, 550C immediately retracts all public &amp; private tokens, the DSH token ladder, stylesheet, dark-mode guard (without clobbering foreign dark themes' `body[data-ds-dark-theme]`), and all 550C DOM decorations; restores cleanly when the attribute disappears.
- **`body[data-we-wallpaper]`**: suspends CRT scan/vignette/bloom, grid, eye-care, and lift layers while keeping the 550C palette active.
- Both attributes are watched continuously via `MutationObserver`; `.c-crt` / `.c-eye` / `.c-lift` stay strictly below the boot splash's `2147482000` z-index.

### 3. Cross-Repo Page Coordination (`dsh-550c-skin` ↔ `dsh-550c-boot`)

Both packages ship a byte-identical `src/page-contract.js` verified by `scripts/check-skin-contract.mjs`:

- Coordinator: `window.__dsh550cSettingsPage = { owner, claimants }` — first loader creates `settings.section` (`id: 550c`), and a surviving claimant re-elects immediately if the owner unloads.
- Three stable slots: `settings.550c.item` (skin `10..59`, boot fallback `≥90`), `settings.550c.anim.550c` (boot `50..89`), `settings.550c.anim.ueg` (boot `50..89`). No orbit slot exists.
- Other public symbols: `__dsh550cSkinVersion` (skin host injection) and `splashPlayed` (boot flag).

</details>

---

## 📌 Known Limitations

- **Desktop updates**: the desktop profile is managed exclusively by the app; the update check guides you to **Settings → Plugins**.
- **Beta releases** may refine the visuals while keeping public tokens and cross-package contracts backwards-compatible.

---

<div align="center">

Starting with 0.1.0-beta.11, new original work by Ziyang Song is licensed under [MITNC-1.0](LICENSE). Previously MIT-licensed work and third-party contributions retain their original terms. See [CREDITS.md](CREDITS.md).

© [Ziyang Song](https://github.com/yannicksong0106) · Original palette from [Voidpocket](https://github.com/Voidpocket) · See [CREDITS.md](CREDITS.md)

</div>
