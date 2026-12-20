window.__ModuleLoader__.load({
	id: "dsh-550c-skin",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		//#region part 1
		/**
		 * The four 550C phosphor schemes, and the mapping from them onto DSH's
		 * `--dsw-*` token ladder.
		 *
		 * The animation's own palette is the authority here, not a designer's
		 * reinterpretation of it: every primitive below is copied from the port
		 * (`src/assets.js` in dsh-550c-boot defines `--amber/#e8a020`, `--bg/#050403`,
		 * `--text/#d8c090`, …) or from that port's opt-in scheme blocks in
		 * `src/enhance.js`. The skin exists so the chat UI reads as the same machine as
		 * the splash, which only works if both halves resolve the same literals.
		 *
		 * Geometry of the mapping, i.e. why this is a *ladder* and not 200 literals:
		 *
		 *   surfaces   bg-base → the animation's `--bg`; layer-1 → `--bg-panel`;
		 *              layer-2 → `--bg-win`; everything else is a mix between those
		 *              three and the accent, so a new scheme is 20 numbers, not 200.
		 *   ink        label-primary → `--text`; secondary/tertiary/caption/dimmed walk
		 *              down a ramp to `--text-dim` and `--text-faint`. These are the
		 *              only values where legibility wins over fidelity: the port's
		 *              `--text-faint` (#4a3f28) is a *decorative* colour in the splash
		 *              (it draws 1px rules), and using it for UI captions drops under
		 *              3:1 contrast, so captions sit one step brighter.
		 *   accent     brand-primary and the whole interactive/border ladder derive
		 *              from `--amber`, which is what makes hover, focus, the send
		 *              button and the active nav item all glow the same colour.
		 *   state      error/success/warn reuse the port's `--red` / `--green`, so a
		 *              failed tool call and the splash's red phase-banner agree.
		 *
		 * Two constraints from the host side (`dsh-client-ui-layout`'s ThemePresenter):
		 * a registered theme's `tokens` is a flat `name → string` map — NOT the
		 * `{light, dark}` pair shape `theme.overrideTokens` wants — and the presenter
		 * writes its own snapshot to `<body>` on every apply, removing whatever it
		 * recorded last time. The ladder therefore does NOT ride on the theme service:
		 * it is written as a stylesheet rule, `html[data-550c] body { … }`, which is why
		 * these values outrank the app's own `body` declarations and nothing can retract
		 * them. See `applyLadder` in `src/client.js` for the full reasoning.
		 *
		 * The dark marker (`body[data-ds-dark-theme]`) is the one thing that CANNOT be
		 * done this way, because it is an attribute and no stylesheet can set one. It is
		 * re-asserted by `holdDarkMode` instead, and that matters here: DSH declares 213
		 * custom properties only under that attribute, so with it missing every token
		 * this ladder does not itself declare falls back to its light value.
		 */

		/** `#rrggbb` → `[r, g, b]`; tolerant of `#rgb` and any case. */
		function channels(hex) {
		  let body = hex.replace('#', '')
		  if (body.length === 3) body = body[0] + body[0] + body[1] + body[1] + body[2] + body[2]
		  return [parseInt(body.slice(0, 2), 16), parseInt(body.slice(2, 4), 16), parseInt(body.slice(4, 6), 16)]
		}

		/** The accent as `r,g,b`, for the glow recipes that need a raw triple. */
		function rgbTriple(hex) {
		  return channels(hex).join(',')
		}

		/** Accent at a given alpha, as `rgba(...)`. The workhorse for every tint. */
		function alpha(hex, amount) {
		  return 'rgba(' + rgbTriple(hex) + ',' + String(amount) + ')'
		}

		/** Linear mix of two hex colours; `amount` is how much of `b` lands in the result. */
		function mix(a, b, amount) {
		  const left = channels(a)
		  const right = channels(b)
		  const out = left.map((value, index) => Math.round(value + (right[index] - value) * amount))
		  return '#' + out.map((value) => value.toString(16).padStart(2, '0')).join('')
		}

		/**
		 * 亮度：一个**全局曝光层**的参数。
		 *
		 * 为什么不是逐通道改 token：token 只覆盖 DSH 自己的颜色变量，图片、代码高亮、
		 * 边框、阴影、我们自己的 CRT 层都改不到 —— 调了半天"整体"其实没动。
		 * 所以这里返回一层盖住整个界面的滤镜层：
		 *
		 *   screen + 白色     加法提亮（黑也被抬起来，不会像 brightness() 那样对黑无效）
		 *   multiply + 黑色   乘法压暗（纸白在强光下用）
		 *
		 * alpha 取 mag/255：screen 在暗部近似"每通道 +mag"，和最初那套加性抬升数值一致，
		 * 但现在盖的是整块屏幕。
		 */
		const LIGHTNESS_MAX = 60

		/** 某套配色允许的亮度区间；滑块两端直接读这个。 */
		function lightnessRange(scheme) {
		  return scheme.tone === 'light' ? { min: -LIGHTNESS_MAX, max: 0 } : { min: 0, max: LIGHTNESS_MAX }
		}

		/** 档位 → 曝光层参数（纯函数，测试直接钉数值）。 */
		function lightnessOverlay(level, tone) {
		  // 亮色主题只保留"压暗"这一半：正数一律当 0，否则纸白会被提亮成一片白。
		  const n = tone === 'light' ? Math.min(0, Number(level) || 0) : Number(level) || 0
		  const mag = Math.min(LIGHTNESS_MAX, Math.abs(n))
		  const up = n > 0
		  return {
		    blend: up ? 'screen' : 'multiply',
		    color: up ? '#ffffff' : '#000000',
		    alpha: Math.round((mag / 255) * 1000) / 1000,
		  }
		}

		/**
		 * One scheme = the animation's primitives. `caption`/`secondary` are the two
		 * values the port does not have an equivalent for (see the note above).
		 *
		 * @typedef {{ id: string, label: string, accent: string, accentBright: string,
		 *   accentDim: string, bg: string, bgPanel: string, bgWin: string, sidebar: string,
		 *   text: string, secondary: string, textDim: string, textFaint: string,
		 *   red: string, redBright: string, green: string, cyan: string }} Scheme
		 */

		/** @type {Scheme[]} */
		const SCHEMES = [
		  {
		    id: 'white',
		    label: '白',
		    tone: 'dark',
		    // P4 white/grey phosphor: the port's `data-scheme="white"` block.
		    //
		    // FIRST in this list, and therefore the default: the schemes are ordered the
		    // way the settings row offers them, and the one at the front is the one the
		    // skin starts on.
		    accent: '#c9c9c9',
		    accentBright: '#ffffff',
		    accentDim: '#4a4a4a',
		    bg: '#010101',
		    bgPanel: '#070707',
		    bgWin: '#0c0c0c',
		    sidebar: '#040404',
		    text: '#c8c8c8',
		    secondary: '#9e9e9e',
		    textDim: '#7d7d7d',
		    textFaint: '#424242',
		    red: '#ff6b6b',
		    redBright: '#ff9a9a',
		    green: '#8ee0a8',
		    cyan: '#9cd4e6',
		    // P4 is a MONOCHROME phosphor: one emission line, white. A signal tear on
		    // this tube is a LUMINANCE tear — bright, mid, dark — and has no hue to
		    // separate into. Handing it the chromatic triple below produced a red fringe
		    // on a grey screen, which is not this machine malfunctioning; it is a
		    // different machine leaking in. Reported, exactly, as "为什么是红色的呢".
		    glitch: ['#ffffff', '#8a8a8a', '#4a4a4a'],
		    // Heavy-work coding/diff calibration: restrained instrument accents on a
		    // monochrome P4 chassis so diffs, errors and syntax stay scannable for hours.
		    codeBg: '#070809',
		    selectionBg: 'rgba(201,201,201,0.3)',
		    selectionText: '#ffffff',
		    diffAddBg: '#0d2115',
		    diffAddText: '#8ee0a8',
		    diffDelBg: '#260f11',
		    diffDelText: '#ff7878',
		    error: '#ff6b6b',
		    errorBg: '#220c0e',
		    syntax: {
		      comment: '#828890',
		      punctuation: '#9ba2ab',
		      keyword: '#f0f2f5',
		      fn: '#9cd4e6',
		      constant: '#e6c88a',
		      string: '#9cd8ac',
		      stringExpr: '#c4ebd0',
		      parameter: '#e8a898',
		      link: '#ffffff',
		    },
		  },
		  {
		    id: 'amber',
		    label: '琥珀',
		    tone: 'dark',
		    // COOL BASE, AMBER ACCENT.
		    //
		    // This was all-amber — warm sand text on warm near-black — and it read muddy
		    // and dated. The problem was not the amber itself but that every colour sat
		    // on the same hue: large areas of one warm tone flatten into brown, and
		    // nothing stands out because nothing contrasts.
		    //
		    // So the base and the ink went cool (a blue-black ground, cool off-white
		    // text) and the amber was kept for what it is actually good at: the mark,
		    // the load meter, warnings, emphasis. The machine identity survives — the
		    // splash is still amber — while the surface it sits on stops competing with
		    // it. The accent values are unchanged, so anything tuned against them still
		    // holds.
		    accent: '#e8a020',
		    accentBright: '#ffc043',
		    accentDim: '#8a5e10',
		    bg: '#04060a',
		    bgPanel: '#070b12',
		    bgWin: '#0a0f18',
		    sidebar: '#050810',
		    text: '#cdd9e6',
		    secondary: '#98a8be',
		    textDim: '#738298',
		    textFaint: '#3a4658',
		    red: '#ff725e',
		    redBright: '#ff9988',
		    green: '#7ee098',
		    cyan: '#5ce0d4',
		    // Amber is a chromatic phosphor, so its tear separates into the colours this
		    // machine already uses: its own two ambers plus the cool cyan the state
		    // palette carries. No raw red — that reads as an error state rather than a
		    // signal fault.
		    glitch: ['#ffc043', '#e8a020', '#4fd1c5'],
		    codeBg: '#080c14',
		    selectionBg: 'rgba(232,160,32,0.32)',
		    selectionText: '#fff4da',
		    diffAddBg: '#0d2219',
		    diffAddText: '#7ee098',
		    diffDelBg: '#291214',
		    diffDelText: '#ff7a66',
		    error: '#ff725e',
		    errorBg: '#261012',
		    syntax: {
		      comment: '#78889e',
		      punctuation: '#93a3b8',
		      keyword: '#f0aa2b',
		      fn: '#5ce0d4',
		      constant: '#ffd275',
		      string: '#88de96',
		      stringExpr: '#b8ecc2',
		      parameter: '#f29a8c',
		      link: '#ffc043',
		    },
		  },
		  {
		    id: 'green',
		    label: '绿',
		    tone: 'dark',
		    // P1 green phosphor, lifted from the port's own `data-scheme="green"` block.
		    accent: '#4ad46a',
		    accentBright: '#a6ffbb',
		    accentDim: '#1d5a2c',
		    bg: '#010601',
		    bgPanel: '#041007',
		    bgWin: '#06160c',
		    sidebar: '#030b05',
		    text: '#9ce6af',
		    secondary: '#76bf8a',
		    textDim: '#569468',
		    textFaint: '#2b4d34',
		    red: '#ff7854',
		    redBright: '#ffa488',
		    green: '#7ef7b2',
		    cyan: '#6ce8e0',
		    // P1 green, torn into its own three emissions: bright green, the accent, and
		    // the cooler green-cyan it already uses for state.
		    glitch: ['#a6ffbb', '#4ad46a', '#7fe0d0'],
		    // Pull apart syntax, diff-add and prose so P1 green stays iconic without
		    // collapsing everything into one neon-green layer during long coding hours.
		    codeBg: '#041008',
		    selectionBg: 'rgba(74,212,106,0.32)',
		    selectionText: '#ecfff0',
		    diffAddBg: '#0b2816',
		    diffAddText: '#7ef7b2',
		    diffDelBg: '#29130b',
		    diffDelText: '#ff7e5c',
		    error: '#ff7854',
		    errorBg: '#26110a',
		    syntax: {
		      comment: '#5d9b6f',
		      punctuation: '#79b88b',
		      keyword: '#5ce37a',
		      fn: '#6ce8e0',
		      constant: '#f0d27a',
		      string: '#b8f5c8',
		      stringExpr: '#d6fce0',
		      parameter: '#f5a076',
		      link: '#a6ffbb',
		    },
		  },
		  {
		    id: 'cyan',
		    label: '青',
		    tone: 'dark',
		    // Cold cyan phosphor: the port's `data-scheme="cyan"` block.
		    accent: '#3fc8dc',
		    accentBright: '#a6f0ff',
		    accentDim: '#17515e',
		    bg: '#010608',
		    bgPanel: '#041013',
		    bgWin: '#06161a',
		    sidebar: '#030b0e',
		    text: '#a2dce8',
		    secondary: '#76b6c7',
		    textDim: '#558c9c',
		    textFaint: '#2a4c56',
		    red: '#ff6886',
		    redBright: '#ff96ab',
		    green: '#74f0b8',
		    cyan: '#a6f0ff',
		    glitch: ['#a6f0ff', '#3fc8dc', '#7ff0d0'],
		    codeBg: '#041015',
		    selectionBg: 'rgba(63,200,220,0.32)',
		    selectionText: '#eafbff',
		    diffAddBg: '#0a261f',
		    diffAddText: '#74f0b8',
		    diffDelBg: '#2a1019',
		    diffDelText: '#ff708c',
		    error: '#ff6886',
		    errorBg: '#270e17',
		    syntax: {
		      comment: '#5e94a4',
		      punctuation: '#79b3c3',
		      keyword: '#4dd6eb',
		      fn: '#b5f2ff',
		      constant: '#f0cd7a',
		      string: '#7cf0bd',
		      stringExpr: '#b5f7da',
		      parameter: '#f29cb0',
		      link: '#a6f0ff',
		    },
		  },
		  {
		    id: 'paper',
		    label: '纸白',
		    // 【亮色】磷光在纸上是不成立的，所以这套不是"另一种磷光"，而是同一台机器的
		    // 白天模式：纸白底、墨色字、琥珀色强调。CRT 的三层（扫描线/暗角/辉光）在
		    // 亮色下会变成脏和糊，所以 tone: 'light' 会关掉辉光、把扫描线与暗角压到很淡。
		    tone: 'light',
		    accent: '#a8621a',
		    accentBright: '#c87c2a',
		    accentDim: '#7a4a14',
		    bg: '#f3efe6',
		    bgPanel: '#e9e4d9',
		    bgWin: '#fbf8f1',
		    sidebar: '#eeeae0',
		    text: '#1c1b19',
		    secondary: '#3f3d38',
		    textDim: '#5c594f',
		    textFaint: '#8a8578',
		    red: '#9e1c16',
		    redBright: '#c73830',
		    green: '#145c30',
		    cyan: '#0f5c63',
		    glitch: ['#1c1b19', '#6e6a5e', '#b9b2a2'],
		    codeBg: '#ebe6dc',
		    selectionBg: 'rgba(168,98,26,0.24)',
		    selectionText: '#141210',
		    diffAddBg: '#dce9dc',
		    diffAddText: '#145c30',
		    diffDelBg: '#f2deda',
		    diffDelText: '#9e1c16',
		    error: '#9e1c16',
		    errorBg: '#f4e1dd',
		    syntax: {
		      comment: '#5c594f',
		      punctuation: '#4b4840',
		      keyword: '#8f480e',
		      fn: '#0f5c63',
		      constant: '#5c3d8f',
		      string: '#176135',
		      stringExpr: '#1f4f3c',
		      parameter: '#9c2d3b',
		      link: '#7a4a14',
		    },
		  },
		  {
		    id: 'ueg',
		    label: 'UEG',
		    tone: 'dark',
		    // UEG 地球联合政府 · 莱茵金属式航天黑曜石单色硬件语言（严格对齐 ueg.html 第一/二幕）。
		    // 整套 UI 硬件保持纯黑曜石底 (#06070a) + 钛白 (#eef3f8 / #d8e2ec) + 冷钢灰 (#7c8794)，
		    // 彻底剥离廉价霓虹蓝底色，让画面唯一的蓝色光晕留给中央推力极面流浪地球本体。
		    accent: '#d8e2ec',
		    accentBright: '#ffffff',
		    accentDim: '#525b66',
		    bg: '#06070a',
		    bgPanel: '#0a0c10',
		    bgWin: '#0f1218',
		    sidebar: '#07080c',
		    text: '#eef3f8',
		    secondary: '#9ea8b4',
		    textDim: '#7c8794',
		    textFaint: '#3b424c',
		    red: '#ff6e7a',
		    redBright: '#ff9ea6',
		    green: '#7be0a8',
		    cyan: '#a6d4e6',
		    glitch: ['#ffffff', '#b8c4d0', '#5a6470'],
		    codeBg: '#080a0f',
		    selectionBg: 'rgba(216,226,236,0.26)',
		    selectionText: '#ffffff',
		    diffAddBg: '#0c2017',
		    diffAddText: '#7be0a8',
		    diffDelBg: '#261015',
		    diffDelText: '#ff7885',
		    error: '#ff6e7a',
		    errorBg: '#240e14',
		    syntax: {
		      comment: '#7b8694',
		      punctuation: '#9aa5b2',
		      keyword: '#eef3f8',
		      fn: '#9ed0e6',
		      constant: '#e5c98b',
		      string: '#8fd4a8',
		      stringExpr: '#bcecd0',
		      parameter: '#e6a69c',
		      link: '#ffffff',
		    },
		  },
		]

		/**
		 * UEG 独立皮肤多套航天硬件配色（完全独立于 550C 磷光方案）。
		 * 默认黑曜钛白（obsidian）与 SCHEMES 中 `ueg` 原型逐像素一致；
		 * 新增轨道深蓝（orbital）、550W 红（moss）、地下城金（bunker）与低眩光极地冰雾（arctic，浅色）。
		 *
		 * @type {Array<Scheme & { swatch: string, desc: string, en: string }>}
		 */
		const UEG_PALETTES = [
		  {
		    id: 'obsidian',
		    label: '深黑',
		    en: 'DEEP BLACK',
		    desc: '纯黑底 + 银白线条（默认）',
		    swatch: '#d8e2ec',
		    tone: 'dark',
		    accent: '#d8e2ec',
		    accentBright: '#ffffff',
		    accentDim: '#525b66',
		    bg: '#06070a',
		    bgPanel: '#0a0c10',
		    bgWin: '#0f1218',
		    sidebar: '#07080c',
		    text: '#eef3f8',
		    secondary: '#9ea8b4',
		    textDim: '#7c8794',
		    textFaint: '#3b424c',
		    red: '#ff6e7a',
		    redBright: '#ff9ea6',
		    green: '#7be0a8',
		    cyan: '#a6d4e6',
		    glitch: ['#ffffff', '#b8c4d0', '#5a6470'],
		    codeBg: '#080a0f',
		    selectionBg: 'rgba(216,226,236,0.26)',
		    selectionText: '#ffffff',
		    diffAddBg: '#0c2017',
		    diffAddText: '#7be0a8',
		    diffDelBg: '#261015',
		    diffDelText: '#ff7885',
		    error: '#ff6e7a',
		    errorBg: '#240e14',
		    syntax: {
		      comment: '#7b8694',
		      punctuation: '#9aa5b2',
		      keyword: '#eef3f8',
		      fn: '#9ed0e6',
		      constant: '#e5c98b',
		      string: '#8fd4a8',
		      stringExpr: '#bcecd0',
		      parameter: '#e6a69c',
		      link: '#ffffff',
		    },
		  },
		  {
		    id: 'orbital',
		    label: '深蓝',
		    en: 'DEEP BLUE',
		    desc: '深蓝底 + 冷蓝高亮',
		    swatch: '#64b2ff',
		    tone: 'dark',
		    accent: '#64b2ff',
		    accentBright: '#a8d8ff',
		    accentDim: '#275382',
		    bg: '#050912',
		    bgPanel: '#080f1d',
		    bgWin: '#0c1628',
		    sidebar: '#060b16',
		    text: '#e6f0fc',
		    secondary: '#9cb5d4',
		    textDim: '#7894b8',
		    textFaint: '#31445f',
		    red: '#ff6e7e',
		    redBright: '#ff9ea8',
		    green: '#73e2b2',
		    cyan: '#7ee0f5',
		    glitch: ['#a8d8ff', '#64b2ff', '#4b7ec4'],
		    codeBg: '#070e1b',
		    selectionBg: 'rgba(100,178,255,0.28)',
		    selectionText: '#ffffff',
		    diffAddBg: '#0a221c',
		    diffAddText: '#73e2b2',
		    diffDelBg: '#28101a',
		    diffDelText: '#ff7a8a',
		    error: '#ff6e7e',
		    errorBg: '#250e17',
		    syntax: {
		      comment: '#7892b4',
		      punctuation: '#96aecf',
		      keyword: '#79beff',
		      fn: '#7ee0f5',
		      constant: '#ebd08a',
		      string: '#7ee2b4',
		      stringExpr: '#b8f2d8',
		      parameter: '#f2a4b0',
		      link: '#a8d8ff',
		    },
		  },
		  {
		    id: 'moss',
		    label: '暗红',
		    en: 'DARK RED',
		    desc: '炭黑底 + 红色高亮',
		    swatch: '#ef535e',
		    tone: 'dark',
		    accent: '#ef535e',
		    accentBright: '#ff8790',
		    accentDim: '#78222a',
		    bg: '#080607',
		    bgPanel: '#0e090b',
		    bgWin: '#150e11',
		    sidebar: '#0a0708',
		    text: '#f2ecef',
		    secondary: '#b8a4ab',
		    textDim: '#917d84',
		    textFaint: '#4a363d',
		    red: '#ff6b78',
		    redBright: '#ff9ca4',
		    green: '#7ce0a8',
		    cyan: '#8cd4e8',
		    glitch: ['#ff8790', '#ef535e', '#7e4852'],
		    codeBg: '#0c080a',
		    selectionBg: 'rgba(239,83,94,0.30)',
		    selectionText: '#ffffff',
		    diffAddBg: '#0d2217',
		    diffAddText: '#7ce0a8',
		    diffDelBg: '#2b0f15',
		    diffDelText: '#ff7d88',
		    error: '#ff6b78',
		    errorBg: '#290d13',
		    syntax: {
		      comment: '#917d85',
		      punctuation: '#b09ca4',
		      keyword: '#ff7882',
		      fn: '#8cd4e8',
		      constant: '#f0cc82',
		      string: '#84dfa8',
		      stringExpr: '#b8f0ce',
		      parameter: '#f2a48c',
		      link: '#ff8790',
		    },
		  },
		  {
		    id: 'bunker',
		    label: '暖金',
		    en: 'WARM GOLD',
		    desc: '深灰底 + 暖金高亮',
		    swatch: '#e0a84c',
		    tone: 'dark',
		    accent: '#e0a84c',
		    accentBright: '#f7cb78',
		    accentDim: '#755420',
		    bg: '#07080a',
		    bgPanel: '#0c0e12',
		    bgWin: '#13151b',
		    sidebar: '#090a0d',
		    text: '#efece5',
		    secondary: '#b0aa9d',
		    textDim: '#8b8577',
		    textFaint: '#454139',
		    red: '#ff7266',
		    redBright: '#ffa096',
		    green: '#84dc9c',
		    cyan: '#72d8d2',
		    glitch: ['#f7cb78', '#e0a84c', '#7a684a'],
		    codeBg: '#0b0c10',
		    selectionBg: 'rgba(224,168,76,0.28)',
		    selectionText: '#fff8e8',
		    diffAddBg: '#0e2217',
		    diffAddText: '#84dc9c',
		    diffDelBg: '#2a1212',
		    diffDelText: '#ff8074',
		    error: '#ff7266',
		    errorBg: '#271010',
		    syntax: {
		      comment: '#8b8578',
		      punctuation: '#a8a296',
		      keyword: '#ebb454',
		      fn: '#72d8d2',
		      constant: '#ffd98a',
		      string: '#8ee0a4',
		      stringExpr: '#c0f0cc',
		      parameter: '#f29e8c',
		      link: '#f7cb78',
		    },
		  },
		  {
		    id: 'arctic',
		    label: '浅灰',
		    en: 'LIGHT GRAY',
		    desc: '低眩光浅灰（日间浅色模式）',
		    swatch: '#c4d2e0',
		    tone: 'light',
		    accent: '#1a569e',
		    accentBright: '#0f3d75',
		    accentDim: '#2f6bb0',
		    bg: '#edf1f5',
		    bgPanel: '#e3e9ef',
		    bgWin: '#f6f8fa',
		    sidebar: '#e6ecf2',
		    text: '#141a22',
		    secondary: '#384352',
		    textDim: '#525f70',
		    textFaint: '#8695a6',
		    red: '#a61c28',
		    redBright: '#cc2f3d',
		    green: '#145e36',
		    cyan: '#0d5a70',
		    glitch: ['#141a22', '#4a5a6e', '#9eb0c4'],
		    codeBg: '#e4eaf1',
		    selectionBg: 'rgba(26,86,158,0.20)',
		    selectionText: '#0d131a',
		    diffAddBg: '#d8eadf',
		    diffAddText: '#145e36',
		    diffDelBg: '#f2dcdf',
		    diffDelText: '#a61c28',
		    error: '#a61c28',
		    errorBg: '#f3dce0',
		    syntax: {
		      comment: '#4f5d6e',
		      punctuation: '#3e4a59',
		      keyword: '#134c91',
		      fn: '#0d5a70',
		      constant: '#663494',
		      string: '#145e36',
		      stringExpr: '#1b4f4a',
		      parameter: '#9e2640',
		      link: '#0f3d75',
		    },
		  },
		]

		const DEFAULT_UEG_PALETTE = UEG_PALETTES[0].id

		/** 当主方案为 `ueg` 时，按 `uegPalette` 解析最终生效的配色记录。 */
		function uegPaletteById(id) {
		  return UEG_PALETTES.find((entry) => entry.id === id) ?? UEG_PALETTES[0]
		}

		function resolveScheme(scheme, uegPaletteId) {
		  if (!scheme || scheme.id !== 'ueg') return scheme
		  const pal = uegPaletteById(uegPaletteId)
		  return { ...pal, id: 'ueg', uegPalette: pal.id }
		}

		/** The theme ids this plugin registers, in the order Appearance shows them. */
		const THEME_PREFIX = '550c-'

		/**
		 * The scheme the skin starts on.
		 *
		 * Taken from the front of the list rather than written out again, so the default
		 * and the first option in the settings row can never drift apart — the kind of
		 * mismatch that makes "the default" mean two different things depending on where
		 * you look.
		 */
		const DEFAULT_SCHEME = SCHEMES[0].id

		/** How a scheme is addressed everywhere else: `550c-amber`. */
		function themeId(scheme) {
		  return THEME_PREFIX + scheme.id
		}

		/** The scheme id behind a theme id, or null when the theme is not ours. */
		function schemeOfTheme(id) {
		  if (typeof id !== 'string' || !id.startsWith(THEME_PREFIX)) return null
		  const found = SCHEMES.find((scheme) => themeId(scheme) === id)
		  return found === undefined ? null : found
		}

		/**
		 * Build the complete `--dsw-*` ladder for one scheme.
		 *
		 * Deliberately NOT included: the font composites (`--dsw-font-*`), shadows
		 * (`--dsw-shadow-*`), elevations and `--dsw-mask-blur`. Those are not colours,
		 * the presenter would happily overwrite them, and a skin has no business
		 * changing the app's type scale or elevation geometry — the CRT treatment is
		 * applied as CSS in `skin.css` where it belongs.
		 *
		 * @param {Scheme} scheme - the scheme to resolve.
		 * @returns {Record<string, string>} token name → CSS value.
		 */
		function tokensFor(scheme) {
		  const { accent, accentBright, accentDim, bg, bgPanel, bgWin, sidebar, text, secondary, textDim, textFaint, red, redBright, green, cyan, syntax } = scheme
		  const black = '#000000'
		  const paper = scheme.tone === 'light'
		  const codeBg = scheme.codeBg ?? (paper ? bgPanel : mix(bg, black, 0.35))
		  const errorColor = scheme.error ?? red
		  /** A raised surface: a step up from `bgWin`, tinted with the accent. */
		  const surface = mix(bgWin, accent, 0.07)
		  /** The "chrome" fill the splash uses for its fake window title bars. */
		  const chrome = mix(bgPanel, accent, 0.1)

		  return {
		    /* ── surfaces ─────────────────────────────────────────────────────── */
		    '--dsw-alias-bg-base': bg,
		    '--dsw-alias-bg-l1': bgPanel,
		    '--dsw-alias-bg-layer-1': bgPanel,
		    '--dsw-alias-bg-layer-2': bgWin,
		    '--dsw-alias-bg-layer-3': surface,
		    '--dsw-alias-bg-layer-4': chrome,
		    '--dsw-alias-bg-elevated': chrome,
		    '--dsw-alias-bg-overlay': chrome,
		    '--dsw-alias-bg-module-platform': surface,
		    '--dsw-alias-bg-presentation-stage': bgPanel,
		    '--dsw-alias-bg-document-preview': bgWin,
		    '--dsw-alias-bg-document-selection': scheme.selectionBg ?? alpha(accent, 0.3),
		    '--dsw-alias-bg-multi-select': mix(bgPanel, accent, 0.05),
		    '--dsw-alias-bg-skeleton': alpha(accent, 0.08),
		    '--dsw-alias-card-fill': bgWin,
		    '--dsw-alias-card-fill-hover': surface,
		    '--dsw-alias-card-tile-fill': alpha(surface, paper ? 0.85 : 0.72),
		    '--dsw-alias-settings-card-fill': bgWin,
		    '--dsw-alias-settings-card-stroke': alpha(accent, 0.14),
		    '--dsw-alias-fill-l1': bgPanel,
		    '--dsw-alias-fill-l2': bgWin,
		    '--dsw-alias-fill-tsp-secondary': alpha(accent, 0.08),
		    '--dsw-alias-bg-mask-1': alpha(black, 0.62),
		    '--dsw-alias-bg-mask-2': alpha(black, 0.3),
		    '--dsw-alias-bg-mask-3': alpha(black, 0.52),
		    '--dsw-alias-bg-mask-drop': alpha(mix(bg, black, 0.4), 0.72),
		    '--dsw-alias-bg-mask-photo': alpha(black, 0.88),
		    '--dsw-specific-sidebar-fill': sidebar,
		    '--dsw-specific-sidebar-glass-fill': alpha(bgWin, paper ? 0.86 : 0.78),
		    '--dsw-specific-sidebar-glass-hover': alpha(surface, paper ? 0.94 : 0.88),
		    '--dsw-specific-sidebar-glass-collapsed-fill': alpha(bgWin, paper ? 0.75 : 0.68),
		    '--dsw-specific-sidebar-glass-collapsed-hover': alpha(surface, paper ? 0.9 : 0.84),
		    '--dsw-specific-sidebar-tint': alpha(sidebar, 0.65),
		    '--dsw-specific-sidebar-wash-top': alpha(accent, 0.06),
		    '--dsw-specific-sidebar-wash-top-clear': alpha(accent, 0),
		    '--dsw-specific-sidebar-wash-bottom': alpha(accent, 0.05),
		    '--dsw-specific-sidebar-wash-bottom-clear': alpha(accent, 0),
		    '--dsw-specific-sidebar-right-flash': accent,
		    '--dsw-specific-bubble': mix(bgWin, accent, 0.05),
		    '--dsw-specific-bubble-highlight': chrome,
		    '--dsw-specific-input-major': bgWin,
		    '--dsw-specific-login-input': sidebar,
		    '--dsw-specific-menu': chrome,
		    // THE MENU MATERIAL IS A DIFFERENT TOKEN FROM `--dsw-specific-menu`, and
		    // missing it is what made every dropdown read as frosted glass.
		    //
		    // `MenuSurface.module.css` paints the anchored menus — the model picker, the
		    // permission picker, 打开方式 — with `--dsw-menu-surface-fill`, not with
		    // `--dsw-specific-menu`; that one is for the larger panels. DSH ships the
		    // fill as a *translucent* tint (`#f8f9fa94` light, `#43454a73` dark) because
		    // its own menus are meant to blur what is behind them, so leaving it unmapped
		    // put a near-white 58% wash over the console and let `blur(40px)
		    // saturate(150%)` turn it milky.
		    //
		    // Nearly opaque, because a console panel is a surface and not a window: at
		    // 0.97 the backdrop filter has nothing left to show through, so the same
		    // value also neutralises the blur without having to fight the filter token.
		    '--dsw-menu-surface-fill': alpha(chrome, 0.97),
		    // The sticky group heading inside a scrolling menu: it has to occlude the
		    // rows sliding under it, so it is the same material as the menu itself.
		    '--dsw-alias-menu-group-header-fill': alpha(chrome, 0.97),
		    '--dsw-specific-selector': chrome,
		    '--dsw-specific-tip': chrome,
		    '--dsw-specific-sidebar-nav-item-hover': alpha(accent, 0.08),
		    '--dsw-specific-sidebar-nav-item-active': alpha(accent, 0.16),
		    '--dsw-specific-sidebar-nav-item-active-accent': chrome,
		    '--dsw-alias-toast-bg': chrome,
		    '--dsw-alias-toast-label': text,
		    '--dsw-alias-tooltip-bg': chrome,
		    '--dsw-alias-tooltip-label': text,
		    '--dsw-alias-tooltip-key-bg': surface,
		    '--dsw-alias-hovercard-bg': alpha(chrome, 0.98),
		    '--dsw-alias-hovercard-label-primary': text,
		    '--dsw-alias-hovercard-label-secondary': secondary,
		    '--dsw-alias-hovercard-label-tertiary': textDim,
		    '--dsw-alias-hovercard-state-done': green,
		    '--dsw-alias-hovercard-state-error': errorColor,
		    '--dsw-alias-turn-trigger-bg': bgWin,
		    '--dsw-alias-turn-trigger-bg-hover': surface,
		    '--dsw-alias-trajectory-accent': accent,
		    '--dsw-alias-onboarding-accent': accent,
		    '--dsw-alias-onboarding-card-fill': alpha(bgWin, 0.92),
		    '--dsw-alias-onboarding-checkbox-border': alpha(accent, 0.3),
		    '--dsw-alias-onboarding-secondary-fill': surface,
		    '--dsw-alias-markdown-code-block': codeBg,
		    '--dsw-alias-markdown-code-block-banner': chrome,
		    '--dsw-alias-markdown-code-segment-selected': surface,
		    '--dsw-alias-markdown-code-segment-unselected': codeBg,
		    '--dsw-alias-markdown-inline-code': chrome,
		    '--dsw-alias-markdown-placeholder': mix(bgPanel, accent, 0.05),
		    '--dsw-alias-markdown-tag': bgWin,
		    '--dsw-alias-markdown-citation': surface,

		    /* ── ink ──────────────────────────────────────────────────────────── */
		    '--dsw-alias-label-primary': text,
		    '--dsw-alias-label-primary-bluish': text,
		    '--dsw-alias-label-primary-dimmed': secondary,
		    '--dsw-alias-label-secondary': secondary,
		    '--dsw-alias-label-tertiary': textDim,
		    '--dsw-alias-label-quaternary': textFaint,
		    '--dsw-alias-label-caption': mix(textDim, textFaint, 0.35),
		    '--dsw-alias-label-dimmed': textFaint,
		    '--dsw-alias-label-error': errorColor,
		    '--dsw-alias-label-on-color': bg,
		    '--dsw-alias-label-document-preview': text,
		    '--dsw-alias-menu-icon': secondary,
		    // Text drawn ON a primary (accent-filled) control: the phosphor black.
		    '--dsw-alias-label-primary-foreground': bg,
		    '--dsw-alias-label-primary-inverted': chrome,
		    '--dsw-alias-brand-text': text,
		    '--dsw-alias-link': accentBright,

		    /* ── accent and interaction ───────────────────────────────────────── */
		    '--dsw-alias-brand-primary': accent,
		    '--dsw-alias-brand-primary-invert': text,
		    '--dsw-alias-brand-primary-new-colorprimary-new-color': accent,
		    '--dsw-alias-interactive-bg-hover': alpha(accent, 0.1),
		    '--dsw-alias-interactive-bg-active': alpha(accent, 0.18),
		    '--dsw-alias-interactive-bg-hover-solid': surface,
		    '--dsw-alias-interactive-bg-hover-accent': alpha(accent, 0.26),
		    '--dsw-alias-interactive-bg-hover-danger': alpha(red, 0.16),

		    /* ── controls ─────────────────────────────────────────────────────── */
		    '--dsw-alias-button-primary-fill': accent,
		    '--dsw-alias-button-primary-hover': accentBright,
		    '--dsw-alias-button-primary-dimmed': accentDim,
		    '--dsw-alias-button-contrast-fill': text,
		    '--dsw-alias-button-elevated-fill': chrome,
		    '--dsw-alias-button-floating-fill': surface,
		    '--dsw-alias-button-floating-hover': chrome,
		    '--dsw-alias-button-ghost-active-border': alpha(accent, 0.55),
		    '--dsw-alias-button-ghost-active-fill': alpha(accent, 0.16),
		    '--dsw-alias-button-ghost-active-hover': alpha(accent, 0.26),
		    '--dsw-alias-button-info-fill': accent,
		    '--dsw-alias-button-info-hover': accentBright,
		    '--dsw-alias-button-tool-bar-fill': alpha(accent, 0.14),
		    '--dsw-alias-button-tool-bar-fill-invisible': alpha(accent, 0.06),
		    '--dsw-alias-button-tool-bar-hover': alpha(accent, 0.24),

		    /* ── activity: the running readout, and the think fade ────────────────
		       The app already shimmers its running line; it just shimmers it in DSH's
		       own blue. `.EvIC1a_running` sets `color: var(--dsw-alias-label-deep-diving)`
		       and rebinds the shared sweep to `--dsw-alias-label-deep-diving-shimmer`, so
		       owning those two tokens makes `深度求索中` read out in the scheme's phosphor
		       with a brighter sweep — using the app's own mechanism rather than painting
		       over the text with a gradient of our own.

		       These are also dark-only tokens in DSH's sheets, so while the dark marker
		       was missing they were resolving to their light values as well. */
		    '--dsw-alias-label-deep-diving': accent,
		    '--dsw-alias-label-deep-diving-shimmer': accentBright,
		    // The shared overlay for every other shimmering row (tool titles, etc.).
		    '--dsw-alias-label-shimmer': alpha(accentBright, 0.5),

		    /* The reasoning block's own fade, top-down, into whatever surface it sits
		       on. DSH's light value is white and its dark value is a neutral `#151517`;
		       both are wrong for a console, and this was one of the visible symptoms of
		       the missing dark marker — a white wash at the top of the 思考 row. */
		    '--dsw-linear-gradient-think': 'linear-gradient(180deg, ' + bg + ' 20.19%, ' + alpha(bg, 0) + ' 100%)',
		    '--dsw-linear-think-select':
		      'linear-gradient(180deg, ' +
		      mix(bg, accent, 0.06) +
		      ' 20.19%, ' +
		      alpha(mix(bg, accent, 0.06), 0) +
		      ' 100%)',

		    /* ── borders ──────────────────────────────────────────────────────────
		       Deliberately close to invisible.

		       This ladder is what draws the app's OWN 1px rules — every card edge,
		       field outline and divider in the settings pages comes from here, not from
		       anything this skin adds. The first version set them at 0.14–0.42, which
		       put a visible amber rectangle around everything and is exactly the boxed
		       look that had to go.

		       A rectangle is a box however thin you draw it, so separation is left to
		       the surface ladder (`bgBase` → `bgPanel` → `bgWin`) and these only supply
		       the faintest possible definition. `l4` keeps enough presence to still read
		       as emphasis where the app means emphasis. */
		    '--dsw-alias-border-l1': alpha(accent, 0.05),
		    '--dsw-alias-border-l2': alpha(accent, 0.09),
		    '--dsw-alias-border-l2-darkmode-thin': alpha(accent, 0.04),
		    '--dsw-alias-border-l3': alpha(accent, 0.13),
		    '--dsw-alias-border-l4': alpha(accent, 0.18),
		    '--dsw-alias-border-selected': alpha(accent, 0.55),
		    '--dsw-alias-appearance-selected-border': accent,
		    '--dsw-alias-appearance-selected-fill': alpha(accent, 0.16),
		    '--dsw-alias-border-inverted': alpha(accent, 0.05),
		    '--dsw-alias-border-inverted2': alpha(accent, 0.08),

		    /* ── scrollbars: character-cell rails, not grey pills ─────────────── */
		    '--dsw-alias-scrollbar-bg-l1': alpha(accent, 0.22),
		    '--dsw-alias-scrollbar-bg-l2': alpha(accent, 0.34),
		    '--dsw-alias-scrollbar-hover-l1': alpha(accent, 0.42),
		    '--dsw-alias-scrollbar-hover-l2': alpha(accent, 0.55),

		    /* ── state: the splash's own red/green, so both halves agree ──────── */
		    '--dsw-alias-state-error-primary': errorColor,
		    '--dsw-alias-state-error-secondary': redBright,
		    '--dsw-alias-state-success-primary': green,
		    '--dsw-alias-state-success-secondary': mix(green, text, 0.35),
		    '--dsw-alias-state-success-tertiary': scheme.diffAddBg ?? mix(bg, green, 0.14),
		    '--dsw-alias-state-warn-primary': accent,
		    '--dsw-alias-state-warn-secondary': accentBright,
		    '--dsw-alias-state-warn-tertiary': mix(bg, accent, 0.14),
		    '--dsw-alias-state-warn-label': accentBright,
		    '--dsw-alias-state-business-primary': accent,
		    '--dsw-alias-state-business-tertiary': mix(bg, accent, 0.16),
		    '--dsw-alias-state-idle-primary': textDim,

		    /* ── file/code diff & JSON inspector (DSH 0.2.x / 0.3.x) ──────────── */
		    '--dsw-alias-code-diff-added': scheme.diffAddText ?? green,
		    '--dsw-alias-code-diff-deleted': scheme.diffDelText ?? red,
		    '--dsw-alias-file-diff-added-bg': scheme.diffAddBg ?? mix(bg, green, 0.14),
		    '--dsw-alias-file-diff-added-gutter': mix(scheme.diffAddBg ?? bg, bg, 0.35),
		    '--dsw-alias-file-diff-added-marker': scheme.diffAddText ?? green,
		    '--dsw-alias-file-diff-deleted-bg': scheme.diffDelBg ?? mix(bg, red, 0.14),
		    '--dsw-alias-file-diff-deleted-gutter': mix(scheme.diffDelBg ?? bg, bg, 0.35),
		    '--dsw-alias-file-diff-deleted-marker': scheme.diffDelText ?? red,
		    '--dsw-alias-json-tree-hover': alpha(accent, 0.08),
		    '--dsw-alias-json-tree-icon': textDim,
		    '--dsw-alias-json-tree-keyword': syntax?.keyword ?? (paper ? accentDim : accent),
		    '--dsw-alias-json-tree-number': syntax?.constant ?? (paper ? mix(accentDim, text, 0.25) : accentBright),
		    '--dsw-alias-json-tree-property': syntax?.fn ?? cyan,
		    '--dsw-alias-json-tree-punctuation': syntax?.punctuation ?? secondary,
		    '--dsw-alias-json-tree-string': syntax?.string ?? green,

		    /* ── syntax highlighting (calibrated per scheme for long-hour coding) ── */
		    '--shiki-background': codeBg,
		    '--shiki-foreground': text,
		    '--shiki-token-comment': syntax?.comment ?? (paper ? textDim : mix(textDim, text, 0.15)),
		    '--shiki-token-constant': syntax?.constant ?? (paper ? mix(accentDim, text, 0.25) : accentBright),
		    '--shiki-token-function': syntax?.fn ?? cyan,
		    '--shiki-token-keyword': syntax?.keyword ?? (paper ? accentDim : accent),
		    '--shiki-token-link': syntax?.link ?? (paper ? accentDim : accentBright),
		    '--shiki-token-parameter': syntax?.parameter ?? mix(paper ? accentDim : accent, red, 0.35),
		    '--shiki-token-punctuation': syntax?.punctuation ?? mix(textDim, text, 0.3),
		    '--shiki-token-string': syntax?.string ?? green,
		    '--shiki-token-string-expression': syntax?.stringExpr ?? mix(green, text, 0.3),

		    /* ── decorative ramps ─────────────────────────────────────────────────
		       The static ramp is a raw palette, not semantics, but the app does paint
		       with it (selection rings, badges, the Appearance cubes). Re-pointing the
		       families that actually appear in the dark UI keeps those details on the
		       phosphor instead of leaving stray blues in a terminal. */
		    '--dsw-static-neutral-bluish-400': textDim,
		    '--dsw-static-neutral-bluish-500': mix(textDim, textFaint, 0.4),
		    '--dsw-static-neutral-bluish-600': mix(textDim, textFaint, 0.6),
		    '--dsw-static-neutral-bluish-700': textFaint,
		    '--dsw-static-neutral-bluish-800': surface,
		    '--dsw-static-neutral-bluish-850': bgWin,
		    '--dsw-static-neutral-bluish-875': mix(bgWin, accent, 0.06),
		    '--dsw-static-neutral-bluish-900': sidebar,
		    '--dsw-static-neutral-bluish-950': bg,
		    '--dsw-static-neutral-bluish-1000': black,
		    '--dsw-static-deepseek-300': mix(accent, text, 0.45),
		    '--dsw-static-deepseek-400': accentBright,
		    '--dsw-static-deepseek-450': accent,
		    '--dsw-static-deepseek-500': accent,
		    '--dsw-static-deepseek-600': accentDim,
		    '--dsw-static-deepseek-700-delete': mix(accentDim, bg, 0.35),
		    '--dsw-static-deepseek-800': mix(accentDim, bg, 0.6),
		    '--dsw-static-deepseek-900': mix(bg, accent, 0.1),
		    '--dsw-static-blue-400': cyan,
		    '--dsw-static-blue-450': cyan,
		    '--dsw-static-blue-500': mix(cyan, bg, 0.25),
		    '--dsw-static-green-400': green,
		    '--dsw-static-green-500': green,
		    '--dsw-static-green-900': mix(bg, green, 0.14),
		    '--dsw-static-red-400': red,
		    '--dsw-static-red-500': red,
		    '--dsw-static-red-600': mix(red, bg, 0.2),
		    '--dsw-static-red-900': mix(bg, red, 0.16),
		    '--dsw-static-amber-400': accent,
		    '--dsw-static-amber-500': accent,
		    '--dsw-static-amber-600': accentDim,
		    '--dsw-static-amber-900': mix(bg, accent, 0.14),
		  }
		}

		const FONT_MONO = '"Cascadia Mono",Consolas,"NSimSun","新宋体","Microsoft YaHei UI",monospace'
		const FONT_SANS = 'system-ui,-apple-system,"Segoe UI","Microsoft YaHei UI",sans-serif'
		const BODY_FONTS = ['sans', 'mono']

		/**
		 * The stable public contract. `--c-*` remains the skin's private vocabulary;
		 * these names are the only values another plugin is allowed to consume.
		 */
		const PUBLIC_TOKEN_NAMES = [
		  '--dsh-550c-accent',
		  '--dsh-550c-accent-strong',
		  '--dsh-550c-accent-dim',
		  '--dsh-550c-bg',
		  '--dsh-550c-panel',
		  '--dsh-550c-border',
		  '--dsh-550c-text',
		  '--dsh-550c-text-secondary',
		  '--dsh-550c-text-tertiary',
		  '--dsh-550c-selection-bg',
		  '--dsh-550c-selection-text',
		  '--dsh-550c-code-bg',
		  '--dsh-550c-code-text',
		  '--dsh-550c-diff-add-bg',
		  '--dsh-550c-diff-add-text',
		  '--dsh-550c-diff-del-bg',
		  '--dsh-550c-diff-del-text',
		  '--dsh-550c-error',
		  '--dsh-550c-error-bg',
		  '--dsh-550c-scanline',
		  '--dsh-550c-font-body',
		  '--dsh-550c-font-code',
		  '--dsh-550c-font-terminal',
		  '--dsh-550c-font-hud',
		]

		/** Resolve the public contract for one scheme and body-font preference. */
		function publicTokensFor(scheme, bodyFont) {
		  const { accent, accentBright, accentDim, bg, bgPanel, text, secondary, textDim, red, green } = scheme
		  const paper = scheme.tone === 'light'
		  return {
		    '--dsh-550c-accent': accent,
		    '--dsh-550c-accent-strong': accentBright,
		    '--dsh-550c-accent-dim': accentDim,
		    '--dsh-550c-bg': bg,
		    '--dsh-550c-panel': bgPanel,
		    '--dsh-550c-border': alpha(accent, paper ? 0.24 : 0.18),
		    '--dsh-550c-text': text,
		    '--dsh-550c-text-secondary': secondary,
		    '--dsh-550c-text-tertiary': textDim,
		    '--dsh-550c-selection-bg': scheme.selectionBg ?? alpha(accent, 0.28),
		    '--dsh-550c-selection-text': scheme.selectionText ?? text,
		    '--dsh-550c-code-bg': scheme.codeBg ?? (paper ? bgPanel : mix(bg, '#000000', 0.35)),
		    '--dsh-550c-code-text': text,
		    '--dsh-550c-diff-add-bg': scheme.diffAddBg ?? mix(bg, green, 0.12),
		    '--dsh-550c-diff-add-text': scheme.diffAddText ?? green,
		    '--dsh-550c-diff-del-bg': scheme.diffDelBg ?? mix(bg, red, 0.12),
		    '--dsh-550c-diff-del-text': scheme.diffDelText ?? red,
		    '--dsh-550c-error': scheme.error ?? red,
		    '--dsh-550c-error-bg': scheme.errorBg ?? mix(bg, red, 0.1),
		    '--dsh-550c-scanline': paper ? 'rgba(28,27,25,0.08)' : 'rgba(0,0,0,0.32)',
		    '--dsh-550c-font-body': bodyFont === 'mono' ? FONT_MONO : FONT_SANS,
		    // Code, terminal and HUD never inherit the body preference: alignment is
		    // part of their meaning, not a typographic mood.
		    '--dsh-550c-font-code': FONT_MONO,
		    '--dsh-550c-font-terminal': FONT_MONO,
		    '--dsh-550c-font-hud': FONT_MONO,
		  }
		}

		/**
		 * The design tokens the skin's own stylesheet consumes.
		 *
		 * These are NOT `--dsw-*`: nothing in the app reads them, they exist so the
		 * skin's CSS never repeats a literal and so switching scheme re-tints the CRT
		 * furniture (scanlines, glow, HUD) along with the UI. Written as inline
		 * properties on `<html>` by the client half.
		 *
		 * @param {Scheme} scheme - the active scheme.
		 * @param {'sans'|'mono'} bodyFont - the body typeface; code/HUD stay monospace.
		 * @returns {Record<string, string>} property name → value.
		 */
		function skinTokensFor(scheme, bodyFont = 'sans') {
		  const { accent, accentBright, accentDim, bg, bgPanel, bgWin, sidebar, text, textDim, textFaint, red, green, cyan, glitch } = scheme
		  const light = scheme.tone === 'light'
		  // 亮色下不再"发光"：辉光改成无，暗角与扫描线由客户端按 tone 调低。
		  const glow = light ? '30,26,20' : rgbTriple(accent)
		  /** The signal-tear triple; falls back to the accent's own family. */
		  const tear = Array.isArray(glitch) && glitch.length === 3 ? glitch : [accentBright, accent, textDim]
		  return {
		    ...publicTokensFor(scheme, bodyFont),
		    '--c-amber': accent,
		    '--c-amber-b': accentBright,
		    '--c-amber-d': accentDim,
		    '--c-bg': bg,
		    '--c-bg-panel': bgPanel,
		    '--c-bg-win': bgWin,
		    '--c-sidebar': sidebar,
		    '--c-text': text,
		    '--c-text-dim': textDim,
		    '--c-text-faint': textFaint,
		    '--c-red': red,
		    '--c-green': green,
		    '--c-cyan': cyan,
		    // The channel-tear slices and the chromatic text split. PER SCHEME, because
		    // whether a tear is chromatic at all is a property of the phosphor: the P4
		    // white screen has one emission line and tears into brightness, while the
		    // amber, green and cyan tubes separate into colours they already own.
		    '--c-glitch-1': tear[0],
		    '--c-glitch-2': tear[1],
		    '--c-glitch-3': tear[2],
		    '--c-glow-rgb': glow,
		    // The splash's own scalar recipes, so the UI's rules and glows are the
		    // animation's rules and glows rather than lookalikes.
		    '--c-rule': '1px solid ' + alpha(accent, 0.24),
		    '--c-rule-strong': '1px solid ' + alpha(accent, 0.42),
		    '--c-glow-text': light ? 'none' : '0 0 6px rgba(' + glow + ',.35)',
		    '--c-glow-strong': light ? 'none' : '0 0 14px rgba(' + glow + ',.55)',
		    '--c-glow-soft': light ? 'none' : '0 0 24px rgba(' + glow + ',.18)',
		    '--c-mono': FONT_MONO,
		    // UEG 独立硬件语义 token（支持全部 5 套 UEG 配色及日间浅色极地冰雾自动换肤）
		    '--u-bg': bg,
		    '--u-bg-rgb': rgbTriple(bg),
		    '--u-sidebar': sidebar,
		    '--u-sidebar-rgb': rgbTriple(sidebar),
		    '--u-panel': bgPanel,
		    '--u-win': bgWin,
		    '--u-ink': text,
		    '--u-ink-rgb': rgbTriple(text),
		    '--u-accent': accent,
		    '--u-accent-bright': accentBright,
		    '--u-accent-rgb': rgbTriple(accent),
		    '--u-dim': textDim,
		    '--u-faint': textFaint,
		    '--u-hi': light ? '#0c1118' : '#ffffff',
		    '--u-hi-rgb': light ? '12,17,24' : '255,255,255',
		  }
		}
		//#endregion

		//#region part 2
		/** src/css/*, inlined: the style half of the skin. */
		const SKIN_CSS = "/* ═══════════════════════════════════════════════════════════════════════════\n   550C · DSH skin — the style layer\n\n   Everything here is scoped to `html[data-550c]`, which the client half sets\n   only while this plugin's skin is switched on; switching it off in 设置 → 通用\n   removes the whole layer and cannot leave anything behind.\n\n   THE ONE RULE THIS FILE FOLLOWS\n\n   It changes how DSH looks, never where anything is. No padding, margin, size,\n   display, flex or offset is set on any of the app's own elements, so the shell\n   composes exactly as DSH composed it and every control keeps the hit target\n   and the geometry its authors designed. What changes is colour (the `--dsw-*`\n   ladder is written by the client half out of src/palettes.js), type, rules,\n   corners, glow, and a set of absolutely-positioned decorations.\n\n   Decorations are the one place geometry is touched at all: they are\n   `position:absolute` pseudo-elements with `pointer-events:none`, which paint\n   inside a box without contributing to layout. `position:relative` is set only\n   where one needs an anchor, and never with an offset, so nothing moves.\n\n   Class selectors use the CSS-module LOCAL name via `[class*=\"_name\"]`: the\n   hash in front of it (`pI_x6G_frame`, `hHd-Xa_root`) changes between DSH\n   builds, the local name does not. Names generic enough to collide across\n   modules (`_root`, `_row`, `_title`) are not used bare.\n   ═══════════════════════════════════════════════════════════════════════════ */\n\n/* ── 1. TYPE ─────────────────────────────────────────────────────────────── */\n\n/* The splash's Windows fixed-pitch pair: Cascadia Mono for Latin, NSimSun for\n   CJK — fixed-pitch per glyph, which is what makes mixed text line up. The\n   opt-out exists because a fully monospaced UI is a strong opinion.\n   Font sizes are deliberately NOT touched: changing them would reflow DSH's\n   own layout, and this layer does not do that. */\n/* The body typeface is a preference; machine surfaces are not. Code, terminal\n   and HUD read the three dedicated public font tokens and therefore remain\n   monospace even when the body is sans. `data-550c-mono` is retained only as a\n   compatibility attribute for older documents and has no styling authority. */\nhtml[data-550c] {\n  --dsw-font-family: var(--dsh-550c-font-body);\n  --ds-font-family-code: var(--dsh-550c-font-code);\n}\n\nhtml[data-550c] :where(pre, code, kbd, samp, [class*='_shiki'], [class*='_terminal'], .c-terminal) {\n  font-family: var(--dsh-550c-font-code);\n}\n\nhtml[data-550c] :where(.c-console-head, .c-console-input, .c-load) {\n  font-family: var(--dsh-550c-font-terminal);\n}\n\nhtml[data-550c] :where(.c-dash, .c-panel-frame) {\n  font-family: var(--dsh-550c-font-hud);\n}\n\nhtml[data-550c] {\n  -webkit-font-smoothing: antialiased;\n  --c-reading-accent: var(--c-amber-b);\n  --c-editor-wash: 8%;\n  --c-editor-focus-wash: 14%;\n}\n\nhtml[data-550c][data-550c-tone='light'] {\n  --c-reading-accent: var(--c-amber-d);\n  --c-editor-wash: 5%;\n  --c-editor-focus-wash: 9%;\n}\n\nhtml[data-550c] ::selection {\n  background: var(--dsh-550c-selection-bg);\n  color: var(--dsh-550c-selection-text);\n}\n\n/* DSH's own small labels — section headers, scope triggers, panel seats — take\n   the tracked uppercase treatment the splash uses for machine labels. */\nhtml[data-550c] :where([class*='_sectionLabel'], [class*='_seatLabel'], [class*='_triggerLabel'], [class*='_sectionHeader']) {\n  letter-spacing: 0.1em;\n}\n\n/* A leading tick on section headers, drawn as a decoration. */\nhtml[data-550c] :where([class*='_sectionLabel'])::before {\n  content: '▚ ';\n  color: var(--c-amber-d);\n}\n\n/* ── 2. SURFACES ─────────────────────────────────────────────────────────── */\n\n/* NOTHING HERE RESHAPES A BOX, AND NOTHING HERE DRAWS ONE.\n\n   Two earlier passes did, and both were wrong in the same way — they piled\n   decoration onto the app instead of recolouring it:\n\n   1. A global `border-radius: 2px` squared off every control. DSH's own design\n      is soft and round; forcing its corners square made the skin look like a\n      different program bolted on, and it is what \"板正\" actually was.\n   2. Every card, bubble, popover, menu, tooltip, toast and dialog got a 1px\n      phosphor ring AND eight one-pixel corner brackets. On a page like the\n      agent-preset list that is dozens of hard rectangles and hundreds of\n      bracket segments — a lot of ink saying nothing. A machine console is\n      allowed to be beautiful, but not by accumulation.\n\n   So the app keeps its own radii, and raised surfaces are separated by TONE\n   alone. The faint ring that used to sit here was still drawing a rectangle\n   around every card, and a rectangle is a box however thin you make it — the\n   surface ladder already steps `bgBase` → `bgPanel` → `bgWin`, which is how the\n   splash separates its own panes. Nothing is added, so each surface keeps\n   whatever elevation the app already gave it. */\n\n/* ── 3. CONTROLS ─────────────────────────────────────────────────────────── */\n\n/* Primary actions glow instead of casting: the accent fill plus the splash's own\n   button bloom. */\nhtml[data-550c] :where([class*='_primary']) {\n  box-shadow: 0 0 14px rgba(var(--c-glow-rgb), 0.22);\n}\n\nhtml[data-550c]:not([data-ueg-skin='on']) :where(button, [role='button']):hover {\n  box-shadow: 0 0 12px rgba(var(--c-glow-rgb), 0.18);\n}\n\n/* Focus is a phosphor ring, not a browser outline. `outline` is used rather than\n   a border so focus never changes a box's size. */\nhtml[data-550c] :focus-visible {\n  outline: 1px solid var(--c-amber);\n  outline-offset: 1px;\n  box-shadow: var(--c-glow-soft);\n}\n\n/* The new-session button is the console's power switch: the accent on its face,\n   not a ring drawn round it. */\nhtml[data-550c] :where([class*='_newSession']) {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n}\n\n/* Selected rows carry the accent rule the splash puts on an active window title.\n   An inset shadow, so the row keeps its box. */\nhtml[data-550c] :where([class*='_sessionRow'], [class*='_projectRow'], [class*='_folder'])[class*='_selected'],\nhtml[data-550c] :where([class*='_folderActive']) {\n  box-shadow: inset 2px 0 0 0 var(--c-amber);\n}\n\n/* ── 4. THE COMPOSER ─────────────────────────────────────────────────────── */\n\n/* The composer is a POOL OF LIGHT, not a panel.\n\n   It used to be a filled rounded rectangle, and that is why it still read as a\n   box even with its border removed: a flat fill of `bgWin` on a darker page IS a\n   rectangle, however soft its corners. So there is no fill at all — only a soft\n   radial bloom that fades out before it reaches an edge, which leaves nothing\n   for the eye to trace. The input text sits on the page's own ground, where it\n   has all the contrast it needs. */\nhtml[data-550c] [data-composer-card] {\n  background: radial-gradient(84% 110% at 50% 32%, color-mix(in srgb, var(--c-amber) var(--c-editor-wash), transparent), transparent 68%);\n  box-shadow: inset 0 -1px color-mix(in srgb, var(--c-amber) 24%, transparent);\n  caret-color: var(--c-amber);\n}\n\nhtml[data-550c] [data-composer-input] {\n  color: var(--c-text);\n}\n\nhtml[data-550c] :is([data-composer-input] [class*='_placeholder'], [data-composer-placeholder]) {\n  color: var(--dsw-alias-label-secondary);\n}\n\n/* The composer's own copy follows the same 等宽 switch as everything else.\n   It is gated deliberately rather than always-on: the workspace seat sizes\n   itself against the composer's text metrics, so a font swap here narrows that\n   seat by two pixels. With the switch off the skin's geometry is byte-identical\n   to stock DSH; with it on, the only difference left anywhere is text metrics,\n   which is what choosing a different typeface means. */\nhtml[data-550c][data-550c-body-font='mono'] [data-composer-input] {\n  font-family: var(--dsh-550c-font-body);\n}\n\nhtml[data-550c] [data-composer-card]:focus-within {\n  background: radial-gradient(84% 110% at 50% 32%, color-mix(in srgb, var(--c-amber) var(--c-editor-focus-wash), transparent), transparent 68%);\n  box-shadow: inset 0 -2px var(--c-amber);\n}\n\n/* A block cursor parked at the end of an EMPTY composer — the one place a caret\n   glyph is stable, because an empty editor has one line and no flow to disturb.\n   The real caret still works; it just also blinks in phosphor.\n\n   layout-exempt: this is the single decoration in the whole layer that sits IN\n   TEXT FLOW rather than out of it. It has to be inline-block with a width to be\n   visible at all, so unlike every other rule here it does occupy space — the\n   width of one glyph plus 3px, after the placeholder's last character. That is\n   bounded and invisible in practice (the composer is hundreds of pixels wider\n   than its placeholder), but it is a real exception, so it is marked and\n   counted by test/layout-contract.test.mjs rather than hidden. Verified by\n   tools/scenarios/rects.js, which measures the placeholder's box for exactly\n   this reason. */\nhtml[data-550c]:not([data-ueg-skin='on']) [data-composer-input] :where([class*='_placeholder'])::after,\nhtml[data-550c]:not([data-ueg-skin='on']) [data-composer-placeholder]::after {\n  content: '';\n  display: inline-block;\n  width: 0.55em;\n  height: 1.05em;\n  margin-left: 3px;\n  vertical-align: -0.18em;\n  background: var(--c-amber);\n  opacity: 0.75;\n  animation: c-blink 1.06s steps(1) infinite;\n}\n\nhtml[data-550c] [data-composer-card] :where([class*='_trigger'], [class*='_triggerLabel'], [class*='_modes']) {\n  font-family: var(--dsh-550c-font-terminal);\n  letter-spacing: 0.04em;\n}\n\n/* ── 5. TRANSCRIPT, MARKDOWN, CODE ───────────────────────────────────────── */\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) :where(h1, h2, h3) {\n  color: var(--c-reading-accent);\n  letter-spacing: 0.02em;\n}\n\nhtml[data-550c]:not([data-ueg-skin='on']) :where([class*='_markdown'], article, [class*='_md']) h2::before {\n  content: '▸ ';\n  color: var(--c-amber-d);\n}\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) a {\n  color: var(--c-reading-accent);\n  text-decoration-color: currentColor;\n  text-underline-offset: 2px;\n}\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) :not(pre) > code:not(pre code) {\n  color: var(--c-reading-accent);\n  background-color: var(--dsh-550c-code-bg);\n  box-shadow: inset 0 -1px color-mix(in srgb, var(--c-amber) 24%, transparent);\n}\n\n/* Keep Shiki's per-token colors; only paint the ground and plain code ink. */\nhtml[data-550c] :where(pre, [class*='_shiki']) {\n  color: var(--dsh-550c-code-text);\n  background-color: var(--dsh-550c-code-bg);\n}\n\n/* Generic, hash-free diff and error surfaces. DSH and Markdown renderers use\n   these ordinary names/attributes; a future build may add another, but this\n   contract never needs its CSS-module hash to match. */\nhtml[data-550c] :where(\n  [data-diff='add'], [data-diff-type='add'], .diff-add, .addition, ins\n) {\n  background-color: var(--dsh-550c-diff-add-bg);\n  color: var(--dsh-550c-diff-add-text);\n}\n\nhtml[data-550c] :where(\n  [data-diff='add'], [data-diff-type='add'], .diff-add, .addition\n) {\n  box-shadow: inset 2px 0 0 var(--dsh-550c-diff-add-text);\n}\n\nhtml[data-550c] :where(\n  [data-diff='del'], [data-diff='delete'], [data-diff-type='del'], .diff-del, .deletion, del\n) {\n  background-color: var(--dsh-550c-diff-del-bg);\n  color: var(--dsh-550c-diff-del-text);\n}\n\nhtml[data-550c] :where(\n  [data-diff='del'], [data-diff='delete'], [data-diff-type='del'], .diff-del, .deletion\n) {\n  box-shadow: inset 2px 0 0 var(--dsh-550c-diff-del-text);\n}\n\nhtml[data-550c] :where(\n  [role='alert'], [aria-invalid='true'], [data-error], [data-state='error'], .error, .error-message\n) {\n  color: var(--dsh-550c-error);\n  background-color: var(--dsh-550c-error-bg);\n  box-shadow: inset 2px 0 0 var(--dsh-550c-error);\n}\n\nhtml[data-550c] :where([class*='_markdown'], article) :where(th, td) {\n  border-color: rgba(var(--c-glow-rgb), 0.24);\n}\n\nhtml[data-550c] :where([class*='_markdown'], article) th {\n  color: var(--c-reading-accent);\n  letter-spacing: 0.06em;\n}\n\n/* Blockquotes keep whatever border the app gave them and are only recoloured —\n   widening a border would reflow the quote's text. The accent strip is drawn as\n   an inset shadow so it reads as the splash's note strip either way. */\nhtml[data-550c] :where([class*='_markdown'], article) blockquote {\n  border-left-color: var(--c-amber-d);\n  background: rgba(var(--c-glow-rgb), 0.05);\n  box-shadow: inset 2px 0 0 0 var(--c-amber-d);\n}\n\n/* ── 6. RUNNING WORK AS CHARACTER CELLS ──────────────────────────────────── */\n\n/* A tool call that is still running gets the splash's cell bar as an advancing\n   underline, rather than a smooth web progress bar. Decorated, not resized. */\nhtml[data-550c] :where([data-state='running'], [data-running], [class*='_running']) {\n  position: relative;\n}\n\nhtml[data-550c] :where([data-state='running'], [data-running], [class*='_running'])::after {\n  content: '';\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: 3px;\n  pointer-events: none;\n  background-image: repeating-linear-gradient(90deg, var(--c-amber) 0 4px, transparent 4px 7px);\n  opacity: 0.5;\n  animation: c-cells 1.2s linear infinite;\n}\n\n@keyframes c-cells {\n  from {\n    background-position-x: 0;\n  }\n  to {\n    background-position-x: 7px;\n  }\n}\n\n/* ── THE RUNNING STATUS: DELIBERATELY NO RULE ────────────────────────────── */\n\n/* `深度求索中，用时 41秒` is the app's own line, drawn while a turn is running.\n   It reads as a console readout because its COLOUR comes from the scheme — see\n   `--dsw-alias-label-deep-diving` in `src/palettes.js`. `.EvIC1a_running` sets\n   `color` from that token and rebinds the shared text shimmer to\n   `--dsw-alias-label-deep-diving-shimmer`, so owning the pair is the whole\n   treatment and the app supplies the sweep.\n\n   AN EARLIER PASS PAINTED OVER IT AND MADE IT WORSE. It set\n   `background-clip: text` with a gradient built from `--c-text-dim`, and\n   `color: transparent` to let the gradient show. That replaced a phosphor-coloured\n   line with a *grey* one that only brightened where the band passed — reported,\n   exactly, as \"深度求索太没辨识度了\". It also fought the app's own shimmer with a\n   second, differently-timed one. Tokens, not paint: the line was never the\n   problem, its colour was.\n\n   Nothing is added and nothing is resized, so the contract holds either way —\n   but the reason to prefer the token is that it is one value instead of a\n   gradient, a keyframe, a clip and a transparent-colour trick. */\n\n/* ── ELEVATED SURFACES ARE PANELS, NOT GLASS ─────────────────────────────── */\n\n/* DSH's menus and hover cards are translucent by design: they paint\n   `--dsw-menu-surface-fill` and then blur and saturate whatever sits behind them\n   (`blur(40px) saturate(150%)`). Over a console that reads as frosted plastic —\n   the milkiness is the blur pulling the page's colours up through the panel.\n\n   The fill itself is now the scheme's panel material, nearly opaque (see\n   `--dsw-menu-surface-fill` in `src/palettes.js`), which already leaves the\n   filter nothing to show. Turning it off as well is the honest statement of the\n   intent, and it is the cheaper frame: a full-screen backdrop filter is real work\n   on every open.\n\n   Declared on `body`, not on `html`, and for the same reason the ladder is:\n   DSH defines this token on `body`, and a custom property set on an ancestor is\n   shadowed by the descendant's own declaration. `html[data-550c] body` outranks\n   it; `html[data-550c]` alone would not. */\nhtml[data-550c] body {\n  --dsw-menu-backdrop-filter: none;\n}\n\n/* ── 7. SCROLLBARS AS RAILS ──────────────────────────────────────────────── */\n\n/* Appearance only. The scrollbar's THICKNESS is a layout property: the app's\n   scroll bodies are `overflow:auto`, so a wider scrollbar narrows their content\n   box and shifts everything inside by the difference. An earlier draft set\n   `width:10px` here and moved the composer cluster by two pixels — caught by\n   tools/scenarios/rects.js. Colour, corner and thumb inset are free; size is\n   not, so the platform's own width is left alone. */\nhtml[data-550c] ::-webkit-scrollbar-track {\n  background: rgba(var(--c-glow-rgb), 0.05);\n}\n\nhtml[data-550c] ::-webkit-scrollbar-thumb {\n  border-radius: 0;\n  background-clip: padding-box;\n}\n\nhtml[data-550c] ::-webkit-scrollbar-corner {\n  background: transparent;\n}\n\nhtml[data-550c] {\n  scrollbar-color: var(--dsw-alias-scrollbar-bg-l1) transparent;\n}\n\n/* ── 8. ATMOSPHERE ───────────────────────────────────────────────────────── */\n\n/* One overlay carries every atmospheric effect, so they switch as a unit and can\n   never intercept a click. It sits above the app (2147480000) but below the boot\n   splash (2147482000), so a splash playing over a skinned UI stays clean. */\nhtml[data-550c] .c-crt,\nhtml[data-550c] .c-crt * {\n  pointer-events: none !important;\n  /* The darwin base sheet turns direct body children into no-drag regions;\n     `initial` takes this overlay out of that computation rather than turning\n     the whole top of the window into a drag handle. */\n  -webkit-app-region: initial !important;\n}\n\nhtml[data-550c] .c-crt {\n  position: fixed;\n  inset: 0;\n  z-index: 2147480000;\n  overflow: hidden;\n}\n\n/* The same darwin exemption as .c-crt above, for the layers added later.\n   Issue #3: on macOS the window could not be dragged while the skin was on —\n   `html[data-platform=darwin] body > :not(#root)` turns every direct body child\n   into a no-drag rectangle, and these three cover the whole viewport, so they\n   subtract the entire window from the draggable area. `initial` computes to\n   `none`, which takes the layer out of that computation instead of punching a\n   no-drag hole through the whole window. */\nhtml[data-550c] .c-grid,\nhtml[data-550c] .c-ueg-earth-bg,\nhtml[data-550c] .c-eye,\nhtml[data-550c] .c-lift {\n  -webkit-app-region: initial !important;\n}\n\n/* Scanlines: a 3px period at very low alpha. The alpha is load-bearing —\n   anything above ~0.2 turns 12px CJK into mush. */\nhtml[data-550c] .c-crt .c-scan {\n  position: absolute;\n  inset: 0;\n  background: repeating-linear-gradient(180deg, var(--dsh-550c-scanline) 0 1px, rgba(0, 0, 0, 0) 1px 3px);\n  opacity: var(--c-scan-strength, 0.5);\n}\n\n/* The rolling refresh band a CRT shows: one soft bright bar, very slow. */\nhtml[data-550c] .c-crt .c-roll {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 0;\n  height: 28vh;\n  /* 【性能】原来动画 top（每帧布局 + 重绘整条 28vh 的渐变）。\n     改成 transform，交给合成层；will-change 让它只提升一次。 */\n  will-change: transform;\n  background: linear-gradient(\n    180deg,\n    rgba(var(--c-glow-rgb), 0) 0%,\n    rgba(var(--c-glow-rgb), 0.035) 50%,\n    rgba(var(--c-glow-rgb), 0) 100%\n  );\n  animation: c-roll 9s linear infinite;\n}\n\n@keyframes c-roll {\n  from {\n    transform: translateY(-30vh);\n  }\n  to {\n    transform: translateY(100vh);\n  }\n}\n\n/* Vignette: the tube's corner falloff. */\nhtml[data-550c] .c-crt .c-vig {\n  position: absolute;\n  inset: 0;\n  background: radial-gradient(ellipse 78% 78% at 50% 50%, rgba(0, 0, 0, 0) 55%, rgba(0, 0, 0, 0.42) 100%);\n  opacity: var(--c-vig-strength, 0.7);\n}\n\n/* A barely-there global flicker. Stepped, not smooth: a smooth sine reads as a\n   rendering bug, a stepped one reads as a phosphor. */\nhtml[data-550c] .c-crt .c-flicker {\n  position: absolute;\n  inset: 0;\n  background: rgba(var(--c-glow-rgb), 0.012);\n  animation: c-flick 4.7s steps(1) infinite;\n}\n\n@keyframes c-flick {\n  0%,\n  96% {\n    opacity: 0;\n  }\n  96.5% {\n    opacity: 1;\n  }\n  97% {\n    opacity: 0;\n  }\n  98.2% {\n    opacity: 1;\n  }\n  98.6% {\n    opacity: 0;\n  }\n  100% {\n    opacity: 0;\n  }\n}\n\n/* The bloom: a soft accent wash from the top of the tube, which is what makes\n   the palette feel emissive rather than merely dark. */\nhtml[data-550c] .c-crt .c-bloom {\n  position: absolute;\n  inset: 0;\n  background: radial-gradient(ellipse 60% 40% at 50% 0%, rgba(var(--c-glow-rgb), 0.06), rgba(var(--c-glow-rgb), 0) 70%);\n}\n\n/* The prompt cursor: a blinking block at the end of the transcript, which is\n   where the splash's log ends too. */\nhtml[data-550c] .c-cursor::after {\n  content: '';\n  display: inline-block;\n  width: 0.62em;\n  height: 1em;\n  margin-left: 2px;\n  vertical-align: -0.16em;\n  background: var(--c-amber);\n  box-shadow: 0 0 7px rgba(var(--c-glow-rgb), 0.6);\n  animation: c-blink 1.06s steps(1) infinite;\n}\n\n/* The ● REC beat, for the session activity dot the sidebar already draws. */\nhtml[data-550c] .c-rec > s {\n  animation: c-blink 1.06s steps(1) infinite;\n}\n\n@keyframes c-blink {\n  0%,\n  50% {\n    opacity: 1;\n  }\n  50.01%,\n  100% {\n    opacity: 0.12;\n  }\n}\n\n/* ── 9. EFFECT SWITCHES ──────────────────────────────────────────────────── */\n\nhtml[data-550c][data-550c-scan='off'] .c-crt .c-scan,\nhtml[data-550c][data-550c-scan='off'] .c-crt .c-roll,\nhtml[data-550c][data-550c-scan='off'] .c-crt .c-flicker,\nhtml[data-550c][data-550c-vig='off'] .c-crt .c-vig,\nhtml[data-550c][data-550c-vig='off'] .c-crt .c-bloom {\n  display: none;\n}\n\n/* ── 10. THE DIALOG BOX, REBUILT AS A CONSOLE ────────────────────────────── */\n\n/* THE ONE AUTHORISED LAYOUT EXCEPTION.\n\n   Everything else in this sheet is forbidden from changing DSH's geometry, and\n   test/layout-contract.test.mjs enforces that. The dialog box is deliberately\n   different: this pass gives it a header band (the animated mark and the rate\n   meter, top left), a terminal input, and a control row where the compute-load\n   rheostat abuts the model selector. The composer card therefore gets taller,\n   and the geometry check knows it — it asserts that nothing OUTSIDE the composer\n   moves, and reports the composer region separately instead of pretending it is\n   fixed.\n\n   THE STYLE, AND WHAT IT IS NOT\n\n   An earlier pass drew this like a dot-matrix terminal: `█`/`·` text, 1px\n   right-angled brackets, character-cell bars. It read as a 1980s compiler and\n   clashed with DSH, whose surfaces are soft, rounded and quiet.\n\n   So the rule for everything below is LIGHT, NOT LINES. Where the old pass put a\n   border it now puts a gradient or a glow; where it put square corners it puts\n   the app's own radii; where it put a row of characters it puts a rail with a\n   luminous fill. The console still reads as a machine — but as a machine that\n   belongs to this application. */\n\nhtml[data-550c] .c-console-head {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  box-sizing: border-box;\n  padding: 0 6px 9px;\n  font-family: var(--c-mono);\n  font-size: 10px;\n  line-height: 1;\n  letter-spacing: 0.16em;\n  text-transform: uppercase;\n  color: var(--c-text-dim);\n  user-select: none;\n}\n\n/* The mark is NOT framed, and it is not text. It is a grid of cells whose empty\n   positions are invisible, so the logotype reads as lettering rather than as a\n   dot matrix — the difference between depicting a machine and emulating its\n   display hardware. */\nhtml[data-550c] .c-mark {\n  --cell: 3px;\n  display: grid;\n  grid-template-columns: repeat(var(--cols), var(--cell));\n  gap: 1px;\n  flex: none;\n  /* 【性能】这里原来挂着 c-mark-breathe（对容器做 filter 动画）。\n     filter 每帧都要重绘整块 95 格的点阵，实测占皮肤总 CPU 的三分之二。\n     呼吸感由每个格子的 c-mark-shimmer 提供，容器不再单独动画。 */\n}\n\nhtml[data-550c] .c-cell {\n  width: var(--cell);\n  height: var(--cell);\n  border-radius: 0.5px;\n  background: transparent;\n}\n\n/* Only lit cells are drawn. `data-lit` is set by the boot sequence, one cell at\n   a time, so the mark writes itself out and then stays. */\nhtml[data-550c] .c-cell[data-lit='1'] {\n  background: var(--c-amber);\n  box-shadow: 0 0 4px rgba(var(--c-glow-rgb), 0.7);\n  /* The phase is per COLUMN, so the light travels across the mark as a wave\n     instead of the whole thing blinking. This is what makes it dynamic. */\n  animation: c-mark-shimmer 2.6s ease-in-out infinite;\n  animation-delay: calc(var(--col) * 65ms);\n}\n\n@keyframes c-mark-shimmer {\n  0%,\n  100% {\n    opacity: 0.45;\n  }\n  50% {\n    opacity: 1;\n  }\n}\n\n/* ── THE MARK WHILE THE AGENT IS WORKING ─────────────────────────────────── */\n\n/* The logo loads. There is no separate spinner and no progress box: the mark\n   itself enters a loading state, which is the only honest way to show \"this\n   machine is working\" on a console whose identity IS this mark.\n\n   The sweep runs in READING order (`--seq`, not `--col`), so the light travels\n   the way the logotype was written — which reads as the logo being written out\n   again, on a loop. A wave across the columns would only look like the idle\n   shimmer moving faster, which is why the two use different phases.\n\n   Negative delays so the loop is already in flight on the first frame; and the\n   cells go dark at the tail rather than merely dimming, so the sweep has a head\n   and a tail and the direction is unmistakable. */\nhtml[data-550c] .c-console-head[data-550c-working] .c-cell[data-lit='1'] {\n  animation: c-mark-rewrite 1.35s linear infinite;\n  animation-delay: calc(var(--seq) * -22ms);\n}\n\n@keyframes c-mark-rewrite {\n  0% {\n    opacity: 1;\n    box-shadow: 0 0 11px rgba(var(--c-glow-rgb), 1);\n  }\n  45% {\n    opacity: 0.5;\n    box-shadow: 0 0 4px rgba(var(--c-glow-rgb), 0.4);\n  }\n  70%,\n  100% {\n    opacity: 0.14;\n    box-shadow: none;\n  }\n}\n\n/* The readout turns with it, so the working state is legible as text and not only\n   as movement. */\nhtml[data-550c] .c-console-head[data-550c-working] .c-console-state {\n  color: var(--c-amber-b);\n  text-shadow: 0 0 9px currentColor;\n}\n\n/* The breathing glow stops while working: it belongs to the resting state, and\n   two rhythms at once would muddy the sweep. */\nhtml[data-550c] .c-console-head[data-550c-working] .c-mark {\n  animation: none;\n}\n\n/* ── the rate meter, in the header right after the mark ──────────────────── */\n\n/* A RATE gauge, not a progress bar: it shows how fast the machine is writing at\n   this moment, and falls back to nothing when output stops. A hairline rail with\n   a luminous fill, and it takes the header's spare width — a meter too short to\n   separate a quiet answer from a fast one is not a meter. */\nhtml[data-550c] .c-tps {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex: 1 1 auto;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-tps-rail {\n  position: relative;\n  flex: 1 1 auto;\n  min-width: 0;\n  height: 5px;\n  border-radius: 999px;\n  /* An inset well rather than a flat line: the rail has to read as a channel the\n     light travels along, or the meter looks like a rule on the page. */\n  background: rgba(var(--c-glow-rgb), 0.1);\n  box-shadow: inset 0 0 0 1px rgba(var(--c-glow-rgb), 0.13);\n  overflow: hidden;\n}\n\n/* A slow highlight that travels the empty rail while nothing is being written.\n   A gauge sitting at zero should still look powered — and this is the same\n   travelling light as the mark's shimmer, so the two read as one instrument. */\nhtml[data-550c] .c-tps-rail::after {\n  content: '';\n  position: absolute;\n  inset: 0;\n  border-radius: 999px;\n  background: linear-gradient(90deg, transparent, rgba(var(--c-glow-rgb), 0.5), transparent);\n  background-size: 34% 100%;\n  background-repeat: no-repeat;\n  animation: c-tps-scan 3.4s ease-in-out infinite;\n  transition: opacity 0.4s linear;\n}\n\n/* Once there is real output the scan gets out of the way: the fill is the\n   reading, and a second moving light would compete with it. */\nhtml[data-550c] .c-tps[data-550c-level='busy'] .c-tps-rail::after,\nhtml[data-550c] .c-tps[data-550c-level='hot'] .c-tps-rail::after {\n  opacity: 0;\n}\n\n@keyframes c-tps-scan {\n  0% {\n    background-position: -40% 0;\n  }\n  100% {\n    background-position: 140% 0;\n  }\n}\n\nhtml[data-550c] .c-tps-fill {\n  position: relative;\n  z-index: 1;\n  width: 0;\n  height: 100%;\n  border-radius: 999px;\n  background: linear-gradient(90deg, rgba(var(--c-glow-rgb), 0.5), var(--c-amber));\n  /* A short ease, not a linear snap: the reading should settle, not twitch. */\n  transition: width 0.28s ease-out, background 0.3s linear;\n}\n\nhtml[data-550c] .c-tps-value {\n  flex: none;\n  min-width: 6ch;\n  color: var(--c-text-faint);\n  font-variant-numeric: tabular-nums;\n  text-align: right;\n  transition: color 0.3s linear;\n}\n\nhtml[data-550c] .c-tps-unit {\n  flex: none;\n  color: var(--c-text-faint);\n  letter-spacing: 0.1em;\n}\n\n/* The pressure ladder: quiet → busy → hot. Colour carries the meaning. */\nhtml[data-550c] .c-tps[data-550c-level='busy'] .c-tps-fill {\n  background: linear-gradient(90deg, rgba(var(--c-glow-rgb), 0.55), var(--c-amber), var(--c-amber-b));\n}\n\nhtml[data-550c] .c-tps[data-550c-level='busy'] .c-tps-value {\n  color: var(--c-amber);\n}\n\nhtml[data-550c] .c-tps[data-550c-level='hot'] .c-tps-fill {\n  background: linear-gradient(90deg, var(--c-amber), var(--c-amber-b), var(--c-amber-b));\n  box-shadow: 0 0 10px rgba(var(--c-glow-rgb), 0.8);\n}\n\nhtml[data-550c] .c-tps[data-550c-level='hot'] .c-tps-value {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n}\n\nhtml[data-550c] .c-console-session {\n  flex: none;\n  color: var(--c-text-faint);\n  font-variant-numeric: tabular-nums;\n  opacity: 0.75;\n}\n\nhtml[data-550c] .c-console-state {\n  flex: none;\n  color: var(--c-amber-b);\n  letter-spacing: 0.24em;\n  text-shadow: var(--c-glow-text);\n}\n\n/* ── the compute-load rheostat, laid out in the control row's middle ─────── */\n\n/* ALWAYS ON SCREEN, ALWAYS GRABBABLE. There is no trigger and no popover: a\n   fader you must open first is a menu, not a fader. It takes the control row's\n   empty middle — between the app's tools group and its trailing group — and\n   stretches to fill it. */\nhtml[data-550c] .c-load {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  /* The greedy item in the row: the app's own groups stay at their natural width\n     at the two ends, and the fader owns everything between them. */\n  flex: 1 1 auto;\n  min-width: 120px;\n  font-family: var(--c-mono);\n  font-size: 10px;\n  line-height: 1;\n  letter-spacing: 0.14em;\n  text-transform: uppercase;\n  user-select: none;\n}\n\nhtml[data-550c] .c-load-key {\n  flex: none;\n  color: var(--c-text-faint);\n  letter-spacing: 0.16em;\n}\n\nhtml[data-550c] .c-load-now {\n  flex: none;\n  min-width: 4ch;\n  color: var(--c-amber);\n  transition: color 0.25s linear, text-shadow 0.25s linear;\n}\n\n/* The fader itself. */\nhtml[data-550c] .c-load-track {\n  position: relative;\n  flex: 1 1 auto;\n  min-width: 0;\n  height: 20px;\n  cursor: ew-resize;\n  touch-action: none;\n}\n\n/* THE BLOCKS: dense narrow slanted rectangles, packed edge to edge. Each one is\n   a skewed rectangle with its own edges and its own gap, which is what a striped\n   gradient cannot draw — and the whole point of the texture is that the cells\n   stay countable. Flex distributes them, so their width follows the track. */\nhtml[data-550c] .c-load-cells {\n  position: absolute;\n  inset: 0;\n  display: flex;\n  align-items: center;\n  gap: 2px;\n}\n\nhtml[data-550c] .c-load-cell {\n  flex: 1 1 0;\n  min-width: 0;\n  height: 13px;\n  border-radius: 1px;\n  /* The slant. One angle for every block, so the row reads as a single sheared\n     surface rather than a set of independently tilted chips. */\n  transform: skewX(-18deg);\n  background: rgba(var(--c-glow-rgb), 0.16);\n  transition: background 0.18s linear, box-shadow 0.18s linear;\n}\n\n/* A lit block: the accent on its face plus a little bloom, so a lit run reads as\n   powered rather than merely brighter.\n\n   And it FLOWS. Only lit blocks carry the animation, so the movement exists only\n   where the load has already reached — the dark blocks stay perfectly still, and\n   the boundary between moving light and dead cells is what makes the covered\n   region legible as \"live\" at a glance. The phase comes from the block's own\n   index, so the light travels along the run as a wave instead of every cell\n   pulsing together. The delay is negative so the wave is already in motion on\n   the first frame rather than starting from the left edge. */\nhtml[data-550c] .c-load-cell[data-lit='1'] {\n  background: var(--c-amber);\n  box-shadow: 0 0 6px rgba(var(--c-glow-rgb), 0.7);\n  animation: c-load-flow 1.7s linear infinite;\n  animation-delay: calc(var(--i) * -55ms);\n}\n\n@keyframes c-load-flow {\n  0%,\n  100% {\n    opacity: 0.55;\n  }\n  45% {\n    opacity: 1;\n  }\n}\n\n/* The handle: a bright slanted bar sitting on the boundary between lit and dark,\n   at the same angle as the blocks so it reads as part of the same surface. */\nhtml[data-550c] .c-load-detents {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: 4px;\n  pointer-events: none;\n}\n\nhtml[data-550c] .c-load-notch {\n  position: absolute;\n  bottom: 0;\n  width: 2px;\n  height: 3px;\n  transform: translateX(-50%) skewX(-18deg);\n  background: rgba(var(--c-glow-rgb), 0.28);\n  transition: height 140ms ease, background-color 140ms ease, box-shadow 140ms ease;\n}\n\nhtml[data-550c] .c-load-notch[data-passed='1'] {\n  background: rgba(var(--c-glow-rgb), 0.52);\n}\n\nhtml[data-550c] .c-load-notch[data-active='1'] {\n  height: 5px;\n  background: var(--c-amber-b);\n  box-shadow: 0 0 6px rgba(var(--c-glow-rgb), 0.85);\n}\n\nhtml[data-550c] .c-load-thumb {\n  position: absolute;\n  top: 50%;\n  width: 3px;\n  height: 19px;\n  transform: translate(-50%, -50%) skewX(-18deg);\n  background: var(--c-amber-b);\n  box-shadow: 0 0 10px rgba(var(--c-glow-rgb), 0.9);\n  transition: background 0.25s linear, box-shadow 0.25s linear, transform 140ms cubic-bezier(0.22, 1, 0.36, 1);\n  pointer-events: none;\n  will-change: left, transform;\n}\n\nhtml[data-550c] .c-load-track[data-dragging='1'] {\n  cursor: grabbing;\n}\n\nhtml[data-550c] .c-load-track[data-dragging='1'] .c-load-thumb {\n  width: 4px;\n  height: 21px;\n  box-shadow: 0 0 14px rgba(var(--c-glow-rgb), 1);\n}\n\nhtml[data-550c] .c-load[data-detent-kick='1'] .c-load-thumb {\n  transform: translate(-50%, -50%) skewX(-18deg) scaleY(1.16);\n}\n\nhtml[data-550c] .c-load[data-detent-kick='1'] .c-load-now {\n  text-shadow: 0 0 12px currentColor;\n}\n\nhtml[data-550c] .c-load-track:focus-visible {\n  outline: 1px solid var(--c-amber);\n  outline-offset: 3px;\n  border-radius: 4px;\n}\n\n/* ── the load ladder ─────────────────────────────────────────────────────── */\n\n/* As the fader climbs the whole control heats up: the lit blocks, the handle and\n   the readout all shift together, so \"how loaded is it\" is legible from any of\n   them without reading a number. */\nhtml[data-550c] .c-load[data-550c-level='low'] .c-load-now {\n  color: var(--c-cyan);\n}\n\nhtml[data-550c] .c-load[data-550c-level='low'] .c-load-cell[data-lit='1'] {\n  background: var(--c-cyan);\n  box-shadow: 0 0 6px rgba(79, 209, 197, 0.6);\n}\n\nhtml[data-550c] .c-load[data-550c-level='low'] .c-load-thumb {\n  background: var(--c-cyan);\n}\n\nhtml[data-550c] .c-load[data-550c-level='mid'] .c-load-now {\n  color: var(--c-amber);\n}\n\nhtml[data-550c] .c-load[data-550c-level='high'] .c-load-now {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n}\n\nhtml[data-550c] .c-load[data-550c-level='high'] .c-load-cell[data-lit='1'] {\n  background: var(--c-amber-b);\n  box-shadow: 0 0 7px rgba(var(--c-glow-rgb), 0.85);\n}\n\nhtml[data-550c] .c-load[data-550c-level='high'] .c-load-thumb {\n  background: var(--c-amber-b);\n}\n\nhtml[data-550c] .c-load[data-550c-level='max'] .c-load-now {\n  color: var(--c-red);\n  text-shadow: 0 0 8px currentColor;\n  animation: c-load-alarm 0.9s steps(1) infinite;\n}\n\nhtml[data-550c] .c-load[data-550c-level='max'] .c-load-cell[data-lit='1'] {\n  background: var(--c-red);\n  box-shadow: 0 0 8px color-mix(in srgb, var(--c-red) 70%, transparent);\n}\n\nhtml[data-550c] .c-load[data-550c-level='max'] .c-load-thumb {\n  background: var(--c-red);\n  box-shadow: 0 0 12px color-mix(in srgb, var(--c-red) 80%, transparent);\n}\n\n@keyframes c-load-alarm {\n  0%,\n  55% {\n    opacity: 1;\n  }\n  55.01%,\n  100% {\n    opacity: 0.35;\n  }\n}\n\n/* ── the fader on a model with no effort setting ─────────────────────────── */\n\n/* `ModelSelect` renders its effort suffix only when the model has one, so an\n   absent suffix means there is nothing to choose. The fader then has to stop\n   being a control rather than keep naming a level: all cells dark, no handle,\n   no hover, a readout that says 不适用 instead of a detent.\n\n   It keeps its place in the row — the row is the app's layout and this is the\n   skin's own furniture inside it — so nothing moves when the model changes. */\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-now {\n  color: var(--c-text-faint);\n  text-shadow: none;\n  animation: none;\n}\n\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-thumb {\n  display: none;\n}\n\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-track {\n  cursor: default;\n}\n\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-cell {\n  background: rgba(var(--c-glow-rgb), 0.08);\n}\n\n/* ── the effort picker the rheostat replaces ─────────────────────────────── */\n\n/* WHILE THE CONSOLE IS DRIVING THE APP'S OWN MENUS, THEY ARE INVISIBLE.\n\n   There is no service for setting reasoning effort, so the fader sets it the way\n   a user would: it opens the model menu, steps into the 推理等级 submenu, clicks\n   the level and closes up again. That work has to happen — the option buttons\n   only exist while the menu is open — but nobody should SEE it. It was visible,\n   and the report was exact: every move of the fader flashed the effort picker\n   open and shut under the user's hand.\n\n   `visibility` rather than `display` on purpose: a `display:none` menu would be\n   laid out at zero size and is the kind of state change that can make React skip\n   work, while `visibility:hidden` keeps the menu fully built and fully\n   clickable — the drive needs it present, just not seen.\n\n   Scoped under BOTH attributes, not just the driving marker: a rule that could\n   fire while the skin is off would be able to hide the app's own menu with\n   nothing on screen to explain it.\n\n   `_menu`, not `_7KE1Ra_menu`. The hash is per-BUILD: `_7KE1Ra` is what the web\n   profile's node_modules spells, while the desktop app's asar spells the same\n   module `oXE0lW_menu`. Keying on the hash meant this rule, and every other\n   app-side selector in this plugin, silently did nothing on the desktop — where\n   the effort picker stayed on screen beside the fader that was meant to replace\n   it. Local names are stable across builds; hashes are not. */\nhtml[data-550c][data-550c-driving] [class*='_menu'] {\n  visibility: hidden !important;\n}\n\n/* The classic rheostat and UEG slider each replace the native effort picker.\n   UEG hides the suffix only on a card with a visible slider and explicitly\n   marks the matching menu item, since the menu can be outside the card.\n\n   Hidden, never removed: the option buttons inside are exactly what the console\n   clicks to set the level for real, and a `display:none` button is still\n   clickable.\n\n   layout-exempt: this rule hides one of the app's OWN nodes, which is a layout\n   property on a DSH element and therefore a genuine exception to this sheet's\n   rule. It is confined to the dialog box — the one region this pass is\n   authorised to restructure — and it is marked and counted by\n   test/layout-contract.test.mjs rather than buried inside a widened check. */\nhtml[data-550c]:not([data-ueg-skin='on'])[data-550c-mark='on'] [data-550c-effort],\nhtml[data-550c]:not([data-ueg-skin='on'])[data-550c-mark='on'] [class*='_triggerEffort'],\nhtml[data-550c][data-ueg-skin='on'] [data-composer-card]:has(.c-ueg-effort:not([hidden])) [class*='_triggerEffort'],\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-effort-item] {\n  display: none !important;\n}\n\n/* Its own switch, so the console can be turned off without turning off the skin. */\nhtml[data-550c][data-550c-mark='off'] .c-console-head,\nhtml[data-550c][data-550c-mark='off'] .c-load {\n  display: none;\n}\n\n/* ── 11. THE INSTRUMENT PANEL: SIDEBAR ───────────────────────────────────── */\n\n/* The sidebar is the one surface that is on screen for the whole session, so it\n   is where the console's identity can afford to be stated rather than implied.\n   Everything here is either a token remap through the ladder or an\n   absolutely-positioned decoration; the column's geometry is untouched.\n\n   `data-550c-panel` carries the switch, with three values:\n     full     sidebar + backdrop grid\n     sidebar  sidebar only\n     grid     backdrop only\n     off      neither\n   The decorations are mounted by src/panel.js only for the halves that are on, so\n   the rules below can assume their nodes exist. */\n\n/* The four bracket corners. Drawn as eight gradients on one node — two per corner\n   — because a border cannot be broken at the middle of an edge without a second\n   element per corner, and this node must never grow a box of its own.\n\n   The anchor marker is what makes `inset` mean the sidebar: the column is not\n   positioned, so an absolute child of it would resolve against the viewport. On\n   the first live run it did exactly that and the frame came out 1588px wide. */\nhtml[data-550c] [data-550c-panel-anchor] {\n  position: relative;\n}\n\nhtml[data-550c] .c-panel-frame {\n  position: absolute;\n  inset: 6px;\n  pointer-events: none;\n  z-index: 3;\n  border-radius: 3px;\n  background-image:\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0),\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0),\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0),\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0);\n  background-repeat: no-repeat;\n  background-size:\n    14px 1px, 1px 14px,\n    14px 1px, 1px 14px,\n    14px 1px, 1px 14px,\n    14px 1px, 1px 14px;\n  background-position:\n    left top, left top,\n    right top, right top,\n    left bottom, left bottom,\n    right bottom, right bottom;\n  opacity: 0.65;\n}\n\n/* The raster every instrument face has printed on it. Very low alpha: at 0.05 it\n   is the surface's texture, above about 0.1 it competes with 12px CJK. */\nhtml[data-550c] .c-panel-frame::before {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  background-image:\n    repeating-linear-gradient(0deg, var(--c-rule) 0 1px, transparent 1px 24px),\n    repeating-linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px 24px);\n  opacity: 0.055;\n}\n\n/* The label band at the head of the column. Dashed, like a form's field rule, and\n   spaced like the splash's panel captions. */\nhtml[data-550c] .c-panel-frame::after {\n  content: '550C // CONSOLE';\n  position: absolute;\n  left: 0;\n  right: 0;\n  /* INSIDE the frame's own inset, not above it. At `top:-7px` the label sat\n     outside the column and was clipped by its top edge — the one place on this\n     surface where there is free space is between the frame's rule and the\n     wordmark, and that is where it goes. */\n  top: 6px;\n  padding: 0 8px 3px;\n  font-family: var(--c-mono);\n  font-size: 8px;\n  line-height: 10px;\n  letter-spacing: 0.34em;\n  color: var(--c-amber-d, var(--c-text-faint));\n  text-transform: uppercase;\n  background-image: linear-gradient(90deg, var(--c-rule) 0 6px, transparent 6px 12px);\n  background-repeat: repeat-x;\n  background-position: left bottom;\n  background-size: 12px 1px;\n  /* The rule has to sit still while the label reads: a moving background here\n     would drag the text with it. Only the opacity breathes. */\n  animation: c-panel-breathe 6.4s ease-in-out infinite;\n}\n\n@keyframes c-panel-breathe {\n  0%,\n  100% {\n    opacity: 0.55;\n  }\n  50% {\n    opacity: 1;\n  }\n}\n\n/* A status tick on every session row, in the row's leading gutter. It is the\n   smallest possible statement of \"this row is a channel\", and it costs one node\n   per row. */\nhtml[data-550c] .c-panel-tick {\n  position: absolute;\n  left: 4px;\n  top: 50%;\n  width: 2px;\n  height: 10px;\n  margin-top: -5px;\n  pointer-events: none;\n  background: var(--c-amber-d, var(--c-text-faint));\n  opacity: 0.5;\n  transition: opacity 0.2s linear, background 0.2s linear;\n}\n\nhtml[data-550c] [data-row-key^='session:'] {\n  position: relative;\n}\n\nhtml[data-550c] [data-row-key^='session:']:is(:focus-visible, :has(:focus-visible)) {\n  outline: 1px solid var(--c-amber);\n  outline-offset: -2px;\n}\n\nhtml[data-550c] [data-row-key^='session:']:is(:hover, :focus-visible, :has(:focus-visible)) .c-panel-tick {\n  background: var(--c-amber);\n  opacity: 1;\n}\n\n/* The project rows get a hairline rail down the group, so a workspace's sessions\n   read as belonging to it rather than merely following it. Drawn as a gradient on\n   the app's own row — no node, and no layout property. */\nhtml[data-550c] [data-row-key^='workspace:'] {\n  background-image: linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px);\n  background-repeat: no-repeat;\n  background-position: 9px bottom;\n  background-size: 1px 8px;\n  opacity: 1;\n}\n\n/* ── 11b. THE OPEN CHANNEL: HOVER INTERFERENCE, INVERTED SELECTION ──────── */\n\n/* A conversation row is a channel, and switching to one is a channel opening.\n   The two states say that the way a terminal does:\n\n     hover     a short burst of interference\n     selected  a solid phosphor edge on a stable tinted surface\n\n   NOTHING HERE MOVES THE ROW. The tear is a pseudo-element's\n   `background-position`, which is paint; the selection is `background` and\n   `color`. `transform` — the obvious way to displace a slice — is a layout\n   property on a DSH element and is forbidden by this sheet's own contract, and\n   it would move the row's hit target as well as its pixels.\n\n   Interference fires once on hover. Keyboard focus uses the regular focus ring. */\n\nhtml[data-550c] [data-row-key^='session:']::after {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  border-radius: inherit;\n  opacity: 0;\n  /* Three slices at three heights, in the scheme's own tear triple. NOT a fixed\n     red/green/blue: whether a tear is chromatic is a property of the phosphor,\n     and hardcoding one put a red fringe on the P4 white screen — a different\n     machine leaking into this one. See `glitch` in `src/palettes.js`.\n     `screen` so they add light where they cross the row's text rather than\n     punching holes in it. */\n  background-image:\n    linear-gradient(90deg, transparent 0 6%, var(--c-glitch-1) 6% 38%, transparent 38%),\n    linear-gradient(90deg, transparent 0 46%, var(--c-glitch-2) 46% 68%, transparent 68%),\n    linear-gradient(90deg, transparent 0 74%, var(--c-glitch-3) 74% 94%, transparent 94%);\n  background-size: 100% 3px, 100% 2px, 100% 4px;\n  background-repeat: no-repeat;\n  background-position: 0 24%, 0 58%, 0 80%;\n  mix-blend-mode: screen;\n}\n\n@media (hover: hover) {\n  html[data-550c] [data-row-key^='session:']:not([aria-selected='true']):hover {\n    background-color: color-mix(in srgb, var(--c-amber) 8%, var(--c-sidebar));\n  }\n}\n\n@media (hover: hover) and (prefers-reduced-motion: no-preference) {\n  html[data-550c] [data-row-key^='session:']:not([aria-selected='true']):hover::after {\n    animation: c-channel-tear 460ms steps(1);\n  }\n}\n\nhtml[data-550c][data-550c-tone='light'] [data-row-key^='session:']::after {\n  mix-blend-mode: multiply;\n  --c-tear-peak: 0.16;\n}\n\n/* The displacement is the whole effect: each slice jumps to a different x on each\n   step, so the row appears to lose horizontal hold for a frame or two. */\n@keyframes c-channel-tear {\n  0%,\n  20% {\n    opacity: 0;\n  }\n  21% {\n    opacity: var(--c-tear-peak, 0.55);\n    background-position: -8px 24%, 11px 58%, -5px 80%;\n  }\n  34% {\n    opacity: calc(var(--c-tear-peak, 0.55) * 0.55);\n    background-position: 6px 19%, -9px 62%, 7px 76%;\n  }\n  45% {\n    opacity: var(--c-tear-peak, 0.55);\n    background-position: -4px 31%, 5px 55%, -11px 83%;\n  }\n  56% {\n    opacity: calc(var(--c-tear-peak, 0.55) * 0.7);\n    background-position: 9px 26%, -6px 60%, 3px 79%;\n  }\n  67%,\n  100% {\n    opacity: 0;\n  }\n}\n\n/* ── the selected conversation ──────────────────────────────────────────── */\n\n/* Keep the title in high-contrast ink and let the edge carry the selection. */\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] {\n  background: linear-gradient(90deg, color-mix(in srgb, var(--c-amber) 16%, var(--c-sidebar)), var(--c-sidebar));\n  box-shadow: inset 2px 0 var(--c-amber);\n  color: var(--c-text);\n}\n\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] :where(time) {\n  color: var(--dsw-alias-label-secondary);\n}\n\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] .c-panel-tick {\n  background: var(--c-amber);\n  opacity: 1;\n  box-shadow: none;\n}\n\n/* ── 12. THE INSTRUMENT PANEL: BACKDROP ──────────────────────────────────── */\n\n/* The console's floor.\n\n   IT IS DRAWN UNDER THE APP, NOT OVER IT. `\u003cbody>` first child, `z-index:-1`, so\n   the app's own surfaces paint on top of it — the frame, the sidebar and the\n   centre column all paint a background, and a layer above them would be drawing\n   over the application rather than behind it. What shows through is exactly the\n   area the app leaves transparent.\n\n   `position:fixed` so it covers the viewport without contributing a scrollable\n   area of its own. */\nhtml[data-550c] .c-grid {\n  position: fixed;\n  inset: 0;\n  z-index: -1;\n  pointer-events: none;\n  background-color: var(--c-bg);\n  background-image:\n    /* The bloom: the light a CRT spills onto the wall behind it. */\n    radial-gradient(ellipse 70% 46% at 50% -6%, rgba(var(--c-glow-rgb), 0.07), transparent 70%),\n    /* The MAJOR grid, every 120px: four squares of the minor grid. */\n    repeating-linear-gradient(0deg, var(--c-rule) 0 1px, transparent 1px 120px),\n    repeating-linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px 120px);\n}\n\n/* The minor grid, every 24px, at a quarter of the major lines' weight — two\n   layers rather than one image, because a single `background-image` cannot give\n   its own rules different alphas and graph paper is what one weight looks like. */\nhtml[data-550c] .c-grid::before {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  background-image:\n    repeating-linear-gradient(0deg, var(--c-rule) 0 1px, transparent 1px 24px),\n    repeating-linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px 24px);\n  opacity: 0.32;\n}\n\n/* THERE WAS A SCAN HEAD HERE, AND IT COST FRAMES.\n *\n * A `.c-grid::after` drifted a 22vh gradient down the tube on an infinite\n * `transform` animation — and it was the single cause of the stutter reported\n * when the sidebar expands. Measured on one page load, same gesture each time:\n *\n *   as shipped                8 frames over 33ms, worst 33.5\n *   scan head hidden          0 frames over 33ms, worst 16.8\n *   scan head promoted        1 frame  over 33ms, worst 33.3   (will-change)\n *\n * PERFECT 60fps with it gone, and only when it is gone. A viewport-sized\n * gradient animating behind a `z-index:-1` layer cannot be composited on its own\n * without a permanent full-screen layer, and even promoted it still dropped a\n * frame; the repaints it forced underneath were the cost.\n *\n * It is also REDUNDANT: the CRT layer already carries a rolling refresh band\n * (`.c-roll`), which is the same idea done once. Two drifting bands on one\n * screen is not atmosphere, it is noise — and this one was paying for it in\n * dropped frames on every sidebar transition. */\n\n/* ── 12b. STANDALONE UEG SKIN (FRAMELESS · LIGHT-DRIVEN · ZERO BOX CLUTTER) ─ */\n\n/* Anchor on `_centerCol`: local stacking context (`z-index: 0` for Earth, `1` for UI).\n   Only `[data-phase]` goes transparent so Settings / Plugins panels keep solid ground. */\nhtml[data-550c][data-ueg-skin='on'][data-ueg-backdrop]:not([data-ueg-backdrop='off']) [data-ueg-earth-anchor] {\n  position: relative;\n  isolation: isolate;\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-ueg-backdrop]:not([data-ueg-backdrop='off']) [data-ueg-earth-anchor] > [data-ueg-fg='rel'] {\n  position: relative;\n  z-index: 1;\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-ueg-backdrop]:not([data-ueg-backdrop='off']) [data-ueg-earth-anchor] > [data-ueg-fg='keep'] {\n  z-index: 1;\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-ueg-backdrop]:not([data-ueg-backdrop='off']) [data-ueg-earth-anchor] [data-phase] {\n  background: transparent !important;\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-ueg-backdrop]:not([data-ueg-backdrop='off']) [data-ueg-earth-anchor] [data-phase='active'] [class*='_composerSeat'] {\n  background: linear-gradient(\n    180deg,\n    rgba(var(--u-bg-rgb), 0) 0px,\n    rgba(var(--u-bg-rgb), 0.28) 36px,\n    rgba(var(--u-bg-rgb), 0.62) 100%\n  );\n}\n\n/* Pixel-faithful Wandering Earth thrust-pole deep space backdrop:\n   Instant poster frame + live looping WebM scaled to commanding ~47% viewport height\n   while keeping the ENTIRE planet, 360° bristling corona, and 2-o'clock shafts uncropped. */\nhtml[data-550c] .c-ueg-earth-bg {\n  position: absolute;\n  inset: 0;\n  z-index: 0;\n  pointer-events: none;\n  overflow: hidden;\n  background: var(--u-bg);\n  transition: opacity 260ms ease, background 220ms ease;\n}\n\nhtml[data-550c] [data-ueg-earth-anchor]:not(:has([data-phase])) > .c-ueg-earth-bg {\n  opacity: 0;\n  visibility: hidden;\n}\n\nhtml[data-550c] .c-ueg-earth-bg .c-ueg-earth-poster,\nhtml[data-550c] .c-ueg-earth-bg .c-ueg-earth-video {\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  object-fit: contain;\n  object-position: 50% 48%;\n  transform: scale(1.38);\n  transform-origin: 50% 48%;\n  opacity: 1;\n  mix-blend-mode: screen;\n  filter: brightness(0.93) contrast(1.14);\n  -webkit-mask-image: radial-gradient(ellipse 68% 68% at 50% 48%, #000 44%, transparent 84%);\n  mask-image: radial-gradient(ellipse 68% 68% at 50% 48%, #000 44%, transparent 84%);\n  transition: opacity 380ms ease;\n  pointer-events: none;\n}\n\nhtml[data-550c][data-ueg-backdrop='earth'] .c-ueg-earth-bg[data-video-ready='on'] .c-ueg-earth-poster {\n  opacity: 0;\n}\n\nhtml[data-550c][data-ueg-backdrop='still'] .c-ueg-earth-bg .c-ueg-earth-video {\n  display: none;\n}\n\n/* Feather-light deep-space edge vignette: keeps the blue thrust-pole radiant and vivid. */\nhtml[data-550c] .c-ueg-earth-bg::after {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  background: radial-gradient(\n    ellipse 84% 82% at 50% 48%,\n    rgba(var(--u-bg-rgb), 0) 0%,\n    rgba(var(--u-bg-rgb), 0.08) 68%,\n    rgba(var(--u-bg-rgb), 0.56) 100%\n  );\n  transition: background 380ms ease;\n}\n\nhtml[data-550c] [data-ueg-earth-anchor]:has([data-phase='active']) > .c-ueg-earth-bg .c-ueg-earth-poster,\nhtml[data-550c] [data-ueg-earth-anchor]:has([data-phase='active']) > .c-ueg-earth-bg .c-ueg-earth-video {\n  opacity: 0.82;\n}\n\nhtml[data-550c][data-ueg-backdrop='earth'] [data-ueg-earth-anchor]:has([data-phase='active']) > .c-ueg-earth-bg[data-video-ready='on'] .c-ueg-earth-poster {\n  opacity: 0;\n}\n\nhtml[data-550c] [data-ueg-earth-anchor]:has([data-phase='active']) > .c-ueg-earth-bg::after {\n  background: radial-gradient(\n    ellipse 86% 84% at 50% 48%,\n    rgba(var(--u-bg-rgb), 0.14) 0%,\n    rgba(var(--u-bg-rgb), 0.30) 66%,\n    rgba(var(--u-bg-rgb), 0.68) 100%\n  );\n}\n\nhtml[data-550c][data-ueg-backdrop='off'] .c-ueg-earth-bg,\nhtml[data-550c]:not([data-ueg-skin='on']) .c-ueg-earth-bg {\n  display: none;\n}\n\n/* ── UEG 品牌接管（Hero 标题 + 侧边栏 Logo + 任意位置鲸鱼 SVG 无损替换） ── */\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-hero],\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-side-brand],\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-rail-brand],\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-whale-host='rel'] {\n  position: relative;\n}\n\n/* 原生 DSH 鲸鱼与「探索未至之境 预览版」仅用 opacity:0 隐去，保留完整 React 树与零布局抖动。 */\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-hero] > :not(.c-ueg-hero-brand),\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-side-brand] > :not(.c-ueg-side-brand),\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-rail-brand] > :not(.c-ueg-rail-seal),\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-whale-svg] {\n  opacity: 0 !important;\n  pointer-events: none;\n}\n\nhtml[data-550c] .c-ueg-hero-brand {\n  position: absolute;\n  left: 50%;\n  top: 50%;\n  transform: translate(-50%, -52%);\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  gap: 8px;\n  pointer-events: none;\n  user-select: none;\n  z-index: 2;\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-hero-lockup {\n  display: block;\n  height: 52px;\n  width: auto;\n  max-width: min(76vw, 380px);\n  object-fit: contain;\n  filter: drop-shadow(0 2px 14px rgba(var(--u-accent-rgb), 0.24)) drop-shadow(0 1px 6px rgba(0, 0, 0, 0.92));\n}\n\nhtml[data-550c] .c-ueg-hero-sub {\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9.5px;\n  letter-spacing: 0.24em;\n  color: rgba(var(--u-ink-rgb), 0.64);\n  text-shadow: 0 1px 10px rgba(var(--u-bg-rgb), 0.92);\n}\n\n/* ── UEG 品牌接管：侧边栏 Logo（跟随当前 UEG 硬件配色） ── */\nhtml[data-550c] .c-ueg-side-brand {\n  position: absolute;\n  inset: 0;\n  display: inline-flex;\n  align-items: center;\n  gap: 8px;\n  pointer-events: none;\n  user-select: none;\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-side-seal {\n  width: 24px;\n  height: 24px;\n  flex: none;\n  object-fit: contain;\n  filter: drop-shadow(0 0 6px rgba(var(--u-accent-rgb), 0.20));\n}\n\nhtml[data-550c] .c-ueg-side-sep {\n  display: block;\n  width: 1px;\n  height: 15px;\n  background: rgba(var(--u-accent-rgb), 0.34);\n  flex: none;\n}\n\nhtml[data-550c] .c-ueg-side-words {\n  display: inline-flex;\n  align-items: baseline;\n  gap: 7px;\n}\n\nhtml[data-550c] .c-ueg-side-title {\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 14.5px;\n  font-weight: 700;\n  letter-spacing: 0.16em;\n  color: var(--u-ink);\n}\n\nhtml[data-550c] .c-ueg-side-tag {\n  font-style: normal;\n  font-size: 11px;\n  font-weight: 500;\n  letter-spacing: 0.16em;\n  color: rgba(var(--u-ink-rgb), 0.62);\n}\n\nhtml[data-550c] .c-ueg-rail-seal,\nhtml[data-550c] .c-ueg-whale-swap {\n  position: absolute;\n  left: 50%;\n  top: 50%;\n  transform: translate(-50%, -50%);\n  width: 24px;\n  height: 24px;\n  object-fit: contain;\n  pointer-events: none;\n  filter: drop-shadow(0 0 6px rgba(var(--u-accent-rgb), 0.20));\n}\n\n/* ── UEG 无框悬浮对话框（全色系自适应光丝，零糊雾、零硬框选） ── */\nhtml[data-550c][data-ueg-skin='on'] [data-composer-card] {\n  position: relative;\n  --dsw-elevation-stroke-color: transparent;\n  background: rgba(var(--u-bg-rgb), 0.76);\n  backdrop-filter: blur(22px);\n  -webkit-backdrop-filter: blur(22px);\n  border-color: transparent;\n  box-shadow:\n    inset 0 1px 0 rgba(var(--u-accent-rgb), 0.24),\n    0 22px 56px rgba(0, 0, 0, 0.56);\n  caret-color: var(--u-accent-bright);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-composer-card]:focus-within {\n  background: rgba(var(--u-bg-rgb), 0.86);\n  box-shadow:\n    inset 0 1px 0 rgba(var(--u-accent-rgb), 0.48),\n    0 24px 60px rgba(0, 0, 0, 0.68);\n}\n\nhtml[data-550c] .c-ueg-console-head {\n  container: ueg-telemetry / inline-size;\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  padding: 0 14px 2px;\n  line-height: 14px;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9.5px;\n  letter-spacing: 0.16em;\n  color: rgba(var(--u-ink-rgb), 0.54);\n  user-select: none;\n}\n\nhtml[data-550c] .c-ueg-console-id {\n  display: inline-flex;\n  align-items: center;\n  gap: 7px;\n  flex: none;\n}\n\nhtml[data-550c] .c-ueg-console-seal {\n  width: 14px;\n  height: 14px;\n  object-fit: contain;\n  opacity: 0.88;\n}\n\nhtml[data-550c] .c-ueg-console-tag {\n  font-weight: 600;\n  color: rgba(var(--u-ink-rgb), 0.92);\n  letter-spacing: 0.18em;\n}\n\nhtml[data-550c] .c-ueg-console-unit {\n  font-family: var(--dsh-550c-font-body);\n  font-size: 10.5px;\n  letter-spacing: 0.14em;\n  color: rgba(var(--u-ink-rgb), 0.46);\n}\n\nhtml[data-550c] .c-ueg-bus {\n  position: relative;\n  flex: 1;\n  height: 1px;\n  background: linear-gradient(90deg, transparent, rgba(var(--u-accent-rgb), 0.24) 20%, rgba(var(--u-accent-rgb), 0.24) 80%, transparent);\n  overflow: hidden;\n}\n\nhtml[data-550c] .c-ueg-bus::after {\n  content: '';\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  width: 64px;\n  background: linear-gradient(90deg, transparent, rgba(var(--u-accent-rgb), 0.72), transparent);\n  animation: c-ueg-bus-scan 5.2s linear infinite;\n}\n\nhtml[data-550c] .c-ueg-bus-fill {\n  position: absolute;\n  left: 0;\n  top: 0;\n  bottom: 0;\n  width: 0%;\n  background: linear-gradient(90deg, transparent, rgba(var(--u-accent-rgb), 0.65) 20%, var(--u-accent-bright));\n  transition: width 240ms ease;\n}\n\n@keyframes c-ueg-bus-scan {\n  from { transform: translateX(-72px); }\n  to { transform: translateX(480px); }\n}\n\n/* Keep space for TPS even when the input card is narrower than the window. */\n@container ueg-telemetry (max-width: 410px) {\n  html[data-550c] .c-ueg-console-head .c-ueg-console-unit { display: none; }\n}\n@container ueg-telemetry (max-width: 310px) {\n  html[data-550c] .c-ueg-console-head .c-ueg-node { display: none; }\n}\n@container ueg-telemetry (max-width: 245px) {\n  html[data-550c] .c-ueg-console-head .c-ueg-status b { display: none; }\n}\n\n/* UEG 算力轨道. The two insets match half of the native thumb's width. */\nhtml[data-550c] .c-ueg-effort:not([hidden]) {\n  --orbit: #8fdbff;\n  display: flex;\n  flex: 1 1 0;\n  min-width: 0;\n  align-items: center;\n  justify-content: center;\n  gap: 5px;\n  direction: ltr;\n  font: 500 11px/1 var(--dsh-550c-font-body, sans-serif);\n  color: rgba(var(--u-ink-rgb), .78);\n  white-space: nowrap;\n  user-select: none;\n}\nhtml[data-550c] .c-ueg-effort[data-level='low'] { --orbit: #adbedb; }\nhtml[data-550c] .c-ueg-effort[data-level='high'] { --orbit: #76eff6; }\nhtml[data-550c] .c-ueg-effort[data-level='max'] { --orbit: #ffc580; }\nhtml[data-550c][data-550c-tone='light'] .c-ueg-effort:not([hidden]) {\n  --orbit: #1169a3;\n}\nhtml[data-550c][data-550c-tone='light'] .c-ueg-effort[data-level='max'] { --orbit: #a65a0d; }\n\nhtml[data-550c] .c-ueg-effort[data-stacked='true']:not([hidden]) {\n  flex: none;\n  align-self: stretch;\n  margin: 0 12px 2px;\n}\nhtml[data-550c] .c-ueg-effort-caption { letter-spacing: .08em; }\nhtml[data-550c] .c-ueg-effort-now {\n  flex: 0 0 2.4em;\n  color: var(--orbit);\n  text-align: center;\n  font-weight: 600;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\nhtml[data-550c] .c-ueg-effort-track {\n  position: relative;\n  /* Fade the exhaust before it reaches the caption at the first stop. */\n  mask-image: linear-gradient(90deg, transparent, black 7px, black calc(100% - 4px), transparent);\n  flex: 1 1 0;\n  min-width: 0;\n  height: 32px;\n  color: var(--orbit);\n  touch-action: pan-y;\n}\nhtml[data-550c] .c-ueg-effort-rail {\n  position: absolute;\n  inset: 0 var(--radius);\n  pointer-events: none;\n}\nhtml[data-550c] .c-ueg-effort-marks {\n  position: absolute;\n  inset: 50% 0 auto;\n  height: 1px;\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  background: rgba(var(--u-ink-rgb), .2);\n}\nhtml[data-550c] .c-ueg-effort-marks::before {\n  content: '';\n  position: absolute;\n  inset: -2px 3px;\n  clip-path: inset(0 0 0 var(--passed));\n  background: repeating-linear-gradient(90deg, transparent 0 5px, rgba(var(--u-ink-rgb), .22) 5px 6px);\n}\nhtml[data-550c] .c-ueg-effort-marks span {\n  position: relative;\n  width: 0;\n}\nhtml[data-550c] .c-ueg-effort-marks span::before {\n  content: '';\n  position: absolute;\n  inset: -3px auto auto -3px;\n  width: 6px;\n  height: 6px;\n  transform: rotate(45deg);\n  background: var(--u-bg);\n  border: 1px solid rgba(var(--u-ink-rgb), .68);\n  box-sizing: border-box;\n  box-shadow: 0 0 0 2px var(--u-bg);\n}\nhtml[data-550c] .c-ueg-effort-wake {\n  position: absolute;\n  top: 50%;\n  height: 1px;\n  background: linear-gradient(90deg, currentColor, transparent 40%, currentColor 86%, transparent);\n}\nhtml[data-550c] .c-ueg-effort-wake::before {\n  content: '';\n  position: absolute;\n  inset: -11px 0;\n  background: radial-gradient(ellipse 70% 52% at 69% 50%, currentColor, transparent);\n  opacity: .36;\n}\nhtml[data-550c] .c-ueg-effort-wake svg {\n  position: absolute;\n  left: 0;\n  top: -12px;\n  width: 100%;\n  height: 24px;\n  mask-image: linear-gradient(90deg, transparent, black 14%, black 78%, transparent 98%);\n  filter: drop-shadow(0 0 2px currentColor);\n}\nhtml[data-550c] .c-ueg-effort-wake g {\n  transform-origin: center;\n}\nhtml[data-550c] .c-ueg-effort-wake g:last-child {\n  opacity: .72;\n}\nhtml[data-550c] .c-ueg-effort-planet {\n  position: absolute;\n  top: -11px;\n  right: -11px;\n  width: 22px;\n  height: 22px;\n  border-radius: 50%;\n  corner-shape: round;\n  background: radial-gradient(circle at 23% 28%, #eefaff, #4197ce 28%, #0d2449 67%, #59bbe6);\n  box-shadow: 0 0 12px color-mix(in srgb, currentColor 58%, transparent);\n}\nhtml[data-550c] .c-ueg-effort-planet[data-ready='true'] {\n  background: transparent;\n}\n/* Boot finale frame: the asymmetric plume leaves Earth's center at 70.2%.\n   Radius is 30.4% of the frame height, so 36px maps to a 22px globe. */\nhtml[data-550c] .c-ueg-effort-planet video {\n  position: absolute;\n  left: 50%;\n  top: 50%;\n  transform: translate(-70.2%, -50%);\n  width: 64px;\n  height: 36px;\n  max-width: none;\n  opacity: 0;\n}\nhtml[data-550c] .c-ueg-effort-planet[data-ready='true'] video {\n  opacity: 1;\n}\nhtml[data-550c] input.c-ueg-effort-range {\n  appearance: none;\n  position: absolute;\n  inset: 0;\n  width: 100%;\n  height: 100%;\n  padding: 0;\n  margin: 0;\n  border: none;\n  opacity: 0;\n  cursor: ew-resize;\n  touch-action: pan-y;\n  direction: ltr;\n}\nhtml[data-550c] .c-ueg-effort-range::-webkit-slider-thumb {\n  appearance: none;\n  width: calc(2 * var(--radius));\n  height: 100%;\n  cursor: grab;\n}\nhtml[data-550c] .c-ueg-effort-range::-moz-range-thumb {\n  width: calc(2 * var(--radius));\n  height: 100%;\n  border: none;\n}\nhtml[data-550c] .c-ueg-effort-track:has(:focus-visible) {\n  outline: 1px solid currentColor;\n  outline-offset: -1px;\n  border-radius: 6px;\n}\n@media (prefers-reduced-motion: no-preference) {\n  html[data-550c] .c-ueg-effort-wake g {\n    animation: c-ueg-ribbon 2.4s ease-in-out alternate infinite;\n  }\n  html[data-550c] .c-ueg-effort-wake g:last-child {\n    animation-delay: -1.6s;\n  }\n  html[data-550c] .c-ueg-effort-wake g path:last-child {\n    animation: c-ueg-transit 2.6s linear infinite;\n  }\n  html[data-550c] .c-ueg-effort-wake g:last-child path:last-child {\n    animation-delay: -1.3s;\n  }\n  html[data-550c] .c-ueg-effort-planet,\n  html[data-550c] .c-ueg-effort-track,\n  html[data-550c] .c-ueg-effort-now {\n    transition: color 180ms, transform 130ms;\n  }\n  html[data-550c] .c-ueg-effort-track:hover .c-ueg-effort-planet { transform: scale(1.1); }\n  html[data-550c] .c-ueg-effort-track:active .c-ueg-effort-planet { transform: scale(1.22); }\n}\n@keyframes c-ueg-ribbon {\n  from { transform: scaleY(.74); }\n  to { transform: scaleY(1.08); }\n}\n@keyframes c-ueg-transit {\n  to { stroke-dashoffset: 200; }\n}\n\nhtml[data-550c] .c-ueg-console-meta {\n  display: inline-flex;\n  align-items: center;\n  gap: 10px;\n  flex: none;\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-ueg-tps {\n  color: rgba(var(--u-ink-rgb), 0.86);\n}\n\nhtml[data-550c] .c-ueg-tps:empty {\n  display: none;\n}\n\nhtml[data-550c] .c-ueg-node {\n  color: rgba(var(--u-ink-rgb), 0.38);\n}\n\nhtml[data-550c] .c-ueg-status {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  color: rgba(var(--u-ink-rgb), 0.78);\n}\n\nhtml[data-550c] .c-ueg-status b {\n  font-weight: 500;\n  letter-spacing: 0.14em;\n}\n\nhtml[data-550c] .c-ueg-status-dot {\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n  background: var(--u-accent);\n  opacity: 0.90;\n}\n\nhtml[data-550c] .c-ueg-console-head[data-ueg-working] .c-ueg-status {\n  color: var(--u-accent-bright);\n}\n\nhtml[data-550c] .c-ueg-console-head[data-ueg-working] .c-ueg-status-dot {\n  background: var(--u-accent-bright);\n  box-shadow: 0 0 8px rgba(var(--u-accent-rgb), 0.82);\n  animation: c-panel-breathe 1.1s ease-in-out infinite;\n}\n\n/* UEG 对话页代码块与气泡：哑光半透分层，彻底零 1px 描边框选 */\nhtml[data-550c][data-ueg-skin='on'] [data-phase] :where(pre, [class*='_shiki']) {\n  background-color: rgba(var(--u-bg-rgb), 0.82);\n  backdrop-filter: blur(8px);\n  -webkit-backdrop-filter: blur(8px);\n  border-color: transparent;\n  box-shadow: none;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-phase] [class*='_bubble'] {\n  background: rgba(var(--u-ink-rgb), 0.075);\n  backdrop-filter: blur(12px);\n  -webkit-backdrop-filter: blur(12px);\n  border-color: transparent;\n  box-shadow: none;\n}\n\n/* ── UEG 左侧边栏：航天硬件便携工作台（全色系自适应） ── */\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor] {\n  position: relative;\n  background: var(--u-sidebar);\n  border-color: transparent;\n  box-shadow: none;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor] [class*='_root'] {\n  background: transparent;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor] [class*='_logoRow'] {\n  background: linear-gradient(90deg, rgba(var(--u-accent-rgb), 0.22) 0%, rgba(var(--u-ink-rgb), 0.05) 68%, transparent 100%) left bottom / 100% 1px no-repeat;\n}\n\nhtml[data-550c] .c-ueg-sidebar-chrome {\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  z-index: 2;\n  background: none;\n}\n\nhtml[data-550c] .c-ueg-sidebar-chrome::after {\n  content: '';\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  right: 0;\n  width: 1px;\n  background: linear-gradient(\n    180deg,\n    transparent 0%,\n    rgba(var(--u-ink-rgb), 0.08) 12%,\n    rgba(var(--u-accent-rgb), 0.14) 50%,\n    rgba(var(--u-ink-rgb), 0.08) 88%,\n    transparent 100%\n  );\n}\n\n/* 1. 顶部常驻「UEG 重工切角通行证模块」（45° 右上切角 + 3px 冷钢重柱 + 工业斜纹质感） */\nhtml[data-550c] .c-ueg-wb-idbar {\n  position: relative;\n  appearance: none;\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  width: 100%;\n  flex: none;\n  padding: 9px 10px 9px 13px;\n  margin: 0 0 10px;\n  border: 0;\n  border-radius: 0;\n  text-align: left;\n  cursor: pointer;\n  color: var(--u-ink);\n  clip-path: polygon(0 0, calc(100% - 10px) 0, 100% 10px, 100% 100%, 0 100%);\n  background:\n    repeating-linear-gradient(-45deg, rgba(var(--u-ink-rgb), 0.06) 0 2px, transparent 2px 6px) right top / 34px 100% no-repeat,\n    rgba(var(--u-ink-rgb), 0.055);\n  box-shadow:\n    inset 3px 0 0 var(--u-accent),\n    inset 0 -1px 0 rgba(var(--u-ink-rgb), 0.16);\n  overflow: hidden;\n  transition: background 180ms ease, box-shadow 180ms ease;\n}\n\nhtml[data-550c] .c-ueg-wb-idbar::before {\n  content: '';\n  position: absolute;\n  left: 0;\n  top: 0;\n  bottom: 0;\n  width: 3px;\n  background: var(--u-accent-bright);\n  transform: scaleY(0.55);\n  transform-origin: center;\n  transition: transform 200ms cubic-bezier(0.16, 1, 0.3, 1);\n}\n\nhtml[data-550c] .c-ueg-wb-idbar::after {\n  content: '';\n  position: absolute;\n  top: 0;\n  bottom: 0;\n  left: -48%;\n  width: 36%;\n  pointer-events: none;\n  background: linear-gradient(105deg, transparent, rgba(var(--u-ink-rgb), 0.10), transparent);\n  transition: left 420ms cubic-bezier(0.16, 1, 0.3, 1);\n}\n\nhtml[data-550c] .c-ueg-wb-idbar:hover {\n  background:\n    repeating-linear-gradient(-45deg, rgba(var(--u-ink-rgb), 0.10) 0 2px, transparent 2px 6px) right top / 40px 100% no-repeat,\n    rgba(var(--u-ink-rgb), 0.095);\n  box-shadow:\n    inset 3px 0 0 var(--u-accent-bright),\n    inset 0 -1px 0 rgba(var(--u-accent-rgb), 0.45);\n}\n\nhtml[data-550c] .c-ueg-wb-idbar:hover::before {\n  transform: scaleY(1);\n}\n\nhtml[data-550c] .c-ueg-wb-idbar:hover::after {\n  left: 118%;\n}\n\nhtml[data-550c] .c-ueg-wb-idbar[data-open='on'] {\n  background: rgba(var(--u-accent-rgb), 0.14);\n  box-shadow:\n    inset 3px 0 0 var(--u-accent-bright),\n    inset 0 -1px 0 rgba(var(--u-accent-rgb), 0.62);\n}\n\nhtml[data-550c] .c-ueg-wb-idbar[data-open='on']::before {\n  transform: scaleY(1);\n}\n\nhtml[data-550c] .c-ueg-wb-idbar[data-state='collapsed'] {\n  display: none;\n}\n\nhtml[data-550c] .c-ueg-wb-idbar[data-state='waiting'] {\n  opacity: 0;\n}\n\nhtml[data-550c] .c-ueg-wb-idbar[data-state='streaming'] {\n  animation: c-ueg-wb-idbar-in 260ms cubic-bezier(0.16, 1, 0.3, 1) both;\n}\n\n@keyframes c-ueg-wb-idbar-in {\n  0% { opacity: 0; clip-path: inset(0 0 100% 0); transform: translateY(-4px); }\n  100% { opacity: 1; clip-path: inset(0 0 0 0); transform: none; }\n}\n\nhtml[data-550c] .c-ueg-wb-avatar {\n  position: relative;\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 30px;\n  height: 30px;\n  flex: none;\n  border-radius: 0;\n  clip-path: polygon(0 0, calc(100% - 5px) 0, 100% 5px, 100% 100%, 0 100%);\n  background-color: var(--u-panel);\n  background-size: cover;\n  background-position: center;\n  box-shadow: inset 0 0 0 1px rgba(var(--u-ink-rgb), 0.28);\n  overflow: hidden;\n}\n\nhtml[data-550c] .c-ueg-wb-avatar-seal {\n  width: 18px;\n  height: 18px;\n  object-fit: contain;\n  opacity: 0.84;\n  pointer-events: none;\n}\n\nhtml[data-550c] .c-ueg-wb-avatar[data-has-photo='on'] .c-ueg-wb-avatar-seal,\nhtml[data-550c] .c-ueg-wb-rail-av[data-has-photo='on'] .c-ueg-wb-avatar-seal {\n  display: none;\n}\n\nhtml[data-550c] .c-ueg-wb-idinfo {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n  min-width: 0;\n  flex: 1;\n}\n\nhtml[data-550c] .c-ueg-wb-idname {\n  font-size: 12.5px;\n  font-weight: 600;\n  line-height: 1.2;\n  letter-spacing: 0.04em;\n  color: var(--u-ink);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nhtml[data-550c] .c-ueg-wb-idmeta {\n  font-style: normal;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9px;\n  line-height: 1.2;\n  letter-spacing: 0.14em;\n  color: rgba(var(--u-ink-rgb), 0.56);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-ueg-wb-idright {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  flex: none;\n}\n\nhtml[data-550c] .c-ueg-wb-pulse {\n  display: block;\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n  background: var(--u-accent);\n  animation: c-ueg-wb-pulse 2.6s ease-in-out infinite;\n}\n\n@keyframes c-ueg-wb-pulse {\n  0%, 100% { opacity: 0.36; }\n  50% { opacity: 0.95; }\n}\n\nhtml[data-550c] .c-ueg-wb-chev {\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9px;\n  letter-spacing: 0.12em;\n  color: rgba(var(--u-ink-rgb), 0.52);\n}\n\n/* 2. 收起态竖版磁条身份卡 */\nhtml[data-550c] .c-ueg-wb-rail {\n  position: absolute;\n  left: 7px;\n  right: 7px;\n  bottom: 84px;\n  height: 146px;\n  z-index: 6;\n  appearance: none;\n  border: 0;\n  border-radius: 2px;\n  padding: 10px 4px;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: space-between;\n  cursor: pointer;\n  color: rgba(var(--u-ink-rgb), 0.78);\n  background:\n    linear-gradient(90deg, transparent, rgba(var(--u-accent-rgb), 0.52), transparent) top / 100% 1px no-repeat,\n    linear-gradient(90deg, transparent, rgba(var(--u-accent-rgb), 0.30), transparent) bottom / 100% 1px no-repeat,\n    rgba(var(--u-accent-rgb), 0.04);\n  transition: background 180ms ease, color 160ms ease, transform 200ms cubic-bezier(0.16, 1, 0.3, 1);\n}\n\nhtml[data-550c] .c-ueg-wb-rail:hover {\n  color: var(--u-hi);\n  background:\n    linear-gradient(90deg, transparent, rgba(var(--u-accent-rgb), 0.90), transparent) top / 100% 1px no-repeat,\n    linear-gradient(90deg, transparent, rgba(var(--u-accent-rgb), 0.60), transparent) bottom / 100% 1px no-repeat,\n    rgba(var(--u-accent-rgb), 0.09);\n  transform: translateY(-2px);\n}\n\nhtml[data-550c] .c-ueg-wb-rail[data-state='hidden'] {\n  display: none;\n}\n\nhtml[data-550c] .c-ueg-wb-rail-av {\n  display: inline-flex;\n  align-items: center;\n  justify-content: center;\n  width: 24px;\n  height: 24px;\n  border-radius: 2px;\n  background-color: var(--u-panel);\n  background-size: cover;\n  background-position: center;\n  box-shadow: 0 0 0 1px rgba(var(--u-accent-rgb), 0.30);\n  overflow: hidden;\n  flex: none;\n}\n\nhtml[data-550c] .c-ueg-wb-rail-tag {\n  writing-mode: vertical-rl;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 8.5px;\n  letter-spacing: 0.22em;\n  color: rgba(var(--u-ink-rgb), 0.62);\n  user-select: none;\n}\n\nhtml[data-550c] .c-ueg-wb-rail-bars {\n  display: inline-flex;\n  align-items: flex-end;\n  gap: 2px;\n  height: 12px;\n}\n\nhtml[data-550c] .c-ueg-wb-rail-bars i {\n  display: block;\n  width: 2px;\n  background: rgba(var(--u-accent-rgb), 0.52);\n  border-radius: 0;\n}\n\n@media (max-height: 540px) {\n  html[data-550c] .c-ueg-wb-rail {\n    display: none;\n  }\n}\n\n/* 3. 展开第 0 帧：完整竖版 UEG 身份通行证 + 流式终端挂载幕层 */\nhtml[data-550c] .c-ueg-wb-overlay {\n  position: absolute;\n  inset: 0;\n  z-index: 15;\n  padding: 66px 12px 16px;\n  display: flex;\n  flex-direction: column;\n  justify-content: flex-start;\n  background: rgba(var(--u-bg-rgb), 0.97);\n  backdrop-filter: blur(18px);\n  -webkit-backdrop-filter: blur(18px);\n  cursor: pointer;\n  overflow: hidden;\n  transition: opacity 150ms cubic-bezier(0.22, 1, 0.36, 1), clip-path 165ms cubic-bezier(0.16, 1, 0.3, 1);\n}\n\nhtml[data-550c] .c-ueg-wb-overlay[data-state='idle'] {\n  display: none;\n  pointer-events: none;\n}\n\nhtml[data-550c] .c-ueg-wb-overlay[data-state='verifying'] {\n  opacity: 1;\n  clip-path: inset(0 0 0 0);\n  pointer-events: auto;\n}\n\nhtml[data-550c] .c-ueg-wb-overlay[data-state='handoff'] {\n  opacity: 0;\n  clip-path: inset(0 0 92% 0);\n  pointer-events: none;\n}\n\nhtml[data-550c] .c-ueg-wb-ovcard {\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n  padding: 16px 13px 14px;\n  background:\n    linear-gradient(90deg, transparent, rgba(var(--u-accent-rgb), 0.62) 28%, var(--u-accent-bright) 50%, rgba(var(--u-accent-rgb), 0.62) 72%, transparent) top / 100% 1px no-repeat,\n    linear-gradient(90deg, transparent, rgba(var(--u-accent-rgb), 0.28) 50%, transparent) bottom / 100% 1px no-repeat,\n    linear-gradient(155deg, rgba(var(--u-accent-rgb), 0.08) 0%, rgba(var(--u-bg-rgb), 0.55) 64%, rgba(var(--u-bg-rgb), 0.25) 100%);\n  overflow: hidden;\n  transition: transform 240ms cubic-bezier(0.16, 1, 0.3, 1), opacity 200ms ease;\n}\n\nhtml[data-550c] .c-ueg-wb-overlay[data-state='handoff'] .c-ueg-wb-ovcard {\n  transform: translateY(-20px) scaleY(0.90);\n  opacity: 0;\n}\n\nhtml[data-550c] .c-ueg-wb-scanline {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: -12px;\n  height: 22px;\n  pointer-events: none;\n  background: linear-gradient(180deg, transparent, rgba(var(--u-accent-rgb), 0.32) 50%, var(--u-accent-bright) 54%, transparent);\n  animation: c-ueg-wb-scan 310ms cubic-bezier(0.22, 1, 0.36, 1) both;\n}\n\n@keyframes c-ueg-wb-scan {\n  0% { top: -18px; opacity: 0; }\n  18% { opacity: 1; }\n  85% { opacity: 0.9; }\n  100% { top: 105%; opacity: 0; }\n}\n\nhtml[data-550c] .c-ueg-wb-ovhead {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  padding-bottom: 9px;\n  background: linear-gradient(90deg, rgba(var(--u-accent-rgb), 0.24), transparent 90%) bottom / 100% 1px no-repeat;\n}\n\nhtml[data-550c] .c-ueg-wb-ovseal {\n  width: 15px;\n  height: 15px;\n  object-fit: contain;\n  flex: none;\n}\n\nhtml[data-550c] .c-ueg-wb-ovtitle {\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9px;\n  letter-spacing: 0.18em;\n  color: rgba(var(--u-ink-rgb), 0.62);\n  flex: 1;\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-wb-ovstatus {\n  font-style: normal;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9px;\n  font-weight: 700;\n  letter-spacing: 0.16em;\n  color: var(--u-accent-bright);\n}\n\nhtml[data-550c] .c-ueg-wb-ovhero {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n}\n\nhtml[data-550c] .c-ueg-wb-photo {\n  position: relative;\n  width: 56px;\n  height: 70px;\n  flex: none;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  border-radius: 2px;\n  background-color: var(--u-panel);\n  background-size: cover;\n  background-position: center;\n  box-shadow: inset 0 0 0 1px rgba(var(--u-accent-rgb), 0.28);\n  overflow: hidden;\n}\n\nhtml[data-550c] .c-ueg-wb-photo-sm {\n  width: 52px;\n  height: 64px;\n}\n\nhtml[data-550c] .c-ueg-wb-photo-seal {\n  width: 30px;\n  height: 30px;\n  object-fit: contain;\n  opacity: 0.72;\n}\n\nhtml[data-550c] .c-ueg-wb-photo[data-has-photo='on'] .c-ueg-wb-photo-seal {\n  display: none;\n}\n\nhtml[data-550c] .c-ueg-wb-ovbio {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 0;\n  flex: 1;\n}\n\nhtml[data-550c] .c-ueg-wb-ovname {\n  font-size: 18px;\n  font-weight: 700;\n  line-height: 1.2;\n  color: var(--u-ink);\n  letter-spacing: 0.04em;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nhtml[data-550c] .c-ueg-wb-ovsub {\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9px;\n  letter-spacing: 0.12em;\n  color: rgba(var(--u-ink-rgb), 0.54);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nhtml[data-550c] .c-ueg-wb-ovserial {\n  margin-top: 4px;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9.5px;\n  letter-spacing: 0.14em;\n  color: rgba(var(--u-ink-rgb), 0.86);\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-ueg-wb-ovlevel {\n  font-size: 10px;\n  color: rgba(var(--u-ink-rgb), 0.68);\n  letter-spacing: 0.06em;\n}\n\nhtml[data-550c] .c-ueg-wb-bars {\n  display: flex;\n  align-items: flex-end;\n  gap: 3px;\n  height: 22px;\n  padding-top: 2px;\n}\n\nhtml[data-550c] .c-ueg-wb-bars i {\n  display: block;\n  flex: 1;\n  background: linear-gradient(180deg, var(--u-accent), rgba(var(--u-accent-rgb), 0.28));\n  transform-origin: bottom center;\n  border-radius: 0;\n}\n\nhtml[data-550c] .c-ueg-wb-streamlog {\n  display: flex;\n  flex-direction: column;\n  gap: 5px;\n  min-height: 58px;\n  padding-top: 10px;\n  background: linear-gradient(90deg, rgba(var(--u-accent-rgb), 0.22), transparent 90%) top / 100% 1px no-repeat;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9.5px;\n  line-height: 1.45;\n  letter-spacing: 0.06em;\n  color: rgba(var(--u-ink-rgb), 0.58);\n}\n\nhtml[data-550c] .c-ueg-wb-logline {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  animation: c-ueg-wb-logtype 160ms cubic-bezier(0.16, 1, 0.3, 1) both;\n}\n\nhtml[data-550c] .c-ueg-wb-log-ok {\n  color: var(--u-ink);\n}\n\n@keyframes c-ueg-wb-logtype {\n  0% { opacity: 0; clip-path: inset(0 100% 0 0); transform: translateX(-4px); }\n  100% { opacity: 1; clip-path: inset(0 0 0 0); transform: none; }\n}\n\n/* 4. 常驻态点开：完整 UEG 身份通行证抽屉（更紧致克制，零灰块按钮） */\nhtml[data-550c] .c-ueg-wb-drawer {\n  position: absolute;\n  top: 108px;\n  left: 0;\n  right: 0;\n  bottom: 52px;\n  z-index: 14;\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  padding: 13px 14px 14px;\n  overflow-y: auto;\n  scrollbar-width: thin;\n  scrollbar-color: rgba(var(--u-ink-rgb), 0.16) transparent;\n  border-radius: 0;\n  background:\n    linear-gradient(90deg, rgba(var(--u-accent-rgb), 0.42) 0%, var(--u-accent-bright) 42%, rgba(var(--u-accent-rgb), 0.14) 84%, transparent 100%) top / 100% 1px no-repeat,\n    linear-gradient(90deg, rgba(var(--u-accent-rgb), 0.22) 0%, transparent 82%) bottom / 100% 1px no-repeat,\n    rgba(var(--u-sidebar-rgb), 0.985);\n  backdrop-filter: blur(22px);\n  -webkit-backdrop-filter: blur(22px);\n  box-shadow: 0 20px 44px rgba(0, 0, 0, 0.55);\n  opacity: 0;\n  pointer-events: none;\n  clip-path: inset(0 0 100% 0);\n  transform: translateY(-6px);\n  transition: opacity 200ms ease, clip-path 280ms cubic-bezier(0.16, 1, 0.3, 1), transform 260ms cubic-bezier(0.16, 1, 0.3, 1);\n}\n\nhtml[data-550c] .c-ueg-wb-drawer[data-open='on'] {\n  opacity: 1;\n  pointer-events: auto;\n  clip-path: inset(0 0 0 0);\n  transform: none;\n}\n\nhtml[data-550c] .c-ueg-wb-drhead {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding-bottom: 8px;\n  background: linear-gradient(90deg, rgba(var(--u-accent-rgb), 0.22), transparent 90%) bottom / 100% 1px no-repeat;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 8.5px;\n  letter-spacing: 0.16em;\n  color: rgba(var(--u-ink-rgb), 0.62);\n}\n\nhtml[data-550c] .c-ueg-wb-drhead span {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nhtml[data-550c] .c-ueg-wb-drbtn {\n  appearance: none;\n  border: 0;\n  background: transparent;\n  padding: 2px 4px;\n  color: rgba(var(--u-ink-rgb), 0.68);\n  font-size: 11px;\n  white-space: nowrap;\n  flex: none;\n  cursor: pointer;\n  transition: color 160ms ease;\n}\n\nhtml[data-550c] .c-ueg-wb-drbtn:hover {\n  color: var(--u-hi);\n}\n\nhtml[data-550c] .c-ueg-wb-drtop {\n  display: flex;\n  align-items: center;\n  gap: 11px;\n}\n\nhtml[data-550c] .c-ueg-wb-drmain {\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  min-width: 0;\n  flex: 1;\n}\n\nhtml[data-550c] .c-ueg-wb-drname {\n  font-size: 16.5px;\n  font-weight: 700;\n  color: var(--u-ink);\n  letter-spacing: 0.03em;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nhtml[data-550c] .c-ueg-wb-drsub {\n  font-size: 10px;\n  color: rgba(var(--u-ink-rgb), 0.56);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nhtml[data-550c] .c-ueg-wb-drserial {\n  margin-top: 2px;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9.5px;\n  letter-spacing: 0.14em;\n  color: rgba(var(--u-ink-rgb), 0.86);\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-ueg-wb-drfields {\n  display: grid;\n  grid-template-columns: 1fr;\n  gap: 5px;\n  padding: 7px 0;\n  background:\n    linear-gradient(90deg, rgba(var(--u-ink-rgb), 0.12), transparent 90%) top / 100% 1px no-repeat,\n    linear-gradient(90deg, rgba(var(--u-ink-rgb), 0.12), transparent 90%) bottom / 100% 1px no-repeat;\n}\n\nhtml[data-550c] .c-ueg-wb-drfield {\n  display: flex;\n  justify-content: space-between;\n  align-items: baseline;\n  gap: 10px;\n  font-size: 10.5px;\n  line-height: 1.35;\n}\n\nhtml[data-550c] .c-ueg-wb-drfield span {\n  flex: none;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9px;\n  letter-spacing: 0.12em;\n  color: rgba(var(--u-ink-rgb), 0.46);\n}\n\nhtml[data-550c] .c-ueg-wb-drfield b {\n  font-weight: 500;\n  color: rgba(var(--u-ink-rgb), 0.90);\n  text-align: right;\n  word-break: break-word;\n}\n\nhtml[data-550c] .c-ueg-wb-drqrrow {\n  display: flex;\n  align-items: center;\n  gap: 11px;\n}\n\nhtml[data-550c] .c-ueg-wb-qr {\n  width: 76px;\n  height: 76px;\n  flex: none;\n  border-radius: 1px;\n  box-shadow: 0 0 0 1px rgba(var(--u-accent-rgb), 0.20);\n  image-rendering: pixelated;\n}\n\nhtml[data-550c] .c-ueg-wb-drqrmeta {\n  display: flex;\n  flex-direction: column;\n  gap: 7px;\n  min-width: 0;\n  flex: 1;\n}\n\nhtml[data-550c] .c-ueg-wb-drqrhint {\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 8px;\n  line-height: 1.4;\n  letter-spacing: 0.14em;\n  color: rgba(var(--u-ink-rgb), 0.46);\n}\n\nhtml[data-550c] .c-ueg-wb-dractions {\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n/* 终末地重工切角机械操作键 */\nhtml[data-550c] .c-ueg-wb-draction {\n  appearance: none;\n  border: 0;\n  border-radius: 0;\n  padding: 6px 8px;\n  text-align: left;\n  font-size: 10.5px;\n  font-weight: 600;\n  letter-spacing: 0.12em;\n  cursor: pointer;\n  color: rgba(var(--u-ink-rgb), 0.84);\n  background: rgba(var(--u-ink-rgb), 0.06);\n  box-shadow: inset 2px 0 0 rgba(var(--u-ink-rgb), 0.36);\n  clip-path: polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 0 100%);\n  transition: background 150ms ease, color 150ms ease, box-shadow 150ms ease;\n}\n\nhtml[data-550c] .c-ueg-wb-draction:hover {\n  background: rgba(var(--u-ink-rgb), 0.14);\n  box-shadow: inset 3px 0 0 var(--u-accent-bright);\n  color: var(--u-hi);\n}\n\nhtml[data-550c] .c-ueg-wb-draction-pri {\n  background: var(--u-ink);\n  color: var(--u-bg);\n  box-shadow: none;\n  font-weight: 700;\n}\n\nhtml[data-550c] .c-ueg-wb-draction-pri:hover {\n  background: var(--u-hi);\n  color: var(--u-bg);\n  box-shadow: none;\n}\n\n/* 抽屉底部快捷硬件色盘条（切角方块重工色块） */\nhtml[data-550c] .c-ueg-wb-palrow {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding-top: 9px;\n  background: linear-gradient(90deg, rgba(var(--u-ink-rgb), 0.16), transparent 90%) top / 100% 1px no-repeat;\n}\n\nhtml[data-550c] .c-ueg-wb-pallbl {\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 8.5px;\n  letter-spacing: 0.16em;\n  color: rgba(var(--u-ink-rgb), 0.52);\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-wb-pals {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n}\n\nhtml[data-550c] .c-ueg-wb-paldot {\n  appearance: none;\n  width: 15px;\n  height: 15px;\n  padding: 0;\n  border: 0;\n  border-radius: 0;\n  clip-path: polygon(0 0, calc(100% - 4px) 0, 100% 4px, 100% 100%, 0 100%);\n  cursor: pointer;\n  box-shadow: inset 0 0 0 1px rgba(127, 127, 127, 0.45);\n  opacity: 0.72;\n  transition: transform 150ms ease, opacity 150ms ease, box-shadow 150ms ease;\n}\n\nhtml[data-550c] .c-ueg-wb-paldot:hover {\n  opacity: 1;\n  transform: translateY(-1px);\n}\n\nhtml[data-550c] .c-ueg-wb-paldot[data-active='on'] {\n  opacity: 1;\n  box-shadow: 0 0 0 1.5px var(--u-sidebar), 0 0 0 3px var(--u-accent-bright);\n}\n\n/* 5. 底部便携终端遥测坞 */\nhtml[data-550c] .c-ueg-wb-dock {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 7px 6px 5px;\n  margin-bottom: 4px;\n  background: linear-gradient(90deg, rgba(var(--u-accent-rgb), 0.22) 0%, rgba(var(--u-ink-rgb), 0.05) 75%, transparent 100%) top / 100% 1px no-repeat;\n  font-family: var(--dsh-550c-font-hud);\n  font-size: 9px;\n  letter-spacing: 0.13em;\n  color: rgba(var(--u-ink-rgb), 0.52);\n  font-variant-numeric: tabular-nums;\n  user-select: none;\n}\n\nhtml[data-550c] .c-ueg-wb-dock[data-state='collapsed'] {\n  display: none;\n}\n\nhtml[data-550c] .c-ueg-wb-dock[data-state='waiting'] {\n  opacity: 0;\n}\n\nhtml[data-550c] .c-ueg-wb-dock[data-state='streaming'] {\n  animation: c-ueg-wb-dock-in 240ms cubic-bezier(0.16, 1, 0.3, 1) 210ms both;\n}\n\n@keyframes c-ueg-wb-dock-in {\n  0% { opacity: 0; transform: translateY(6px); }\n  100% { opacity: 1; transform: none; }\n}\n\nhtml[data-550c] .c-ueg-wb-dock-l,\nhtml[data-550c] .c-ueg-wb-dock-r {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-ueg-wb-dock-dot {\n  display: block;\n  width: 4px;\n  height: 4px;\n  border-radius: 50%;\n  background: var(--u-accent);\n  opacity: 0.88;\n}\n\nhtml[data-550c] .c-ueg-wb-dock[data-working='on'] .c-ueg-wb-dock-dot {\n  background: var(--u-accent-bright);\n  box-shadow: 0 0 8px rgba(var(--u-accent-rgb), 0.85);\n  animation: c-panel-breathe 1.05s ease-in-out infinite;\n}\n\nhtml[data-550c] .c-ueg-wb-dock-state {\n  font-weight: 600;\n  color: rgba(var(--u-ink-rgb), 0.82);\n}\n\nhtml[data-550c] .c-ueg-wb-dock[data-working='on'] .c-ueg-wb-dock-state {\n  color: var(--u-accent-bright);\n}\n\nhtml[data-550c] .c-ueg-wb-dock-tps {\n  color: var(--u-accent-bright);\n}\n\nhtml[data-550c] .c-ueg-wb-dock-tps:empty {\n  display: none;\n}\n\nhtml[data-550c] .c-ueg-wb-dock-node {\n  color: rgba(var(--u-ink-rgb), 0.40);\n}\n\nhtml[data-550c] .c-ueg-wb-dock-clock {\n  color: rgba(var(--u-ink-rgb), 0.64);\n}\n\n/* 6. 逐层流式加载动效（仅在展开瞬间 365–690ms 触发，零持久 transform / layout 污染） */\n@keyframes c-ueg-wb-layer-in {\n  0% { opacity: 0; transform: translateY(-6px); clip-path: inset(0 100% 0 0); }\n  100% { opacity: 1; transform: none; clip-path: inset(0 0 0 0); }\n}\n\n@keyframes c-ueg-wb-row-in {\n  0% { opacity: 0; transform: translateX(-8px); }\n  100% { opacity: 1; transform: none; }\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] button[class*='_newSession'] {\n  animation: c-ueg-wb-layer-in 210ms cubic-bezier(0.16, 1, 0.3, 1) 365ms backwards;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [class*='_panelList'] {\n  animation: c-ueg-wb-layer-in 210ms cubic-bezier(0.16, 1, 0.3, 1) 410ms backwards;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [class*='_sectionHeader'] {\n  animation: c-ueg-wb-layer-in 200ms cubic-bezier(0.16, 1, 0.3, 1) 450ms backwards;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx] {\n  animation: c-ueg-wb-row-in 195ms cubic-bezier(0.16, 1, 0.3, 1) backwards;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='0'] { animation-delay: 465ms; }\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='1'] { animation-delay: 486ms; }\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='2'] { animation-delay: 507ms; }\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='3'] { animation-delay: 528ms; }\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='4'] { animation-delay: 549ms; }\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='5'] { animation-delay: 570ms; }\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='6'] { animation-delay: 591ms; }\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='7'] { animation-delay: 612ms; }\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='8'] { animation-delay: 633ms; }\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [data-ueg-sidx='9'] { animation-delay: 654ms; }\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor][data-ueg-wb-anim='streaming'] [class*='_footArea'] {\n  animation: c-ueg-wb-layer-in 210ms cubic-bezier(0.16, 1, 0.3, 1) 525ms backwards;\n}\n\n/* 7. 左侧工作台原生宿主元素：终末地冷钢切角重工交互（零改动宿主盒尺寸） */\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor] [class*='_regionArea'] {\n  scrollbar-width: thin;\n  scrollbar-color: rgba(var(--u-ink-rgb), 0.18) transparent;\n}\n\nhtml[data-550c][data-ueg-skin='on'] button[class*='_newSession'] {\n  background:\n    repeating-linear-gradient(-45deg, rgba(var(--u-ink-rgb), 0.06) 0 2px, transparent 2px 6px) right center / 28px 100% no-repeat,\n    rgba(var(--u-ink-rgb), 0.065);\n  border-color: transparent;\n  border-radius: 0;\n  clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%);\n  box-shadow:\n    inset 3px 0 0 var(--u-accent),\n    inset 0 -1px 0 rgba(var(--u-ink-rgb), 0.16);\n  color: var(--u-ink);\n  font-weight: 700;\n  letter-spacing: 0.14em;\n  text-shadow: none;\n  transition: background 150ms ease, color 140ms ease, box-shadow 150ms ease;\n}\n\nhtml[data-550c][data-ueg-skin='on'] button[class*='_newSession']:hover {\n  background: var(--u-ink);\n  border-color: transparent;\n  border-radius: 0;\n  box-shadow: none;\n  color: var(--u-bg);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [class*='_collapsed'] button[class*='_newSession'] {\n  background: rgba(var(--u-ink-rgb), 0.09);\n  clip-path: none;\n  border-radius: 0;\n  box-shadow: inset 2px 0 0 var(--u-accent);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [class*='_collapsed'] button[class*='_newSession']:hover {\n  background: var(--u-ink);\n  color: var(--u-bg);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [class*='_panelRow'] {\n  color: rgba(var(--u-ink-rgb), 0.72);\n  background: transparent;\n  border-radius: 0;\n  box-shadow: none;\n  transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [class*='_panelRow']:hover {\n  color: var(--u-hi);\n  background: rgba(var(--u-ink-rgb), 0.065);\n  box-shadow: inset 2px 0 0 rgba(var(--u-ink-rgb), 0.36);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [class*='_panelRow']:is([aria-current='page'], [aria-selected='true'], [data-active='true'], [class*='_active']) {\n  color: var(--u-hi);\n  background: rgba(var(--u-ink-rgb), 0.095);\n  box-shadow: inset 3px 0 0 var(--u-accent-bright);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor] [class*='_sectionHeader'] {\n  background:\n    linear-gradient(90deg, rgba(var(--u-ink-rgb), 0.42) 0 14px, rgba(var(--u-ink-rgb), 0.14) 14px, transparent 88%) left bottom / 100% 1px no-repeat;\n}\n\nhtml[data-550c][data-ueg-skin='on'] :where([class*='_sectionLabel']) {\n  color: rgba(var(--u-ink-rgb), 0.56);\n  font-weight: 700;\n  letter-spacing: 0.18em;\n}\n\nhtml[data-550c][data-ueg-skin='on'] :where([class*='_sectionLabel'])::before {\n  content: none;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [class*='_searchExpanded'] {\n  border-color: transparent;\n  border-radius: 0;\n  background: rgba(var(--u-ink-rgb), 0.065);\n  box-shadow: inset 0 -2px 0 var(--u-accent);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-row-key^='workspace:'] {\n  background-image: linear-gradient(90deg, rgba(var(--u-ink-rgb), 0.28) 0 2px, transparent 2px);\n  border-radius: 0;\n  color: rgba(var(--u-ink-rgb), 0.86);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [class*='_projectRow']:hover {\n  background: rgba(var(--u-ink-rgb), 0.065);\n  color: var(--u-hi);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-row-key^='session:']::after {\n  opacity: 0 !important;\n  animation: none !important;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-row-key^='session:'] {\n  color: rgba(var(--u-ink-rgb), 0.72);\n  border-radius: 0;\n  transition: background 140ms ease, color 140ms ease, box-shadow 140ms ease;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-row-key^='session:'] :where(time) {\n  color: rgba(var(--u-ink-rgb), 0.42);\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-row-key^='session:']:not([aria-selected='true']):hover {\n  background: rgba(var(--u-ink-rgb), 0.055);\n  box-shadow: inset 2px 0 0 rgba(var(--u-ink-rgb), 0.28);\n  color: var(--u-ink);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-row-key^='session:'][aria-selected='true'],\nhtml[data-550c][data-ueg-skin='on'] [class*='_sessionRow'][class*='_selected'] {\n  background: rgba(var(--u-ink-rgb), 0.09);\n  box-shadow: inset 3px 0 0 var(--u-accent-bright);\n  color: var(--u-hi);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-ueg-sidebar-anchor] :where([class*='_settingsArea'], [class*='_footerActions']) :where(button, [role='button']):hover {\n  background: rgba(var(--u-accent-rgb), 0.075);\n  color: var(--u-hi);\n  box-shadow: none;\n}\n\n/* ── UEG 右侧边栏全面重构：无框航天遥测 + 去圆角框指令工具台（全色系自适应） ──────── */\n/* 注意：新版 DSH 的 [data-sidebar-right-panel] 是常驻 pointer-events:none 透明外框，\n   绝不能给它涂 background，否则右栏收起时会把半个屏幕盖成纯色实块；只涂实际展开的 dock 面板。 */\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] {\n  background: var(--u-sidebar);\n  box-shadow: inset 1px 0 0 rgba(var(--u-ink-rgb), 0.08);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [data-sidebar-right-open] [data-dockkit-pane] {\n  background: var(--u-sidebar);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='tabBody'] {\n  scrollbar-width: thin;\n  scrollbar-color: rgba(var(--u-ink-rgb), 0.16) transparent;\n}\n\n/* ── UEG 独立右侧边栏：精炼无框轨道作战与行星推力统筹台 ── */\nhtml[data-550c] .c-ueg-ops {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  margin: 0 0 6px;\n  padding: 0 6px;\n  font-family: var(--dsh-550c-font-hud);\n  color: var(--u-ink);\n  user-select: none;\n}\n\nhtml[data-550c] .c-ueg-ops[data-collapsed='1'] {\n  visibility: hidden;\n}\n\nhtml[data-550c] .c-ueg-ops[data-wide='on'] {\n  display: grid;\n  grid-template-columns: minmax(0, 1.06fr) minmax(0, 0.94fr);\n  column-gap: 16px;\n  row-gap: 8px;\n  align-items: stretch;\n}\n\n/* 1. 终末地重工业指挥抬头（粗重底梁 + 工业斜纹尾端 + 反白硬块延迟章） */\nhtml[data-550c] .c-ueg-ops-head {\n  grid-column: 1 / -1;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 4px 4px 8px;\n  background:\n    linear-gradient(90deg, var(--u-accent-bright) 0 22px, rgba(var(--u-ink-rgb), 0.22) 22px, rgba(var(--u-ink-rgb), 0.08) 100%) left bottom / 100% 2px no-repeat,\n    repeating-linear-gradient(-45deg, rgba(var(--u-ink-rgb), 0.05) 0 2px, transparent 2px 6px) right top / 46px calc(100% - 2px) no-repeat;\n}\n\nhtml[data-550c] .c-ueg-ops-head-l,\nhtml[data-550c] .c-ueg-ops-head-r {\n  display: inline-flex;\n  align-items: center;\n  gap: 8px;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-ueg-ops-seal {\n  width: 15px;\n  height: 15px;\n  object-fit: contain;\n  flex: none;\n  opacity: 0.94;\n}\n\nhtml[data-550c] .c-ueg-ops-title {\n  font-size: 9.5px;\n  font-weight: 800;\n  letter-spacing: 0.20em;\n  color: var(--u-ink);\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-ops-permit {\n  font-size: 8px;\n  font-weight: 600;\n  letter-spacing: 0.14em;\n  color: rgba(var(--u-ink-rgb), 0.56);\n  padding: 1px 6px;\n  background: rgba(var(--u-ink-rgb), 0.07);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nhtml[data-550c] .c-ueg-ops:not([data-wide='on']) .c-ueg-ops-permit {\n  display: none;\n}\n\nhtml[data-550c] .c-ueg-ops-link {\n  padding: 2px 5px;\n  font-size: 8px;\n  font-weight: 700;\n  letter-spacing: 0.14em;\n  color: rgba(var(--u-ink-rgb), 0.62);\n  background: rgba(var(--u-ink-rgb), 0.08);\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-ops-link[data-live='on'] {\n  color: var(--u-ink);\n  background: rgba(var(--u-ink-rgb), 0.12);\n}\n\nhtml[data-550c] .c-ueg-ops-link[data-live='on']::before {\n  content: '';\n  display: inline-block;\n  width: 4px;\n  height: 4px;\n  margin-right: 4px;\n  vertical-align: 1px;\n  border-radius: 0;\n  background: var(--u-accent-bright);\n}\n\nhtml[data-550c] .c-ueg-ops-clock {\n  font-size: 10px;\n  font-weight: 700;\n  letter-spacing: 0.10em;\n  color: var(--u-ink);\n  font-variant-numeric: tabular-nums;\n}\n\n/* 2. 《流浪地球》3D 实时侧视推进视口（冷钢工程摇篮 + 四角定位刻标） */\nhtml[data-550c] .c-ueg-ops-radar {\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  align-items: center;\n  justify-content: space-between;\n  min-height: 192px;\n  padding: 6px 8px;\n  background:\n    linear-gradient(90deg, rgba(var(--u-ink-rgb), 0.42) 0 10px, transparent 10px) left top / 100% 1px no-repeat,\n    linear-gradient(180deg, rgba(var(--u-ink-rgb), 0.42) 0 10px, transparent 10px) left top / 1px 100% no-repeat,\n    linear-gradient(270deg, rgba(var(--u-ink-rgb), 0.42) 0 10px, transparent 10px) right bottom / 100% 1px no-repeat,\n    linear-gradient(0deg, rgba(var(--u-ink-rgb), 0.42) 0 10px, transparent 10px) right bottom / 1px 100% no-repeat,\n    rgba(var(--u-ink-rgb), 0.025);\n}\n\nhtml[data-550c] .c-ueg-ops-rmeta {\n  width: 100%;\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  font-size: 8px;\n  letter-spacing: 0.18em;\n  line-height: 1;\n}\n\nhtml[data-550c] .c-ueg-ops-rtag {\n  font-weight: 600;\n  color: rgba(var(--u-ink-rgb), 0.56);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-ueg-ops-rtag[data-hot='on'] {\n  color: var(--u-accent-bright);\n}\n\nhtml[data-550c] .c-ueg-ops-rval {\n  flex: none;\n  white-space: nowrap;\n  font-weight: 700;\n  letter-spacing: 0.12em;\n  color: var(--u-ink);\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-ueg-ops-canvas {\n  display: block;\n  width: 100%;\n  height: 162px;\n  margin: 4px 0;\n  cursor: grab;\n  touch-action: none;\n}\n\nhtml[data-550c] .c-ueg-ops-canvas:active {\n  cursor: grabbing;\n}\n\nhtml[data-550c] .c-ueg-ops[data-wide='on'] .c-ueg-ops-canvas {\n  width: 100%;\n  height: 174px;\n}\n\n/* 3. 右侧任务遥测：终末地冷钢重工信号分析仪 + 切角机械分段荷载模块 + 逐核工业矩阵 */\nhtml[data-550c] .c-ueg-ops-tele {\n  display: flex;\n  flex-direction: column;\n  justify-content: flex-start;\n  gap: 8px;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-ueg-ops-mod {\n  position: relative;\n  display: flex;\n  flex-direction: column;\n  gap: 6px;\n  padding: 7px 8px 7px 10px;\n  background: rgba(var(--u-ink-rgb), 0.032);\n  box-shadow:\n    inset 3px 0 0 rgba(var(--u-ink-rgb), 0.28),\n    inset 0 1px 0 rgba(var(--u-ink-rgb), 0.12);\n  clip-path: polygon(0 0, calc(100% - 8px) 0, 100% 8px, 100% 100%, 0 100%);\n}\n\nhtml[data-550c] .c-ueg-ops-mod-up {\n  flex: 1 1 auto;\n}\n\nhtml[data-550c] .c-ueg-ops-mod-node {\n  flex: none;\n}\n\nhtml[data-550c] .c-ueg-ops-modhead {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 6px;\n  font-size: 8.5px;\n  font-weight: 700;\n  letter-spacing: 0.18em;\n  color: rgba(var(--u-ink-rgb), 0.62);\n  min-width: 0;\n}\n\nhtml[data-550c] .c-ueg-ops-headgrp {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n  white-space: nowrap;\n}\n\n/* 终末地反白工程编号章（01 / 02） */\nhtml[data-550c] .c-ueg-ops-idx {\n  display: inline-block;\n  padding: 1px 4px;\n  font-size: 8px;\n  font-weight: 800;\n  letter-spacing: 0.08em;\n  line-height: 1.15;\n  color: var(--u-bg);\n  background: var(--u-ink);\n  flex: none;\n}\n\nhtml[data-550c] .c-ueg-ops-modnum {\n  font-size: 12px;\n  font-weight: 800;\n  letter-spacing: 0.06em;\n  color: var(--u-ink);\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-ops-meta {\n  font-style: normal;\n  font-size: 8px;\n  font-weight: 600;\n  letter-spacing: 0.12em;\n  color: rgba(var(--u-ink-rgb), 0.48);\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-ops-dot {\n  width: 4px;\n  height: 4px;\n  border-radius: 0;\n  flex: none;\n  background: rgba(var(--u-ink-rgb), 0.56);\n  transition: background 160ms ease;\n}\n\nhtml[data-550c] .c-ueg-ops-dot[data-hot='on'] {\n  background: var(--u-accent-bright);\n}\n\nhtml[data-550c] .c-ueg-ops-upstate {\n  padding: 1px 5px;\n  font-size: 7.5px;\n  font-weight: 700;\n  letter-spacing: 0.14em;\n  color: rgba(var(--u-ink-rgb), 0.78);\n  background: rgba(var(--u-ink-rgb), 0.09);\n  flex: none;\n}\n\nhtml[data-550c] .c-ueg-ops-upstate[data-hot='on'] {\n  color: var(--u-bg);\n  background: var(--u-accent-bright);\n}\n\n/* 终末地重工脉冲信号分析仪画布 */\nhtml[data-550c] .c-ueg-ops-scope-wrap {\n  position: relative;\n  flex: 1 1 auto;\n  min-height: 52px;\n  height: 56px;\n  width: 100%;\n  background: rgba(var(--u-bg-rgb), 0.45);\n  box-shadow: inset 0 0 0 1px rgba(var(--u-ink-rgb), 0.08);\n}\n\nhtml[data-550c] .c-ueg-ops[data-wide='on'] .c-ueg-ops-scope-wrap {\n  min-height: 58px;\n  height: auto;\n}\n\nhtml[data-550c] .c-ueg-ops-scope {\n  display: block;\n  width: 100%;\n  height: 100%;\n}\n\nhtml[data-550c] .c-ueg-ops-chfoot {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px;\n  padding: 3px 6px;\n  background: rgba(var(--u-ink-rgb), 0.045);\n  font-size: 7.5px;\n  font-weight: 600;\n  letter-spacing: 0.12em;\n  color: rgba(var(--u-ink-rgb), 0.50);\n  font-variant-numeric: tabular-nums;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-ueg-ops-chan-l {\n  flex: none;\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-ops-chan-r {\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n/* 双切角重工机械分段荷载块（CPU / MEM：彻底告别轻飘圆表盘与细进度条） */\nhtml[data-550c] .c-ueg-ops-slabs {\n  display: grid;\n  grid-template-columns: repeat(2, minmax(0, 1fr));\n  gap: 6px;\n}\n\nhtml[data-550c] .c-ueg-ops-slab {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  padding: 6px 7px 6px 8px;\n  background: rgba(var(--u-bg-rgb), 0.52);\n  box-shadow:\n    inset 2px 0 0 rgba(var(--u-ink-rgb), 0.45),\n    inset 0 -1px 0 rgba(var(--u-ink-rgb), 0.10);\n  clip-path: polygon(0 0, calc(100% - 6px) 0, 100% 6px, 100% 100%, 0 100%);\n  min-width: 0;\n}\n\nhtml[data-550c] .c-ueg-ops-slab-top {\n  display: flex;\n  align-items: baseline;\n  justify-content: space-between;\n  gap: 4px;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-ueg-ops-slab-key {\n  font-size: 7.5px;\n  font-weight: 700;\n  letter-spacing: 0.12em;\n  color: rgba(var(--u-ink-rgb), 0.52);\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-ops-slab-sub {\n  font-style: normal;\n  font-size: 7px;\n  letter-spacing: 0.08em;\n  color: rgba(var(--u-ink-rgb), 0.42);\n  font-variant-numeric: tabular-nums;\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\nhtml[data-550c] .c-ueg-ops-slab-val {\n  font-size: 16px;\n  font-weight: 800;\n  letter-spacing: 0.04em;\n  line-height: 1.05;\n  color: var(--u-ink);\n  font-variant-numeric: tabular-nums;\n}\n\n/* 12 格硬边重工分段功率阵 */\nhtml[data-550c] .c-ueg-ops-blocks {\n  display: grid;\n  grid-template-columns: repeat(12, minmax(0, 1fr));\n  gap: 2px;\n  height: 7px;\n  margin-top: 1px;\n}\n\nhtml[data-550c] .c-ueg-ops-block {\n  display: block;\n  height: 100%;\n  background: rgba(var(--u-ink-rgb), 0.10);\n  transition: background-color 180ms ease;\n}\n\nhtml[data-550c] .c-ueg-ops-block[data-lit='on'] {\n  background: rgba(var(--u-accent-rgb), 0.78);\n}\n\nhtml[data-550c] .c-ueg-ops-block[data-head='on'] {\n  background: var(--u-hi);\n}\n\nhtml[data-550c] .c-ueg-ops-block[data-hot='on'] {\n  background: #e84c44;\n}\n\n/* 逐核硬边重工微柱矩阵 */\nhtml[data-550c] .c-ueg-ops-cores {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  padding: 4px 6px;\n  background: rgba(var(--u-bg-rgb), 0.48);\n  box-shadow: inset 0 0 0 1px rgba(var(--u-ink-rgb), 0.07);\n}\n\nhtml[data-550c] .c-ueg-ops-cores-lbl {\n  flex: none;\n  font-size: 7.5px;\n  font-weight: 700;\n  letter-spacing: 0.16em;\n  color: rgba(var(--u-ink-rgb), 0.46);\n}\n\nhtml[data-550c] .c-ueg-ops-cores-grid {\n  flex: 1;\n  display: flex;\n  align-items: flex-end;\n  gap: 2.5px;\n  height: 12px;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-ueg-ops-core-slot {\n  position: relative;\n  flex: 1;\n  height: 100%;\n  display: flex;\n  align-items: flex-end;\n  background: rgba(var(--u-ink-rgb), 0.08);\n}\n\nhtml[data-550c] .c-ueg-ops-core-blade {\n  display: block;\n  width: 100%;\n  min-height: 2px;\n  border-radius: 0;\n  background: rgba(var(--u-accent-rgb), 0.68);\n  transition: height 240ms cubic-bezier(0.22, 1, 0.36, 1), background-color 160ms ease;\n}\n\nhtml[data-550c] .c-ueg-ops-core-blade[data-warm='on'] {\n  background: var(--u-accent-bright);\n}\n\nhtml[data-550c] .c-ueg-ops-core-blade[data-hot='on'] {\n  background: #e84c44;\n}\n\n/* 4. 终末地重工切角机械切换面板（01/02/03 编号切角金属块 + 粗实底锁条） */\nhtml[data-550c] .c-ueg-ops-ctrl {\n  grid-column: 1 / -1;\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n  gap: 5px;\n  padding: 0;\n  background: none;\n}\n\nhtml[data-550c] .c-ueg-ops-cbtn {\n  position: relative;\n  appearance: none;\n  border: 0;\n  border-radius: 0;\n  padding: 7px 8px 8px;\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 3px;\n  cursor: pointer;\n  text-align: left;\n  color: var(--u-ink);\n  background: rgba(var(--u-ink-rgb), 0.048);\n  box-shadow:\n    inset 0 1px 0 rgba(var(--u-ink-rgb), 0.12),\n    inset 0 -2px 0 rgba(var(--u-ink-rgb), 0.14);\n  clip-path: polygon(0 0, calc(100% - 7px) 0, 100% 7px, 100% 100%, 0 100%);\n  transition: background 150ms ease, color 150ms ease, box-shadow 150ms ease;\n}\n\nhtml[data-550c] .c-ueg-ops-cbtn::before {\n  content: '';\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: 2px;\n  transform: scaleX(0);\n  transform-origin: left center;\n  background: var(--u-accent-bright);\n  transition: transform 180ms cubic-bezier(0.16, 1, 0.3, 1);\n}\n\nhtml[data-550c] .c-ueg-ops-cbtn:hover {\n  background:\n    repeating-linear-gradient(-45deg, rgba(var(--u-ink-rgb), 0.06) 0 2px, transparent 2px 6px) right top / 26px 100% no-repeat,\n    rgba(var(--u-ink-rgb), 0.10);\n}\n\nhtml[data-550c] .c-ueg-ops-cbtn:hover::before,\nhtml[data-550c] .c-ueg-ops-cbtn[data-active='on']::before {\n  transform: scaleX(1);\n}\n\nhtml[data-550c] .c-ueg-ops-cbtn[data-active='on'] {\n  background: rgba(var(--u-ink-rgb), 0.075);\n}\n\nhtml[data-550c] .c-ueg-ops-chead {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  max-width: 100%;\n}\n\nhtml[data-550c] .c-ueg-ops-cidx {\n  font-style: normal;\n  font-size: 7px;\n  font-weight: 800;\n  padding: 1px 3px;\n  line-height: 1.1;\n  color: var(--u-bg);\n  background: rgba(var(--u-ink-rgb), 0.52);\n  flex: none;\n}\n\nhtml[data-550c] .c-ueg-ops-cbtn[data-active='on'] .c-ueg-ops-cidx {\n  background: var(--u-ink);\n}\n\nhtml[data-550c] .c-ueg-ops-ckey {\n  font-size: 7.5px;\n  font-weight: 600;\n  letter-spacing: 0.14em;\n  color: rgba(var(--u-ink-rgb), 0.52);\n  white-space: nowrap;\n}\n\nhtml[data-550c] .c-ueg-ops-cval {\n  font-size: 11px;\n  font-weight: 700;\n  letter-spacing: 0.08em;\n  color: var(--u-ink);\n  white-space: nowrap;\n  overflow: hidden;\n  text-overflow: ellipsis;\n  max-width: 100%;\n}\n\nhtml[data-550c] .c-ueg-ops-cbtn[data-active='on'] .c-ueg-ops-cval {\n  color: var(--u-hi);\n}\n\n/* 5. 实时轨道日志流（冷钢凹槽 + 3px 重钢左锚柱） */\nhtml[data-550c] .c-ueg-ops-feed {\n  grid-column: 1 / -1;\n  display: flex;\n  flex-direction: column;\n  gap: 3px;\n  padding: 6px 8px 6px 10px;\n  background: rgba(var(--u-ink-rgb), 0.032);\n  box-shadow: inset 3px 0 0 rgba(var(--u-ink-rgb), 0.42);\n}\n\nhtml[data-550c] .c-ueg-ops-feedhead {\n  font-size: 7.5px;\n  font-weight: 700;\n  letter-spacing: 0.20em;\n  color: rgba(var(--u-ink-rgb), 0.48);\n}\n\nhtml[data-550c] .c-ueg-ops-feedlist {\n  display: flex;\n  flex-direction: column;\n  gap: 2.5px;\n}\n\nhtml[data-550c] .c-ueg-ops-feedrow {\n  display: flex;\n  align-items: baseline;\n  gap: 8px;\n  font-size: 9px;\n  line-height: 1.4;\n  letter-spacing: 0.08em;\n  color: rgba(var(--u-ink-rgb), 0.56);\n  white-space: nowrap;\n  overflow: hidden;\n}\n\nhtml[data-550c] .c-ueg-ops-feedrow:first-child {\n  animation: c-ueg-wb-logtype 180ms cubic-bezier(0.16, 1, 0.3, 1) both;\n}\n\nhtml[data-550c] .c-ueg-ops-feedrow-hi {\n  color: var(--u-ink);\n  font-weight: 600;\n}\n\nhtml[data-550c] .c-ueg-ops-feedts {\n  flex: none;\n  color: rgba(var(--u-ink-rgb), 0.40);\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-ueg-ops-feedtxt {\n  overflow: hidden;\n  text-overflow: ellipsis;\n}\n\n/* 6. 底部快速调度重工分隔标尺 */\nhtml[data-550c] .c-ueg-ops-dispatch {\n  grid-column: 1 / -1;\n  margin-top: 2px;\n  padding: 8px 4px 2px;\n  font-size: 8px;\n  font-weight: 700;\n  letter-spacing: 0.22em;\n  color: rgba(var(--u-ink-rgb), 0.52);\n  background:\n    linear-gradient(90deg, rgba(var(--u-ink-rgb), 0.48) 0 18px, rgba(var(--u-ink-rgb), 0.14) 18px, transparent 92%) left top / 100% 1px no-repeat,\n    repeating-linear-gradient(-45deg, rgba(var(--u-ink-rgb), 0.08) 0 2px, transparent 2px 6px) right top / 38px 6px no-repeat;\n}\n\n/* 彻底拆除右栏底部四张肥大圆角工具卡片，改为无框航天指令行（全色系自适应） */\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']) {\n  position: relative;\n  border-radius: 0 !important;\n  border-color: transparent !important;\n  box-shadow: none !important;\n  color: var(--u-ink);\n  background: linear-gradient(90deg, rgba(var(--u-ink-rgb), 0.14) 0%, rgba(var(--u-ink-rgb), 0.04) 76%, transparent 100%) left bottom / 100% 1px no-repeat !important;\n  transition: background 180ms ease, color 160ms ease;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero'])::before {\n  content: '';\n  position: absolute;\n  left: 0;\n  top: 50%;\n  width: 2px;\n  height: 22px;\n  transform: translateY(-50%) scaleY(0.28);\n  background: rgba(var(--u-accent-rgb), 0.40);\n  pointer-events: none;\n  transition: transform 200ms cubic-bezier(0.16, 1, 0.3, 1), background 180ms ease;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']):hover {\n  border-color: transparent !important;\n  box-shadow: none !important;\n  color: var(--u-hi);\n  background:\n    linear-gradient(90deg, rgba(var(--u-accent-rgb), 0.56) 0%, rgba(var(--u-ink-rgb), 0.08) 78%, transparent 100%) left bottom / 100% 1px no-repeat,\n    linear-gradient(90deg, rgba(var(--u-accent-rgb), 0.085) 0%, transparent 86%) !important;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']):hover::before {\n  position: absolute;\n  transform: translateY(-50%) scaleY(1);\n  background: var(--u-accent-bright);\n}\n\n/* 防止桌面端分体式按钮（如「新建终端 ∨」）内部嵌套子按钮或内层 entry 残留圆角边框或底色 */\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']) :where(button, [data-sidebar-right-guide-entry]) {\n  border-color: transparent !important;\n  border-radius: 0 !important;\n  box-shadow: none !important;\n  background: transparent !important;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] [class*='_entryIcon'],\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']) svg {\n  color: rgba(var(--u-ink-rgb), 0.80);\n  filter: grayscale(1) brightness(1.18) contrast(1.06);\n  opacity: 0.78;\n  transition: opacity 160ms ease, filter 160ms ease, color 160ms ease;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']):hover [class*='_entryIcon'],\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']):hover svg {\n  color: var(--u-hi);\n  filter: grayscale(1) brightness(1.42) contrast(1.08);\n  opacity: 1;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] [class*='_entryTitle'] {\n  color: var(--u-ink);\n  letter-spacing: 0.04em;\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] [class*='_entryDescription'] {\n  color: rgba(var(--u-ink-rgb), 0.58);\n}\n\nhtml[data-550c][data-ueg-skin='on'] [data-rightbar-col] [class*='_guide'] :where(kbd) {\n  background: transparent;\n  border-color: transparent;\n  box-shadow: none;\n  color: rgba(var(--u-ink-rgb), 0.46);\n  letter-spacing: 0.08em;\n}\n\n/* ── UEG 浅色配色专项适配（极地冰雾 arctic：白徽标反显深石墨 + 蓝图流浪地球 + 嵌入式暗色光学视口） ── */\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-hero-lockup,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-side-seal,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-rail-seal,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-whale-swap,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-console-seal,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-ops-seal,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-wb-ovseal,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-wb-avatar-seal,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-wb-photo-seal {\n  filter: invert(1) brightness(0.18) contrast(1.1);\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-hero-sub {\n  text-shadow: none;\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-earth-bg {\n  background: var(--u-bg);\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-earth-poster,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-earth-video {\n  mix-blend-mode: multiply;\n  filter: invert(1) hue-rotate(180deg) saturate(1.22) contrast(1.12);\n  opacity: 0.44;\n  -webkit-mask-image: radial-gradient(ellipse 62% 62% at 50% 48%, #000 32%, transparent 74%);\n  mask-image: radial-gradient(ellipse 62% 62% at 50% 48%, #000 32%, transparent 74%);\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-earth-bg::after {\n  background: radial-gradient(ellipse 84% 82% at 50% 48%, rgba(var(--u-bg-rgb), 0) 0%, rgba(var(--u-bg-rgb), 0.16) 72%, rgba(var(--u-bg-rgb), 0.72) 100%);\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] [data-composer-card] {\n  background: rgba(246, 248, 250, 0.86);\n  box-shadow:\n    inset 0 1px 0 rgba(26, 86, 158, 0.28),\n    0 14px 36px rgba(18, 32, 52, 0.12);\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] [data-composer-card]:focus-within {\n  background: rgba(251, 252, 254, 0.94);\n  box-shadow:\n    inset 0 1px 0 rgba(26, 86, 158, 0.56),\n    0 16px 40px rgba(18, 32, 52, 0.16);\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-wb-drawer {\n  box-shadow: 0 16px 38px rgba(18, 32, 52, 0.18);\n}\n\n/* 浅灰模式（极地冰雾）终末地遥测槽调优 */\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-ops-scope-wrap,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-ops-slab,\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-ops-cores {\n  background: rgba(255, 255, 255, 0.58);\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-ops-block[data-lit='on'] {\n  background: rgba(26, 86, 158, 0.72);\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-ops-block[data-head='on'] {\n  background: #143666;\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-ops-cbtn[data-active='on'] .c-ueg-ops-cval {\n  color: var(--u-accent);\n}\n\n/* 浅色模式彻底去掉纯黑视口框，3D 流浪地球与钴蓝尾流直接透明融进浅灰侧栏（由 WebGL u_light 浅色光学分支渲染） */\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] .c-ueg-ops-canvas {\n  background: transparent;\n  border-radius: 0;\n  box-shadow: none;\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] [data-rightbar-col] [class*='_guide'] [class*='_entryIcon'],\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']) svg {\n  filter: grayscale(1) brightness(0.45) contrast(1.15);\n  opacity: 0.85;\n}\n\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']):hover [class*='_entryIcon'],\nhtml[data-550c][data-ueg-skin='on'][data-550c-tone='light'] [data-rightbar-col] [class*='_guide'] > :not(.c-dash):not(.c-ueg-ops):not([class*='_hero']):hover svg {\n  filter: grayscale(1) brightness(0.22) contrast(1.2);\n  opacity: 1;\n}\n\n/* ── 13. REDUCED MOTION ──────────────────────────────────────────────────── */\n\n@media (prefers-reduced-motion: reduce) {\n  html[data-550c] .c-crt .c-roll,\n  html[data-550c] .c-crt .c-flicker,\n  html[data-550c] .c-crt .c-bloom,\n  html[data-550c] .c-cursor::after,\n  html[data-550c] .c-rec > s,\n  html[data-550c] [data-composer-input] :where([class*='_placeholder'])::after,\n  html[data-550c] [data-composer-placeholder]::after,\n  html[data-550c] .c-ueg-bus::after,\n  html[data-550c] .c-ueg-console-head[data-ueg-working] .c-ueg-status-dot,\n  html[data-550c] .c-ueg-wb-pulse,\n  html[data-550c] .c-ueg-wb-scanline,\n  html[data-550c] .c-ueg-wb-logline,\n  html[data-550c] .c-ueg-wb-dock[data-working='on'] .c-ueg-wb-dock-dot,\n  html[data-550c] .c-ueg-ops-feedrow,\n  html[data-550c] .c-load[data-550c-level='max'] .c-load-now,\n  html[data-550c] .c-load-cell[data-lit='1'],\n  html[data-550c] .c-mark,\n  html[data-550c] .c-cell[data-lit='1'],\n  html[data-550c] .c-console-head[data-550c-working] .c-cell[data-lit='1'],\n  html[data-550c] .c-tps-rail::after,\n  html[data-550c] .c-panel-frame::after,\n  html[data-550c] [data-row-key^='session:']::after,\n  html[data-550c] :where([data-state='running'], [data-running])::after {\n    animation: none;\n  }\n  html[data-550c] .c-crt .c-flicker {\n    display: none;\n  }\n  html[data-550c] .c-panel-tick {\n    transition: none;\n  }\n}\n\n/* ── 后台暂停 ───────────────────────────────────────────────────────────────\n   窗口被最小化 / 切到后台时，CSS 动画不会自己停：Chrome 仍按 vsync 推进这些\n   无限动画，实测后台也能吃掉 30% CPU。这里由客户端半边在 visibilitychange\n   时挂上 data-550c-idle，把整棵树的动画暂停在当前位置。 */\nhtml[data-550c][data-550c-idle] *,\nhtml[data-550c][data-550c-idle] *::before,\nhtml[data-550c][data-550c-idle] *::after {\n  animation-play-state: paused !important;\n}\n\n/* ── 亮色主题（纸白）───────────────────────────────────────────────────────\n   磷光在亮底上不成立：辉光在 token 层已经是 none，这里再把扫描线、闪烁、\n   光斑压到\"几乎只是纹理\"的程度，并把点阵/读数的发光阴影去掉 —— 否则纸白底\n   上会糊成一片脏。 */\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-scan {\n  opacity: 0.16;\n}\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-flicker {\n  display: none;\n}\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-roll {\n  opacity: 0.3;\n}\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-vig {\n  opacity: 0.24;\n}\nhtml[data-550c][data-550c-tone='light'] .c-cell[data-lit='1'],\nhtml[data-550c][data-550c-tone='light'] .c-load-cell[data-lit='1'] {\n  box-shadow: none;\n}\n\n/* ── 护眼模式 ──────────────────────────────────────────────────────────────\n   整屏一层很淡的暖色，用 multiply 而不是普通叠加：它压的是亮度，不是刷一层膜，\n   所以深色配色不会变灰、纸白也不会变成黄纸。 */\n.c-eye {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  /* Below the boot splash (2147482000), like the CRT layer. */\n  z-index: 2147481998;\n  background: rgba(255, 176, 96, 0.13);\n  mix-blend-mode: multiply;\n  opacity: 0;\n  transition: opacity 180ms ease;\n}\nhtml[data-550c][data-550c-eye='on'] .c-eye {\n  opacity: 1;\n}\n\n/* ── 亮度曝光层 ────────────────────────────────────────────────────────────\n   滑块调的不是某几个 token，而是**整个界面**的曝光：screen 提亮（黑也能抬起来，\n   brightness() 对近黑无效）、multiply 压暗。图片、代码高亮、边框、CRT 层全覆盖。 */\n.c-lift {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  /* Below the boot splash (2147482000), like the CRT layer. */\n  z-index: 2147481999;\n  background: #fff;\n  opacity: 0;\n  mix-blend-mode: screen;\n  transition: opacity 120ms linear;\n  will-change: opacity;\n}\n\n/* ── EXTERNAL HOST ARBITRATION ─────────────────────────────────────────────\n   `data-550c-external` is maintained by a MutationObserver in the client half.\n   A foreign `html[data-dsh-skin]` retracts the palette and all decoration; a\n   wallpaper retracts every full-screen layer while leaving the palette ours. */\nhtml[data-550c][data-550c-external='wallpaper'] :where(.c-crt, .c-grid, .c-eye, .c-lift, .c-ueg-earth-bg),\nhtml[data-550c-external='host'] :where(.c-crt, .c-grid, .c-eye, .c-lift, .c-ueg-earth-bg) {\n  display: none !important;\n}\n\n/* ── 15. THE RIGHT SIDEBAR DASHBOARD ────────────────────────────────────── */\n\n/* 右栏顶部的一块读数：地球 / 链路 / 逐核占用。\n   右栏平时是「指南」页 —— 一个标题加四张门卡。那块位置是整屏视觉最先落下的\n   地方，却只用来放四个入口，所以读数挪上去、入口下移。\n\n   全部是皮肤自己的节点（.c-*），不碰 DSH 的盒子；右栏关闭时这些节点也不存在。 */\n\nhtml[data-550c] .c-dash {\n  margin: 0 0 12px;\n  padding: 0 10px;\n  font-family: var(--c-mono);\n}\n\n/* 右栏可以很宽（默认是画幅的 45%），宽的时候仪表排成两栏：地球在左，\n   读数在右，不然一行 48 个点阵字符会拉成一条细线。 */\nhtml[data-550c] .c-dash[data-wide='on'] {\n  display: grid;\n  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);\n  column-gap: 18px;\n  align-items: start;\n}\n\nhtml[data-550c] .c-dash[data-wide='on'] .c-dash-head {\n  grid-column: 1 / -1;\n}\n\nhtml[data-550c] .c-dash[data-wide='on'] .c-dash-globe {\n  grid-row: span 2;\n  height: 168px;\n}\n\nhtml[data-550c] .c-dash[data-wide='on'] .c-dash-canvas {\n  width: 150px;\n  height: 150px;\n}\n\nhtml[data-550c] .c-dash-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 6px 2px 7px;\n  font-size: 9px;\n  letter-spacing: 0.24em;\n  color: var(--c-amber);\n  border-bottom: 1px solid var(--c-rule-color);\n}\n\nhtml[data-550c] .c-dash-clock {\n  color: var(--c-text);\n  font-weight: 400;\n  letter-spacing: 0.08em;\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-dash-globe {\n  position: relative;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  height: 150px;\n  margin-top: 4px;\n}\n\nhtml[data-550c] .c-dash-canvas {\n  width: 134px;\n  height: 134px;\n  display: block;\n}\n\nhtml[data-550c] .c-dash-globe-label,\nhtml[data-550c] .c-dash-globe-speed {\n  position: absolute;\n  bottom: 2px;\n  font-size: 8px;\n  letter-spacing: 0.22em;\n  color: var(--c-text-faint);\n}\n\nhtml[data-550c] .c-dash-globe-label { left: 2px; }\nhtml[data-550c] .c-dash-globe-speed { right: 2px; letter-spacing: 0.1em; }\n\nhtml[data-550c] .c-dash-card {\n  position: relative;\n  margin-top: 10px;\n  padding: 10px 11px 11px;\n  border-radius: 9px;\n  background: linear-gradient(180deg, color-mix(in srgb, var(--c-amber) 5%, transparent), color-mix(in srgb, var(--c-amber) 2%, transparent));\n  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c-amber) 10%, transparent);\n}\n\nhtml[data-550c] .c-dash-card-label {\n  margin-bottom: 6px;\n  font-size: 8.5px;\n  letter-spacing: 0.22em;\n  color: var(--c-text-dim);\n}\n\nhtml[data-550c] .c-dash-line {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  height: 18px;\n  font-size: 9.5px;\n  letter-spacing: 0.1em;\n  color: var(--c-text-dim);\n}\n\nhtml[data-550c] .c-dash-name {\n  font-weight: 400;\n  font-size: 10px;\n  letter-spacing: 0.05em;\n  color: var(--c-text);\n}\n\nhtml[data-550c] .c-dash-num {\n  margin-left: auto;\n  font-size: 10.5px;\n  color: var(--c-text);\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-dash-state {\n  font-size: 9px;\n  letter-spacing: 0.12em;\n  color: var(--c-amber-b);\n}\n\nhtml[data-550c] .c-dash-state[data-tone='bad'] { color: var(--c-red); }\nhtml[data-550c] .c-dash-state[data-tone='idle'] { color: var(--c-text-dim); }\n\nhtml[data-550c] .c-dash-dot {\n  width: 5px;\n  height: 5px;\n  border-radius: 50%;\n  background: var(--c-amber);\n  box-shadow: 0 0 7px var(--c-amber);\n  flex: none;\n}\n\nhtml[data-550c] .c-dash-arrow { font-size: 8px; color: var(--c-amber); }\n\nhtml[data-550c] .c-dash-sub {\n  padding-left: 19px;\n  margin-top: 1px;\n  font-size: 8.5px;\n  letter-spacing: 0.06em;\n  color: var(--c-text-dim);\n  opacity: 1;\n}\n\nhtml[data-550c] .c-dash-track {\n  flex: 1;\n  height: 4px;\n  border-radius: 2px;\n  background: color-mix(in srgb, var(--c-amber) 10%, transparent);\n  overflow: hidden;\n  position: relative;\n}\n\nhtml[data-550c] .c-dash-fill {\n  position: absolute;\n  left: 0;\n  top: 0;\n  bottom: 0;\n  border-radius: 2px;\n  background: linear-gradient(90deg, color-mix(in srgb, var(--c-amber) 55%, transparent), var(--c-amber));\n  transition: width 220ms linear;\n}\n\n/* 逐核：盲文点阵。ghost 是满点底（极暗），live 叠在上面显示实际值。 */\nhtml[data-550c] .c-dash-matrix {\n  position: relative;\n  margin-top: 7px;\n  font-size: 9px;\n  line-height: 12px;\n  letter-spacing: 0;\n  white-space: pre;\n  overflow: hidden;\n}\n\nhtml[data-550c] .c-dash-ghost { display: block; color: color-mix(in srgb, var(--c-amber) 22%, transparent); }\n\nhtml[data-550c] .c-dash-live {\n  position: absolute;\n  left: 0;\n  top: 0;\n  display: block;\n}\n\nhtml[data-550c] .c-dash-live span { color: var(--c-amber); }\nhtml[data-550c] .c-dash-live span[data-hot='on'] { color: var(--c-amber-b); }\n\nhtml[data-550c] .c-dash-ruler,\nhtml[data-550c] .c-dash-stat {\n  display: flex;\n  justify-content: space-between;\n  margin-top: 3px;\n  font-size: 8px;\n  letter-spacing: 0.08em;\n  color: var(--c-text-dim);\n  opacity: 1;\n}\n\nhtml[data-550c] .c-dash-stat { justify-content: flex-start; margin-top: 1px; }\n\n/* 侧边栏收起动画期间：内容会缩到 0 宽，块会溢到对话区右上角。 */\nhtml[data-550c] .c-dash[data-collapsed='1'] {\n  visibility: hidden;\n}\n\n/* layout-exempt: 只改纵向对齐，不改任何盒尺寸。仪表在侧边栏顶部，入口必须\n   紧贴它往下排；应用默认把指南页在剩余空间里垂直居中，仪表一插进来就会\n   留出一大片空白、四张卡被推到屏幕底部。 */\nhtml[data-550c] [data-rightbar-col] [class*='_guide'] {\n  justify-content: flex-start !important;\n}\n\n/* layout-exempt: 指南页顶部那块\"指南针\"插图，仪表接管后它只是重复装饰，\n   且把入口往下推了 56px。display:none 只作用于这一个装饰块。 */\nhtml[data-550c] [data-rightbar-col] [class*='_hero'] {\n  display: none !important;\n}\n\n/* 550C 字标（与对话框左上角同一个字形表，4×5 单元）。 */\nhtml[data-550c] .c-dash-mark {\n  --cell: 5px;\n  --gap: 3px;\n  display: grid;\n  grid-template-columns: repeat(var(--cols, 22), var(--cell));\n  gap: var(--gap);\n  margin: 6px 0 10px;\n  width: max-content;\n}\n\nhtml[data-550c] .c-dash-mark .c-cell {\n  width: var(--cell);\n  height: var(--cell);\n  background: var(--c-amber);\n  opacity: 0.9;\n}\n\nhtml[data-550c] .c-dash-mark .c-cell[data-on='0'] {\n  background: transparent;\n}\n\nhtml[data-550c] .c-dash-source {\n  position: absolute;\n  top: 8px;\n  right: 10px;\n  font-style: normal;\n  font-size: 8px;\n  letter-spacing: 0.14em;\n  color: var(--c-text-faint);\n  opacity: 0.8;\n}\n\n/* 右栏仪表的分件开关（设置里的三个「显示/隐藏」） */\nhtml[data-550c] .c-dash[data-hide-globe='1'] .c-dash-globe,\nhtml[data-550c] .c-dash[data-hide-globe='1'] .c-dash-globe-label {\n  display: none;\n}\n\nhtml[data-550c] .c-dash[data-hide-link='1'] .c-dash-link {\n  display: none;\n}\n\nhtml[data-550c] .c-dash[data-hide-system='1'] .c-dash-sys {\n  display: none;\n}\n\n/* 侧边栏切到功能页时：整块仪表退出这一栏 —— 读数、卡片、**连 550C 字标一起**。\n   功能页的空间归页面主人（比如 DrawAI 把 文件/编辑/图层/视图/导出 铺在 tabBody\n   顶上），装饰在那儿没有任何\"让得开\"的空档：侧栏拖到最小宽度时它的工具条会换行，\n   字标就算只占一行也会被压在里面。\n   早先想\"只留字标\"，无论是按类名判断还是按几何做命中测试都救不回来 ——\n   撞的不是盒子而是换行后的排版。所以判据只剩一条：不是指南页，就整块不在。 */\nhtml[data-550c] .c-dash[data-compact='1'] {\n  display: none !important;\n}\n";
		//#endregion

		//#region part 3
		/**
		 * The CRT atmosphere layer.
		 *
		 * One absolutely-positioned, `pointer-events:none` element carries every
		 * atmospheric effect the skin adds — scanlines, the rolling refresh band, the
		 * vignette, the phosphor bloom and a stepped flicker. It is added to `<body>`
		 * and covers the viewport, so it is the one thing here that touches the DOM
		 * outside a stylesheet; everything else the skin does is CSS on the app's own
		 * elements.
		 *
		 * WHY ONE LAYER AND NOT PSEUDO-ELEMENTS
		 *
		 * `html::before` is already spoken for — dsh-550c-boot's first-frame cover uses
		 * it, and the splash's own stage uses `#final::before`. A dedicated node cannot
		 * collide with either, and it can be switched off as a unit by a single
		 * attribute on `<html>`.
		 *
		 * The layer sits above the app (z-index 2147480000) but deliberately below the
		 * boot splash (2147482000), so a splash playing over a skinned UI stays clean.
		 *
		 * @param options.effects - which axes to include, from the stored preferences.
		 * @returns a disposer that removes the layer.
		 */
		function mountCrt() {
		  const crt = document.createElement('div')
		  crt.className = 'c-crt'
		  crt.setAttribute('aria-hidden', 'true')
		  for (const layer of ['c-bloom', 'c-scan', 'c-roll', 'c-vig', 'c-flicker']) {
		    const element = document.createElement('i')
		    element.className = layer
		    crt.appendChild(element)
		  }
		  document.body.appendChild(crt)
		  return function stop() {
		    crt.remove()
		  }
		}
		//#endregion

		//#region part 4
		/**
		 * The instrument panel: the sidebar's console dressing, and the console's
		 * backdrop.
		 *
		 * WHAT THIS IS
		 *
		 * Everything the skin adds to the two largest surfaces in the app — the sidebar
		 * column and the space behind the transcript — is built here, in ONE place, for
		 * one reason: the preferences are about to be re-grouped, and a feature whose
		 * only home is a stylesheet rule has no switch of its own.
		 *
		 * WHAT IT ADDS
		 *
		 * Decorations are attached to the app's OWN nodes rather than drawn over the
		 * window, so they move with the layout they belong to:
		 *
		 *   the sidebar column      four bracket corners, and a label band at the top
		 *   each session row         a status tick, on the row's first child
		 *
		 * The rest of the treatment — the grid behind the transcript, the per-project
		 * group rails, the ledger at the foot of the sidebar — is painted by `skin.css`
		 * from the `html[data-550c-panel]` attribute alone, because none of it needs a
		 * node of its own.
		 *
		 * WHY THE DECORATIONS CANNOT BREAK THE LAYOUT
		 *
		 * Every node created here is `position:absolute` with `pointer-events:none`, so
		 * none of it participates in layout and none of it can swallow a click. That is
		 * the same contract as the CRT layer and the dialog console, and it is what keeps
		 * `npm run geometry` byte-identical with the panel switched off.
		 *
		 * The sidebar is found by STRUCTURE — tall, narrow, in the left half of the
		 * frame — rather than by class name. `_sidebarCol` is a CSS-module local name
		 * that another build may rename, and the hash in front of it certainly differs
		 * between the web profile and the desktop app; trusting either is what took the
		 * effort picker out on the desktop build.
		 *
		 * @param options.sidebar - whether to dress the sidebar.
		 * @param options.grid - whether to lay the backdrop behind the transcript.
		 * @returns a disposer that removes every node it created.
		 */
		function mountPanel(options) {
		  const created = []

		  /** Create one decoration node and remember it for the disposer. */
		  const make = (className, parent, tag) => {
		    const node = document.createElement(tag ?? 'i')
		    node.className = className
		    node.setAttribute('aria-hidden', 'true')
		    created.push(node)
		    parent.appendChild(node)
		    return node
		  }

		  /** The sidebar column, found by shape. */
		  const findSidebar = () => {
		    const frame = document.querySelector('[data-slot="root"] > *') ?? document.querySelector('[class*="_frame"]')
		    const column = frame === null ? null : frame.firstElementChild
		    if (column === null) return null
		    const rect = column.getBoundingClientRect()
		    if (rect.width === 0 || rect.height === 0) return null
		    // A left-hand column: full height, narrow, in the left half.
		    if (rect.height < window.innerHeight * 0.8) return null
		    if (rect.width > window.innerWidth / 2) return null
		    return rect.left < window.innerWidth / 2 ? column : null
		  }

		  /**
		   * Everything the sidebar needs, run on mount AND on every mutation.
		   *
		   * IT HAS TO BE RE-RUNNABLE. The skin applies before the shell has finished
		   * rendering, so on the first live run `findSidebar()` found nothing, the bracket
		   * frame was never created, and only the row ticks appeared — because those came
		   * from the observer while the frame came from a one-shot branch. The frame is
		   * now created by the same pass that decorates the rows, so both wait for the
		   * layout they belong to.
		   */
		  const decorate = () => {
		    if (!options.sidebar) return

		    // The bracket frame, once the column exists.
		    if (document.querySelector('.c-panel-frame') === null) {
		      const column = findSidebar()
		      if (column !== null) {
		        // The decorations are absolute, so their containing block has to be the
		        // column — and the column is not positioned. `position:relative` with no
		        // offset is the one layout property this sheet sets on a DSH element (it
		        // anchors a decoration and moves nothing), and it is set from the
		        // stylesheet keyed on this marker, so teardown is removing the marker.
		        column.setAttribute('data-550c-panel-anchor', '')
		        make('c-panel-frame', column)
		      }
		    }

		    // A status tick on every session row.
		    for (const row of document.querySelectorAll('[data-row-key^="session:"]')) {
		      if (row.querySelector(':scope > .c-panel-tick') !== null) continue
		      make('c-panel-tick', row)
		    }
		  }
		  decorate()

		  /** Watch for the sidebar, its rows, and rows arriving and leaving. */
		  let observer = null
		  if (options.sidebar) {
		    let queued = false
		    observer = new MutationObserver(() => {
		      if (queued) return
		      queued = true
		      window.setTimeout(() => {
		        queued = false
		        decorate()
		      }, 120)
		    })
		    observer.observe(document.body, { childList: true, subtree: true })
		  }

		  if (options.grid) {
		    // The backdrop goes on `<body>`, BEFORE the app: it has to sit behind the
		    // app's own surfaces, several of which paint their own background — the
		    // frame, the sidebar and the centre column all do. A layer above them would
		    // be drawing over the app rather than under it.
		    const backdrop = document.createElement('div')
		    backdrop.className = 'c-grid'
		    backdrop.setAttribute('aria-hidden', 'true')
		    created.push(backdrop)
		    document.body.insertBefore(backdrop, document.body.firstChild)
		  }

		  return function stop() {
		    if (observer !== null) observer.disconnect()
		    for (const node of created) node.remove()
		    // The anchor marker goes back off the app's own node, or a later mount would
		    // inherit a `position:relative` nothing explains.
		    for (const anchor of document.querySelectorAll('[data-550c-panel-anchor]')) {
		      anchor.removeAttribute('data-550c-panel-anchor')
		    }
		  }
		}
		//#endregion

		//#region part 5
		/**
		 * 动态推理档位引擎（550C 算力荷载推子 与 UEG 精密推理导轨共享）。
		 *
		 * 根治问题（dsh-550c-skin#4）：
		 *   推理档位由每个模型自己公布（DSH `model.reasoning.efforts[]`），常见为
		 *   `off / minimal / low / medium / high / xhigh / max` 的任意子集或自定义项。
		 *   写死四档会导致 `medium` / `xhigh` 等档位完全够不着。
		 *
		 * 数据来源优先级（零破坏降级）：
		 *   1. DSH 模型目录 RPC：
		 *      - DSH 0.3.0-rc.1+：`ctx.remote.models.catalog()`
		 *      - DSH 0.2.x：      `ctx.remote.session.modelCatalog()`
		 *      仅通过可选 `ctx.inject` 挂接，绝不把 `remote` 写进顶层 `exports.inject`，
		 *      确保离线/旧版/精简宿主下皮肤始终正常加载。
		 *   2. 菜单实时采集缓存：驱动子菜单时顺带记录该模型真实的选项文本，作为无 RPC 时的兜底。
		 *   3. 经典四档回退（`off / low / high / max`）：若当前 `_triggerEffort` 暴露了已知扩展档位
		 *      （如 `minimal` / `medium` / `xhigh`），自动按规范序补入，绝不把当前档位误读成空载。
		 */

		/** 规范档位顺序（用于补全缺失档位时的稳定排序）。 */
		const EFFORT_CANONICAL_ORDER = [
		  'default',
		  'off',
		  'none',
		  'minimal',
		  'low',
		  'medium',
		  'high',
		  'xhigh',
		  'max',
		]

		/** 已知档位 ID 的别名归一表。 */
		const EFFORT_ID_ALIAS = {
		  'provider-default': 'default',
		  auto: 'default',
		  none: 'off',
		  disabled: 'off',
		  min: 'minimal',
		  med: 'medium',
		  moderate: 'medium',
		  extra_high: 'xhigh',
		  'extra-high': 'xhigh',
		  extrahigh: 'xhigh',
		  very_high: 'xhigh',
		  'very-high': 'xhigh',
		  maximum: 'max',
		}

		/** 已知档位的默认中文读数与菜单候选名（目录提供的 `effort.name` 永远优先）。 */
		const EFFORT_KNOWN_META = {
		  default: { label: '默认', names: ['Default', '默认', '自动', 'Auto'] },
		  off: { label: '空载', names: ['Off', 'None', '关闭', '空载', '无'] },
		  minimal: { label: '微载', names: ['Minimal', 'Min', '极低', '最低', '微载', '极简'] },
		  low: { label: '轻载', names: ['Low', '低', '轻载'] },
		  medium: { label: '中载', names: ['Medium', 'Med', '中', '中等', '中载'] },
		  high: { label: '重载', names: ['High', '高', '重载'] },
		  xhigh: { label: '超载', names: ['XHigh', 'Extra High', 'Very High', '超高', '极高', '超载'] },
		  max: { label: '满载', names: ['Max', 'Maximum', '最高', '最大', '极限', '满载'] },
		}

		/** 兜底四档，保留最初 550C 推子的默认体验。 */
		const DEFAULT_EFFORT_RAW = [
		  { id: 'off', name: 'Off' },
		  { id: 'low', name: 'Low' },
		  { id: 'high', name: 'High' },
		  { id: 'max', name: 'Max' },
		]

		function normalizeEffortId(rawId) {
		  const clean = String(rawId ?? '').trim().toLowerCase()
		  return EFFORT_ID_ALIAS[clean] ?? clean
		}

		function dedupeStrings(items) {
		  const out = []
		  const seen = new Set()
		  for (const item of items) {
		    if (typeof item !== 'string') continue
		    const trimmed = item.trim()
		    if (trimmed === '' || seen.has(trimmed)) continue
		    seen.add(trimmed)
		    out.push(trimmed)
		  }
		  return out
		}

		/**
		 * 由原始档位列表构建推子/导轨档位数组。
		 *
		 * 中文读数递增规则：
		 *   - 当 `xhigh` 与 `max` 同现时：`xhigh → 满载`、`max → 超载`（底层 id 不动），
		 *     让「空载 → 轻载 → 中载 → 重载 → 满载 → 超载」保持自然递进；
		 *   - 仅存在 `max` 而无 `xhigh` 时（如经典四档）：`max → 满载`，保持原样；
		 *   - 未知自定义 id：直接显示目录给的 `effort.name`（或原 id），不丢档。
		 */
		function buildEffortStops(rawEfforts) {
		  const list = Array.isArray(rawEfforts) && rawEfforts.length > 0 ? rawEfforts : DEFAULT_EFFORT_RAW
		  const normalizedIds = list.map((item) => normalizeEffortId(item?.id ?? item?.name ?? ''))
		  const hasXhigh = normalizedIds.includes('xhigh')
		  const hasMax = normalizedIds.includes('max')
		  const count = list.length

		  return list.map((item, idx) => {
		    const rawId = String(item?.id ?? '').trim() || String(item?.name ?? '').trim() || ('stop-' + idx)
		    const canonical = normalizeEffortId(rawId)
		    const meta = EFFORT_KNOWN_META[canonical] ?? null
		    const rawName = typeof item?.name === 'string' ? item.name.trim() : ''

		    let label = rawName !== '' ? rawName : rawId
		    if (meta !== null) {
		      if (canonical === 'xhigh' && hasMax) label = '满载'
		      else if (canonical === 'max' && hasXhigh) label = '超载'
		      else label = meta.label
		    }

		    // 目录提供的 effort.name 放最前，避免靠猜翻译失配；再追加原 id 与常见中英同义词。
		    const names = dedupeStrings([
		      rawName,
		      rawId,
		      ...(meta !== null ? meta.names : []),
		      label,
		    ])

		    const load = count === 1 ? 0.5 : Number((0.06 + (idx / (count - 1)) * 0.92).toFixed(4))
		    return {
		      id: rawId,
		      canonical,
		      name: rawName !== '' ? rawName : label,
		      label,
		      description: typeof item?.description === 'string' ? item.description.trim() : '',
		      names,
		      load,
		    }
		  })
		}

		const DEFAULT_EFFORT_STOPS = buildEffortStops(DEFAULT_EFFORT_RAW)

		/** 档位表签名：仅在档位序列/读数/候选名真正变化时才重建刻度 DOM。 */
		function effortStopsKey(stops) {
		  return stops.map((s) => s.id + ':' + s.label + ':' + s.name).join('|')
		}

		/** 档位热阶归一化（支持 1~N 档，同时在经典 4 档下与旧版 low/mid/high/max 精确一致）。 */
		function effortHeatLevel(stops, activeIndex) {
		  if (!Array.isArray(stops) || stops.length === 0) return 'low'
		  const clamped = Math.max(0, Math.min(stops.length - 1, activeIndex))
		  const stop = stops[clamped]
		  if (stop.canonical === 'off' || stop.canonical === 'default') return 'low'
		  if (stops.length === 1) return 'mid'
		  if (clamped === stops.length - 1) return 'max'
		  const ratio = clamped / (stops.length - 1)
		  if (ratio >= 0.58) return 'high'
		  if (ratio >= 0.18) return 'mid'
		  return 'low'
		}

		/** 磁吸阻尼半径：4 档保持 0.095，档位加密时按档距 34% 自适应缩放，绝不互相黏连。 */
		function effortDetentRadius(stops) {
		  const count = Array.isArray(stops) ? stops.length : 4
		  if (count <= 1) return 0.12
		  const spacing = 0.92 / (count - 1)
		  return Math.min(0.095, spacing * 0.34)
		}

		/**
		 * 在当前档位表中定位菜单/标签文本对应的下标。
		 * 优先级：精确区分大小写 → 精确忽略大小写 → 最长候选子串匹配（防止 High 误吞 XHigh/Extra High，高 误吞 最高/超高）。
		 */
		function matchEffortStopIndex(stops, rawText) {
		  const text = String(rawText ?? '').trim()
		  if (text === '' || !Array.isArray(stops) || stops.length === 0) return null
		  const lower = text.toLowerCase()

		  for (let i = 0; i < stops.length; i += 1) {
		    if (stops[i].names.some((name) => name === text)) return i
		  }
		  for (let i = 0; i < stops.length; i += 1) {
		    if (stops[i].names.some((name) => name.toLowerCase() === lower)) return i
		  }

		  let bestIndex = null
		  let bestLen = -1
		  for (let i = 0; i < stops.length; i += 1) {
		    for (const name of stops[i].names) {
		      if (name.length <= bestLen) continue
		      if (lower.includes(name.toLowerCase())) {
		        bestLen = name.length
		        bestIndex = i
		      }
		    }
		  }
		  return bestIndex
		}

		/** 从一段菜单文本推断对应的已知档位 ID（用于无目录时的回退增强与子菜单实时采集）。 */
		function inferEffortIdFromText(rawText) {
		  const text = String(rawText ?? '').trim()
		  if (text === '') return null
		  const lower = text.toLowerCase()
		  for (const [id, meta] of Object.entries(EFFORT_KNOWN_META)) {
		    if (id === lower || meta.names.some((n) => n.toLowerCase() === lower)) return id
		  }
		  let bestId = null
		  let bestLen = -1
		  for (const [id, meta] of Object.entries(EFFORT_KNOWN_META)) {
		    for (const name of [id, ...meta.names]) {
		      if (name.length <= bestLen) continue
		      if (lower.includes(name.toLowerCase())) {
		        bestLen = name.length
		        bestId = id
		      }
		    }
		  }
		  return bestId
		}

		/* ── 模型目录读取器（支持 DSH 0.3.x & 0.2.x，零硬依赖） ────────────────────── */

		const effortCatalogState = {
		  fetcher: null,
		  fetcherPriority: 0,
		  groups: null,
		  inflight: null,
		  lastFetchAt: 0,
		  harvestedByModel: new Map(),
		  listeners: new Set(),
		  attached: false,
		}

		function notifyEffortCatalogListeners() {
		  for (const listener of effortCatalogState.listeners) {
		    try { listener() } catch { /* 单监听器异常不影响其它组件 */ }
		  }
		}

		function subscribeEffortCatalog(listener) {
		  if (typeof listener !== 'function') return () => {}
		  effortCatalogState.listeners.add(listener)
		  return () => {
		    effortCatalogState.listeners.delete(listener)
		  }
		}

		function extractCatalogGroups(response) {
		  if (response === null || response === undefined || typeof response !== 'object') return null
		  const payload = response.ok === true && response.value ? response.value : response
		  if (Array.isArray(payload.groups)) return payload.groups
		  return null
		}

		function setEffortCatalogFetcher(fetcher, priority) {
		  if (typeof fetcher !== 'function') return
		  const p = typeof priority === 'number' ? priority : 1
		  if (effortCatalogState.fetcher !== null && p < effortCatalogState.fetcherPriority) return
		  effortCatalogState.fetcher = fetcher
		  effortCatalogState.fetcherPriority = p
		  void refreshEffortCatalog(true)
		}

		function refreshEffortCatalog(force) {
		  const invoke = effortCatalogState.fetcher
		  if (typeof invoke !== 'function') return Promise.resolve(effortCatalogState.groups)
		  if (effortCatalogState.inflight !== null) return effortCatalogState.inflight
		  const now = Date.now()
		  if (!force && effortCatalogState.lastFetchAt > 0 && now - effortCatalogState.lastFetchAt < 8000) {
		    return Promise.resolve(effortCatalogState.groups)
		  }
		  effortCatalogState.lastFetchAt = now
		  let promise
		  try {
		    promise = Promise.resolve(invoke())
		  } catch {
		    return Promise.resolve(effortCatalogState.groups)
		  }
		  const tracked = promise
		    .then((res) => {
		      const groups = extractCatalogGroups(res)
		      if (groups !== null) {
		        effortCatalogState.groups = groups
		        notifyEffortCatalogListeners()
		      }
		      return effortCatalogState.groups
		    })
		    .catch(() => effortCatalogState.groups)
		    .finally(() => {
		      if (effortCatalogState.inflight === tracked) effortCatalogState.inflight = null
		    })
		  effortCatalogState.inflight = tracked
		  return tracked
		}

		/** 供测试或外部显式注入目录快照。 */
		function setEffortCatalogGroupsForTest(groups) {
		  effortCatalogState.groups = Array.isArray(groups) ? groups : null
		  notifyEffortCatalogListeners()
		}

		function resetEffortCatalogState() {
		  effortCatalogState.fetcher = null
		  effortCatalogState.fetcherPriority = 0
		  effortCatalogState.groups = null
		  effortCatalogState.inflight = null
		  effortCatalogState.lastFetchAt = 0
		  effortCatalogState.harvestedByModel.clear()
		  effortCatalogState.attached = false
		}

		/**
		 * 将目录读取器挂接到 Cordis 上下文（完全可选，绝不阻塞插件启动）。
		 *
		 * 关键约束（Cordis v4 严格 Proxy）：
		 *   绝不能在未声明 `remote` 的外层 `ctx` 上直接读取 `ctx.remote`（Proxy 会同步抛出
		 *   `cannot get property "remote" without inject` 导致整个皮肤 `apply()` 失败）。
		 *   也绝不能在仅注入 `['remote']` 的作用域上探测未注入的关联子服务 `remote.models` /
		 *   `remote.session`。必须通过独立子 fiber 精确声明 `['remote', 'remote.models']`（DSH 0.3.x）
		 *   与 `['remote', 'remote.session']`（DSH 0.2.x），按实际宿主自动匹配其一。
		 */
		function attachEffortCatalog(ctx) {
		  if (ctx === null || ctx === undefined) return () => {}
		  effortCatalogState.attached = true

		  const fibers = []
		  const bindRemoteUpdates = (remote) => {
		    if (!remote || typeof remote.$on !== 'function') return
		    for (const eventName of ['llm/models-updated', 'llm/adapters-updated', 'settings/document-updated']) {
		      try {
		        const off = remote.$on(eventName, () => { void refreshEffortCatalog(true) })
		        if (typeof off === 'function') fibers.push(off)
		      } catch { /* 某些旧版或精简宿主的 remote 不支持该事件，静默跳过 */ }
		    }
		  }
		  if (typeof ctx.inject === 'function') {
		    // DSH 0.3.0-rc.1+: remote.models.catalog()
		    try {
		      const fModels = ctx.inject(['remote', 'remote.models'], (scope) => {
		        try {
		          const ns =
		            (scope.remote && scope.remote.models) ||
		            (typeof scope.get === 'function' ? scope.get('remote.models') : null)
		          if (ns && typeof ns.catalog === 'function') {
		            setEffortCatalogFetcher(() => ns.catalog(), 2)
		          }
		          bindRemoteUpdates(scope.remote)
		        } catch { /* ignore */ }
		      })
		      if (fModels) fibers.push(fModels)
		    } catch { /* ignore */ }

		    // DSH 0.2.x: remote.session.modelCatalog()
		    try {
		      const fSession = ctx.inject(['remote', 'remote.session'], (scope) => {
		        try {
		          const ns =
		            (scope.remote && scope.remote.session) ||
		            (typeof scope.get === 'function' ? scope.get('remote.session') : null)
		          if (ns && typeof ns.modelCatalog === 'function') {
		            setEffortCatalogFetcher(() => ns.modelCatalog(), 1)
		          }
		          bindRemoteUpdates(scope.remote)
		        } catch { /* ignore */ }
		      })
		      if (fSession) fibers.push(fSession)
		    } catch { /* ignore */ }
		  } else {
		    // 非 Cordis 精简测试上下文兜底（绝不运行在真实 Cordis Proxy 上）
		    try {
		      const r = ctx.remote
		      if (r && r.models && typeof r.models.catalog === 'function') {
		        setEffortCatalogFetcher(() => r.models.catalog(), 2)
		      } else if (r && r.session && typeof r.session.modelCatalog === 'function') {
		        setEffortCatalogFetcher(() => r.session.modelCatalog(), 1)
		      }
		      bindRemoteUpdates(r)
		    } catch { /* ignore */ }
		  }

		  return () => {
		    for (const fiber of fibers) {
		      try {
		        if (typeof fiber === 'function') fiber()
		        else if (fiber && typeof fiber.dispose === 'function') fiber.dispose()
		      } catch { /* ignore */ }
		    }
		    effortCatalogState.fetcher = null
		    effortCatalogState.fetcherPriority = 0
		    effortCatalogState.inflight = null
		    effortCatalogState.attached = false
		  }
		}

		/* ── Composer DOM 模型识别与档位解析 ──────────────────────────────────────── */

		function findComposerModelTrigger(host) {
		  const scope = host ?? document
		  const suffix = scope.querySelector('[class*="_triggerEffort"]')
		  if (suffix !== null && typeof suffix.closest === 'function') {
		    const btn = suffix.closest('button')
		    if (btn !== null) return btn
		  }
		  for (const btn of scope.querySelectorAll('button[aria-haspopup="menu"]')) {
		    if (btn.querySelector('[class*="_triggerLabel"]') !== null) return btn
		    const aria = btn.getAttribute('aria-label') ?? ''
		    if (/选择模型|Select model/i.test(aria)) return btn
		  }
		  return null
		}

		function readComposerEffortLabel(host) {
		  const scope = host ?? document
		  return (scope.querySelector('[class*="_triggerEffort"]')?.textContent ?? '').trim()
		}

		/** DSH 0.3.0-rc.3 `ModelSelect` 隐藏 `off` 档的官方 provider 集合（除非 defaultEffort === 'off'）。 */
		const OFF_HIDDEN_PROVIDERS = new Set(['deepseek-account', 'deepseek-official'])

		/**
		 * 读取 DSH 0.3.0-rc.3+ 在 trigger 标签上输出的稳定语义属性（不受 badge / 展示名改版影响）。
		 */
		function readComposerModelSelection(host) {
		  const trigger = findComposerModelTrigger(host)
		  if (trigger === null) return { providerId: '', modelId: '' }
		  const tagged = trigger.querySelector('[data-provider-id][data-model-id]')
		  if (tagged === null) return { providerId: '', modelId: '' }
		  return {
		    providerId: String(tagged.getAttribute('data-provider-id') ?? '').trim(),
		    modelId: String(tagged.getAttribute('data-model-id') ?? '').trim(),
		  }
		}

		function readComposerModelName(host) {
		  const trigger = findComposerModelTrigger(host)
		  if (trigger === null) return ''

		  // DSH 0.3.0-rc.3 带 badge 的模型会把纯名字放进 _badgedNameText，优先读它避免把 badge 文本混进模型名
		  const badgedText = trigger.querySelector('[class*="_badgedNameText"]')
		  const fromBadged = (badgedText?.textContent ?? '').trim()
		  if (fromBadged !== '') return fromBadged

		  const labelEl = trigger.querySelector('[class*="_triggerLabel"]')
		  const fromLabel = (labelEl?.textContent ?? '').trim()
		  if (fromLabel !== '' && !/^(选择模型|正在加载模型|Select model|Loading models)/i.test(fromLabel)) {
		    return fromLabel
		  }

		  const aria = (trigger.getAttribute('aria-label') ?? '').trim()
		  const zhMatch = /选择模型[，,]\s*当前\s*(.+?)(?:[，,]\s*推理等级|$)/.exec(aria)
		  if (zhMatch !== null) return zhMatch[1].trim()
		  const enMatch = /Select model,\s*current\s*(.+?)(?:,\s*reasoning effort|$)/i.exec(aria)
		  if (enMatch !== null) return enMatch[1].trim()

		  const title = (trigger.getAttribute('title') ?? '').trim()
		  if (title !== '' && !/^(选择模型|正在加载模型|Select model|Loading models)/i.test(title)) {
		    const effort = readComposerEffortLabel(host)
		    if (effort !== '' && title.endsWith(effort)) {
		      return title.slice(0, -effort.length).replace(/[\s·•\-—]+$/, '').trim()
		    }
		    return title
		  }
		  return ''
		}

		function flattenCatalogModels(groups) {
		  const entries = []
		  if (!Array.isArray(groups)) return entries
		  for (const group of groups) {
		    if (!group || !Array.isArray(group.models)) continue
		    const providerId = String(group.id ?? '').trim()
		    for (const model of group.models) {
		      if (model && typeof model === 'object') entries.push({ model, providerId })
		    }
		  }
		  return entries
		}

		function pickBestCatalogModel(candidates, currentEffortText) {
		  if (candidates.length === 0) return null
		  if (candidates.length === 1) return candidates[0]
		  if (currentEffortText !== '') {
		    const matched = candidates.find((entry) => {
		      const efforts = entry.model.reasoning?.efforts
		      if (!Array.isArray(efforts) || efforts.length === 0) return false
		      const stops = buildEffortStops(efforts)
		      return matchEffortStopIndex(stops, currentEffortText) !== null
		    })
		    if (matched) return matched
		  }
		  return candidates.find((entry) => Array.isArray(entry.model.reasoning?.efforts) && entry.model.reasoning.efforts.length > 0) ?? candidates[0]
		}

		function findCatalogEntry(groups, modelName, currentEffortText, selection) {
		  if (!Array.isArray(groups)) return null
		  const entries = flattenCatalogModels(groups)
		  if (entries.length === 0) return null

		  const provId = String(selection?.providerId ?? '').trim()
		  const modId = String(selection?.modelId ?? '').trim()
		  if (modId !== '') {
		    if (provId !== '') {
		      const exactPair = entries.find((e) => e.providerId === provId && e.model.id === modId)
		      if (exactPair) return exactPair
		    }
		    const byId = entries.filter((e) => e.model.id === modId)
		    if (byId.length > 0) return pickBestCatalogModel(byId, currentEffortText)
		  }

		  const clean = String(modelName ?? '').trim()
		  if (clean === '') return null

		  const exact = entries.filter((e) => e.model.name === clean || e.model.id === clean)
		  if (exact.length > 0) return pickBestCatalogModel(exact, currentEffortText)

		  const lower = clean.toLowerCase()
		  const ci = entries.filter(
		    (e) => String(e.model.name ?? '').toLowerCase() === lower || String(e.model.id ?? '').toLowerCase() === lower,
		  )
		  if (ci.length > 0) return pickBestCatalogModel(ci, currentEffortText)

		  return null
		}

		function findCatalogModel(groups, modelName, currentEffortText, selection) {
		  return findCatalogEntry(groups, modelName, currentEffortText, selection)?.model ?? null
		}

		function stopsFromCatalogModel(model, providerId) {
		  const reasoning = model?.reasoning
		  if (!reasoning || !Array.isArray(reasoning.efforts) || reasoning.efforts.length === 0) return null
		  const hidesOff = typeof providerId === 'string' && OFF_HIDDEN_PROVIDERS.has(providerId)
		  const offered = hidesOff
		    ? reasoning.efforts.filter((effort) => normalizeEffortId(effort?.id ?? '') !== 'off' || effort?.id === reasoning.defaultEffort)
		    : reasoning.efforts
		  const raw = []
		  if (
		    reasoning.defaultEffort === undefined &&
		    !offered.some((e) => normalizeEffortId(e?.id ?? '') === 'default')
		  ) {
		    raw.push({ id: 'default', name: 'Default' })
		  }
		  for (const effort of offered) {
		    if (!effort || typeof effort !== 'object') continue
		    raw.push({
		      id: String(effort.id ?? effort.name ?? ''),
		      name: typeof effort.name === 'string' ? effort.name : String(effort.id ?? ''),
		      description: typeof effort.description === 'string' ? effort.description : '',
		    })
		  }
		  return raw.length > 0 ? buildEffortStops(raw) : null
		}

		/**
		 * 解析当前对话模型应当展示的推理档位。
		 * 优先级：模型目录 → 子菜单已采集档位 → 经典四档（若当前标签暴露了 medium/xhigh/minimal 则自动并入）。
		 */
		function resolveComposerEffortStops(host) {
		  const selection = readComposerModelSelection(host)
		  const modelName = readComposerModelName(host) || selection.modelId
		  const currentEffortText = readComposerEffortLabel(host)
		  const cacheKey = selection.providerId && selection.modelId
		    ? selection.providerId + '/' + selection.modelId
		    : modelName

		  if (effortCatalogState.groups !== null && (modelName !== '' || selection.modelId !== '')) {
		    const entry = findCatalogEntry(effortCatalogState.groups, modelName, currentEffortText, selection)
		    if (entry !== null) {
		      const stops = stopsFromCatalogModel(entry.model, entry.providerId)
		      if (stops !== null) {
		        return { stops, available: true, source: 'catalog', modelName }
		      }
		      return { stops: DEFAULT_EFFORT_STOPS, available: false, source: 'catalog', modelName }
		    }
		    // 切到了新配置的模型但缓存里还没命中 → 节流刷新一次目录
		    if (effortCatalogState.fetcher !== null) void refreshEffortCatalog(false)
		  } else if (effortCatalogState.groups === null && effortCatalogState.fetcher !== null) {
		    void refreshEffortCatalog(false)
		  }

		  // 次级兜底：之前驱动子菜单时采集到的真实选项列表
		  if (cacheKey !== '' && effortCatalogState.harvestedByModel.has(cacheKey)) {
		    return {
		      stops: effortCatalogState.harvestedByModel.get(cacheKey),
		      available: true,
		      source: 'harvested',
		      modelName,
		    }
		  }
		  if (modelName !== '' && effortCatalogState.harvestedByModel.has(modelName)) {
		    return {
		      stops: effortCatalogState.harvestedByModel.get(modelName),
		      available: true,
		      source: 'harvested',
		      modelName,
		    }
		  }

		  // 最终兜底：默认四档；若当前按钮上的推理等级已明确是扩展档位，自动补入规范位置
		  if (currentEffortText !== '' && matchEffortStopIndex(DEFAULT_EFFORT_STOPS, currentEffortText) === null) {
		    const inferred = inferEffortIdFromText(currentEffortText)
		    if (inferred !== null && !DEFAULT_EFFORT_RAW.some((r) => normalizeEffortId(r.id) === inferred)) {
		      const merged = [...DEFAULT_EFFORT_RAW, { id: inferred, name: currentEffortText }]
		      merged.sort((a, b) => {
		        const ia = EFFORT_CANONICAL_ORDER.indexOf(normalizeEffortId(a.id))
		        const ib = EFFORT_CANONICAL_ORDER.indexOf(normalizeEffortId(b.id))
		        return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib)
		      })
		      return { stops: buildEffortStops(merged), available: true, source: 'inferred', modelName }
		    }
		  }

		  return { stops: DEFAULT_EFFORT_STOPS, available: true, source: 'fallback', modelName }
		}

		/* ── DSH 菜单标注与隐形驱动（550C 与 UEG 共享） ───────────────────────────── */

		function markEffortCells() {
		  for (const cell of document.querySelectorAll('[class*="_cell"]')) {
		    if (cell.hasAttribute('data-550c-effort')) continue
		    const label = (cell.querySelector('[class*="_cellLabel"]')?.textContent ?? '').trim()
		    if (/推理|等级|Effort|Reasoning/i.test(label)) cell.setAttribute('data-550c-effort', '')
		  }
		}

		function clearEffortCellMarks() {
		  for (const cell of document.querySelectorAll('[data-550c-effort]')) {
		    cell.removeAttribute('data-550c-effort')
		  }
		}

		function readMenuOptionText(option) {
		  const primary = option.querySelector('[class*="_modelName"], [class*="_optionLabel"], [class*="_label"]')
		  const fromPrimary = (primary?.textContent ?? '').trim()
		  return fromPrimary !== '' ? fromPrimary : (option.textContent ?? '').trim()
		}

		function findMatchingMenuOption(options, stop) {
		  if (!Array.isArray(options) || options.length === 0 || !stop) return null
		  const texts = options.map(readMenuOptionText)
		  const wanted = Array.isArray(stop.names) ? stop.names : [stop.name, stop.id].filter(Boolean)

		  for (const name of wanted) {
		    const idx = texts.indexOf(name)
		    if (idx !== -1) return options[idx]
		  }
		  for (const name of wanted) {
		    const lower = name.toLowerCase()
		    const idx = texts.findIndex((t) => t.toLowerCase() === lower)
		    if (idx !== -1) return options[idx]
		  }

		  let bestOption = null
		  let bestLen = -1
		  for (let i = 0; i < texts.length; i += 1) {
		    const lowerText = texts[i].toLowerCase()
		    for (const name of wanted) {
		      if (name.length <= bestLen) continue
		      if (lowerText.includes(name.toLowerCase())) {
		        bestLen = name.length
		        bestOption = options[i]
		      }
		    }
		  }
		  return bestOption
		}

		function harvestMenuOptions(modelName, options) {
		  if (modelName === '' || !Array.isArray(options) || options.length === 0) return
		  const raw = []
		  const seen = new Set()
		  for (const option of options) {
		    const text = readMenuOptionText(option)
		    if (text === '' || seen.has(text)) continue
		    seen.add(text)
		    const id = inferEffortIdFromText(text) ?? text.toLowerCase().replace(/\s+/g, '_')
		    raw.push({ id, name: text })
		  }
		  if (raw.length === 0) return
		  const built = buildEffortStops(raw)
		  const prev = effortCatalogState.harvestedByModel.get(modelName)
		  if (!prev || effortStopsKey(prev) !== effortStopsKey(built)) {
		    effortCatalogState.harvestedByModel.set(modelName, built)
		    notifyEffortCatalogListeners()
		  }
		}

		function dismissOpenMenus() {
		  if (document.body === null) return
		  try {
		    if (typeof PointerEvent === 'function') {
		      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
		    }
		  } catch { /* ignore */ }
		  try {
		    if (typeof MouseEvent === 'function') {
		      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
		    }
		  } catch { /* ignore */ }
		  try { document.body.click() } catch { /* ignore */ }
		}

		function activeModelMenuRoot() {
		  return document.querySelector('[data-model-menu]') ?? document
		}

		function findEffortMenuEntry(menuRoot) {
		  for (const candidate of menuRoot.querySelectorAll('[class*="_cell"], button[role="menuitem"]')) {
		    const labelEl = candidate.querySelector('[class*="_cellLabel"]')
		    const label = (labelEl !== null ? labelEl.textContent : candidate.textContent ?? '').trim()
		    if (/推理|等级|Effort|Reasoning/i.test(label)) return candidate
		  }
		  return null
		}

		/**
		 * 隐形驱动 DSH 原生「模型 → 推理等级」二级菜单以真实切换档位（兼容 0.2.x 与 0.3.0-rc.3+）。
		 * 通过 `html[data-550c-driving]` 在整个点击流程内隐藏弹窗（`visibility:hidden`），
		 * `finally` 内无条件撤标，保证任何异常都不会让原生菜单卡在不可见态。
		 */
		async function driveEffortMenu(stop, ctx) {
		  const host = ctx && typeof ctx.getHost === 'function' ? ctx.getHost() : document.querySelector('[data-composer-card]')
		  const trigger = findComposerModelTrigger(host)
		  if (trigger === null || !stop) return false

		  const selection = readComposerModelSelection(host)
		  const modelName = readComposerModelName(host) || selection.modelId
		  const harvestKey = selection.providerId && selection.modelId
		    ? selection.providerId + '/' + selection.modelId
		    : modelName
		  const sleep = ctx.sleep
		  const waitFor = async (find) => {
		    for (let attempt = 0; attempt < 24; attempt += 1) {
		      if (ctx.isCancelled && ctx.isCancelled()) return null
		      const found = find()
		      if (found !== null) return found
		      await sleep(20)
		    }
		    return null
		  }

		  const matchesAppNow = () => {
		    const cur = readComposerEffortLabel(host)
		    if (cur === '') return false
		    const allStops = ctx && typeof ctx.getStops === 'function' ? ctx.getStops() : [stop]
		    const matched = matchEffortStopIndex(allStops, cur)
		    return matched !== null && allStops[matched]?.id === stop.id
		  }

		  if (ctx.onStart) ctx.onStart()
		  document.documentElement.setAttribute('data-550c-driving', '')
		  try {
		    for (let attempt = 0; attempt < 2; attempt += 1) {
		      if (ctx.isCancelled && ctx.isCancelled()) return false
		      dismissOpenMenus()
		      await sleep(60)

		      if (ctx.isCancelled?.()) return false
		      trigger.click()
		      // 兼容两类菜单结构：
		      //   1. DSH 0.2.x / 0.3.0-rc.3 ROOT_PANE → 先点「推理等级」cell 钻入 EFFORT_PANE；
		      //   2. 未来若把推理档位直接平铺在根菜单，则直接命中 [role="menuitemradio"] 无需二次钻入。
		      const stage = await waitFor(() => {
		        const menuRoot = activeModelMenuRoot()
		        const cell = findEffortMenuEntry(menuRoot)
		        if (cell !== null) return { kind: 'cell', node: cell }
		        const direct = Array.from(menuRoot.querySelectorAll('[role="menuitemradio"]'))
		        if (direct.length > 0) return { kind: 'options', nodes: direct }
		        return null
		      })
		      if (stage === null) {
		        dismissOpenMenus()
		        return false
		      }

		      let seenOptions = null
		      let option = null
		      if (stage.kind === 'options') {
		        seenOptions = stage.nodes
		        option = findMatchingMenuOption(stage.nodes, stop)
		      } else {
		        stage.node.click()
		        option = await waitFor(() => {
		          const menuRoot = activeModelMenuRoot()
		          const options = Array.from(menuRoot.querySelectorAll('[class*="_option"], [role="menuitemradio"]'))
		          if (options.length === 0) return null
		          seenOptions = options
		          return findMatchingMenuOption(options, stop)
		        })
		      }
		      if (seenOptions !== null && effortCatalogState.groups === null) {
		        harvestMenuOptions(harvestKey, seenOptions)
		      }
		      if (option !== null) option.click()
		      await sleep(90)
		      dismissOpenMenus()

		      if (matchesAppNow()) return true
		    }
		    return false
		  } finally {
		    document.documentElement.removeAttribute('data-550c-driving')
		    if (ctx.onFinish) ctx.onFinish()
		  }
		}
		//#endregion

		//#region part 6
		/** The two edges of each ribbon share their endpoints, but bend independently. */
		function createUegEffortTrail() {
		  const element = tag => document.createElementNS('http://www.w3.org/2000/svg', tag)
		  const trail = element('svg')
		  trail.setAttribute('viewBox', '0 -12 200 24')
		  trail.setAttribute('preserveAspectRatio', 'none')
		  trail.setAttribute('fill', 'none')
		  trail.setAttribute('stroke', 'currentColor')
		  trail.setAttribute('stroke-linecap', 'round')
		  const ribbons = [
		    ['C95 0 81 -14 137 -3 S169 2 200 0', 'C60 1 88 -3 137 -2 S197 0 200 0'],
		    ['C32 1 52 11 95 2 S176 -5 200 0', 'C31 0 62 6 110 0 S157 -1 200 0'],
		  ]
		  for (const [edge, inner] of ribbons) {
		    const group = element('g')
		    const strip = element('path')
		    strip.setAttribute('d', 'M0 0 ' + edge + ' M0 0 ' + inner)
		    strip.setAttribute('fill', 'currentColor')
		    strip.setAttribute('fill-rule', 'evenodd')
		    strip.setAttribute('stroke', 'none')
		    strip.setAttribute('opacity', '.24')
		    const line = element('path')
		    line.setAttribute('d', 'M0 0 ' + edge)
		    line.setAttribute('vector-effect', 'non-scaling-stroke')
		    const filament = element('path')
		    filament.setAttribute('d', 'M0 0 ' + inner)
		    filament.setAttribute('vector-effect', 'non-scaling-stroke')
		    filament.setAttribute('stroke-width', '.55')
		    filament.setAttribute('opacity', '.62')
		    const glint = element('path')
		    glint.setAttribute('d', 'M0 0 ' + edge)
		    glint.setAttribute('pathLength', '200')
		    glint.setAttribute('stroke-dasharray', '10 190')
		    glint.setAttribute('stroke', 'white')
		    group.append(strip, line, filament, glint)
		    trail.appendChild(group)
		  }
		  return trail
		}

		/** The native range handles dragging, keyboard input and accessibility. */
		function createUegEffortSlider(card) {
		  const slider = document.createElement('div')
		  slider.className = 'c-ueg-effort'
		  slider.hidden = true
		  const caption = document.createElement('span')
		  caption.className = 'c-ueg-effort-caption'
		  caption.textContent = '算力'
		  caption.setAttribute('aria-hidden', 'true')
		  const track = document.createElement('div')
		  track.className = 'c-ueg-effort-track'
		  const rail = document.createElement('div')
		  rail.className = 'c-ueg-effort-rail'
		  rail.setAttribute('aria-hidden', 'true')
		  const marks = document.createElement('div')
		  marks.className = 'c-ueg-effort-marks'
		  const wake = document.createElement('div')
		  wake.className = 'c-ueg-effort-wake'
		  const planet = document.createElement('span')
		  planet.className = 'c-ueg-effort-planet'
		  const earth = document.createElement('video')
		  earth.muted = true
		  earth.playsInline = true
		  earth.preload = 'auto'
		  earth.tabIndex = -1
		  earth.addEventListener('loadeddata', () => { planet.dataset.ready = 'true' })
		  earth.addEventListener('error', () => { planet.dataset.ready = 'false' })
		  planet.appendChild(earth)
		  wake.append(createUegEffortTrail(), planet)
		  rail.append(marks, wake)
		  const readout = document.createElement('span')
		  readout.className = 'c-ueg-effort-now'
		  readout.setAttribute('aria-hidden', 'true')
		  const range = document.createElement('input')
		  range.className = 'c-ueg-effort-range'
		  range.type = 'range'
		  range.min = '0'
		  range.step = '1'
		  range.setAttribute('aria-label', '算力（思考强度）')
		  track.append(rail, range)
		  slider.append(caption, track, readout)
		  let row = null
		  let trailing = null
		  let stopped = false
		  let menu = null
		  let effortItem = null

		  // DSH cycles through button refs, including display:none entries. Skip the
		  // replaced row so the arrow keys can still reach the other menu actions.
		  function onMenuKey(event) {
		    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
		    const items = Array.from(menu.querySelectorAll('button'))
		      .filter(item => !item.disabled && item.offsetWidth > 0)
		    if (!items.length) return
		    const index = items.indexOf(document.activeElement)
		    const step = event.key === 'ArrowDown' ? 1 : -1
		    event.preventDefault()
		    event.stopPropagation()
		    const start = index < 0 && step < 0 ? 0 : index
		    items[(start + step + items.length) % items.length].focus()
		  }

		  function clearMenu() {
		    menu?.removeEventListener('keydown', onMenuKey, true)
		    effortItem?.removeAttribute('data-ueg-effort-item')
		    menu = effortItem = null
		  }

		  function syncMenu() {
		    if (stopped || slider.hidden || !slider.isConnected) return clearMenu()
		    const button = trailing?.querySelector('[class*="_triggerEffort"]')?.closest('button')
		    if (!button || button.getAttribute('aria-expanded') === 'false') return clearMenu()
		    const id = button.getAttribute('aria-controls')
		    const root = (id && document.getElementById(id)) || document.querySelector('[data-model-menu]')
		    if (!root) return clearMenu()
		    const label = Array.from(root.querySelectorAll('[class*="_cellLabel"]'))
		      .find(node => /^(?:推理等级|推理强度|思考强度|(?:reasoning )?effort|reasoning level)$/i.test(node.textContent.trim()))
		    const item = label?.closest('button') ?? label?.parentElement
		    if (item && item === effortItem && root === menu) return
		    clearMenu()
		    if (!item) return
		    menu = root
		    effortItem = item
		    item.setAttribute('data-ueg-effort-item', '')
		    menu.addEventListener('keydown', onMenuKey, true)
		  }

		  // DSH can switch either group to icons independently. Fit the slider in the
		  // actual gap, including both row gaps even when it is currently stacked.
		  function position() {
		    if (stopped || !row?.isConnected) return
		    const style = window.getComputedStyle(row)
		    const px = value => parseFloat(value) || 0
		    let space = row.clientWidth - px(style.paddingLeft) - px(style.paddingRight)
		    for (const child of row.children) {
		      if (child !== slider && child.offsetWidth) space -= child.offsetWidth + px(style.columnGap)
		    }
		    const stacked = space < 168 + Math.max(0, stops.length - 4) * 22
		    const parent = stacked ? row.parentElement : row
		    const anchor = stacked ? row : trailing
		    slider.dataset.stacked = String(stacked)
		    if (slider.parentElement !== parent) parent.insertBefore(slider, anchor)
		  }
		  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(position) : null
		  function attach() {
		    const next = card.querySelector('[class*="_trailing"]')
		    const parent = next?.parentElement
		    if (!parent?.matches('[class*="_row"]')) {
		      clearMenu()
		      resize?.disconnect()
		      row = trailing = null
		      slider.remove()
		      return
		    }
		    if (next === trailing && parent === row && slider.isConnected) return
		    resize?.disconnect()
		    row = parent
		    trailing = next
		    position()
		    resize?.observe(row)
		    for (const child of row.children) if (child !== slider) resize?.observe(child)
		    sync(true)
		  }

		  let stops = []
		  let model = null
		  let lastRender = null
		  let retryAfter = 0
		  let preview = false
		  let drag = null
		  let pending = null
		  let applying = false
		  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
		  function playThrust() {
		    if (earth.paused && !reduced.matches && !document.hidden && !slider.hidden) {
		      earth.play().catch(() => {}) // Keep the first frame if playback is blocked.
		    }
		  }
		  function updateMotion() {
		    if (reduced.matches || document.hidden) earth.pause?.()
		  }
		  reduced.addEventListener?.('change', updateMotion)
		  document.addEventListener('visibilitychange', updateMotion)
		  const modelKey = () => {
		    const { providerId, modelId } = readComposerModelSelection(card)
		    return JSON.stringify([providerId, modelId || readComposerModelName(card)])
		  }
		  const detached = () => stopped || !slider.isConnected || !trailing?.isConnected
		  const cancelled = () => detached() || model !== modelKey()
		  const selected = () => matchEffortStopIndex(stops, readComposerEffortLabel(card))

		  const shortNames = {
		    off: '关', default: '默认', minimal: '极低', low: '低',
		    medium: '中', high: '高', xhigh: '超高', max: '最大',
		  }
		  let marksKey = null
		  function renderStops() {
		    const key = effortStopsKey(stops)
		    if (key === marksKey) return
		    marksKey = key
		    marks.replaceChildren(...stops.map((stop) => {
		      const mark = document.createElement('span')
		      mark.dataset.label = shortNames[stop.canonical] ?? stop.name
		      return mark
		    }))
		    range.max = String(stops.length - 1)
		    // Keep neighbouring stops clickable on compact, many-stop rails.
		    track.style.setProperty('--radius', 'min(16px, ' + 50 / stops.length + '%)')
		    position()
		  }

		  let current = null
		  let target = 0
		  let velocity = 0
		  let frame = null
		  let lastTime = 0
		  function drawPlanet(fraction) {
		    current = fraction
		    const position = fraction * 100 + '%'
		    wake.style.width = position
		    marks.style.setProperty('--passed', position)
		  }

		  // Exact critically damped spring step in seconds. Tighter under the pointer,
		  // slower on release. Clamp the approach so an abrupt reversal can't overshoot.
		  function advance(now) {
		    const dt = Math.max(0, (now - lastTime) / 1000)
		    lastTime = now
		    const omega = drag ? 66 : 34
		    const distance = current - target
		    const impulse = velocity + omega * distance
		    const decay = Math.exp(-omega * dt)
		    const remaining = (distance + impulse * dt) * decay
		    if (reduced.matches || Math.abs(remaining) < 0.0004 || distance * remaining <= 0) {
		      frame = null
		      velocity = 0
		      drawPlanet(target)
		      return
		    }
		    velocity = (velocity - omega * impulse * dt) * decay
		    drawPlanet(target + remaining)
		    frame = window.requestAnimationFrame(advance)
		  }

		  function movePlanet(fraction, immediate = false) {
		    target = fraction
		    if (immediate || current === null || reduced.matches || !window.requestAnimationFrame) {
		      if (frame !== null) window.cancelAnimationFrame(frame)
		      frame = null
		      velocity = 0
		      drawPlanet(target)
		      return
		    }
		    if ((target - current) * velocity < 0) velocity = 0
		    if (frame === null && current !== target) {
		      lastTime = performance.now()
		      frame = window.requestAnimationFrame(advance)
		    }
		  }

		  function paint(index) {
		    range.value = String(index)
		    range.title = '算力 · ' + stops[index].name
		    readout.textContent = marks.children[index].dataset.label
		    range.setAttribute('aria-valuetext', readout.textContent)
		    slider.dataset.level = effortHeatLevel(stops, index)
		    if (!drag?.moving) movePlanet(index / (stops.length - 1))
		    for (let i = 0; i < marks.children.length; i++) {
		      marks.children[i].dataset.selected = String(i === index)
		    }
		  }

		  // Reuse the console's telemetry tick. Never move the thumb under the pointer.
		  function sync(force = false) {
		    if (detached() || applying) return
		    if (preview && !cancelled()) return
		    preview = false
		    if (drag) earth.loop = false
		    drag = null
		    const previousModel = model
		    model = modelKey()
		    const label = readComposerEffortLabel(card)
		    const stamp = JSON.stringify([model, label])
		    if (!force && stamp === lastRender && Date.now() < retryAfter) return
		    const resolved = resolveComposerEffortStops(card)
		    // The catalog subscription invalidates a known model. Unresolved models
		    // can retry on the same cadence as the shared catalog fetcher.
		    retryAfter = resolved.source === 'catalog' ? Infinity : Date.now() + 8000
		    lastRender = stamp
		    stops = resolved.stops
		    const index = matchEffortStopIndex(stops, label)
		    slider.hidden = !resolved.available || stops.length < 2 || index === null
		    syncMenu()
		    if (slider.hidden) {
		      earth.pause?.()
		      return
		    }
		    if (!earth.src) earth.src = UEG_ASSETS.finaleEarth
		    if (model !== previousModel || marksKey !== effortStopsKey(stops)) {
		      movePlanet(index / (stops.length - 1), true)
		    }
		    renderStops()
		    paint(index)
		  }

		  // Only the position interpolates between stops. The native input remains
		  // the source of truth for the preview label and the committed value.
		  range.addEventListener('pointerdown', (event) => {
		    if (!event.isPrimary || event.button !== 0 || cancelled()) return
		    const { left, width } = rail.getBoundingClientRect()
		    if (width <= 0) return
		    drag = { id: event.pointerId, left, width }
		    earth.loop = true
		    playThrust()
		    preview = true
		    lastRender = null
		  })
		  range.addEventListener('pointermove', (event) => {
		    if (!drag || drag.id !== event.pointerId) return
		    drag.moving = true
		    const fraction = Math.max(0, Math.min(1, (event.clientX - drag.left) / drag.width))
		    const intervals = stops.length - 1
		    const delta = fraction - Math.round(fraction * intervals) / intervals
		    // Ease into a shallow detent without crossing a neighbouring selection.
		    const radius = Math.min(14 / drag.width, 0.28 / intervals)
		    const pull = Math.max(0, 1 - Math.abs(delta) / radius)
		    movePlanet(fraction - delta * 0.85 * pull * pull * (3 - 2 * pull))
		  })
		  range.addEventListener('input', () => {
		    if (cancelled()) return sync()
		    playThrust()
		    preview = true
		    lastRender = null
		    paint(Number(range.value))
		  })
		  // A drag back to its starting stop may finish without a change event.
		  function release() {
		    preview = false
		    drag = null
		    earth.loop = false
		    if (!slider.hidden) movePlanet(Number(range.value) / (stops.length - 1))
		  }
		  range.addEventListener('pointerup', release)
		  range.addEventListener('pointercancel', () => { release(); sync() })
		  range.addEventListener('change', async () => {
		    release()
		    if (cancelled() || slider.hidden) return sync()
		    lastRender = null
		    pending = stops[Number(range.value)]
		    if (applying) return
		    applying = true
		    try {
		      // Native menu clicks must be serial. Keep only the latest queued detent.
		      while (pending && !cancelled()) {
		        const target = pending
		        pending = null
		        if (stops[selected()]?.id === target.id) continue
		        await driveEffortMenu(target, {
		          getHost: () => card,
		          getStops: () => stops,
		          sleep: (ms) => new Promise((done) => window.setTimeout(done, ms)),
		          isCancelled: cancelled,
		        })
		      }
		    } catch (error) {
		      if (!detached()) console.warn('UEG 思考强度切换失败', error)
		    } finally {
		      pending = null
		      applying = false
		      sync()
		    }
		  })
		  return {
		    attach,
		    sync,
		    syncMenu,
		    stop() {
		      stopped = true
		      clearMenu()
		      if (frame !== null) window.cancelAnimationFrame(frame)
		      reduced.removeEventListener?.('change', updateMotion)
		      document.removeEventListener('visibilitychange', updateMotion)
		      earth.pause?.()
		      earth.removeAttribute('src')
		      earth.load?.()
		      resize?.disconnect()
		      slider.remove()
		    },
		  }
		}
		//#endregion

		//#region part 7
		/**
		 * UEG 右侧边栏 3D《流浪地球》WebGL 着色器与 32K 纯粒子几何生成器。
		 *
		 * 独立于 DOM/状态，方便后续单独调优写实地表、推进发动机群分布与 32K GPU 点云。
		 */
		const UEG_OPS_VERT_SRC = `
		  attribute vec2 a_pos;
		  void main() {
		    gl_Position = vec4(a_pos, 0.0, 1.0);
		  }
		`

		// 实时 3D《流浪地球》“再见太阳系”侧视推进 GLSL 着色器（写实深蓝地表与大陆 + 左侧日照冰雾晨昏线 + 右侧弧形行星发动机群火炬带 + 向右拖曳的域扭曲丝绸蓝紫电离尾焰 + 远景孤星）
		const UEG_OPS_FRAG_SRC = `
		  precision highp float;
		  uniform vec2 u_res;
		  uniform float u_time;
		  uniform float u_power;
		  uniform float u_yaw;
		  uniform float u_pitch;
		  uniform float u_mode;
		  uniform float u_light;

		  float hash21(vec2 p) {
		    p = fract(p * vec2(123.34, 456.21));
		    p += dot(p, p + 45.32);
		    return fract(p.x * p.y);
		  }

		  float hash31(vec3 p) {
		    p = fract(p * 0.1031);
		    p += dot(p, p.yzx + 33.33);
		    return fract((p.x + p.y) * p.z);
		  }

		  float noise3(vec3 x) {
		    vec3 i = floor(x);
		    vec3 f = fract(x);
		    f = f * f * (3.0 - 2.0 * f);
		    float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
		    float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
		    float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
		    float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
		    float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
		    float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
		    float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
		    float n111 = hash31(i + vec3(1.0, 1.0, 1.0));
		    float nx00 = mix(n000, n100, f.x);
		    float nx10 = mix(n010, n110, f.x);
		    float nx01 = mix(n001, n101, f.x);
		    float nx11 = mix(n011, n111, f.x);
		    float nxy0 = mix(nx00, nx10, f.y);
		    float nxy1 = mix(nx01, nx11, f.y);
		    return mix(nxy0, nxy1, f.z);
		  }

		  float fbm3(vec3 p) {
		    float v = 0.0;
		    float a = 0.52;
		    for (int i = 0; i < 4; i++) {
		      v += a * noise3(p);
		      p = p * 2.03 + vec3(13.7, 7.1, 19.3);
		      a *= 0.5;
		    }
		    return v;
		  }

		  // 规律精密的赤道转向发动机环带（位于赤道经线偏推进侧，严格等距不乱抖）
		  vec3 evalSteeringRing(vec3 p, vec3 ringN, vec3 ringU, vec3 ringV, float count, float beltOffset, float phaseShift, float scale, float t, float power) {
		    float dBelt = dot(p, ringN) - beltOffset;
		    if (abs(dBelt) > 0.075) return vec3(0.0);
		    float ang = atan(dot(p, ringV), dot(p, ringU));
		    float scaled = (ang / 6.2831853 + 0.5) * count + phaseShift;
		    float idx = floor(scaled);
		    float f = fract(scaled) - 0.5;

		    vec3 acc = vec3(0.0);
		    for (int k = -1; k <= 1; k++) {
		      float cid = mod(idx + float(k) + count, count);
		      float dA = (f - float(k)) * (6.2831853 / count);
		      float dB = dBelt;
		      float d2 = dA * dA + dB * dB;
		      float pulse = 0.88 + 0.12 * sin(t * 2.6 + cid * 1.15 + phaseShift * 3.1);
		      float amp = scale * pulse * (0.78 + 0.48 * power);

		      float core = exp(-d2 * 5200.0);
		      float halo = exp(-d2 * 560.0);
		      float glint = (exp(-abs(dA) * 90.0) * exp(-abs(dB) * 280.0) + exp(-abs(dB) * 90.0) * exp(-abs(dA) * 280.0)) * 0.40;
		      float jetRight = smoothstep(-0.004, 0.010, dB) * exp(-max(0.0, dB) * 32.0) * exp(-dA * dA * 3400.0);

		      acc += vec3(1.0, 0.99, 1.0) * (core * 1.55 + glint * 0.68) * amp;
		      acc += vec3(0.22, 0.58, 1.0) * (halo * 0.78 + jetRight * 0.72) * amp;
		    }
		    return acc;
		  }

		  // 推进面（右后半球）万座行星推进发动机群：
		  // 严格遵守物理推进矢量 —— 前迎风半球（dot(p, ringN) <= 0.04）绝对零发动机！
		  // 仅在转向环后方的推进半球大陆上，按自然地形走廊分布细密璀璨的星簇级蓝白发动机阵列（彻底杜绝大波点网格）。
		  vec3 evalRearPropulsionEngines(vec3 p, vec3 ringN, float landMask, float t, float power) {
		    float rearDepth = dot(p, ringN);
		    // 硬隔离：前半球（地球朝左前进迎风面）绝对禁止出现任何发动机
		    if (rearDepth < 0.055 || landMask < 0.42) return vec3(0.0);

		    // 越接近推进半球与陆地核心，引擎群越密集炽亮；转向环后方自然平滑展开
		    float rearEnv = smoothstep(0.055, 0.24, rearDepth);
		    float continentCorridor = smoothstep(0.42, 0.60, landMask);
		    // 低频地理集群权重（如欧亚高原/沿海推进带），制造自然疏密簇群而非均匀波点
		    float clusterField = smoothstep(0.30, 0.66, fbm3(p * 4.8 + vec3(1.7, -2.3, 0.9)));

		    // 双尺度极细星簇引擎点（针尖级锐利，一眼是“成千上万座推进发动机”而非几十个大圆点）
		    vec3 g1 = p * 46.0 + vec3(3.7, 1.9, -2.4);
		    vec3 c1 = floor(g1);
		    vec3 f1 = fract(g1) - 0.5;
		    float r1 = hash31(c1);
		    vec3 j1 = vec3(hash31(c1 + 11.3), hash31(c1 + 27.9), hash31(c1 + 43.1)) - 0.5;
		    float d1 = length(f1 - j1 * 0.42);
		    float on1 = step(0.60, r1) * exp(-d1 * d1 * 48.0);
		    float halo1 = step(0.60, r1) * exp(-d1 * d1 * 11.0);

		    vec3 g2 = p * 84.0 + vec3(-4.1, 6.3, 2.8);
		    vec3 c2 = floor(g2);
		    vec3 f2 = fract(g2) - 0.5;
		    float r2 = hash31(c2);
		    vec3 j2 = vec3(hash31(c2 + 19.1), hash31(c2 + 31.7), hash31(c2 + 53.3)) - 0.5;
		    float d2 = length(f2 - j2 * 0.38);
		    float on2 = step(0.52, r2) * exp(-d2 * d2 * 54.0);

		    float pulse = 0.84 + 0.16 * sin(t * 2.8 + r1 * 38.0);
		    float mask = rearEnv * continentCorridor * (0.35 + 0.85 * clusterField) * (0.72 + 0.58 * power) * pulse;

		    // 向推进右缘拉出的细微电离尾焰流丝
		    float limbTrail = smoothstep(0.22, 0.85, rearDepth) * pow(1.0 - abs(fbm3(vec3(p.x * 6.5 - t * 0.9, p.y * 22.0, p.z * 9.0)) * 2.0 - 1.0), 3.0);

		    vec3 col = vec3(0.96, 0.99, 1.0) * (on1 * 1.45 + on2 * 0.95) * mask
		             + vec3(0.20, 0.58, 1.0) * (halo1 * 0.62 * mask + limbTrail * rearEnv * continentCorridor * 0.48 * (0.65 + 0.45 * power));
		    return col;
		  }

		  void main() {
		    float aspect = u_res.x / max(u_res.y, 1.0);
		    vec2 uv = (gl_FragCoord.xy - 0.5 * u_res) / u_res.y;

		    // 电影级“再见太阳系”自适应构图：地球居中微偏左，左侧留出微弱太阳余晖与冰雾晨昏线，右侧留出长距蓝紫丝绸尾焰与远星
		    float R = min(0.355, aspect * 0.215);
		    vec2 center = vec2(-min(aspect, 1.92) * 0.11, 0.0);
		    vec2 sp = (uv - center) / R;
		    float r2 = dot(sp, sp);
		    float r = sqrt(r2);

		    // 支持鼠标拖拽微调 3D 观察角，默认 (0,0) 即原片正侧视构图
		    float cy = cos(u_yaw), sy = sin(u_yaw);
		    float cp = cos(u_pitch), spx = sin(u_pitch);
		    mat3 rotY = mat3(cy, 0.0, sy, 0.0, 1.0, 0.0, -sy, 0.0, cy);
		    mat3 rotX = mat3(1.0, 0.0, 0.0, 0.0, cp, -spx, 0.0, spx, cp);
		    mat3 toLocal = rotX * rotY;

		    vec3 deepIndigo = vec3(0.045, 0.11, 0.44);
		    vec3 royalBlue  = vec3(0.18, 0.42, 1.0);
		    vec3 iceSilk    = vec3(0.86, 0.92, 1.0);
		    vec3 col = vec3(0.0);

		    // ── A. 深空微尘星点 ──
		    vec2 starCell = floor((uv + 2.0) * 76.0);
		    vec2 starUv = fract((uv + 2.0) * 76.0) - 0.5;
		    float sh = hash21(starCell);
		    if (sh > 0.976) {
		      float sd = length(starUv);
		      float twinkle = 0.72 + 0.28 * sin(u_time * 1.5 + sh * 90.0);
		      col += vec3(0.76, 0.84, 1.0) * smoothstep(0.14, 0.01, sd) * (sh - 0.976) * 16.0 * twinkle;
		    }

		    // ── B. 左侧远景渐远太阳微光（极克制暖白-淡紫日晕，绝不污染深黑界面边缘） ──
		    float leftSpace = (center.x - R) - (-aspect * 0.5);
		    if (leftSpace > 0.16) {
		      vec2 sunPos = vec2(-aspect * 0.41, 0.02);
		      vec2 sd = uv - sunPos;
		      float dSun = length(sd);
		      float sAng = atan(sd.y, sd.x);
		      float sRays = 0.78 + 0.22 * sin(sAng * 6.0 + 0.5) * sin(sAng * 11.0 - 0.4);
		      float sunHalo = exp(-dSun * 7.8) * 0.34 * sRays + exp(-dSun * 17.5) * 0.52;
		      float sunCore = exp(-dSun * 46.0) * 0.85;
		      float sunScale = smoothstep(0.16, 0.34, leftSpace);
		      col += (vec3(0.32, 0.30, 0.52) * sunHalo + vec3(1.0, 0.90, 0.86) * sunCore) * sunScale;
		    }

		    // ── C. 向右拖曳的电影级丝绸状蓝紫电离尾焰（包裹地球上下极缘，域扭曲脊状丝绸气流向右优雅收束） ──
		    float wakeStart = smoothstep(-0.18, 0.58, sp.x);
		    float tailX = max(0.0, sp.x - 0.72);
		    float edgeWave = (fbm3(vec3(sp.x * 1.05 - u_time * 0.30, sp.y * 1.75, 1.9)) - 0.5) * 0.42;
		    float halfH = mix(1.06, 0.46, clamp(tailX / 1.95, 0.0, 1.0)) + edgeWave * smoothstep(0.20, 1.15, sp.x);
		    float wrapY = sp.y / max(0.30, halfH);
		    float outMask = smoothstep(0.95, 1.04, r) * wakeStart;

		    // 多尺度域扭曲脊状丝绸纹理（制造“丝缕分明”的剥离大气与等离子流，彻底告别模糊色块与方格点阵）
		    vec2 sCoord = vec2(sp.x * 1.12 - u_time * (0.34 + 0.26 * u_power), wrapY * 3.15);
		    float dw1 = fbm3(vec3(sCoord * 0.72, u_time * 0.11));
		    float dw2 = fbm3(vec3(sCoord * 0.72 + vec2(4.7, 2.3), u_time * 0.11 + 3.1));
		    vec2 wCoord = sCoord + vec2(dw1 - 0.5, dw2 - 0.5) * 2.15;

		    float f1 = fbm3(vec3(wCoord * vec2(0.82, 1.55), u_time * 0.14));
		    float f2 = fbm3(vec3(wCoord * vec2(1.42, 3.20) - vec2(u_time * 0.24, 0.0), 5.3));
		    float f3 = fbm3(vec3(wCoord * vec2(2.15, 5.60) - vec2(u_time * 0.42, 0.0), 9.1));

		    float strand1 = pow(1.0 - abs(f1 * 2.0 - 1.0), 2.3);
		    float strand2 = pow(1.0 - abs(f2 * 2.0 - 1.0), 3.2);
		    float strand3 = pow(1.0 - abs(f3 * 2.0 - 1.0), 4.2);

		    float yAbs = abs(wrapY);
		    float yEnv = smoothstep(1.14, 0.22, yAbs);
		    // 上下包络丝带 + 中央指向远景孤星的主核心气流束
		    float rimRibbons = exp(-pow(yAbs - 0.72, 2.0) * 14.0) * 0.58;
		    float coreRibbon = exp(-yAbs * yAbs * 4.5) * 0.78;
		    float shape = (0.34 + rimRibbons + coreRibbon) * yEnv;

		    float xFade = exp(-tailX * (0.92 - 0.16 * u_power));
		    float limbAura = exp(-max(0.0, r - 1.0) * 4.8) * smoothstep(0.08, 0.88, sp.x);

		    float veilBody = (0.28 + 0.72 * strand1) * shape * xFade * outMask;
		    float silkLines = (strand2 * 0.65 + strand3 * 0.85) * shape * xFade * outMask;

		    col += mix(deepIndigo, royalBlue, 0.58) * (veilBody * (1.05 + 0.34 * u_power) + limbAura * 0.72);
		    col += mix(royalBlue, iceSilk, 0.68) * silkLines * (0.95 + 0.42 * u_power);

		    // 地球右缘向外疾射的极细密集推进发动机微束（与球面右侧弧带无缝衔接）
		    float rightRimJets = smoothstep(0.45, 0.96, sp.x) * smoothstep(0.95, 1.02, r) * exp(-max(0.0, r - 1.0) * 11.5);
		    float jetHairs = pow(1.0 - abs(fbm3(vec3(sp.x * 4.5 - u_time * 1.1, sp.y * 28.0, 2.4)) * 2.0 - 1.0), 2.8);
		    col += mix(royalBlue, iceSilk, 0.52) * rightRimJets * (0.35 + 1.15 * jetHairs) * (0.85 + 0.35 * u_power);

		    // ── D. 地球左前缘激波冰雾与细碎雪粒飞溅（复刻原片左侧日照冰盖边缘的白雾微粒） ──
		    float bowMask = smoothstep(-0.56, -0.92, sp.x) * exp(-sp.y * sp.y * 5.0)
		                  * smoothstep(0.95, 1.01, r) * exp(-max(0.0, r - 0.99) * 10.5);
		    float bowMist = fbm3(vec3(sp * 7.5 + vec2(u_time * 0.22, 0.0), 2.1));
		    float bowSpark = pow(noise3(vec3(sp * 44.0 + vec2(u_time * 0.38, 0.0), 1.4)), 4.6);
		    col += vec3(0.86, 0.88, 1.0) * bowMask * (bowMist * 0.75 + bowSpark * 2.2);

		    // ── E. 写实 3D 流浪地球主体（深邃宝蓝海洋 + 低调褐灰写实大陆 + 左鼻白雪云盖 + 中央闪烁冰云带 + 右侧炽亮弧形行星发动机火炬阵） ──
		    if (r2 < 1.0) {
		      float z = sqrt(1.0 - r2);
		      vec3 N = vec3(sp.x, sp.y, z);
		      vec3 p = toLocal * N;

		      // 1. 写实大陆与深海分布（上下两极/高纬偏陆、中纬深海通道，高度还原原片南北棕灰大陆与深蓝大洋构图）
		      float cWarp = fbm3(p * 3.1 + vec3(1.8, -0.7, 1.2));
		      float elev = fbm3(p * 2.25 + vec3(cWarp * 0.85, -cWarp * 0.55, 0.35));
		      // 轻微引导北亚与南澳大洲落位，同时保留自然海岸线碎裂细节
		      float northBias = smoothstep(0.32, 0.78, p.y) * smoothstep(-0.35, 0.35, p.x + 0.15) * 0.14;
		      float southBias = smoothstep(-0.36, -0.76, p.y) * smoothstep(0.45, -0.25, abs(p.x - 0.04)) * 0.16;
		      float landMask = smoothstep(0.50, 0.555, elev + northBias + southBias);
		      float relief = fbm3(p * 8.4 + vec3(4.1, 2.3, -1.7));

		      vec3 oceanCol = mix(vec3(0.020, 0.052, 0.24), vec3(0.065, 0.150, 0.45), fbm3(p * 3.6));
		      vec3 landCol  = mix(vec3(0.14, 0.11, 0.13), vec3(0.31, 0.24, 0.22), relief);
		      // 寒冷冰冻期地表自带大气瑞利散射深蓝罩层，还原原片深邃冷峻质感而非亮黄土块
		      landCol = mix(landCol, vec3(0.16, 0.24, 0.46), 0.26 + smoothstep(0.55, 0.88, abs(p.y)) * 0.34);
		      vec3 surface = mix(oceanCol, landCol, landMask);

		      // 2. 左侧渐远太阳光照 + 球体深邃暗部 + 右侧万台引擎宝蓝反光
		      vec3 sunDir = normalize(vec3(-0.88, 0.04, 0.47));
		      float sunDiff = smoothstep(-0.42, 0.86, dot(N, sunDir));
		      float engineGlowSide = smoothstep(-0.08, 0.78, N.x);
		      vec3 litEarth = surface * (0.24 + 0.86 * sunDiff)
		                    + surface * vec3(0.18, 0.42, 1.0) * engineGlowSide * 0.68;

		      // 海洋微弱日照镜面反光
		      vec3 halfV = normalize(sunDir + vec3(0.0, 0.0, 1.0));
		      float spec = pow(max(0.0, dot(N, halfV)), 22.0) * (1.0 - landMask) * sunDiff * 0.24;
		      litEarth += vec3(0.68, 0.76, 1.0) * spec;

		      // 暗面大陆微弱暖琥珀地下城灯光星簇（原片右侧暗部隐约可见的暖色星点）
		      float cityNoise = pow(noise3(p * 34.0 + vec3(2.4, 5.1, 1.3)), 5.8);
		      float cityMask = landMask * smoothstep(0.02, 0.52, p.x) * smoothstep(0.52, -0.05, abs(p.y));
		      litEarth += vec3(1.0, 0.66, 0.32) * cityNoise * cityMask * 2.1;

		      // 3. 左侧迎风冰封白云盖 + 横贯中纬的闪烁白霜冰云旋涡带（精准还原原片正面大片银白冰雾细节）
		      vec3 clP = p * 3.8 + vec3(u_time * 0.022, 0.0, 0.0);
		      float clWarp = fbm3(clP * 1.45);
		      float clouds = fbm3(clP + vec3(clWarp * 0.9, -clWarp * 0.6, 0.4));
		      // 左侧鼻端厚重日照白云冰盖（原片最左侧明显的大团雪白冰云盖）
		      float bowCap = smoothstep(-0.46, -0.78, p.x) * exp(-p.y * p.y * 5.6) * smoothstep(0.22, 0.58, clouds);
		      // 中央横贯银白细碎冰雾云带
		      float eqSwirl = exp(-p.y * p.y * 6.4) * smoothstep(0.36, -0.58, p.x);
		      float cloudWisps = smoothstep(0.46, 0.78, clouds) * (0.24 + 0.76 * eqSwirl);
		      float frostGlitter = pow(noise3(p * 48.0 + vec3(u_time * 0.05, 0.0, 0.0)), 4.4) * eqSwirl * smoothstep(0.30, 0.64, clouds);

		      vec3 cloudCol = mix(vec3(0.48, 0.58, 0.86), vec3(0.96, 0.96, 1.0), 0.40 + 0.60 * sunDiff);
		      litEarth = mix(litEarth, cloudCol, clamp(bowCap * 0.96 + cloudWisps * 0.62, 0.0, 0.96));
		      litEarth += vec3(0.94, 0.95, 1.0) * frostGlitter * (1.42 + 0.55 * sunDiff);

		      // 4. 规律精密的赤道转向发动机双环（位于分界经线）+ 仅分布于右后推进半球陆地的万座推进发动机群（前半球严格零引擎）
		      vec3 ringN = normalize(vec3(0.935, 0.0, -0.355));
		      vec3 ringU = normalize(vec3(0.355, 0.0, 0.935));
		      vec3 ringV = vec3(0.0, 1.0, 0.0);
		      vec3 steering = evalSteeringRing(p, ringN, ringU, ringV, 52.0, 0.0, 0.0, 1.0, u_time, u_power)
		                    + evalSteeringRing(p, ringN, ringU, ringV, 52.0, 0.036, 0.5, 0.44, u_time, u_power);
		      vec3 rearThrusters = evalRearPropulsionEngines(p, ringN, landMask, u_time, u_power);
		      float beltBaseGlow = exp(-pow(dot(p, ringN) - 0.012, 2.0) * 190.0) * (0.05 + 0.04 * u_power);
		      litEarth += steering + rearThrusters + vec3(0.16, 0.46, 1.0) * beltBaseGlow;

		      // 5. 右缘千座推进发动机细密光束与贴面电离剥离气流（球面右边缘至外拖尾的无缝过渡）
		      float limbEngBand = smoothstep(0.56, 0.92, p.x);
		      float limbStreaks = pow(1.0 - abs(fbm3(vec3(p.x * 5.2 - u_time * 0.85, p.y * 28.0, p.z * 6.0)) * 2.0 - 1.0), 2.8);
		      litEarth += mix(royalBlue, iceSilk, 0.55) * limbEngBand * (0.22 + 0.95 * limbStreaks) * (0.72 + 0.35 * u_power);

		      // 6. 电影级双侧菲涅尔大气边缘光：左侧锐利银白紫日照月牙边 + 右侧炽亮电光蓝推进大气层
		      float fresnel = 1.0 - z;
		      float leftRim = pow(fresnel, 3.2) * smoothstep(-0.18, 0.72, -N.x);
		      float rightRim = pow(fresnel, 2.15) * smoothstep(0.02, 0.84, N.x);
		      float polarRim = pow(fresnel, 2.8) * smoothstep(0.45, 0.98, abs(N.y)) * smoothstep(-0.35, 0.45, N.x);
		      litEarth += vec3(0.92, 0.93, 1.0) * leftRim * 1.42;
		      litEarth += mix(royalBlue, iceSilk, 0.44) * (rightRim * (1.28 + 0.34 * u_power) + polarRim * 0.85);

		      float edgeAA = smoothstep(1.0, 0.972, r);
		      col = mix(col, litEarth, edgeAA);
		    }

		    // ── G. 电影级柔和色调映射 + 宽椭圆软渐隐（深色深空发光 / 浅色航天蓝图透明融合，彻底零纯黑框） ──
		    float fadeMode = 1.0 - clamp(u_mode, 0.0, 1.0);
		    vec2 edgeUv = gl_FragCoord.xy / u_res;
		    float radDist = length((edgeUv - vec2(0.50, 0.50)) * vec2(1.94, 1.98));
		    float vig = 1.0 - smoothstep(0.72, 1.0, radDist);

		    if (u_light > 0.5) {
		      // 浅灰日间模式：直接透明融入浅色侧栏，蓝图钴蓝丝绸尾焰 + 立体写实地球 + 极细冰蓝左缘轮廓（零黑框）
		      float wakeRaw = veilBody * (0.98 + 0.30 * u_power)
		                    + silkLines * (1.08 + 0.38 * u_power)
		                    + limbAura * 0.54
		                    + rightRimJets * (0.34 + 1.12 * jetHairs) * 0.88;
		      float bowRaw = bowMask * (bowMist * 0.50 + bowSpark * 1.15);
		      float orbShadow = exp(-max(0.0, r - 0.985) * 15.0) * smoothstep(0.95, 1.02, r) * 0.32;

		      vec3 wakeCol = mix(vec3(0.20, 0.48, 0.86), vec3(0.05, 0.24, 0.62), clamp(silkLines * 0.85 + limbAura * 0.55, 0.0, 1.0));
		      wakeCol = mix(wakeCol, vec3(0.28, 0.62, 0.96), clamp(rightRimJets * jetHairs * 0.85, 0.0, 0.65));
		      float wakeA = clamp(wakeRaw * 0.72 + bowRaw * 0.48 + orbShadow, 0.0, 0.92);
		      vec3 outBgCol = mix(wakeCol, vec3(0.10, 0.28, 0.56), clamp(orbShadow * 2.2, 0.0, 0.72));

		      float planetA = 0.0;
		      vec3 planetCol = vec3(0.0);
		      if (r2 < 1.0) {
		        float z = sqrt(1.0 - r2);
		        vec3 N = vec3(sp.x, sp.y, z);
		        vec3 p = toLocal * N;

		        float cWarp = fbm3(p * 3.1 + vec3(1.8, -0.7, 1.2));
		        float elev = fbm3(p * 2.25 + vec3(cWarp * 0.85, -cWarp * 0.55, 0.35));
		        float northBias = smoothstep(0.32, 0.78, p.y) * smoothstep(-0.35, 0.35, p.x + 0.15) * 0.14;
		        float southBias = smoothstep(-0.36, -0.76, p.y) * smoothstep(0.45, -0.25, abs(p.x - 0.04)) * 0.16;
		        float landMask = smoothstep(0.50, 0.555, elev + northBias + southBias);
		        float relief = fbm3(p * 8.4 + vec3(4.1, 2.3, -1.7));

		        vec3 oceanCol = mix(vec3(0.045, 0.14, 0.42), vec3(0.11, 0.29, 0.68), fbm3(p * 3.6));
		        vec3 landCol  = mix(vec3(0.20, 0.22, 0.29), vec3(0.38, 0.34, 0.35), relief);
		        landCol = mix(landCol, vec3(0.22, 0.34, 0.58), 0.28 + smoothstep(0.55, 0.88, abs(p.y)) * 0.30);
		        vec3 surface = mix(oceanCol, landCol, landMask);

		        vec3 sunDir = normalize(vec3(-0.88, 0.04, 0.47));
		        float sunDiff = smoothstep(-0.42, 0.86, dot(N, sunDir));
		        float engineGlowSide = smoothstep(-0.08, 0.78, N.x);
		        vec3 litDay = surface * (0.36 + 0.82 * sunDiff)
		                    + surface * vec3(0.16, 0.42, 0.96) * engineGlowSide * 0.58;

		        vec3 halfV = normalize(sunDir + vec3(0.0, 0.0, 1.0));
		        float spec = pow(max(0.0, dot(N, halfV)), 22.0) * (1.0 - landMask) * sunDiff * 0.22;
		        litDay += vec3(0.72, 0.84, 1.0) * spec;

		        float cityNoise = pow(noise3(p * 34.0 + vec3(2.4, 5.1, 1.3)), 5.8);
		        float cityMask = landMask * smoothstep(0.02, 0.52, p.x) * smoothstep(0.52, -0.05, abs(p.y));
		        litDay += vec3(1.0, 0.68, 0.34) * cityNoise * cityMask * 1.75;

		        vec3 clP = p * 3.8 + vec3(u_time * 0.022, 0.0, 0.0);
		        float clWarp = fbm3(clP * 1.45);
		        float clouds = fbm3(clP + vec3(clWarp * 0.9, -clWarp * 0.6, 0.4));
		        float bowCap = smoothstep(-0.46, -0.78, p.x) * exp(-p.y * p.y * 5.6) * smoothstep(0.22, 0.58, clouds);
		        float eqSwirl = exp(-p.y * p.y * 6.4) * smoothstep(0.36, -0.58, p.x);
		        float cloudWisps = smoothstep(0.46, 0.78, clouds) * (0.24 + 0.76 * eqSwirl);
		        float frostGlitter = pow(noise3(p * 48.0 + vec3(u_time * 0.05, 0.0, 0.0)), 4.4) * eqSwirl * smoothstep(0.30, 0.64, clouds);

		        vec3 cloudCol = mix(vec3(0.56, 0.68, 0.90), vec3(0.95, 0.97, 1.0), 0.38 + 0.62 * sunDiff);
		        litDay = mix(litDay, cloudCol, clamp(bowCap * 0.88 + cloudWisps * 0.58, 0.0, 0.90));
		        litDay += vec3(0.92, 0.96, 1.0) * frostGlitter * 1.10;

		        vec3 ringN = normalize(vec3(0.935, 0.0, -0.355));
		        vec3 ringU = normalize(vec3(0.355, 0.0, 0.935));
		        vec3 ringV = vec3(0.0, 1.0, 0.0);
		        vec3 steering = evalSteeringRing(p, ringN, ringU, ringV, 52.0, 0.0, 0.0, 0.92, u_time, u_power)
		                      + evalSteeringRing(p, ringN, ringU, ringV, 52.0, 0.036, 0.5, 0.40, u_time, u_power);
		        vec3 rearThrusters = evalRearPropulsionEngines(p, ringN, landMask, u_time, u_power) * 0.96;
		        litDay += steering + rearThrusters;

		        float limbEngBand = smoothstep(0.56, 0.92, p.x);
		        float limbStreaks = pow(1.0 - abs(fbm3(vec3(p.x * 5.2 - u_time * 0.85, p.y * 28.0, p.z * 6.0)) * 2.0 - 1.0), 2.8);
		        litDay += mix(royalBlue, iceSilk, 0.45) * limbEngBand * (0.20 + 0.82 * limbStreaks) * (0.70 + 0.30 * u_power);

		        // 浅色底最外缘压一圈极细钴蓝大气边界，让左侧雪白云盖与浅灰背景利落分层
		        float fresnel = 1.0 - z;
		        float outerEdge = smoothstep(0.76, 0.985, r);
		        litDay = mix(litDay, vec3(0.10, 0.32, 0.68), outerEdge * 0.52);
		        float rightRim = pow(fresnel, 2.4) * smoothstep(0.08, 0.86, N.x);
		        litDay += vec3(0.24, 0.58, 1.0) * rightRim * 0.85;

		        planetCol = vec3(1.0) - exp(-litDay * 1.24);
		        planetA = smoothstep(1.0, 0.965, r);
		      }

		      float combinedA = (planetA + wakeA * (1.0 - planetA)) * vig * fadeMode;
		      vec3 combinedRgb = (planetCol * planetA + outBgCol * wakeA * (1.0 - planetA)) / max(0.0001, planetA + wakeA * (1.0 - planetA));
		      gl_FragColor = vec4(combinedRgb * combinedA, combinedA);
		      return;
		    }

		    col *= fadeMode;
		    col = vec3(1.0) - exp(-col * 1.16);
		    col *= vig;
		    float alpha = clamp(max(col.r, max(col.g, col.b)) * 1.75, 0.0, 1.0);
		    gl_FragColor = vec4(col, alpha);
		  }
		`

		// 实时 32,000 GPU 3D 纯粒子构成流浪地球着色器（零底图作弊：22,600 颗斐波那契球面地形/大洋/云层/远星实体粒子 + 9,400 颗引擎火炬与 16 股编织丝绸彗尾发光粒子）
		const UEG_OPS_PT_VERT_SRC = `
		  precision highp float;
		  attribute vec4 a_p0;
		  attribute vec4 a_p1;
		  attribute vec3 a_col;
		  uniform vec2 u_res;
		  uniform float u_dpr;
		  uniform float u_time;
		  uniform float u_power;
		  uniform float u_yaw;
		  uniform float u_pitch;
		  uniform float u_mode;
		  uniform float u_light;
		  varying vec3 v_col;
		  varying float v_alpha;
		  varying float v_sharp;

		  void main() {
		    float aspect = u_res.x / max(u_res.y, 1.0);
		    float R = min(0.355, aspect * 0.215);
		    vec2 center = vec2(-min(aspect, 1.92) * 0.11, 0.0);

		    // 与写实着色器 toLocal = rotX * rotY 精确互逆的世界变换：rotY(-u_yaw) * rotX(-u_pitch)
		    float cy = cos(-u_yaw), sy = sin(-u_yaw);
		    float cp = cos(-u_pitch), spx = sin(-u_pitch);
		    mat3 invY = mat3(cy, 0.0, sy, 0.0, 1.0, 0.0, -sy, 0.0, cy);
		    mat3 invX = mat3(1.0, 0.0, 0.0, 0.0, cp, -spx, 0.0, spx, cp);
		    mat3 toWorld = invY * invX;

		    float kind = a_p1.x;
		    float seed = a_p1.y;
		    float baseSz = a_p1.z;
		    float flag = a_p1.w;

		    // 模式切换时的 3D 星尘旋涡变形波
		    float morphWave = sin(clamp(u_mode, 0.0, 1.0) * 3.14159265);
		    float twinkle = 0.80 + 0.20 * sin(u_time * (2.0 + seed * 3.8) + seed * 58.0);
		    vec3 col = a_col;
		    vec3 w = vec3(0.0);
		    float alpha = 0.0;
		    float ptSize = baseSz;
		    float sharp = 0.0;

		    if (kind < 0.5) {
		      // 0: 纯粒子构成的实体 3D 地球（22,000 颗斐波那契致密地形/海洋/冰云/城市粒子，带真实 3D 光照与背面剔除）
		      vec3 pLoc = a_p0.xyz;
		      if (flag > 0.5) {
		        // 浮层冰云极缓慢漂移
		        float spin = u_time * 0.024;
		        float cs = cos(spin), ss = sin(spin);
		        pLoc = vec3(pLoc.x * cs + pLoc.z * ss, pLoc.y, -pLoc.x * ss + pLoc.z * cs);
		      }
		      vec3 rotN = toWorld * pLoc;
		      vec3 rotP = rotN * a_p0.w;
		      vec3 swirlDir = normalize(vec3(-rotP.z, (seed - 0.5) * 0.7, rotP.x) + vec3(0.001));
		      w = rotP + (swirlDir * 0.24 + rotN * (0.09 + 0.14 * seed)) * morphWave;

		      // 实体粒子星球：背面半球自然遮挡，避免前后杂乱叠成空壳网格
		      float frontVis = smoothstep(-0.08, 0.10, rotN.z);
		      if (frontVis <= 0.005) {
		        gl_Position = vec4(2.0, 2.0, 1.0, 1.0);
		        gl_PointSize = 0.0;
		        v_col = vec3(0.0);
		        v_alpha = 0.0;
		        v_sharp = 1.0;
		        return;
		      }

		      // 与写实模式同源的电影级 3D 球面光影：左侧远日漫反射 + 锐利左缘月牙边 + 右缘电光蓝反光
		      vec3 sunDir = normalize(vec3(-0.88, 0.04, 0.47));
		      float sunDiff = smoothstep(-0.42, 0.86, dot(rotN, sunDir));
		      float engSide = smoothstep(-0.06, 0.80, rotN.x);
		      float fresnel = pow(1.0 - clamp(rotN.z, 0.0, 1.0), 2.5);
		      float leftRim = fresnel * smoothstep(-0.15, 0.72, -rotN.x);
		      float rightRim = fresnel * smoothstep(0.05, 0.85, rotN.x);

		      // 区分普通地表粒子与自发光暖金城市粒子（flag < -0.5 代表夜间地下城暖金微粒）
		      if (flag < -0.5) {
		        col = u_light > 0.5 ? vec3(0.84, 0.46, 0.10) : a_col * (0.72 + 0.28 * twinkle);
		        alpha = frontVis * 0.86;
		      } else if (u_light > 0.5) {
		        // 浅灰模式：加深钴蓝大洋与轮廓边缘墨度，让 22,600 颗粒子在浅底上立体清晰、不融白
		        vec3 dayBase = a_col * vec3(0.62, 0.72, 0.88);
		        col = dayBase * (0.42 + 0.78 * sunDiff) + vec3(0.08, 0.30, 0.72) * engSide * 0.36;
		        col = mix(col, vec3(0.06, 0.24, 0.58), fresnel * 0.74);
		        col = mix(col, vec3(0.14, 0.42, 0.82), rightRim * 0.55);
		        alpha = frontVis * (0.86 + 0.14 * twinkle);
		      } else {
		        col = a_col * (0.30 + 0.92 * sunDiff) + a_col * vec3(0.20, 0.46, 1.0) * engSide * 0.64;
		        col += vec3(0.94, 0.95, 1.0) * leftRim * 1.15;
		        col += vec3(0.30, 0.64, 1.0) * rightRim * (1.05 + 0.30 * u_power);
		        alpha = frontVis * (0.78 + 0.22 * twinkle);
		      }
		      ptSize = baseSz * (0.88 + 0.20 * clamp(rotN.z, 0.0, 1.0) + 0.18 * fresnel) * (u_light > 0.5 ? 1.08 : 1.0);
		      sharp = 1.0;
		    } else if (kind < 2.5) {
		      // 2: 右侧弧形行星发动机群火炬粒子与短尾喷焰（细锐针尖星芒，背面被地球实体精确遮挡）
		      vec3 baseP = a_p0.xyz;
		      float spPhase = a_p0.w;
		      float isSpark = step(0.001, spPhase);
		      vec3 pLoc = baseP;
		      float lifeFade = 1.0;
		      if (isSpark > 0.5) {
		        float life = fract(spPhase + u_time * (0.58 + 0.42 * seed) * (0.78 + 0.44 * u_power));
		        vec3 jetDir = normalize(vec3(0.90, (seed - 0.5) * 0.24, -0.20 + (fract(seed * 7.3) - 0.5) * 0.28));
		        pLoc = baseP + jetDir * (life * (0.18 + 0.14 * u_power));
		        lifeFade = smoothstep(0.0, 0.10, life) * smoothstep(1.0, 0.15, life);
		        col = u_light > 0.5
		          ? mix(vec3(0.05, 0.30, 0.78), vec3(0.18, 0.52, 0.92), life)
		          : mix(vec3(1.0, 0.99, 1.0), vec3(0.24, 0.62, 1.0), life);
		        ptSize = baseSz * (1.0 - 0.40 * life);
		      } else {
		        col = u_light > 0.5
		          ? mix(vec3(0.06, 0.28, 0.74), vec3(0.22, 0.58, 0.98), 0.45 + 0.55 * twinkle)
		          : mix(vec3(0.35, 0.74, 1.0), vec3(1.0, 0.99, 1.0), 0.50 + 0.50 * twinkle);
		        ptSize = baseSz * (0.90 + 0.26 * u_power);
		      }
		      w = toWorld * pLoc;
		      w += normalize(w + vec3(0.001)) * morphWave * 0.18;
		      float frontVis = smoothstep(-0.08, 0.12, w.z);
		      alpha = frontVis * lifeFade * (0.72 + 0.34 * u_power) * (0.78 + 0.22 * twinkle);
		    } else if (kind < 3.5) {
		      // 3: 16 股编织 3D 丝绸流线粒子彗尾（7,200 颗，从地球南北极与右缘流向右方，经过地球背面时自动遮挡）
		      float spawnY = a_p0.x;
		      float spawnZ = a_p0.y;
		      float phase0 = a_p0.z;
		      float ribId  = a_p0.w;

		      float speed = (0.14 + 0.15 * seed) * (0.78 + 0.48 * u_power);
		      float life = fract(phase0 + u_time * speed);

		      float rYZ2 = spawnY * spawnY + spawnZ * spawnZ;
		      float spawnX = sqrt(max(0.0, 1.02 - min(1.01, rYZ2))) * (0.28 + 0.72 * fract(seed * 13.7));
		      float xPos = mix(spawnX, 2.74, pow(life, 1.06));

		      float taper = mix(1.05, 0.36, smoothstep(0.04, 0.96, life));
		      float ribPhase = ribId * 6.2831853;
		      float waveY = sin(xPos * 2.45 - u_time * 1.45 + ribPhase) * 0.15 * smoothstep(0.0, 0.42, life)
		                  + sin(xPos * 5.0 - u_time * 2.30 + ribPhase * 2.3) * 0.05 * life
		                  + (seed - 0.5) * 0.075 * life;
		      float waveZ = cos(xPos * 2.05 - u_time * 1.22 + ribPhase) * 0.18 * smoothstep(0.0, 0.50, life);
		      vec3 tailLoc = vec3(xPos, spawnY * taper + waveY, spawnZ * taper + waveZ);
		      tailLoc.x += morphWave * (0.26 + 0.22 * seed);
		      w = toWorld * tailLoc;

		      // 落在地球背面投影区内的尾流粒子被实体粒子地球自然遮挡
		      float behindPlanet = step(length(w.xy), 0.985) * smoothstep(0.06, -0.10, w.z);
		      float lifeEnv = smoothstep(0.0, 0.08, life) * smoothstep(1.0, 0.55, life);
		      if (u_light > 0.5) {
		        col = mix(vec3(0.06, 0.28, 0.70), vec3(0.22, 0.52, 0.90), smoothstep(0.08, 0.74, life));
		        if (flag > 0.5) col = mix(col, vec3(0.04, 0.20, 0.56), 0.45);
		        alpha = (1.0 - behindPlanet) * lifeEnv * (0.34 + 0.42 * twinkle) * (0.86 + 0.26 * u_power);
		      } else {
		        col = mix(vec3(0.88, 0.94, 1.0), vec3(0.18, 0.44, 1.0), smoothstep(0.08, 0.68, life));
		        if (flag > 0.5) col = mix(col, vec3(0.96, 0.98, 1.0), 0.52);
		        alpha = (1.0 - behindPlanet) * lifeEnv * (0.26 + 0.42 * twinkle) * (0.84 + 0.30 * u_power);
		      }
		      ptSize = baseSz * (1.10 - 0.36 * life);
		    } else {
		      // 4: 左鼻激波冰霜飞溅微尘 + 深空星尘
		      vec3 pLoc = a_p0.xyz;
		      float phase0 = a_p0.w;
		      if (flag > 0.5) {
		        float life = fract(phase0 + u_time * (0.22 + 0.18 * seed));
		        pLoc.x -= life * 0.25;
		        pLoc.y += (seed - 0.5) * life * 0.16;
		        w = toWorld * pLoc;
		        float behindPlanet = step(length(w.xy), 0.985) * smoothstep(0.06, -0.10, w.z);
		        if (u_light > 0.5) col = vec3(0.14, 0.40, 0.78);
		        alpha = (1.0 - behindPlanet) * smoothstep(0.0, 0.18, life) * smoothstep(1.0, 0.22, life) * (u_light > 0.5 ? 0.52 : 0.72) * twinkle;
		      } else {
		        w = pLoc;
		        w.y += sin(u_time * 0.4 + seed * 30.0) * 0.014;
		        alpha = u_light > 0.5 ? 0.0 : (0.28 + 0.44 * twinkle);
		      }
		      ptSize = baseSz;
		    }

		    // 温和 3D 透视投影（与写实着色器 1:1 对齐）+ 硬件 Z 深度（前近后远）
		    float persp = 4.4 / max(1.6, 4.4 - w.z * 0.78);
		    vec2 uvPos = center + w.xy * R * persp;
		    vec2 ndc = vec2(uvPos.x / (0.5 * aspect), uvPos.y * 2.0);
		    float zNdc = clamp(-w.z * 0.22, -0.94, 0.94);

		    float edgeVig = 1.0 - smoothstep(0.76, 1.0, length(ndc * vec2(0.97, 0.99)));
		    float finalAlpha = alpha * edgeVig * smoothstep(0.0, 0.78, u_mode);

		    gl_Position = vec4(ndc, zNdc, 1.0);
		    gl_PointSize = clamp(ptSize * u_dpr * persp * (0.92 + 0.16 * u_mode), 1.0, 7.5);
		    v_col = col;
		    v_alpha = clamp(finalAlpha, 0.0, 1.0);
		    v_sharp = sharp;
		  }
		`

		const UEG_OPS_PT_FRAG_SRC = `
		  precision highp float;
		  uniform float u_light;
		  varying vec3 v_col;
		  varying float v_alpha;
		  varying float v_sharp;
		  void main() {
		    vec2 c = gl_PointCoord - vec2(0.5);
		    float d2 = dot(c, c) * 4.0;
		    if (d2 > 1.0) discard;
		    if (v_sharp > 0.5) {
		      // 实体微粒：锐利微圆颗粒核心 + 柔滑反走样边缘，清晰看出整个地球由致密立体微粒组成
		      float disc = smoothstep(1.0, 0.22, d2);
		      float a = clamp(disc * v_alpha, 0.0, 1.0);
		      gl_FragColor = vec4(v_col * a, a);
		    } else if (u_light > 0.5) {
		      // 浅色日间模式：使用预乘 Alpha 蓝图墨迹粒子，告别加法混合在白底上的发白消失
		      float core = exp(-d2 * 6.2);
		      float halo = pow(1.0 - d2, 2.2) * 0.46;
		      float a = clamp((core + halo) * v_alpha, 0.0, 0.92);
		      gl_FragColor = vec4(v_col * a, a);
		    } else {
		      // 发光等离子与星绸微粒：针尖炽核 + 丝滑高斯散景微晕
		      float core = exp(-d2 * 8.4);
		      float halo = pow(1.0 - d2, 2.6) * 0.42;
		      float inten = (core + halo) * v_alpha;
		      vec3 rgb = v_col * inten;
		      float a = clamp(max(rgb.r, max(rgb.g, rgb.b)) * 1.35, 0.0, 1.0);
		      gl_FragColor = vec4(rgb, a);
		    }
		  }
		`

		// 一次性生成 32,000 颗 3D GPU 粒子数据（前 22,600 颗斐波那契致密实体地球+远星粒子，后 9,400 颗发光引擎火炬+16股丝绸彗尾粒子；11 floats/pt）
		function buildUegOpsParticleData() {
		  const TOTAL = 32000
		  const STRIDE = 11
		  const out = new Float32Array(TOTAL * STRIDE)
		  let cursor = 0
		  let rngState = 0x550C2075
		  const rand = () => {
		    rngState = (rngState + 0x6D2B79F5) | 0
		    let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState)
		    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
		    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
		  }

		  const fract = (x) => x - Math.floor(x)
		  const hash3 = (x, y, z) => {
		    let px = fract(x * 0.1031)
		    let py = fract(y * 0.1031)
		    let pz = fract(z * 0.1031)
		    const d = px * (py + 33.33) + py * (pz + 33.33) + pz * (px + 33.33)
		    px += d; py += d; pz += d
		    return fract((px + py) * pz)
		  }
		  const noise3 = (x, y, z) => {
		    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z)
		    let fx = x - ix, fy = y - iy, fz = z - iz
		    fx = fx * fx * (3 - 2 * fx)
		    fy = fy * fy * (3 - 2 * fy)
		    fz = fz * fz * (3 - 2 * fz)
		    const n000 = hash3(ix, iy, iz), n100 = hash3(ix + 1, iy, iz)
		    const n010 = hash3(ix, iy + 1, iz), n110 = hash3(ix + 1, iy + 1, iz)
		    const n001 = hash3(ix, iy, iz + 1), n101 = hash3(ix + 1, iy, iz + 1)
		    const n011 = hash3(ix, iy + 1, iz + 1), n111 = hash3(ix + 1, iy + 1, iz + 1)
		    const nx00 = n000 + (n100 - n000) * fx
		    const nx10 = n010 + (n110 - n010) * fx
		    const nx01 = n001 + (n101 - n001) * fx
		    const nx11 = n011 + (n111 - n011) * fx
		    const nxy0 = nx00 + (nx10 - nx00) * fy
		    const nxy1 = nx01 + (nx11 - nx01) * fy
		    return nxy0 + (nxy1 - nxy0) * fz
		  }
		  const fbm3 = (x, y, z) => {
		    let v = 0, a = 0.52
		    let px = x, py = y, pz = z
		    for (let i = 0; i < 4; i += 1) {
		      v += a * noise3(px, py, pz)
		      px = px * 2.03 + 13.7
		      py = py * 2.03 + 7.1
		      pz = pz * 2.03 + 19.3
		      a *= 0.5
		    }
		    return v
		  }
		  const smoothstep = (e0, e1, x) => {
		    const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)))
		    return t * t * (3 - 2 * t)
		  }
		  const mix = (a, b, t) => a + (b - a) * t
		  const pushPt = (p0x, p0y, p0z, p0w, kind, seed, size, flag, r, g, b) => {
		    if (cursor >= TOTAL) return
		    const o = cursor * STRIDE
		    out[o] = p0x; out[o + 1] = p0y; out[o + 2] = p0z; out[o + 3] = p0w
		    out[o + 4] = kind; out[o + 5] = seed; out[o + 6] = size; out[o + 7] = flag
		    out[o + 8] = r; out[o + 9] = g; out[o + 10] = b
		    cursor += 1
		  }

		  // ═══ PASS 2A：实体纯粒子地球（22,000 颗斐波那契均布微粒） ═══
		  const EARTH_N = 22000
		  const GOLDEN = Math.PI * (3 - Math.sqrt(5))
		  for (let i = 0; i < EARTH_N; i += 1) {
		    const y0 = 1 - ((i + 0.5) / EARTH_N) * 2
		    const radXZ = Math.sqrt(Math.max(0, 1 - y0 * y0))
		    const phi = GOLDEN * i
		    // 极细微有机抖动打破机械网格感，同时保持整球 100% 均匀致密无空洞
		    let x = Math.cos(phi) * radXZ + (rand() - 0.5) * 0.008
		    let y = y0 + (rand() - 0.5) * 0.008
		    let z = Math.sin(phi) * radXZ + (rand() - 0.5) * 0.008
		    const invL = 1 / Math.hypot(x, y, z)
		    x *= invL; y *= invL; z *= invL

		    // 精确复刻写实版“再见太阳系”地表：大洋、南北大陆浮雕、左鼻雪白云盖、中纬冰云、暗面暖金城市
		    const cw = fbm3(x * 3.1 + 1.8, y * 3.1 - 0.7, z * 3.1 + 1.2)
		    const elev = fbm3(x * 2.25 + cw * 0.85, y * 2.25 - cw * 0.55, z * 2.25 + 0.35)
		    const nb = smoothstep(0.32, 0.78, y) * smoothstep(-0.35, 0.35, x + 0.15) * 0.14
		    const sb = smoothstep(-0.36, -0.76, y) * smoothstep(0.45, -0.25, Math.abs(x - 0.04)) * 0.16
		    const land = smoothstep(0.495, 0.55, elev + nb + sb)
		    const relief = fbm3(x * 8.4 + 4.1, y * 8.4 + 2.3, z * 8.4 - 1.7)
		    const oceanVar = fbm3(x * 3.6, y * 3.6, z * 3.6)

		    // 海洋粒子与大陆粒子真实配色
		    const ocR = mix(0.06, 0.15, oceanVar)
		    const ocG = mix(0.15, 0.32, oceanVar)
		    const ocB = mix(0.48, 0.78, oceanVar)
		    const coldMix = 0.24 + smoothstep(0.55, 0.88, Math.abs(y)) * 0.34
		    const lnR = mix(mix(0.28, 0.56, relief), 0.32, coldMix)
		    const lnG = mix(mix(0.23, 0.45, relief), 0.42, coldMix)
		    const lnB = mix(mix(0.25, 0.42, relief), 0.66, coldMix)

		    let rCol = mix(ocR, lnR, land)
		    let gCol = mix(ocG, lnG, land)
		    let bCol = mix(ocB, lnB, land)
		    let shellR = 1.0 + land * (0.012 + relief * 0.018)
		    let flag = 0.0
		    let sz = land > 0.5 ? (1.10 + rand() * 0.52) : (0.95 + rand() * 0.42)

		    // 左侧雪白冰封云盖 & 中纬冰霜旋云（抬升粒子半径形成立体云粒子层）
		    const clW = fbm3(x * 5.2, y * 5.2, z * 5.2)
		    const clouds = fbm3(x * 3.8 + clW * 0.9, y * 3.8 - clW * 0.6, z * 3.8 + 0.4)
		    const bowCap = smoothstep(-0.46, -0.80, x) * Math.exp(-y * y * 5.2) * smoothstep(0.24, 0.60, clouds)
		    const eqSwirl = Math.exp(-y * y * 6.0) * smoothstep(0.36, -0.58, x) * smoothstep(0.48, 0.76, clouds)
		    const cloudAmt = Math.min(1, bowCap * 1.05 + eqSwirl * 0.86)
		    if (cloudAmt > 0.16) {
		      const wMix = smoothstep(0.16, 0.88, cloudAmt) * (0.62 + 0.38 * rand())
		      rCol = mix(rCol, 0.86, wMix)
		      gCol = mix(gCol, 0.92, wMix)
		      bCol = mix(bCol, 1.00, wMix)
		      shellR = Math.max(shellR, 1.018 + wMix * 0.022)
		      sz = Math.max(sz, 0.98 + wMix * 0.42)
		      if (wMix > 0.58) flag = 1.0
		    } else if (land > 0.56 && x > 0.12 && x < 0.62 && Math.abs(y) < 0.42) {
		      // 暗面大陆极克制暖琥珀地下城微光点（稀疏精致，绝不喧宾夺主）
		      const cityN = Math.pow(noise3(x * 36 + 2.4, y * 36 + 5.1, z * 36 + 1.3), 5.4)
		      if (cityN > 0.24 && rand() < 0.42) {
		        rCol = 0.96; gCol = 0.66; bCol = 0.34
		        shellR += 0.006
		        sz = 0.85 + rand() * 0.35
		        flag = -1.0
		      }
		    }

		    pushPt(x, y, z, shellR, 0, rand(), sz, flag, rCol, gCol, bCol)
		  }
		  const bodyCount = cursor

		  // ═══ PASS 2B：加法发光粒子（规律赤道转向环 + 右后推进半球细密引擎群 + 16 股丝绸彗尾 + 左鼻冰霜） ═══
		  const rN = [0.935, 0, -0.355]
		  const rU = [0.355, 0, 0.935]
		  const steeringStations = []
		  // 主环 52 座等距规律转向发动机 + 后侧半相位副环（零前侧溢散）
		  for (let s = 0; s < 52; s += 1) {
		    const ang = (s / 52) * Math.PI * 2
		    const ca = Math.cos(ang), sa = Math.sin(ang)
		    const x = rU[0] * ca, y = sa, z = rU[2] * ca
		    const invL = 1 / Math.hypot(x, y, z)
		    steeringStations.push([x * invL, y * invL, z * invL, 1.0])

		    const ang2 = ((s + 0.5) / 52) * Math.PI * 2
		    const ca2 = Math.cos(ang2), sa2 = Math.sin(ang2)
		    const x2 = rU[0] * ca2 + rN[0] * 0.036
		    const z2 = rU[2] * ca2 + rN[2] * 0.036
		    const invL2 = 1 / Math.hypot(x2, sa2, z2)
		    steeringStations.push([x2 * invL2, sa2 * invL2, z2 * invL2, 0.62])
		  }

		  // 右后推进半球细密繁星引擎群（严格限制 dot(p, rN) > 0.08 且落在陆地上，前半球绝对零引擎）
		  const landStations = []
		  let tries = 0
		  while (landStations.length < 280 && tries < 6000) {
		    tries += 1
		    const u = rand() * 2 - 1
		    const th = rand() * Math.PI * 2
		    const rad = Math.sqrt(Math.max(0, 1 - u * u))
		    const x = rad * Math.cos(th)
		    const y = u
		    const z = rad * Math.sin(th)
		    const rearDepth = x * rN[0] + z * rN[2]
		    if (rearDepth < 0.08) continue
		    const cw = fbm3(x * 3.1 + 1.8, y * 3.1 - 0.7, z * 3.1 + 1.2)
		    const elev = fbm3(x * 2.25 + cw * 0.85, y * 2.25 - cw * 0.55, z * 2.25 + 0.35)
		    const nb = smoothstep(0.32, 0.78, y) * smoothstep(-0.35, 0.35, x + 0.15) * 0.14
		    const sb = smoothstep(-0.36, -0.76, y) * smoothstep(0.45, -0.25, Math.abs(x - 0.04)) * 0.16
		    const land = smoothstep(0.495, 0.55, elev + nb + sb)
		    if (land < 0.48) continue
		    const cluster = fbm3(x * 4.8 + 1.7, y * 4.8 - 2.3, z * 4.8 + 0.9)
		    if (cluster < 0.34) continue
		    landStations.push([x, y, z, 0.62 + 0.32 * Math.min(1, rearDepth * 1.4)])
		  }

		  const allEngines = steeringStations.concat(landStations)
		  for (let i = 0; i < 2400; i += 1) {
		    const st = allEngines[i % allEngines.length]
		    const isSpark = i >= 1320
		    const spread = isSpark ? 0.014 : 0.008
		    const x = st[0] + (rand() - 0.5) * spread
		    const y = st[1] + (rand() - 0.5) * spread
		    const z = st[2] + (rand() - 0.5) * spread
		    const invL = 1 / Math.hypot(x, y, z)
		    const rad = 1.028 + rand() * 0.012
		    const wt = st[3]
		    pushPt(
		      x * invL * rad, y * invL * rad, z * invL * rad,
		      isSpark ? (0.01 + rand() * 0.99) : 0.0,
		      2, rand(),
		      (isSpark ? (1.05 + rand() * 0.78) : (1.42 + rand() * 1.15)) * wt,
		      0.0, 0.42, 0.80, 1.0,
		    )
		  }

		  // 16 股编织 3D 丝绸流线粒子彗尾（7,000 颗）
		  const RIBBONS = 16
		  for (let i = 0; i < 7000; i += 1) {
		    const rib = i % RIBBONS
		    const ribNorm = rib / RIBBONS
		    const bandT = (rib / (RIBBONS - 1)) * 2 - 1
		    const yBias = Math.sign(bandT) * Math.pow(Math.abs(bandT), 0.80) * 1.01
		    const tight = rand() < 0.66
		    const sy = Math.max(-1.05, Math.min(1.05, yBias + (rand() - 0.5) * (tight ? 0.042 : 0.145)))
		    const maxZ = Math.sqrt(Math.max(0.04, 1.04 - sy * sy))
		    const sz = (rand() * 2 - 1) * maxZ * (tight ? 0.48 : 0.82)
		    const brightCrest = tight && rand() < 0.50
		    pushPt(
		      sy, sz, rand(), ribNorm,
		      3, rand(),
		      brightCrest ? (0.92 + rand() * 0.82) : (0.72 + rand() * 0.65),
		      brightCrest ? 1.0 : 0.0,
		      0.35, 0.68, 1.0,
		    )
		  }

		  // 左前缘激波冰霜飞溅微粒（440 颗）+ 远景星尘（160 颗）
		  for (let i = 0; i < 440; i += 1) {
		    const ang = (rand() - 0.5) * 1.15
		    const rad = 1.01 + rand() * 0.06
		    pushPt(-Math.cos(ang) * rad, Math.sin(ang) * rad * 0.78, (rand() - 0.5) * 0.42, rand(), 4, rand(), 0.75 + rand() * 0.80, 1.0, 0.92, 0.95, 1.0)
		  }
		  for (let i = 0; i < 160; i += 1) {
		    if (i < 48) {
		      const rSun = Math.pow(rand(), 2.5) * 0.22
		      const th = rand() * Math.PI * 2
		      pushPt(-1.74 + Math.cos(th) * rSun, 0.05 + Math.sin(th) * rSun, -0.4, rand(), 4, rand(), 0.72 + rand() * 0.82, 0.0, 0.90, 0.88, 1.0)
		    } else {
		      pushPt((rand() - 0.45) * 5.2, (rand() - 0.5) * 2.8, (rand() - 0.5) * 1.6, rand(), 4, rand(), 0.68 + rand() * 0.62, 0.0, 0.68, 0.82, 1.0)
		    }
		  }

		  return { data: out, bodyCount, glowCount: cursor - bodyCount }
		}
		//#endregion

		//#region part 8
		/**
		 * UEG 左侧便携式身份工作台：620ms 核验流式加载、通行证抽屉、二维码与底栏遥测坞。
		 */
		function createUegSidebarWorkbench(rt) {
		  const { options, isDisposed, trackStamp, created, reducedMotion, shortSessionCode, onPermitChanged } = rt

		  /* ── 4. UEG 身份卡 → 620ms 逐层流式加载 → 便携式 UEG 工作台 ──────────────── */
		  const WB_NOISE = '0123456789ABCDEF#*<>/'
		  let wbSidebar = null
		  let wbRoot = null
		  let wbAttrObserver = null
		  let wbCollapsed = null
		  let wbInitialStreamed = false
		  let wbDrawerOpen = false
		  let wbRaf = null
		  let wbClockTimer = null
		  const wbTimers = []

		  // 便携工作台自建皮肤组件节点
		  let wbIdBar = null
		  let wbIdAvatar = null
		  let wbIdName = null
		  let wbIdMeta = null
		  let wbIdChevron = null

		  let wbOverlay = null
		  let wbOvPhoto = null
		  let wbOvName = null
		  let wbOvSub = null
		  let wbOvSerial = null
		  let wbOvLevel = null
		  let wbOvStatus = null
		  let wbOvBars = null
		  let wbOvLog = null

		  let wbDrawer = null
		  let wbDrPhoto = null
		  let wbDrName = null
		  let wbDrSub = null
		  let wbDrSerial = null
		  let wbDrLevel = null
		  let wbDrIssuer = null
		  let wbDrValid = null
		  let wbDrScope = null
		  let wbDrBio = null
		  let wbDrQr = null
		  let wbPalButtons = []
		  let currentPaletteId =
		    options?.palette ||
		    (typeof document !== 'undefined' ? document.documentElement.getAttribute('data-ueg-palette') : null) ||
		    'obsidian'

		  let wbRail = null
		  let wbRailAvatar = null
		  let wbRailTag = null

		  let wbDock = null
		  let wbDockState = null
		  let wbDockTps = null
		  let wbDockNode = null
		  let wbDockClock = null

		  const clearWbSequence = () => {
		    while (wbTimers.length > 0) window.clearTimeout(wbTimers.pop())
		    if (wbRaf !== null && typeof window.cancelAnimationFrame === 'function') {
		      window.cancelAnimationFrame(wbRaf)
		      wbRaf = null
		    }
		  }

		  const clearWbRowStamps = () => {
		    if (wbSidebar === null || typeof wbSidebar.querySelectorAll !== 'function') return
		    for (const el of wbSidebar.querySelectorAll('[data-ueg-sidx]')) {
		      el.removeAttribute('data-ueg-sidx')
		    }
		  }

		  const paintAvatarSlot = (box, photo, isRound) => {
		    if (box === null) return
		    if (photo !== null) {
		      box.style.backgroundImage = 'url("' + photo.replace(/"/g, '\\"') + '")'
		      box.setAttribute('data-has-photo', 'on')
		    } else {
		      box.style.backgroundImage = ''
		      box.setAttribute('data-has-photo', 'off')
		    }
		    if (isRound) box.setAttribute('data-round', 'on')
		  }

		  const syncWbPermitDom = (profile) => {
		    const p = profile ?? uegReadPermitProfile()
		    paintAvatarSlot(wbIdAvatar, p.photo, false)
		    if (wbIdName !== null) wbIdName.textContent = p.name
		    if (wbIdMeta !== null) wbIdMeta.textContent = p.serial.slice(-8) + ' · ' + p.levelShort

		    paintAvatarSlot(wbOvPhoto, p.photo, false)
		    if (wbOvName !== null) wbOvName.textContent = p.name
		    if (wbOvSub !== null) wbOvSub.textContent = p.subtitle || 'UNITED EARTH GOVERNMENT'
		    if (wbOvSerial !== null) wbOvSerial.textContent = p.serial
		    if (wbOvLevel !== null) wbOvLevel.textContent = p.level

		    paintAvatarSlot(wbDrPhoto, p.photo, false)
		    if (wbDrName !== null) wbDrName.textContent = p.name
		    if (wbDrSub !== null) wbDrSub.textContent = p.subtitle || 'UNITED EARTH GOVERNMENT'
		    if (wbDrSerial !== null) wbDrSerial.textContent = p.serial
		    if (wbDrLevel !== null) wbDrLevel.textContent = p.level
		    if (wbDrIssuer !== null) wbDrIssuer.textContent = p.issuer
		    if (wbDrValid !== null) wbDrValid.textContent = p.valid
		    if (wbDrScope !== null) wbDrScope.textContent = p.scope
		    if (wbDrBio !== null) wbDrBio.textContent = p.bio
		    uegRenderPermitQr(wbDrQr, p.qr, p.serial)

		    paintAvatarSlot(wbRailAvatar, p.photo, true)
		    if (wbRailTag !== null) wbRailTag.textContent = 'UEG · ' + p.levelShort
		  }

		  const syncWbPaletteDots = (palId) => {
		    currentPaletteId =
		      palId ||
		      (typeof document !== 'undefined' ? document.documentElement.getAttribute('data-ueg-palette') : null) ||
		      'obsidian'
		    for (const item of wbPalButtons) {
		      const active = item.id === currentPaletteId
		      item.btn.setAttribute('data-active', active ? 'on' : 'off')
		      item.btn.setAttribute('aria-pressed', active ? 'true' : 'false')
		    }
		    if (wbDrQr !== null) {
		      const p = uegReadPermitProfile()
		      uegRenderPermitQr(wbDrQr, p.qr, p.serial)
		    }
		  }

		  const syncWbTelemetry = (detail) => {
		    if (wbDock === null) return
		    const working = Boolean(detail && detail.working)
		    const rate = detail && typeof detail.rate === 'number' ? detail.rate : null
		    if (working) wbDock.setAttribute('data-working', 'on')
		    else wbDock.removeAttribute('data-working')
		    if (wbDockState !== null) wbDockState.textContent = working ? 'ENGAGED' : 'ONLINE'
		    if (wbDockTps !== null) {
		      wbDockTps.textContent = working && rate !== null && rate >= 0.05
		        ? rate.toFixed(rate >= 100 ? 0 : 1) + ' T/S'
		        : ''
		    }
		    if (wbDockNode !== null) wbDockNode.textContent = shortSessionCode()
		  }

		  const syncWbClock = () => {
		    if (isDisposed() || document.hidden || wbDockClock === null) return
		    wbDockClock.textContent = uegFormatClock()
		    if (wbDockNode !== null) wbDockNode.textContent = shortSessionCode()
		  }

		  const setWbDrawerOpen = (open) => {
		    wbDrawerOpen = Boolean(open)
		    if (wbDrawer !== null) wbDrawer.setAttribute('data-open', wbDrawerOpen ? 'on' : 'off')
		    if (wbIdBar !== null) {
		      wbIdBar.setAttribute('data-open', wbDrawerOpen ? 'on' : 'off')
		      wbIdBar.setAttribute('aria-expanded', wbDrawerOpen ? 'true' : 'false')
		    }
		    if (wbIdChevron !== null) wbIdChevron.textContent = wbDrawerOpen ? 'ID ▴' : 'ID ▾'
		    if (wbDrawerOpen) syncWbPermitDom()
		  }

		  const finishWbStream = () => {
		    clearWbSequence()
		    if (wbOverlay !== null) wbOverlay.setAttribute('data-state', 'idle')
		    if (wbSidebar !== null) wbSidebar.setAttribute('data-ueg-wb-anim', 'ready')
		    if (wbIdBar !== null) wbIdBar.setAttribute('data-state', 'ready')
		    if (wbDock !== null) wbDock.setAttribute('data-state', 'ready')
		    clearWbRowStamps()
		  }

		  const triggerWbStream = () => {
		    if (isDisposed() || wbSidebar === null) return
		    const profile = uegReadPermitProfile()
		    syncWbPermitDom(profile)
		    setWbDrawerOpen(false)
		    if (reducedMotion()) {
		      finishWbStream()
		      return
		    }
		    clearWbSequence()
		    clearWbRowStamps()

		    // 仅给首屏可见前 10 行工作区/会话打错峰序标，长列表零开销
		    if (typeof wbSidebar.querySelectorAll === 'function') {
		      const rows = wbSidebar.querySelectorAll('[data-row-key^="workspace:"], [data-row-key^="session:"]')
		      const limit = Math.min(10, rows.length)
		      for (let i = 0; i < limit; i += 1) rows[i].setAttribute('data-ueg-sidx', String(i))
		    }

		    wbSidebar.setAttribute('data-ueg-wb-anim', 'streaming')
		    if (wbIdBar !== null) wbIdBar.setAttribute('data-state', 'waiting')
		    if (wbDock !== null) wbDock.setAttribute('data-state', 'waiting')

		    if (wbOverlay !== null) {
		      wbOverlay.setAttribute('data-state', 'verifying')
		      if (wbOvStatus !== null) wbOvStatus.textContent = 'VERIFYING'
		      if (wbOvLog !== null) wbOvLog.textContent = ''
		    }

		    // Layer 0 (0–180ms)：身份卡状态乱码解码 + 22 根生物识别波纹收束
		    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
		    const targetWord = 'GRANTED'
		    const tick = () => {
		      if (isDisposed()) { wbRaf = null; return }
		      const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
		      const elapsed = now - t0
		      if (wbOvStatus !== null) {
		        if (elapsed >= 175) {
		          wbOvStatus.textContent = targetWord
		        } else {
		          const locked = Math.floor((elapsed / 175) * targetWord.length)
		          let s = ''
		          for (let i = 0; i < targetWord.length; i += 1) {
		            s += i < locked ? targetWord[i] : WB_NOISE[(Math.floor(elapsed * 0.08) + i * 7) % WB_NOISE.length]
		          }
		          wbOvStatus.textContent = s
		        }
		      }
		      if (wbOvBars !== null && wbOvBars.children) {
		        const settle = Math.max(0, Math.min(1, (elapsed - 165) / 145))
		        const easeOut = 1 - Math.pow(1 - settle, 3)
		        for (let i = 0; i < wbOvBars.children.length; i += 1) {
		          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(elapsed * 0.024 + i * 0.62))
		          const sc = pulse * (1 - easeOut) + 0.22 * easeOut
		          wbOvBars.children[i].style.transform = 'scaleY(' + sc.toFixed(3) + ')'
		        }
		      }
		      if (elapsed < 320 && typeof window.requestAnimationFrame === 'function') {
		        wbRaf = window.requestAnimationFrame(tick)
		      } else {
		        wbRaf = null
		      }
		    }
		    if (typeof window.requestAnimationFrame === 'function') {
		      wbRaf = window.requestAnimationFrame(tick)
		    }

		    // Layer 1 (55–235ms)：身份卡底部逐行流式吐出终端挂载指令
		    const pushLog = (text, accent) => {
		      if (wbOvLog === null || isDisposed()) return
		      const line = document.createElement('div')
		      line.className = accent ? 'c-ueg-wb-logline c-ueg-wb-log-ok' : 'c-ueg-wb-logline'
		      line.textContent = text
		      wbOvLog.appendChild(line)
		    }
		    wbTimers.push(window.setTimeout(() => pushLog('> AUTH // ' + profile.serial.slice(-8) + ' ... GRANTED', true), 55))
		    wbTimers.push(window.setTimeout(() => pushLog('> MOUNT /ueg/workbench --stream', false), 140))
		    wbTimers.push(window.setTimeout(() => pushLog('> SYNC CMD · CHANNELS · TELEMETRY', false), 225))

		    // Layer 2–4 (325–680ms)：身份卡利落上卷收束为顶部紧凑头栏，幕帘掠过之后工作台逐层流式展开（零重影）
		    wbTimers.push(window.setTimeout(() => {
		      if (isDisposed()) return
		      if (wbOverlay !== null) wbOverlay.setAttribute('data-state', 'handoff')
		      if (wbIdBar !== null) wbIdBar.setAttribute('data-state', 'streaming')
		      if (wbDock !== null) wbDock.setAttribute('data-state', 'streaming')
		    }, 325))

		    wbTimers.push(window.setTimeout(() => {
		      if (isDisposed()) return
		      finishWbStream()
		    }, 690))
		  }

		  const buildWbFurniture = (sidebar, root) => {
		    for (const sel of ['.c-ueg-wb-idbar', '.c-ueg-wb-dock', '.c-ueg-wb-rail', '.c-ueg-wb-overlay', '.c-ueg-wb-drawer']) {
		      for (const stale of sidebar.querySelectorAll(sel)) stale.remove()
		    }
		    const profile = uegReadPermitProfile()

		    // 1) 顶部常驻紧凑「UEG 通行证头栏」（可点击原地展开完整身份卡抽屉）
		    const idBar = document.createElement('button')
		    idBar.type = 'button'
		    idBar.className = 'c-ueg-wb-idbar'
		    idBar.setAttribute('aria-expanded', 'false')
		    idBar.setAttribute('data-state', 'ready')
		    idBar.setAttribute('data-open', 'off')
		    idBar.title = '点击展开 / 收起完整 UEG 身份通行证'

		    const avatar = document.createElement('span')
		    avatar.className = 'c-ueg-wb-avatar'
		    const avatarFallback = document.createElement('img')
		    avatarFallback.className = 'c-ueg-wb-avatar-seal'
		    avatarFallback.src = UEG_ASSETS.seal
		    avatarFallback.alt = ''
		    avatarFallback.draggable = false
		    avatar.appendChild(avatarFallback)

		    const idInfo = document.createElement('span')
		    idInfo.className = 'c-ueg-wb-idinfo'
		    const idName = document.createElement('strong')
		    idName.className = 'c-ueg-wb-idname'
		    const idMeta = document.createElement('em')
		    idMeta.className = 'c-ueg-wb-idmeta'
		    idInfo.appendChild(idName)
		    idInfo.appendChild(idMeta)

		    const idRight = document.createElement('span')
		    idRight.className = 'c-ueg-wb-idright'
		    const idPulse = document.createElement('i')
		    idPulse.className = 'c-ueg-wb-pulse'
		    const idChevron = document.createElement('span')
		    idChevron.className = 'c-ueg-wb-chev'
		    idChevron.textContent = 'ID ▾'
		    idRight.appendChild(idPulse)
		    idRight.appendChild(idChevron)

		    idBar.appendChild(avatar)
		    idBar.appendChild(idInfo)
		    idBar.appendChild(idRight)

		    if (typeof idBar.addEventListener === 'function') {
		      idBar.addEventListener('click', (ev) => {
		        ev.stopPropagation()
		        setWbDrawerOpen(!wbDrawerOpen)
		      })
		    }

		    const newSessionBtn = root.querySelector(':scope > [class*="_newSession"]')
		    if (newSessionBtn !== null && typeof root.insertBefore === 'function') {
		      root.insertBefore(idBar, newSessionBtn)
		    } else {
		      root.appendChild(idBar)
		    }
		    created.push(idBar)
		    wbIdBar = idBar
		    wbIdAvatar = avatar
		    wbIdName = idName
		    wbIdMeta = idMeta
		    wbIdChevron = idChevron

		    // 2) 底部便携终端遥测坞（挂入 _footArea 顶部，与主对话区实时同步状态与 T/S）
		    const dock = document.createElement('div')
		    dock.className = 'c-ueg-wb-dock'
		    dock.setAttribute('data-state', 'ready')
		    dock.setAttribute('aria-hidden', 'true')

		    const dockLeft = document.createElement('span')
		    dockLeft.className = 'c-ueg-wb-dock-l'
		    const dockDot = document.createElement('i')
		    dockDot.className = 'c-ueg-wb-dock-dot'
		    const dockState = document.createElement('b')
		    dockState.className = 'c-ueg-wb-dock-state'
		    dockState.textContent = 'ONLINE'
		    const dockTps = document.createElement('span')
		    dockTps.className = 'c-ueg-wb-dock-tps'
		    dockLeft.appendChild(dockDot)
		    dockLeft.appendChild(dockState)
		    dockLeft.appendChild(dockTps)

		    const dockRight = document.createElement('span')
		    dockRight.className = 'c-ueg-wb-dock-r'
		    const dockNode = document.createElement('span')
		    dockNode.className = 'c-ueg-wb-dock-node'
		    dockNode.textContent = shortSessionCode()
		    const dockClock = document.createElement('span')
		    dockClock.className = 'c-ueg-wb-dock-clock'
		    dockClock.textContent = uegFormatClock()
		    dockRight.appendChild(dockNode)
		    dockRight.appendChild(dockClock)

		    dock.appendChild(dockLeft)
		    dock.appendChild(dockRight)

		    const footArea = root.querySelector(':scope > [class*="_footArea"]')
		    if (footArea !== null) {
		      if (typeof footArea.insertBefore === 'function' && footArea.firstChild) {
		        footArea.insertBefore(dock, footArea.firstChild)
		      } else {
		        footArea.appendChild(dock)
		      }
		    } else {
		      root.appendChild(dock)
		    }
		    created.push(dock)
		    wbDock = dock
		    wbDockState = dockState
		    wbDockTps = dockTps
		    wbDockNode = dockNode
		    wbDockClock = dockClock

		    // 3) 收起态竖版磁条身份卡（挂在 _sidebarCol 中下留白区，点击直接展开工作台）
		    const rail = document.createElement('button')
		    rail.type = 'button'
		    rail.className = 'c-ueg-wb-rail'
		    rail.setAttribute('data-state', 'hidden')
		    rail.title = '展开 UEG 身份卡与便携工作台'

		    const railAv = document.createElement('span')
		    railAv.className = 'c-ueg-wb-rail-av'
		    const railSeal = document.createElement('img')
		    railSeal.className = 'c-ueg-wb-avatar-seal'
		    railSeal.src = UEG_ASSETS.seal
		    railSeal.alt = ''
		    railSeal.draggable = false
		    railAv.appendChild(railSeal)

		    const railTag = document.createElement('span')
		    railTag.className = 'c-ueg-wb-rail-tag'

		    const railBars = document.createElement('span')
		    railBars.className = 'c-ueg-wb-rail-bars'
		    for (let i = 0; i < 7; i += 1) {
		      const b = document.createElement('i')
		      b.style.height = String(5 + ((i * 5) % 8)) + 'px'
		      railBars.appendChild(b)
		    }

		    rail.appendChild(railAv)
		    rail.appendChild(railTag)
		    rail.appendChild(railBars)
		    if (typeof rail.addEventListener === 'function') {
		      rail.addEventListener('click', (ev) => {
		        ev.stopPropagation()
		        const toggleBtn = sidebar.querySelector('[class*="_toggle"]')
		        if (toggleBtn && typeof toggleBtn.click === 'function') toggleBtn.click()
		      })
		    }
		    sidebar.appendChild(rail)
		    created.push(rail)
		    wbRail = rail
		    wbRailAvatar = railAv
		    wbRailTag = railTag

		    // 4) 展开第 0 帧：完整竖版 UEG 身份通行证 + 流式挂载终端幕层（620ms 后自动收束进顶栏）
		    const overlay = document.createElement('div')
		    overlay.className = 'c-ueg-wb-overlay'
		    overlay.setAttribute('data-state', 'idle')
		    overlay.setAttribute('aria-hidden', 'true')

		    const ovCard = document.createElement('div')
		    ovCard.className = 'c-ueg-wb-ovcard'

		    const ovScan = document.createElement('i')
		    ovScan.className = 'c-ueg-wb-scanline'
		    ovCard.appendChild(ovScan)

		    const ovHead = document.createElement('div')
		    ovHead.className = 'c-ueg-wb-ovhead'
		    const ovHeadSeal = document.createElement('img')
		    ovHeadSeal.className = 'c-ueg-wb-ovseal'
		    ovHeadSeal.src = UEG_ASSETS.seal
		    ovHeadSeal.alt = ''
		    ovHeadSeal.draggable = false
		    const ovTitle = document.createElement('span')
		    ovTitle.className = 'c-ueg-wb-ovtitle'
		    ovTitle.textContent = 'UEG ACCESS PERMIT'
		    const ovStatus = document.createElement('em')
		    ovStatus.className = 'c-ueg-wb-ovstatus'
		    ovStatus.textContent = 'VERIFYING'
		    ovHead.appendChild(ovHeadSeal)
		    ovHead.appendChild(ovTitle)
		    ovHead.appendChild(ovStatus)
		    ovCard.appendChild(ovHead)

		    const ovHero = document.createElement('div')
		    ovHero.className = 'c-ueg-wb-ovhero'
		    const ovPhoto = document.createElement('div')
		    ovPhoto.className = 'c-ueg-wb-photo'
		    const ovPhotoSeal = document.createElement('img')
		    ovPhotoSeal.className = 'c-ueg-wb-photo-seal'
		    ovPhotoSeal.src = UEG_ASSETS.seal
		    ovPhotoSeal.alt = ''
		    ovPhotoSeal.draggable = false
		    ovPhoto.appendChild(ovPhotoSeal)

		    const ovBio = document.createElement('div')
		    ovBio.className = 'c-ueg-wb-ovbio'
		    const ovName = document.createElement('div')
		    ovName.className = 'c-ueg-wb-ovname'
		    const ovSub = document.createElement('div')
		    ovSub.className = 'c-ueg-wb-ovsub'
		    const ovSerial = document.createElement('div')
		    ovSerial.className = 'c-ueg-wb-ovserial'
		    const ovLevel = document.createElement('div')
		    ovLevel.className = 'c-ueg-wb-ovlevel'
		    ovBio.appendChild(ovName)
		    ovBio.appendChild(ovSub)
		    ovBio.appendChild(ovSerial)
		    ovBio.appendChild(ovLevel)
		    ovHero.appendChild(ovPhoto)
		    ovHero.appendChild(ovBio)
		    ovCard.appendChild(ovHero)

		    const ovBars = document.createElement('div')
		    ovBars.className = 'c-ueg-wb-bars'
		    for (let i = 0; i < 22; i += 1) {
		      const bar = document.createElement('i')
		      bar.style.height = String(8 + ((i * 11 + 5) % 16)) + 'px'
		      ovBars.appendChild(bar)
		    }
		    ovCard.appendChild(ovBars)

		    const ovLog = document.createElement('div')
		    ovLog.className = 'c-ueg-wb-streamlog'
		    ovCard.appendChild(ovLog)

		    overlay.appendChild(ovCard)
		    if (typeof overlay.addEventListener === 'function') {
		      overlay.addEventListener('click', () => finishWbStream())
		    }
		    sidebar.appendChild(overlay)
		    created.push(overlay)
		    wbOverlay = overlay
		    wbOvPhoto = ovPhoto
		    wbOvName = ovName
		    wbOvSub = ovSub
		    wbOvSerial = ovSerial
		    wbOvLevel = ovLevel
		    wbOvStatus = ovStatus
		    wbOvBars = ovBars
		    wbOvLog = ovLog

		    // 5) 常驻态可点击展开的「完整 UEG 身份通行证抽屉」（含完整字段与真实二维码）
		    const drawer = document.createElement('div')
		    drawer.className = 'c-ueg-wb-drawer'
		    drawer.setAttribute('data-open', 'off')
		    drawer.setAttribute('role', 'region')
		    drawer.setAttribute('aria-label', 'UEG 身份通行证')

		    const drHead = document.createElement('div')
		    drHead.className = 'c-ueg-wb-drhead'
		    const drTag = document.createElement('span')
		    drTag.textContent = 'UEG ACCESS PERMIT'
		    const drClose = document.createElement('button')
		    drClose.type = 'button'
		    drClose.className = 'c-ueg-wb-drbtn'
		    drClose.textContent = '收起'
		    if (typeof drClose.addEventListener === 'function') {
		      drClose.addEventListener('click', (ev) => {
		        ev.stopPropagation()
		        setWbDrawerOpen(false)
		      })
		    }
		    drHead.appendChild(drTag)
		    drHead.appendChild(drClose)
		    drawer.appendChild(drHead)

		    const drTop = document.createElement('div')
		    drTop.className = 'c-ueg-wb-drtop'
		    const drPhoto = document.createElement('div')
		    drPhoto.className = 'c-ueg-wb-photo c-ueg-wb-photo-sm'
		    const drPhotoSeal = document.createElement('img')
		    drPhotoSeal.className = 'c-ueg-wb-photo-seal'
		    drPhotoSeal.src = UEG_ASSETS.seal
		    drPhotoSeal.alt = ''
		    drPhotoSeal.draggable = false
		    drPhoto.appendChild(drPhotoSeal)

		    const drMain = document.createElement('div')
		    drMain.className = 'c-ueg-wb-drmain'
		    const drName = document.createElement('div')
		    drName.className = 'c-ueg-wb-drname'
		    const drSub = document.createElement('div')
		    drSub.className = 'c-ueg-wb-drsub'
		    const drSerial = document.createElement('div')
		    drSerial.className = 'c-ueg-wb-drserial'
		    drMain.appendChild(drName)
		    drMain.appendChild(drSub)
		    drMain.appendChild(drSerial)
		    drTop.appendChild(drPhoto)
		    drTop.appendChild(drMain)
		    drawer.appendChild(drTop)

		    const drFields = document.createElement('div')
		    drFields.className = 'c-ueg-wb-drfields'
		    const makeField = (label) => {
		      const wrap = document.createElement('div')
		      wrap.className = 'c-ueg-wb-drfield'
		      const sp = document.createElement('span')
		      sp.textContent = label
		      const val = document.createElement('b')
		      wrap.appendChild(sp)
		      wrap.appendChild(val)
		      drFields.appendChild(wrap)
		      return val
		    }
		    wbDrLevel = makeField('授权等级')
		    wbDrIssuer = makeField('签发机构')
		    wbDrValid = makeField('有效期')
		    wbDrScope = makeField('许可范围')
		    wbDrBio = makeField('生物特征')
		    drawer.appendChild(drFields)

		    const drQrRow = document.createElement('div')
		    drQrRow.className = 'c-ueg-wb-drqrrow'
		    const drQr = document.createElement('canvas')
		    drQr.className = 'c-ueg-wb-qr'
		    drQr.width = 104
		    drQr.height = 104
		    const drQrMeta = document.createElement('div')
		    drQrMeta.className = 'c-ueg-wb-drqrmeta'
		    const drQrHint = document.createElement('div')
		    drQrHint.className = 'c-ueg-wb-drqrhint'
		    drQrHint.textContent = 'ISSUED BY UEG · VERIFIED BY 550C'
		    const drActions = document.createElement('div')
		    drActions.className = 'c-ueg-wb-dractions'
		    const drReplay = document.createElement('button')
		    drReplay.type = 'button'
		    drReplay.className = 'c-ueg-wb-draction'
		    drReplay.textContent = '重放核验流'
		    if (typeof drReplay.addEventListener === 'function') {
		      drReplay.addEventListener('click', (ev) => {
		        ev.stopPropagation()
		        triggerWbStream()
		      })
		    }
		    const drReturn = document.createElement('button')
		    drReturn.type = 'button'
		    drReturn.className = 'c-ueg-wb-draction c-ueg-wb-draction-pri'
		    drReturn.textContent = '返回工作台'
		    if (typeof drReturn.addEventListener === 'function') {
		      drReturn.addEventListener('click', (ev) => {
		        ev.stopPropagation()
		        setWbDrawerOpen(false)
		      })
		    }
		    drActions.appendChild(drReplay)
		    drActions.appendChild(drReturn)
		    drQrMeta.appendChild(drQrHint)
		    drQrMeta.appendChild(drActions)
		    drQrRow.appendChild(drQr)
		    drQrRow.appendChild(drQrMeta)
		    drawer.appendChild(drQrRow)

		    wbPalButtons = []
		    if (typeof UEG_PALETTES !== 'undefined' && Array.isArray(UEG_PALETTES)) {
		      const palRow = document.createElement('div')
		      palRow.className = 'c-ueg-wb-palrow'
		      const palLbl = document.createElement('span')
		      palLbl.className = 'c-ueg-wb-pallbl'
		      palLbl.textContent = 'CHASSIS PALETTE'
		      const pals = document.createElement('div')
		      pals.className = 'c-ueg-wb-pals'
		      for (const pal of UEG_PALETTES) {
		        const dot = document.createElement('button')
		        dot.type = 'button'
		        dot.className = 'c-ueg-wb-paldot'
		        dot.title = pal.label + ' · ' + pal.en
		        dot.setAttribute('aria-label', 'UEG 配色：' + pal.label)
		        dot.setAttribute('data-pal', pal.id)
		        dot.style.background =
		          pal.tone === 'light'
		            ? 'linear-gradient(135deg, ' + pal.bg + ' 48%, ' + pal.accent + ' 52%)'
		            : 'linear-gradient(135deg, ' + pal.bg + ' 42%, ' + pal.accent + ' 58%)'
		        if (typeof dot.addEventListener === 'function') {
		          dot.addEventListener('click', (ev) => {
		            ev.stopPropagation()
		            if (typeof window.__dsh550cSetUegOption === 'function') {
		              window.__dsh550cSetUegOption('uegPalette', pal.id)
		            }
		          })
		        }
		        pals.appendChild(dot)
		        wbPalButtons.push({ id: pal.id, btn: dot })
		      }
		      palRow.appendChild(palLbl)
		      palRow.appendChild(pals)
		      drawer.appendChild(palRow)
		    }

		    sidebar.appendChild(drawer)
		    created.push(drawer)
		    wbDrawer = drawer
		    wbDrPhoto = drPhoto
		    wbDrName = drName
		    wbDrSub = drSub
		    wbDrSerial = drSerial
		    wbDrQr = drQr

		    syncWbPermitDom(profile)
		    syncWbPaletteDots(currentPaletteId)
		    syncWbTelemetry(window.__dsh550cLiveTps)
		  }

		  const syncWbCollapsedState = () => {
		    if (isDisposed() || wbSidebar === null || wbRoot === null) return
		    const cls = typeof wbRoot.className === 'string' ? wbRoot.className : ''
		    const isCollapsed = cls.includes('_collapsed')
		    if (wbCollapsed === isCollapsed) return
		    const wasCollapsed = wbCollapsed
		    wbCollapsed = isCollapsed

		    if (isCollapsed) {
		      clearWbSequence()
		      clearWbRowStamps()
		      setWbDrawerOpen(false)
		      wbSidebar.setAttribute('data-ueg-wb-anim', 'collapsed')
		      if (wbIdBar !== null) wbIdBar.setAttribute('data-state', 'collapsed')
		      if (wbDock !== null) wbDock.setAttribute('data-state', 'collapsed')
		      if (wbOverlay !== null) wbOverlay.setAttribute('data-state', 'idle')
		      if (wbRail !== null) wbRail.setAttribute('data-state', 'visible')
		      return
		    }

		    if (wbRail !== null) wbRail.setAttribute('data-state', 'hidden')
		    // 方案 A：每次从收起态展开（或首次展开加载），自动播放 620ms「身份卡验签 → 逐层流式加载 → 便携工作台」
		    if (wasCollapsed === true || !wbInitialStreamed) {
		      wbInitialStreamed = true
		      triggerWbStream()
		    } else {
		      finishWbStream()
		    }
		  }

		  const attachUegSidebar = () => {
		    if (!options.sidebar || isDisposed()) return
		    const sidebar = document.querySelector('[class*="_sidebarCol"]')
		    if (sidebar === null) return
		    if (sidebar.querySelector(':scope > .c-ueg-sidebar-chrome') === null) {
		      trackStamp(sidebar, 'data-ueg-sidebar-anchor')
		      const chrome = document.createElement('i')
		      chrome.className = 'c-ueg-sidebar-chrome'
		      chrome.setAttribute('aria-hidden', 'true')
		      sidebar.appendChild(chrome)
		      created.push(chrome)
		    }

		    const root = sidebar.querySelector('[class*="_root"]')
		    if (root === null) return

		    const needMount = wbSidebar !== sidebar || wbRoot !== root || wbIdBar === null || !wbIdBar.isConnected
		    if (needMount) {
		      if (wbAttrObserver !== null) {
		        wbAttrObserver.disconnect()
		        wbAttrObserver = null
		      }
		      wbSidebar = sidebar
		      wbRoot = root
		      wbCollapsed = null
		      if (wbIdBar === null || !wbIdBar.isConnected) {
		        buildWbFurniture(sidebar, root)
		      }
		      if (typeof MutationObserver === 'function') {
		        wbAttrObserver = new MutationObserver(() => syncWbCollapsedState())
		        wbAttrObserver.observe(root, { attributes: true, attributeFilter: ['class'] })
		      }
		    }
		    syncWbCollapsedState()
		  }

		  const onWbKeyDown = (ev) => {
		    if (ev && ev.key === 'Escape' && wbDrawerOpen) setWbDrawerOpen(false)
		  }
		  const onWbStorage = (ev) => {
		    if (!ev || typeof ev.key !== 'string' || ev.key.startsWith('dsh-550c-boot:login')) {
		      syncWbPermitDom()
		      onPermitChanged()
		    }
		  }
		  if (typeof document.addEventListener === 'function') document.addEventListener('keydown', onWbKeyDown)
		  if (typeof window.addEventListener === 'function') window.addEventListener('storage', onWbStorage)
		  if (options.sidebar) wbClockTimer = window.setInterval(syncWbClock, 1000)

		  return {
		    attach: attachUegSidebar,
		    syncTelemetry: syncWbTelemetry,
		    syncClock: syncWbClock,
		    syncPaletteDots: syncWbPaletteDots,
		    getPaletteId: () => currentPaletteId,
		    replayPermitStream() {
		      if (wbCollapsed === true && wbSidebar !== null) {
		        const tgl = wbSidebar.querySelector('[class*="_toggle"]')
		        if (tgl && typeof tgl.click === 'function') tgl.click()
		      } else {
		        triggerWbStream()
		      }
		    },
		    stop() {
		      clearWbSequence()
		      clearWbRowStamps()
		      if (typeof document.removeEventListener === 'function') document.removeEventListener('keydown', onWbKeyDown)
		      if (typeof window.removeEventListener === 'function') window.removeEventListener('storage', onWbStorage)
		      if (wbAttrObserver !== null) { wbAttrObserver.disconnect(); wbAttrObserver = null }
		      if (wbClockTimer !== null) { window.clearInterval(wbClockTimer); wbClockTimer = null }
		    },
		  }
		}
		//#endregion

		//#region part 9
		/**
		 * UEG 独立右侧边栏（UEG // OPS DECK）：实时 3D 流浪地球视口、信号分析仪、分段计算荷载与日志流。
		 */
		function createUegOpsDeck(rt) {
		  const { options, isDisposed, created, reducedMotion, shortSessionCode, attachEarth, syncEarthPlayback, replayPermitStream } = rt

		  /* ── 5. UEG 独立右侧边栏：轨道作战与行星推力统筹台（完全独立于 550C 仪表） ── */
		  const OPS_BACKDROP_LABELS = { earth: '动态地球', still: '静止帧', off: '极简黑' }
		  const OPS_BACKDROP_ORDER = ['earth', 'still', 'off']
		  const OPS_EARTH_MODE_KEY = 'dsh550c:ueg:earth-mode'
		  const OPS_SPARK_SLOTS = 28

		  const readOpsEarthMode = () => {
		    try {
		      return window.localStorage.getItem(OPS_EARTH_MODE_KEY) === 'particle' ? 'particle' : 'realistic'
		    } catch {
		      return 'realistic'
		    }
		  }
		  const writeOpsEarthMode = (mode) => {
		    try { window.localStorage.setItem(OPS_EARTH_MODE_KEY, mode) } catch { /* ignore */ }
		  }

		  let opsRoot = null
		  let opsCanvas = null
		  let opsGl = null
		  let opsGlProg = null
		  let opsGlBuf = null
		  let opsGlLocs = null
		  let opsPtProg = null
		  let opsPtBuf = null
		  let opsPtBodyCount = 0
		  let opsPtGlowCount = 0
		  let opsPtLocs = null
		  let opsEarthMode = readOpsEarthMode()
		  let opsModeBlend = opsEarthMode === 'particle' ? 1.0 : 0.0
		  let opsCanvasW = 0
		  let opsCanvasH = 0
		  let opsDpr = 1
		  let opsWide = false
		  let opsResizeObserver = null
		  let opsRaf = null
		  let opsLastDraw = 0
		  let opsPollTimer = null
		  let opsClockTimer = null
		  let opsPrevLinked = null
		  let opsPrevWorking = false
		  let opsHistorySeeded = false
		  let opsSmoothPower = 0.46
		  let opsYaw = 0.0 // 默认精准锁定《流浪地球》“再见太阳系”侧视推进构图，支持鼠标拖拽微调 3D 检视角
		  let opsPitch = 0.0
		  let opsTargetYaw = 0.0
		  let opsTargetPitch = 0.0
		  let opsDragActive = false
		  let opsDragLastX = 0
		  let opsDragLastY = 0
		  const opsHistory = new Array(OPS_SPARK_SLOTS).fill(14)
		  const opsFeedEntries = []
		  const opsScrollPatched = []

		  // 右栏内部实时 DOM 引用
		  let opsPermitBadge = null
		  let opsClockEl = null
		  let opsLinkPill = null
		  let opsEngStateEl = null
		  let opsThrustEl = null
		  let opsVectorEl = null
		  let opsRateEl = null
		  let opsUpStateEl = null
		  let opsUpValEl = null
		  let opsUpDotEl = null
		  let opsScopeCanvas = null
		  let opsChannelLeftEl = null
		  let opsChannelRightEl = null
		  let opsCpuNum = null
		  let opsCpuSub = null
		  let opsCpuCells = []
		  let opsMemNum = null
		  let opsMemSub = null
		  let opsMemCells = []
		  let opsCoreGrid = null
		  let opsCoreEls = []
		  let opsMetaEl = null
		  let opsBtnBackdrop = null
		  let opsBtnBackdropVal = null
		  let opsBtnMode = null
		  let opsBtnModeVal = null
		  let opsFeedList = null
		  let opsScopeSmooth = new Array(OPS_SPARK_SLOTS).fill(14)

		  const opsState = {
		    linked: false,
		    rtt: null,
		    cpu: 0,
		    cores: [],
		    threads: 0,
		    memUsed: 0,
		    memTotal: 0,
		    heap: 0,
		    working: false,
		    tps: null,
		  }

		  const pushOpsLog = (msg, bright) => {
		    const line = { ts: uegFormatClock(), msg: String(msg), bright: Boolean(bright) }
		    opsFeedEntries.unshift(line)
		    if (opsFeedEntries.length > 2) opsFeedEntries.length = 2
		    if (opsFeedList === null) return
		    opsFeedList.textContent = ''
		    for (let i = 0; i < opsFeedEntries.length; i += 1) {
		      const item = opsFeedEntries[i]
		      const row = document.createElement('div')
		      row.className = item.bright ? 'c-ueg-ops-feedrow c-ueg-ops-feedrow-hi' : 'c-ueg-ops-feedrow'
		      const ts = document.createElement('span')
		      ts.className = 'c-ueg-ops-feedts'
		      ts.textContent = item.ts
		      const txt = document.createElement('span')
		      txt.className = 'c-ueg-ops-feedtxt'
		      txt.textContent = item.msg
		      row.appendChild(ts)
		      row.appendChild(txt)
		      opsFeedList.appendChild(row)
		    }
		  }

		  const syncOpsPermit = () => {
		    if (opsPermitBadge === null) return
		    const p = uegReadPermitProfile()
		    opsPermitBadge.textContent = p.name + ' · ' + p.levelShort
		  }

		  const syncOpsBackdropBtn = () => {
		    if (opsBtnBackdropVal === null) return
		    const mode = OPS_BACKDROP_LABELS[options.backdrop] ? options.backdrop : 'earth'
		    opsBtnBackdropVal.textContent = OPS_BACKDROP_LABELS[mode]
		    if (opsBtnBackdrop !== null) {
		      opsBtnBackdrop.setAttribute('data-active', mode !== 'off' ? 'on' : 'off')
		    }
		  }

		  const syncOpsModeBtn = () => {
		    const isPt = opsEarthMode === 'particle'
		    if (opsBtnModeVal !== null) opsBtnModeVal.textContent = isPt ? '粒子模式' : '写实模式'
		    if (opsBtnMode !== null) opsBtnMode.setAttribute('data-active', isPt ? 'on' : 'off')
		  }

		  const readActiveWorkspaceName = () => {
		    const row = document.querySelector('[data-row-key^="workspace:"]')
		    if (row === null) return 'DSH-LOCAL'
		    const text = (row.textContent || '').replace(/[▸▾▶▼]/g, '').trim()
		    return text ? text.slice(0, 18) : 'DSH-LOCAL'
		  }

		  const syncOpsChannel = () => {
		    const ws = readActiveWorkspaceName()
		    const ch = shortSessionCode()
		    const turns = document.querySelectorAll('[data-phase="active"] [class*="_bubble"]').length
		    if (opsChannelLeftEl !== null) opsChannelLeftEl.textContent = 'CH // ' + ch
		    if (opsChannelRightEl !== null) opsChannelRightEl.textContent = 'WS // ' + ws + (turns > 0 ? ' · T' + turns : '')
		  }

		  /** 将 0..100 百分比映射到 12 格终末地重工机械分段块阵（硬朗实体切角格，零柔弱进度条）。 */
		  const setOpsBlockMeter = (cells, pct) => {
		    if (!Array.isArray(cells) || cells.length === 0) return
		    const clamped = Math.max(0, Math.min(100, Number(pct) || 0))
		    const exact = (clamped / 100) * cells.length
		    const litCount = clamped > 0 ? Math.max(1, Math.round(exact)) : 0
		    const isHot = clamped >= 75
		    for (let i = 0; i < cells.length; i += 1) {
		      const lit = i < litCount
		      cells[i].setAttribute('data-lit', lit ? 'on' : 'off')
		      cells[i].setAttribute('data-head', lit && i === litCount - 1 ? 'on' : 'off')
		      cells[i].setAttribute('data-hot', lit && isHot && i >= Math.floor(cells.length * 0.72) ? 'on' : 'off')
		    }
		  }

		  const syncOpsCoreMatrix = () => {
		    if (opsCoreGrid === null) return
		    const cores = Array.isArray(opsState.cores) && opsState.cores.length > 0 ? opsState.cores : null
		    const count = Math.max(8, Math.min(24, cores ? cores.length : (opsState.threads > 0 ? Math.min(24, opsState.threads) : 12)))
		    if (opsCoreEls.length !== count) {
		      opsCoreGrid.textContent = ''
		      opsCoreEls = []
		      for (let i = 0; i < count; i += 1) {
		        const slot = document.createElement('span')
		        slot.className = 'c-ueg-ops-core-slot'
		        const blade = document.createElement('i')
		        blade.className = 'c-ueg-ops-core-blade'
		        slot.appendChild(blade)
		        opsCoreGrid.appendChild(slot)
		        opsCoreEls.push(blade)
		      }
		    }
		    for (let i = 0; i < opsCoreEls.length; i += 1) {
		      const raw = cores ? Number(cores[i] || 0) : Math.max(5, opsState.cpu * (0.65 + ((i * 37) % 10) * 0.07))
		      const pct = Math.max(12, Math.min(100, raw))
		      opsCoreEls[i].style.height = pct.toFixed(0) + '%'
		      opsCoreEls[i].setAttribute('data-hot', raw >= 70 ? 'on' : 'off')
		      opsCoreEls[i].setAttribute('data-warm', raw >= 35 && raw < 70 ? 'on' : 'off')
		    }
		  }

		  const readUegRgbVar = (name, fallback) => {
		    try {
		      const raw = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()
		      if (raw && /^\d+\s*,\s*\d+\s*,\s*\d+$/.test(raw)) return raw
		    } catch { /* ignore */ }
		    return fallback
		  }

		  /** 终末地重工业战术信号分析仪（硬朗工程标尺网格 + 分段重工脉冲列 + 折线峰值包络 + 方形准星写头）。 */
		  const drawOpsScope = (ms) => {
		    if (opsScopeCanvas === null || typeof opsScopeCanvas.getContext !== 'function') return
		    const ctx2 = opsScopeCanvas.getContext('2d')
		    if (ctx2 === null) return
		    const rect = typeof opsScopeCanvas.getBoundingClientRect === 'function' ? opsScopeCanvas.getBoundingClientRect() : null
		    const cssW = rect && rect.width > 24 ? rect.width : 210
		    const cssH = rect && rect.height > 16 ? rect.height : 56
		    const dpr = Math.min(window.devicePixelRatio || 1, 2)
		    const pw = Math.max(2, Math.round(cssW * dpr))
		    const ph = Math.max(2, Math.round(cssH * dpr))
		    if (opsScopeCanvas.width !== pw || opsScopeCanvas.height !== ph) {
		      opsScopeCanvas.width = pw
		      opsScopeCanvas.height = ph
		    }

		    ctx2.save()
		    ctx2.scale(dpr, dpr)
		    ctx2.clearRect(0, 0, cssW, cssH)

		    const isLight = document.documentElement.getAttribute('data-550c-tone') === 'light'
		    const accentRgb = readUegRgbVar('--u-accent-rgb', isLight ? '26, 86, 158' : '220, 226, 234')
		    const inkRgb = readUegRgbVar('--u-ink-rgb', isLight ? '20, 32, 50' : '236, 240, 246')
		    const active = opsState.working || (opsState.tps !== null && opsState.tps >= 0.05)
		    const t = (ms || 0) * 0.001
		    const motion = !reducedMotion()

		    for (let i = 0; i < OPS_SPARK_SLOTS; i += 1) {
		      const target = opsHistory[i] ?? 14
		      opsScopeSmooth[i] += (target - opsScopeSmooth[i]) * (motion ? 0.18 : 1)
		    }

		    const padL = 18
		    const padR = 7
		    const padT = 6
		    const baseY = cssH - 6.5
		    const spanW = Math.max(24, cssW - padL - padR)
		    const spanH = Math.max(16, baseY - padT)

		    // 1) 重工业工程坐标系：左端刻度标尺（100 / 50 / 00）+ 十字定位点 `+` + 硬朗底轨标尺
		    ctx2.font = '7px monospace'
		    ctx2.textBaseline = 'middle'
		    ctx2.fillStyle = 'rgba(' + inkRgb + ', ' + (isLight ? '0.42' : '0.34') + ')'
		    ctx2.fillText('100', 1, padT + 2)
		    ctx2.fillText('50', 4, padT + spanH * 0.50)
		    ctx2.fillText('00', 4, baseY)

		    // 十字校准网格 `+`
		    ctx2.strokeStyle = 'rgba(' + inkRgb + ', ' + (isLight ? '0.16' : '0.14') + ')'
		    ctx2.lineWidth = 1
		    for (let gx = 0; gx <= 4; gx += 1) {
		      const x = Math.round(padL + (gx / 4) * spanW) + 0.5
		      for (let gy = 0; gy <= 2; gy += 1) {
		        const y = Math.round(padT + (gy / 2) * spanH) + 0.5
		        ctx2.beginPath()
		        ctx2.moveTo(x - 2, y)
		        ctx2.lineTo(x + 2, y)
		        ctx2.moveTo(x, y - 2)
		        ctx2.lineTo(x, y + 2)
		        ctx2.stroke()
		      }
		    }

		    // 底部机械基准轨（实线 + 等分短刻齿）
		    ctx2.strokeStyle = 'rgba(' + inkRgb + ', ' + (isLight ? '0.26' : '0.22') + ')'
		    ctx2.beginPath()
		    ctx2.moveTo(padL, baseY + 0.5)
		    ctx2.lineTo(padL + spanW, baseY + 0.5)
		    ctx2.stroke()

		    // 2) 28 列硬朗重工脉冲柱 + 折线包络（终末地硬边工程仪器质感，拒绝软飘模糊弧线）
		    const BARS = 28
		    const stepW = spanW / BARS
		    const barW = Math.max(1.8, stepW * 0.52)
		    const scanIdx = motion ? ((t * 9.5) % (BARS + 8)) : BARS * 0.72
		    const rttFactor = opsState.rtt !== null ? Math.min(1, opsState.rtt / 36) : 0.14
		    const pts = []

		    for (let i = 0; i < BARS; i += 1) {
		      const u = i / (BARS - 1)
		      const histNorm = (opsScopeSmooth[i] ?? 14) / 100
		      let amp
		      if (active) {
		        const wave = motion ? Math.sin(u * 17.0 - t * 7.0) * 0.08 + Math.cos(u * 31.0 - t * 12.0) * 0.04 : 0
		        const tpsBoost = opsState.tps !== null ? Math.min(1, opsState.tps / 170) : 0.58
		        amp = Math.max(0.14, Math.min(0.95, histNorm * 0.70 + tpsBoost * 0.30 + wave))
		      } else {
		        const dScan = i - scanIdx
		        const sweep = Math.exp(-dScan * dScan * 0.22) * (0.26 + rttFactor * 0.16)
		        const base = 0.14 + Math.min(0.24, histNorm * 0.28)
		        const stepOsc = motion ? Math.sin(i * 0.65 - t * 2.1) * 0.045 : Math.sin(i * 0.65) * 0.04
		        amp = Math.max(0.08, Math.min(0.74, base + stepOsc + sweep))
		      }

		      const cx = padL + (i + 0.5) * stepW
		      const bh = Math.max(2, amp * spanH)
		      const topY = baseY - bh
		      pts.push({ x: cx, y: topY, amp })

		      // 柱体分节刻块（冷钢实色底 + 顶端高亮钛白帽沿）
		      const alpha = (active ? 0.28 : 0.18) + amp * (active ? 0.36 : 0.24)
		      ctx2.fillStyle = 'rgba(' + accentRgb + ', ' + alpha.toFixed(3) + ')'
		      ctx2.fillRect(cx - barW * 0.5, topY + 2, barW, Math.max(1, bh - 2))

		      // 顶部硬边金属帽沿
		      ctx2.fillStyle = 'rgba(' + accentRgb + ', ' + Math.min(0.96, alpha + 0.38).toFixed(3) + ')'
		      ctx2.fillRect(cx - barW * 0.5, topY, barW, 1.5)
		    }

		    // 3) 硬朗折线信号包络（直棱折线，不模糊柔化，突显重工业仪表的精准冷峻）
		    ctx2.beginPath()
		    for (let i = 0; i < pts.length; i += 1) {
		      if (i === 0) ctx2.moveTo(pts[i].x, pts[i].y)
		      else ctx2.lineTo(pts[i].x, pts[i].y)
		    }
		    ctx2.strokeStyle = 'rgba(' + accentRgb + ', ' + (active ? '0.96' : '0.82') + ')'
		    ctx2.lineWidth = active ? 1.35 : 1.1
		    ctx2.stroke()

		    // 4) 右端硬边方形工业准星写头（取代圆形模糊光点）
		    const head = pts[pts.length - 1]
		    ctx2.strokeStyle = 'rgba(' + accentRgb + ', ' + (isLight ? '0.32' : '0.36') + ')'
		    ctx2.lineWidth = 1
		    ctx2.beginPath()
		    ctx2.moveTo(Math.round(head.x) + 0.5, padT)
		    ctx2.lineTo(Math.round(head.x) + 0.5, baseY)
		    ctx2.stroke()

		    ctx2.fillStyle = isLight ? 'rgba(' + accentRgb + ', 1)' : '#ffffff'
		    ctx2.fillRect(head.x - 2.2, head.y - 2.2, 4.4, 4.4)
		    ctx2.strokeStyle = 'rgba(' + accentRgb + ', 0.72)'
		    ctx2.strokeRect(head.x - 4.2, head.y - 4.2, 8.4, 8.4)

		    ctx2.restore()
		  }

		  const syncOpsReadouts = () => {
		    if (opsRoot === null) return
		    if (opsClockEl !== null) opsClockEl.textContent = uegFormatClock()
		    if (opsLinkPill !== null) {
		      opsLinkPill.textContent = opsState.linked && opsState.rtt !== null ? opsState.rtt + 'MS' : 'LOCAL'
		      opsLinkPill.setAttribute('data-live', opsState.linked ? 'on' : 'off')
		    }
		    const active = opsState.working || (opsState.tps !== null && opsState.tps >= 0.05)
		    if (opsEngStateEl !== null) {
		      opsEngStateEl.textContent = active ? 'WANDERING EARTH // BOOST' : 'WANDERING EARTH'
		      opsEngStateEl.setAttribute('data-hot', active ? 'on' : 'off')
		    }
		    const thrust = 150.0 + (opsState.cpu * 0.14) + (active ? 18.6 : 0)
		    if (opsThrustEl !== null) opsThrustEl.textContent = thrust.toFixed(1) + ' TN'
		    if (opsRateEl !== null) {
		      const baseTag = opsEarthMode === 'particle' ? '32K PTS' : '10K ENG'
		      opsRateEl.textContent = opsState.tps !== null && opsState.tps >= 0.05
		        ? opsState.tps.toFixed(opsState.tps >= 100 ? 0 : 1) + ' T/S'
		        : active ? 'OVERDRIVE' : baseTag
		    }
		    if (opsUpStateEl !== null) {
		      opsUpStateEl.textContent = opsState.tps !== null && opsState.tps >= 0.05 ? 'STREAMING' : active ? 'ENGAGED' : 'STANDBY'
		      opsUpStateEl.setAttribute('data-hot', active ? 'on' : 'off')
		    }
		    if (opsUpDotEl !== null) {
		      opsUpDotEl.setAttribute('data-hot', active ? 'on' : 'off')
		    }
		    if (opsUpValEl !== null) {
		      opsUpValEl.textContent = opsState.tps !== null && opsState.tps >= 0.05
		        ? opsState.tps.toFixed(opsState.tps >= 100 ? 0 : 1) + ' T/S'
		        : opsState.linked && opsState.rtt !== null ? opsState.rtt + ' ms' : '-- T/S'
		    }
		    const cpuPct = Math.max(0, Math.min(100, opsState.cpu))
		    if (opsCpuNum !== null) opsCpuNum.textContent = String(Math.round(cpuPct)).padStart(2, '0') + '%'
		    if (opsCpuSub !== null) opsCpuSub.textContent = opsState.threads > 0 ? opsState.threads + 'T' : 'LOAD'
		    setOpsBlockMeter(opsCpuCells, cpuPct)

		    const memPct = opsState.memTotal > 0 ? Math.max(0, Math.min(100, (opsState.memUsed / opsState.memTotal) * 100)) : 0
		    if (opsMemNum !== null) opsMemNum.textContent = opsState.memUsed.toFixed(1) + 'G'
		    if (opsMemSub !== null) {
		      opsMemSub.textContent = opsState.memTotal > 0
		        ? Math.round(memPct) + '%/' + Math.round(opsState.memTotal) + 'G'
		        : 'ALLOC'
		    }
		    setOpsBlockMeter(opsMemCells, memPct)

		    if (opsMetaEl !== null) {
		      const thr = opsState.threads > 0 ? opsState.threads + 'T' : '--T'
		      opsMetaEl.textContent = thr + ' · HEAP ' + Math.round(opsState.heap) + 'M'
		    }
		    syncOpsCoreMatrix()
		    syncOpsChannel()
		    drawOpsScope(typeof performance !== 'undefined' ? performance.now() : Date.now())
		  }

		  const syncOpsTps = (detail) => {
		    const working = Boolean(detail && detail.working)
		    const rate = detail && typeof detail.rate === 'number' ? detail.rate : null
		    opsState.working = working
		    opsState.tps = working && rate !== null && rate >= 0.05 ? rate : null
		    if (working && !opsPrevWorking) {
		      pushOpsLog('UPLINK ENGAGED' + (opsState.tps !== null ? ' · ' + opsState.tps.toFixed(0) + ' T/S' : ''), true)
		    } else if (!working && opsPrevWorking) {
		      pushOpsLog('UPLINK STANDBY · CHANNEL IDLE', false)
		    }
		    opsPrevWorking = working
		    if (working && opsState.tps !== null) {
		      opsHistory.shift()
		      opsHistory.push(Math.max(24, Math.min(100, (opsState.tps / 240) * 100)))
		    }
		    syncOpsReadouts()
		  }

		  const isOpsVisible = () => {
		    if (isDisposed() || document.hidden || opsRoot === null || !opsRoot.isConnected) return false
		    if (opsRoot.getAttribute('data-collapsed') === '1') return false
		    return true
		  }

		  const pollOpsMetrics = async () => {
		    if (!isOpsVisible()) return
		    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now()
		    try {
		      const res = await fetch('/dsh-550c-skin/metrics', { cache: 'no-store' })
		      if (!res.ok) throw new Error('status ' + res.status)
		      const data = await res.json()
		      const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
		      opsState.linked = true
		      opsState.rtt = Math.max(1, Math.round(now - t0))
		      opsState.cpu = typeof data?.cpu?.load === 'number' ? data.cpu.load : 0
		      opsState.cores = Array.isArray(data?.cpu?.cores) ? data.cpu.cores : []
		      opsState.threads = Number(data?.cpu?.count || opsState.cores.length || 0)
		      opsState.memTotal = Number(data?.mem?.total || 0) / 1e9
		      opsState.memUsed = Math.max(0, Number(data?.mem?.total || 0) - Number(data?.mem?.free || 0)) / 1e9
		      opsState.heap = Number(data?.mem?.heap || 0) / 1048576
		      if (!opsHistorySeeded) {
		        opsHistorySeeded = true
		        for (let i = 0; i < OPS_SPARK_SLOTS; i += 1) {
		          const sample = opsState.cores.length > 0
		            ? Number(opsState.cores[i % opsState.cores.length] || opsState.cpu)
		            : opsState.cpu
		          opsHistory[i] = Math.max(12, Math.min(100, sample))
		        }
		      } else if (!opsState.working) {
		        opsHistory.shift()
		        opsHistory.push(Math.max(10, Math.min(100, opsState.cpu)))
		      }
		      if (opsPrevLinked !== true) {
		        opsPrevLinked = true
		        pushOpsLog('HOST TELEMETRY · ' + opsState.rtt + 'ms · ' + (opsState.threads || 0) + 'T', true)
		      }
		    } catch {
		      opsState.linked = false
		      opsState.rtt = null
		      if (opsPrevLinked === true) {
		        opsPrevLinked = false
		        pushOpsLog('HOST ROUTE STANDBY · LOCAL MODE', false)
		      }
		    }
		    syncOpsReadouts()
		  }

		  const initOpsWebgl = () => {
		    if (opsGl !== null) return opsGlProg !== null
		    if (opsCanvas === null || typeof opsCanvas.getContext !== 'function') return false
		    const gl = opsCanvas.getContext('webgl', { alpha: true, depth: true, antialias: false, premultipliedAlpha: true })
		    if (gl === null) return false
		    const compile = (type, src) => {
		      const sh = gl.createShader(type)
		      if (!sh) return null
		      gl.shaderSource(sh, src)
		      gl.compileShader(sh)
		      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
		        gl.deleteShader(sh)
		        return null
		      }
		      return sh
		    }
		    const vs = compile(gl.VERTEX_SHADER, UEG_OPS_VERT_SRC)
		    const fs = compile(gl.FRAGMENT_SHADER, UEG_OPS_FRAG_SRC)
		    if (!vs || !fs) return false
		    const prog = gl.createProgram()
		    gl.attachShader(prog, vs)
		    gl.attachShader(prog, fs)
		    gl.bindAttribLocation(prog, 0, 'a_pos')
		    gl.linkProgram(prog)
		    gl.deleteShader(vs)
		    gl.deleteShader(fs)
		    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
		      gl.deleteProgram(prog)
		      return false
		    }
		    const buf = gl.createBuffer()
		    gl.bindBuffer(gl.ARRAY_BUFFER, buf)
		    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

		    // 同步初始化第二渲染管线：32,000 GPU 3D 纯粒子构成流浪地球（实体深度粒子球 + 加法发光尾流）
		    let ptProg = null
		    let ptBuf = null
		    let ptBodyCount = 0
		    let ptGlowCount = 0
		    let ptLocs = null
		    const pvs = compile(gl.VERTEX_SHADER, UEG_OPS_PT_VERT_SRC)
		    const pfs = compile(gl.FRAGMENT_SHADER, UEG_OPS_PT_FRAG_SRC)
		    if (pvs && pfs) {
		      const pp = gl.createProgram()
		      gl.attachShader(pp, pvs)
		      gl.attachShader(pp, pfs)
		      gl.bindAttribLocation(pp, 0, 'a_p0')
		      gl.bindAttribLocation(pp, 1, 'a_p1')
		      gl.bindAttribLocation(pp, 2, 'a_col')
		      gl.linkProgram(pp)
		      gl.deleteShader(pvs)
		      gl.deleteShader(pfs)
		      if (gl.getProgramParameter(pp, gl.LINK_STATUS)) {
		        const built = buildUegOpsParticleData()
		        const pb = gl.createBuffer()
		        gl.bindBuffer(gl.ARRAY_BUFFER, pb)
		        gl.bufferData(gl.ARRAY_BUFFER, built.data, gl.STATIC_DRAW)
		        ptProg = pp
		        ptBuf = pb
		        ptBodyCount = built.bodyCount
		        ptGlowCount = built.glowCount
		        ptLocs = {
		          res: gl.getUniformLocation(pp, 'u_res'),
		          dpr: gl.getUniformLocation(pp, 'u_dpr'),
		          time: gl.getUniformLocation(pp, 'u_time'),
		          power: gl.getUniformLocation(pp, 'u_power'),
		          yaw: gl.getUniformLocation(pp, 'u_yaw'),
		          pitch: gl.getUniformLocation(pp, 'u_pitch'),
		          mode: gl.getUniformLocation(pp, 'u_mode'),
		          light: gl.getUniformLocation(pp, 'u_light'),
		        }
		      } else {
		        gl.deleteProgram(pp)
		      }
		    }

		    opsGl = gl
		    opsGlProg = prog
		    opsGlBuf = buf
		    opsGlLocs = {
		      res: gl.getUniformLocation(prog, 'u_res'),
		      time: gl.getUniformLocation(prog, 'u_time'),
		      power: gl.getUniformLocation(prog, 'u_power'),
		      yaw: gl.getUniformLocation(prog, 'u_yaw'),
		      pitch: gl.getUniformLocation(prog, 'u_pitch'),
		      mode: gl.getUniformLocation(prog, 'u_mode'),
		      light: gl.getUniformLocation(prog, 'u_light'),
		    }
		    opsPtProg = ptProg
		    opsPtBuf = ptBuf
		    opsPtBodyCount = ptBodyCount
		    opsPtGlowCount = ptGlowCount
		    opsPtLocs = ptLocs
		    return true
		  }

		  const resizeOpsCanvas = () => {
		    if (opsCanvas === null || typeof opsCanvas.getBoundingClientRect !== 'function') return false
		    const rect = opsCanvas.getBoundingClientRect()
		    if (!(rect.width > 24) || !(rect.height > 24)) return false
		    opsDpr = Math.min(window.devicePixelRatio || 1, 2)
		    const w = Math.round(rect.width * opsDpr)
		    const h = Math.round(rect.height * opsDpr)
		    if (Math.abs(opsCanvas.width - w) > 2 || Math.abs(opsCanvas.height - h) > 2) {
		      opsCanvas.width = w
		      opsCanvas.height = h
		      opsCanvasW = w
		      opsCanvasH = h
		    }
		    return initOpsWebgl() && opsCanvasW > 2
		  }

		  const drawOpsRadar = (ms) => {
		    if (!resizeOpsCanvas() || opsGl === null || opsGlProg === null) return
		    const gl = opsGl
		    const overdrive = opsState.working || (opsState.tps !== null && opsState.tps >= 0.05)
		    const targetPower = Math.max(0.28, Math.min(1, 0.34 + (opsState.cpu || 18) / 180 + (overdrive ? 0.38 : 0)))
		    opsSmoothPower += (targetPower - opsSmoothPower) * 0.08

		    // 写实模式 (0) ↔ 粒子模式 (1) 平滑星尘变形插值
		    const targetMode = opsEarthMode === 'particle' ? 1.0 : 0.0
		    if (Math.abs(targetMode - opsModeBlend) < 0.004) opsModeBlend = targetMode
		    else opsModeBlend += (targetMode - opsModeBlend) * 0.14

		    // 平滑阻尼插值鼠标拖拽角，辅以极其克制的深空微呼吸偏航
		    opsYaw += (opsTargetYaw - opsYaw) * 0.12
		    opsPitch += (opsTargetPitch - opsPitch) * 0.12
		    const tSec = ms * 0.001
		    const liveYaw = opsYaw + Math.sin(tSec * 0.28) * 0.025
		    const livePitch = opsPitch + Math.cos(tSec * 0.22) * 0.018

		    const isLight = document.documentElement.getAttribute('data-550c-tone') === 'light'
		    const lightFlag = isLight ? 1.0 : 0.0

		    gl.viewport(0, 0, opsCanvasW, opsCanvasH)
		    gl.clearColor(0, 0, 0, 0)
		    gl.clearDepth(1.0)
		    gl.depthMask(true)
		    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)

		    // Pass 1: 全屏写实着色器（粒子模式全透明跳过，保证粒子模式 100% 纯粒子零底图作弊）
		    if (opsModeBlend < 0.995) {
		      gl.disable(gl.DEPTH_TEST)
		      gl.disable(gl.BLEND)
		      gl.useProgram(opsGlProg)
		      gl.bindBuffer(gl.ARRAY_BUFFER, opsGlBuf)
		      gl.enableVertexAttribArray(0)
		      gl.disableVertexAttribArray(1)
		      gl.disableVertexAttribArray(2)
		      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
		      gl.uniform2f(opsGlLocs.res, opsCanvasW, opsCanvasH)
		      gl.uniform1f(opsGlLocs.time, tSec)
		      gl.uniform1f(opsGlLocs.power, opsSmoothPower)
		      gl.uniform1f(opsGlLocs.yaw, liveYaw)
		      gl.uniform1f(opsGlLocs.pitch, livePitch)
		      gl.uniform1f(opsGlLocs.mode, opsModeBlend)
		      gl.uniform1f(opsGlLocs.light, lightFlag)
		      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
		    }

		    // Pass 2: 32,000 GPU 3D 纯粒子构成流浪地球
		    if (opsModeBlend > 0.005 && opsPtProg !== null && opsPtBuf !== null && opsPtBodyCount > 0) {
		      gl.useProgram(opsPtProg)
		      gl.bindBuffer(gl.ARRAY_BUFFER, opsPtBuf)
		      gl.enableVertexAttribArray(0)
		      gl.enableVertexAttribArray(1)
		      gl.enableVertexAttribArray(2)
		      gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 44, 0)
		      gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 44, 16)
		      gl.vertexAttribPointer(2, 3, gl.FLOAT, false, 44, 32)
		      gl.uniform2f(opsPtLocs.res, opsCanvasW, opsCanvasH)
		      gl.uniform1f(opsPtLocs.dpr, opsDpr)
		      gl.uniform1f(opsPtLocs.time, tSec)
		      gl.uniform1f(opsPtLocs.power, opsSmoothPower)
		      gl.uniform1f(opsPtLocs.yaw, liveYaw)
		      gl.uniform1f(opsPtLocs.pitch, livePitch)
		      gl.uniform1f(opsPtLocs.mode, opsModeBlend)
		      gl.uniform1f(opsPtLocs.light, lightFlag)

		      // Pass 2A: 22,600 颗实体地球 + 远星微粒（开启硬件深度测试与写入，立体雕塑感十足、前遮后）
		      gl.enable(gl.DEPTH_TEST)
		      gl.depthFunc(gl.LEQUAL)
		      gl.depthMask(true)
		      gl.enable(gl.BLEND)
		      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		      gl.drawArrays(gl.POINTS, 0, opsPtBodyCount)

		      // Pass 2B: 9,400 颗引擎火炬与 16 股丝绸粒子彗尾（深色加法辉光 / 浅色预乘蓝图墨迹）
		      if (opsPtGlowCount > 0) {
		        gl.depthMask(false)
		        if (isLight) {
		          gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		        } else {
		          gl.blendFuncSeparate(gl.ONE, gl.ONE, gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		        }
		        gl.drawArrays(gl.POINTS, opsPtBodyCount, opsPtGlowCount)
		      }
		      gl.depthMask(true)
		      gl.disable(gl.DEPTH_TEST)
		      gl.disable(gl.BLEND)
		    }
		  }

		  const opsFrame = () => {
		    if (isDisposed()) { opsRaf = null; return }
		    opsRaf = window.requestAnimationFrame(opsFrame)
		    if (!isOpsVisible()) return
		    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
		    if (reducedMotion() && opsLastDraw > 0) return
		    if (opsLastDraw > 0 && now - opsLastDraw < 42) return
		    opsLastDraw = now
		    drawOpsRadar(now)
		    drawOpsScope(now)
		  }

		  const restoreOpsScroll = () => {
		    for (const item of opsScrollPatched) {
		      item.el.style.overflowY = item.overflowY
		      item.el.style.minHeight = item.minHeight
		      item.el.style.scrollbarGutter = item.gutter
		    }
		    opsScrollPatched.length = 0
		  }

		  const ensureOpsScrollable = () => {
		    const panel = document.querySelector('[data-rightbar-col], [data-sidebar-right-panel]')
		    if (panel === null || panel.clientWidth < 120) return
		    let target = null
		    let el =
		      panel.querySelector('[data-sidebar-right-guide], [class*="_guide"]') ??
		      panel.querySelector('[class*="tabBody"], [data-dockkit-pane-body], [class*="_tabHostBody"]')
		    while (el !== null && el !== document.body && el !== document.documentElement) {
		      const cs = typeof window.getComputedStyle === 'function' ? window.getComputedStyle(el) : null
		      const scrolls = cs !== null && (cs.overflowY === 'auto' || cs.overflowY === 'scroll')
		      if (!scrolls && el.scrollHeight > el.clientHeight + 2) { target = el; break }
		      el = el.parentElement
		    }
		    if (target !== null) {
		      if (opsScrollPatched.length === 1 && opsScrollPatched[0].el === target) return
		      restoreOpsScroll()
		      opsScrollPatched.push({
		        el: target,
		        overflowY: target.style.overflowY,
		        minHeight: target.style.minHeight,
		        gutter: target.style.scrollbarGutter,
		      })
		      target.style.overflowY = 'auto'
		      target.style.minHeight = '0'
		      target.style.scrollbarGutter = 'stable'
		    }
		  }

		  const buildOpsDeck = () => {
		    const root = document.createElement('section')
		    root.className = 'c-ueg-ops'
		    root.setAttribute('aria-label', 'UEG 轨道作战与行星推力统筹台')

		    // 1) 指挥抬头
		    const head = document.createElement('div')
		    head.className = 'c-ueg-ops-head'
		    const headL = document.createElement('div')
		    headL.className = 'c-ueg-ops-head-l'
		    const seal = document.createElement('img')
		    seal.className = 'c-ueg-ops-seal'
		    seal.src = UEG_ASSETS.seal
		    seal.alt = ''
		    seal.draggable = false
		    const title = document.createElement('span')
		    title.className = 'c-ueg-ops-title'
		    title.textContent = 'UEG // OPS DECK'
		    const permit = document.createElement('span')
		    permit.className = 'c-ueg-ops-permit'
		    headL.appendChild(seal)
		    headL.appendChild(title)
		    headL.appendChild(permit)

		    const headR = document.createElement('div')
		    headR.className = 'c-ueg-ops-head-r'
		    const linkPill = document.createElement('span')
		    linkPill.className = 'c-ueg-ops-link'
		    linkPill.textContent = 'LOCAL'
		    const clock = document.createElement('b')
		    clock.className = 'c-ueg-ops-clock'
		    clock.textContent = uegFormatClock()
		    headR.appendChild(linkPill)
		    headR.appendChild(clock)
		    head.appendChild(headL)
		    head.appendChild(headR)
		    root.appendChild(head)

		    // 2) 3D 侧视全息流浪地球（WebGL 实时渲染：同心推力极面引擎阵列 + 球面全息网格 + 侧向体积蓝光推力羽流，支持拖拽旋转检视）
		    const radar = document.createElement('div')
		    radar.className = 'c-ueg-ops-radar'
		    const rTop = document.createElement('div')
		    rTop.className = 'c-ueg-ops-rmeta c-ueg-ops-rmeta-top'
		    const engState = document.createElement('span')
		    engState.className = 'c-ueg-ops-rtag'
		    engState.textContent = 'WANDERING EARTH'
		    const thrust = document.createElement('b')
		    thrust.className = 'c-ueg-ops-rval'
		    thrust.textContent = '150.0 TN'
		    rTop.appendChild(engState)
		    rTop.appendChild(thrust)

		    const canvas = document.createElement('canvas')
		    canvas.className = 'c-ueg-ops-canvas'
		    if (typeof canvas.addEventListener === 'function') {
		      canvas.addEventListener('pointerdown', (ev) => {
		        opsDragActive = true
		        opsDragLastX = ev.clientX
		        opsDragLastY = ev.clientY
		        if (typeof canvas.setPointerCapture === 'function') {
		          try { canvas.setPointerCapture(ev.pointerId) } catch { /* ignore */ }
		        }
		      })
		      canvas.addEventListener('pointermove', (ev) => {
		        if (!opsDragActive) return
		        const dx = ev.clientX - opsDragLastX
		        const dy = ev.clientY - opsDragLastY
		        opsDragLastX = ev.clientX
		        opsDragLastY = ev.clientY
		        opsTargetYaw = Math.max(-0.82, Math.min(0.82, opsTargetYaw - dx * 0.009))
		        opsTargetPitch = Math.max(-0.45, Math.min(0.45, opsTargetPitch + dy * 0.007))
		      })
		      const endDrag = () => { opsDragActive = false }
		      canvas.addEventListener('pointerup', endDrag)
		      canvas.addEventListener('pointercancel', endDrag)
		      canvas.addEventListener('dblclick', () => {
		        opsTargetYaw = 0.0
		        opsTargetPitch = 0.0
		      })
		    }

		    const rBot = document.createElement('div')
		    rBot.className = 'c-ueg-ops-rmeta c-ueg-ops-rmeta-bot'
		    const vec = document.createElement('span')
		    vec.className = 'c-ueg-ops-rtag'
		    vec.textContent = 'SOLAR ESCAPE · 4.22 LY'
		    const rate = document.createElement('b')
		    rate.className = 'c-ueg-ops-rval'
		    rate.textContent = '10K ENG'
		    rBot.appendChild(vec)
		    rBot.appendChild(rate)

		    radar.appendChild(rTop)
		    radar.appendChild(canvas)
		    radar.appendChild(rBot)
		    root.appendChild(radar)

		    // 3) 右侧任务遥测：终末地冷钢重工信号分析仪 + 双切角机械分段荷载模块 + 逐核工业矩阵
		    const tele = document.createElement('div')
		    tele.className = 'c-ueg-ops-tele'

		    // 3A. 01 // NEURAL UPLINK（反白编号章 + 切角状态锁 + 工程标尺脉冲分析仪）
		    const modUp = document.createElement('div')
		    modUp.className = 'c-ueg-ops-mod c-ueg-ops-mod-up'
		    const modUpHead = document.createElement('div')
		    modUpHead.className = 'c-ueg-ops-modhead'
		    const upHeadGrp = document.createElement('div')
		    upHeadGrp.className = 'c-ueg-ops-headgrp'
		    const upIdx = document.createElement('span')
		    upIdx.className = 'c-ueg-ops-idx'
		    upIdx.textContent = '01'
		    const modUpLbl = document.createElement('span')
		    modUpLbl.textContent = 'UPLINK'
		    const upDot = document.createElement('i')
		    upDot.className = 'c-ueg-ops-dot'
		    const upState = document.createElement('strong')
		    upState.className = 'c-ueg-ops-upstate'
		    upState.textContent = 'STANDBY'
		    upHeadGrp.appendChild(upIdx)
		    upHeadGrp.appendChild(modUpLbl)
		    upHeadGrp.appendChild(upDot)
		    upHeadGrp.appendChild(upState)
		    const upVal = document.createElement('b')
		    upVal.className = 'c-ueg-ops-modnum'
		    upVal.textContent = '-- T/S'
		    modUpHead.appendChild(upHeadGrp)
		    modUpHead.appendChild(upVal)

		    const scopeWrap = document.createElement('div')
		    scopeWrap.className = 'c-ueg-ops-scope-wrap'
		    const scopeCanvas = document.createElement('canvas')
		    scopeCanvas.className = 'c-ueg-ops-scope'
		    scopeCanvas.setAttribute('aria-hidden', 'true')
		    scopeWrap.appendChild(scopeCanvas)

		    const chFoot = document.createElement('div')
		    chFoot.className = 'c-ueg-ops-chfoot'
		    const chanL = document.createElement('span')
		    chanL.className = 'c-ueg-ops-chan-l'
		    const chanR = document.createElement('span')
		    chanR.className = 'c-ueg-ops-chan-r'
		    chFoot.appendChild(chanL)
		    chFoot.appendChild(chanR)

		    modUp.appendChild(modUpHead)
		    modUp.appendChild(scopeWrap)
		    modUp.appendChild(chFoot)
		    tele.appendChild(modUp)

		    // 3B. 02 // NODE COMPUTE（双切角重工哑光板 + 12 格机械分段能量块阵 + 逐核工业矩阵）
		    const modNode = document.createElement('div')
		    modNode.className = 'c-ueg-ops-mod c-ueg-ops-mod-node'
		    const modNodeHead = document.createElement('div')
		    modNodeHead.className = 'c-ueg-ops-modhead'
		    const nodeHeadGrp = document.createElement('div')
		    nodeHeadGrp.className = 'c-ueg-ops-headgrp'
		    const nodeIdx = document.createElement('span')
		    nodeIdx.className = 'c-ueg-ops-idx'
		    nodeIdx.textContent = '02'
		    const modNodeLbl = document.createElement('span')
		    modNodeLbl.textContent = 'NODE COMPUTE'
		    nodeHeadGrp.appendChild(nodeIdx)
		    nodeHeadGrp.appendChild(modNodeLbl)
		    const modMeta = document.createElement('em')
		    modMeta.className = 'c-ueg-ops-meta'
		    modMeta.textContent = '--T · HEAP 0M'
		    modNodeHead.appendChild(nodeHeadGrp)
		    modNodeHead.appendChild(modMeta)

		    const makeIndSlab = (keyCode, initVal, initSub) => {
		      const slab = document.createElement('div')
		      slab.className = 'c-ueg-ops-slab'
		      const top = document.createElement('div')
		      top.className = 'c-ueg-ops-slab-top'
		      const k = document.createElement('span')
		      k.className = 'c-ueg-ops-slab-key'
		      k.textContent = keyCode
		      const sub = document.createElement('em')
		      sub.className = 'c-ueg-ops-slab-sub'
		      sub.textContent = initSub
		      top.appendChild(k)
		      top.appendChild(sub)

		      const val = document.createElement('b')
		      val.className = 'c-ueg-ops-slab-val'
		      val.textContent = initVal

		      const bar = document.createElement('div')
		      bar.className = 'c-ueg-ops-blocks'
		      const cells = []
		      for (let i = 0; i < 12; i += 1) {
		        const cell = document.createElement('i')
		        cell.className = 'c-ueg-ops-block'
		        cell.setAttribute('data-lit', 'off')
		        bar.appendChild(cell)
		        cells.push(cell)
		      }
		      slab.appendChild(top)
		      slab.appendChild(val)
		      slab.appendChild(bar)
		      return { el: slab, val, sub, cells }
		    }

		    const slabs = document.createElement('div')
		    slabs.className = 'c-ueg-ops-slabs'
		    const cpuSlab = makeIndSlab('CPU', '00%', 'LOAD')
		    const memSlab = makeIndSlab('MEM', '0.0G', 'ALLOC')
		    slabs.appendChild(cpuSlab.el)
		    slabs.appendChild(memSlab.el)

		    const coresRow = document.createElement('div')
		    coresRow.className = 'c-ueg-ops-cores'
		    const coresLbl = document.createElement('span')
		    coresLbl.className = 'c-ueg-ops-cores-lbl'
		    coresLbl.textContent = 'CORES'
		    const coresGrid = document.createElement('div')
		    coresGrid.className = 'c-ueg-ops-cores-grid'
		    coresRow.appendChild(coresLbl)
		    coresRow.appendChild(coresGrid)

		    modNode.appendChild(modNodeHead)
		    modNode.appendChild(slabs)
		    modNode.appendChild(coresRow)
		    tele.appendChild(modNode)
		    root.appendChild(tele)

		    // 4) 终末地重工切角机械切换面板（带 01/02/03 工程索引编号）
		    const ctrl = document.createElement('div')
		    ctrl.className = 'c-ueg-ops-ctrl'
		    const makeCtrlBtn = (idxCode, k, initVal, onClick) => {
		      const b = document.createElement('button')
		      b.type = 'button'
		      b.className = 'c-ueg-ops-cbtn'
		      const headLine = document.createElement('div')
		      headLine.className = 'c-ueg-ops-chead'
		      const bi = document.createElement('em')
		      bi.className = 'c-ueg-ops-cidx'
		      bi.textContent = idxCode
		      const bk = document.createElement('span')
		      bk.className = 'c-ueg-ops-ckey'
		      bk.textContent = k
		      headLine.appendChild(bi)
		      headLine.appendChild(bk)
		      const bv = document.createElement('b')
		      bv.className = 'c-ueg-ops-cval'
		      bv.textContent = initVal
		      b.appendChild(headLine)
		      b.appendChild(bv)
		      if (typeof b.addEventListener === 'function') b.addEventListener('click', onClick)
		      ctrl.appendChild(b)
		      return { btn: b, val: bv }
		    }

		    const bgCtrl = makeCtrlBtn('01', '引擎背景', OPS_BACKDROP_LABELS[options.backdrop] || '动态地球', () => {
		      const idx = OPS_BACKDROP_ORDER.indexOf(options.backdrop)
		      const next = OPS_BACKDROP_ORDER[(idx + 1) % OPS_BACKDROP_ORDER.length]
		      options.backdrop = next
		      if (typeof window.__dsh550cSetUegOption === 'function') {
		        window.__dsh550cSetUegOption('uegBackdrop', next)
		      } else {
		        document.documentElement.setAttribute('data-ueg-backdrop', next)
		        attachEarth()
		        syncEarthPlayback()
		      }
		      syncOpsBackdropBtn()
		      pushOpsLog('BACKDROP → ' + (OPS_BACKDROP_LABELS[next] || next).toUpperCase(), true)
		    })

		    makeCtrlBtn('02', '身份核验', 'REPLAY', () => {
		      replayPermitStream()
		      pushOpsLog('PERMIT STREAM RE-VERIFY', true)
		    })

		    const modeCtrl = makeCtrlBtn('03', '地球形态', opsEarthMode === 'particle' ? '粒子模式' : '写实模式', () => {
		      opsEarthMode = opsEarthMode === 'particle' ? 'realistic' : 'particle'
		      writeOpsEarthMode(opsEarthMode)
		      syncOpsModeBtn()
		      syncOpsReadouts()
		      if (reducedMotion()) {
		        opsModeBlend = opsEarthMode === 'particle' ? 1.0 : 0.0
		        drawOpsRadar(typeof performance !== 'undefined' ? performance.now() : Date.now())
		      }
		      pushOpsLog(
		        opsEarthMode === 'particle' ? 'EARTH RENDER → 32K PURE PARTICLE' : 'EARTH RENDER → PHOTOREAL CINEMA',
		        opsEarthMode === 'particle',
		      )
		    })
		    root.appendChild(ctrl)

		    // 5) 实时事件流（2 行冷钢重工日志槽）
		    const feed = document.createElement('div')
		    feed.className = 'c-ueg-ops-feed'
		    const feedTitle = document.createElement('div')
		    feedTitle.className = 'c-ueg-ops-feedhead'
		    feedTitle.textContent = 'LOG // MISSION FEED'
		    const feedList = document.createElement('div')
		    feedList.className = 'c-ueg-ops-feedlist'
		    feed.appendChild(feedTitle)
		    feed.appendChild(feedList)
		    root.appendChild(feed)

		    // 6) 底部工作区指令坞分隔标尺
		    const dispatch = document.createElement('div')
		    dispatch.className = 'c-ueg-ops-dispatch'
		    dispatch.textContent = 'DISPATCH // WORKSPACE COMMANDS'
		    root.appendChild(dispatch)

		    opsRoot = root
		    opsCanvas = canvas
		    opsPermitBadge = permit
		    opsClockEl = clock
		    opsLinkPill = linkPill
		    opsEngStateEl = engState
		    opsThrustEl = thrust
		    opsVectorEl = vec
		    opsRateEl = rate
		    opsUpStateEl = upState
		    opsUpValEl = upVal
		    opsUpDotEl = upDot
		    opsScopeCanvas = scopeCanvas
		    opsChannelLeftEl = chanL
		    opsChannelRightEl = chanR
		    opsCpuNum = cpuSlab.val
		    opsCpuSub = cpuSlab.sub
		    opsCpuCells = cpuSlab.cells
		    opsMemNum = memSlab.val
		    opsMemSub = memSlab.sub
		    opsMemCells = memSlab.cells
		    opsCoreGrid = coresGrid
		    opsCoreEls = []
		    opsMetaEl = modMeta
		    opsBtnBackdrop = bgCtrl.btn
		    opsBtnBackdropVal = bgCtrl.val
		    opsBtnMode = modeCtrl.btn
		    opsBtnModeVal = modeCtrl.val
		    opsFeedList = feedList

		    syncOpsPermit()
		    syncOpsBackdropBtn()
		    syncOpsModeBtn()
		    if (opsFeedEntries.length === 0) {
		      const p = uegReadPermitProfile()
		      pushOpsLog('OPS DECK ONLINE · ' + p.name + ' ' + p.levelShort, true)
		      pushOpsLog('PLANETARY ENGINE NETWORK SYNCED · 10,000', false)
		    }
		    syncOpsReadouts()
		    created.push(root)
		    return root
		  }

		  const syncOpsLayout = () => {
		    if (opsRoot === null || !opsRoot.isConnected) return
		    const w = opsRoot.clientWidth
		    opsRoot.setAttribute('data-collapsed', w > 0 && w < 60 ? '1' : '0')
		    if (w >= 60) {
		      const wide = opsWide ? w > 410 : w > 436
		      opsWide = wide
		      if (wide) opsRoot.setAttribute('data-wide', 'on')
		      else opsRoot.removeAttribute('data-wide')
		    }
		    if (resizeOpsCanvas()) drawOpsRadar(typeof performance !== 'undefined' ? performance.now() : Date.now())
		    drawOpsScope(typeof performance !== 'undefined' ? performance.now() : Date.now())
		    ensureOpsScrollable()
		  }

		  const attachUegRightbar = () => {
		    if (!options.sidebar || isDisposed()) return
		    const panel = document.querySelector('[data-rightbar-col], [data-sidebar-right-panel]')
		    if (panel === null) {
		      if (opsRoot !== null && opsRoot.parentElement !== null) opsRoot.remove()
		      return
		    }
		    const inGuide = panel.querySelector('[data-sidebar-right-guide], [class*="_guide"]') !== null
		    if (!inGuide) {
		      if (opsRoot !== null && opsRoot.parentElement !== null) opsRoot.remove()
		      return
		    }
		    const host =
		      panel.querySelector('[class*="tabBody"]') ??
		      panel.querySelector('[data-dockkit-pane-body]') ??
		      panel.querySelector('[class*="_tabHostBody"]')
		    if (host === null) return
		    if (opsRoot === null) buildOpsDeck()
		    if (opsRoot.parentElement !== host) {
		      if (typeof host.insertBefore === 'function') host.insertBefore(opsRoot, host.firstChild)
		      else host.appendChild(opsRoot)
		      if (opsResizeObserver === null && typeof ResizeObserver === 'function') {
		        opsResizeObserver = new ResizeObserver(() => syncOpsLayout())
		        opsResizeObserver.observe(opsRoot)
		      }
		      window.requestAnimationFrame(() => syncOpsLayout())
		      void pollOpsMetrics()
		    }
		  }

		  if (options.sidebar) {
		    opsPollTimer = window.setInterval(() => { void pollOpsMetrics() }, 1000)
		    opsClockTimer = window.setInterval(() => {
		      if (isOpsVisible() && opsClockEl !== null) {
		        opsClockEl.textContent = uegFormatClock()
		        syncOpsChannel()
		      }
		    }, 1000)
		    if (typeof window.requestAnimationFrame === 'function') {
		      opsRaf = window.requestAnimationFrame(opsFrame)
		    }
		  }

		  return {
		    attach: attachUegRightbar,
		    syncTps: syncOpsTps,
		    syncPermit: syncOpsPermit,
		    syncBackdropBtn: syncOpsBackdropBtn,
		    onPaletteChanged(nextId, changed) {
		      if (changed) {
		        const pal = typeof uegPaletteById === 'function' ? uegPaletteById(nextId) : null
		        pushOpsLog('CHASSIS PALETTE → ' + (pal ? pal.en : nextId.toUpperCase()), true)
		      }
		      if (isOpsVisible()) {
		        const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
		        drawOpsRadar(now)
		        drawOpsScope(now)
		      }
		    },
		    onVisible() {
		      if (isOpsVisible()) {
		        syncOpsReadouts()
		        void pollOpsMetrics()
		      }
		    },
		    stop() {
		      restoreOpsScroll()
		      if (opsResizeObserver !== null) { opsResizeObserver.disconnect(); opsResizeObserver = null }
		      if (opsRaf !== null && typeof window.cancelAnimationFrame === 'function') {
		        window.cancelAnimationFrame(opsRaf)
		        opsRaf = null
		      }
		      if (opsGl !== null) {
		        try {
		          if (opsGlBuf) opsGl.deleteBuffer(opsGlBuf)
		          if (opsGlProg) opsGl.deleteProgram(opsGlProg)
		          if (opsPtBuf) opsGl.deleteBuffer(opsPtBuf)
		          if (opsPtProg) opsGl.deleteProgram(opsPtProg)
		        } catch { /* ignore */ }
		        opsGl = null
		        opsGlProg = null
		        opsGlBuf = null
		        opsGlLocs = null
		        opsPtProg = null
		        opsPtBuf = null
		        opsPtBodyCount = 0
		        opsPtGlowCount = 0
		        opsPtLocs = null
		      }
		      if (opsPollTimer !== null) { window.clearInterval(opsPollTimer); opsPollTimer = null }
		      if (opsClockTimer !== null) { window.clearInterval(opsClockTimer); opsClockTimer = null }
		    },
		  }
		}
		//#endregion

		//#region part 10
		/**
		 * UEG 独立皮肤运行时（完全独立于 550C CRT / 550C 点阵控制台 / 550C 侧栏括线）。
		 *
		 * 职责：
		 *   1. 对话区推力极面流浪地球动态背景（.c-ueg-earth-bg）：挂在 `_centerCol` 最底层，
		 *      使用 `object-fit: contain` 完整呈现整颗地球与 360° 辐射光柱，绝不裁切；
		 *      仅在对话态（`[data-phase]`）露底，切去设置/插件页或最小化时自动隐藏并暂停视频。
		 *   2. 品牌接管（uegBrand）：
		 *      - Hero 页：把「鲸鱼 Logo + 探索未至之境 预览版」无侵入替换为 UEG 官方白色锁定横标；
		 *      - 侧边栏顶部展开/收起：把「鲸鱼 Logo + deepseek HARNESS」替换为 UEG 徽标 + 「UEG 联合政府」；
		 *      - 全局兜底：捕获页面其余任意位置（含顶栏/右上角）的 DeepSeek 鲸鱼 SVG，原位无损替换为 UEG 徽标。
		 *      所有替换均只给宿主节点加 `position:relative` 并用 `opacity:0` 隐去原节点，绝不删除 React 子树。
		 *   3. UEG 航天指令台对话框（uegConsole）：
		 *      全新 UEG 顶部遥测栏（UEG 徽标 + COMMAND LINK + 实时吐字率 + 轨道脉冲总线 + 状态指示灯）
		 *      输入框下方的算力滑块可用时，隐藏模型菜单里重复的推理等级。
		 *   4. UEG 轨道导航侧边栏（uegSidebar）：
		 *      深空玻璃轨道侧栏装饰与棱形会话通道指示灯。
		 */

		const UEG_ASSETS = {
		  earthBg: '/dsh-550c-skin/assets/wandering-earth-bg.webm',
		  finaleEarth: '/dsh-550c-skin/assets/ueg-finale-earth.webm',
		  earthPoster: '/dsh-550c-skin/assets/wandering-earth-poster.jpg',
		  seal: '/dsh-550c-skin/assets/ueg-seal-white.png',
		  lockup: '/dsh-550c-skin/assets/ueg-lockup-white.png',
		}

		/** 读取与 dsh-550c-boot 联动的真实 UEG 身份通行证档案（未安装 boot 时自动回落默认档案）。 */
		function uegReadPermitProfile() {
		  const readKey = (key) => {
		    try {
		      const v = window.localStorage.getItem(key)
		      return typeof v === 'string' && v.trim() !== '' ? v.trim() : null
		    } catch {
		      return null
		    }
		  }
		  const name = readKey('dsh-550c-boot:login-user') ?? 'UEG 操作员'
		  const photo = readKey('dsh-550c-boot:login-photo')
		  const qr = readKey('dsh-550c-boot:login-qr')
		  const en = readKey('dsh-550c-boot:login-card:en') ?? 'ORBITAL OPERATOR'
		  const post = readKey('dsh-550c-boot:login-card:post') ?? '行星发动机统筹终端'
		  const level = readKey('dsh-550c-boot:login-card:level') ?? 'LEVEL 3 · 轨道通行'
		  const issuer = readKey('dsh-550c-boot:login-card:issuer') ?? 'UEG 联合政府 · 身份管理局'
		  const valid = readKey('dsh-550c-boot:login-card:valid') ?? '本次会话 · 动态签发'
		  const scope = readKey('dsh-550c-boot:login-card:scope') ?? '550C 便携工作台 · 全通道'
		  const bio = readKey('dsh-550c-boot:login-card:bio') ?? '虹膜 · 声纹 · 神经密钥'

		  const lvMatch = /LEVEL\s*[- ]?(\d+|[A-Z0-9]+)/i.exec(level)
		  const levelShort = lvMatch ? 'LV.' + lvMatch[1].toUpperCase() : level.slice(0, 8)
		  const subtitle = [en, post].filter((p) => p !== '').join(' · ')

		  let hash = 0x550c91a3
		  const seedText = name + '|' + level + '|' + issuer
		  for (let i = 0; i < seedText.length; i += 1) {
		    hash = Math.imul(hash ^ seedText.charCodeAt(i), 2654435761) >>> 0
		  }
		  const serial = 'UEG-550C-' + hash.toString(16).toUpperCase().padStart(8, '0')
		  return { name, photo, qr, en, post, subtitle, level, levelShort, issuer, valid, scope, bio, serial }
		}

		/** 渲染 UEG 通行证二维码：支持 boot 插件的真实可扫位矩阵（count:base64），无数据时生成确定性 21×21 点阵。 */
		function uegRenderPermitQr(canvas, payload, serial) {
		  if (canvas === null || canvas === undefined || typeof canvas.getContext !== 'function') return
		  const ctx = canvas.getContext('2d')
		  if (ctx === null) return
		  const size = canvas.width || 112
		  ctx.clearRect(0, 0, size, size)
		  const rootEl = typeof document !== 'undefined' ? document.documentElement : null
		  const isLight = rootEl !== null && rootEl.getAttribute('data-550c-tone') === 'light'
		  let bg = isLight ? '#f4f7fa' : '#06070a'
		  let fg = isLight ? '#141a22' : '#eef3f8'
		  if (rootEl !== null && typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
		    try {
		      const cs = window.getComputedStyle(rootEl)
		      const uPanel = cs.getPropertyValue('--u-panel').trim()
		      const uInk = cs.getPropertyValue('--u-ink').trim()
		      if (uPanel) bg = uPanel
		      if (uInk) fg = uInk
		    } catch { /* ignore */ }
		  }
		  ctx.fillStyle = bg
		  ctx.fillRect(0, 0, size, size)
		  ctx.fillStyle = fg

		  const match = /^(\d+):([A-Za-z0-9+/=]+)$/.exec(payload ?? '')
		  if (match) {
		    const count = Number(match[1])
		    let bits = ''
		    try { bits = atob(match[2]) } catch { bits = '' }
		    if (count >= 21 && count <= 57 && bits.length * 8 >= count * count) {
		      const quiet = 5
		      const cell = Math.max(1, Math.floor((size - quiet * 2) / count))
		      const origin = Math.round((size - cell * count) / 2)
		      const isSolid = (x, y) =>
		        (x < 7 && y < 7) || (x >= count - 7 && y < 7) || (x < 7 && y >= count - 7) || x === 6 || y === 6
		      for (let y = 0; y < count; y += 1) {
		        for (let x = 0; x < count; x += 1) {
		          const idx = y * count + x
		          if (((bits.charCodeAt(idx >> 3) >> (7 - (idx & 7))) & 1) !== 1) continue
		          const gap = isSolid(x, y) || cell <= 2 ? 0 : 0.7
		          ctx.fillRect(origin + x * cell + gap * 0.5, origin + y * cell + gap * 0.5, cell - gap, cell - gap)
		        }
		      }
		      return
		    }
		  }

		  // 确定性 21×21 UEG 证件点阵（带三定位角，同一身份永远一致）
		  const count = 21
		  const quiet = 6
		  const cell = Math.floor((size - quiet * 2) / count)
		  const origin = Math.round((size - cell * count) / 2)
		  let seed = 0
		  const key = serial || 'UEG-550C-00000000'
		  for (let i = 0; i < key.length; i += 1) seed = (seed * 31 + key.charCodeAt(i)) % 100000
		  const rnd = () => {
		    seed = (seed * 1103515245 + 12345) % 2147483648
		    return seed / 2147483648
		  }
		  const finder = (x, y) => {
		    const inside = (bx, by) => x >= bx && x < bx + 7 && y >= by && y < by + 7
		    if (!inside(0, 0) && !inside(14, 0) && !inside(0, 14)) return null
		    const dx = x < 7 ? x : x - 14
		    const dy = y < 7 ? y : y - 14
		    return dx === 0 || dx === 6 || dy === 0 || dy === 6 || (dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4)
		  }
		  for (let y = 0; y < count; y += 1) {
		    for (let x = 0; x < count; x += 1) {
		      const fixed = finder(x, y)
		      if (fixed === true || (fixed === null && rnd() > 0.54)) {
		        const gap = fixed === true ? 0 : 0.7
		        ctx.fillRect(origin + x * cell + gap * 0.5, origin + y * cell + gap * 0.5, cell - gap, cell - gap)
		      }
		    }
		  }
		}

		function uegFormatClock() {
		  const now = new Date()
		  const pad = (n) => String(n).padStart(2, '0')
		  return pad(now.getHours()) + ':' + pad(now.getMinutes()) + ':' + pad(now.getSeconds())
		}

		/** 识别 DeepSeek 鲸鱼 SVG：原生 viewBox 为 23.16×17.04，路径以 M22.9168 开头（含 BrandWordmark）。 */
		function isDeepSeekWhaleSvg(svg) {
		  if (svg === null || svg === undefined || svg.tagName?.toLowerCase() !== 'svg') return false
		  const vb = (svg.getAttribute('viewBox') ?? '').trim()
		  if (vb === '0 0 23.16 17.04' || vb.startsWith('0 0 23.16')) return true
		  if (svg.querySelector('[id*="dsh-wordmark-whale"]') !== null) return true
		  for (const path of svg.querySelectorAll('path')) {
		    const d = path.getAttribute('d') ?? ''
		    if (d.startsWith('M22.9168') || d.startsWith('M22.91')) return true
		  }
		  return false
		}

		function mountUegExperience(options) {
		  let disposed = false
		  let observer = null
		  let tpsTimer = null
		  let earthHost = null
		  let earthLayer = null
		  let earthVideo = null
		  const created = []
		  const stamped = new Set()
		  const savedFavicons = []

		  const trackStamp = (el, attr, val = '') => {
		    if (el === null || el === undefined) return
		    el.setAttribute(attr, val)
		    stamped.add([el, attr])
		  }

		  const reducedMotion = () => {
		    try {
		      return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
		    } catch {
		      return false
		    }
		  }

		  /* ── 1. 流浪地球推力极面动态背景 ────────────────────────────────────────── */
		  const syncEarthPlayback = () => {
		    if (earthVideo === null || disposed) return
		    const external = document.documentElement.getAttribute('data-550c-external')
		    const inConversation =
		      earthHost !== null &&
		      typeof earthHost.querySelector === 'function' &&
		      earthHost.querySelector('[data-phase]') !== null
		    const shouldPause =
		      options.backdrop !== 'earth' ||
		      document.hidden ||
		      reducedMotion() ||
		      external === 'wallpaper' ||
		      external === 'host' ||
		      !inConversation
		    if (shouldPause) {
		      try { earthVideo.pause() } catch { /* ignore */ }
		    } else if (earthVideo.paused) {
		      try {
		        const p = earthVideo.play()
		        if (p && typeof p.catch === 'function') p.catch(() => {})
		      } catch { /* ignore */ }
		    }
		  }

		  const syncForegroundLayers = (center) => {
		    if (center === null || center.children === undefined) return
		    for (const child of center.children) {
		      if (child === earthLayer) continue
		      if (child.hasAttribute('data-ueg-fg')) continue
		      const pos = typeof window.getComputedStyle === 'function' ? window.getComputedStyle(child).position : 'static'
		      trackStamp(child, 'data-ueg-fg', pos === 'static' ? 'rel' : 'keep')
		    }
		  }

		  const attachEarth = () => {
		    if (options.backdrop === 'off' || disposed) {
		      if (earthVideo !== null) {
		        try { earthVideo.pause() } catch { /* ignore */ }
		      }
		      return
		    }
		    const center =
		      document.querySelector('[class*="_centerCol"]') ??
		      document.querySelector('[data-phase]')?.parentElement ??
		      null
		    if (center === null) return
		    if (earthLayer !== null && earthLayer.parentElement === center) {
		      syncForegroundLayers(center)
		      syncEarthPlayback()
		      return
		    }
		    if (earthHost !== null && earthHost !== center) {
		      earthHost.removeAttribute('data-ueg-earth-anchor')
		    }
		    earthHost = center
		    trackStamp(center, 'data-ueg-earth-anchor')
		    if (earthLayer === null) {
		      earthLayer = document.createElement('div')
		      earthLayer.className = 'c-ueg-earth-bg'
		      earthLayer.setAttribute('aria-hidden', 'true')

		      // 首帧静态底图：视频缓冲前 / 静止帧模式 / 减弱动态下即时显现，杜绝纯黑空窗
		      const poster = document.createElement('img')
		      poster.className = 'c-ueg-earth-poster'
		      poster.src = UEG_ASSETS.earthPoster
		      poster.alt = ''
		      poster.draggable = false
		      poster.setAttribute('aria-hidden', 'true')
		      earthLayer.appendChild(poster)

		      earthVideo = document.createElement('video')
		      earthVideo.className = 'c-ueg-earth-video'
		      earthVideo.src = UEG_ASSETS.earthBg
		      earthVideo.poster = UEG_ASSETS.earthPoster
		      earthVideo.muted = true
		      earthVideo.defaultMuted = true
		      earthVideo.loop = true
		      earthVideo.autoplay = options.backdrop === 'earth'
		      earthVideo.playsInline = true
		      earthVideo.preload = 'auto'
		      earthVideo.setAttribute('muted', '')
		      earthVideo.setAttribute('loop', '')
		      earthVideo.setAttribute('playsinline', '')
		      earthVideo.setAttribute('aria-hidden', 'true')
		      earthVideo.addEventListener('loadeddata', () => {
		        if (earthLayer !== null) earthLayer.setAttribute('data-video-ready', 'on')
		        syncEarthPlayback()
		      })
		      earthVideo.addEventListener('canplay', () => {
		        if (earthLayer !== null) earthLayer.setAttribute('data-video-ready', 'on')
		        syncEarthPlayback()
		      })
		      earthLayer.appendChild(earthVideo)
		      created.push(earthLayer)
		    }
		    if (typeof center.insertBefore === 'function') center.insertBefore(earthLayer, center.firstChild)
		    else center.appendChild(earthLayer)
		    syncForegroundLayers(center)
		    syncEarthPlayback()
		  }

		  /* ── 2. UEG 品牌接管（Hero 标题 + 侧边栏 Logo + 全局鲸鱼 SVG 替换）──────── */
		  const applyBrandTakeover = () => {
		    if (!options.brand || disposed) return

		    // A. Hero 页：「鲸鱼 + 探索未至之境 预览版」→ UEG 联合政府官方白底锁定横标
		    for (const headline of document.querySelectorAll('[class*="_headline"]')) {
		      if (headline.querySelector(':scope > .c-ueg-hero-brand') !== null) continue
		      // 确认是空白会话 Hero 标题（优先 DSH 0.3+ 稳定 data-home-whale，兜底 class 片段与文案）
		      const looksLikeHero =
		        headline.querySelector('[data-home-whale], [class*="_fishHitbox"], [class*="_previewBadge"], [class*="_titleGroup"]') !== null ||
		        /探索未至之境|Into the Unknown/.test(headline.textContent ?? '')
		      if (!looksLikeHero) continue
		      trackStamp(headline, 'data-ueg-hero')
		      const wrap = document.createElement('div')
		      wrap.className = 'c-ueg-hero-brand'
		      wrap.setAttribute('aria-hidden', 'true')

		      const img = document.createElement('img')
		      img.className = 'c-ueg-hero-lockup'
		      img.src = UEG_ASSETS.lockup
		      img.alt = 'UEG 联合政府 · UNITED EARTH GOVERNMENT'
		      img.draggable = false
		      wrap.appendChild(img)

		      const sub = document.createElement('div')
		      sub.className = 'c-ueg-hero-sub'
		      sub.textContent = 'ORBITAL COMMAND TERMINAL  //  PLANETARY ENGINE ACCESS'
		      wrap.appendChild(sub)

		      headline.appendChild(wrap)
		      created.push(wrap)
		    }

		    // B. 左侧边栏展开态品牌区：「鲸鱼 + deepseek HARNESS」→ UEG 徽标 + UEG 联合政府
		    for (const identity of document.querySelectorAll('[class*="_brandIdentity"]')) {
		      if (identity.querySelector(':scope > .c-ueg-side-brand') !== null) continue
		      trackStamp(identity, 'data-ueg-side-brand')
		      const brand = document.createElement('span')
		      brand.className = 'c-ueg-side-brand'
		      brand.setAttribute('aria-hidden', 'true')

		      const seal = document.createElement('img')
		      seal.className = 'c-ueg-side-seal'
		      seal.src = UEG_ASSETS.seal
		      seal.alt = 'UEG'
		      seal.draggable = false
		      brand.appendChild(seal)

		      const sep = document.createElement('i')
		      sep.className = 'c-ueg-side-sep'
		      brand.appendChild(sep)

		      const textBox = document.createElement('span')
		      textBox.className = 'c-ueg-side-words'
		      const title = document.createElement('strong')
		      title.className = 'c-ueg-side-title'
		      title.textContent = 'UEG'
		      const tag = document.createElement('em')
		      tag.className = 'c-ueg-side-tag'
		      tag.textContent = '联合政府'
		      textBox.appendChild(title)
		      textBox.appendChild(tag)
		      brand.appendChild(textBox)

		      identity.appendChild(brand)
		      created.push(brand)
		    }

		    // C. 左侧边栏收起态图标（_railMark）→ UEG 圆形徽标
		    for (const rail of document.querySelectorAll('[class*="_railMark"]')) {
		      if (rail.querySelector(':scope > .c-ueg-rail-seal') !== null) continue
		      trackStamp(rail, 'data-ueg-rail-brand')
		      const seal = document.createElement('img')
		      seal.className = 'c-ueg-rail-seal'
		      seal.src = UEG_ASSETS.seal
		      seal.alt = 'UEG'
		      seal.draggable = false
		      rail.appendChild(seal)
		      created.push(seal)
		    }

		    // D. 全局兜底：页面任意位置（含顶栏/右上角/弹窗/工具栏）残余的 DeepSeek 鲸鱼 SVG
		    for (const svg of document.querySelectorAll('svg')) {
		      if (!isDeepSeekWhaleSvg(svg)) continue
		      if (svg.closest('[data-ueg-hero], [data-ueg-side-brand], [data-ueg-rail-brand]') !== null) continue
		      const host = svg.parentElement
		      if (host === null) continue
		      if (host.querySelector(':scope > .c-ueg-whale-swap') !== null) continue
		      const pos = typeof window.getComputedStyle === 'function' ? window.getComputedStyle(host).position : 'static'
		      trackStamp(host, 'data-ueg-whale-host', pos === 'static' ? 'rel' : 'keep')
		      svg.setAttribute('data-ueg-whale-svg', '')
		      stamped.add([svg, 'data-ueg-whale-svg'])
		      const rect = typeof svg.getBoundingClientRect === 'function' ? svg.getBoundingClientRect() : null
		      const px = rect && rect.width > 10 ? Math.min(36, Math.max(18, Math.round(Math.max(rect.width, rect.height)))) : 22
		      const seal = document.createElement('img')
		      seal.className = 'c-ueg-whale-swap'
		      seal.src = UEG_ASSETS.seal
		      seal.alt = 'UEG'
		      seal.draggable = false
		      seal.style.width = px + 'px'
		      seal.style.height = px + 'px'
		      host.appendChild(seal)
		      created.push(seal)
		    }

		    // E. 浏览器标签页 favicon 同步切换为 UEG 徽标（关闭时无损还原）
		    if (savedFavicons.length === 0) {
		      for (const link of document.querySelectorAll('link[rel~="icon"]')) {
		        savedFavicons.push({
		          el: link,
		          href: link.getAttribute('href'),
		          type: link.getAttribute('type'),
		        })
		        link.setAttribute('href', UEG_ASSETS.seal)
		        link.setAttribute('type', 'image/png')
		      }
		    }
		  }

		  /* ── 3. 全新设计的 UEG 航天指令台对话框 ─────────────────────────────────── */
		  const STOP_LABELS = new Set([
		    '停止生成', 'Stop generating', '生成を停止', 'Detener generación',
		    'Arrêter la génération', 'Generierung stoppen', 'Остановить генерацию', 'Parar geração',
		  ])
		  const UEG_STATS_SELECTORS = [
		    '[data-composer-stat="activity"]',
		    '[data-composer-stats]',
		    '[data-composer-stat]',
		    '[data-composer-speed]',
		  ]

		  let consoleHead = null
		  let effortSlider = null
		  let consoleStatusDot = null
		  let consoleStatusText = null
		  let consoleTpsVal = null
		  let consoleBusFill = null
		  let consoleSessionId = null


		  const shortSessionCode = () => {
		    const raw = (window.location?.pathname ?? '') + (window.location?.search ?? '')
		    let h = 0x550e
		    for (let i = 0; i < raw.length; i += 1) h = ((h << 5) - h + raw.charCodeAt(i)) >>> 0
		    return 'UEG-' + (h & 0xffff).toString(16).toUpperCase().padStart(4, '0')
		  }

		  const readAppTps = () => {
		    for (const sel of UEG_STATS_SELECTORS) {
		      const node = document.querySelector(sel)
		      if (node === null) continue
		      const btn = node.querySelector('button') ?? node
		      const label = btn.getAttribute('aria-label') ?? btn.textContent ?? ''
		      const m = label.match(/(\d[\d,.]*)\s*(tok\/s|t\/s|tok(?![a-z]))/i)
		      if (m !== null) return Number(m[1].replace(/,/g, ''))
		    }
		    return null
		  }

		  const attachUegComposer = () => {
		    if (!options.console || disposed) return
		    const card = document.querySelector('[data-composer-card]')
		    if (card === null) return

		    // 无框轻盈 UEG 顶部光带遥测条（零矩形框选、零四角括线、零胶囊边框）
		    if (consoleHead?.parentElement !== card) {
		      consoleHead?.remove()
		      effortSlider?.stop()
		      const head = document.createElement('div')
		      head.className = 'c-ueg-console-head'
		      head.setAttribute('aria-hidden', 'true')

		      const left = document.createElement('div')
		      left.className = 'c-ueg-console-id'
		      const seal = document.createElement('img')
		      seal.className = 'c-ueg-console-seal'
		      seal.src = UEG_ASSETS.seal
		      seal.alt = ''
		      seal.draggable = false
		      const tag = document.createElement('span')
		      tag.className = 'c-ueg-console-tag'
		      tag.textContent = 'UEG'
		      const unit = document.createElement('span')
		      unit.className = 'c-ueg-console-unit'
		      unit.textContent = '联合政府终端'
		      left.append(seal, tag, unit)

		      const bus = document.createElement('div')
		      bus.className = 'c-ueg-bus'
		      const fill = document.createElement('i')
		      fill.className = 'c-ueg-bus-fill'
		      bus.appendChild(fill)

		      const right = document.createElement('div')
		      right.className = 'c-ueg-console-meta'
		      const tps = document.createElement('span')
		      tps.className = 'c-ueg-tps'
		      tps.textContent = ''
		      const node = document.createElement('span')
		      node.className = 'c-ueg-node'
		      node.textContent = shortSessionCode()
		      const status = document.createElement('span')
		      status.className = 'c-ueg-status'
		      const dot = document.createElement('i')
		      dot.className = 'c-ueg-status-dot'
		      const stText = document.createElement('b')
		      stText.textContent = 'ONLINE'
		      status.append(dot, stText)
		      right.append(tps, node, status)

		      head.append(left, bus, right)
		      if (typeof card.insertBefore === 'function') card.insertBefore(head, card.firstChild)
		      else card.appendChild(head)
		      consoleHead = head
		      effortSlider = createUegEffortSlider(card)
		      consoleBusFill = fill
		      consoleTpsVal = tps
		      consoleSessionId = node
		      consoleStatusDot = dot
		      consoleStatusText = stText
		    }
		    effortSlider.attach()
		  }

		  const syncUegTelemetry = () => {
		    if (disposed || document.hidden || consoleHead === null || !consoleHead.isConnected) return
		    const card = consoleHead.parentElement
		    let working = false
		    for (const btn of card.querySelectorAll('button[aria-label]')) {
		      if (STOP_LABELS.has(btn.getAttribute('aria-label'))) { working = true; break }
		    }
		    if (!working) {
		      working = document.querySelector('[data-chat-running], [data-streaming], [data-state="running"]') !== null
		    }
		    if (working) consoleHead.setAttribute('data-ueg-working', '')
		    else consoleHead.removeAttribute('data-ueg-working')
		    // Text replacements also trigger the page-wide MutationObserver.
		    const status = working ? 'ENGAGED' : 'ONLINE'
		    if (consoleStatusText.textContent !== status) consoleStatusText.textContent = status
		    const session = shortSessionCode()
		    if (consoleSessionId.textContent !== session) consoleSessionId.textContent = session
		    const rate = readAppTps()
		    if (consoleTpsVal !== null) {
		      const reading = rate !== null && rate >= 0.05 ? rate.toFixed(rate >= 100 ? 0 : 1) + ' T/S' : ''
		      if (consoleTpsVal.textContent !== reading) consoleTpsVal.textContent = reading
		    }
		    if (consoleBusFill !== null) {
		      const pct = working ? Math.max(16, Math.min(100, ((rate ?? 120) / 360) * 100)) : 0
		      consoleBusFill.style.width = pct.toFixed(1) + '%'
		    }
		    window.__dsh550cLiveTps = { rate: working ? (rate ?? null) : null, working, estimated: false, at: Date.now() }
		    sidebarWb.syncTelemetry(window.__dsh550cLiveTps)
		    opsDeck.syncTps(window.__dsh550cLiveTps)
		    try {
		      window.dispatchEvent(new CustomEvent('dsh550c:tps', { detail: window.__dsh550cLiveTps }))
		    } catch { /* ignore */ }
		  }

		  /* ── 4 & 5. 挂载左栏便携身份工作台与右栏 OPS DECK（见 src/ueg/*.js） ───── */
		  let opsDeck = null
		  const sidebarWb = createUegSidebarWorkbench({
		    options,
		    isDisposed: () => disposed,
		    trackStamp,
		    created,
		    reducedMotion,
		    shortSessionCode,
		    onPermitChanged: () => { if (opsDeck !== null) opsDeck.syncPermit() },
		  })
		  opsDeck = createUegOpsDeck({
		    options,
		    isDisposed: () => disposed,
		    created,
		    reducedMotion,
		    shortSessionCode,
		    attachEarth,
		    syncEarthPlayback,
		    replayPermitStream: () => sidebarWb.replayPermitStream(),
		  })

		  const runPass = () => {
		    if (disposed) return
		    attachEarth()
		    applyBrandTakeover()
		    attachUegComposer()
		    sidebarWb.attach()
		    opsDeck.attach()
		  }

		  const unsubscribeEffort = options.console ? subscribeEffortCatalog(() => effortSlider?.sync(true)) : null
		  runPass()
		  syncUegTelemetry()

		  if (document.body !== null) {
		    let queued = false
		    observer = new MutationObserver(() => {
		      // The model menu is portalled. Mark its effort row before the first paint.
		      effortSlider?.syncMenu()
		      if (queued || disposed) return
		      queued = true
		      window.setTimeout(() => {
		        queued = false
		        runPass()
		      }, 100)
		    })
		    observer.observe(document.body, { childList: true, subtree: true })
		  }

		  if (options.console) {
		    tpsTimer = window.setInterval(() => {
		      syncUegTelemetry()
		      if (!document.hidden) effortSlider?.sync()
		    }, 450)
		  }

		  const onVis = () => {
		    syncEarthPlayback()
		    if (!document.hidden) {
		      syncUegTelemetry()
		      effortSlider?.sync()
		      sidebarWb.syncClock()
		      opsDeck.onVisible()
		    }
		  }
		  document.addEventListener('visibilitychange', onVis)

		  return {
		    sync() {
		      syncEarthPlayback()
		      runPass()
		      effortSlider?.sync(true)
		    },
		    syncBackdrop(mode) {
		      options.backdrop = mode
		      attachEarth()
		      syncEarthPlayback()
		      opsDeck.syncBackdropBtn()
		    },
		    syncPalette(palId) {
		      const nextId =
		        palId ||
		        (typeof document !== 'undefined' ? document.documentElement.getAttribute('data-ueg-palette') : null) ||
		        'obsidian'
		      const changed = nextId !== sidebarWb.getPaletteId()
		      sidebarWb.syncPaletteDots(nextId)
		      opsDeck.onPaletteChanged(nextId, changed)
		    },
		    stop() {
		      disposed = true
		      consoleHead?.remove()
		      unsubscribeEffort?.()
		      effortSlider?.stop()
		      effortSlider = null
		      sidebarWb.stop()
		      opsDeck.stop()
		      document.removeEventListener('visibilitychange', onVis)
		      if (observer !== null) { observer.disconnect(); observer = null }
		      if (tpsTimer !== null) { window.clearInterval(tpsTimer); tpsTimer = null }
		      if (earthVideo !== null) {
		        try { earthVideo.pause() } catch { /* ignore */ }
		        try { earthVideo.removeAttribute('src'); earthVideo.load() } catch { /* ignore */ }
		        earthVideo = null
		      }
		      for (const node of created) {
		        try { node.remove() } catch { /* ignore */ }
		      }
		      created.length = 0
		      for (const [el, attr] of stamped) {
		        try { el.removeAttribute(attr) } catch { /* ignore */ }
		      }
		      stamped.clear()
		      for (const fav of savedFavicons) {
		        try {
		          if (fav.href === null) fav.el.removeAttribute('href')
		          else fav.el.setAttribute('href', fav.href)
		          if (fav.type === null) fav.el.removeAttribute('type')
		          else fav.el.setAttribute('type', fav.type)
		        } catch { /* ignore */ }
		      }
		      savedFavicons.length = 0
		      for (const sel of [
		        '.c-ueg-earth-bg', '.c-ueg-hero-brand', '.c-ueg-side-brand', '.c-ueg-rail-seal',
		        '.c-ueg-whale-swap', '.c-ueg-console-head', '.c-ueg-corners', '.c-ueg-sidebar-chrome',
		        '.c-ueg-wb-idbar', '.c-ueg-wb-dock', '.c-ueg-wb-rail', '.c-ueg-wb-overlay', '.c-ueg-wb-drawer',
		        '.c-ueg-ops',
		      ]) {
		        for (const orphan of document.querySelectorAll(sel)) orphan.remove()
		      }
		      for (const attr of [
		        'data-ueg-earth-anchor', 'data-ueg-fg', 'data-ueg-hero', 'data-ueg-side-brand',
		        'data-ueg-rail-brand', 'data-ueg-whale-host', 'data-ueg-whale-svg',
		        'data-ueg-sidebar-anchor', 'data-ueg-wb-anim', 'data-ueg-sidx',
		      ]) {
		        for (const el of document.querySelectorAll('[' + attr + ']')) el.removeAttribute(attr)
		      }
		    },
		  }
		}
		//#endregion

		//#region part 11
		/**
		 * The right sidebar's dashboard.
		 *
		 * WHAT THIS IS
		 *
		 * DSH's right sidebar starts on a "guide" page: a caption and four cards that
		 * are nothing but doors. That column is on screen all session in most layouts,
		 * and its top half is where the eye lands — so the top half is a readout now,
		 * and the doors moved underneath it.
		 *
		 * WHY IT IS BUILT OUT OF DOM NODES RATHER THAN INJECTED MARKUP
		 *
		 * The panel body belongs to `ui-sidebar-right`, which re-renders whenever its
		 * tab store changes. Anything inserted into that body is thrown away on the next
		 * render, so the mount is re-run from a MutationObserver (the same contract as
		 * `mountPanel`), and every node is created once and re-attached rather than
		 * rebuilt.
		 *
		 * THE THREE READOUTS
		 *
		 *   globe     a dot-cloud earth, the same projection as the boot animation's
		 *             UEG sequence, re-baked at a quarter density for a 116px canvas
		 *   link      round-trip time of the host metrics route — a real measurement of
		 *             the client↔host link, not a dressed-up adjective
		 *   system    per-thread utilisation, drawn as a braille dot matrix: every
		 *             thread gets three cells of eight dots, so the strip reads as a
		 *             dot-matrix display instead of a row of widgets
		 *
		 * Everything is inert when the right sidebar is closed: the observer finds no
		 * host and the poller is never started.
		 *
		 * @returns a disposer that stops the poller, the animation loop, and removes
		 *   every node it created.
		 */
		const DASH_SLOT = '__dsh550cDashStop'

		function mountDashboard() {
		  // 单例必须挂在 window 上：热重载会换一个模块实例，模块级变量管不到旧实例，
		  // 于是在设置里点一次"关闭"就会留下一份孤儿仪表，再打开就是两份叠着。
		  const previous = window[DASH_SLOT]
		  if (typeof previous === 'function') {
		    try { previous() } catch (error) { /* 旧实例清理失败不阻塞新实例 */ }
		  }
		  window[DASH_SLOT] = null
		  // 兜底：任何没有主人的 .c-dash 一并清掉（孤儿节点不会自己走）。
		  for (const orphan of document.querySelectorAll('.c-dash')) {
		    if (orphan.isConnected) orphan.remove()
		  }
		  // 旧实例的 stop() 会把开关关掉；清完场之后再打开，顺序不能反。
		  window.__dsh550cDashEnabled = true
		  /** 陆地点云（纬度、经度各一字节，0..255），由 preview/make-land.py 烘出后降到 1/4。 */
		  const LAND = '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'

		  const BRAILLE = ['\u2800', '\u2801', '\u2803', '\u2807', '\u280F', '\u281F', '\u283F', '\u287F', '\u28FF']
		  const CELLS = 3
		  const LEVELS = 8

		  const state = {
		    link: 'PROBING',
		    rtt: null,
		    tps: null,
		    tpsWorking: false,
		    tpsEstimated: false,
		    cpu: 0,
		    source: 'ticks',
		    self: 0,
		    cores: [],
		    memUsed: 0,
		    memTotal: 0,
		    heap: 0,
		    threads: 0,
		  }

		  const created = []
		  const make = (tag, className, parent) => {
		    const node = document.createElement(tag)
		    if (className !== undefined) node.className = className
		    node.setAttribute('aria-hidden', 'true')
		    created.push(node)
		    if (parent !== undefined) parent.appendChild(node)
		    return node
		  }

		  /* ── the block itself ─────────────────────────────────────────────────── */
		  const root = make('div', 'c-dash')

		  /* 顶部主标：550C 4×5 像素字标。 */
		  const GLYPHS = {
		    5: ['████', '█···', '███·', '···█', '████'],
		    0: ['·██·', '█··█', '█··█', '█··█', '·██·'],
		    C: ['·███', '█···', '█···', '█···', '·███'],
		  }
		  const mark = make('div', 'c-mark c-dash-mark', root)
		  const order = ['5', '5', '0', 'C']
		  const rows = Array.from({ length: 5 }, (_, row) => order.map((glyph) => GLYPHS[glyph][row]).join(' '))
		  mark.style.setProperty('--cols', String(rows[0].length))
		  for (const row of rows) {
		    for (const char of row) {
		      const cell = document.createElement('span')
		      cell.className = 'c-cell'
		      if (char === '·' || char === ' ') cell.dataset.on = '0'
		      mark.appendChild(cell)
		    }
		  }

		  /**
		   * 分件开关由 client.js 在挂载前放到 window 上（prefs 变了会重挂）。
		   * 缺省全开，保证单独调用时行为不变。
		   */
		  const parts = window.__dsh550cDashParts ?? { globe: true, link: true, system: true }

		  if (!parts.globe) root.dataset.hideGlobe = '1'
		  if (!parts.link) root.dataset.hideLink = '1'
		  if (!parts.system) root.dataset.hideSystem = '1'

		  const head = make('div', 'c-dash-head', root)
		  make('span', 'c-dash-head-title', head).textContent = 'PANEL / START'
		  const clock = make('b', 'c-dash-clock', head)

		  const globeBox = make('div', 'c-dash-globe', root)
		  const canvas = make('canvas', 'c-dash-canvas', globeBox)
		  const globeLabel = make('div', 'c-dash-globe-label', globeBox)
		  globeLabel.textContent = 'PLANETARY NETWORK'
		  const globeSpeed = make('div', 'c-dash-globe-speed', globeBox)

		  const linkCard = make('div', 'c-dash-card c-dash-link', root)
		  make('div', 'c-dash-card-label', linkCard).textContent = 'LINK STATUS'
		  const linkRow = make('div', 'c-dash-line', linkCard)
		  make('span', 'c-dash-dot', linkRow)
		  make('b', 'c-dash-name', linkRow).textContent = 'LINK'
		  const linkState = make('span', 'c-dash-state', linkRow)
		  const linkValue = make('span', 'c-dash-num', linkRow)
		  const linkSub = make('div', 'c-dash-sub', linkCard)

		  const upRow = make('div', 'c-dash-line', linkCard)
		  make('span', 'c-dash-arrow', upRow).textContent = '\u25B2'
		  make('b', 'c-dash-name', upRow).textContent = 'UPLINK'
		  const upState = make('span', 'c-dash-state', upRow)
		  const upValue = make('span', 'c-dash-num', upRow)
		  const upSub = make('div', 'c-dash-sub', linkCard)

		  const sysCard = make('div', 'c-dash-card c-dash-sys', root)
		  make('div', 'c-dash-card-label', sysCard).textContent = 'SYSTEM LOAD'
		  const sourceLabel = make('em', 'c-dash-source', sysCard)
		  const cpuLine = make('div', 'c-dash-line', sysCard)
		  make('b', 'c-dash-name', cpuLine).textContent = 'CPU'
		  const cpuTrack = make('span', 'c-dash-track', cpuLine)
		  const cpuFill = make('i', 'c-dash-fill', cpuTrack)
		  const cpuNum = make('span', 'c-dash-num', cpuLine)

		  const matrix = make('div', 'c-dash-matrix', sysCard)
		  const ghost = make('span', 'c-dash-ghost', matrix)
		  const live = make('span', 'c-dash-live', matrix)
		  const ruler = make('div', 'c-dash-ruler', sysCard)
		  const stat = make('div', 'c-dash-stat', sysCard)

		  const appLine = make('div', 'c-dash-line', sysCard)
		  make('b', 'c-dash-name', appLine).textContent = 'APP'
		  const appTrack = make('span', 'c-dash-track', appLine)
		  const appFill = make('i', 'c-dash-fill', appTrack)
		  const appNum = make('span', 'c-dash-num', appLine)

		  const memLine = make('div', 'c-dash-line', sysCard)
		  make('b', 'c-dash-name', memLine).textContent = 'MEM'
		  const memTrack = make('span', 'c-dash-track', memLine)
		  const memFill = make('i', 'c-dash-fill', memTrack)
		  const memNum = make('span', 'c-dash-num', memLine)

		  const heapLine = make('div', 'c-dash-line', sysCard)
		  make('b', 'c-dash-name', heapLine).textContent = 'HEAP'
		  const heapTrack = make('span', 'c-dash-track', heapLine)
		  const heapFill = make('i', 'c-dash-fill', heapTrack)
		  const heapNum = make('span', 'c-dash-num', heapLine)

		  /* ── the dots ─────────────────────────────────────────────────────────── */
		  const packed = window.atob(LAND)
		  const dots = []
		  for (let i = 0; i + 1 < packed.length; i += 2) {
		    dots.push([
		      (((packed.charCodeAt(i) / 255) * 180 - 90) * Math.PI) / 180,
		      (((packed.charCodeAt(i + 1) / 255) * 360 - 180) * Math.PI) / 180,
		    ])
		  }

		  /** 配色从皮肤 token 读，不写死；纸白亮色用深琥珀强化正半球点阵对比度。 */
		  const palette = { amber: '#e8a020', bright: '#ffd08a' }
		  const hexToRgba = (hex, alpha) => {
		    const value = hex.replace('#', '')
		    const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value
		    const num = parseInt(full, 16)
		    if (Number.isNaN(num)) return 'rgba(232,160,32,' + alpha + ')'
		    return 'rgba(' + ((num >> 16) & 255) + ',' + ((num >> 8) & 255) + ',' + (num & 255) + ',' + alpha + ')'
		  }
		  const readPalette = () => {
		    const isLight = document.documentElement.getAttribute('data-550c-tone') === 'light'
		    const style = getComputedStyle(document.documentElement)
		    palette.amber = style.getPropertyValue('--c-amber').trim() || palette.amber
		    palette.bright =
		      style.getPropertyValue(isLight ? '--c-amber-d' : '--c-amber-b').trim() || palette.bright
		  }
		  readPalette()

		  let ctx2d = null
		  let size = 0
		  let canvasW = 0
		  let canvasH = 0
		  let forceRedraw = true
		  const staticLayer = document.createElement('canvas')
		  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)')

		  const resize = () => {
		    const rect = canvas.getBoundingClientRect()
		    dpr = Math.min(2, window.devicePixelRatio || 1)
		    const measuredW = Math.round(rect.width * dpr)
		    const measuredH = Math.round(rect.height * dpr)
		    // 面板开合、两栏切换、滚动条进出，都会让这一刻量到个位数甚至 0。
		    // 照着一个 0/1px 的测量重烘一次画布，就是"地球直接消失"——而且它不会自愈，
		    // 因为之后宽度不变就没人再来量。所以小于 40 一律沿用上一次的量。
		    if (measuredW >= 40) canvasW = measuredW
		    else if (canvasW === 0) canvasW = Math.round(144 * dpr)
		    if (measuredH >= 40) canvasH = measuredH
		    else if (canvasH === 0) canvasH = canvasW
		    size = Math.min(canvasW, canvasH)
		    canvas.width = canvasW
		    canvas.height = canvasH
		    ctx2d = canvas.getContext('2d')
		    // 球体底光和外圈是不动的，预渲染一次；每帧只画点云，
		    // 否则每帧两次 createRadialGradient + 一次 arc 描边都在抢主线程。
		    staticLayer.width = size
		    staticLayer.height = size
		    const sg = staticLayer.getContext('2d')
		    const half = size / 2
		    const isUeg = document.documentElement.getAttribute('data-ueg-skin') === 'on'
		    const radius = half - size * (isUeg ? 0.11 : 0.06)
		    const shade = sg.createRadialGradient(half - radius * 0.38, half - radius * 0.38, radius * 0.05, half, half, radius)
		    shade.addColorStop(0, hexToRgba(palette.bright, isUeg ? 0.09 : 0.1))
		    shade.addColorStop(1, hexToRgba(palette.amber, 0.015))
		    sg.beginPath()
		    sg.arc(half, half, radius, 0, 6.2832)
		    sg.fillStyle = shade
		    sg.fill()
		    sg.strokeStyle = hexToRgba(palette.amber, isUeg ? 0.20 : 0.22)
		    sg.lineWidth = Math.max(1, size / 180)
		    sg.stroke()
		    if (isUeg) {
		      // UEG 航天精密轨道标尺外环 + 四向校准短刻线（纯钛白低透明度，零霓虹感）
		      const lw = Math.max(1, size / 210)
		      sg.save()
		      sg.strokeStyle = hexToRgba(palette.bright, 0.13)
		      sg.lineWidth = lw
		      sg.setLineDash([Math.max(2, size * 0.018), Math.max(4, size * 0.036)])
		      sg.beginPath()
		      sg.arc(half, half, radius * 1.11, 0, 6.2832)
		      sg.stroke()
		      sg.setLineDash([])
		      sg.strokeStyle = hexToRgba(palette.bright, 0.34)
		      sg.beginPath()
		      const t0 = radius * 1.06
		      const t1 = radius * 1.16
		      for (let k = 0; k < 4; k += 1) {
		        const ang = (k * Math.PI) / 2
		        sg.moveTo(half + Math.cos(ang) * t0, half + Math.sin(ang) * t0)
		        sg.lineTo(half + Math.cos(ang) * t1, half + Math.sin(ang) * t1)
		      }
		      sg.stroke()
		      sg.restore()
		    }
		  }

		  const drawGlobe = (ms) => {
		    if (ctx2d === null || size === 0) return
		    const cx = canvasW / 2
		    const cy = canvasH / 2
		    const half = size / 2
		    const isUeg = document.documentElement.getAttribute('data-ueg-skin') === 'on'
		    const radius = half - size * (isUeg ? 0.11 : 0.06)
		    ctx2d.clearRect(0, 0, canvasW, canvasH)
		    ctx2d.save()
		    ctx2d.translate(cx, cy)
		    ctx2d.drawImage(staticLayer, -half, -half)
		    const theta = ((ms * 0.009) * Math.PI) / 180
		    for (let index = 0; index < dots.length; index += 1) {
		      const lat = dots[index][0]
		      const lon = dots[index][1]
		      const facing = Math.cos(lon + theta)
		      if (facing <= 0) continue
		      const x = Math.sin(lon + theta) * Math.cos(lat) * radius
		      const y = -Math.sin(lat) * radius
		      ctx2d.globalAlpha = 0.16 + 0.66 * facing
		      ctx2d.fillStyle = facing > 0.62 ? palette.bright : palette.amber
		      const dot = (size / 180) * (1.5 + 1.7 * facing)
		      ctx2d.fillRect(x, y, dot, dot)
		    }
		    ctx2d.restore()
		  }

		  /* ── readouts ─────────────────────────────────────────────────────────── */
		  let liveSpans = []
		  let matrixPerRow = 0
		  /**
		   * 重建点阵。
		   *
		   * 窄面板（右栏实际内容宽约 240px）放不下 16 核 × 3 字符，字会小到 7px，
		   * 所以按面板宽度决定每行几个核：宽面板 16 个一行，窄面板 8 个一行、两行显示。
		   * ghost 与 live 用同样的换行位置，字符网格才对得上。
		   */
		  const rebuildMatrix = (threads, perRow) => {
		    if (liveSpans.length === threads && matrixPerRow === perRow) return
		    matrixPerRow = perRow
		    const rows = Math.ceil(threads / perRow)
		    let ghostText = ''
		    for (let row = 0; row < rows; row += 1) {
		      const count = Math.min(perRow, threads - row * perRow)
		      ghostText += '\u28FF'.repeat(count * CELLS)
		      if (row < rows - 1) ghostText += '\n'
		    }
		    ghost.textContent = ghostText
		    live.textContent = ''
		    liveSpans = []
		    for (let row = 0; row < rows; row += 1) {
		      const count = Math.min(perRow, threads - row * perRow)
		      for (let index = 0; index < count; index += 1) {
		        const span = document.createElement('span')
		        span.textContent = '\u2800'.repeat(CELLS)
		        live.appendChild(span)
		        liveSpans.push(span)
		      }
		      if (row < rows - 1) live.appendChild(document.createTextNode('\n'))
		    }
		    ruler.textContent = ''
		    for (const at of [0, threads - 1]) {
		      const mark = document.createElement('span')
		      mark.textContent = String(at)
		      ruler.appendChild(mark)
		    }
		    const tail = document.createElement('span')
		    tail.textContent = threads + ' THREADS'
		    ruler.appendChild(tail)
		  }

		  /** 点阵铺满面板宽度：48 个字符的宽度反过来定字号。 */
		  let wideOn = false
		  let matrixKey = ''
		  const fitMatrix = () => {
		    const width = root.clientWidth
		    if (width === 0 || state.threads === 0) return
		    // 滞回：进入 460、退出 440。
		    // 单一阈值会被"滚动条出现 → 可用宽度少 10px → 掉回一栏 → 高度变化 →
		    // 滚动条消失 → 又够宽了"顶回来，于是两栏/一栏互相触发：侧栏宽度一格一格
		    // 地抖、地球跟着一卡一卡，就是这个环路。
		    const wide = wideOn ? width > 440 : width > 460
		    wideOn = wide
		    if (wide) root.dataset.wide = 'on'
		    else delete root.dataset.wide
		    const perRow = wide ? 16 : 8
		    // 只有"分栏方式/线程数"变了才重建点阵节点；宽度变化只改字号。
		    // 以前每次 resize 都 rebuild，一次拖动能重建几十轮 DOM。
		    const key = perRow + ':' + state.threads
		    if (matrixKey !== key) {
		      matrixKey = key
		      rebuildMatrix(state.threads, perRow)
		    }
		    const chars = perRow * CELLS
		    // 两栏时点阵在右半栏里，宽度要按**它自己的容器**算，不能按整个仪表算。
		    const available = matrix.clientWidth > 20 ? matrix.clientWidth - 4 : width - 26
		    const size = Math.max(7, Math.min(20, Math.floor(available / chars / 0.62)))
		    matrix.style.fontSize = size + 'px'
		    matrix.style.lineHeight = Math.round(size * 1.3) + 'px'
		  }

		  /** 从对话框控制台同步实时吐字速率（由 dialog.js 维护）。 */
		  const syncLiveTps = () => {
		    const liveTps = window.__dsh550cLiveTps
		    if (liveTps && typeof liveTps === 'object' && Date.now() - (liveTps.at || 0) < 4000 && liveTps.working) {
		      state.tpsWorking = true
		      state.tps = typeof liveTps.rate === 'number' && liveTps.rate >= 0.05 ? liveTps.rate : null
		      state.tpsEstimated = Boolean(liveTps.estimated)
		    } else {
		      state.tpsWorking = false
		      state.tps = null
		      state.tpsEstimated = false
		    }
		  }

		  const renderState = () => {
		    syncLiveTps()
		    clock.textContent = new Date().toTimeString().slice(0, 8)
		    globeSpeed.textContent = '9.0\u00B0/s'

		    linkState.textContent = state.link
		    linkState.dataset.tone = state.link === 'ESTABLISHED' ? 'ok' : 'bad'
		    linkValue.textContent = state.rtt === null ? '--' : state.rtt + ' ms'
		    linkSub.textContent = state.link === 'ESTABLISHED' ? 'host route \u00B7 1s poll' : 'no answer from host'

		    const tpsActive = state.tps !== null || state.tpsWorking
		    upState.textContent = state.tps !== null ? 'ACTIVE' : state.tpsWorking ? 'WORKING' : 'IDLE'
		    upState.dataset.tone = tpsActive ? 'ok' : 'idle'
		    upValue.textContent =
		      state.tps !== null
		        ? (state.tpsEstimated ? '~' : '') + state.tps.toFixed(1) + ' t/s'
		        : state.tpsWorking ? '...' : '--'
		    upSub.textContent =
		      state.tps !== null
		        ? (state.tpsEstimated ? 'estimated stream' : 'model stream')
		        : state.tpsWorking ? 'awaiting first token' : 'waiting for a turn'

		    if (state.threads > 0) {
		      fitMatrix()
		      let maxLoad = 0
		      let minLoad = 100
		      for (let index = 0; index < state.cores.length; index += 1) {
		        const load = state.cores[index] || 0
		        maxLoad = Math.max(maxLoad, load)
		        minLoad = Math.min(minLoad, load)
		        const level = Math.round((load / 100) * CELLS * LEVELS)
		        let text = ''
		        for (let cell = 0; cell < CELLS; cell += 1) {
		          text += BRAILLE[Math.max(0, Math.min(LEVELS, level - cell * LEVELS))]
		        }
		        if (liveSpans[index] !== undefined) {
		          liveSpans[index].textContent = text
		          liveSpans[index].dataset.hot = load > 82 ? 'on' : 'off'
		        }
		      }
		      stat.textContent = 'MAX ' + Math.round(maxLoad) + ' \u00B7 AVG ' + Math.round(state.cpu) + ' \u00B7 MIN ' + Math.round(minLoad)
		    }

		    cpuNum.textContent = Math.round(state.cpu) + '%'
		    sourceLabel.textContent = state.source === 'pdh' ? 'PDH · 1s' : 'TICKS'
		    appNum.textContent = (state.self ?? 0).toFixed(1) + '%'
		    appFill.style.width = Math.max(0, Math.min(100, (state.self ?? 0) * 4)) + '%'
		    cpuFill.style.width = Math.max(0, Math.min(100, state.cpu)) + '%'
		    const memRatio = state.memTotal > 0 ? (state.memUsed / state.memTotal) * 100 : 0
		    memNum.textContent = state.memUsed.toFixed(1) + 'G'
		    memFill.style.width = memRatio + '%'
		    heapNum.textContent = Math.round(state.heap) + 'M'
		    heapFill.style.width = Math.min(100, state.heap / 1024 * 100) + '%'
		  }

		  /* ── polling ──────────────────────────────────────────────────────────── */
		  let pollTimer = null
		  const poll = async () => {
		    const started = performance.now()
		    try {
		      const response = await fetch('/dsh-550c-skin/metrics', { cache: 'no-store' })
		      if (!response.ok) throw new Error('status ' + response.status)
		      const data = await response.json()
		      state.rtt = Math.round(performance.now() - started)
		      state.link = 'ESTABLISHED'
		      state.cpu = typeof data.cpu.load === 'number' ? data.cpu.load : 0
		      state.source = typeof data.cpu.source === 'string' ? data.cpu.source : 'ticks'
		      state.self = typeof data.cpu.self === 'number' ? data.cpu.self : 0
		      state.cores = Array.isArray(data.cpu.cores) ? data.cpu.cores : []
		      state.threads = data.cpu.count || state.cores.length
		      state.memTotal = data.mem.total / 1e9
		      state.memUsed = (data.mem.total - data.mem.free) / 1e9
		      state.heap = data.mem.heap / 1048576
		    } catch (error) {
		      state.link = 'LOST'
		      state.rtt = null
		    }
		  }

		  /* ── animation ────────────────────────────────────────────────────────── */
		  let raf = null
		  let lastDraw = 0
		  let dpr = 1
		  const syncCanvasSize = () => {
		    const rect = canvas.getBoundingClientRect()
		    if (!(rect.width > 24) || !(rect.height > 24)) return false
		    const wantedW = Math.round(rect.width * dpr)
		    const wantedH = Math.round(rect.height * dpr)
		    if (Math.abs(canvas.width - wantedW) > 2 || Math.abs(canvas.height - wantedH) > 2) {
		      resize()
		      lastCanvasWidth = rect.width
		    }
		    return size > 2
		  }

		  const frame = () => {
		    raf = window.requestAnimationFrame(frame)
		    // 静止巡航 24fps 控耗；后台/隐藏/功能页/地球关闭时零绘制。
		    if (document.visibilityState !== 'visible') return
		    if (!root.isConnected || root.dataset.compact === '1' || root.dataset.collapsed === '1' || root.dataset.hideGlobe === '1') return
		    const now = performance.now()
		    if (reducedMotion && reducedMotion.matches && lastDraw > 0 && !forceRedraw) return
		    if (!forceRedraw && lastDraw > 0 && now - lastDraw < 42) return
		    // 布局正在变化时不要抢帧：开合面板/拖宽度的动画期间，画布重绘会直接
		    // 变成掉帧。
		    if (dragging) return
		    if (!forceRedraw && lastDraw > 0 && now - lastResizeAt < 320) return
		    lastDraw = now
		    forceRedraw = false
		    // 画布尺寸可能因为面板开合、DPR 变化而落后；尺寸不对就先修，再画。
		    if (syncCanvasSize()) drawGlobe(now)
		  }

		  /* ── mount / re-mount ─────────────────────────────────────────────────── */
		  let host = null
		  let inserted = false
		  let mountTimer = null
		  let openCycle = false
		  let sizeObserver = null
		  let attachTimer = null
		  let fitTimer = null
		  let lastCanvasWidth = 0
		  let lastResizeAt = 0
		  let dragging = false
		  /**
		   * 挂载 / 重挂。
		   *
		   * 侧边栏关掉时 React 会把整个 tab host 拆掉，我们的节点跟着一起没了；
		   * 再次打开时是**新的** host。所以这里每次都重新定位当前 host：
		   *   1. 找不到 host（面板关着）→ 把自己的节点摘掉，等下次；
		   *   2. host 变了 → 直接插进新 host（不再等 260ms，否则第二次打开会是空的）；
		   *   3. 只有"本次打开的第一次插入"才延后，避开开合动画。
		   */
		  /**
		   * 右栏的内容容器。
		   *
		   * 不同版本类名不一样：老版是 _tabHostBody，新版直接是 acoR2W_tabBody。
		   * 这里按"能装内容的那个"依次退让，避免升级一次就整块挂不上。
		   */
		  /**
		   * 把右栏默认收到 300px。
		   *
		   * 不能直接改 grid 轨道（会把拖拽把手一起锁死，内容还会溢出到对话区），
		   * 所以派发一次 pointerdown/move/up，走应用自己的 setRightbar ——
		   * 之后用户想拖多宽都行。
		   */
		  let rightbarSized = false
		  let sizeAttempts = 0
		  let lastWidth = -1
		  const sizeRightbar = () => {
		    if (rightbarSized) return
		    const frame = document.querySelector('[data-slot="root"] > *')
		    if (frame === null) return
		    const col = document.querySelector('[data-rightbar-col]')
		    if (col === null) return
		    const current = col.getBoundingClientRect().width
		    if (!(current > 0)) {
		      window.setTimeout(sizeRightbar, 250)
		      return
		    }
		    if (Math.abs(current - lastWidth) > 1) {
		      lastWidth = current
		      window.setTimeout(sizeRightbar, 250)
		      return
		    }
		    if (current <= 310) { rightbarSized = true; return }
		    if (sizeAttempts > 8) { rightbarSized = true; return }
		    const handle = Array.prototype.filter.call(frame.children, (node) => {
		      const inline = node.getAttribute('style') || ''
		      const left = /left:\s*([\d.]+)px/.exec(inline)
		      return left !== null && Math.abs(parseFloat(left[1]) - (window.innerWidth - current)) < 6
		    })[0]
		    if (handle === undefined) {
		      sizeAttempts += 1
		      window.setTimeout(sizeRightbar, 250)
		      return
		    }
		    rightbarSized = true
		    const rect = handle.getBoundingClientRect()
		    const startX = rect.left + rect.width / 2
		    // 合成指针不会真的"捕获"，临时把这三个方法改成空实现；**用完必须删掉**，
		    // 否则它们会永久覆盖原型方法，用户之后再也拖不动这条边。
		    handle.setPointerCapture = () => {}
		    handle.hasPointerCapture = () => true
		    handle.releasePointerCapture = () => {}
		    const send = (type, x) => handle.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: x, button: 0, bubbles: true }))
		    const restore = () => {
		      delete handle.setPointerCapture
		      delete handle.hasPointerCapture
		      delete handle.releasePointerCapture
		    }
		    send('pointerdown', startX)
		    send('pointermove', startX + (current - 300))
		    window.requestAnimationFrame(() => {
		      window.requestAnimationFrame(() => {
		        send('pointerup', startX + (current - 300))
		        restore()
		      })
		    })
		  }

		  const findHost = () => {
		    const panel = document.querySelector('[data-rightbar-col], [data-sidebar-right-panel]')
		    if (panel === null) return null
		    // 只要 tabBody：panelBody 是包着整个面板的表层，把仪表插在那儿会变成
		    // "面板旁边多出来的一栏"（上一版就是这个错）。没有就等下一轮。
		    return (
		      panel.querySelector('[class*="tabBody"]') ??
		      panel.querySelector('[data-dockkit-pane-body]') ??
		      panel.querySelector('[class*="_tabHostBody"]') ??
		      null
		    )
		  }

		  /**
		   * 让这一栏能滚。
		   *
		   * 指南页原本是"一标题 + 四张门卡"，任何窗口高度都装得下，所以 DSH 那一栏
		   * 根本不滚（overflow 是 hidden/visible）。仪表插进去以后内容高出一大截，
		   * 侧栏又窄又矮的时候，下面的入口卡就被裁掉、够不着 —— 不是难看，是不能用。
		   *
		   * 判据不猜选择器（那套哈希每个版本都不一样），直接量：从指南页往上走，找
		   * **第一个"内容比它自己高、但自己不滚"的盒子**，只给那一个加 overflow-y:auto。
		   * 改过的盒子记在 patched 里，stop() 逐个还原，所以关掉皮肤不留任何内联样式。
		   */
		  const patched = []
		  const SLACK = 64
		  const patchScroll = (el) => {
		    patched.push({
		      el,
		      overflowY: el.style.overflowY,
		      minHeight: el.style.minHeight,
		      gutter: el.style.scrollbarGutter,
		    })
		    el.style.overflowY = 'auto'
		    el.style.minHeight = '0'
		    // 预留滚动条槽：否则"有滚动条 ↔ 没滚动条"会让可用宽度差出十来像素，
		    // 那点差正好够把两栏/一栏的滞回顶穿，就成了抖动。
		    el.style.scrollbarGutter = 'stable'
		  }
		  const restoreScroll = () => {
		    for (const item of patched) {
		      item.el.style.overflowY = item.overflowY
		      item.el.style.minHeight = item.minHeight
		      item.el.style.scrollbarGutter = item.gutter
		    }
		    patched.length = 0
		  }
		  const ensureScrollable = () => {
		    // 拖动中 / 刚变过宽度的 150ms 内：布局还没定，这时候动 overflow 就是
		    // 自己给自己制造二次回流。宁可晚一拍（调用点本身都已在防抖之后）。
		    if (dragging) return
		    if (performance.now() - lastResizeAt < 150) return
		    const panel = document.querySelector('[data-rightbar-col], [data-sidebar-right-panel]')
		    if (panel === null) return
		    // 面板开合动画期间宽度逼近 0，这个阶段的测量没有意义。
		    if (panel.clientWidth < 120) return
		    let target = null
		    let el = panel.querySelector('[data-sidebar-right-guide], [class*="_guide"]') ?? findHost()
		    while (el !== null && el !== document.body && el !== document.documentElement) {
		      const cs = window.getComputedStyle(el)
		      const scrolls = cs.overflowY === 'auto' || cs.overflowY === 'scroll'
		      if (!scrolls && el.scrollHeight > el.clientHeight + 1) { target = el; break }
		      el = el.parentElement
		    }
		    if (target !== null) {
		      if (patched.length === 1 && patched[0].el === target) return
		      restoreScroll()
		      patchScroll(target)
		      return
		    }
		    // 内容又装得下了才还回去，而且要**空出一大截**才还（滞回）：
		    // 刚好卡在临界点上反复进出，就是那条一环一环的抖动。
		    if (patched.length === 0) return
		    const only = patched[0].el
		    if (only.scrollHeight < only.clientHeight - SLACK) restoreScroll()
		  }

		  const insertNow = () => {
		    if (window.__dsh550cDashEnabled === false) return
		    const live = findHost()
		    if (live === null) return
		    // 功能页（compact）上根本不进 DOM：既不占位、也不该继续跑采样轮询。
		    // CSS 已经把它藏掉了，但那只是"看不见"——节点留着就会继续算，白烧 CPU。
		    if (root.dataset.compact === '1') {
		      if (root.parentElement !== null) root.remove()
		      host = null
		      inserted = false
		      return
		    }
		    live.insertBefore(root, live.firstChild)
		    host = live
		    inserted = true
		    resize()
		    fitMatrix()
		    // 插入瞬间容器可能还没布局（宽 0 → 画布退化成 1×1，看起来是个纯色方块），
		    // 下一帧再量一次。
		    window.requestAnimationFrame(() => {
		      const width = canvas.getBoundingClientRect().width
		      if (width > 24 && Math.abs(width - lastCanvasWidth) > 1) {
		        lastCanvasWidth = width
		        resize()
		        fitMatrix()
		      }
		      // 布局落定之后再判断这一栏装不装得下（量之前必须有一次真正的排版）。
		      ensureScrollable()
		    })
		    if (sizeObserver === null) {
		      sizeObserver = new ResizeObserver(() => {
		        // 面板收起时宽度趋近 0，内容会溢到对话区 —— 打个标记交给 CSS 隐藏。
		        // 阈值压到 60：面板展开时是 299，收起动画才会掉到 0；120 太接近，
		        // 布局抖动会让它反复隐藏/显示，看起来就是"闪"。
		        root.dataset.collapsed = root.clientWidth < 60 ? '1' : '0'
		        // 拖动侧栏改变宽度后，别人的工具条会重新换行 —— 撞没撞上要重新量一次。
		        syncCompact()
		        lastResizeAt = performance.now()
		        if (dragging) return
		        if (fitTimer !== null) window.clearTimeout(fitTimer)
		        fitTimer = window.setTimeout(() => {
		          fitTimer = null
		          if (dragging) return
		          const width = canvas.getBoundingClientRect().width
		          if (width > 24 && Math.abs(width - lastCanvasWidth) > 1) {
		            lastCanvasWidth = width
		            resize()
		          }
		          fitMatrix()
		          // 宽度变了，内容换行/高度跟着变 —— 这一栏还需不需要滚要重新量。
		          ensureScrollable()
		        }, 200)
		      })
		      sizeObserver.observe(root)
		    }
		  }

		  /**
		   * 侧边栏里点开任何一个功能页时，指南页（_guide）会被替换掉 —— 那一栏就不归我们了。
		   *
		   * 这里只认一条规矩：**不是指南页，就整块退出，连 550C 字标一起**。
		   *
		   * 上一版想"只留字标"，先撞了一次（DrawAI 的工具条铺在 tabBody 顶上，字标正好
		   * 压住 文件/编辑/图层/视图/导出）；改成几何命中测试还是没解决 —— 字标在流里、
		   * 别人的工具条也在流里，量出来"没重叠"，屏幕上却实实在在地叠着，因为撞的不是
		   * 盒子而是换行后的排版。
		   *
		   * 结论：装饰不能靠"猜这里有没有空位"活着。功能页的空间是页面主人的，
		   * 我们连字标都不留 —— 看得见的地方只在指南页、主界面和对话框里。
		   */
		  const syncCompact = () => {
		    const panel = document.querySelector('[data-rightbar-col], [data-sidebar-right-panel]')
		    const inGuide = panel !== null && panel.querySelector('[data-sidebar-right-guide], [class*="_guide"]') !== null
		    root.dataset.compact = inGuide ? '0' : '1'
		  }

		  const attach = () => {
		    syncCompact()
		    // 关掉开关之后，残留的 500ms 轮询不许再把仪表挂回来。
		    if (window.__dsh550cDashEnabled === false) return
		    // 被顶替的旧实例也不许再挂：它的轮询如果还活着，就会插出第二份。
		    if (window[DASH_SLOT] !== null && window[DASH_SLOT] !== stop) return
		    // 右栏一出现就收一次宽度（默认是画幅 45%）。
		    sizeRightbar()
		    const next = findHost()
		    if (next === null) {
		      // 面板关着：把自己的节点摘掉，避免关闭动画里还挂在对话区上。
		      if (root.parentElement !== null) root.remove()
		      host = null
		      inserted = false
		      openCycle = false
		      return
		    }
		    if (root.parentElement === next) {
		      host = next
		      inserted = true
		      openCycle = true
		      return
		    }
		    if (!openCycle) {
		      // 本次打开的第一次挂载：延后到开合动画之后，且**只排一次**队列，
		      // 否则连续 mutation 会把定时器一次次重置，永远插不进去（第二次打开为空）。
		      openCycle = true
		      if (mountTimer === null) {
		        mountTimer = window.setTimeout(() => {
		          mountTimer = null
		          insertNow()
		        }, 240)
		      }
		      return
		    }
		    insertNow()
		  }

		  const observer = new MutationObserver(() => {
		    if (attachTimer !== null) return
		    attachTimer = window.setTimeout(() => {
		      attachTimer = null
		      attach()
		    }, 200)
		  })
		  attach()
		  // MutationObserver 在这个版本的应用里收不到右栏的开合（body 上确实有
		  // mutation，回调却不触发），所以再挂一条低频兜底：只要自己的节点不在
		  // 面板里就重试一次。500ms 一次、只做两个 querySelector，代价可以忽略。
		  observer.observe(document.documentElement, { childList: true, subtree: true })
		  const attachTick = window.setInterval(() => {
		    syncCompact()
		    // 兜底：窗口被拉矮/侧栏被拖窄时可能没有 mutation 可听，这里顺手重量一次。
		    ensureScrollable()
		    // 不是当前主人就自我了断，别在这儿反复插节点。
		    if (window[DASH_SLOT] !== null && window[DASH_SLOT] !== stop) {
		      window.clearInterval(attachTick)
		      return
		    }
		    if (!root.isConnected) attach()
		  }, 500)

		  // 550C 配色切换时原地刷新色板与画布，不销毁重建仪表。
		  const themeObserver = new MutationObserver(() => {
		    readPalette()
		    resize()
		    forceRedraw = true
		    if (root.isConnected && root.dataset.hideGlobe !== '1') drawGlobe(performance.now())
		  })
		  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-550c', 'data-550c-tone'] })

		  // 实时吐字速率变化时即时刷新右栏「UPLINK」，不等 1s 定时器。
		  const onTps = () => {
		    if (!document.hidden && root.isConnected && root.dataset.compact !== '1' && root.dataset.collapsed !== '1') {
		      renderState()
		    }
		  }
		  window.addEventListener('dsh550c:tps', onTps)

		  resize()
		  renderState()
		  const isDashVisible = () =>
		    !document.hidden && root.isConnected && root.dataset.compact !== '1' && root.dataset.collapsed !== '1'
		  const needsHostPoll = () => root.dataset.hideLink !== '1' || root.dataset.hideSystem !== '1'
		  if (isDashVisible() && needsHostPoll()) void poll()
		  pollTimer = window.setInterval(() => {
		    if (!isDashVisible()) return
		    if (needsHostPoll()) void poll()
		    renderState()
		  }, 1000)
		  raf = window.requestAnimationFrame(frame)

		  const stop = () => {
		    // 只有"当前那一个"才有权关开关；被顶替的旧实例不许动它，
		    // 否则新实例刚挂上就被旧实例的 stop 关掉，然后轮询又把它挂回来 → 两份。
		    if (window[DASH_SLOT] === stop) {
		      window[DASH_SLOT] = null
		      window.__dsh550cDashEnabled = false
		    }
		    observer.disconnect()
		    themeObserver.disconnect()
		    window.removeEventListener('dsh550c:tps', onTps)
		    if (attachTimer !== null) window.clearTimeout(attachTimer)
		    if (fitTimer !== null) window.clearTimeout(fitTimer)
		    if (sizeObserver !== null) sizeObserver.disconnect()
		    if (pollTimer !== null) window.clearInterval(pollTimer)
		    if (attachTick !== null) window.clearInterval(attachTick)
		    if (raf !== null) window.cancelAnimationFrame(raf)
		    for (const node of created) node.remove()
		    // 只摘自己的节点。热重载时新实例可能已经挂上去了，全量清扫会把它的地球
		    // 一起删掉 —— 表现就是"关掉插件再打开，地球消失"。
		    root.remove()
		    // 给这一栏加的 overflow 是内联样式，必须还回去，否则关掉皮肤还留着一条滚动条。
		    restoreScroll()
		  }

		  window[DASH_SLOT] = stop
		  return stop
		}
		//#endregion

		//#region part 12
		/**
		 * The composer, rebuilt as a 550C console.
		 *
		 * WHAT THIS RESTRUCTURES
		 *
		 * The dialog box becomes three bands inside the existing card:
		 *
		 *   ┌──────────────────────────────────────────────────────────┐
		 *   │ ███ 550C ══════════════════ 42.1 t/s      SESSION · READY │  header: the animated mark, then the rate
		 *   ├──────────────────────────────────────────────────────────┤
		 *   │  描述你想要构建的内容…                                     │  the app's own input, terminal-styled
		 *   ├──────────────────────────────────────────────────────────┤
		 *   │ [+] [⏻] [完全权限]                    [算力荷载 重载] [model ▾] [↑] │  controls; the rheostat abuts the model
		 *   └──────────────────────────────────────────────────────────┘
		 *
		 * The mark and the meter share the header because they are both readouts of the
		 * same machine, and because the bar belongs under the mark it is measuring —
		 * that is how an instrument panel is actually laid out.
		 *
		 * THE LOOK
		 *
		 * Deliberately NOT a dot matrix and NOT a boxed panel. An earlier pass rendered
		 * the logotype as `█`/`·` text inside 1px right-angled brackets, which read as a
		 * 1980s compiler and clashed with the rest of DSH, whose surfaces are soft and
		 * round. The mark is now a grid of cells with the empty ones invisible, the
		 * meter is a glowing hairline rail rather than a row of characters, and the
		 * frames are gone in favour of light: no border around the mark, gradients
		 * instead of hard rules, and radii that match the app's own.
		 *
		 * This is the ONE place the skin changes layout, and it is a deliberate,
		 * authorised exception to its own rule: the rest of the shell still may not move
		 * a pixel, and tools/check-geometry.mjs still enforces that. The composer's
		 * height changes here because the point of this pass is to give the dialog box a
		 * header band and an instrument band — see docs/DESIGN.md.
		 *
		 * HOW IT INTERVENES
		 *
		 * The card is rendered by another plugin's React component, so nothing here
		 * wraps or reimplements it. Two nodes are injected — a header as the card's
		 * first child, and the rheostat immediately to the left of the model selector —
		 * and a MutationObserver re-attaches them if a re-render drops them. The app's
		 * own input, buttons, model selector and send control are left exactly where
		 * they are.
		 *
		 * THE RHEOSTAT REPLACES THE APP'S EFFORT PICKER
		 *
		 * The harness offers reasoning effort inside the model dropdown. This console
		 * moves that control out: the dropdown's effort group is marked and hidden, and
		 * the rheostat is the only place the setting appears. It is not a decoration —
		 * choosing a detent really sets the harness's own effort level, by driving the
		 * app's option button, which is the only route a third-party plugin has (there
		 * is no service for model or effort selection).
		 *
		 * THE TPS READING: TWO SOURCES, ONE NUMBER
		 *
		 * The figure shown is the APP'S OWN, read back out of `[data-composer-stats]` —
		 * the same `234 tok/s` the session row under the composer prints. Two numbers for
		 * one quantity is worse than either alone, and the header's estimate disagreed
		 * with that row by an order of magnitude, which is what got reported.
		 *
		 * The estimate is still computed, for two reasons: it drives the WORKING state
		 * (the app's figure is a session average and stays high while nothing is being
		 * written, so it must never be read as "busy now"), and it is what the header
		 * falls back to when the app's readout is not on screen. When it is the one being
		 * shown it is prefixed `~`, so an estimate never passes for a measurement.
		 *
		 * Why the estimate could never have matched on its own, measured on a real turn:
		 *
		 *   - it divided by 4 characters per token, the constant `dsh-token-meter` prices
		 *     CONTEXT with. That is a pricing heuristic tuned for English/JSON, and the
		 *     real density here measured ~2.2 characters per token for CJK-heavy output;
		 *   - it averaged over wall-clock time, so every second spent waiting for the
		 *     provider — a tool call, a retry, the gap before the first token — diluted
		 *     the reading. Over a sampled turn only 12 of 39 half-second windows were
		 *     streaming at all, and the meter sat at 41-62 while the app reported 235.
		 *
		 * The app's own figure is `decodeTokens / decodeMs`: real tokens over decode time
		 * only, with TTFT and waiting excluded. It is the better number, and it is the
		 * one already on screen.
		 *
		 * It is a SESSION figure though, so it is only shown while a turn is actually in
		 * flight; at rest the gauge goes back to `--` and an empty rail. Otherwise the
		 * header sat at `243.0 / busy` under a READY readout after a turn had failed,
		 * which looks exactly like a machine that is still working.
		 */

		/* ── the mark, as block glyphs ───────────────────────────────────────────── */

		/**
		 * A 4x5 cell font for the three glyphs the logo needs.
		 *
		 * Five rows is the smallest height that still reads as `550C`; the shapes are
		 * authored as cells so the mark is drawn in the same units as the console text
		 * around it, which is what gives it a pixel quality rather than merely making it
		 * small.
		 */
		const CONSOLE_GLYPHS = {
		  '5': ['████', '█···', '███·', '···█', '████'],
		  '0': ['·██·', '█··█', '█··█', '█··█', '·██·'],
		  C: ['·███', '█···', '█···', '█···', '·███'],
		}

		/** `550C` on five rows, one blank column between glyphs. */
		function consoleLogoRows() {
		  const order = ['5', '5', '0', 'C']
		  return Array.from({ length: 5 }, (_, row) => order.map((glyph) => CONSOLE_GLYPHS[glyph][row]).join(' '))
		}

		/** Milliseconds per logo cell while the mark writes itself out. */
		const LOGO_STEP_MS = 14

		/* ── the throughput meter ────────────────────────────────────────────────── */

		/** The harness's own text density for pricing context: four characters per token. */
		const CHARS_PER_TOKEN = 4
		/** How much output history the rate is averaged over. */
		const RATE_WINDOW_MS = 2500
		/** Sampling period for the meter. */
		const RATE_TICK_MS = 250
		/**
		 * The rate that fills the bar completely, in tokens per second.
		 *
		 * Sized for the app's own figure, which is what the header normally shows: a
		 * session sits around 200-320 tok/s, so a 120 scale would peg the bar and stop
		 * carrying information. At 400 the common case reads as a half-to-four-fifths
		 * gauge, which is a reading rather than an alarm.
		 */
		const TPS_FULL_SCALE = 400
		/** Where the app prints its own throughput, next to the turn and step counts. */
		/**
		 * 应用的统计读数节点。DSH 0.2.2 把它从"一个统计区"改成了"每个读数一个 pill"：
		 * 旧属性 data-composer-stats（复数）不复存在，新的是 data-composer-stat（单数，
		 * 值是 activity / usage 这类名字）。所以按优先级依次试，最后再退回按文案扫。
		 */
		const STATS_SELECTORS = [
		  '[data-composer-stat="activity"]',
		  '[data-composer-stats]',
		  '[data-composer-stat]',
		  '[data-composer-speed]',
		]

		/* ── the rheostat ────────────────────────────────────────────────────────── */

		/**
		 * 算力荷载推子的档位改为由 `src/effort.js` 动态从 DSH 模型目录解析（支持 4/5/6/7/任意档位，
		 * 拿不到目录时无痛回退为经典四档 `DEFAULT_EFFORT_STOPS`）。
		 */
		const LOAD_CELLS = 56

		/**
		 * Mount the console inside the composer.
		 *
		 * @returns a disposer that stops every timer, disconnects the observer and
		 *   removes both injected nodes.
		 */
		const CONSOLE_SLOT = '__dsh550cConsoleStop'

		function mountDialogConsole() {
		  // 同仪表：单例挂在 window 上，热重载换实例时也能收掉上一条控制台。
		  const previous = window[CONSOLE_SLOT]
		  if (typeof previous === 'function') {
		    try { previous() } catch { /* 旧实例清理失败不影响新实例 */ }
		  }
		  window[CONSOLE_SLOT] = null
		  for (const orphan of document.querySelectorAll('.c-console-head')) {
		    if (orphan.isConnected) orphan.remove()
		  }
		  /* ── the header band ───────────────────────────────────────────────── */

		  const header = document.createElement('div')
		  header.className = 'c-console-head'
		  header.setAttribute('aria-hidden', 'true')

		  /* The mark is a grid of CELLS, not a block of text.
		   *
		   * Rendering the logo as a `<pre>` of `█` and `·` made the empty cells visible
		   * as a dot matrix, which is what made the whole thing read like a 1980s
		   * compiler: a dot matrix is a display technology, and this machine is not
		   * being emulated, it is being depicted. As cells, the empty ones are simply
		   * invisible and the mark reads as a clean piece of lettering — and every lit
		   * cell can carry its own animation delay, which is what makes the mark move. */
		  const mark = document.createElement('div')
		  mark.className = 'c-mark'
		  const markCells = []

		  /** Build the console brand: 550C cell logotype. */
		  function buildMark() {
		    const rows = consoleLogoRows()
		    mark.style.setProperty('--cols', String(rows[0].length))
		    mark.replaceChildren()
		    markCells.length = 0
		    let sequence = 0
		    for (let row = 0; row < rows.length; row += 1) {
		      for (let column = 0; column < rows[row].length; column += 1) {
		        const cell = document.createElement('span')
		        cell.className = 'c-cell'
		        // Two phases, because the mark moves two ways:
		        //   `--col` drives the idle shimmer, a wave travelling ACROSS the mark;
		        //   `--seq` drives the loading rewrite, a sweep travelling in READING
		        //   order — which is what makes the working state look like the logo
		        //   being written out again rather than merely pulsing.
		        cell.style.setProperty('--col', String(column))
		        cell.style.setProperty('--seq', String(sequence))
		        sequence += 1
		        cell.dataset.on = rows[row][column] === '█' ? '1' : '0'
		        mark.appendChild(cell)
		        markCells.push(cell)
		      }
		    }
		  }

		  /* ── the throughput bar, in the header, right after the mark ───────── */

		  /* The meter lives beside the mark rather than in its own band: both are
		     readouts of the same machine, and a bar under the mark's own name is how an
		     instrument panel is actually laid out. The bar is long because a meter too
		     short to separate a quiet answer from a fast one is not a meter — and it
		     shows RATE, not progress, so it has no business looking like a progress
		     bar: a hairline rail with a glowing fill. */
		  const tps = document.createElement('div')
		  tps.className = 'c-tps'
		  const tpsRail = document.createElement('div')
		  tpsRail.className = 'c-tps-rail'
		  const tpsFill = document.createElement('div')
		  tpsFill.className = 'c-tps-fill'
		  tpsRail.appendChild(tpsFill)
		  const tpsValue = document.createElement('span')
		  tpsValue.className = 'c-tps-value'
		  tpsValue.textContent = '--'
		  const tpsUnit = document.createElement('span')
		  tpsUnit.className = 'c-tps-unit'
		  tpsUnit.textContent = 't/s'
		  tps.append(tpsRail, tpsValue, tpsUnit)

		  const session = document.createElement('span')
		  session.className = 'c-console-session'
		  session.textContent = 'SESSION 0x' + Math.random().toString(16).slice(2, 10).toUpperCase()
		  const state = document.createElement('span')
		  state.className = 'c-console-state'
		  state.textContent = 'BOOT'

		  // No wordmark: the mark above IS the name, and setting `550C` in type next to
		  // a 550C logotype says the same thing twice.
		  header.append(mark, tps, session, state)

		  /* ── the compute-load rheostat, laid out in the control row's middle ── */

		  /* INLINE AND ALWAYS LIVE. No trigger, no popover, nothing to open: the control
		     row already has a wide empty middle, and a fader you can see and grab at any
		     moment is the entire point of a rheostat — a control you must open first is
		     a menu, not a fader. Removing the popover also removed its dismissal
		     handling, its panel styling and its own markup, which is less machinery for
		     the same job. */
		  const load = document.createElement('div')
		  load.className = 'c-load'
		  const loadKey = document.createElement('span')
		  loadKey.className = 'c-load-key'
		  loadKey.textContent = '算力荷载'

		  let stops = DEFAULT_EFFORT_STOPS
		  let stopsKey = effortStopsKey(stops)

		  const track = document.createElement('div')
		  track.className = 'c-load-track'
		  track.setAttribute('role', 'slider')
		  track.setAttribute('aria-label', loadKey.textContent)
		  track.setAttribute('aria-valuemin', '0')
		  track.setAttribute('aria-valuemax', String(stops.length - 1))
		  // Stated from the start rather than only when it changes: a slider that never
		  // says whether it is enabled leaves the reader guessing, and `setUnavailable`
		  // would otherwise be the first thing to write this attribute at all.
		  track.setAttribute('aria-disabled', 'false')
		  track.tabIndex = 0

		  // The track is a run of DENSE NARROW SLANTED BLOCKS, lit left to right, so the
		  // load reads as a row of loading cells filling up — the shape of a segmented
		  // load meter rather than a fill level on a rail.
		  //
		  // The blocks are real elements rather than a striped gradient: a gradient can
		  // draw slanted stripes, but not separate blocks with gaps and their own edges,
		  // and the whole point of the texture is that you can count the cells. They are
		  // laid out with flex, so their width follows the track and nothing has to be
		  // recomputed when the window changes.
		  const cells = document.createElement('div')
		  cells.className = 'c-load-cells'
		  const cellNodes = []
		  for (let index = 0; index < LOAD_CELLS; index += 1) {
		    const cell = document.createElement('span')
		    cell.className = 'c-load-cell'
		    // The index drives the flow animation's phase. It is authored once, here,
		    // and read by the stylesheet as `--i`.
		    cell.style.setProperty('--i', String(index))
		    cells.appendChild(cell)
		    cellNodes.push(cell)
		  }
		  // 物理定位刻度槽：随当前模型的实际档位数动态重建，拖拽时配合磁吸阻尼提供明确手感。
		  const detents = document.createElement('div')
		  detents.className = 'c-load-detents'
		  detents.setAttribute('aria-hidden', 'true')
		  let notchNodes = []
		  function rebuildNotches() {
		    if (typeof detents.replaceChildren === 'function') detents.replaceChildren()
		    else while (detents.children.length > 0) detents.children[0].remove()
		    notchNodes = stops.map((stop) => {
		      const notch = document.createElement('span')
		      notch.className = 'c-load-notch'
		      notch.style.left = (stop.load * 100).toFixed(2) + '%'
		      detents.appendChild(notch)
		      return notch
		    })
		    track.setAttribute('aria-valuemax', String(Math.max(0, stops.length - 1)))
		  }
		  rebuildNotches()
		  const thumb = document.createElement('div')
		  thumb.className = 'c-load-thumb'
		  track.append(cells, detents, thumb)

		  const loadNow = document.createElement('span')
		  loadNow.className = 'c-load-now'

		  load.append(loadKey, track, loadNow)

		  /* ── attachment ────────────────────────────────────────────────────── */

		  let cancelled = false

		  /**
		   * Await a step, cancellably. Keys on disposal only — never on connectivity.
		   *
		   * Declared here rather than beside the boot sequence because the rheostat's
		   * apply path uses it too, and a `const` used before its declaration is a
		   * temporal-dead-zone throw — silent here, since the promise that would carry
		   * it is deliberately not awaited.
		   */
		  const sleep = (ms) =>
		    new Promise((resolve) => {
		      const timer = window.setTimeout(resolve, ms)
		      if (cancelled) {
		        window.clearTimeout(timer)
		        resolve()
		      }
		    })

		  const card = () => document.querySelector('[data-composer-card]')
		  /** The app's trailing group, which the row pushes to its right edge. */
		  const trailingGroup = (host) => host.querySelector('[class*="_trailing"]')

		  /**
		   * Mark the app's own reasoning-effort cell so the stylesheet can hide it.
		   *
		   * The rheostat REPLACES that control, so it must not also be offered in the
		   * model dropdown — two controls for one setting is worse than either alone.
		   *
		   * The effort picker is a CELL in the model menu (`模型` / `推理等级`), not a
		   * group, and not a flat list: it opens a submenu. The first version of this
		   * looked for a `_7KE1Ra_group` with a `_groupTitle` — a structure this build
		   * does not have — so it marked nothing and hid nothing, while reporting
		   * success. It now finds the cell by its own label.
		   *
		   * SELECTORS USE THE LOCAL NAME ONLY, NEVER THE HASH IN FRONT OF IT. `_7KE1Ra`
		   * was the web profile's build hash; the DESKTOP app ships a different build
		   * (its asar spells the same classes `wq12jW_triggerEffort`, `LOs-Za_cell`) and
		   * `_7KE1Ra_` appears in it zero times. So on the desktop every one of these
		   * selectors matched nothing: the effort cell was never marked, stayed visible
		   * in the menu next to the fader that had supposedly replaced it, and the drive
		   * could not find the trigger either — while the console went on painting a
		   * level. The hash changes per build; the local name does not.
		   *
		   * Hidden, never removed: the cell is what the console clicks to reach the real
		   * level options, and a `display:none` element is still clickable.
		   */
		  function markEffortCell() {
		    markEffortCells()
		  }

		  function attach() {
		    const host = card()
		    if (host === null) return false

		    // Header first: the band above the input. It carries the mark and the
		    // throughput bar, so there is no separate meter row to place.
		    if (header.parentElement !== host) host.insertBefore(header, host.firstChild)

		    // The rheostat fills the CONTROL ROW'S MIDDLE: between the app's tools group
		    // and its trailing group, which is exactly where the row has empty space and
		    // where the user asked for it. It is one more flex item in the app's own row,
		    // never an overlay on it.
		    const row = host.querySelector('[class*="_row"]')
		    if (row !== null && load.parentElement !== row) {
		      const trailing = trailingGroup(host)
		      if (trailing !== null && trailing.parentElement === row) row.insertBefore(load, trailing)
		      else row.appendChild(load)
		    }

		    markEffortCell()
		    return true
		  }

		  const observer = new MutationObserver(() => {
		    if (!cancelled) attach()
		  })
		  observer.observe(document.body, { childList: true, subtree: true })
		  attach()

		  /* ── the throughput meter ──────────────────────────────────────────── */

		  /**
		   * The conversation's own text — messages, and NOT the input.
		   *
		   * `[data-conversation-scroll]` is the tempting container and it is the wrong
		   * one: the composer sits INSIDE it (through `[data-composer-seat]`), so its
		   * text content includes whatever is being typed. Measuring it meant every
		   * keystroke read as output — the meter moved and the mark started loading
		   * before anything had been sent, which is exactly the bug that was reported.
		   *
		   * `[data-chat-flow]` holds the turns and excludes the composer entirely
		   * (verified by containment, not by assumption). There is deliberately NO
		   * fallback to the scroll container: a fallback would quietly restore the bug
		   * on any page where the flow is absent, and an absent flow means there is
		   * nothing to measure anyway.
		   */
		  const transcript = () => document.querySelector('[data-chat-flow]')
		  /** Rolling (timestamp, cumulative characters) samples. */
		  let samples = []
		  let lastChars = 0

		  /** Count the conversation's visible characters — what grows as text streams. */
		  function transcriptChars() {
		    const node = transcript()
		    return node === null ? 0 : (node.textContent ?? '').length
		  }

		  /**
		   * The app's own throughput, read from the session row it already prints.
		   *
		   * The row is `[data-composer-stats]` — a data attribute, not one of the hashed
		   * class names, so it survives a rebuild. Its label is
		   * `8 轮 15 步 · 234 tok/s`, and the unit is `tok/s` in every locale DSH ships
		   * (checked against both the zh and en catalogues), so matching on the unit
		   * rather than on the surrounding words is safe to localise against.
		   *
		   * Returns null when the row is absent — the user can turn that readout off in
		   * settings, and a console should say "unknown" rather than invent a number.
		   *
		   * @returns {number|null} tokens per second, or null if the app is not showing one.
		   */
		  /**
		   * 【兼容】DSH 0.2.1-rc.2 去掉了 `[data-composer-stats]` 这个属性。
		   * 老选择器先照常试；没有了就退回**按文案找**：单位 `tok/s` 在所有语言包里
		   * 都不翻译（见 message.tokensPerSecond 的模板），所以匹配单位是安全的。
		   * 找到的节点会缓存；节点被移除（换会话/重渲染）时再重扫，重扫最多 5 秒一次，
		   * 免得每 250ms 扫一遍整个 body。
		   */
		  let statsCache = null
		  let nextScanAt = 0
		  let lastWorking = false

		  function findStatsNode() {
		    if (Date.now() < nextScanAt) {
		      // 缓存窗口内也允许直接命中属性，代价只有一次 querySelector
		      for (const selector of STATS_SELECTORS) {
		        const node = document.querySelector(selector)
		        if (node !== null && node.closest('.c-tps') === null) return node
		      }
		      return null
		    }
		    nextScanAt = Date.now() + 1000
		    // 数字和单位可能被拆进不同节点，所以不能只看叶子：在"包含完整读数的最小
		    // 节点"上按 textContent 匹配，再往下取最内层。
		    const pattern = /(\d[\d,.]*)\s*(tok\/s|t\/s|tok(?![a-z]))/i
		    for (const selector of STATS_SELECTORS) {
		      for (const node of document.querySelectorAll(selector)) {
		        if (node.closest('.c-tps') !== null) continue
		        if (pattern.test((node.textContent ?? '').trim())) return node
		      }
		    }
		    let best = null
		    for (const el of document.body.querySelectorAll('span,div,button,li')) {
		      if (el.closest('.c-tps') !== null) continue
		      const text = (el.textContent ?? '').trim()
		      if (text.length === 0 || text.length > 64) continue
		      if (!pattern.test(text)) continue
		      if (best === null || best.contains(el)) best = el
		    }
		    return best
		  }

		  function appThroughput() {
		    if (statsCache === null || !statsCache.isConnected) statsCache = findStatsNode()
		    if (statsCache === null) return null
		    const button = statsCache.querySelector('button') ?? statsCache
		    const label = button.getAttribute('aria-label') ?? button.textContent ?? ''
		    // 单位在 0.2.x 有两种写法：tok/s 和 T/s；千分位逗号也要能吃掉。
		    const match = label.match(/(\d[\d,.]*)\s*(tok\/s|t\/s|tok(?![a-z]))/i)
		    return match === null ? null : Number(match[1].replace(/,/g, ''))
		  }

		  /**
		   * Paint the meter for one rate.
		   *
		   * The parameter is named `rate`, not `tpsValue`: the element above is
		   * `tpsValue`, and a parameter of the same name shadowed it — so the write went
		   * onto a number primitive and was silently discarded. The bar kept working
		   * (its element was not shadowed), which is exactly how that bug hides.
		   *
		   * `estimated` is carried into the text as a `~` rather than left to the
		   * reader's assumption: the two sources are not the same measurement and must
		   * not look like the same measurement.
		   */
		  let lastPublishedRate = null
		  let lastPublishedWorking = false
		  let lastPublishedEstimated = false

		  /** 把实时吐字速率同步给右栏仪表（下行遥测 / UPLINK），只在数值或状态变化时派发事件。 */
		  function publishLiveTps(rate, working, estimated) {
		    const clean = working && rate >= 0.05 ? Math.round(rate * 10) / 10 : null
		    const est = Boolean(estimated)
		    const changed =
		      clean !== lastPublishedRate ||
		      working !== lastPublishedWorking ||
		      est !== lastPublishedEstimated
		    window.__dsh550cLiveTps = { rate: clean, working: Boolean(working), estimated: est, at: Date.now() }
		    if (!changed) return
		    lastPublishedRate = clean
		    lastPublishedWorking = Boolean(working)
		    lastPublishedEstimated = est
		    try {
		      window.dispatchEvent(new CustomEvent('dsh550c:tps', { detail: window.__dsh550cLiveTps }))
		    } catch { /* ignore */ }
		  }

		  function renderTps(rate, estimated) {
		    const fraction = Math.max(0, Math.min(1, rate / TPS_FULL_SCALE))
		    // The rail is a RATE gauge, not a progress bar: the fill is how fast the
		    // machine is writing right now, so it falls back on its own when output
		    // stops. A short transition keeps it from looking like a level that jumps.
		    tpsFill.style.width = (fraction * 100).toFixed(1) + '%'
		    tpsValue.textContent = rate < 0.05 ? '--' : (estimated ? '~' : '') + rate.toFixed(1)
		    tps.setAttribute('data-550c-source', estimated ? 'estimate' : 'app')
		    tps.setAttribute('data-550c-level', rate >= TPS_FULL_SCALE * 0.7 ? 'hot' : rate >= TPS_FULL_SCALE * 0.3 ? 'busy' : 'idle')
		    publishLiveTps(rate, lastWorking, estimated)
		  }

		  /**
		   * Is the agent working right now?
		   *
		   * Read from the app's own markers rather than guessed, and from more than one,
		   * because each covers a different part of a run:
		   *
		   *   `[data-chat-running]`     a turn is in flight — the row that prints
		   *                             `深度求索中，用时 41秒`. Present for the WHOLE turn,
		   *                             including the phases before any text arrives and
		   *                             the gaps while a tool runs, which is why it is
		   *                             the first marker here.
		   *   `[data-streaming]`        the assistant's text is arriving right now
		   *   `[data-state="running"]`  a reasoning block is still open
		   *   the measured output rate  the conversation is growing, which catches
		   *                             anything the two markers miss
		   *
		   * The rate is held for a moment after it stops, so the mark does not flicker
		   * back to idle in the gaps between chunks — and it only counts when the growth
		   * is SUSTAINED. A single jump is what expanding a disclosure does to the flow's
		   * text, and one jump is not work; two ticks in a row is streaming.
		   */
		  const WORKING_MARKERS = ['[data-chat-running]', '[data-streaming]', '[data-state="running"]']
		  let rateHoldUntil = 0
		  let growingStreak = 0

		  // On newer hosts the composer publishes a native Stop action for the active
		  // turn, including the wait before the first token and tool calls. Scope it to
		  // this composer so an unrelated running job cannot light the satellite.
		  const stopLabels = new Set([
		    '停止生成', 'Stop generating', '生成を停止', 'Detener generación',
		    'Arrêter la génération', 'Generierung stoppen', 'Остановить генерацию', 'Parar geração',
		  ])
		  function hasWorkingMarker() {
		    const composer = card()
		    const region = composer?.closest('[data-conversation-scroll]') ?? composer
		    for (const button of composer?.querySelectorAll('button[aria-label]') ?? []) {
		      if (stopLabels.has(button.getAttribute('aria-label'))) return true
		    }
		    return WORKING_MARKERS.some((selector) => region?.querySelector(selector) != null)
		  }

		  /** Paint the mark's working state, and the header's own readout with it. */
		  function renderWorking(working) {
		    if (working === (header.getAttribute('data-550c-working') !== null)) return
		    if (working) header.setAttribute('data-550c-working', '')
		    else header.removeAttribute('data-550c-working')
		    // The readout says what the mark is showing, so the state is legible as text
		    // too and not only as movement.
		    state.textContent = working ? 'RUNNING' : 'READY'
		  }

		  let idleProbe = 0

		  function tickTps() {
		    if (cancelled) return
		    // 后台不跑：动画已经由 CSS 暂停，这里再把轮询也停掉。
		    if (document.hidden) return
		    syncFromApp()
		    const now = Date.now()
		    const marked = hasWorkingMarker()
		    /* 【性能】空闲时不做全量文本测量。
		       `transcriptChars()` 读的是整段对话的 textContent —— 在几百步的长会话里
		       这是一次 O(n) 的文本拼接，原来每 250ms 跑一次、跑一整天。
		       没有运行标记、也不在保持窗口里时，读数本来就是 READY + 归零，
		       所以只每 4 拍（1 秒）探一次，用来兜住"应用没给标记但确实在出字"的情况。 */
		    if (!marked && now >= rateHoldUntil) {
		      idleProbe += 1
		      if (idleProbe % 4 !== 0) {
		        samples = []
		        growingStreak = 0
		        lastWorking = false
		        renderTps(0, false)
		        renderWorking(false)
		        return
		      }
		    }
		    const total = transcriptChars()
		    // 空转了一段时间再开工：旧样本已经过期，重新起窗，免得算出个位数速率。
		    if (samples.length > 0 && now - samples[samples.length - 1].at > RATE_WINDOW_MS * 2) samples = []
		    samples.push({ at: now, chars: total })
		    while (samples.length > 1 && now - samples[0].at > RATE_WINDOW_MS) samples.shift()

		    const oldest = samples[0]
		    const elapsed = (now - oldest.at) / 1000
		    const grown = total - oldest.chars
		    // A shrinking transcript means a session switch or a re-render, not negative
		    // throughput: reset the window instead of reporting nonsense.
		    if (grown < 0) {
		      samples = [{ at: now, chars: total }]
		      growingStreak = 0
		      const working = hasWorkingMarker()
		      lastWorking = working
		      if (!working) {
		        renderTps(0, false)
		      } else {
		        const reset = appThroughput()
		        renderTps(reset === null ? 0 : reset, reset === null)
		      }
		      renderWorking(working)
		      return
		    }
		    const rate = elapsed < 0.4 ? 0 : grown / elapsed
		    const measured = rate / CHARS_PER_TOKEN
		    // WORKING IS DRIVEN BY MEASURED GROWTH, NEVER BY THE APP'S FIGURE. That
		    // figure is a session average: it reads ~235 tok/s while the machine is
		    // writing nothing at all (measured: 3 seconds of a running turn with zero
		    // characters appended anywhere in the DOM, and the app still reporting 234).
		    // Feeding it into this counter would pin the mark in its working state for
		    // the whole session.
		    if (measured > 0.5) growingStreak += 1
		    else growingStreak = 0
		    if (growingStreak >= 2) rateHoldUntil = now + 1200

		    // ...but the NUMBER prefers the app's, so the header and the session row
		    // cannot disagree. The estimate is only shown when there is nothing to read.
		    //
		    // AND NOTHING IS SHOWN WHEN NOTHING IS RUNNING. The app's figure is a SESSION
		    // average: it keeps reading ~243 tok/s long after a turn has finished — and
		    // after one that failed. Left on the gauge it drew a 60%-full, "busy"-coloured
		    // bar under a header that said READY, which reads as a machine still working.
		    // A rate gauge has to fall to rest when the rate is not being taken.
		    const working = marked || now < rateHoldUntil
		    // 开工的那一刻强制重扫一次：状态行可能刚刚才出现，等下一次 1 秒轮询
		    // 会让表头空上半秒到一秒，看起来就是"没有读数"。
		    if (working && !lastWorking) {
		      statsCache = null
		      nextScanAt = 0
		    }
		    lastWorking = working
		    const reported = appThroughput()
		    if (!working) renderTps(0, false)
		    else renderTps(reported === null ? measured : reported, reported === null)
		    renderWorking(working)

		  }

		  // The meter is driven by observed growth, so it needs no cooperation from the
		  // app and keeps working through any renderer change.
		  const tpsTimer = window.setInterval(tickTps, RATE_TICK_MS)
		  lastChars = transcriptChars()

		  /* ── the rheostat ──────────────────────────────────────────────────── */

		  let index = 0

		  /**
		   * When the last drive finished, so the reconcile below can keep its hands off
		   * a value the user just set.
		   */
		  let driveSettledUntil = 0

		  /**
		   * True when the harness offers no reasoning-effort setting for this model.
		   *
		   * `ModelSelect` renders its effort suffix only when the model HAS one
		   * (`effortLabel !== void 0 && <span className={triggerEffort}>`), so an absent
		   * suffix is the app's own way of saying there is nothing to choose. Without
		   * this the fader stayed fully interactive on such a model and went on painting
		   * 空载 / 轻载 / 重载 / 满载 — four levels of a setting that does not exist, and
		   * a drag that silently did nothing. Same lie as the mount bug, one layer down.
		   *
		   * Declared unavailable only after the model trigger has been up for
		   * `EFFORT_ABSENT_TICKS` consecutive samples without a suffix, because during
		   * boot the composer exists before the trigger renders and a single miss would
		   * flash "not applicable" over a control that is about to appear.
		   */
		  let unavailable = false
		  let absentStreak = 0

		  /** How many 250ms samples of "trigger up, no suffix" before it is believed. */
		  const EFFORT_ABSENT_TICKS = 8

		  /**
		   * Paint the unavailable state, or come back from it.
		   *
		   * The track keeps its place — the row is the app's layout and this control's
		   * own furniture lives inside it — but it stops being a control: no lit blocks,
		   * no handle, `aria-disabled`, and the readout says what is true rather than
		   * naming a level.
		   */
		  function setUnavailable(flag) {
		    unavailable = flag
		    track.setAttribute('aria-disabled', flag ? 'true' : 'false')
		    if (flag) {
		      load.setAttribute('data-550c-unavailable', '')
		      loadNow.textContent = '不适用'
		      for (const cell of cellNodes) cell.setAttribute('data-lit', '0')
		      thumb.style.left = '0%'
		    } else {
		      load.removeAttribute('data-550c-unavailable')
		      paint()
		    }
		  }

		  /**
		   * The harness's own effort level, read back as one of our detents.
		   *
		   * The fader used to start at index 0 and never look at the app, so a page that
		   * loaded with the harness at `Max` still showed 空载 at the bottom of the
		   * track. The readout was not stale, it was unrelated to the machine — and a
		   * control that reports a level the app is not at reads as a control that does
		   * nothing, which is how it was reported.
		   *
		   * The label lives on `[class*="_triggerEffort"]`, the app's own effort suffix
		   * on the model trigger. The skin hides that node (the fader replaces it), and a
		   * hidden node still holds its text, so this reads the app's state without the
		   * user seeing the level stated twice. The local name only — never the build
		   * hash in front of it, for the reason spelled out in `markEffortCell`.
		   *
		   * @returns {number|null} index into `LOAD_STOPS`, or null when unreadable.
		   */
		  function appEffortIndex() {
		    const label = readComposerEffortLabel(card())
		    return matchEffortStopIndex(stops, label)
		  }

		  /** 根据当前模型刷新动态档位列表（切换模型或目录到达时平滑重建刻度）。 */
		  function syncDynamicStops() {
		    const host = card()
		    const resolved = resolveComposerEffortStops(host)
		    const nextKey = effortStopsKey(resolved.stops)
		    let changed = false
		    if (nextKey !== stopsKey) {
		      const prevId = stops[index]?.id ?? null
		      stops = resolved.stops
		      stopsKey = nextKey
		      rebuildNotches()
		      const byApp = appEffortIndex()
		      if (byApp !== null) {
		        index = byApp
		      } else if (prevId !== null) {
		        const keep = stops.findIndex((s) => s.id === prevId)
		        index = keep !== -1 ? keep : Math.min(index, stops.length - 1)
		      } else {
		        index = Math.min(index, stops.length - 1)
		      }
		      changed = true
		    }
		    return { resolved, changed }
		  }

		  /**
		   * Adopt the app's level when it is the app that moved, not us.
		   *
		   * Guarded twice on purpose: never during a drive, and never in the couple of
		   * seconds after one. A drive takes a few frames to land, and reconciling in
		   * that window would snap the fader back to the level it was leaving — the user
		   * would drag, watch it jump home, and conclude the control is broken.
		   */
		  function syncFromApp() {
		    if (driving || pointerActive) return

		    const { resolved, changed } = syncDynamicStops()

		    // Availability first: a model without an effort setting has no suffix, and
		    // the fader has to stop offering one. The model trigger is found by its own
		    // role — `button[aria-haspopup="menu"]` inside the composer — because the
		    // suffix that normally leads us to it is exactly what is missing here.
		    const host = card()
		    const suffixPresent = readComposerEffortLabel(host) !== '' || (host ?? document).querySelector('[class*="_triggerEffort"]') !== null
		    if (!suffixPresent) {
		      const trigger = host === null ? null : findComposerModelTrigger(host)
		      if (resolved.source === 'catalog' && resolved.available === false) {
		        absentStreak = EFFORT_ABSENT_TICKS
		        if (!unavailable) setUnavailable(true)
		        return
		      }
		      if (trigger !== null) {
		        absentStreak += 1
		        if (absentStreak >= EFFORT_ABSENT_TICKS && !unavailable) setUnavailable(true)
		      }
		      return
		    }
		    absentStreak = 0
		    if (unavailable) {
		      setUnavailable(false)
		    }

		    if (Date.now() < driveSettledUntil) {
		      if (changed) paint(false)
		      return
		    }
		    const position = appEffortIndex()
		    if (position !== null && position !== index) {
		      index = position
		      paint()
		    } else if (changed) {
		      paint(false)
		    }
		  }

		  const unsubCatalog = subscribeEffortCatalog(() => {
		    if (!cancelled) syncFromApp()
		  })

		  /** 当前视觉滑块位置与阻尼弹簧物理状态（只在滑动/归位时跑 rAF，静止零开销）。 */
		  let visualFraction = stops[0].load
		  let targetFraction = stops[0].load
		  let visualVelocity = 0
		  let sliderRaf = 0
		  let sliderLastAt = 0
		  let kickTimer = null

		  function stopLabel(stop) {
		    return stop.label
		  }

		  /** 将连续位置渲染到斜切格、游标与热度色阶（拖拽过程逐格跟手，零跳变）。 */
		  function renderVisualFraction(fraction, activeIndex) {
		    const clamped = Math.max(0, Math.min(1, fraction))
		    const lit = Math.round(clamped * LOAD_CELLS)
		    for (let position = 0; position < LOAD_CELLS; position += 1) {
		      cellNodes[position].dataset.lit = position < lit ? '1' : '0'
		    }
		    thumb.style.left = (clamped * 100).toFixed(2) + '%'
		    for (let position = 0; position < notchNodes.length; position += 1) {
		      notchNodes[position].dataset.active = position === activeIndex ? '1' : '0'
		      notchNodes[position].dataset.passed = position < activeIndex ? '1' : '0'
		    }
		    const level = effortHeatLevel(stops, activeIndex)
		    for (const node of [load, track]) node.setAttribute('data-550c-level', level)
		  }

		  /** 档位切换瞬间的机械微振回弹（仅视觉脉冲，不触发布局回流）。 */
		  function kickDetent() {
		    load.setAttribute('data-detent-kick', '1')
		    if (kickTimer !== null) window.clearTimeout(kickTimer)
		    kickTimer = window.setTimeout(() => {
		      kickTimer = null
		      load.removeAttribute('data-detent-kick')
		    }, 150)
		  }

		  /** 弹簧阻尼跟随循环：拖拽时紧跟手指并带机械阻尼，松手后平滑落入卡槽。 */
		  function ensureSliderMotion() {
		    if (sliderRaf !== 0 || cancelled) return
		    sliderLastAt = performance.now()
		    const step = (now) => {
		      sliderRaf = 0
		      if (cancelled || unavailable) return
		      const dt = Math.min(0.032, Math.max(0.004, (now - sliderLastAt) / 1000))
		      sliderLastAt = now
		      const stiffness = pointerActive ? 360 : 280
		      const damping = pointerActive ? 34 : 26
		      const force = (targetFraction - visualFraction) * stiffness - visualVelocity * damping
		      visualVelocity += force * dt
		      visualFraction += visualVelocity * dt
		      if (Math.abs(targetFraction - visualFraction) < 0.0012 && Math.abs(visualVelocity) < 0.004) {
		        visualFraction = targetFraction
		        visualVelocity = 0
		        renderVisualFraction(visualFraction, index)
		        return
		      }
		      renderVisualFraction(visualFraction, index)
		      sliderRaf = window.requestAnimationFrame(step)
		    }
		    sliderRaf = window.requestAnimationFrame(step)
		  }

		  /** Paint the fader and its readout for one detent. */
		  function paint(animate) {
		    const safeIdx = Math.max(0, Math.min(stops.length - 1, index))
		    index = safeIdx
		    const stop = stops[safeIdx]
		    const label = stopLabel(stop)
		    loadNow.textContent = label
		    track.setAttribute('aria-valuenow', String(safeIdx))
		    track.setAttribute('aria-valuetext', stop.name && stop.name !== label ? label + ' (' + stop.name + ')' : label)
		    load.setAttribute('data-550c-load', String(Math.round(stop.load * 100)))
		    targetFraction = stop.load
		    if (animate === true && !document.hidden) {
		      ensureSliderMotion()
		    } else {
		      visualFraction = stop.load
		      visualVelocity = 0
		      renderVisualFraction(visualFraction, safeIdx)
		    }
		  }

		  /**
		   * True while the console is driving the app's own menus.
		   *
		   * Applying a level means opening the app's model menu, stepping into its effort
		   * submenu and clicking an option. The app closes those menus on an outside
		   * click, so a drive must not be interrupted by one — and while it runs, the
		   * console must not treat the clicks it makes as user input either.
		   */
		  let driving = false

		  /**
		   * The level the console is trying to set, and whether a drive is in flight.
		   *
		   * Drives are SERIALISED, and this is not a refinement — it is a correctness
		   * fix. Each drive opens the app's menus, clicks through them and closes them
		   * again, so two running at once fight over the same popovers. Dragging the
		   * fader or holding an arrow key fires a change per step, which started a drive
		   * per step: three quick steps to `满载` left the harness on `Low`, and four
		   * back to `空载` left it on `High` — the app was being set to a level nobody
		   * asked for, by whichever drive happened to click last.
		   *
		   * With one loop and a single pending target, rapid changes coalesce: the
		   * intermediate levels are skipped and the harness ends on the one you stopped
		   * at, which is the only outcome that matters.
		   */
		  let pendingLevel = null
		  let applying = false

		  async function applyLevel(stop) {
		    pendingLevel = stop
		    if (applying) return
		    applying = true
		    try {
		      while (pendingLevel !== null && !cancelled) {
		        const target = pendingLevel
		        pendingLevel = null
		        await driveApp(target)
		      }
		    } finally {
		      applying = false
		    }
		  }

		  async function driveApp(stop) {
		    return driveEffortMenu(stop, {
		      getHost: card,
		      getStops: () => stops,
		      sleep,
		      isCancelled: () => cancelled,
		      onStart: () => { driving = true },
		      onFinish: () => {
		        driving = false
		        driveSettledUntil = Date.now() + 2500
		      },
		    })
		  }

		  function select(next, apply, animate) {
		    if (unavailable) return
		    const clamped = Math.max(0, Math.min(stops.length - 1, next))
		    const changed = clamped !== index
		    index = clamped
		    if (changed) kickDetent()
		    paint(animate !== false)
		    if (apply === true) void applyLevel(stops[index])
		  }

		  // 磁吸卡槽阻尼算法：按当前档位数自适应磁吸半径，靠近卡槽时施加三次平滑阻力，
		  // 推过阻力阈值后丝滑滑出到下一卡槽；松手时弹簧阻尼精准落定。
		  let pointerActive = false
		  let wheelLockUntil = 0

		  const rawFractionAt = (clientX) => {
		    const rect = track.getBoundingClientRect()
		    if (rect.width === 0) return stops[index].load
		    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
		  }

		  const nearestDetentIndex = (fraction) => {
		    let best = 0
		    let bestDistance = Infinity
		    for (let position = 0; position < stops.length; position += 1) {
		      const distance = Math.abs(stops[position].load - fraction)
		      if (distance < bestDistance) {
		        bestDistance = distance
		        best = position
		      }
		    }
		    return best
		  }

		  const applyDetentDamping = (raw) => {
		    const nearest = nearestDetentIndex(raw)
		    const center = stops[nearest].load
		    const dist = raw - center
		    const radius = effortDetentRadius(stops)
		    if (Math.abs(dist) >= radius) return { damped: raw, detent: nearest }
		    const u = dist / radius
		    return { damped: center + dist * (0.28 + 0.72 * u * u), detent: nearest }
		  }

		  const trackDrag = (clientX) => {
		    const raw = rawFractionAt(clientX)
		    const { damped, detent } = applyDetentDamping(raw)
		    const changed = detent !== index
		    index = detent
		    if (changed) {
		      const stop = stops[index]
		      const label = stopLabel(stop)
		      loadNow.textContent = label
		      track.setAttribute('aria-valuenow', String(index))
		      track.setAttribute('aria-valuetext', stop.name && stop.name !== label ? label + ' (' + stop.name + ')' : label)
		      load.setAttribute('data-550c-load', String(Math.round(stop.load * 100)))
		      kickDetent()
		    }
		    targetFraction = Math.max(0.02, Math.min(0.99, damped))
		    ensureSliderMotion()
		  }

		  track.addEventListener('pointerdown', (event) => {
		    if (unavailable) return
		    event.preventDefault()
		    track.focus({ preventScroll: true })
		    track.setPointerCapture(event.pointerId)
		    pointerActive = true
		    track.dataset.dragging = '1'
		    trackDrag(event.clientX)
		  })
		  track.addEventListener('pointermove', (event) => {
		    if (!track.hasPointerCapture(event.pointerId)) return
		    trackDrag(event.clientX)
		  })
		  track.addEventListener('pointerup', (event) => {
		    if (!track.hasPointerCapture(event.pointerId)) return
		    track.releasePointerCapture(event.pointerId)
		    pointerActive = false
		    delete track.dataset.dragging
		    const finalIndex = nearestDetentIndex(rawFractionAt(event.clientX))
		    select(finalIndex, true, true)
		  })

		  track.addEventListener('lostpointercapture', () => {
		    if (!pointerActive) return
		    pointerActive = false
		    delete track.dataset.dragging
		    const position = appEffortIndex()
		    select(position !== null ? position : index, false, true)
		  })

		  // 鼠标滚轮精细步进档位（带 160ms 防抖避免触控板连跳）
		  track.addEventListener('wheel', (event) => {
		    if (unavailable) return
		    event.preventDefault()
		    const now = performance.now()
		    if (now < wheelLockUntil) return
		    wheelLockUntil = now + 160
		    const delta = event.deltaY < 0 || event.deltaX > 0 ? 1 : -1
		    select(index + delta, true, true)
		  }, { passive: false })

		  // Keyboard, so the control is not mouse-only.
		  track.addEventListener('keydown', (event) => {
		    if (unavailable) return
		    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
		      event.preventDefault()
		      select(index - 1, true, true)
		    }
		    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
		      event.preventDefault()
		      select(index + 1, true, true)
		    }
		    if (event.key === 'Home' || event.key === 'End') {
		      event.preventDefault()
		      select(event.key === 'Home' ? 0 : stops.length - 1, true, true)
		    }
		  })

		  paint(false)
		  syncFromApp()

		  /* ── the boot ──────────────────────────────────────────────────────── */

		  async function boot() {
		    // Wait for the shell to render a composer; the sequence is short and
		    // starting it into a detached node would waste the whole thing.
		    for (let attempt = 0; attempt < 80; attempt += 1) {
		      if (cancelled) return
		      if (attach()) break
		      await sleep(120)
		    }
		    if (cancelled) return

		    // The mark writes itself out cell by cell, then keeps moving. The write is
		    // the boot beat; the shimmer that follows is what stops a finished logotype
		    // from looking like a sticker.
		    buildMark()
		    const lit = markCells.filter((cell) => cell.dataset.on === '1')
		    for (const cell of lit) {
		      if (cancelled) return
		      cell.setAttribute('data-lit', '1')
		      await sleep(LOGO_STEP_MS)
		    }
		    state.textContent = 'READY'
		  }

		  boot().catch(() => {
		    /* a disposed console has nothing left to report */
		  })

		  const stop = () => {
		    if (window[CONSOLE_SLOT] === stop) window[CONSOLE_SLOT] = null
		    window.__dsh550cLiveTps = null
		    try { window.dispatchEvent(new CustomEvent('dsh550c:tps', { detail: null })) } catch { /* ignore */ }
		    cancelled = true
		    unsubCatalog()
		    if (sliderRaf !== 0) window.cancelAnimationFrame(sliderRaf)
		    if (kickTimer !== null) window.clearTimeout(kickTimer)
		    window.clearInterval(tpsTimer)
		    observer.disconnect()
		    // A drive may still be in flight when the skin is switched off, so the
		    // invisibility marker is cleared here too — otherwise the app's own menu
		    // would stay hidden after the console is gone.
		    document.documentElement.removeAttribute('data-550c-driving')
		    // The meter lives inside the header, so removing the header takes it too.
		    header.remove()
		    load.remove()
		    // The marker is on the app's own node, so it has to be taken back off —
		    // leaving it would keep the effort group hidden after the skin is gone.
		    clearEffortCellMarks()
		    void lastChars
		  }

		  window[CONSOLE_SLOT] = stop
		  return stop
		}
		//#endregion

		//#region part 13
		/**
		 * 550C 设置页 —— 跨仓库稳定契约区（boot ↔ skin 逐字相同）。
		 *
		 * 这个文件在两个包里各存一份，【内容必须逐字一致】：
		 * scripts/check-skin-contract.mjs（两边都有）会比对 sha 与关键结构。
		 *
		 * 契约内容：
		 *   PANEL_TABS / PANEL_SLOTS  页面 tabs 与三个子 slot（第三方可按 slot 挂载）
		 *   PANEL_SHELL_CSS           页壳样式（视觉与可访问性不许漂移）
		 *   Panel550c                 页壳组件（tablist / tab / tabpanel）
		 *   dsh550cClaimPage 等       平等幂等的页面协调协议（window 公共协调对象）
		 *
		 * 协调协议（谁先加载谁创建页面）：
		 *   window.__dsh550cSettingsPage = { owner, claimants }
		 *   · claim：把自己登记成 claimant；若当前没有 owner，立刻选举自己并注册页面
		 *   · 页面注册走 ctx.slots.inject('settings.section', …)，插槽未声明时自然等待
		 *   · 同一 id 重复 claim（重复 apply / 热重载）只更新自己那一条，不重复注册
		 *   · release（owner disposer / 插件 teardown）：摘掉自己；若自己是 owner，
		 *     释放页面并立刻重新选举下一个存活 claimant —— 页面不会永久空白
		 *   · 两个插件同时 claim：JS 单线程，先到先得，后者待命
		 *
		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
		 * 所以【绝对不能出现反引号或美元加大括号】。
		 */

		/** window 上唯一的页面协调对象。 */
		const DSH550C_PAGE_KEY = '__dsh550cSettingsPage'

		/** 页面 id：两边注册的是同一页。 */
		const PANEL_ID = '550c'

		/** 顶部筛选条：id 同时决定渲染哪个子插槽。 */
		const PANEL_TABS = [
		  { id: 'look', label: '外观', slot: 'settings.550c.item' },
		  { id: 'boot550c', label: '550C 片头', slot: 'settings.550c.anim.550c' },
		  { id: 'ueg', label: 'UEG 授权', slot: 'settings.550c.anim.ueg' },
		]

		/** 子插槽声明表：谁注册「550C」这一页，谁就把它原样放进 children。 */
		const PANEL_SLOTS = {
		  'settings.550c.item': { kind: 'list', scope: 'root' },
		  'settings.550c.anim.550c': { kind: 'list', scope: 'root' },
		  'settings.550c.anim.ueg': { kind: 'list', scope: 'root' },
		}

		/** 页壳样式：与两侧 ROW_CSS 拼接后一起注入，视觉由这一份决定。 */
		const PANEL_SHELL_CSS = [
		  '.dsh550c-panel-frame{display:flex;flex-direction:column;gap:14px;padding-bottom:12px;width:100%;min-width:0;max-width:100%;box-sizing:border-box}',
		  '.dsh550c-summary{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:14px 18px;border-radius:14px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.18));background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.05))}',
		  '.dsh550c-summary-brand{display:flex;flex-direction:column;gap:2px}',
		  '.dsh550c-summary-title{font-size:15px;font-weight:600;letter-spacing:.04em;color:var(--dsw-alias-label-primary,#191919)}',
		  '.dsh550c-summary-sub{font-size:12px;color:var(--dsw-alias-label-secondary,#666)}',
		  '.dsh550c-summary-pills{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
		  '.dsh550c-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:12px;color:var(--dsw-alias-label-primary,#191919);background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.1));border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.18))}',
		  '.dsh550c-badge i{font-style:normal;font-size:11px;color:var(--dsw-alias-label-tertiary,#888)}',
		  '.dsh550c-tabbar{position:sticky;top:8px;z-index:3;align-self:flex-start;display:flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.1));border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));box-shadow:0 4px 18px rgba(0,0,0,.14);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}',
		  '.dsh550c-tabbar button{appearance:none;border:0;cursor:pointer;padding:6px 15px;border-radius:999px;font:inherit;font-size:13px;letter-spacing:.02em;background:transparent;color:var(--dsw-alias-label-secondary,#666);transition:background .15s ease,color .15s ease}',
		  '.dsh550c-tabbar button:hover{color:var(--dsw-alias-label-primary,#191919);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}',
		  '.dsh550c-tabbar button.on{background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.22));color:var(--dsw-alias-label-primary,#191919);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}',
		  '.dsh550c-panel-card{width:100%;min-width:0;max-width:100%;box-sizing:border-box;overflow:hidden;border-radius:16px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.18));background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.04));padding:18px 22px 20px}',
		  '@media (max-width: 620px){.dsh550c-panel-card{padding:14px 16px}}',
		].join('\n')

		/**
		 * 页壳：顶部状态摘要 + 吸顶胶囊筛选条 + 内容卡片。
		 *
		 * 摘要与默认页签由 owner 通过 props 提供（boot 报「皮肤 / 启动」，
		 * skin 报「皮肤 / 版本」），所以这个函数在两个包里逐字相同。
		 *
		 * props.summary   () => [{ label, value }]
		 * props.defaultTab () => tab id
		 * props.subscribe (refresh) => disposer | undefined
		 * props.renderSlot slot 渲染器（由宿主插槽系统提供）
		 */
		function Panel550c(props) {
		  if (typeof ensureRowStyle === 'function') ensureRowStyle()
		  const readSummary = () => (typeof props.summary === 'function' ? props.summary() : [])
		  const [tab, setTab] = React.useState(() =>
		    typeof props.defaultTab === 'function' ? props.defaultTab() : PANEL_TABS[0].id,
		  )
		  const [pills, setPills] = React.useState(readSummary)

		  React.useEffect(() => {
		    if (typeof props.subscribe !== 'function') return undefined
		    const refresh = () => setPills(readSummary())
		    const stop = props.subscribe(refresh)
		    return () => {
		      if (typeof stop === 'function') stop()
		    }
		  }, [])

		  const active = PANEL_TABS.find((item) => item.id === tab) ?? PANEL_TABS[0]
		  return React.createElement(
		    'div',
		    { className: 'dsh550c-panel-frame' },
		    React.createElement(
		      'div',
		      { className: 'dsh550c-summary' },
		      React.createElement(
		        'div',
		        { className: 'dsh550c-summary-brand' },
		        React.createElement('span', { className: 'dsh550c-summary-title' }, '550C 套件'),
		        React.createElement('span', { className: 'dsh550c-summary-sub' }, '外观皮肤 · 启动演出 · 登录授权'),
		      ),
		      React.createElement(
		        'div',
		        { className: 'dsh550c-summary-pills' },
		        pills.map((pill) =>
		          React.createElement(
		            'span',
		            { key: pill.label, className: 'dsh550c-badge' },
		            React.createElement('i', null, pill.label),
		            pill.value,
		          ),
		        ),
		      ),
		    ),
		    React.createElement(
		      'div',
		      { className: 'dsh550c-tabbar', role: 'tablist', 'aria-label': '550C 设置分组' },
		      PANEL_TABS.map((item) =>
		        React.createElement(
		          'button',
		          {
		            key: item.id,
		            type: 'button',
		            role: 'tab',
		            'aria-selected': tab === item.id,
		            className: tab === item.id ? 'on' : '',
		            onClick: () => setTab(item.id),
		          },
		          item.label,
		        ),
		      ),
		    ),
		    React.createElement(
		      'div',
		      { className: 'dsh550c-panel-card', role: 'tabpanel' },
		      props.renderSlot(active.slot, {}),
		    ),
		  )
		}

		/** 取协调对象；第一次调用时在 window 上建一个。 */
		function dsh550cPageCoordinator() {
		  const existing = window[DSH550C_PAGE_KEY]
		  if (existing !== undefined && existing !== null) return existing
		  const created = { owner: null, claimants: [] }
		  window[DSH550C_PAGE_KEY] = created
		  return created
		}

		/**
		 * 注册一行/一个页面贡献，但【同一个 id 重复注册不许抛错】。
		 *
		 * 重复 apply / 热重载时旧实例可能还占着这个 id；抛错会让整批注册中断，
		 * 表现就是「设置里 550C 那个按键不见了」。所以这里吞掉重复注册，
		 * 返回一个空 disposer —— 幂等优先于报错。
		 */
		function dsh550cSafeRegister(ctx, spec, Component) {
		  try {
		    const dispose = ctx.slots.register(spec, Component)
		    return typeof dispose === 'function' ? dispose : () => {}
		  } catch (error) {
		    console.warn('[dsh-550c] 重复注册已忽略：' + String(spec.name) + ' / ' + String(spec.id), error)
		    return () => {}
		  }
		}

		/** 把一个 claimant 真正挂成页面：settings.section 未声明时 inject 会等。 */
		function dsh550cMountClaim(claim) {
		  const ctx = claim.ctx
		  return ctx.slots.inject('settings.section', () =>
		    dsh550cSafeRegister(
		      ctx,
		      {
		        name: 'settings.section',
		        id: PANEL_ID,
		        order: claim.order,
		        label: claim.label,
		        children: Object.assign({}, PANEL_SLOTS),
		      },
		      claim.Component,
		    ),
		  )
		}

		/** 选举：当前无 owner 时，从存活的 claimant 里挑第一个挂上页面。 */
		function dsh550cPageElect() {
		  const coord = dsh550cPageCoordinator()
		  if (coord.owner !== null) return
		  for (let index = 0; index < coord.claimants.length; index += 1) {
		    const candidate = coord.claimants[index]
		    if (candidate === undefined || candidate.ctx === null) continue
		    let dispose = null
		    try {
		      dispose = dsh550cMountClaim(candidate)
		    } catch (error) {
		      console.error('[dsh-550c] 页面注册失败：' + String(candidate.id), error)
		      continue
		    }
		    candidate.registered = dispose
		    coord.owner = candidate
		    return
		  }
		}

		/**
		 * 登记自己为「550C」设置页的 claimant，并立刻参与选举。
		 *
		 * @returns release()：owner disposer / 插件 teardown 时调用；幂等。
		 */
		function dsh550cClaimPage(ctx, claim) {
		  const coord = dsh550cPageCoordinator()
		  const id = String(claim.id)
		  let entry = coord.claimants.filter((candidate) => candidate.id === id)[0]
		  if (entry === undefined) {
		    entry = { id: id, ctx: ctx, registered: null, dispose: null }
		    coord.claimants.push(entry)
		    entry.dispose = () => {
		      const at = coord.claimants.indexOf(entry)
		      if (at >= 0) coord.claimants.splice(at, 1)
		      if (coord.owner === entry) {
		        coord.owner = null
		        const dispose = entry.registered
		        entry.registered = null
		        if (typeof dispose === 'function') {
		          try {
		            dispose()
		          } catch (error) {
		            console.error('[dsh-550c] 页面释放失败：' + id, error)
		          }
		        }
		      }
		      entry.ctx = null
		      // owner 走了：还活着的插件立刻重建页面，别让入口永久空白。
		      dsh550cPageElect()
		    }
		  }
		  entry.ctx = ctx
		  entry.order = claim.order
		  entry.label = claim.label
		  entry.Component = claim.Component
		  // 重复 apply：已经是 owner 就原地刷新，不重复注册。
		  if (coord.owner !== entry) dsh550cPageElect()
		  return entry.dispose
		}
		//#endregion

		//#region part 14
		/**
		 * 550C / UEG 外观设置页 React 行组件。
		 *
		 * 与 src/client.js 的职责分工：
		 *   src/client.js         主题注册、prefs 持久化、token/阶梯、暗色守卫、外肤退让与插件生命周期
		 *   src/settings-rows.js  纯设置页行组件（SectionRow / SegmentRow / SkinRow / UegSkinPage /
		 *                         AtmosphereRow / PanelRow / FurnitureRow / VersionRow / LightnessRow /
		 *                         DashRow / DashPartsRow / EyeRow）
		 *
		 * 依赖关系：由 scripts/build.mjs 拼在 src/client.js 之前进入同一模块作用域，
		 * 所有跨文件符号均在 React 渲染/回调阶段按需读取，无模块求值期 TDZ 依赖。
		 */
		/** 设置页的分组标题：一条小字 + 一条发丝线，把同一类设置圈在一起。 */
		function SectionRow(props) {
		  React.useEffect(() => {
		    ensureRowStyle()
		  }, [])
		  return React.createElement(
		    'div',
		    { className: 'dsh550c-skin-section-head' },
		    React.createElement('span', { className: 'dsh550c-skin-section-name' }, props.title),
		    React.createElement('span', { className: 'dsh550c-skin-section-rule' }),
		  )
		}

		/** A labelled segmented control, the shape the General panel already uses. */
		function SegmentRow(props) {
		  React.useEffect(() => {
		    ensureRowStyle()
		  }, [])
		  return React.createElement(
		    'div',
		    { className: 'dsh550c-skin-row' },
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-text' },
		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, props.title),
		      props.note === undefined ? null : React.createElement('div', { className: 'dsh550c-skin-row-desc' }, props.note),
		    ),
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-ctrl' },
		      React.createElement(
		        'div',
		        { className: 'dsh550c-skin-seg', role: 'group', 'aria-label': props.title },
		        props.options.map((option) =>
		          React.createElement(
		            'button',
		            {
		              key: option.value,
		              type: 'button',
		              className: props.value === option.value ? 'on' : '',
		              'aria-pressed': props.value === option.value,
		              onClick: () => props.onChoose(option.value),
		            },
		            option.label,
		          ),
		        ),
		      ),
		    ),
		  )
		}

		/**
		 * The scheme row: where a user turns the skin on, changes phosphor, or hands
		 * the UI back to stock DSH.
		 *
		 * It drives `ctx.theme.setTheme` rather than a private flag, so the Appearance
		 * cubes, this row and the live skin can never disagree — and the theme
		 * preference is durable through DSH's own settings scope, including across the
		 * Desktop's per-launch port churn where localStorage would not be.
		 */
		/** 外观分页状态：在「外观」页内把 550C 皮肤与 UEG 皮肤彻底拆成两张独立子页。 */
		let lookSubPage = null
		const lookPageListeners = new Set()
		function getLookSubPage() {
		  if (lookSubPage === null) lookSubPage = prefs.scheme === 'ueg' ? 'ueg' : '550c'
		  return lookSubPage
		}
		function setLookSubPage(next) {
		  if (next !== '550c' && next !== 'ueg') return
		  if (getLookSubPage() === next) return
		  lookSubPage = next
		  for (const fn of lookPageListeners) {
		    try { fn(next) } catch { /* ignore */ }
		  }
		}
		function useLookSubPage() {
		  const [page, setPage] = React.useState(getLookSubPage)
		  React.useEffect(() => {
		    lookPageListeners.add(setPage)
		    return () => { lookPageListeners.delete(setPage) }
		  }, [])
		  return page
		}

		function SkinRow(props) {
		  const [current, setCurrent] = React.useState(() => props.readTheme())
		  React.useEffect(() => {
		    ensureRowStyle()
		    return props.onThemeChange(setCurrent)
		  }, [])

		  // 550C 皮肤页只展示纯正的 550C 五套配色，不混入 UEG。
		  const classicVal = current === 'ueg' ? 'off' : current
		  const options = [{ value: 'off', label: '关闭' }].concat(
		    CLASSIC_SCHEMES.map(({ id, label }) => ({ value: id, label })),
		  )

		  return React.createElement(SegmentRow, {
		    title: '550C 皮肤',
		    note: current === 'ueg'
		      ? '当前正在使用独立的「UEG 皮肤」；点选任意 550C 配色会切回 550C 复古控制台皮肤。'
		      : '把 DSH 换成 550C 控制台配色：四套磷光色（白/琥珀/绿/青）与纸白白天模式，只改外观，不改布局。',
		    value: classicVal,
		    options,
		    onChoose: (value) => {
		      props.choose(value)
		      setCurrent(props.readTheme())
		    },
		  })
		}

		/** 外观顶部分页切换条：550C 皮肤 vs UEG 皮肤（完全独立的两页）。 */
		function LookPageSwitchRow(props) {
		  const page = useLookSubPage()
		  const [current, setCurrent] = React.useState(() => props.readTheme())
		  React.useEffect(() => {
		    ensureRowStyle()
		    return props.onThemeChange(setCurrent)
		  }, [])
		  const classicOn = current !== 'off' && current !== 'ueg'
		  const uegOn = current === 'ueg'
		  return React.createElement(
		    'div',
		    { className: 'dsh550c-look-subbar' },
		    React.createElement(
		      'div',
		      { className: 'dsh550c-look-subtabs', role: 'tablist', 'aria-label': '皮肤体系' },
		      React.createElement(
		        'button',
		        {
		          type: 'button',
		          role: 'tab',
		          'aria-selected': page === '550c',
		          className: page === '550c' ? 'on' : '',
		          onClick: () => setLookSubPage('550c'),
		        },
		        classicOn ? React.createElement('i', { className: 'dsh550c-look-subdot' }) : null,
		        '550C 皮肤',
		      ),
		      React.createElement(
		        'button',
		        {
		          type: 'button',
		          role: 'tab',
		          'aria-selected': page === 'ueg',
		          className: page === 'ueg' ? 'on' : '',
		          onClick: () => setLookSubPage('ueg'),
		        },
		        uegOn ? React.createElement('i', { className: 'dsh550c-look-subdot' }) : null,
		        'UEG 皮肤',
		      ),
		    ),
		    React.createElement(
		      'span',
		      { className: 'dsh550c-look-subhint' },
		      page === 'ueg' ? '独立 UEG 联合政府终端体系 · 与 550C 皮肤互斥' : '经典 550C 磷光控制台体系 · 与 UEG 皮肤互斥',
		    ),
		  )
		}

		/** UEG 独立皮肤专属设置页（单开一页，彻底独立于 550C 皮肤）。 */
		function UegSkinPage(props) {
		  const page = useLookSubPage()
		  const [current, setCurrent] = React.useState(() => props.readTheme())
		  const [uegPalette, setUegPalette] = React.useState(() => prefs.uegPalette)
		  const [backdrop, setBackdrop] = React.useState(() => prefs.uegBackdrop)
		  const [brand, setBrand] = React.useState(() => prefs.uegBrand)
		  const [uegConsole, setUegConsole] = React.useState(() => prefs.uegConsole)
		  const [uegSidebar, setUegSidebar] = React.useState(() => prefs.uegSidebar)
		  const [bodyFont, setBodyFont] = React.useState(() => prefs.bodyFont)

		  React.useEffect(() => {
		    ensureRowStyle()
		    const offTheme = props.onThemeChange(setCurrent)
		    const onPal = () => setUegPalette(prefs.uegPalette)
		    window.addEventListener('dsh550c:ueg-palette-change', onPal)
		    return () => {
		      if (typeof offTheme === 'function') offTheme()
		      window.removeEventListener('dsh550c:ueg-palette-change', onPal)
		    }
		  }, [])

		  if (page !== 'ueg') return null
		  const active = current === 'ueg'
		  const activePal = uegPaletteById(uegPalette)

		  const updatePref = (key, next, setter) => {
		    prefs = { ...prefs, [key]: next }
		    writePrefs(prefs)
		    setter(next)
		    persist()
		    republish()
		  }

		  const choosePalette = (palId) => {
		    if (!UEG_PALETTE_VALUES.includes(palId)) return
		    prefs = { ...prefs, uegPalette: palId }
		    writePrefs(prefs)
		    setUegPalette(palId)
		    persist()
		    if (!active) {
		      props.choose('ueg')
		      setCurrent(props.readTheme())
		    } else if (typeof window.__dsh550cSetUegOption === 'function') {
		      window.__dsh550cSetUegOption('uegPalette', palId)
		    } else {
		      syncSkin()
		    }
		  }

		  return React.createElement(
		    'div',
		    { className: 'dsh550c-skin-section' },
		    React.createElement(
		      'div',
		      {
		        className: 'dsh550c-ueg-banner',
		        style: {
		          borderColor: alpha(activePal.accent, activePal.tone === 'light' ? 0.34 : 0.28),
		          background: activePal.tone === 'light'
		            ? 'linear-gradient(135deg,' + activePal.bgWin + ',' + activePal.bgPanel + ')'
		            : 'linear-gradient(135deg,' + mix(activePal.bgPanel, activePal.accent, 0.14) + ',' + activePal.bg + ')',
		        },
		      },
		      React.createElement(
		        'div',
		        { className: 'dsh550c-ueg-banner-left' },
		        React.createElement('img', {
		          className: 'dsh550c-ueg-banner-seal',
		          src: '/dsh-550c-skin/assets/ueg-seal-white.png',
		          alt: 'UEG',
		          style: activePal.tone === 'light' ? { filter: 'invert(1) brightness(0.18)' } : undefined,
		        }),
		        React.createElement(
		          'div',
		          null,
		          React.createElement(
		            'div',
		            { className: 'dsh550c-ueg-banner-title', style: { color: activePal.text } },
		            'UEG 联合政府 · ' + activePal.label,
		          ),
		          React.createElement(
		            'div',
		            { className: 'dsh550c-ueg-banner-sub', style: { color: activePal.secondary } },
		            activePal.desc + '（独立于 550C 皮肤）',
		          ),
		        ),
		      ),
		      React.createElement(
		        'span',
		        { className: active ? 'dsh550c-ueg-banner-pill' : 'dsh550c-ueg-banner-pill off' },
		        active ? '已启用 · ' + activePal.label : '未启用',
		      ),
		    ),
		    React.createElement(SegmentRow, {
		      title: 'UEG 皮肤',
		      note: '独立启用 UEG 联合政府界面（开启后自动关闭 550C 复古 CRT 与点阵外壳；关闭即回到 DSH 默认主题）。',
		      value: active ? 'on' : 'off',
		      options: [
		        { value: 'on', label: '开启' },
		        { value: 'off', label: '关闭' },
		      ],
		      onChoose: (next) => {
		        props.choose(next === 'on' ? 'ueg' : 'off')
		        setCurrent(props.readTheme())
		      },
		    }),
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row' },
		      React.createElement(
		        'div',
		        { className: 'dsh550c-skin-row-text' },
		        React.createElement('div', { className: 'dsh550c-skin-row-title' }, 'UEG 配色'),
		        React.createElement(
		          'div',
		          { className: 'dsh550c-skin-row-desc' },
		          '五套独立配色：深黑（默认）/ 深蓝 / 暗红 / 暖金 / 浅灰（浅色模式），点选即时切换。',
		        ),
		      ),
		      React.createElement(
		        'div',
		        { className: 'dsh550c-skin-row-ctrl' },
		        React.createElement(
		          'div',
		          { className: 'dsh550c-skin-seg', role: 'group', 'aria-label': 'UEG 配色' },
		          UEG_PALETTES.map((pal) =>
		            React.createElement(
		              'button',
		              {
		                key: pal.id,
		                type: 'button',
		                className: active && uegPalette === pal.id ? 'on' : '',
		                'aria-pressed': active && uegPalette === pal.id,
		                onClick: () => choosePalette(pal.id),
		              },
		              React.createElement('i', { className: 'dsh550c-ueg-swatch', style: { background: pal.swatch } }),
		              pal.label,
		            ),
		          ),
		        ),
		      ),
		    ),
		    active
		      ? React.createElement(SegmentRow, {
		          title: '流浪地球对话背景',
		          note: '推力极面正对屏幕的精细 3D 流浪地球循环渲染（完整取景不裁切；进对话自动压暗保可读，切设置页自动暂停）。',
		          value: backdrop,
		          options: [
		            { value: 'earth', label: '动态' },
		            { value: 'still', label: '静止帧' },
		            { value: 'off', label: '关闭' },
		          ],
		          onChoose: (next) => updatePref('uegBackdrop', next, setBackdrop),
		        })
		      : null,
		    active
		      ? React.createElement(SegmentRow, {
		          title: 'UEG 品牌接管',
		          note: '将首页「探索未至之境 · 预览版」替换为 UEG 联合政府官方锁定横标，并将侧栏与顶栏全部鲸鱼 Logo 替换为 UEG 徽标。',
		          value: brand,
		          options: [
		            { value: 'on', label: '开启' },
		            { value: 'off', label: '关闭' },
		          ],
		          onChoose: (next) => updatePref('uegBrand', next, setBrand),
		        })
		      : null,
		    active
		      ? React.createElement(
		          'div',
		          { className: 'dsh550c-skin-row' },
		          React.createElement(
		            'div',
		            { className: 'dsh550c-skin-row-text' },
		            React.createElement('div', { className: 'dsh550c-skin-row-title' }, 'UEG 界面组件'),
		            React.createElement(
		              'div',
		              { className: 'dsh550c-skin-row-desc' },
		              '顶部显示吞吐率。在输入框下方拖动流浪地球或点击轨道刻度，调节当前模型的算力。',
		            ),
		          ),
		          React.createElement(
		            'div',
		            { className: 'dsh550c-skin-row-ctrl' },
		            React.createElement(
		              'div',
		              { className: 'dsh550c-skin-seg' },
		              React.createElement(
		                'button',
		                {
		                  type: 'button',
		                  className: uegConsole === 'on' ? 'on' : '',
		                  onClick: () => updatePref('uegConsole', uegConsole === 'on' ? 'off' : 'on', setUegConsole),
		                },
		                'UEG 对话台',
		              ),
		              React.createElement(
		                'button',
		                {
		                  type: 'button',
		                  className: uegSidebar === 'on' ? 'on' : '',
		                  onClick: () => updatePref('uegSidebar', uegSidebar === 'on' ? 'off' : 'on', setUegSidebar),
		                },
		                'UEG 侧边栏',
		              ),
		              React.createElement(
		                'button',
		                {
		                  type: 'button',
		                  className: bodyFont === 'mono' ? 'on' : '',
		                  onClick: () => updatePref('bodyFont', bodyFont === 'mono' ? 'sans' : 'mono', setBodyFont),
		                },
		                '正文等宽',
		              ),
		            ),
		          ),
		        )
		      : null,
		  )
		}

		/** The atmosphere row: how much CRT to show. */
		function AtmosphereRow() {
		  const [value, setValue] = React.useState(() => prefs.atmosphere)
		  return React.createElement(SegmentRow, {
		    title: 'CRT 气氛',
		    note: '扫描线、暗角、磷光辉光与极轻微的闪烁。默认强度是照着 12px 中文的可读性调的。',
		    value: value,
		    options: [
		      { value: 'full', label: '全部' },
		      { value: 'scan', label: '仅扫描线' },
		      { value: 'vignette', label: '仅暗角' },
		      { value: 'off', label: '关闭' },
		    ],
		    onChoose: (next) => {
		      prefs = { ...prefs, atmosphere: next }
		      writePrefs(prefs)
		      setValue(next)
		      // PUSH IT TO THE HOST TOO. `writePrefs` only reaches localStorage, and on
		      // Desktop that is NOT durable: the app takes a new port every launch, an
		      // origin is host+port, so localStorage starts empty each time. The host's
		      // state file is the only record that survives — the scheme row always
		      // persisted, and these two did not, which means atmosphere and the console
		      // furniture silently reset on every Desktop restart while the colour stuck.
		      persist()
		      republish()
		    },
		  })
		}

		/**
		 * The instrument-panel row: how much of the console's own furniture is drawn.
		 *
		 * This preference shipped WITHOUT a row for one commit — the field, the host
		 * whitelist, the attribute and the mount/unmount were all wired, and the only way
		 * to reach any of it was to edit the state file by hand. A preference with no UI
		 * is not a preference, it is a setting for the person who wrote it.
		 */
		function PanelRow() {
		  const [value, setValue] = React.useState(() => prefs.panel)
		  return React.createElement(SegmentRow, {
		    title: '仪表盘',
		    note: '侧边栏的四角括线与通道刻度、对话区的坐标网格。全是绝对定位的装饰，不参与布局、也吃不掉点击——关掉只是少一些氛围，不影响任何功能。',
		    value,
		    options: [
		      { value: 'full', label: '全部' },
		      { value: 'sidebar', label: '仅侧边栏' },
		      { value: 'grid', label: '仅背景' },
		      { value: 'off', label: '关闭' },
		    ],
		    onChoose: (next) => {
		      prefs = { ...prefs, panel: next }
		      writePrefs(prefs)
		      setValue(next)
		      persist()
		      republish()
		    },
		  })
		}

		/**
		 * The 550C page's column.
		 *
		 * The same shape as the host's own section (`display:flex; flex-direction:column;
		 * width:100%`) so the shell lays the rows inside it out exactly as it lays out
		 * the General page's.
		 */
		/* 「550C」页的分组筛选条：和 boot 插件里那份保持一致 ——
		   谁注册这个页面谁就要渲染它，否则 boot 让位时筛选条会跟着消失。
		   以后新增启动动画：这里和 boot 的 PANEL_TABS 都要加一项。 */

		/** The furniture row: the corner mark, and whether body copy uses sans or monospace. */
		function FurnitureRow() {
		  const [mark, setMark] = React.useState(() => prefs.mark)
		  const [bodyFont, setBodyFont] = React.useState(() => prefs.bodyFont)
		  const choose = (key, next, setter) => {
		    prefs = { ...prefs, [key]: next }
		    writePrefs(prefs)
		    setter(next)
		    // See the note on the atmosphere row: localStorage is per-origin and Desktop
		    // changes port every launch, so the host's record is the durable one.
		    persist()
		    republish()
		  }
		  return React.createElement(
		    'div',
		    { className: 'dsh550c-skin-row' },
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-text' },
		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '控制台外观'),
		      React.createElement(
		        'div',
		        { className: 'dsh550c-skin-row-desc' },
		        '对话框顶部的 550C 点阵标志、吞吐读数与算力荷载滑块；正文可选无衬线/等宽，代码、终端与 HUD 始终等宽。',
		      ),
		    ),
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-ctrl' },
		      React.createElement(
		        'div',
		        { className: 'dsh550c-skin-seg' },
		        React.createElement(
		          'button',
		          {
		            type: 'button',
		            className: mark === 'on' ? 'on' : '',
		            onClick: () => choose('mark', mark === 'on' ? 'off' : 'on', setMark),
		          },
		          '550C 标志',
		        ),
		        React.createElement(
		          'button',
		          {
		            type: 'button',
		            className: bodyFont === 'mono' ? 'on' : '',
		            onClick: () => choose('bodyFont', bodyFont === 'mono' ? 'sans' : 'mono', setBodyFont),
		          },
		          '正文等宽',
		        ),
		      ),
		    ),
		  )
		}

		/* 「版本」设置行：显示已装版本、是否有新版，并可以一键更新。
		   实现与 dsh-550c-boot 的 VersionRow 一致 —— 这里只换了包名与路由。 */
		function VersionRow() {
		  const [current] = React.useState(() =>
		    typeof window[VERSION_GLOBAL] === 'string' && window[VERSION_GLOBAL] !== '' ? window[VERSION_GLOBAL] : null,
		  )
		  const [state, setState] = React.useState({ status: 'idle', payload: null, error: null })
		  const [applying, setApplying] = React.useState({ status: 'idle', result: null })
		  const [copied, setCopied] = React.useState(false)

		  React.useEffect(() => {
		    ensureRowStyle()
		  }, [])

		  const check = React.useCallback(() => {
		    setState({ status: 'checking', payload: null, error: null })
		    setApplying({ status: 'idle', result: null })
		    setCopied(false)
		    let failed = false
		    fetch(UPDATE_ROUTE, { headers: { accept: 'application/json' } })
		      .then((response) => {
		        if (!response.ok) throw new Error('HTTP ' + String(response.status))
		        return response.json()
		      })
		      .then((payload) => {
		        if (!failed) setState({ status: 'done', payload: payload, error: null })
		      })
		      .catch((error) => {
		        failed = true
		        setState({ status: 'failed', payload: null, error: String(error?.message ?? error) })
		      })
		  }, [])

		  const apply = React.useCallback(() => {
		    setApplying({ status: 'running', result: null })
		    fetch(APPLY_ROUTE, { method: 'POST', headers: { accept: 'application/json' } })
		      .then((response) => response.json().then((payload) => ({ ok: response.ok, payload: payload })))
		      .then((answer) => setApplying({ status: answer.payload?.ok === true ? 'done' : 'failed', result: answer.payload }))
		      .catch((error) => setApplying({ status: 'failed', result: { hint: String(error?.message ?? error) } }))
		  }, [])

		  const copy = React.useCallback((text) => {
		    setCopied(false)
		    try {
		      const clipboard = navigator.clipboard
		      if (clipboard !== undefined && typeof clipboard.writeText === 'function') {
		        clipboard.writeText(text).then(
		          () => setCopied(true),
		          () => setCopied(false),
		        )
		      }
		    } catch (error) {
		      /* clipboard refused: the spec is on screen to select by hand */
		    }
		  }, [])

		  const openPackagePage = React.useCallback(() => {
		    const url = state.payload?.url ?? PACKAGE_URL
		    try {
		      window.open(url, '_blank', 'noopener,noreferrer')
		    } catch (error) {
		      /* a blocked popup is not worth an error state; the URL is public */
		    }
		  }, [state.payload])

		  const payload = state.payload
		  const source = payload?.source === 'npmmirror' ? '国内镜像' : payload?.source === 'npmjs' ? 'npm 官方' : null
		  const outdated = state.status === 'done' && payload !== null && payload.state === 'outdated'
		  const canApply = payload?.canApply === true
		  // The host half loads when the process starts, the client half on every page
		  // load — so a refresh can show this row while the host still has no routes.
		  const hostStale = current === null
		  let note = null

		  if (state.status === 'checking') {
		    note = React.createElement('div', { className: 'dsh550c-note' }, '检查中…')
		  } else if (state.status === 'failed') {
		    note = React.createElement(
		      'div',
		      { className: 'dsh550c-note bad' },
		      /404/.test(state.error) ? '宿主半边是旧版本，重启客户端后可用。' : '检查失败：' + state.error,
		      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: openPackagePage }, '打开 npm 页面'),
		    )
		  } else if (outdated && applying.status === 'running') {
		    note = React.createElement('div', { className: 'dsh550c-note up' }, '更新中…')
		  } else if (outdated && applying.status === 'done') {
		    note = React.createElement(
		      'div',
		      { className: 'dsh550c-note up' },
		      '已更新到 v' + String(applying.result?.version ?? payload.latest) + '，重启客户端生效。',
		    )
		  } else if (outdated && applying.status === 'failed') {
		    note = React.createElement(
		      'div',
		      { className: 'dsh550c-note bad' },
		      String(applying.result?.hint ?? '更新失败。'),
		      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: () => copy(INSTALL_SPEC) }, copied ? '已复制' : '复制包名'),
		    )
		  } else if (outdated) {
		    note = React.createElement(
		      'div',
		      { className: 'dsh550c-note up' },
		      '有新版本 v' + String(payload.latest) + '。',
		      canApply
		        ? '点「立即更新」，然后重启客户端。'
		        : React.createElement(
		            'span',
		            null,
		            '在 设置 → 插件 里装 ',
		            React.createElement('span', { className: 'dsh550c-code' }, INSTALL_SPEC),
		            '，然后重启。',
		          ),
		      canApply
		        ? null
		        : React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: () => copy(INSTALL_SPEC) }, copied ? '已复制' : '复制包名'),
		    )
		  } else if (state.status === 'done') {
		    note = React.createElement(
		      'div',
		      { className: 'dsh550c-note' },
		      payload !== null && payload.state === 'unknown'
		        ? '查不到最新版本。'
		        : '已是最新 v' + String(payload?.current ?? current ?? '?') + '。',
		      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: openPackagePage }, '打开 npm 页面'),
		    )
		  }

		  return React.createElement(
		    'div',
		    { className: 'dsh550c-skin-row' },
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-text' },
		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '版本与更新'),
		      React.createElement(
		        'div',
		        { className: 'dsh550c-skin-row-desc' },
		        current === null ? '从 npm 查询最新版本。' : '当前 v' + current + '，从 npm 查询最新版本。',
		      ),
		      hostStale && state.status === 'idle'
		        ? React.createElement('div', { className: 'dsh550c-note bad' }, '宿主半边是旧版本，重启客户端后可用。')
		        : null,
		      note,
		    ),
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-ctrl' },
		      React.createElement(
		        'button',
		        {
		          type: 'button',
		          className: 'dsh550c-skin-btn',
		          disabled: state.status === 'checking',
		          onClick: check,
		        },
		        state.status === 'checking' ? '检查中…' : '检查更新',
		      ),
		      outdated && canApply && applying.status !== 'done'
		        ? React.createElement(
		            'button',
		            {
		              type: 'button',
		              className: 'dsh550c-skin-btn',
		              disabled: applying.status === 'running',
		              onClick: apply,
		            },
		            applying.status === 'running' ? '更新中…' : '立即更新',
		          )
		        : null,
		    ),
		  )
		}

		/**
		 * 亮度行：把四套配色整体抬亮几档。
		 *
		 * 底色太黑不是审美问题而是可用性问题：白天或低亮度屏上，侧栏、卡片、输入框
		 * 的层次会糊成一片。抬的是加法不是乘法——色相不动，只抬曝光。
		 */
		function LightnessRow(props) {
		  const [value, setValue] = React.useState(() => prefs.lightness)
		  const [, bump] = React.useState(0)

		  const commit = (next) => {
		    prefs = { ...prefs, lightness: next }
		    writePrefs(prefs)
		    setValue(next)
		    persist()
		    republish()
		  }

		  // 换配色时把档位夹进新配色的区间：纸白是 -60…0，深色是 0…60。
		  // 不夹的话，从琥珀(+40)切到纸白，滑块会显示在右端之外，读数也自相矛盾。
		  React.useEffect(() => {
		    const syncRange = () => {
		      bump((n) => n + 1)
		      const raw = SCHEMES.find((entry) => entry.id === prefs.scheme) ?? null
		      const resolved = raw !== null ? resolveScheme(raw, prefs.uegPalette) : null
		      const range = lightnessRange(resolved ?? { tone: 'dark' })
		      const n = Number(prefs.lightness) || 0
		      const clamped = Math.min(range.max, Math.max(range.min, n))
		      if (clamped !== n) commit(String(clamped))
		    }
		    const off = typeof props?.onThemeChange === 'function' ? props.onThemeChange(syncRange) : null
		    window.addEventListener('dsh550c:ueg-palette-change', syncRange)
		    return () => {
		      if (typeof off === 'function') off()
		      window.removeEventListener('dsh550c:ueg-palette-change', syncRange)
		    }
		  }, [])

		  const rawScheme = SCHEMES.find((entry) => entry.id === prefs.scheme) ?? null
		  const scheme = rawScheme !== null ? resolveScheme(rawScheme, prefs.uegPalette) : null
		  const range = lightnessRange(scheme ?? { tone: 'dark' })
		  const shown = Math.min(range.max, Math.max(range.min, Number(value) || 0))
		  const light = (scheme?.tone ?? 'dark') === 'light'

		  return React.createElement(
		    'div',
		    { className: 'dsh550c-skin-row' },
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-text' },
		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '亮度'),
		      React.createElement(
		        'div',
		        { className: 'dsh550c-skin-row-desc' },
		        light
		          ? '纸白主题在强光或夜里觉得刺眼时，把滑块往左拉低；0 是原样。'
		          : '把深色配色整体抬亮：底色、面板、正文一起抬，色相不变。0 是原样，往右拉。',
		      ),
		    ),
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-ctrl' },
		      React.createElement(
		        'div',
		        { className: 'dsh550c-skin-slider' },
		        React.createElement('input', {
		          type: 'range',
		          min: range.min,
		          max: range.max,
		          step: 5,
		          value: shown,
		          'aria-label': '亮度',
		          onChange: (event) => commit(String(Number(event.target.value))),
		        }),
		        React.createElement(
		          'span',
		          { className: 'dsh550c-skin-slider-value' },
		          shown === 0 ? '原样' : (shown > 0 ? '+' : '') + shown,
		        ),
		      ),
		    ),
		  )
		}

		/** 护眼模式：整屏加一层暖色乘法层，压低蓝光。开关是全局的，和配色无关。 */
		function DashRow() {
		  const [value, setValue] = React.useState(() => prefs.dash)
		  return React.createElement(SegmentRow, {
		    title: '右栏仪表',
		    note: '右栏顶部一块读数：地球、链路状态、逐核占用。关掉就只剩原来的四个入口。',
		    value,
		    options: [
		      { value: 'on', label: '开启' },
		      { value: 'off', label: '关闭' },
		    ],
		    onChoose: (next) => {
		      setValue(next)
		      window.__dsh550cSetDash(next)
		    },
		  })
		}
		/**
		 * 三块读数挤一行：地球 / 链路 / 系统负载 各自一个开关；总开关关闭时自动收起。
		 */
		function DashPartsRow() {
		  const [dashOn, setDashOn] = React.useState(() => prefs.dash !== 'off')
		  const [parts, setParts] = React.useState(() => ({
		    globe: prefs.dashGlobe !== 'off',
		    link: prefs.dashLink !== 'off',
		    system: prefs.dashSystem !== 'off',
		  }))
		  React.useEffect(() => {
		    const onDash = () => setDashOn(prefs.dash !== 'off')
		    window.addEventListener('dsh550c:dash-change', onDash)
		    return () => {
		      window.removeEventListener('dsh550c:dash-change', onDash)
		    }
		  }, [])
		  if (!dashOn) return null
		  const items = [
		    { key: 'globe', field: 'dashGlobe', label: '地球' },
		    { key: 'link', field: 'dashLink', label: '链路' },
		    { key: 'system', field: 'dashSystem', label: '系统' },
		  ]
		  return React.createElement(
		    'div',
		    { className: 'dsh550c-skin-row' },
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-text' },
		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '右栏仪表 · 显示内容'),
		      React.createElement('div', { className: 'dsh550c-skin-row-desc' }, '三块读数各自开关，改完立刻生效。'),
		    ),
		    React.createElement(
		      'div',
		      { className: 'dsh550c-skin-row-ctrl' },
		      React.createElement(
		        'div',
		        { className: 'dsh550c-skin-seg' },
		        items.map((item) =>
		          React.createElement(
		            'button',
		            {
		              key: item.key,
		              type: 'button',
		              className: parts[item.key] ? 'on' : '',
		              onClick: () => {
		                const next = parts[item.key] ? 'off' : 'on'
		                setParts({ ...parts, [item.key]: next === 'on' })
		                window.__dsh550cSetDashPart(item.field, next)
		              },
		            },
		            item.label,
		          ),
		        ),
		      ),
		    ),
		  )
		}

		function EyeRow() {
		  const [value, setValue] = React.useState(() => prefs.eye)
		  return React.createElement(SegmentRow, {
		    title: '护眼模式',
		    note: '在整块界面上叠一层很淡的暖色，压低蓝光；深色和纸白都能用，不影响配色本身。',
		    value,
		    options: [
		      { value: 'on', label: '开启' },
		      { value: 'off', label: '关闭' },
		    ],
		    onChoose: (next) => {
		      prefs = { ...prefs, eye: next }
		      writePrefs(prefs)
		      setValue(next)
		      persist()
		      republish()
		    },
		  })
		}
		//#endregion

		//#region part 15
		/**
		 * dsh-550c-skin — browser half.
		 *
		 * The skin is a *theme*, not an overlay. DSH's theme service is the supported
		 * way to repaint the whole client, and its presenter
		 * (`dsh-client-ui-layout`'s ThemePresenter) writes every token a registered
		 * theme declares as an inline custom property on `<body>` — so a full ladder
		 * remap outranks the built-in dark palette with no `!important` and no fighting
		 * the app for specificity.
		 *
		 * That gives a clean on/off switch for free: this plugin registers four themes
		 * (one per phosphor scheme in src/palettes.js) and the structural layer in
		 * src/skin.css is scoped to `html[data-550c]`, an attribute set only while one
		 * of them is the ACTIVE theme. Choosing 深色 / 浅色 / 跟随系统 in Appearance
		 * therefore turns the whole skin off without unloading anything, and there is
		 * exactly one source of truth for "is the skin on".
		 *
		 * Three moving parts:
		 *
		 *   themes    registered into ctx.theme; their ids are the Appearance entries.
		 *   skin      the stylesheet plus the design tokens it consumes, applied and
		 *             retracted with the active theme.
		 *   hud       the two telemetry rails and the CRT layer (src/hud.js), which are
		 *             real DOM and so need an explicit lifetime.
		 *
		 * Everything the user can tune lives in localStorage rather than the settings
		 * scope: it is presentation state owned wholly by this plugin, it must be
		 * readable synchronously before the first paint (a theme change during boot
		 * must not flash), and the boot splash stores its own preferences the same way.
		 */

		const React = require('react')

		/** Where the user's skin preferences live; a JSON blob, not four keys. */
		const PREFS_KEY = 'dsh-550c-skin:prefs'
		/** The host's durable mirror of the same object (lib/index.js STATE_ROUTE). */
		const STATE_ROUTE = '/dsh-550c-skin/state'

		/** 宿主注入的已装版本（lib/index.js VERSION_GLOBAL）。 */
		/**
		 * 皮肤版本号：由本插件的【宿主半边】经 index-inject 注入页面。
		 *
		 * 这是 boot ↔ skin 之间唯一的"皮肤在场"信号 —— dsh-550c-boot 的 src/state.js
		 * 把它当作唯一事实来源（dsh550cSkinInstalled()）。改这个名字要两边一起改，
		 * boot 的契约检查会盯着。
		 */
		const VERSION_GLOBAL = '__dsh550cSkinVersion'
		/** 宿主的更新路由（lib/index.js UPDATE_ROUTE / APPLY_ROUTE）。 */
		const UPDATE_ROUTE = '/dsh-550c-skin/update'
		const APPLY_ROUTE = '/dsh-550c-skin/update/apply'
		const PACKAGE_URL = 'https://www.npmjs.com/package/dsh-550c-skin'
		const INSTALL_SPEC = 'dsh-550c-skin@latest'
		/** How long after the last change the durable write is coalesced. */
		const PERSIST_DEBOUNCE_MS = 400

		/** The built-in preferences DSH itself accepts, and the theme service persists. */
		const BUILTIN_PREFERENCES = ['light', 'dark', 'system']
		/** What 关闭 hands the UI back to when nothing better is known. */
		const DEFAULT_BUILTIN = 'dark'

		/** `<html>` attributes the stylesheet keys on. */
		/** 切到后台时挂上：CSS 里靠它暂停整棵树的动画。 */
		const IDLE_ATTR = 'data-550c-idle'

		const ATTR = {
		  skin: 'data-550c',
		  // 亮/暗的分水岭：亮色主题要关掉辉光、压暗扫描线，并放开 dark 标记。
		  tone: 'data-550c-tone',
		  eye: 'data-550c-eye',
		  atmosphere: 'data-550c-scan',
		  vignette: 'data-550c-vig',
		  mono: 'data-550c-mono',
		  // 正文与机器读数解耦：正文可读 sans/mono，code/terminal/HUD 永远等宽。
		  bodyFont: 'data-550c-body-font',
		  // 外部宿主让位状态；由 MutationObserver 持续同步，不能只读一次。
		  external: 'data-550c-external',
		  mark: 'data-550c-mark',
		  panel: 'data-550c-panel',
		  uegSkin: 'data-ueg-skin',
		  uegPalette: 'data-ueg-palette',
		  uegBackdrop: 'data-ueg-backdrop',
		  uegBrand: 'data-ueg-brand',
		  uegConsole: 'data-ueg-console',
		  uegSidebar: 'data-ueg-sidebar',
		}

		/** Setting ids for the host stylesheets, so a re-mount never doubles one. */
		const STYLE_ID = 'dsh-550c-skin-style'
		const LADDER_STYLE_ID = 'dsh-550c-skin-ladder'
		const ROW_STYLE_ID = 'dsh-550c-skin-row-style'

		const ATMOSPHERE_VALUES = ['full', 'scan', 'vignette', 'off']
		const UEG_PALETTE_VALUES = UEG_PALETTES.map(({ id }) => id)
		const UEG_BACKDROP_VALUES = ['earth', 'still', 'off']
		const TOGGLE_VALUES = ['on', 'off']
		/**
		 * How much of the console's own furniture is drawn.
		 *
		 * FOUR INDEPENDENT PIECES, each switchable, because the pieces do not cost the
		 * same in attention. The composer's readout is where the machine talks; the
		 * sidebar dressing is always on screen behind everything and is the easiest one
		 * to want gone; the grid is a background texture and the most polarising. Tying
		 * them together would force a choice between all and none.
		 *
		 * (The settings ROWS are expected to be re-grouped — the current three rows say
		 * `550C 皮肤 / CRT 气氛 / 控制台外观`, which no longer describes four axes. This
		 * shape is deliberately wider than the UI so that regrouping is a UI change and
		 * not another migration of the stored document.)
		 */
		const PANEL_VALUES = ['full', 'sidebar', 'grid', 'off']
		const ACTIVE_SCHEME_IDS = SCHEMES.map(({ id }) => id)
		const CLASSIC_SCHEMES = SCHEMES.filter(({ id }) => id !== 'ueg')
		const DEFAULT_PREFS = {
		  scheme: 'off',
		  atmosphere: 'full',
		  panel: 'full',
		  mono: 'on',
		  // 新偏好。旧文档没有此字段时按旧 `mono` 迁移；新安装默认正文 sans。
		  bodyFont: 'sans',
		  mark: 'on',
		  // 【亮度】0 = 原样。四套配色的底色都在 #010101–#04060a，白天确实看不清层次。
		  lightness: '0',
		  eye: 'off',
		  dash: 'on',
		  // 【右栏仪表 · 分件开关】地球 / 链路 / 系统负载，各自可关。
		  dashGlobe: 'on',
		  dashLink: 'on',
		  dashSystem: 'on',
		  // 【UEG 独立皮肤专属配置】完全独立于 550C CRT / 仪表盘 / 控制台开关。
		  uegPalette: DEFAULT_UEG_PALETTE,
		  uegBackdrop: 'earth',
		  uegBrand: 'on',
		  uegConsole: 'on',
		  uegSidebar: 'on',
		  builtin: DEFAULT_BUILTIN,
		}

		/** Whether a theme id is one of DSH's own preferences rather than one of ours. */
		function isBuiltinPreference(id) {
		  return BUILTIN_PREFERENCES.indexOf(id) >= 0
		}

		/** Narrow one persisted value, falling back when it is absent or unknown. */
		function pickEnum(value, allowed, fallback) {
		  return typeof value === 'string' && allowed.indexOf(value) >= 0 ? value : fallback
		}

		/**
		 * The preference fields, declared ONCE.
		 *
		 * There are two places a preference blob is read — localStorage and the host's
		 * durable record — and they used to spell the field list out separately. Adding
		 * `panel` to one and not the other is exactly how a Desktop session ended up
		 * handing the stylesheet the string `undefined` as an attribute value: the host
		 * is the source of truth there, so its copy won and the new field was not in it.
		 *
		 * Declaring the schema once makes that mistake unavailable rather than unlikely.
		 * The host half (`lib/index.js`) still has its own list — it is a separate
		 * bundle — and `test/palette.test.mjs` pins the two against each other.
		 */
		const PREFS_SCHEMA = {
		  scheme: { allowed: ['off'].concat(ACTIVE_SCHEME_IDS), fallback: DEFAULT_PREFS.scheme },
		  atmosphere: { allowed: ATMOSPHERE_VALUES, fallback: DEFAULT_PREFS.atmosphere },
		  panel: { allowed: PANEL_VALUES, fallback: DEFAULT_PREFS.panel },
		  mono: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.mono },
		  bodyFont: { allowed: BODY_FONTS, fallback: DEFAULT_PREFS.bodyFont },
		  mark: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.mark },
		  lightness: { allowed: null, fallback: DEFAULT_PREFS.lightness },
		  eye: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.eye },
		  dash: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dash },
		  dashGlobe: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dashGlobe },
		  dashLink: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dashLink },
		  dashSystem: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dashSystem },
		  uegPalette: { allowed: UEG_PALETTE_VALUES, fallback: DEFAULT_PREFS.uegPalette },
		  uegBackdrop: { allowed: UEG_BACKDROP_VALUES, fallback: DEFAULT_PREFS.uegBackdrop },
		  uegBrand: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.uegBrand },
		  uegConsole: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.uegConsole },
		  uegSidebar: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.uegSidebar },
		  builtin: { allowed: BUILTIN_PREFERENCES, fallback: DEFAULT_PREFS.builtin },
		}

		/**
		 * Normalise a raw blob against the schema.
		 *
		 * `base` is where a field falls back to when the blob lacks it — the defaults for
		 * a local read, and the CURRENT preferences for a host read, so a field this
		 * build knows and the host does not keeps what localStorage said instead of being
		 * silently reset.
		 */
		function normalizePrefs(raw, base) {
		  const source = base ?? DEFAULT_PREFS
		  const out = {}
		  for (const name of Object.keys(PREFS_SCHEMA)) {
		    // 亮度是滑块，不是枚举：区间 -60…60，步长 5。枚举那套 indexOf 在这里不适用。
		    if (name === 'lightness') {
		      const n = Number(raw?.[name] ?? source[name])
		      out.lightness = Number.isFinite(n)
		        ? String(Math.min(60, Math.max(-60, Math.round(n / 5) * 5)))
		        : PREFS_SCHEMA.lightness.fallback
		      continue
		    }
		    out[name] = pickEnum(raw?.[name], PREFS_SCHEMA[name].allowed, source[name] ?? PREFS_SCHEMA[name].fallback)
		  }
		  // If a legacy/dev blob holds an unshipped scheme id, fall back cleanly to its saved classicScheme when valid.
		  if (
		    typeof raw?.scheme === 'string' &&
		    raw.scheme !== '' &&
		    raw.scheme !== 'off' &&
		    !PREFS_SCHEMA.scheme.allowed.includes(raw.scheme)
		  ) {
		    out.scheme = pickEnum(raw?.classicScheme, ACTIVE_SCHEME_IDS, out.scheme)
		  }
		  // 旧文档只有 `mono`：首次读到它时迁移成 bodyFont，之后 UI 只写新字段。
		  // 显式 bodyFont 永远优先，所以迁移不会覆盖用户的新选择。
		  if (raw?.bodyFont === undefined && typeof raw?.mono === 'string') {
		    out.bodyFont = raw.mono === 'on' ? 'mono' : 'sans'
		  }
		  return out
		}

		function prefsWithScheme(scheme, extra = {}) {
		  return {
		    ...prefs,
		    ...extra,
		    scheme,
		  }
		}

		/**
		 * The stored preferences, normalised.
		 *
		 * Read synchronously at module evaluation: a skin that is already selected has
		 * to be re-asserted before the first paint of the app, and an async read would
		 * let the stock palette flash first.
		 */
		function readPrefs() {
		  try {
		    const raw = window.localStorage.getItem(PREFS_KEY)
		    if (raw === null) return { ...DEFAULT_PREFS }
		    return normalizePrefs(JSON.parse(raw))
		  } catch (error) {
		    return { ...DEFAULT_PREFS }
		  }
		}

		function writePrefs(next) {
		  try {
		    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next))
		  } catch (error) {
		    /* private mode: the choice simply does not persist here */
		  }
		}

		/**
		 * Mirror the preferences to the host, debounced.
		 *
		 * The host copy is the authoritative one — see lib/index.js for why browser
		 * storage cannot be: DSH Desktop serves the GUI from a random port each launch,
		 * and localStorage is scoped per origin including the port. Failures are
		 * swallowed on purpose: a missing route or an offline host costs durability,
		 * not the running skin.
		 */
		let persistTimer = null
		function persist() {
		  if (persistTimer !== null) window.clearTimeout(persistTimer)
		  persistTimer = window.setTimeout(() => {
		    persistTimer = null
		    try {
		      void fetch(STATE_ROUTE, {
		        method: 'PUT',
		        headers: { 'content-type': 'application/json' },
		        body: JSON.stringify(prefs),
		      }).catch(() => {})
		    } catch (error) {
		      /* no fetch (ancient host) — localStorage remains the only record */
		    }
		  }, PERSIST_DEBOUNCE_MS)
		}

		/**
		 * Start from the durable record when the host has one; seed it when it does not.
		 *
		 * Best-effort by construction: no route, an offline host, a non-JSON answer and
		 * a hostile payload all end in "keep what localStorage had", because a missing
		 * durable record costs durability and nothing else.
		 *
		 * @param adopt - called with the normalised preferences when the host's copy
		 *   differs from the local one; the caller owns applying them.
		 */
		function hydrate(adopt) {
		  let request
		  try {
		    request = fetch(STATE_ROUTE, { headers: { accept: 'application/json' } })
		  } catch (error) {
		    return
		  }
		  /**
		   * Did the host actually answer?
		   *
		   * WITHOUT THIS, A FRESH BROWSER SILENTLY TURNS THE SKIN OFF FOR GOOD. The
		   * "first run on this host" branch below publishes the LOCAL record to the host
		   * — which is right when the host has no file and wrong in every other case.
		   * A rejected fetch and a non-2xx response both arrived as `stored === null`,
		   * indistinguishable from an empty host, so a browser with no record of its own
		   * (a new Desktop profile, a cleared profile, a run with `shoot --fresh`)
		   * published its defaults and OVERWROTE the user's saved scheme with `off`.
		   *
		   * Observed exactly that way: a `--fresh` run left `550c-skin-state.json`
		   * saying `scheme: "off"` after it had said `white`.
		   */
		  let answered = false
		  request
		    .then((response) => {
		      debug('hydrate: status', response.status, response.ok)
		      if (!response.ok) return null
		      answered = true
		      return response.json()
		    })
		    .then((payload) => {
		      // The host said nothing — keep the local record and change nothing. The
		      // host is the durable one; a browser is not allowed to guess it away.
		      if (!answered) return
		      const stored = payload?.state
		      debug('hydrate: stored =', JSON.stringify(stored ?? null), 'local =', JSON.stringify(prefs))
		      if (stored === null || stored === undefined) {
		        // Genuine first run on this host: publish whatever this browser had, so
		        // the two records agree from here on.
		        persist()
		        return
		      }
		      // THE FIELD LIST IS DERIVED, NOT REPEATED. It used to be spelled out here
		      // as well, and `panel` was added to `readPrefs` and to the host's sanitizer
		      // but not to this copy — so a Desktop session, where the host is the source
		      // of truth, adopted a document without it and the stylesheet was handed the
		      // string `undefined` as an attribute value.
		      const next = normalizePrefs(stored, prefs)
		      if (JSON.stringify(next) === JSON.stringify(prefs)) {
		        debug('hydrate: host and local agree, nothing to adopt')
		        return
		      }
		      adopt(next)
		    })
		    .catch((error) => {
		      debug('hydrate: failed —', error?.message ?? error)
		    })
		}

		/** One bundled preference object, shared by every live surface of this module. */
		let prefs = readPrefs()

		/**
		 * Opt-in tracing.
		 *
		 * This plugin's activation path is entirely event-driven, and its failure mode
		 * is silent: the skin simply does not appear and nothing anywhere reports an
		 * error. Setting `dsh-550c-skin:debug` to `1` in localStorage makes the plugin
		 * narrate its own decisions, which turns "it does not work" into a readable
		 * sequence — the theme service never said the theme changed, or it said so and
		 * the choice was rewound a moment later.
		 */
		const DEBUG = (() => {
		  try {
		    return window.localStorage.getItem('dsh-550c-skin:debug') === '1'
		  } catch (error) {
		    return false
		  }
		})()

		function debug(...args) {
		  if (DEBUG) console.log('[550c-skin]', ...args)
		}

		/** Whether one atmosphere axis is on, from the single stored choice. */
		function atmosphereOn(axis) {
		  if (prefs.atmosphere === 'full') return true
		  return prefs.atmosphere === axis
		}

		/** The design tokens this plugin writes on <html> for its own stylesheet. */
		function applySkinTokens(scheme) {
		  const root = document.documentElement
		  for (const [name, value] of Object.entries(skinTokensFor(scheme, prefs.bodyFont))) root.style.setProperty(name, value)
		  // The CRT's two strength knobs live here rather than in the stylesheet so the
		  // whole palette, atmosphere included, comes out of one scheme record.
		  const light = (scheme.tone ?? 'dark') === 'light'
		  root.style.setProperty('--c-scan-strength', light ? '0.14' : '0.5')
		  root.style.setProperty('--c-vig-strength', light ? '0.22' : '0.7')
		  applyLift(scheme)
		}

		/** Retract only the stable contract, leaving private values available to a
		 *  suspended skin so it can be restored without rebuilding its scheme. */
		function retractPublicTokens() {
		  const root = document.documentElement
		  for (const name of PUBLIC_TOKEN_NAMES) root.style.removeProperty(name)
		}

		function retractSkinTokens(scheme) {
		  const root = document.documentElement
		  // Public and private names are both removed. `PUBLIC_TOKEN_NAMES` is the
		  // contract, so closing the skin cannot leave an observable token behind.
		  for (const name of PUBLIC_TOKEN_NAMES.concat(Object.keys(skinTokensFor(scheme)))) root.style.removeProperty(name)
		  for (const name of ['--c-scan-strength', '--c-vig-strength']) root.style.removeProperty(name)
		}

		/** 把亮度档位落到曝光层上；0 档直接透明，等于没有这一层。 */
		function applyLift(scheme) {
		  if (liftLayer === null) return
		  const overlay = lightnessOverlay(prefs.lightness, scheme.tone ?? 'dark')
		  liftLayer.style.background = overlay.color
		  liftLayer.style.mixBlendMode = overlay.blend
		  liftLayer.style.opacity = String(overlay.alpha)
		  // 0 档直接不渲染：一个全屏 mix-blend-mode 层即使 opacity 0，也会让合成器
		  // 每一帧多读一次背面。默认档位不该为这个功能付任何代价。
		  liftLayer.style.display = overlay.alpha === 0 ? 'none' : 'block'
		}

		/** 护眼层：一个全屏暖色乘法层，挂一次就够，开关靠 <html> 上的属性。 */
		let eyeLayer = null
		/** 曝光层：亮度滑块的真正执行者，盖住整块界面（含图片/代码/边框）。 */
		let liftLayer = null

		function mountEye() {
		  if (document.body === null) return
		  if (eyeLayer === null) {
		    const el = document.createElement('div')
		    el.className = 'c-eye'
		    el.setAttribute('aria-hidden', 'true')
		    document.body.appendChild(el)
		    eyeLayer = el
		  }
		  if (liftLayer === null) {
		    const el = document.createElement('div')
		    el.className = 'c-lift'
		    el.setAttribute('aria-hidden', 'true')
		    document.body.appendChild(el)
		    liftLayer = el
		  }
		}

		function unmountEye() {
		  if (eyeLayer !== null) { eyeLayer.remove(); eyeLayer = null }
		  if (liftLayer !== null) { liftLayer.remove(); liftLayer = null }
		}

		/** 判断当前是否处于完全独立的 UEG 皮肤模式。 */
		function isUegScheme(scheme) {
		  return (scheme?.id ?? live?.scheme?.id ?? prefs.scheme) === 'ueg'
		}

		/** 根据当前模式装配两套完全独立的皮肤组件：550C CRT/点阵控制台 vs UEG 独立运行时。 */
		function mountModeFurniture(scheme) {
		  if (live === null) return
		  if (isUegScheme(scheme)) {
		    // UEG 皮肤完全独立：不挂 550C CRT 扫描线、不挂 550C 侧栏括线、不挂 550C 点阵对话框、不挂 550C 右栏仪表。
		    teardownDash()
		    live.stopCrt = null
		    live.stopPanel = null
		    live.stopMark = null
		    live.ueg =
		      typeof mountUegExperience === 'function'
		        ? mountUegExperience({
		            palette: prefs.uegPalette,
		            backdrop: prefs.uegBackdrop,
		            brand: prefs.uegBrand === 'on',
		            console: prefs.uegConsole === 'on',
		            sidebar: prefs.uegSidebar === 'on',
		          })
		        : null
		  } else {
		    live.ueg = null
		    live.stopCrt = mountCrt()
		    live.stopPanel =
		      prefs.panel === 'off'
		        ? null
		        : mountPanel({ sidebar: prefs.panel !== 'grid', grid: prefs.panel !== 'sidebar' })
		    live.stopMark = prefs.mark === 'on' ? mountDialogConsole() : null
		  }
		}

		function teardownModeFurniture() {
		  if (live === null) return
		  if (live.stopCrt !== null) { live.stopCrt(); live.stopCrt = null }
		  if (live.stopPanel !== null) { live.stopPanel(); live.stopPanel = null }
		  if (live.stopMark !== null) { live.stopMark(); live.stopMark = null }
		  if (live.ueg !== null && live.ueg !== undefined) {
		    try { live.ueg.stop() } catch { /* ignore */ }
		    live.ueg = null
		  }
		  window.__dsh550cConsoleStop = null
		  for (const orphan of document.querySelectorAll('.c-console-head, .c-load, .c-ueg-ops')) orphan.remove()
		}

		/** The effect switches, as attributes on <html>: presentation, not state. */
		function applyEffectAttributes(scheme) {
		  const root = document.documentElement
		  const ueg = isUegScheme(scheme)
		  root.setAttribute(ATTR.atmosphere, !ueg && atmosphereOn('scan') ? 'on' : 'off')
		  root.setAttribute(ATTR.vignette, !ueg && atmosphereOn('vignette') ? 'on' : 'off')
		  root.setAttribute(ATTR.mono, prefs.mono)
		  root.setAttribute(ATTR.bodyFont, prefs.bodyFont)
		  root.setAttribute(ATTR.mark, !ueg ? prefs.mark : 'off')
		  root.setAttribute(ATTR.panel, !ueg ? prefs.panel : 'off')
		  root.setAttribute(ATTR.eye, prefs.eye)
		  if (ueg) {
		    root.setAttribute(ATTR.uegSkin, 'on')
		    root.setAttribute(ATTR.uegPalette, prefs.uegPalette)
		    root.setAttribute(ATTR.uegBackdrop, prefs.uegBackdrop)
		    root.setAttribute(ATTR.uegBrand, prefs.uegBrand)
		    root.setAttribute(ATTR.uegConsole, prefs.uegConsole)
		    root.setAttribute(ATTR.uegSidebar, prefs.uegSidebar)
		  } else {
		    root.removeAttribute(ATTR.uegSkin)
		    root.removeAttribute(ATTR.uegPalette)
		    root.removeAttribute(ATTR.uegBackdrop)
		    root.removeAttribute(ATTR.uegBrand)
		    root.removeAttribute(ATTR.uegConsole)
		    root.removeAttribute(ATTR.uegSidebar)
		  }
		}

		function clearEffectAttributes() {
		  const root = document.documentElement
		  root.removeAttribute(ATTR.atmosphere)
		  root.removeAttribute(ATTR.vignette)
		  root.removeAttribute(ATTR.mono)
		  root.removeAttribute(ATTR.bodyFont)
		  root.removeAttribute(ATTR.mark)
		  root.removeAttribute(ATTR.panel)
		  root.removeAttribute(ATTR.eye)
		  root.removeAttribute(ATTR.uegSkin)
		  root.removeAttribute(ATTR.uegPalette)
		  root.removeAttribute(ATTR.uegBackdrop)
		  root.removeAttribute(ATTR.uegBrand)
		  root.removeAttribute(ATTR.uegConsole)
		  root.removeAttribute(ATTR.uegSidebar)
		}

		function ensureSkinStyle() {
		  const existing = document.getElementById(STYLE_ID)
		  if (existing !== null) {
		    if (existing.textContent !== SKIN_CSS) existing.textContent = SKIN_CSS
		    return
		  }
		  const style = document.createElement('style')
		  style.id = STYLE_ID
		  style.textContent = SKIN_CSS
		  document.head.appendChild(style)
		}

		function removeSkinStyle() {
		  const existing = document.getElementById(STYLE_ID)
		  if (existing !== null) existing.remove()
		}

		/**
		 * The live skin.
		 *
		 * OWNED BY THIS PLUGIN, NOT BY THE THEME SERVICE.
		 *
		 * The obvious design — treat "the active theme is one of ours" as the on/off
		 * switch — does not survive contact with the host. `ThemeRuntime.adopt()` runs
		 * on every settings-scope update and rewinds `preference` from a third-party id
		 * back to the stored built-in, which is a *closed* union of `light | dark |
		 * system`. The result is a rewind/re-assert cycle on every scope publish, and
		 * an activation driven by it tears the HUD down and rebuilds it each time.
		 *
		 * So the switch is `prefs.scheme`, this plugin's own durable choice, and the
		 * theme service is used for exactly two things: registering the four themes so
		 * the Appearance panel can list them, and being asked to select one so that
		 * panel highlights the right entry. Everything the skin *paints* — the token
		 * ladder, dark mode, the stylesheet, the rails — it paints itself.
		 *
		 * That also makes the paint path deterministic. Relying on the presenter
		 * (`dsh-client-ui-layout`) to project the registered tokens onto the document
		 * left the UI half-skinned: the presenter applied the initial built-in snapshot
		 * and the rewind's snapshots, and whether it ever applied one of ours depended
		 * on event ordering that a skin has no business depending on.
		 */
		let live = null

		/**
		 * Which module instance currently owns the shared document state.
		 *
		 * A live plugin reload evaluates this module a second time while the first
		 * instance's teardown is still pending, and the two share one `<html>`. Without
		 * ownership the older teardown runs last and strips `data-550c` (and the tokens,
		 * the effect attributes and dark mode) that the newer instance just installed —
		 * the palette silently reverts to stock while the newer instance's own nodes stay
		 * in the page, so the composer keeps showing its raw readouts.
		 */
		const INSTANCE_ID = 'c' + Math.random().toString(36).slice(2, 10)
		const OWNER_ATTR = 'data-550c-owner'

		/** The body attribute selecting DSH's own dark base palette. */
		const DARK_ATTRIBUTE = 'data-ds-dark-theme'
		/** Root attribute forwarded by DSH Desktop preload to Electron `nativeTheme.themeSource`. */
		const THEME_SOURCE_ATTRIBUTE = 'data-ds-theme-source'

		/** Re-asserts the dark marker while the skin is on; see `holdDarkMode`. */
		let darkGuard = null

		/** The theme service, kept for handing dark mode back correctly on teardown. */
		let themeService = null

		/**
		 * Project one scheme onto the document.
		 *
		 * Writes the `--dsw-*` ladder as inline custom properties on `<body>` — the
		 * same projection `ui-layout`'s ThemePresenter performs for a registered theme
		 * — and takes ownership of dark mode, because the skin's surfaces are dark by
		 * construction and the app's ink must agree with them.
		 *
		 * Idempotent per scheme: re-entering with the same id only republishes the
		 * values, so a scheme switch is the only thing that remounts the furniture.
		 */
		let idleGuard = null

		/**
		 * External-host arbitration.
		 *
		 * A foreign `html[data-dsh-skin]` owns the document, and a wallpaper owns every
		 * full-screen layer. Both attributes can be added or removed long after this
		 * module evaluated, so the state is synchronised by an observer instead of a
		 * one-shot read. Suspension retracts the public contract and the host ladder;
		 * restoration re-publishes them without rebuilding the furniture.
		 */
		let externalGuard = null
		const HOST_SKIN_ATTR = 'data-dsh-skin'
		const WALLPAPER_ATTR = 'data-we-wallpaper'

		function externalState() {
		  const hostSkin = document.documentElement.getAttribute(HOST_SKIN_ATTR)
		  const foreign = hostSkin !== null && hostSkin !== '550c' && hostSkin !== 'dsh-550c'
		  const wallpaper = document.body !== null && document.body.hasAttribute(WALLPAPER_ATTR)
		  return foreign ? 'host' : wallpaper ? 'wallpaper' : null
		}

		function suspendFurniture() {
		  unmountEye()
		  if (live === null) return
		  teardownModeFurniture()
		  teardownDash()
		  live.suspended = true
		}

		function restoreFurniture(scheme) {
		  if (live === null) return
		  mountEye()
		  applyLift(scheme)
		  mountModeFurniture(scheme)
		  live.stopDash = !isUegScheme(scheme) && prefs.dash === 'on' ? (setDashParts(), mountDashboard()) : null
		  live.suspended = false
		}

		function setExternalState(state, force) {
		  const root = document.documentElement
		  const previous = root.getAttribute(ATTR.external)
		  // 先判后写：watchExternal 的 MutationObserver 带着 childList+subtree，
		  // 应用里每一次 DOM 插入都会回调到这里。如果每次都无条件写一次 <html> 的属性，
		  // 就会触发整篇文档的样式重算 → 又产生新的 DOM 变动 → 主线程被占死（白屏）。
		  if (previous === state && !force) return
		  if (state === null) root.removeAttribute(ATTR.external)
		  else root.setAttribute(ATTR.external, state)
		  if (live === null) return
		  if (state === 'host') {
		    // A foreign skin owns the palette and viewport. Retract every public and
		    // private token, stylesheet, attribute, dark-mode guard and DOM decoration,
		    // keeping `live.scheme` suspended so yielding back restores cleanly.
		    // Do NOT strip `body[data-ds-dark-theme]`: the foreign skin owns it now.
		    retractPublicTokens()
		    retractSkinTokens(live.scheme)
		    removeLadder()
		    removeSkinStyle()
		    clearEffectAttributes()
		    root.removeAttribute(ATTR.skin)
		    root.removeAttribute(ATTR.tone)
		    releaseDarkMode()
		    suspendFurniture()
		    return
		  }
		  // Wallpaper only suspends full-screen decoration in CSS; the palette remains
		  // ours. Restoring also covers host -> native/wallpaper transitions.
		  const scheme = live.scheme
		  root.setAttribute(ATTR.skin, scheme.id)
		  root.setAttribute(ATTR.tone, scheme.tone ?? 'dark')
		  applySkinTokens(scheme)
		  applyEffectAttributes(scheme)
		  ensureSkinStyle()
		  applyLadder(scheme)
		  holdDarkMode(scheme)
		  if (live.suspended) restoreFurniture(scheme)
		  else if (live.ueg !== null && live.ueg !== undefined && typeof live.ueg.sync === 'function') live.ueg.sync()
		}

		function syncExternal(force = false) {
		  setExternalState(externalState(), force)
		}

		function watchExternal() {
		  if (externalGuard !== null) return
		  // 注意：MutationObserver 会把 (records, observer) 作为实参传进来，
		  // 直接写 `new MutationObserver(syncExternal)` 会让 syncExternal 的 `force`
		  // 收到一个数组（永远真值）—— 于是每次 DOM 变动都强制重刷全套 token，
		  // <html> 上的自定义属性被反复改写 → 整篇样式重算 → 主线程占死、白屏。
		  externalGuard = new MutationObserver(() => syncExternal())
		  // `subtree` is required: body may not exist at first observation, and the
		  // wallpaper attribute is owned by another plugin's DOM lifecycle.
		  externalGuard.observe(document.documentElement, {
		    subtree: true,
		    childList: true,
		    attributes: true,
		    attributeFilter: [HOST_SKIN_ATTR, WALLPAPER_ATTR],
		  })
		  syncExternal()
		}

		function unwatchExternal() {
		  if (externalGuard === null) return
		  externalGuard.disconnect()
		  externalGuard = null
		  document.documentElement.removeAttribute(ATTR.external)
		}

		/** 后台暂停：窗口不可见时给 <html> 挂标记，CSS 负责暂停动画。 */
		function watchVisibility() {
		  if (idleGuard !== null) return
		  const sync = () => {
		    if (live === null) return
		    if (document.hidden) document.documentElement.setAttribute(IDLE_ATTR, '')
		    else document.documentElement.removeAttribute(IDLE_ATTR)
		  }
		  idleGuard = sync
		  document.addEventListener('visibilitychange', sync)
		  sync()
		}

		function unwatchVisibility() {
		  if (idleGuard === null) return
		  document.removeEventListener('visibilitychange', idleGuard)
		  idleGuard = null
		  document.documentElement.removeAttribute(IDLE_ATTR)
		}

		/** 彻底拆掉右栏仪表：本实例的、历史实例的、以及任何没主人的节点。 */
		function teardownDash() {
		  if (live !== null && typeof live.stopDash === 'function') {
		    try { live.stopDash() } catch (error) { /* 已失效 */ }
		    live.stopDash = null
		  }
		  if (typeof window.__dsh550cDashStop === 'function') {
		    try { window.__dsh550cDashStop() } catch (error) { /* 已失效 */ }
		  }
		  window.__dsh550cDashStop = null
		  for (const node of document.querySelectorAll('.c-dash')) node.remove()
		}

		/** 把分件开关立刻应用到已经挂着的仪表上（不重挂，避免闪一下）。 */
		function applyDashParts() {
		  setDashParts()
		  const dash = document.querySelector('.c-dash')
		  if (dash === null) return
		  const parts = window.__dsh550cDashParts
		  dash.dataset.hideGlobe = parts.globe ? '0' : '1'
		  dash.dataset.hideLink = parts.link ? '0' : '1'
		  dash.dataset.hideSystem = parts.system ? '0' : '1'
		}

		/** 设置行与外部调用共用的入口。 */
		window.__dsh550cSetDash = (value) => {
		  prefs = { ...prefs, dash: value }
		  writePrefs(prefs)
		  persist()
		  republish()
		  try { window.dispatchEvent(new CustomEvent('dsh550c:dash-change', { detail: value })) } catch { /* ignore */ }
		}

		window.__dsh550cSetDashPart = (field, value) => {
		  prefs = { ...prefs, [field]: value }
		  writePrefs(prefs)
		  persist()
		  applyDashParts()
		}

		/** 把右栏仪表的分件开关交给仪表（它挂载时读一次）。 */
		function setDashParts() {
		  window.__dsh550cDashParts = {
		    globe: prefs.dashGlobe !== 'off',
		    link: prefs.dashLink !== 'off',
		    system: prefs.dashSystem !== 'off',
		  }
		}

		function activate(scheme) {
		  if (live !== null && live.scheme.id === scheme.id) {
		    debug('activate: refresh', scheme.id, scheme.uegPalette ?? '')
		    live.scheme = scheme
		    if (live.suspended || externalState() === 'host') {
		      syncExternal(true)
		      return
		    }
		    const root = document.documentElement
		    root.setAttribute(ATTR.tone, scheme.tone ?? 'dark')
		    applyEffectAttributes(scheme)
		    applySkinTokens(scheme)
		    applyLadder(scheme)
		    // Idempotent: re-asserts the marker and only installs the guard if it is
		    // missing, so a refresh cannot leave dark mode unheld.
		    holdDarkMode(scheme)
		    if (isUegScheme(scheme) && live.ueg && typeof live.ueg.syncPalette === 'function') {
		      live.ueg.syncPalette(prefs.uegPalette)
		    }
		    syncExternal(true)
		    return
		  }
		  // 550C 五色互切：原地刷新 token / 阶梯表 / 亮暗模式，
		  // 不拆重挂右栏仪表与对话框控制台，避免闪烁。
		  // 550C 五色互切：原地刷新 token / 阶梯表 / 亮暗模式，不拆重挂仪表。
		  // 但 550C ↔ UEG 是两套完全独立的皮肤架构：跨越边界时必须彻底拆旧装新。
		  if (live !== null) {
		    const prevUeg = live.scheme.id === 'ueg'
		    const nextUeg = scheme.id === 'ueg'
		    debug('activate: live switch', live.scheme.id, '->', scheme.id)
		    live.scheme = scheme
		    if (live.suspended || externalState() === 'host') {
		      syncExternal(true)
		      return
		    }
		    const root = document.documentElement
		    root.setAttribute(ATTR.skin, scheme.id)
		    root.setAttribute(ATTR.tone, scheme.tone ?? 'dark')
		    root.setAttribute(OWNER_ATTR, INSTANCE_ID)
		    applySkinTokens(scheme)
		    applyEffectAttributes(scheme)
		    applyLadder(scheme)
		    holdDarkMode(scheme)
		    if (prevUeg !== nextUeg) {
		      if (nextUeg) teardownDash()
		      teardownModeFurniture()
		      mountModeFurniture(scheme)
		      if (!nextUeg && prefs.dash === 'on' && (live.stopDash === undefined || live.stopDash === null)) {
		        setDashParts()
		        live.stopDash = mountDashboard()
		      }
		    }
		    syncExternal(true)
		    return
		  }
		  debug('activate', scheme.id)
		  deactivate()

		  const root = document.documentElement
		  if (externalState() === 'host') {
		    root.setAttribute(OWNER_ATTR, INSTANCE_ID)
		    live = { scheme: scheme, stopCrt: null, stopPanel: null, ueg: null, stopMark: null, stopDash: null, suspended: true }
		    watchVisibility()
		    watchExternal()
		    syncExternal(true)
		    return
		  }
		  root.setAttribute(ATTR.skin, scheme.id)
		  root.setAttribute(ATTR.tone, scheme.tone ?? 'dark')
		  // Claim the shared state. A stale teardown from an earlier module instance
		  // checks this and leaves everything below alone.
		  root.setAttribute(OWNER_ATTR, INSTANCE_ID)
		  mountEye()
		  applySkinTokens(scheme)
		  applyEffectAttributes(scheme)
		  ensureSkinStyle()
		  applyLadder(scheme)
		  holdDarkMode(scheme)

		  live = {
		    scheme: scheme,
		    suspended: false,
		    stopCrt: null,
		    stopPanel: null,
		    ueg: null,
		    stopMark: null,
		    // 550C 右栏仪表盘仅服务经典 550C 皮肤；UEG 模式由独立 UEG 轨道作战台全权接管。
		    stopDash: !isUegScheme(scheme) && prefs.dash === 'on' ? (setDashParts(), mountDashboard()) : null,
		  }
		  mountModeFurniture(scheme)
		  watchVisibility()
		  watchExternal()
		  syncExternal(true)
		}

		/**
		 * Project one scheme's token ladder onto the document.
		 *
		 * The ladder goes into a STYLESHEET, not into inline custom properties — which
		 * is not the obvious choice, and the reason is worth writing down.
		 *
		 * `ui-layout`'s ThemePresenter owns `<body>`'s inline custom properties: on
		 * every `theme/change` it removes every name it recorded from the previous
		 * apply and writes the new snapshot's. Because DSH rewinds a third-party theme
		 * preference to the stored built-in on each settings update (see the activation
		 * effect), the sequence with an inline ladder is:
		 *
		 *   1. this plugin writes 134 properties on <body>;
		 *   2. it asks for its own theme, the presenter applies that snapshot and
		 *      *records those 134 names as its own*;
		 *   3. the settings scope rewinds to the built-in, the presenter applies the
		 *      built-in (which carries no tokens) and dutifully removes all 134.
		 *
		 * The result is a UI wearing the skin's own `--c-*` rules while every DSH
		 * component keeps its stock colours — which looks close enough to correct that
		 * it went unnoticed until the tokens were read back out of the page.
		 *
		 * A scoped stylesheet rule has none of those semantics: nothing else writes to
		 * it, so nothing else can retract it.
		 */
		function applyLadder(scheme) {
		  // `!important` is load-bearing: DSH's ThemePresenter writes the registered
		  // theme's tokens inline onto `body.style`, which beats normal stylesheet
		  // rules. When UEG hot-swaps between its 5 sub-palettes (dark ↔ light) under
		  // the single `550c-ueg` registration, `!important` ensures every `--dsw-*`
		  // surface (including the rightbar panel, footer, send button, and Electron's
		  // top titlebar probe on `--dsw-specific-sidebar-fill` / `--dsw-alias-label-primary`)
		  // immediately follows the active palette. `removeLadder()` retracts all of
		  // them cleanly on teardown or foreign-skin yield.
		  const declarations = Object.entries(tokensFor(scheme))
		    .map(([name, value]) => name + ':' + value + ' !important')
		    .join(';')
		  let style = document.getElementById(LADDER_STYLE_ID)
		  if (style === null) {
		    style = document.createElement('style')
		    style.id = LADDER_STYLE_ID
		    document.head.appendChild(style)
		  }
		  style.textContent = 'html[' + ATTR.skin + '] body{' + declarations + '}'
		  // Mirror the active chassis fill into `<meta name="theme-color">` so browser
		  // & desktop window chrome stay aligned immediately on sub-palette hot-swap.
		  const meta = typeof document.querySelector === 'function' ? document.querySelector('meta[name="theme-color"]') : null
		  if (meta !== null) meta.setAttribute('content', scheme.sidebar || scheme.bg)
		}

		function removeLadder() {
		  const style = document.getElementById(LADDER_STYLE_ID)
		  if (style !== null) style.remove()
		}

		/**
		 * Dark mode, as the presenter defines it: the root `color-scheme` plus the body
		 * attribute that selects the dark half of every token stylesheet.
		 *
		 * Handing it back is not optional. A user whose real preference is light, and
		 * who then turns the skin off, must get a light UI — not a light palette
		 * force-fed the dark attribute by whatever they just disabled.
		 */
		function setDarkMode(dark) {
		  const mode = dark ? 'dark' : 'light'
		  document.documentElement.style.colorScheme = mode
		  document.documentElement.setAttribute(THEME_SOURCE_ATTRIBUTE, mode)
		  if (document.body === null) return
		  if (dark) document.body.setAttribute(DARK_ATTRIBUTE, '')
		  else document.body.removeAttribute(DARK_ATTRIBUTE)
		}

		function holdDarkMode(scheme) {
		  // Hold BOTH dark and light tones against ThemePresenter re-applies: e.g. when
		  // UEG switches to `arctic` (light) while registered as `550c-ueg`, any host
		  // `theme/change` would otherwise re-stamp `body[data-ds-dark-theme]` and flip
		  // Electron's `data-ds-theme-source` back to dark.
		  const wantDark = (scheme?.tone ?? 'dark') !== 'light'
		  const wantMode = wantDark ? 'dark' : 'light'
		  releaseDarkMode()
		  setDarkMode(wantDark)
		  const assert = () => {
		    // Only while the skin is live: after teardown the presenter owns this again.
		    if (live === null) return
		    if (document.body !== null) {
		      if (wantDark && !document.body.hasAttribute(DARK_ATTRIBUTE)) {
		        document.body.setAttribute(DARK_ATTRIBUTE, '')
		      } else if (!wantDark && document.body.hasAttribute(DARK_ATTRIBUTE)) {
		        document.body.removeAttribute(DARK_ATTRIBUTE)
		      }
		    }
		    if (document.documentElement.style.colorScheme !== wantMode) {
		      document.documentElement.style.colorScheme = wantMode
		    }
		    if (document.documentElement.getAttribute(THEME_SOURCE_ATTRIBUTE) !== wantMode) {
		      document.documentElement.setAttribute(THEME_SOURCE_ATTRIBUTE, wantMode)
		    }
		  }
		  darkGuard = new MutationObserver(assert)
		  // The presenter rewrites the root's inline style / theme-source, and toggles
		  // the body dark attribute; all three are watched and re-asserted above.
		  darkGuard.observe(document.documentElement, { attributes: true, attributeFilter: ['style', THEME_SOURCE_ATTRIBUTE] })
		  if (document.body !== null) {
		    darkGuard.observe(document.body, { attributes: true, attributeFilter: [DARK_ATTRIBUTE] })
		  }
		}

		/** Stop holding the marker down; the caller decides what to hand back. */
		function releaseDarkMode() {
		  if (darkGuard === null) return
		  darkGuard.disconnect()
		  darkGuard = null
		}

		function deactivate() {
		  if (live === null) return
		  debug('deactivate', live.scheme.id)
		  const previous = live
		  live = null
		  // Our own nodes always go: they belong to this instance and to nobody else, so
		  // removing them here is safe even when a newer instance is already live.
		  unmountEye()
		  if (previous.stopCrt !== null) previous.stopCrt()
		  if (previous.stopPanel !== null) previous.stopPanel()
		  if (previous.ueg !== null && previous.ueg !== undefined) {
		    try { previous.ueg.stop() } catch { /* ignore */ }
		  }
		  if (previous.stopMark !== null) previous.stopMark()
		  if (previous.stopDash !== null) previous.stopDash()
		  // 兜底清理：热重载、状态重放、或者上一版留下的孤儿节点都不会自己走。
		  if (typeof window.__dsh550cDashStop === 'function') {
		    try { window.__dsh550cDashStop() } catch (error) { /* 已失效的实例 */ }
		  }
		  window.__dsh550cDashStop = null
		  window.__dsh550cConsoleStop = null
		  for (const orphan of document.querySelectorAll('.c-dash')) orphan.remove()
		  for (const orphan of document.querySelectorAll('.c-console-head')) orphan.remove()
		  for (const orphan of document.querySelectorAll('.c-load')) orphan.remove()
		  for (const orphan of document.querySelectorAll('.c-ueg-earth-bg')) orphan.remove()
		  for (const anchor of document.querySelectorAll('[data-ueg-earth-anchor]')) anchor.removeAttribute('data-ueg-earth-anchor')
		  // Everything below is shared document state. During a live reload this teardown
		  // can run AFTER the replacement instance has claimed it, and stripping it then
		  // is what made the palette vanish while the newer instance's decorations stayed
		  // in the page, unstyled — the composer's raw readouts were the visible symptom.
		  // Only the current owner may hand the shared state back.
		  if (document.documentElement.getAttribute(OWNER_ATTR) !== INSTANCE_ID) {
		    debug('deactivate: a newer instance owns the screen, shared state left alone')
		    return
		  }
		  unwatchVisibility()
		  unwatchExternal()
		  removeSkinStyle()
		  clearEffectAttributes()
		  retractSkinTokens(previous.scheme)
		  removeLadder()
		  document.documentElement.removeAttribute(ATTR.skin)
		  document.documentElement.removeAttribute(ATTR.tone)
		  document.documentElement.removeAttribute(OWNER_ATTR)
		  // Hand the palette back to whatever the theme service is now resolving, which
		  // is what the presenter would have written had this skin never existed. The
		  // guard has to go first, or it would re-assert dark over the handover.
		  releaseDarkMode()
		  const active = themeService === null ? null : themeService.getTheme().active
		  if (active !== null) setDarkMode(active.colorScheme === 'dark')
		}

		/** Put the skin where the stored scheme says it should be, without touching the theme service. */
		function syncSkin() {
		  if (prefs.scheme === 'off') {
		    deactivate()
		    return
		  }
		  const scheme = SCHEMES.find((candidate) => candidate.id === prefs.scheme)
		  if (scheme === undefined) deactivate()
		  else activate(resolveScheme(scheme, prefs.uegPalette))
		}

		/**
		 * Re-publish the effect switches and repair whatever a preference change
		 * invalidated.
		 *
		 * Most axes are pure CSS — they key off attributes on `<html>`, so rewriting the
		 * attributes is the whole job. Two are real DOM with a running state, so their
		 * toggles have to mount or dispose them:
		 *
		 *   the corner mark   remounting restarts the boot, which is the honest behaviour
		 *                     for "show the mark" (you asked for the animation; you get
		 *                     the animation);
		 *   the instrument    remounting re-reads the sidebar, which is what makes the
		 *   panel             panel appear on rows that were rendered after it.
		 */
		function republish() {
		  if (live === null) return
		  if (isUegScheme(live.scheme)) {
		    const rawUeg = SCHEMES.find((candidate) => candidate.id === 'ueg')
		    if (rawUeg !== undefined) live.scheme = resolveScheme(rawUeg, prefs.uegPalette)
		  }
		  if (live.suspended || externalState() === 'host') {
		    syncExternal(true)
		    return
		  }
		  document.documentElement.setAttribute(ATTR.tone, live.scheme.tone ?? 'dark')
		  applyEffectAttributes(live.scheme)
		  // 亮度是"配色之上的一层"，改了必须把 token 和 ladder 一起重写：
		  // 只改其中一个，会让 <html> 的行内变量和 body 的阶梯表各说各话。
		  applySkinTokens(live.scheme)
		  applyLadder(live.scheme)
		  holdDarkMode(live.scheme)

		  const wantsDash = !isUegScheme(live.scheme) && prefs.dash === 'on'
		  if (!wantsDash) {
		    teardownDash()
		  } else if (live.stopDash === undefined || live.stopDash === null) {
		    setDashParts()
		    live.stopDash = mountDashboard()
		  }

		  if (isUegScheme(live.scheme)) {
		    // UEG 皮肤独立重建自身组件（绝不挂任何 550C CRT/点阵/括线）
		    teardownModeFurniture()
		    mountModeFurniture(live.scheme)
		  } else {
		    if (live.ueg !== null && live.ueg !== undefined) {
		      try { live.ueg.stop() } catch { /* ignore */ }
		      live.ueg = null
		    }
		    if (live.stopCrt === null) live.stopCrt = mountCrt()
		    const wantsMark = prefs.mark === 'on'
		    if (live.stopMark !== null && !wantsMark) {
		      live.stopMark()
		      live.stopMark = null
		    } else if (live.stopMark === null && wantsMark) {
		      live.stopMark = mountDialogConsole()
		    }
		    if (live.stopPanel !== null) live.stopPanel()
		    live.stopPanel =
		      prefs.panel === 'off'
		        ? null
		        : mountPanel({ sidebar: prefs.panel !== 'grid', grid: prefs.panel !== 'sidebar' })
		  }
		  // A preference publish may have re-painted while a foreign host still owns
		  // the document; arbitration always has the final word.
		  syncExternal(true)
		}

		/* ── settings rows ───────────────────────────────────────────────────────── */

		/** Row chrome, in DSH tokens so it matches whichever theme is active. */
		const ROW_CSS = `
		.dsh550c-skin-section{display:flex;flex-direction:column;width:100%}
		.dsh550c-skin-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:12px 0;flex-wrap:wrap;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.14))}
		.dsh550c-skin-section [data-slot]>:last-child>.dsh550c-skin-row{border-bottom:none}
		.dsh550c-skin-row-text{flex:1;min-width:220px}
		.dsh550c-skin-row-title{font-size:13.5px;font-weight:500;line-height:1.45;color:var(--dsw-alias-label-primary,#191919)}
		.dsh550c-skin-row-desc{margin-top:3px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#666)}
		.dsh550c-skin-row-ctrl{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
		.dsh550c-skin-btn{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));background:transparent;color:var(--dsw-alias-label-primary,#191919);font-family:inherit;font-size:12.5px;line-height:1.4;padding:5px 14px;border-radius:999px;cursor:pointer;transition:background .12s ease}
		.dsh550c-skin-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
		.dsh550c-skin-btn[disabled]{opacity:.55;cursor:default}
		.dsh550c-skin-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));border-radius:3px;overflow:hidden}
		.dsh550c-skin-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#666);font-family:inherit;font-size:12.5px;line-height:1.4;padding:5px 12px;cursor:pointer}
		.dsh550c-skin-seg button+button{border-left:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35))}
		.dsh550c-skin-seg button:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
		/* 选中态固定黑底白字：不能借 brand-primary / brand-text —— 那两个值随主题翻面，
		   皮肤还会改写它们，结果就是一会儿黑底黑字、一会儿白底白字。
		   dsh-550c-boot 里有一条逐字相同的规则（SEG_ACTIVE_RULE），【改这里必须同步改那边】；
		   两边的字面量由 boot 的 scripts/check-skin-contract.mjs 逐字比对。 */
		.dsh550c-skin-seg button.on{background:#111;color:#fff;font-weight:600}
		/* 圆角是另一条规则：上面那条 on/off 的配色与 dsh-550c-boot 逐字比对，
		   动它会触发 boot 的契约检查，所以形状单独写。 */
		.dsh550c-skin-seg{border-radius:999px;padding:2px;gap:2px;background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.06))}
		.dsh550c-skin-seg button{border-radius:999px;padding:4px 12px;transition:background .12s ease,color .12s ease}
		.dsh550c-skin-seg button+button{border-left:0}
		.dsh550c-skin-seg button.on{box-shadow:0 1px 2px rgba(0,0,0,.18)}
		.dsh550c-skin-section-head{display:flex;align-items:center;gap:10px;margin:22px 0 2px;width:100%}
		.dsh550c-skin-section-head:first-child{margin-top:4px}
		.dsh550c-skin-section-name{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
		.dsh550c-skin-section-rule{flex:1;height:1px;background:var(--dsw-alias-border-l2,rgba(127,127,127,.22))}
		.dsh550c-skin-slider{display:flex;align-items:center;gap:10px}
		.dsh550c-skin-slider input[type=range]{width:190px;height:18px;margin:0;cursor:pointer;accent-color:var(--dsw-alias-brand-primary,#191919)}
		.dsh550c-skin-slider input[type=range]:disabled{cursor:not-allowed;opacity:.4}
		.dsh550c-skin-slider-value{min-width:3.4em;text-align:right;font-size:12.5px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,#666)}
		.dsh550c-look-subbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:0 0 14px;margin-bottom:4px;border-bottom:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22))}
		.dsh550c-look-subtabs{display:inline-flex;gap:4px;padding:3px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.08));border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.25))}
		.dsh550c-look-subtabs button{appearance:none;border:0;background:transparent;color:var(--dsw-alias-label-secondary,#666);font:inherit;font-size:12.5px;padding:5px 16px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:6px;transition:background .14s ease,color .14s ease}
		.dsh550c-look-subtabs button:hover{color:var(--dsw-alias-label-primary,#191919);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
		.dsh550c-look-subtabs button.on{background:#111;color:#fff;font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.22)}
		.dsh550c-look-subdot{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.75}
		.dsh550c-look-subhint{font-size:11.5px;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
		.dsh550c-ueg-banner{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:14px;padding:14px 16px;margin:8px 0 6px;border-radius:12px;border:1px solid rgba(72,184,255,.26);background:linear-gradient(135deg,rgba(10,28,54,.68),rgba(4,12,24,.78))}
		.dsh550c-ueg-banner-left{display:flex;align-items:center;gap:12px}
		.dsh550c-ueg-banner-seal{width:34px;height:34px;object-fit:contain;filter:drop-shadow(0 0 8px rgba(72,188,255,.35))}
		.dsh550c-ueg-banner-title{font-size:14px;font-weight:600;letter-spacing:.06em;color:#eef6ff}
		.dsh550c-ueg-banner-sub{margin-top:2px;font-size:11.5px;color:#93b4d0}
		.dsh550c-ueg-banner-pill{padding:3px 10px;border-radius:999px;font-size:11.5px;font-weight:600;background:rgba(var(--u-accent-rgb,216,226,236),.16);color:var(--u-accent-bright,#ffffff);border:1px solid rgba(var(--u-accent-rgb,216,226,236),.36)}
		.dsh550c-ueg-banner-pill.off{background:rgba(127,127,127,.12);color:var(--dsw-alias-label-secondary,#888);border-color:rgba(127,127,127,.22)}
		.dsh550c-ueg-swatch{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:-0.5px;box-shadow:inset 0 0 0 1px rgba(127,127,127,.38)}
		`

		function ensureRowStyle() {
		  if (document.getElementById(ROW_STYLE_ID) !== null) return
		  const style = document.createElement('style')
		  style.id = ROW_STYLE_ID
		  // 页壳样式来自 src/page-contract.js（与 boot 逐字相同），拼在行样式后面。
		  style.textContent = ROW_CSS + '\n' + PANEL_SHELL_CSS
		  document.head.appendChild(style)
		}

		// 设置页 React 行组件已拆到 src/settings-rows.js（由 scripts/build.mjs 拼入同一模块作用域）。

		/**
		 * Register the four themes, mount the skin for whichever of them is active, and
		 * publish the settings rows.
		 *
		 * Slot names are literal on purpose: the injector reads `register()` calls
		 * statically and cannot follow a constant.
		 *
		 * @param ctx - the client plugin context.
		 */
		function apply(ctx) {
		  const theme = ctx.theme
		  debug('apply: prefs at load =', JSON.stringify(prefs))

		  // 可选挂接 DSH 模型目录（0.3.x remote.models.catalog / 0.2.x remote.session.modelCatalog），
		  // 不改变 exports.inject，缺服务时自动回落，绝不影响皮肤加载。
		  let detachEffortCatalog = null
		  try {
		    if (typeof attachEffortCatalog === 'function') detachEffortCatalog = attachEffortCatalog(ctx)
		  } catch { /* 任何目录挂接异常都不能中断皮肤主体启动 */ }

		  // Registration first: the activation effect below must already be able to
		  // resolve one of our ids, or a user who left 550C selected would boot into
		  // stock dark for the one frame before the service caught up.
		  ctx.effect(
		    () => {
		      const disposers = SCHEMES.map((scheme) => {
		        const resolved = resolveScheme(scheme, prefs.uegPalette)
		        return theme.register({
		          id: themeId(scheme),
		          // 亮色主题必须注册成 colorScheme: 'light'，否则 DSH 的暗色变量表会把
		          // 我们没声明的那些 token 全部按暗色填进来。
		          colorScheme: (resolved.tone ?? 'dark') === 'light' ? 'light' : 'dark',
		          tokens: tokensFor(resolved),
		        })
		      })
		      return () => {
		        for (const dispose of disposers) dispose()
		      }
		    },
		    'dsh-550c-skin: theme registration',
		  )

		  /**
		   * Keep the skin selected, against a service that will not remember it.
		   *
		   * DSH's theme preference is a closed union — `light | dark | system` — and
		   * `ThemeRuntime.setTheme` persists only ids that pass that check. Selecting
		   * one of our themes therefore works for the session and is then *rewound*:
		   * `adopt()` fires on every settings-scope update and restores
		   * `this.preference` from the stored document, which turns the skin off again
		   * a moment after it went on.
		   *
		   * So the stored scheme is re-asserted on every `theme/change`, and the
		   * service's `setTheme` is wrapped for one reason: to tell a deliberate user
		   * choice apart from that rewind. A call that arrives from outside this effect
		   * is a user choosing a theme — either one of ours via the Appearance cubes,
		   * or a built-in, which means "stop skinning my UI" and is recorded as such.
		   */
		  ctx.effect(
		    () => {
		      const originalSetTheme = theme.setTheme
		      /** True only while this effect is the caller: the rewind is not a choice. */
		      let reasserting = false
		      /** The built-in the user last chose, so a rewind can be told from a pick. */
		      let builtinPick = null

		      /** The theme id the stored scheme resolves to, or null for skin-off. */
		      const desiredId = () => {
		        const scheme = SCHEMES.find((candidate) => candidate.id === prefs.scheme)
		        return scheme === undefined ? null : themeId(scheme)
		      }

		      theme.setTheme = (id) => {
		        const builtin = isBuiltinPreference(id)
		        builtinPick = builtin ? id : null
		        debug('setTheme called', id, reasserting ? '(by us)' : '(by the app)')
		        if (!reasserting) {
		          const scheme = builtin ? null : schemeOfTheme(id)
		          if (builtin) prefs = prefsWithScheme('off', { builtin: id })
		          else if (scheme !== null) prefs = prefsWithScheme(scheme.id)
		          else return originalSetTheme.call(theme, id)
		          writePrefs(prefs)
		          persist()
		        }
		        return originalSetTheme.call(theme, id)
		      }

		      const reassert = (id) => {
		        reasserting = true
		        try {
		          theme.setTheme(id)
		        } catch (error) {
		          /* unregistered id: the registry was rebuilt around us */
		        } finally {
		          reasserting = false
		        }
		      }

		      /**
		       * Keep the Appearance panel pointed at the stored scheme.
		       *
		       * This is the only thing the theme service is still asked to do, and it is
		       * deliberately *not* what turns the skin on: the scope rewinds third-party
		       * preferences on every update, so treating the service's answer as the
		       * switch would flap the whole skin. Here a rewind costs one `setTheme`
		       * call and nothing visibly moves.
		       */
		      const enforce = () => {
		        const wanted = desiredId()
		        if (wanted === null) return
		        const current = theme.getTheme().preference
		        if (current === wanted) return
		        // A built-in is in force because the user just chose it; that stands,
		        // and the wrapped setTheme has already recorded the skin as off.
		        if (builtinPick !== null && current === builtinPick) {
		          debug('enforce: standing down, user picked', current)
		          return
		        }
		        debug('enforce: re-asserting', wanted, 'over', current)
		        reassert(wanted)
		      }

		      const onThemeChange = () => {
		        debug('theme/change: active =', theme.getTheme().active.id, 'preference =', theme.getTheme().preference)
		        enforce()
		      }

		      themeService = theme
		      // Paint from the stored scheme immediately: waiting for a theme event
		      // would leave the stock palette up until the service round-trips.
		      syncSkin()
		      enforce()
		      const off = ctx.on('theme/change', onThemeChange)

		      // The durable record wins over the localStorage cache once it arrives: on
		      // DSH Desktop the cache is empty on every launch, because the GUI is
		      // served from a fresh loopback port each time.
		      let cancelled = false
		      const adopt = (next) => {
		        if (cancelled) return
		        debug('adopt from host', JSON.stringify(next))
		        prefs = next
		        writePrefs(prefs)
		        syncSkin()
		        republish()
		        enforce()
		      }
		      hydrate(adopt)

		      return () => {
		        cancelled = true
		        off()
		        theme.setTheme = originalSetTheme
		        themeService = null
		      }
		    },
		    'dsh-550c-skin: activation',
		  )

		  // Tearing the plugin down must leave stock DSH behind, whatever state the
		  // user left it in — including the inline tokens, which nothing else retracts.
		  ctx.effect(
		    () => () => {
		      deactivate()
		      if (persistTimer !== null) window.clearTimeout(persistTimer)
		    },
		    'dsh-550c-skin: teardown',
		  )

		  /** The scheme this plugin has stored, whether or not the theme service agrees. */
		  const currentScheme = () => prefs.scheme
		  const onStoredThemeChange = (listener) => ctx.on('theme/change', () => listener(currentScheme()))
		  const activeOnly = (Row) => function ActiveAppearanceRow() {
		    const [current, setCurrent] = React.useState(currentScheme)
		    React.useEffect(() => onStoredThemeChange(setCurrent), [])
		    return current !== 'off' ? React.createElement(Row) : null
		  }
		  const classicPageOnly = (Row, requireActive = false) => function ClassicPageRow() {
		    const page = useLookSubPage()
		    const [current, setCurrent] = React.useState(currentScheme)
		    React.useEffect(() => onStoredThemeChange(setCurrent), [])
		    if (page !== '550c') return null
		    if (requireActive && (current === 'off' || current === 'ueg')) return null
		    return React.createElement(Row)
		  }

		  /**
		   * Record a scheme and make it true.
		   *
		   * The theme service is told as well, so the Appearance panel highlights the
		   * matching entry — but the paint happens here, in the same turn, so the skin
		   * never waits on a service that is about to rewind itself.
		   */
		  const setScheme = (choice) => {
		    const next = choice
		    if (!PREFS_SCHEMA.scheme.allowed.includes(next)) return
		    prefs = prefsWithScheme(next)
		    writePrefs(prefs)
		    persist()
		    // When turning the skin off, switch the theme service BEFORE deactivate()
		    // so deactivate() reads the restored built-in's colorScheme (e.g. light)
		    // instead of the 550C dark theme we are leaving.
		    if (next === 'off') {
		      theme.setTheme(prefs.builtin)
		      syncSkin()
		      return
		    }
		    syncSkin()
		    republish()
		    const scheme = SCHEMES.find((candidate) => candidate.id === next)
		    if (scheme !== undefined) theme.setTheme(themeId(scheme))
		  }

		  /**
		   * 录制 / 调试钩子：按 id 直接切配色。
		   * id 取值：'off' 或 SCHEMES 里的 id。
		   * 宣传片录制要用它把"点设置 → 换主题"的过程拍下来。
		   */
		  window.__dsh550cSetScheme = (id) => setScheme(id)
		  window.__dsh550cSetUegOption = (key, value) => {
		    if (!['uegPalette', 'uegBackdrop', 'uegBrand', 'uegConsole', 'uegSidebar', 'bodyFont'].includes(key)) return
		    const schema = PREFS_SCHEMA[key]
		    if (!schema || !schema.allowed.includes(value)) return
		    prefs = { ...prefs, [key]: value }
		    writePrefs(prefs)
		    persist()
		    if (key === 'uegPalette') {
		      try { window.dispatchEvent(new CustomEvent('dsh550c:ueg-palette-change', { detail: value })) } catch { /* ignore */ }
		      if (live !== null && isUegScheme(live.scheme)) {
		        const rawUeg = SCHEMES.find((candidate) => candidate.id === 'ueg')
		        if (rawUeg !== undefined) {
		          activate(resolveScheme(rawUeg, value))
		          return
		        }
		      }
		      return
		    }
		    // 仅切换 UEG 背景模式或正文等宽时原地同步属性，零闪烁不打断左右工作台实时态势。
		    if (
		      (key === 'uegBackdrop' || key === 'bodyFont') &&
		      live !== null &&
		      isUegScheme(live.scheme) &&
		      !live.suspended &&
		      externalState() !== 'host'
		    ) {
		      applyEffectAttributes(live.scheme)
		      if (key === 'uegBackdrop' && live.ueg && typeof live.ueg.syncBackdrop === 'function') {
		        live.ueg.syncBackdrop(value)
		      }
		      return
		    }
		    republish()
		  }

		  /**
		   * THIS PLUGIN'S OWN PAGE IN THE SETTINGS NAV.
		   *
		   * The rows used to be injected into `settings.general.item`, which is the one
		   * ledger every feature package shares — and the boot animation plugin was
		   * already there with the SAME order triple (26/27/28). Slots with equal orders
		   * tie, a stable sort leaves them in registration order, and the General page
		   * came out as two unrelated plugins alternating row by row:
		   *
		   *   550C 开机动画 · 550C 皮肤 · 开机动画配色 · CRT 气氛 · 版本与更新 · 控制台外观
		   *
		   * Measured on the live panel: 17 rows in General, 6 of them ours, interleaved.
		   * That is what "很乱" was, and no amount of re-ordering the three rows could fix
		   * it — leaving the shared ledger is the fix.
		   *
		   * DSH itself sets the precedent: appearance settings live in their own section
		   * rather than in General. `settings.section` is a public `list` slot and other
		   * third-party plugins already register their own pages through it.
		   *
		   * The child slot is declared here so the boot plugin can move its three rows
		   * under this same page later by injecting into `settings.550c.item`, instead of
		   * both packages fighting over a shared ledger.
		   */

		/**
		 * 参与「550C」设置页的平等选举。
		 *
		 * 协议在 src/page-contract.js（与 dsh-550c-boot 逐字相同）：谁先 claim 谁创建页面，
		 * 后到者只往三个子 slot 里挂自己的行；owner 释放时立刻重新选举。
		 * 皮肤单装时自己就是 owner —— 所以「外观」入口不再依赖 boot。
		 */
		function installPageClaim(ctx) {
		  return dsh550cClaimPage(ctx, {
		    id: 'dsh-550c-skin',
		    order: 30,
		    label: () => '550C',
		    Component: Panel550cSkin,
		  })
		}

		/** skin 登记页面时用的组件：共享页壳 + 皮肤的摘要。 */
		function Panel550cSkin(props) {
		  return React.createElement(
		    Panel550c,
		    Object.assign({}, props, {
		      summary: () => [
		        { label: '皮肤', value: activeSkinLabel() },
		        { label: '版本', value: installedVersion() },
		      ],
		      defaultTab: () => 'look',
		      subscribe: (refresh) => {
		        const obs = new MutationObserver(refresh)
		        obs.observe(document.documentElement, { attributes: true, attributeFilter: [ATTR.skin, ATTR.uegPalette] })
		        return () => obs.disconnect()
		      },
		    }),
		  )
		}

		/** 当前皮肤方案名称，供顶部摘要展示。 */
		function activeSkinLabel() {
		  const scheme = SCHEMES.find((entry) => entry.id === prefs.scheme)
		  if (scheme === undefined) return 'DSH 默认'
		  return scheme.id === 'ueg' ? 'UEG · ' + uegPaletteById(prefs.uegPalette).label : '550C · ' + String(scheme.label)
		}

		/** 已装版本（宿主半边注入；没有就显示未知）。 */
		function installedVersion() {
		  const injected = window[VERSION_GLOBAL]
		  return typeof injected === 'string' && injected !== '' ? injected : '未知'
		}

		/**
		 * The colour-scheme row. Amber is the original author's palette — the default,
		 * and the only one that overrides nothing at all.
		 */

		const settingsRows = [
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-sec-look', order: 10 }, function LookPageBar() {
		      return React.createElement(LookPageSwitchRow, {
		        readTheme: currentScheme,
		        onThemeChange: onStoredThemeChange,
		      })
		    }),
		  ),

		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(
		      ctx,
		      { name: 'settings.550c.item', id: 'skin-550c', order: 11 },
		      classicPageOnly(function ThemeRow() {
		        return React.createElement(SkinRow, {
		          readTheme: currentScheme,
		          onThemeChange: onStoredThemeChange,
		          choose: setScheme,
		        })
		      }, false),
		    ),
		  ),
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(
		      ctx,
		      { name: 'settings.550c.item', id: 'skin-ueg-page', order: 15 },
		      function UegPageSlot() {
		        return React.createElement(UegSkinPage, {
		          readTheme: currentScheme,
		          onThemeChange: onStoredThemeChange,
		          choose: setScheme,
		        })
		      },
		    ),
		  ),

		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-atmosphere', order: 20 }, classicPageOnly(AtmosphereRow, true)),
		  ),
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-panel', order: 21 }, classicPageOnly(PanelRow, true)),
		  ),
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-furniture', order: 22 }, classicPageOnly(FurnitureRow, true)),
		  ),

		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-sec-rightbar', order: 24 }, activeOnly(() =>
		      React.createElement(SectionRow, { title: '右栏' })),
		    ),
		  ),
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-dash', order: 26 }, activeOnly(DashRow)),
		  ),
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-dash-parts', order: 27 }, activeOnly(DashPartsRow)),
		  ),

		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-sec-assist', order: 30 }, activeOnly(() =>
		      React.createElement(SectionRow, { title: '显示与护眼' })),
		    ),
		  ),
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-lightness', order: 32 }, activeOnly(() => React.createElement(LightnessRow, { onThemeChange: (fn) => ctx.on('theme/change', fn) }))),
		  ),
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-eye', order: 34 }, activeOnly(EyeRow)),
		  ),

		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-sec-ver', order: 48 }, () =>
		      React.createElement(SectionRow, { title: '插件管理' }),
		    ),
		  ),
		  /* 「版本」行：已装版本 / 是否有新版 / 一键更新（与 boot 的同一套机制）。 */
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-update', order: 50 }, VersionRow),
		  ),
		]

		const releasePage = installPageClaim(ctx)

		// 卸载：先释放行与页面（owner 释放后协调器立刻重新选举），再拆皮肤自己的东西。
		ctx.effect(
		  () => () => {
		    if (typeof detachEffortCatalog === 'function') detachEffortCatalog()
		    for (const dispose of settingsRows) {
		      if (typeof dispose === 'function') dispose()
		    }
		    releasePage()
		  },
		  'dsh-550c-skin: settings teardown',
		)
		}

		exports.name = 'skin-550c'
		exports.inject = ['theme', 'slots']
		exports.apply = apply
		//#endregion
		return module.exports;
	}
});
