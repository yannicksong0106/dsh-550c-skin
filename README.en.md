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

Four phosphor schemes, a scan line, a vignette, monospace type and readout rails - the same look as the `dsh-550c-boot` intro.

![The main screen in amber](docs/preview-amber.png)

![The main screen in cyan](docs/preview-cyan.png)

![Paper (light theme)](docs/preview-paper.png)

---

## Features

### 🎨 Five phosphor schemes

| Scheme | Feel |
| --- | --- |
| **Amber** | Default. An old CRT terminal, warm phosphor. |
| **Green** | The classic monochrome monitor. |
| **Cyan** | Cooler, closer to a modern console. |
| **White** | Clean and restrained - good in daylight. |
| **Paper** | Light theme: warm paper background, ink-black type |

There is also **off**, which puts DSH's own look back.

### 📺 Screen treatment

- **Scan line**: a very faint horizontal banding, can be turned off
- **Vignette**: corners darkened so the middle draws the eye
- **Monospace**: readouts, serials and code all line up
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

The two plugins **install independently and have no code dependency**; when both are present, the 550C settings page is owned by boot and the skin only adds its own rows to it.

---

## Versions

| Version | Date | In one line |
| --- | --- | --- |
| **0.1.0-beta.6** | 2026-11-11 | Right sidebar instrument; macOS window-drag and TPS readout fixes |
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
  scheme     amber / green / cyan / white / off
  scan line  on / off
  vignette   on / off
  monospace  on / off
  panels     full / sidebar / grid / off
  version    installed version · check for updates
```

---

## Known limitations

- **No self-update on the desktop client** (the desktop profile is managed exclusively by the app) - the update check points you to Settings → Plugins
- This is a **beta** (`0.1.0-beta.1`); scheme details will still be adjusted

---

## License and credits

MIT © [Ziyang Song](https://github.com/yannicksong0106)

The colour scheme originated in **[Voidpocket](https://github.com/Voidpocket)**'s 550C intro animation; the skin plugin is by **Ziyang Song**. See [CREDITS.md](CREDITS.md).
