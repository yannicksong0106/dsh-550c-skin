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
		    text: '#c0c0c0',
		    secondary: '#9a9a9a',
		    textDim: '#7a7a7a',
		    textFaint: '#3d3d3d',
		    red: '#ff5a5a',
		    redBright: '#ff8f8f',
		    green: '#dcdcdc',
		    cyan: '#d0d0d0',
		    // P4 is a MONOCHROME phosphor: one emission line, white. A signal tear on
		    // this tube is a LUMINANCE tear — bright, mid, dark — and has no hue to
		    // separate into. Handing it the chromatic triple below produced a red fringe
		    // on a grey screen, which is not this machine malfunctioning; it is a
		    // different machine leaking in. Reported, exactly, as "为什么是红色的呢".
		    glitch: ['#ffffff', '#8a8a8a', '#4a4a4a'],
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
		    text: '#c8d4e2',
		    secondary: '#94a3b8',
		    textDim: '#5f6d80',
		    textFaint: '#333d4d',
		    red: '#f0654a',
		    redBright: '#ff8a6a',
		    green: '#7fd18a',
		    cyan: '#4fd1c5',
		    // Amber is a chromatic phosphor, so its tear separates into the colours this
		    // machine already uses: its own two ambers plus the cool cyan the state
		    // palette carries. No raw red — that reads as an error state rather than a
		    // signal fault.
		    glitch: ['#ffc043', '#e8a020', '#4fd1c5'],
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
		    text: '#8fe0a4',
		    secondary: '#6fbc84',
		    textDim: '#4e8a5e',
		    textFaint: '#27452f',
		    red: '#ff7043',
		    redBright: '#ffa07a',
		    green: '#a6ffbb',
		    cyan: '#7fe0d0',
		    // P1 green, torn into its own three emissions: bright green, the accent, and
		    // the cooler green-cyan it already uses for state.
		    glitch: ['#a6ffbb', '#4ad46a', '#7fe0d0'],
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
		    text: '#8fd4e2',
		    secondary: '#6aaec0',
		    textDim: '#4d8291',
		    textFaint: '#26454e',
		    red: '#ff5c7a',
		    redBright: '#ff8fa3',
		    green: '#7ff0d0',
		    cyan: '#a6f0ff',
		    glitch: ['#a6f0ff', '#3fc8dc', '#7ff0d0'],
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
		    red: '#b3261e',
		    redBright: '#d1443a',
		    green: '#1f6b3a',
		    cyan: '#17605e',
		    glitch: ['#1c1b19', '#6e6a5e', '#b9b2a2'],
		  },
		]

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
		  const { accent, accentBright, accentDim, bg, bgPanel, bgWin, sidebar, text, secondary, textDim, textFaint, red, redBright, green, cyan } = scheme
		  const black = '#000000'
		  /** A raised surface: a step up from `bgWin`, tinted with the accent. */
		  const surface = mix(bgWin, accent, 0.07)
		  /** The "chrome" fill the splash uses for its fake window title bars. */
		  const chrome = mix(bgPanel, accent, 0.1)

		  return {
		    /* ── surfaces ─────────────────────────────────────────────────────── */
		    '--dsw-alias-bg-base': bg,
		    '--dsw-alias-bg-layer-1': bgPanel,
		    '--dsw-alias-bg-layer-2': bgWin,
		    '--dsw-alias-bg-layer-3': surface,
		    '--dsw-alias-bg-overlay': chrome,
		    '--dsw-alias-bg-module-platform': surface,
		    '--dsw-alias-bg-multi-select': mix(bgPanel, accent, 0.05),
		    '--dsw-alias-bg-skeleton': alpha(accent, 0.08),
		    '--dsw-alias-bg-mask-1': alpha(black, 0.62),
		    '--dsw-alias-bg-mask-2': alpha(black, 0.3),
		    '--dsw-alias-bg-mask-3': alpha(black, 0.52),
		    '--dsw-alias-bg-mask-drop': alpha(mix(bg, black, 0.4), 0.72),
		    '--dsw-alias-bg-mask-photo': alpha(black, 0.88),
		    '--dsw-specific-sidebar-fill': sidebar,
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
		    '--dsw-alias-tooltip-bg': chrome,
		    '--dsw-alias-markdown-code-block': mix(bg, black, 0.35),
		    '--dsw-alias-markdown-code-block-banner': chrome,
		    '--dsw-alias-markdown-code-segment-selected': surface,
		    '--dsw-alias-markdown-code-segment-unselected': mix(bg, black, 0.35),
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
		    '--dsw-alias-label-caption': mix(textDim, textFaint, 0.35),
		    '--dsw-alias-label-dimmed': textFaint,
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
		    '--dsw-alias-border-inverted': alpha(accent, 0.05),
		    '--dsw-alias-border-inverted2': alpha(accent, 0.08),

		    /* ── scrollbars: character-cell rails, not grey pills ─────────────── */
		    '--dsw-alias-scrollbar-bg-l1': alpha(accent, 0.22),
		    '--dsw-alias-scrollbar-bg-l2': alpha(accent, 0.34),
		    '--dsw-alias-scrollbar-hover-l1': alpha(accent, 0.42),
		    '--dsw-alias-scrollbar-hover-l2': alpha(accent, 0.55),

		    /* ── state: the splash's own red/green, so both halves agree ──────── */
		    '--dsw-alias-state-error-primary': red,
		    '--dsw-alias-state-error-secondary': redBright,
		    '--dsw-alias-state-success-primary': green,
		    '--dsw-alias-state-success-secondary': mix(green, text, 0.35),
		    '--dsw-alias-state-success-tertiary': mix(bg, green, 0.14),
		    '--dsw-alias-state-warn-primary': accent,
		    '--dsw-alias-state-warn-secondary': accentBright,
		    '--dsw-alias-state-warn-tertiary': mix(bg, accent, 0.14),
		    '--dsw-alias-state-warn-label': accentBright,
		    '--dsw-alias-state-business-primary': accent,
		    '--dsw-alias-state-business-tertiary': mix(bg, accent, 0.16),
		    '--dsw-alias-state-idle-primary': textDim,

		    /* ── syntax highlighting ──────────────────────────────────────────── */
		    '--shiki-background': mix(bg, black, 0.35),
		    '--shiki-foreground': text,
		    '--shiki-token-comment': textDim,
		    '--shiki-token-constant': accentBright,
		    '--shiki-token-function': cyan,
		    '--shiki-token-keyword': accent,
		    '--shiki-token-link': accentBright,
		    '--shiki-token-parameter': mix(accent, red, 0.35),
		    '--shiki-token-punctuation': mix(textDim, text, 0.3),
		    '--shiki-token-string': green,
		    '--shiki-token-string-expression': mix(green, text, 0.3),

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

		/**
		 * The design tokens the skin's own stylesheet consumes.
		 *
		 * These are NOT `--dsw-*`: nothing in the app reads them, they exist so the
		 * skin's CSS never repeats a literal and so switching scheme re-tints the CRT
		 * furniture (scanlines, glow, HUD) along with the UI. Written as inline
		 * properties on `<html>` by the client half.
		 *
		 * @param {Scheme} scheme - the active scheme.
		 * @returns {Record<string, string>} property name → value.
		 */
		function skinTokensFor(scheme) {
		  const { accent, accentBright, accentDim, bg, bgPanel, bgWin, sidebar, text, textDim, textFaint, red, green, cyan, glitch } = scheme
		  const light = scheme.tone === 'light'
		  // 亮色下不再"发光"：辉光改成无，暗角与扫描线由客户端按 tone 调低。
		  const glow = light ? '30,26,20' : rgbTriple(accent)
		  /** The signal-tear triple; falls back to the accent's own family. */
		  const tear = Array.isArray(glitch) && glitch.length === 3 ? glitch : [accentBright, accent, textDim]
		  return {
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
		    '--c-mono': '"Cascadia Mono",Consolas,"NSimSun","新宋体","Microsoft YaHei UI",monospace',
		  }
		}
		//#endregion

		//#region part 2
		/** src/skin.css, inlined: the style half of the skin. */
		const SKIN_CSS = "/* ═══════════════════════════════════════════════════════════════════════════\n   550C · DSH skin — the style layer\n\n   Everything here is scoped to `html[data-550c]`, which the client half sets\n   only while this plugin's skin is switched on; switching it off in 设置 → 通用\n   removes the whole layer and cannot leave anything behind.\n\n   THE ONE RULE THIS FILE FOLLOWS\n\n   It changes how DSH looks, never where anything is. No padding, margin, size,\n   display, flex or offset is set on any of the app's own elements, so the shell\n   composes exactly as DSH composed it and every control keeps the hit target\n   and the geometry its authors designed. What changes is colour (the `--dsw-*`\n   ladder is written by the client half out of src/palettes.js), type, rules,\n   corners, glow, and a set of absolutely-positioned decorations.\n\n   Decorations are the one place geometry is touched at all: they are\n   `position:absolute` pseudo-elements with `pointer-events:none`, which paint\n   inside a box without contributing to layout. `position:relative` is set only\n   where one needs an anchor, and never with an offset, so nothing moves.\n\n   Class selectors use the CSS-module LOCAL name via `[class*=\"_name\"]`: the\n   hash in front of it (`pI_x6G_frame`, `hHd-Xa_root`) changes between DSH\n   builds, the local name does not. Names generic enough to collide across\n   modules (`_root`, `_row`, `_title`) are not used bare.\n   ═══════════════════════════════════════════════════════════════════════════ */\n\n/* ── 1. TYPE ─────────────────────────────────────────────────────────────── */\n\n/* The splash's Windows fixed-pitch pair: Cascadia Mono for Latin, NSimSun for\n   CJK — fixed-pitch per glyph, which is what makes mixed text line up. The\n   opt-out exists because a fully monospaced UI is a strong opinion.\n   Font sizes are deliberately NOT touched: changing them would reflow DSH's\n   own layout, and this layer does not do that. */\nhtml[data-550c]:not([data-550c-mono='off']) {\n  --dsw-font-family: var(--c-mono);\n  --ds-font-family-code: var(--c-mono);\n}\n\nhtml[data-550c] {\n  -webkit-font-smoothing: antialiased;\n}\n\nhtml[data-550c] ::selection {\n  background: rgba(var(--c-glow-rgb), 0.28);\n  color: var(--c-text);\n}\n\n/* DSH's own small labels — section headers, scope triggers, panel seats — take\n   the tracked uppercase treatment the splash uses for machine labels. */\nhtml[data-550c] :where([class*='_sectionLabel'], [class*='_seatLabel'], [class*='_triggerLabel'], [class*='_sectionHeader']) {\n  letter-spacing: 0.1em;\n}\n\n/* A leading tick on section headers, drawn as a decoration. */\nhtml[data-550c] :where([class*='_sectionLabel'])::before {\n  content: '▚ ';\n  color: var(--c-amber-d);\n}\n\n/* ── 2. SURFACES ─────────────────────────────────────────────────────────── */\n\n/* NOTHING HERE RESHAPES A BOX, AND NOTHING HERE DRAWS ONE.\n\n   Two earlier passes did, and both were wrong in the same way — they piled\n   decoration onto the app instead of recolouring it:\n\n   1. A global `border-radius: 2px` squared off every control. DSH's own design\n      is soft and round; forcing its corners square made the skin look like a\n      different program bolted on, and it is what \"板正\" actually was.\n   2. Every card, bubble, popover, menu, tooltip, toast and dialog got a 1px\n      phosphor ring AND eight one-pixel corner brackets. On a page like the\n      agent-preset list that is dozens of hard rectangles and hundreds of\n      bracket segments — a lot of ink saying nothing. A machine console is\n      allowed to be beautiful, but not by accumulation.\n\n   So the app keeps its own radii, and raised surfaces are separated by TONE\n   alone. The faint ring that used to sit here was still drawing a rectangle\n   around every card, and a rectangle is a box however thin you make it — the\n   surface ladder already steps `bgBase` → `bgPanel` → `bgWin`, which is how the\n   splash separates its own panes. Nothing is added, so each surface keeps\n   whatever elevation the app already gave it. */\n\n/* ── 3. CONTROLS ─────────────────────────────────────────────────────────── */\n\n/* Primary actions glow instead of casting: the accent fill plus the splash's own\n   button bloom. */\nhtml[data-550c] :where([class*='_primary']) {\n  box-shadow: 0 0 14px rgba(var(--c-glow-rgb), 0.22);\n}\n\nhtml[data-550c] :where(button, [role='button']):hover {\n  box-shadow: 0 0 12px rgba(var(--c-glow-rgb), 0.18);\n}\n\n/* Focus is a phosphor ring, not a browser outline. `outline` is used rather than\n   a border so focus never changes a box's size. */\nhtml[data-550c] :focus-visible {\n  outline: 1px solid var(--c-amber);\n  outline-offset: 1px;\n  box-shadow: 0 0 12px rgba(var(--c-glow-rgb), 0.35);\n}\n\n/* The new-session button is the console's power switch: the accent on its face,\n   not a ring drawn round it. */\nhtml[data-550c] :where([class*='_newSession']) {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n}\n\n/* Selected rows carry the accent rule the splash puts on an active window title.\n   An inset shadow, so the row keeps its box. */\nhtml[data-550c] :where([class*='_sessionRow'], [class*='_projectRow'], [class*='_folder'])[class*='_selected'],\nhtml[data-550c] :where([class*='_folderActive']) {\n  box-shadow: inset 2px 0 0 0 var(--c-amber);\n}\n\n/* ── 4. THE COMPOSER ─────────────────────────────────────────────────────── */\n\n/* The composer is a POOL OF LIGHT, not a panel.\n\n   It used to be a filled rounded rectangle, and that is why it still read as a\n   box even with its border removed: a flat fill of `bgWin` on a darker page IS a\n   rectangle, however soft its corners. So there is no fill at all — only a soft\n   radial bloom that fades out before it reaches an edge, which leaves nothing\n   for the eye to trace. The input text sits on the page's own ground, where it\n   has all the contrast it needs. */\nhtml[data-550c] [data-composer-card] {\n  background: radial-gradient(105% 165% at 50% 46%, rgba(var(--c-glow-rgb), 0.07), transparent 72%);\n  box-shadow: none;\n}\n\n/* The composer's own copy follows the same 等宽 switch as everything else.\n   It is gated deliberately rather than always-on: the workspace seat sizes\n   itself against the composer's text metrics, so a font swap here narrows that\n   seat by two pixels. With the switch off the skin's geometry is byte-identical\n   to stock DSH; with it on, the only difference left anywhere is text metrics,\n   which is what choosing a different typeface means. */\nhtml[data-550c]:not([data-550c-mono='off']) [data-composer-input] {\n  font-family: var(--c-mono);\n}\n\nhtml[data-550c] [data-composer-card] {\n  caret-color: var(--c-amber);\n}\n\n/* A block cursor parked at the end of an EMPTY composer — the one place a caret\n   glyph is stable, because an empty editor has one line and no flow to disturb.\n   The real caret still works; it just also blinks in phosphor.\n\n   layout-exempt: this is the single decoration in the whole layer that sits IN\n   TEXT FLOW rather than out of it. It has to be inline-block with a width to be\n   visible at all, so unlike every other rule here it does occupy space — the\n   width of one glyph plus 3px, after the placeholder's last character. That is\n   bounded and invisible in practice (the composer is hundreds of pixels wider\n   than its placeholder), but it is a real exception, so it is marked and\n   counted by test/layout-contract.test.mjs rather than hidden. Verified by\n   tools/scenarios/rects.js, which measures the placeholder's box for exactly\n   this reason. */\nhtml[data-550c] [data-composer-input] :where([class*='_placeholder'])::after,\nhtml[data-550c] [data-composer-placeholder]::after {\n  content: '';\n  display: inline-block;\n  width: 0.55em;\n  height: 1.05em;\n  margin-left: 3px;\n  vertical-align: -0.18em;\n  background: var(--c-amber);\n  opacity: 0.75;\n  animation: c-blink 1.06s steps(1) infinite;\n}\n\nhtml[data-550c]:not([data-550c-mono='off']) [data-composer-card] :where([class*='_trigger'], [class*='_triggerLabel'], [class*='_modes']) {\n  font-family: var(--c-mono);\n  letter-spacing: 0.04em;\n}\n\n/* ── 5. TRANSCRIPT, MARKDOWN, CODE ───────────────────────────────────────── */\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) :where(h1, h2, h3) {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n  letter-spacing: 0.02em;\n}\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) h2::before {\n  content: '▸ ';\n  color: var(--c-amber-d);\n}\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) a {\n  color: var(--c-amber-b);\n  text-decoration-color: var(--c-amber-d);\n  text-underline-offset: 2px;\n}\n\n/* Code keeps the app's own shape and separation; it is recoloured, not framed.\n   The ring that used to be drawn round every `pre` is the same accumulation the\n   surfaces section now avoids — a code block is already a different surface. */\nhtml[data-550c] :where(pre, [class*='_shiki']) {\n  background-color: var(--c-bg-panel);\n}\n\nhtml[data-550c] :where([class*='_markdown'], article) :where(th, td) {\n  border-color: rgba(var(--c-glow-rgb), 0.24);\n}\n\nhtml[data-550c] :where([class*='_markdown'], article) th {\n  color: var(--c-amber);\n  letter-spacing: 0.06em;\n}\n\n/* Blockquotes keep whatever border the app gave them and are only recoloured —\n   widening a border would reflow the quote's text. The accent strip is drawn as\n   an inset shadow so it reads as the splash's note strip either way. */\nhtml[data-550c] :where([class*='_markdown'], article) blockquote {\n  border-left-color: var(--c-amber-d);\n  background: rgba(var(--c-glow-rgb), 0.05);\n  box-shadow: inset 2px 0 0 0 var(--c-amber-d);\n}\n\n/* ── 6. RUNNING WORK AS CHARACTER CELLS ──────────────────────────────────── */\n\n/* A tool call that is still running gets the splash's cell bar as an advancing\n   underline, rather than a smooth web progress bar. Decorated, not resized. */\nhtml[data-550c] :where([data-state='running'], [data-running], [class*='_running']) {\n  position: relative;\n}\n\nhtml[data-550c] :where([data-state='running'], [data-running], [class*='_running'])::after {\n  content: '';\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: 3px;\n  pointer-events: none;\n  background-image: repeating-linear-gradient(90deg, var(--c-amber) 0 4px, transparent 4px 7px);\n  opacity: 0.5;\n  animation: c-cells 1.2s linear infinite;\n}\n\n@keyframes c-cells {\n  from {\n    background-position-x: 0;\n  }\n  to {\n    background-position-x: 7px;\n  }\n}\n\n/* ── THE RUNNING STATUS: DELIBERATELY NO RULE ────────────────────────────── */\n\n/* `深度求索中，用时 41秒` is the app's own line, drawn while a turn is running.\n   It reads as a console readout because its COLOUR comes from the scheme — see\n   `--dsw-alias-label-deep-diving` in `src/palettes.js`. `.EvIC1a_running` sets\n   `color` from that token and rebinds the shared text shimmer to\n   `--dsw-alias-label-deep-diving-shimmer`, so owning the pair is the whole\n   treatment and the app supplies the sweep.\n\n   AN EARLIER PASS PAINTED OVER IT AND MADE IT WORSE. It set\n   `background-clip: text` with a gradient built from `--c-text-dim`, and\n   `color: transparent` to let the gradient show. That replaced a phosphor-coloured\n   line with a *grey* one that only brightened where the band passed — reported,\n   exactly, as \"深度求索太没辨识度了\". It also fought the app's own shimmer with a\n   second, differently-timed one. Tokens, not paint: the line was never the\n   problem, its colour was.\n\n   Nothing is added and nothing is resized, so the contract holds either way —\n   but the reason to prefer the token is that it is one value instead of a\n   gradient, a keyframe, a clip and a transparent-colour trick. */\n\n/* ── ELEVATED SURFACES ARE PANELS, NOT GLASS ─────────────────────────────── */\n\n/* DSH's menus and hover cards are translucent by design: they paint\n   `--dsw-menu-surface-fill` and then blur and saturate whatever sits behind them\n   (`blur(40px) saturate(150%)`). Over a console that reads as frosted plastic —\n   the milkiness is the blur pulling the page's colours up through the panel.\n\n   The fill itself is now the scheme's panel material, nearly opaque (see\n   `--dsw-menu-surface-fill` in `src/palettes.js`), which already leaves the\n   filter nothing to show. Turning it off as well is the honest statement of the\n   intent, and it is the cheaper frame: a full-screen backdrop filter is real work\n   on every open.\n\n   Declared on `body`, not on `html`, and for the same reason the ladder is:\n   DSH defines this token on `body`, and a custom property set on an ancestor is\n   shadowed by the descendant's own declaration. `html[data-550c] body` outranks\n   it; `html[data-550c]` alone would not. */\nhtml[data-550c] body {\n  --dsw-menu-backdrop-filter: none;\n}\n\n/* ── 7. SCROLLBARS AS RAILS ──────────────────────────────────────────────── */\n\n/* Appearance only. The scrollbar's THICKNESS is a layout property: the app's\n   scroll bodies are `overflow:auto`, so a wider scrollbar narrows their content\n   box and shifts everything inside by the difference. An earlier draft set\n   `width:10px` here and moved the composer cluster by two pixels — caught by\n   tools/scenarios/rects.js. Colour, corner and thumb inset are free; size is\n   not, so the platform's own width is left alone. */\nhtml[data-550c] ::-webkit-scrollbar-track {\n  background: rgba(var(--c-glow-rgb), 0.05);\n}\n\nhtml[data-550c] ::-webkit-scrollbar-thumb {\n  border-radius: 0;\n  background-clip: padding-box;\n}\n\nhtml[data-550c] ::-webkit-scrollbar-corner {\n  background: transparent;\n}\n\nhtml[data-550c] {\n  scrollbar-color: var(--dsw-alias-scrollbar-bg-l1) transparent;\n}\n\n/* ── 8. ATMOSPHERE ───────────────────────────────────────────────────────── */\n\n/* One overlay carries every atmospheric effect, so they switch as a unit and can\n   never intercept a click. It sits above the app (2147480000) but below the boot\n   splash (2147482000), so a splash playing over a skinned UI stays clean. */\nhtml[data-550c] .c-crt,\nhtml[data-550c] .c-crt * {\n  pointer-events: none !important;\n  /* The darwin base sheet turns direct body children into no-drag regions;\n     `initial` takes this overlay out of that computation rather than turning\n     the whole top of the window into a drag handle. */\n  -webkit-app-region: initial !important;\n}\n\nhtml[data-550c] .c-crt {\n  position: fixed;\n  inset: 0;\n  z-index: 2147480000;\n  overflow: hidden;\n}\n\n/* The same darwin exemption as .c-crt above, for the layers added later.\n   Issue #3: on macOS the window could not be dragged while the skin was on —\n   `html[data-platform=darwin] body > :not(#root)` turns every direct body child\n   into a no-drag rectangle, and these three cover the whole viewport, so they\n   subtract the entire window from the draggable area. `initial` computes to\n   `none`, which takes the layer out of that computation instead of punching a\n   no-drag hole through the whole window. */\nhtml[data-550c] .c-grid,\nhtml[data-550c] .c-eye,\nhtml[data-550c] .c-lift {\n  -webkit-app-region: initial !important;\n}\n\n/* Scanlines: a 3px period at very low alpha. The alpha is load-bearing —\n   anything above ~0.2 turns 12px CJK into mush. */\nhtml[data-550c] .c-crt .c-scan {\n  position: absolute;\n  inset: 0;\n  background: repeating-linear-gradient(180deg, rgba(0, 0, 0, 0.32) 0 1px, rgba(0, 0, 0, 0) 1px 3px);\n  opacity: var(--c-scan-strength, 0.5);\n}\n\n/* The rolling refresh band a CRT shows: one soft bright bar, very slow. */\nhtml[data-550c] .c-crt .c-roll {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 0;\n  height: 28vh;\n  /* 【性能】原来动画 top（每帧布局 + 重绘整条 28vh 的渐变）。\n     改成 transform，交给合成层；will-change 让它只提升一次。 */\n  will-change: transform;\n  background: linear-gradient(\n    180deg,\n    rgba(var(--c-glow-rgb), 0) 0%,\n    rgba(var(--c-glow-rgb), 0.035) 50%,\n    rgba(var(--c-glow-rgb), 0) 100%\n  );\n  animation: c-roll 9s linear infinite;\n}\n\n@keyframes c-roll {\n  from {\n    transform: translateY(-30vh);\n  }\n  to {\n    transform: translateY(100vh);\n  }\n}\n\n/* Vignette: the tube's corner falloff. */\nhtml[data-550c] .c-crt .c-vig {\n  position: absolute;\n  inset: 0;\n  background: radial-gradient(ellipse 78% 78% at 50% 50%, rgba(0, 0, 0, 0) 55%, rgba(0, 0, 0, 0.42) 100%);\n  opacity: var(--c-vig-strength, 0.7);\n}\n\n/* A barely-there global flicker. Stepped, not smooth: a smooth sine reads as a\n   rendering bug, a stepped one reads as a phosphor. */\nhtml[data-550c] .c-crt .c-flicker {\n  position: absolute;\n  inset: 0;\n  background: rgba(var(--c-glow-rgb), 0.012);\n  animation: c-flick 4.7s steps(1) infinite;\n}\n\n@keyframes c-flick {\n  0%,\n  96% {\n    opacity: 0;\n  }\n  96.5% {\n    opacity: 1;\n  }\n  97% {\n    opacity: 0;\n  }\n  98.2% {\n    opacity: 1;\n  }\n  98.6% {\n    opacity: 0;\n  }\n  100% {\n    opacity: 0;\n  }\n}\n\n/* The bloom: a soft accent wash from the top of the tube, which is what makes\n   the palette feel emissive rather than merely dark. */\nhtml[data-550c] .c-crt .c-bloom {\n  position: absolute;\n  inset: 0;\n  background: radial-gradient(ellipse 60% 40% at 50% 0%, rgba(var(--c-glow-rgb), 0.06), rgba(var(--c-glow-rgb), 0) 70%);\n}\n\n/* The prompt cursor: a blinking block at the end of the transcript, which is\n   where the splash's log ends too. */\nhtml[data-550c] .c-cursor::after {\n  content: '';\n  display: inline-block;\n  width: 0.62em;\n  height: 1em;\n  margin-left: 2px;\n  vertical-align: -0.16em;\n  background: var(--c-amber);\n  box-shadow: 0 0 7px rgba(var(--c-glow-rgb), 0.6);\n  animation: c-blink 1.06s steps(1) infinite;\n}\n\n/* The ● REC beat, for the session activity dot the sidebar already draws. */\nhtml[data-550c] .c-rec > s {\n  animation: c-blink 1.06s steps(1) infinite;\n}\n\n@keyframes c-blink {\n  0%,\n  50% {\n    opacity: 1;\n  }\n  50.01%,\n  100% {\n    opacity: 0.12;\n  }\n}\n\n/* ── 9. EFFECT SWITCHES ──────────────────────────────────────────────────── */\n\nhtml[data-550c][data-550c-scan='off'] .c-crt .c-scan,\nhtml[data-550c][data-550c-scan='off'] .c-crt .c-roll,\nhtml[data-550c][data-550c-scan='off'] .c-crt .c-flicker,\nhtml[data-550c][data-550c-vig='off'] .c-crt .c-vig,\nhtml[data-550c][data-550c-vig='off'] .c-crt .c-bloom {\n  display: none;\n}\n\n/* ── 10. THE DIALOG BOX, REBUILT AS A CONSOLE ────────────────────────────── */\n\n/* THE ONE AUTHORISED LAYOUT EXCEPTION.\n\n   Everything else in this sheet is forbidden from changing DSH's geometry, and\n   test/layout-contract.test.mjs enforces that. The dialog box is deliberately\n   different: this pass gives it a header band (the animated mark and the rate\n   meter, top left), a terminal input, and a control row where the compute-load\n   rheostat abuts the model selector. The composer card therefore gets taller,\n   and the geometry check knows it — it asserts that nothing OUTSIDE the composer\n   moves, and reports the composer region separately instead of pretending it is\n   fixed.\n\n   THE STYLE, AND WHAT IT IS NOT\n\n   An earlier pass drew this like a dot-matrix terminal: `█`/`·` text, 1px\n   right-angled brackets, character-cell bars. It read as a 1980s compiler and\n   clashed with DSH, whose surfaces are soft, rounded and quiet.\n\n   So the rule for everything below is LIGHT, NOT LINES. Where the old pass put a\n   border it now puts a gradient or a glow; where it put square corners it puts\n   the app's own radii; where it put a row of characters it puts a rail with a\n   luminous fill. The console still reads as a machine — but as a machine that\n   belongs to this application. */\n\nhtml[data-550c] .c-console-head {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  box-sizing: border-box;\n  padding: 0 6px 9px;\n  font-family: var(--c-mono);\n  font-size: 10px;\n  line-height: 1;\n  letter-spacing: 0.16em;\n  text-transform: uppercase;\n  color: var(--c-text-dim);\n  user-select: none;\n}\n\n/* The mark is NOT framed, and it is not text. It is a grid of cells whose empty\n   positions are invisible, so the logotype reads as lettering rather than as a\n   dot matrix — the difference between depicting a machine and emulating its\n   display hardware. */\nhtml[data-550c] .c-mark {\n  --cell: 3px;\n  display: grid;\n  grid-template-columns: repeat(var(--cols), var(--cell));\n  gap: 1px;\n  flex: none;\n  /* 【性能】这里原来挂着 c-mark-breathe（对容器做 filter 动画）。\n     filter 每帧都要重绘整块 95 格的点阵，实测占皮肤总 CPU 的三分之二。\n     呼吸感由每个格子的 c-mark-shimmer 提供，容器不再单独动画。 */\n}\n\nhtml[data-550c] .c-cell {\n  width: var(--cell);\n  height: var(--cell);\n  border-radius: 0.5px;\n  background: transparent;\n}\n\n/* Only lit cells are drawn. `data-lit` is set by the boot sequence, one cell at\n   a time, so the mark writes itself out and then stays. */\nhtml[data-550c] .c-cell[data-lit='1'] {\n  background: var(--c-amber);\n  box-shadow: 0 0 4px rgba(var(--c-glow-rgb), 0.7);\n  /* The phase is per COLUMN, so the light travels across the mark as a wave\n     instead of the whole thing blinking. This is what makes it dynamic. */\n  animation: c-mark-shimmer 2.6s ease-in-out infinite;\n  animation-delay: calc(var(--col) * 65ms);\n}\n\n@keyframes c-mark-shimmer {\n  0%,\n  100% {\n    opacity: 0.45;\n  }\n  50% {\n    opacity: 1;\n  }\n}\n\n/* ── THE MARK WHILE THE AGENT IS WORKING ─────────────────────────────────── */\n\n/* The logo loads. There is no separate spinner and no progress box: the mark\n   itself enters a loading state, which is the only honest way to show \"this\n   machine is working\" on a console whose identity IS this mark.\n\n   The sweep runs in READING order (`--seq`, not `--col`), so the light travels\n   the way the logotype was written — which reads as the logo being written out\n   again, on a loop. A wave across the columns would only look like the idle\n   shimmer moving faster, which is why the two use different phases.\n\n   Negative delays so the loop is already in flight on the first frame; and the\n   cells go dark at the tail rather than merely dimming, so the sweep has a head\n   and a tail and the direction is unmistakable. */\nhtml[data-550c] .c-console-head[data-550c-working] .c-cell[data-lit='1'] {\n  animation: c-mark-rewrite 1.35s linear infinite;\n  animation-delay: calc(var(--seq) * -22ms);\n}\n\n@keyframes c-mark-rewrite {\n  0% {\n    opacity: 1;\n    box-shadow: 0 0 11px rgba(var(--c-glow-rgb), 1);\n  }\n  45% {\n    opacity: 0.5;\n    box-shadow: 0 0 4px rgba(var(--c-glow-rgb), 0.4);\n  }\n  70%,\n  100% {\n    opacity: 0.14;\n    box-shadow: none;\n  }\n}\n\n/* The readout turns with it, so the working state is legible as text and not only\n   as movement. */\nhtml[data-550c] .c-console-head[data-550c-working] .c-console-state {\n  color: var(--c-amber-b);\n  text-shadow: 0 0 9px currentColor;\n}\n\n/* The breathing glow stops while working: it belongs to the resting state, and\n   two rhythms at once would muddy the sweep. */\nhtml[data-550c] .c-console-head[data-550c-working] .c-mark {\n  animation: none;\n}\n\n/* ── the rate meter, in the header right after the mark ──────────────────── */\n\n/* A RATE gauge, not a progress bar: it shows how fast the machine is writing at\n   this moment, and falls back to nothing when output stops. A hairline rail with\n   a luminous fill, and it takes the header's spare width — a meter too short to\n   separate a quiet answer from a fast one is not a meter. */\nhtml[data-550c] .c-tps {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex: 1 1 auto;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-tps-rail {\n  position: relative;\n  flex: 1 1 auto;\n  min-width: 0;\n  height: 5px;\n  border-radius: 999px;\n  /* An inset well rather than a flat line: the rail has to read as a channel the\n     light travels along, or the meter looks like a rule on the page. */\n  background: rgba(var(--c-glow-rgb), 0.1);\n  box-shadow: inset 0 0 0 1px rgba(var(--c-glow-rgb), 0.13);\n  overflow: hidden;\n}\n\n/* A slow highlight that travels the empty rail while nothing is being written.\n   A gauge sitting at zero should still look powered — and this is the same\n   travelling light as the mark's shimmer, so the two read as one instrument. */\nhtml[data-550c] .c-tps-rail::after {\n  content: '';\n  position: absolute;\n  inset: 0;\n  border-radius: 999px;\n  background: linear-gradient(90deg, transparent, rgba(var(--c-glow-rgb), 0.5), transparent);\n  background-size: 34% 100%;\n  background-repeat: no-repeat;\n  animation: c-tps-scan 3.4s ease-in-out infinite;\n  transition: opacity 0.4s linear;\n}\n\n/* Once there is real output the scan gets out of the way: the fill is the\n   reading, and a second moving light would compete with it. */\nhtml[data-550c] .c-tps[data-550c-level='busy'] .c-tps-rail::after,\nhtml[data-550c] .c-tps[data-550c-level='hot'] .c-tps-rail::after {\n  opacity: 0;\n}\n\n@keyframes c-tps-scan {\n  0% {\n    background-position: -40% 0;\n  }\n  100% {\n    background-position: 140% 0;\n  }\n}\n\nhtml[data-550c] .c-tps-fill {\n  position: relative;\n  z-index: 1;\n  width: 0;\n  height: 100%;\n  border-radius: 999px;\n  background: linear-gradient(90deg, rgba(var(--c-glow-rgb), 0.5), var(--c-amber));\n  /* A short ease, not a linear snap: the reading should settle, not twitch. */\n  transition: width 0.28s ease-out, background 0.3s linear;\n}\n\nhtml[data-550c] .c-tps-value {\n  flex: none;\n  min-width: 6ch;\n  color: var(--c-text-faint);\n  font-variant-numeric: tabular-nums;\n  text-align: right;\n  transition: color 0.3s linear;\n}\n\nhtml[data-550c] .c-tps-unit {\n  flex: none;\n  color: var(--c-text-faint);\n  letter-spacing: 0.1em;\n}\n\n/* The pressure ladder: quiet → busy → hot. Colour carries the meaning. */\nhtml[data-550c] .c-tps[data-550c-level='busy'] .c-tps-fill {\n  background: linear-gradient(90deg, rgba(var(--c-glow-rgb), 0.55), var(--c-amber), var(--c-amber-b));\n}\n\nhtml[data-550c] .c-tps[data-550c-level='busy'] .c-tps-value {\n  color: var(--c-amber);\n}\n\nhtml[data-550c] .c-tps[data-550c-level='hot'] .c-tps-fill {\n  background: linear-gradient(90deg, var(--c-amber), var(--c-amber-b), var(--c-amber-b));\n  box-shadow: 0 0 10px rgba(var(--c-glow-rgb), 0.8);\n}\n\nhtml[data-550c] .c-tps[data-550c-level='hot'] .c-tps-value {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n}\n\nhtml[data-550c] .c-console-session {\n  flex: none;\n  color: var(--c-text-faint);\n  font-variant-numeric: tabular-nums;\n  opacity: 0.75;\n}\n\nhtml[data-550c] .c-console-state {\n  flex: none;\n  color: var(--c-amber-b);\n  letter-spacing: 0.24em;\n  text-shadow: var(--c-glow-text);\n}\n\n/* ── the compute-load rheostat, laid out in the control row's middle ─────── */\n\n/* ALWAYS ON SCREEN, ALWAYS GRABBABLE. There is no trigger and no popover: a\n   fader you must open first is a menu, not a fader. It takes the control row's\n   empty middle — between the app's tools group and its trailing group — and\n   stretches to fill it. */\nhtml[data-550c] .c-load {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  /* The greedy item in the row: the app's own groups stay at their natural width\n     at the two ends, and the fader owns everything between them. */\n  flex: 1 1 auto;\n  min-width: 120px;\n  font-family: var(--c-mono);\n  font-size: 10px;\n  line-height: 1;\n  letter-spacing: 0.14em;\n  text-transform: uppercase;\n  user-select: none;\n}\n\nhtml[data-550c] .c-load-key {\n  flex: none;\n  color: var(--c-text-faint);\n  letter-spacing: 0.16em;\n}\n\nhtml[data-550c] .c-load-now {\n  flex: none;\n  min-width: 4ch;\n  color: var(--c-amber);\n  transition: color 0.25s linear, text-shadow 0.25s linear;\n}\n\n/* The fader itself. */\nhtml[data-550c] .c-load-track {\n  position: relative;\n  flex: 1 1 auto;\n  min-width: 0;\n  height: 20px;\n  cursor: ew-resize;\n  touch-action: none;\n}\n\n/* THE BLOCKS: dense narrow slanted rectangles, packed edge to edge. Each one is\n   a skewed rectangle with its own edges and its own gap, which is what a striped\n   gradient cannot draw — and the whole point of the texture is that the cells\n   stay countable. Flex distributes them, so their width follows the track. */\nhtml[data-550c] .c-load-cells {\n  position: absolute;\n  inset: 0;\n  display: flex;\n  align-items: center;\n  gap: 2px;\n}\n\nhtml[data-550c] .c-load-cell {\n  flex: 1 1 0;\n  min-width: 0;\n  height: 13px;\n  border-radius: 1px;\n  /* The slant. One angle for every block, so the row reads as a single sheared\n     surface rather than a set of independently tilted chips. */\n  transform: skewX(-18deg);\n  background: rgba(var(--c-glow-rgb), 0.16);\n  transition: background 0.18s linear, box-shadow 0.18s linear;\n}\n\n/* A lit block: the accent on its face plus a little bloom, so a lit run reads as\n   powered rather than merely brighter.\n\n   And it FLOWS. Only lit blocks carry the animation, so the movement exists only\n   where the load has already reached — the dark blocks stay perfectly still, and\n   the boundary between moving light and dead cells is what makes the covered\n   region legible as \"live\" at a glance. The phase comes from the block's own\n   index, so the light travels along the run as a wave instead of every cell\n   pulsing together. The delay is negative so the wave is already in motion on\n   the first frame rather than starting from the left edge. */\nhtml[data-550c] .c-load-cell[data-lit='1'] {\n  background: var(--c-amber);\n  box-shadow: 0 0 6px rgba(var(--c-glow-rgb), 0.7);\n  animation: c-load-flow 1.7s linear infinite;\n  animation-delay: calc(var(--i) * -55ms);\n}\n\n@keyframes c-load-flow {\n  0%,\n  100% {\n    opacity: 0.55;\n  }\n  45% {\n    opacity: 1;\n  }\n}\n\n/* The handle: a bright slanted bar sitting on the boundary between lit and dark,\n   at the same angle as the blocks so it reads as part of the same surface. */\nhtml[data-550c] .c-load-thumb {\n  position: absolute;\n  top: 50%;\n  width: 3px;\n  height: 19px;\n  transform: translate(-50%, -50%) skewX(-18deg);\n  background: var(--c-amber-b);\n  box-shadow: 0 0 10px rgba(var(--c-glow-rgb), 0.9);\n  transition: left 0.12s linear, background 0.3s linear, box-shadow 0.3s linear;\n  pointer-events: none;\n}\n\nhtml[data-550c] .c-load-track:focus-visible {\n  outline: 1px solid var(--c-amber);\n  outline-offset: 3px;\n  border-radius: 4px;\n}\n\n/* ── the load ladder ─────────────────────────────────────────────────────── */\n\n/* As the fader climbs the whole control heats up: the lit blocks, the handle and\n   the readout all shift together, so \"how loaded is it\" is legible from any of\n   them without reading a number. */\nhtml[data-550c] .c-load[data-550c-level='low'] .c-load-now {\n  color: var(--c-cyan);\n}\n\nhtml[data-550c] .c-load[data-550c-level='low'] .c-load-cell[data-lit='1'] {\n  background: var(--c-cyan);\n  box-shadow: 0 0 6px rgba(79, 209, 197, 0.6);\n}\n\nhtml[data-550c] .c-load[data-550c-level='low'] .c-load-thumb {\n  background: var(--c-cyan);\n}\n\nhtml[data-550c] .c-load[data-550c-level='mid'] .c-load-now {\n  color: var(--c-amber);\n}\n\nhtml[data-550c] .c-load[data-550c-level='high'] .c-load-now {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n}\n\nhtml[data-550c] .c-load[data-550c-level='high'] .c-load-cell[data-lit='1'] {\n  background: var(--c-amber-b);\n  box-shadow: 0 0 7px rgba(var(--c-glow-rgb), 0.85);\n}\n\nhtml[data-550c] .c-load[data-550c-level='high'] .c-load-thumb {\n  background: var(--c-amber-b);\n}\n\nhtml[data-550c] .c-load[data-550c-level='max'] .c-load-now {\n  color: var(--c-red);\n  text-shadow: 0 0 8px currentColor;\n  animation: c-load-alarm 0.9s steps(1) infinite;\n}\n\nhtml[data-550c] .c-load[data-550c-level='max'] .c-load-cell[data-lit='1'] {\n  background: var(--c-red);\n  box-shadow: 0 0 8px color-mix(in srgb, var(--c-red) 70%, transparent);\n}\n\nhtml[data-550c] .c-load[data-550c-level='max'] .c-load-thumb {\n  background: var(--c-red);\n  box-shadow: 0 0 12px color-mix(in srgb, var(--c-red) 80%, transparent);\n}\n\n@keyframes c-load-alarm {\n  0%,\n  55% {\n    opacity: 1;\n  }\n  55.01%,\n  100% {\n    opacity: 0.35;\n  }\n}\n\n/* ── the fader on a model with no effort setting ─────────────────────────── */\n\n/* `ModelSelect` renders its effort suffix only when the model has one, so an\n   absent suffix means there is nothing to choose. The fader then has to stop\n   being a control rather than keep naming a level: all cells dark, no handle,\n   no hover, a readout that says 不适用 instead of a detent.\n\n   It keeps its place in the row — the row is the app's layout and this is the\n   skin's own furniture inside it — so nothing moves when the model changes. */\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-now {\n  color: var(--c-text-faint);\n  text-shadow: none;\n  animation: none;\n}\n\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-thumb {\n  display: none;\n}\n\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-track {\n  cursor: default;\n}\n\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-cell {\n  background: rgba(var(--c-glow-rgb), 0.08);\n}\n\n/* ── the effort picker the rheostat replaces ─────────────────────────────── */\n\n/* WHILE THE CONSOLE IS DRIVING THE APP'S OWN MENUS, THEY ARE INVISIBLE.\n\n   There is no service for setting reasoning effort, so the fader sets it the way\n   a user would: it opens the model menu, steps into the 推理等级 submenu, clicks\n   the level and closes up again. That work has to happen — the option buttons\n   only exist while the menu is open — but nobody should SEE it. It was visible,\n   and the report was exact: every move of the fader flashed the effort picker\n   open and shut under the user's hand.\n\n   `visibility` rather than `display` on purpose: a `display:none` menu would be\n   laid out at zero size and is the kind of state change that can make React skip\n   work, while `visibility:hidden` keeps the menu fully built and fully\n   clickable — the drive needs it present, just not seen.\n\n   Scoped under BOTH attributes, not just the driving marker: a rule that could\n   fire while the skin is off would be able to hide the app's own menu with\n   nothing on screen to explain it.\n\n   `_menu`, not `_7KE1Ra_menu`. The hash is per-BUILD: `_7KE1Ra` is what the web\n   profile's node_modules spells, while the desktop app's asar spells the same\n   module `oXE0lW_menu`. Keying on the hash meant this rule, and every other\n   app-side selector in this plugin, silently did nothing on the desktop — where\n   the effort picker stayed on screen beside the fader that was meant to replace\n   it. Local names are stable across builds; hashes are not. */\nhtml[data-550c][data-550c-driving] [class*='_menu'] {\n  visibility: hidden !important;\n}\n\n/* The harness offers reasoning effort inside the model dropdown. The rheostat\n   takes that over, so the dropdown's copy is hidden — two controls for one\n   setting is worse than either alone.\n\n   Hidden, never removed: the option buttons inside are exactly what the console\n   clicks to set the level for real, and a `display:none` button is still\n   clickable. The suffix on the model trigger goes too, because the rheostat now\n   states the level and saying it twice reads as two different settings.\n\n   layout-exempt: this rule hides one of the app's OWN nodes, which is a layout\n   property on a DSH element and therefore a genuine exception to this sheet's\n   rule. It is confined to the dialog box — the one region this pass is\n   authorised to restructure — and it is marked and counted by\n   test/layout-contract.test.mjs rather than buried inside a widened check. */\nhtml[data-550c] [data-550c-effort],\nhtml[data-550c] [class*='_triggerEffort'] {\n  display: none !important;\n}\n\n/* Its own switch, so the console can be turned off without turning off the skin. */\nhtml[data-550c][data-550c-mark='off'] .c-console-head,\nhtml[data-550c][data-550c-mark='off'] .c-load {\n  display: none;\n}\n\n/* ── 11. THE INSTRUMENT PANEL: SIDEBAR ───────────────────────────────────── */\n\n/* The sidebar is the one surface that is on screen for the whole session, so it\n   is where the console's identity can afford to be stated rather than implied.\n   Everything here is either a token remap through the ladder or an\n   absolutely-positioned decoration; the column's geometry is untouched.\n\n   `data-550c-panel` carries the switch, with three values:\n     full     sidebar + backdrop grid\n     sidebar  sidebar only\n     grid     backdrop only\n     off      neither\n   The decorations are mounted by src/panel.js only for the halves that are on, so\n   the rules below can assume their nodes exist. */\n\n/* The four bracket corners. Drawn as eight gradients on one node — two per corner\n   — because a border cannot be broken at the middle of an edge without a second\n   element per corner, and this node must never grow a box of its own.\n\n   The anchor marker is what makes `inset` mean the sidebar: the column is not\n   positioned, so an absolute child of it would resolve against the viewport. On\n   the first live run it did exactly that and the frame came out 1588px wide. */\nhtml[data-550c] [data-550c-panel-anchor] {\n  position: relative;\n}\n\nhtml[data-550c] .c-panel-frame {\n  position: absolute;\n  inset: 6px;\n  pointer-events: none;\n  z-index: 3;\n  border-radius: 3px;\n  background-image:\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0),\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0),\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0),\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0);\n  background-repeat: no-repeat;\n  background-size:\n    14px 1px, 1px 14px,\n    14px 1px, 1px 14px,\n    14px 1px, 1px 14px,\n    14px 1px, 1px 14px;\n  background-position:\n    left top, left top,\n    right top, right top,\n    left bottom, left bottom,\n    right bottom, right bottom;\n  opacity: 0.65;\n}\n\n/* The raster every instrument face has printed on it. Very low alpha: at 0.05 it\n   is the surface's texture, above about 0.1 it competes with 12px CJK. */\nhtml[data-550c] .c-panel-frame::before {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  background-image:\n    repeating-linear-gradient(0deg, var(--c-rule) 0 1px, transparent 1px 24px),\n    repeating-linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px 24px);\n  opacity: 0.055;\n}\n\n/* The label band at the head of the column. Dashed, like a form's field rule, and\n   spaced like the splash's panel captions. */\nhtml[data-550c] .c-panel-frame::after {\n  content: '550C // CONSOLE';\n  position: absolute;\n  left: 0;\n  right: 0;\n  /* INSIDE the frame's own inset, not above it. At `top:-7px` the label sat\n     outside the column and was clipped by its top edge — the one place on this\n     surface where there is free space is between the frame's rule and the\n     wordmark, and that is where it goes. */\n  top: 6px;\n  padding: 0 8px 3px;\n  font-family: var(--c-mono);\n  font-size: 8px;\n  line-height: 10px;\n  letter-spacing: 0.34em;\n  color: var(--c-amber-d, var(--c-text-faint));\n  text-transform: uppercase;\n  background-image: linear-gradient(90deg, var(--c-rule) 0 6px, transparent 6px 12px);\n  background-repeat: repeat-x;\n  background-position: left bottom;\n  background-size: 12px 1px;\n  /* The rule has to sit still while the label reads: a moving background here\n     would drag the text with it. Only the opacity breathes. */\n  animation: c-panel-breathe 6.4s ease-in-out infinite;\n}\n\n@keyframes c-panel-breathe {\n  0%,\n  100% {\n    opacity: 0.55;\n  }\n  50% {\n    opacity: 1;\n  }\n}\n\n/* A status tick on every session row, in the row's leading gutter. It is the\n   smallest possible statement of \"this row is a channel\", and it costs one node\n   per row. */\nhtml[data-550c] .c-panel-tick {\n  position: absolute;\n  left: 4px;\n  top: 50%;\n  width: 2px;\n  height: 10px;\n  margin-top: -5px;\n  pointer-events: none;\n  background: var(--c-amber-d, var(--c-text-faint));\n  opacity: 0.5;\n  transition: opacity 0.2s linear, background 0.2s linear;\n}\n\n/* The row's own hover already tints it; the tick comes up with it, so the row\n   reads as powered rather than merely highlighted. `:focus-within` too, because\n   a keyboard user gets no hover. */\nhtml[data-550c] [data-row-key^='session:'] {\n  position: relative;\n}\n\nhtml[data-550c] [data-row-key^='session:']:hover .c-panel-tick,\nhtml[data-550c] [data-row-key^='session:']:focus-within .c-panel-tick {\n  background: var(--c-amber);\n  opacity: 1;\n  box-shadow: 0 0 6px rgba(var(--c-glow-rgb), 0.7);\n}\n\n/* The project rows get a hairline rail down the group, so a workspace's sessions\n   read as belonging to it rather than merely following it. Drawn as a gradient on\n   the app's own row — no node, and no layout property. */\nhtml[data-550c] [data-row-key^='workspace:'] {\n  background-image: linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px);\n  background-repeat: no-repeat;\n  background-position: 9px bottom;\n  background-size: 1px 8px;\n  opacity: 1;\n}\n\n/* ── 11b. THE OPEN CHANNEL: HOVER INTERFERENCE, INVERTED SELECTION ──────── */\n\n/* A conversation row is a channel, and switching to one is a channel opening.\n   The two states say that the way a terminal does:\n\n     hover     the signal breaks up — slices of the accent, the alarm red and the\n               cool cyan tear sideways across the row, twice per loop\n     selected  INVERSE VIDEO: the fill becomes the phosphor and the text becomes\n               the tube's black, which is what a selected line looks like on a\n               console and is impossible to mistake for a hover tint\n\n   NOTHING HERE MOVES THE ROW. The tear is a pseudo-element's\n   `background-position`, which is paint; the selection is `background` and\n   `color`. `transform` — the obvious way to displace a slice — is a layout\n   property on a DSH element and is forbidden by this sheet's own contract, and\n   it would move the row's hit target as well as its pixels.\n\n   THE GLITCH IS A BURST, NOT A LOOP. Two flashes inside 1.4s, most of the cycle\n   at rest: an effect that runs continuously stops reading as interference and\n   starts reading as noise, and this sidebar is on screen all session. */\n\nhtml[data-550c] [data-row-key^='session:']::after {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  border-radius: inherit;\n  opacity: 0;\n  /* Three slices at three heights, in the scheme's own tear triple. NOT a fixed\n     red/green/blue: whether a tear is chromatic is a property of the phosphor,\n     and hardcoding one put a red fringe on the P4 white screen — a different\n     machine leaking into this one. See `glitch` in `src/palettes.js`.\n     `screen` so they add light where they cross the row's text rather than\n     punching holes in it. */\n  background-image:\n    linear-gradient(90deg, transparent 0 6%, var(--c-glitch-1) 6% 38%, transparent 38%),\n    linear-gradient(90deg, transparent 0 46%, var(--c-glitch-2) 46% 68%, transparent 68%),\n    linear-gradient(90deg, transparent 0 74%, var(--c-glitch-3) 74% 94%, transparent 94%);\n  background-size: 100% 3px, 100% 2px, 100% 4px;\n  background-repeat: no-repeat;\n  background-position: 0 24%, 0 58%, 0 80%;\n  mix-blend-mode: screen;\n}\n\nhtml[data-550c] [data-row-key^='session:']:hover::after,\nhtml[data-550c] [data-row-key^='session:']:focus-within::after {\n  animation: c-channel-tear 1.4s steps(1) infinite;\n}\n\n/* The displacement is the whole effect: each slice jumps to a different x on each\n   step, so the row appears to lose horizontal hold for a frame or two. */\n@keyframes c-channel-tear {\n  0%,\n  68% {\n    opacity: 0;\n  }\n  69% {\n    opacity: 1;\n    background-position: -8px 24%, 11px 58%, -5px 80%;\n  }\n  74% {\n    opacity: 0.55;\n    background-position: 6px 19%, -9px 62%, 7px 76%;\n  }\n  79% {\n    opacity: 1;\n    background-position: -4px 31%, 5px 55%, -11px 83%;\n  }\n  84% {\n    opacity: 0.7;\n    background-position: 9px 26%, -6px 60%, 3px 79%;\n  }\n  89% {\n    opacity: 0;\n  }\n  90% {\n    opacity: 0.9;\n    background-position: -11px 21%, 8px 64%, -7px 77%;\n  }\n  95%,\n  100% {\n    opacity: 0;\n  }\n}\n\n/* The chromatic split on the row's own text while the signal is broken. On the\n   text rather than the row, because `text-shadow` cannot escape the glyphs. The\n   offsets are the tear's outer two colours, so on the white screen this reads as\n   a doubled edge rather than as coloured fringing. */\nhtml[data-550c] [data-row-key^='session:']:hover :where(span),\nhtml[data-550c] [data-row-key^='session:']:focus-within :where(span) {\n  text-shadow: 1px 0 0 var(--c-glitch-1), -1px 0 0 var(--c-glitch-3);\n}\n\n/* ── the selected conversation: inverse video ────────────────────────────── */\n\n/* `aria-selected` is the app's own statement of which row is current — an\n   attribute, so it survives a rebuild, unlike the hashed class beside it. The\n   skin never guesses the selection from a class name.\n\n   THE INVERSION IS THE POINT: the phosphor becomes the paper and the tube's\n   black becomes the ink, which is the one state a console can show that no tint\n   can be confused with. It also costs no new token — the accent is already the\n   brightest thing in every scheme and `bg` is already the darkest. */\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] {\n  background: var(--c-amber);\n  color: var(--c-bg);\n}\n\n/* Every descendant, because the app colours the title and the icon slot\n   separately and a black fill under pale-grey glyphs is unreadable. The\n   timestamp keeps a little air: it is the least important thing on the row and\n   full-contrast black would make it shout as loudly as the name. */\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] :where(span, svg) {\n  color: var(--c-bg);\n}\n\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] :where(span):last-child {\n  color: color-mix(in srgb, var(--c-bg) 72%, transparent);\n}\n\n/* The tick is on an inverted row too, and in its normal colour it would be\n   invisible against the fill. */\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] .c-panel-tick {\n  background: var(--c-bg);\n  opacity: 0.8;\n  box-shadow: none;\n}\n\n/* An inverted row is already the loudest thing in the sidebar, so it does not\n   also tear. */\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true']::after {\n  animation: none;\n  opacity: 0;\n}\n\n/* ── 12. THE INSTRUMENT PANEL: BACKDROP ──────────────────────────────────── */\n\n/* The console's floor.\n\n   IT IS DRAWN UNDER THE APP, NOT OVER IT. `\u003cbody>` first child, `z-index:-1`, so\n   the app's own surfaces paint on top of it — the frame, the sidebar and the\n   centre column all paint a background, and a layer above them would be drawing\n   over the application rather than behind it. What shows through is exactly the\n   area the app leaves transparent.\n\n   `position:fixed` so it covers the viewport without contributing a scrollable\n   area of its own. */\nhtml[data-550c] .c-grid {\n  position: fixed;\n  inset: 0;\n  z-index: -1;\n  pointer-events: none;\n  background-color: var(--c-bg);\n  background-image:\n    /* The bloom: the light a CRT spills onto the wall behind it. */\n    radial-gradient(ellipse 70% 46% at 50% -6%, rgba(var(--c-glow-rgb), 0.07), transparent 70%),\n    /* The MAJOR grid, every 120px: four squares of the minor grid. */\n    repeating-linear-gradient(0deg, var(--c-rule) 0 1px, transparent 1px 120px),\n    repeating-linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px 120px);\n}\n\n/* The minor grid, every 24px, at a quarter of the major lines' weight — two\n   layers rather than one image, because a single `background-image` cannot give\n   its own rules different alphas and graph paper is what one weight looks like. */\nhtml[data-550c] .c-grid::before {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  background-image:\n    repeating-linear-gradient(0deg, var(--c-rule) 0 1px, transparent 1px 24px),\n    repeating-linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px 24px);\n  opacity: 0.32;\n}\n\n/* THERE WAS A SCAN HEAD HERE, AND IT COST FRAMES.\n *\n * A `.c-grid::after` drifted a 22vh gradient down the tube on an infinite\n * `transform` animation — and it was the single cause of the stutter reported\n * when the sidebar expands. Measured on one page load, same gesture each time:\n *\n *   as shipped                8 frames over 33ms, worst 33.5\n *   scan head hidden          0 frames over 33ms, worst 16.8\n *   scan head promoted        1 frame  over 33ms, worst 33.3   (will-change)\n *\n * PERFECT 60fps with it gone, and only when it is gone. A viewport-sized\n * gradient animating behind a `z-index:-1` layer cannot be composited on its own\n * without a permanent full-screen layer, and even promoted it still dropped a\n * frame; the repaints it forced underneath were the cost.\n *\n * It is also REDUNDANT: the CRT layer already carries a rolling refresh band\n * (`.c-roll`), which is the same idea done once. Two drifting bands on one\n * screen is not atmosphere, it is noise — and this one was paying for it in\n * dropped frames on every sidebar transition. */\n\n/* ── 13. REDUCED MOTION ──────────────────────────────────────────────────── */\n\n@media (prefers-reduced-motion: reduce) {\n  html[data-550c] .c-crt .c-roll,\n  html[data-550c] .c-crt .c-flicker,\n  html[data-550c] .c-crt .c-bloom,\n  html[data-550c] .c-cursor::after,\n  html[data-550c] .c-rec > s,\n  html[data-550c] [data-composer-placeholder]::after,\n  html[data-550c] .c-load[data-550c-level='max'] .c-load-now,\n  html[data-550c] .c-load-cell[data-lit='1'],\n  html[data-550c] .c-mark,\n  html[data-550c] .c-cell[data-lit='1'],\n  html[data-550c] .c-console-head[data-550c-working] .c-cell[data-lit='1'],\n  html[data-550c] .c-tps-rail::after,\n  html[data-550c] .c-panel-frame::after,\n  html[data-550c] [data-row-key^='session:']::after,\n  html[data-550c] :where([data-state='running'], [data-running])::after {\n    animation: none;\n  }\n  html[data-550c] .c-crt .c-flicker {\n    display: none;\n  }\n}\n\n/* ── 后台暂停 ───────────────────────────────────────────────────────────────\n   窗口被最小化 / 切到后台时，CSS 动画不会自己停：Chrome 仍按 vsync 推进这些\n   无限动画，实测后台也能吃掉 30% CPU。这里由客户端半边在 visibilitychange\n   时挂上 data-550c-idle，把整棵树的动画暂停在当前位置。 */\nhtml[data-550c][data-550c-idle] *,\nhtml[data-550c][data-550c-idle] *::before,\nhtml[data-550c][data-550c-idle] *::after {\n  animation-play-state: paused !important;\n}\n\n/* ── 亮色主题（纸白）───────────────────────────────────────────────────────\n   磷光在亮底上不成立：辉光在 token 层已经是 none，这里再把扫描线、闪烁、\n   光斑压到\"几乎只是纹理\"的程度，并把点阵/读数的发光阴影去掉 —— 否则纸白底\n   上会糊成一片脏。 */\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-scan {\n  opacity: 0.16;\n}\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-flicker {\n  display: none;\n}\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-roll {\n  opacity: 0.3;\n}\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-vig {\n  opacity: 0.24;\n}\nhtml[data-550c][data-550c-tone='light'] .c-cell[data-lit='1'],\nhtml[data-550c][data-550c-tone='light'] .c-load-cell[data-lit='1'] {\n  box-shadow: none;\n}\n\n/* ── 护眼模式 ──────────────────────────────────────────────────────────────\n   整屏一层很淡的暖色，用 multiply 而不是普通叠加：它压的是亮度，不是刷一层膜，\n   所以深色配色不会变灰、纸白也不会变成黄纸。 */\n.c-eye {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  z-index: 2147483000;\n  background: rgba(255, 176, 96, 0.13);\n  mix-blend-mode: multiply;\n  opacity: 0;\n  transition: opacity 180ms ease;\n}\nhtml[data-550c][data-550c-eye='on'] .c-eye {\n  opacity: 1;\n}\n\n/* ── 亮度曝光层 ────────────────────────────────────────────────────────────\n   滑块调的不是某几个 token，而是**整个界面**的曝光：screen 提亮（黑也能抬起来，\n   brightness() 对近黑无效）、multiply 压暗。图片、代码高亮、边框、CRT 层全覆盖。 */\n.c-lift {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  z-index: 2147483001;\n  background: #fff;\n  opacity: 0;\n  mix-blend-mode: screen;\n  transition: opacity 120ms linear;\n  will-change: opacity;\n}\n\n/* ── 15. THE RIGHT SIDEBAR DASHBOARD ────────────────────────────────────── */\n\n/* 右栏顶部的一块读数：地球 / 链路 / 逐核占用。\n   右栏平时是「指南」页 —— 一个标题加四张门卡。那块位置是整屏视觉最先落下的\n   地方，却只用来放四个入口，所以读数挪上去、入口下移。\n\n   全部是皮肤自己的节点（.c-*），不碰 DSH 的盒子；右栏关闭时这些节点也不存在。 */\n\nhtml[data-550c] .c-dash {\n  margin: 0 0 12px;\n  padding: 0 10px;\n  font-family: var(--c-mono);\n}\n\n/* 右栏可以很宽（默认是画幅的 45%），宽的时候仪表排成两栏：地球在左，\n   读数在右，不然一行 48 个点阵字符会拉成一条细线。 */\nhtml[data-550c] .c-dash[data-wide='on'] {\n  display: grid;\n  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);\n  column-gap: 18px;\n  align-items: start;\n}\n\nhtml[data-550c] .c-dash[data-wide='on'] .c-dash-head {\n  grid-column: 1 / -1;\n}\n\nhtml[data-550c] .c-dash[data-wide='on'] .c-dash-globe {\n  grid-row: span 2;\n  height: 168px;\n}\n\nhtml[data-550c] .c-dash[data-wide='on'] .c-dash-canvas {\n  width: 150px;\n  height: 150px;\n}\n\nhtml[data-550c] .c-dash-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 6px 2px 7px;\n  font-size: 9px;\n  letter-spacing: 0.24em;\n  color: var(--c-amber);\n  border-bottom: 1px solid var(--c-rule-color);\n}\n\nhtml[data-550c] .c-dash-clock {\n  color: var(--c-text);\n  font-weight: 400;\n  letter-spacing: 0.08em;\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-dash-globe {\n  position: relative;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  height: 150px;\n  margin-top: 4px;\n}\n\nhtml[data-550c] .c-dash-canvas {\n  width: 134px;\n  height: 134px;\n  display: block;\n}\n\nhtml[data-550c] .c-dash-globe-label,\nhtml[data-550c] .c-dash-globe-speed {\n  position: absolute;\n  bottom: 2px;\n  font-size: 8px;\n  letter-spacing: 0.22em;\n  color: var(--c-text-faint);\n}\n\nhtml[data-550c] .c-dash-globe-label { left: 2px; }\nhtml[data-550c] .c-dash-globe-speed { right: 2px; letter-spacing: 0.1em; }\n\nhtml[data-550c] .c-dash-card {\n  position: relative;\n  margin-top: 10px;\n  padding: 10px 11px 11px;\n  border-radius: 9px;\n  background: linear-gradient(180deg, color-mix(in srgb, var(--c-amber) 5%, transparent), color-mix(in srgb, var(--c-amber) 2%, transparent));\n  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c-amber) 10%, transparent);\n}\n\nhtml[data-550c] .c-dash-card-label {\n  margin-bottom: 6px;\n  font-size: 8.5px;\n  letter-spacing: 0.22em;\n  color: var(--c-text-dim);\n}\n\nhtml[data-550c] .c-dash-line {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  height: 18px;\n  font-size: 9.5px;\n  letter-spacing: 0.1em;\n  color: var(--c-text-dim);\n}\n\nhtml[data-550c] .c-dash-name {\n  font-weight: 400;\n  font-size: 10px;\n  letter-spacing: 0.05em;\n  color: var(--c-text);\n}\n\nhtml[data-550c] .c-dash-num {\n  margin-left: auto;\n  font-size: 10.5px;\n  color: var(--c-text);\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-dash-state {\n  font-size: 9px;\n  letter-spacing: 0.12em;\n  color: var(--c-amber-b);\n}\n\nhtml[data-550c] .c-dash-state[data-tone='bad'] { color: var(--c-red); }\n\nhtml[data-550c] .c-dash-dot {\n  width: 5px;\n  height: 5px;\n  border-radius: 50%;\n  background: var(--c-amber);\n  box-shadow: 0 0 7px var(--c-amber);\n  flex: none;\n}\n\nhtml[data-550c] .c-dash-arrow { font-size: 8px; color: var(--c-amber); }\n\nhtml[data-550c] .c-dash-sub {\n  padding-left: 19px;\n  margin-top: 1px;\n  font-size: 8.5px;\n  letter-spacing: 0.06em;\n  color: var(--c-text-dim);\n  opacity: 1;\n}\n\nhtml[data-550c] .c-dash-track {\n  flex: 1;\n  height: 4px;\n  border-radius: 2px;\n  background: color-mix(in srgb, var(--c-amber) 10%, transparent);\n  overflow: hidden;\n  position: relative;\n}\n\nhtml[data-550c] .c-dash-fill {\n  position: absolute;\n  left: 0;\n  top: 0;\n  bottom: 0;\n  border-radius: 2px;\n  background: linear-gradient(90deg, color-mix(in srgb, var(--c-amber) 55%, transparent), var(--c-amber));\n  transition: width 220ms linear;\n}\n\n/* 逐核：盲文点阵。ghost 是满点底（极暗），live 叠在上面显示实际值。 */\nhtml[data-550c] .c-dash-matrix {\n  position: relative;\n  margin-top: 7px;\n  font-size: 9px;\n  line-height: 12px;\n  letter-spacing: 0;\n  white-space: pre;\n  overflow: hidden;\n}\n\nhtml[data-550c] .c-dash-ghost { display: block; color: color-mix(in srgb, var(--c-amber) 22%, transparent); }\n\nhtml[data-550c] .c-dash-live {\n  position: absolute;\n  left: 0;\n  top: 0;\n  display: block;\n}\n\nhtml[data-550c] .c-dash-live span { color: var(--c-amber); }\nhtml[data-550c] .c-dash-live span[data-hot='on'] { color: var(--c-amber-b); }\n\nhtml[data-550c] .c-dash-ruler,\nhtml[data-550c] .c-dash-stat {\n  display: flex;\n  justify-content: space-between;\n  margin-top: 3px;\n  font-size: 8px;\n  letter-spacing: 0.08em;\n  color: var(--c-text-dim);\n  opacity: 1;\n}\n\nhtml[data-550c] .c-dash-stat { justify-content: flex-start; margin-top: 1px; }\n\n/* 侧边栏收起动画期间：内容会缩到 0 宽，块会溢到对话区右上角。 */\nhtml[data-550c] .c-dash[data-collapsed='1'] {\n  visibility: hidden;\n}\n\n/* layout-exempt: 只改纵向对齐，不改任何盒尺寸。仪表在侧边栏顶部，入口必须\n   紧贴它往下排；应用默认把指南页在剩余空间里垂直居中，仪表一插进来就会\n   留出一大片空白、四张卡被推到屏幕底部。 */\nhtml[data-550c] [data-rightbar-col] [class*='_guide'] {\n  justify-content: flex-start !important;\n}\n\n/* layout-exempt: 指南页顶部那块\"指南针\"插图，仪表接管后它只是重复装饰，\n   且把入口往下推了 56px。display:none 只作用于这一个装饰块。 */\nhtml[data-550c] [data-rightbar-col] [class*='_hero'] {\n  display: none !important;\n}\n\n/* 550C 字标（与对话框左上角同一个字形表，4×5 单元）。 */\nhtml[data-550c] .c-dash-mark {\n  --cell: 5px;\n  --gap: 3px;\n  display: grid;\n  grid-template-columns: repeat(var(--cols, 22), var(--cell));\n  gap: var(--gap);\n  margin: 6px 0 10px;\n  width: max-content;\n}\n\nhtml[data-550c] .c-dash-mark .c-cell {\n  width: var(--cell);\n  height: var(--cell);\n  background: var(--c-amber);\n  opacity: 0.9;\n}\n\nhtml[data-550c] .c-dash-mark .c-cell[data-on='0'] {\n  background: transparent;\n}\n\nhtml[data-550c] .c-dash-source {\n  position: absolute;\n  top: 8px;\n  right: 10px;\n  font-style: normal;\n  font-size: 8px;\n  letter-spacing: 0.14em;\n  color: var(--c-text-faint);\n  opacity: 0.8;\n}\n\n/* 右栏仪表的分件开关（设置里的三个「显示/隐藏」） */\nhtml[data-550c] .c-dash[data-hide-globe='1'] .c-dash-globe,\nhtml[data-550c] .c-dash[data-hide-globe='1'] .c-dash-globe-label {\n  display: none;\n}\n\nhtml[data-550c] .c-dash[data-hide-link='1'] .c-dash-link {\n  display: none;\n}\n\nhtml[data-550c] .c-dash[data-hide-system='1'] .c-dash-sys {\n  display: none;\n}\n\n/* 侧边栏切到功能页时：整块仪表退出这一栏 —— 读数、卡片、**连 550C 字标一起**。\n   功能页的空间归页面主人（比如 DrawAI 把 文件/编辑/图层/视图/导出 铺在 tabBody\n   顶上），装饰在那儿没有任何\"让得开\"的空档：侧栏拖到最小宽度时它的工具条会换行，\n   字标就算只占一行也会被压在里面。\n   早先想\"只留字标\"，无论是按类名判断还是按几何做命中测试都救不回来 ——\n   撞的不是盒子而是换行后的排版。所以判据只剩一条：不是指南页，就整块不在。 */\nhtml[data-550c] .c-dash[data-compact='1'] {\n  display: none !important;\n}\n";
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

		  /* 550C 字标：和对话框左上角同一套 4×5 单元字形。 */
		  const GLYPHS = {
		    5: ['████', '█···', '███·', '···█', '████'],
		    0: ['·██·', '█··█', '█··█', '█··█', '·██·'],
		    C: ['·███', '█···', '█···', '█···', '·███'],
		  }
		  const mark = make('div', 'c-mark c-dash-mark', root)
		  {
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

		  /** 配色从皮肤 token 读，不写死 —— 纸白主题下写死的琥珀会糊在米色上。 */
		  const palette = { amber: '#e8a020', bright: '#ffd08a' }
		  const hexToRgba = (hex, alpha) => {
		    const value = hex.replace('#', '')
		    const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value
		    const num = parseInt(full, 16)
		    if (Number.isNaN(num)) return 'rgba(232,160,32,' + alpha + ')'
		    return 'rgba(' + ((num >> 16) & 255) + ',' + ((num >> 8) & 255) + ',' + (num & 255) + ',' + alpha + ')'
		  }
		  const readPalette = () => {
		    const style = getComputedStyle(document.documentElement)
		    palette.amber = style.getPropertyValue('--c-amber').trim() || palette.amber
		    palette.bright = style.getPropertyValue('--c-amber-b').trim() || palette.bright
		  }
		  readPalette()

		  let ctx2d = null
		  let size = 0
		  const staticLayer = document.createElement('canvas')
		  const resize = () => {
		    const rect = canvas.getBoundingClientRect()
		    dpr = Math.min(2, window.devicePixelRatio || 1)
		    const measured = Math.round(rect.width * dpr)
		    // 面板开合、两栏切换、滚动条进出，都会让这一刻量到个位数甚至 0。
		    // 照着一个 0/1px 的测量重烘一次画布，就是"地球直接消失"——而且它不会自愈，
		    // 因为之后宽度不变就没人再来量。所以小于 40 一律沿用上一次的量。
		    if (measured >= 40) size = measured
		    else if (size === 0) size = Math.round(144 * dpr)
		    canvas.width = size
		    canvas.height = size
		    ctx2d = canvas.getContext('2d')
		    // 球体底光和外圈是不动的，预渲染一次；每帧只画点云，
		    // 否则每帧两次 createRadialGradient + 一次 arc 描边都在抢主线程。
		    staticLayer.width = size
		    staticLayer.height = size
		    const sg = staticLayer.getContext('2d')
		    const half = size / 2
		    const radius = half - size * 0.06
		    const shade = sg.createRadialGradient(half - radius * 0.38, half - radius * 0.38, radius * 0.05, half, half, radius)
		    shade.addColorStop(0, hexToRgba(palette.bright, 0.1))
		    shade.addColorStop(1, hexToRgba(palette.amber, 0.02))
		    sg.beginPath()
		    sg.arc(half, half, radius, 0, 6.2832)
		    sg.fillStyle = shade
		    sg.fill()
		    sg.strokeStyle = hexToRgba(palette.amber, 0.22)
		    sg.lineWidth = Math.max(1, size / 180)
		    sg.stroke()
		  }

		  const drawGlobe = (ms) => {
		    if (ctx2d === null || size === 0) return
		    const half = size / 2
		    const radius = half - size * 0.06
		    ctx2d.clearRect(0, 0, size, size)
		    ctx2d.drawImage(staticLayer, 0, 0)
		    const theta = ((ms * 0.009) * Math.PI) / 180
		    for (let index = 0; index < dots.length; index += 1) {
		      const lat = dots[index][0]
		      const lon = dots[index][1]
		      const facing = Math.cos(lon + theta)
		      if (facing <= 0) continue
		      const x = half + Math.sin(lon + theta) * Math.cos(lat) * radius
		      const y = half - Math.sin(lat) * radius
		      ctx2d.globalAlpha = 0.16 + 0.66 * facing
		      ctx2d.fillStyle = facing > 0.62 ? palette.bright : palette.amber
		      const dot = (size / 180) * (1.5 + 1.7 * facing)
		      ctx2d.fillRect(x, y, dot, dot)
		    }
		    ctx2d.globalAlpha = 1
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

		  const renderState = () => {
		    clock.textContent = new Date().toTimeString().slice(0, 8)
		    globeSpeed.textContent = '9.0\u00B0/s'

		    linkState.textContent = state.link
		    linkState.dataset.tone = state.link === 'ESTABLISHED' ? 'ok' : 'bad'
		    linkValue.textContent = state.rtt === null ? '--' : state.rtt + ' ms'
		    linkSub.textContent = state.link === 'ESTABLISHED' ? 'host route \u00B7 1.5s poll' : 'no answer from host'

		    upState.textContent = state.tps === null ? 'IDLE' : 'ACTIVE'
		    upValue.textContent = state.tps === null ? '--' : state.tps.toFixed(1) + ' t/s'
		    upSub.textContent = state.tps === null ? 'waiting for a turn' : 'model stream'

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
		    const cssWidth = canvas.getBoundingClientRect().width
		    if (!(cssWidth > 24)) return false
		    const wanted = Math.round(cssWidth * dpr)
		    if (Math.abs(canvas.width - wanted) > 2) {
		      resize()
		      lastCanvasWidth = cssWidth
		    }
		    return size > 2
		  }

		  const frame = (ms) => {
		    raf = window.requestAnimationFrame(frame)
		    // 30fps 足够（点云本身是静的），而且侧边栏不可见时完全停手 —— 拖动宽度、
		    // 开合面板都在这条路径上，多画一帧就多一次合成。
		    if (document.visibilityState !== 'visible') return
		    if (!root.isConnected) return
		    if (ms - lastDraw < 42) return
		    // 布局正在变化时不要抢帧：开合面板/拖宽度的动画期间，画布重绘会直接
		    // 变成掉帧。
		    if (dragging) return
		    if (ms - lastResizeAt < 320) return
		    lastDraw = ms
		    // 画布尺寸可能因为面板开合、DPR 变化而落后；尺寸不对就先修，再画。
		    if (syncCanvasSize()) drawGlobe(ms)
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
		    const panel = document.querySelector('[data-rightbar-col]')
		    if (panel === null) return null
		    // 只要 tabBody：panelBody 是包着整个面板的表层，把仪表插在那儿会变成
		    // "面板旁边多出来的一栏"（上一版就是这个错）。没有就等下一轮。
		    return panel.querySelector('[class*="tabBody"]') ?? panel.querySelector('[class*="_tabHostBody"]') ?? null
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
		    const panel = document.querySelector('[data-rightbar-col]')
		    if (panel === null) return
		    // 面板开合动画期间宽度逼近 0，这个阶段的测量没有意义。
		    if (panel.clientWidth < 120) return
		    let target = null
		    let el = panel.querySelector('[class*="_guide"]') ?? findHost()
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
		    const panel = document.querySelector('[data-rightbar-col]')
		    const inGuide = panel !== null && panel.querySelector('[class*="_guide"]') !== null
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

		  resize()
		  renderState()
		  void poll()
		  pollTimer = window.setInterval(() => { void poll(); renderState() }, 1000)
		  raf = window.requestAnimationFrame(frame)

		  const stop = () => {
		    // 只有"当前那一个"才有权关开关；被顶替的旧实例不许动它，
		    // 否则新实例刚挂上就被旧实例的 stop 关掉，然后轮询又把它挂回来 → 两份。
		    if (window[DASH_SLOT] === stop) {
		      window[DASH_SLOT] = null
		      window.__dsh550cDashEnabled = false
		    }
		    observer.disconnect()
		    paletteObserver.disconnect()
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

		//#region part 6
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
		 * The four detents, in the harness's own order and with its own ids.
		 *
		 * The ids are the real level names the harness uses — `off`, `low`, `high`,
		 * `max`, read from its own effort submenu rather than assumed. (An earlier pass
		 * assumed `default/low/high/max`; the real set has no `default`, it has `off`.)
		 *
		 * The labels are what this console calls them. They are a load ladder because
		 * that is exactly what the control trades: more reasoning effort is more compute
		 * spent per answer, so the four steps are named the way a machine's load is
		 * named — no load, light, heavy, full.
		 */
		const LOAD_STOPS = [
		  { id: 'off', label: '空载', load: 0.08 },
		  { id: 'low', label: '轻载', load: 0.4 },
		  { id: 'high', label: '重载', load: 0.72 },
		  { id: 'max', label: '满载', load: 1 },
		]

		/**
		 * How many blocks the load track is made of.
		 *
		 * Dense on purpose: the fader covers ~430px, so this works out at roughly 7px per
		 * block including its gap — small enough that the row reads as a texture and a
		 * partial level is still legible, large enough that the individual blocks stay
		 * countable, which is what makes it read as loading cells rather than a gradient.
		 */
		const LOAD_CELLS = 56

		/**
		 * How each detent is spelled in the harness's own effort submenu.
		 *
		 * Matched against the option's text, so the drive works in either language and
		 * does not depend on the skin knowing the app's internals beyond the label.
		 */
		const EFFORT_NAMES = {
		  off: ['Off', '关闭', '空载', '无'],
		  low: ['Low', '低', '轻载'],
		  high: ['High', '高', '重载'],
		  max: ['Max', '最高', '满载'],
		}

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

		  /** Build the cell grid for `550C`; returns nothing, fills `markCells`. */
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

		  const track = document.createElement('div')
		  track.className = 'c-load-track'
		  track.setAttribute('role', 'slider')
		  track.setAttribute('aria-label', '算力荷载')
		  track.setAttribute('aria-valuemin', '0')
		  track.setAttribute('aria-valuemax', String(LOAD_STOPS.length - 1))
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
		  const thumb = document.createElement('div')
		  thumb.className = 'c-load-thumb'
		  track.append(cells, thumb)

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
		    for (const cell of document.querySelectorAll('[class*="_cell"]')) {
		      if (cell.hasAttribute('data-550c-effort')) continue
		      const label = (cell.querySelector('[class*="_cellLabel"]')?.textContent ?? '').trim()
		      if (/推理|等级|Effort|Reasoning/i.test(label)) cell.setAttribute('data-550c-effort', '')
		    }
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
		  function renderTps(rate, estimated) {
		    const fraction = Math.max(0, Math.min(1, rate / TPS_FULL_SCALE))
		    // The rail is a RATE gauge, not a progress bar: the fill is how fast the
		    // machine is writing right now, so it falls back on its own when output
		    // stops. A short transition keeps it from looking like a level that jumps.
		    tpsFill.style.width = (fraction * 100).toFixed(1) + '%'
		    tpsValue.textContent = rate < 0.05 ? '--' : (estimated ? '~' : '') + rate.toFixed(1)
		    tps.setAttribute('data-550c-source', estimated ? 'estimate' : 'app')
		    tps.setAttribute('data-550c-level', rate >= TPS_FULL_SCALE * 0.7 ? 'hot' : rate >= TPS_FULL_SCALE * 0.3 ? 'busy' : 'idle')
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

		  function isWorking() {
		    for (const selector of WORKING_MARKERS) {
		      if (document.querySelector(selector) !== null) return true
		    }
		    return Date.now() < rateHoldUntil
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
		    const now = Date.now()
		    const marked = WORKING_MARKERS.some((selector) => document.querySelector(selector) !== null)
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
		      // The transcript shrank, so the estimate has no window to stand on; the
		      // app's figure is still readable, and it is the one the header prefers.
		      const reset = appThroughput()
		      renderTps(reset === null ? 0 : reset, reset === null)
		      renderWorking(isWorking())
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
		    const working = isWorking()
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

		    // The fader follows the harness when the harness is what moved. Cheap — one
		    // query and a string compare — and it rides an interval that is already
		    // running rather than adding a second timer.
		    syncFromApp()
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
		    const label = (document.querySelector('[class*="_triggerEffort"]')?.textContent ?? '').trim()
		    if (label === '') return null
		    for (let position = 0; position < LOAD_STOPS.length; position += 1) {
		      const names = EFFORT_NAMES[LOAD_STOPS[position].id] ?? []
		      // Exact first, so `Off` cannot be satisfied by a longer label containing it.
		      if (names.some((name) => label === name)) return position
		    }
		    for (let position = 0; position < LOAD_STOPS.length; position += 1) {
		      const names = EFFORT_NAMES[LOAD_STOPS[position].id] ?? []
		      if (names.some((name) => label.includes(name))) return position
		    }
		    return null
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
		    if (driving) return

		    // Availability first: a model without an effort setting has no suffix, and
		    // the fader has to stop offering one. The model trigger is found by its own
		    // role — `button[aria-haspopup="menu"]` inside the composer — because the
		    // suffix that normally leads us to it is exactly what is missing here.
		    const suffixPresent = document.querySelector('[class*="_triggerEffort"]') !== null
		    if (!suffixPresent) {
		      const host = card()
		      const trigger = host === null ? null : host.querySelector('button[aria-haspopup="menu"]')
		      if (trigger !== null) {
		        absentStreak += 1
		        if (absentStreak >= EFFORT_ABSENT_TICKS && !unavailable) setUnavailable(true)
		      }
		      return
		    }
		    absentStreak = 0
		    if (unavailable) setUnavailable(false)

		    if (Date.now() < driveSettledUntil) return
		    const position = appEffortIndex()
		    if (position === null || position === index) return
		    index = position
		    paint()
		  }

		  /** Paint the fader and its readout for one detent. */
		  function paint() {
		    const stop = LOAD_STOPS[index]
		    const fraction = stop.load

		    loadNow.textContent = stop.label
		    // The percentage is carried on the slider itself rather than printed, so the
		    // row stays quiet while the value is still available to anything that reads
		    // the DOM.
		    track.setAttribute('aria-valuenow', String(index))
		    track.setAttribute('aria-valuetext', stop.label)
		    load.setAttribute('data-550c-load', String(Math.round(fraction * 100)))

		    // Light the blocks up to the load, and leave the rest dark: the boundary
		    // between the two IS the reading, which is why the handle is only a marker
		    // on top of it rather than the thing carrying the value.
		    const lit = Math.round(fraction * LOAD_CELLS)
		    for (let position = 0; position < LOAD_CELLS; position += 1) {
		      cellNodes[position].dataset.lit = position < lit ? '1' : '0'
		    }
		    thumb.style.left = Math.round(fraction * 100) + '%'
		    // The level attribute is what the stylesheet keys the colour ladder and the
		    // pulse off, so "how loaded is it" is expressed once, in the DOM, and the
		    // CSS owns every visual consequence.
		    const level = fraction >= 0.9 ? 'max' : fraction >= 0.6 ? 'high' : fraction >= 0.4 ? 'mid' : 'low'
		    for (const node of [load, track]) node.setAttribute('data-550c-level', level)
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

		  /**
		   * Poll for a node until it appears, or give up.
		   *
		   * The harness's menus render a frame or two after the click that opens them,
		   * so every step of the drive has to wait rather than query immediately.
		   */
		  async function waitFor(find) {
		    for (let attempt = 0; attempt < 24; attempt += 1) {
		      const found = find()
		      if (found !== null) return found
		      await sleep(20)
		    }
		    return null
		  }

		  /**
		   * Drive the harness's own reasoning-effort control to one level.
		   *
		   * There is no service for this — model and effort selection are exposed only
		   * through the app's own menus — so the console drives them the way a user
		   * would. It is a TWO-STEP path, which is what an earlier version got wrong:
		   * the model menu holds a `推理等级` cell that opens a SUBMENU, and the real
		   * level options (`Off`/`Low`/`High`/`Max`) live in that submenu. Matching
		   * option text against the model menu found nothing, so every detent painted
		   * correctly while the harness's effort never changed at all.
		   *
		   * Two things make it reliable, and both were earned:
		   *
		   *   - it RESETS first, closing whatever a previous drive left open. Without
		   *     that, a drive that started while the menus were mid-transition clicked
		   *     into a stale tree and the level silently did not take.
		   *   - it VERIFIES against the harness's own effort label and retries once.
		   *     The check reads the app's state, not ours, so it cannot pass by the
		   *     console simply agreeing with itself.
		   *
		   * And one thing makes it INVISIBLE. The menus have to be opened for the option
		   * buttons to exist, but they must not be seen: every move of the fader used to
		   * flash the effort picker open and shut under the user's hand. A marker on
		   * `<html>` hides the menu for the duration of the drive while leaving it fully
		   * built and clickable, and is removed in the `finally` so a thrown error can
		   * never leave the app's own menu permanently invisible.
		   *
		   * Best-effort by design: if the shape has changed, the console still reads
		   * correctly, it simply cannot set the value.
		   *
		   * @returns a promise of whether the harness ended on the requested level.
		   */
		  async function driveApp(stop) {
		    // The trigger is found STRUCTURALLY, from the effort suffix outwards: the
		    // suffix is the trigger button's own child, so its parent IS the control that
		    // opens the model menu. Naming the trigger by its class would need the build
		    // hash (see `markEffortCell`), and `closest('[class*="_trigger"]')` cannot be
		    // used here at all — the suffix itself carries `_triggerEffort`, so it matches
		    // its own selector and `closest` would return the span.
		    const suffix = document.querySelector('[class*="_triggerEffort"]')
		    const trigger = suffix === null ? null : suffix.closest('button')
		    if (trigger === null) return false
		    const wanted = EFFORT_NAMES[stop.id] ?? []

		    /** What the harness itself says the level is, hidden or not. */
		    const appLabel = () => (document.querySelector('[class*="_triggerEffort"]')?.textContent ?? '').trim()

		    driving = true
		    document.documentElement.setAttribute('data-550c-driving', '')
		    try {
		      for (let attempt = 0; attempt < 2; attempt += 1) {
		        // Start from a known state.
		        document.body.click()
		        await sleep(60)

		        // Step 1: open the model menu and find the effort cell by its label.
		        trigger.click()
		        const cell = await waitFor(() => {
		          for (const candidate of document.querySelectorAll('[class*="_cell"]')) {
		            const label = (candidate.querySelector('[class*="_cellLabel"]')?.textContent ?? '').trim()
		            if (/推理|等级|Effort|Reasoning/i.test(label)) return candidate
		          }
		          return null
		        })
		        if (cell === null) {
		          document.body.click()
		          return false
		        }

		        // Step 2: open its submenu and click the matching level. Exact match
		        // first, so `Off` cannot be satisfied by a longer label containing it.
		        cell.click()
		        const option = await waitFor(() => {
		          const options = Array.from(document.querySelectorAll('[class*="_option"], [role="menuitemradio"]'))
		          const texts = options.map((candidate) => (candidate.textContent ?? '').trim())
		          for (const name of wanted) {
		            const exact = texts.indexOf(name)
		            if (exact !== -1) return options[exact]
		          }
		          for (const name of wanted) {
		            const partial = texts.findIndex((text) => text.includes(name))
		            if (partial !== -1) return options[partial]
		          }
		          return null
		        })
		        if (option !== null) option.click()
		        await sleep(90)
		        // Close the menus: leaving them open would cover the composer.
		        document.body.click()

		        if (wanted.some((name) => appLabel() === name || appLabel().includes(name))) return true
		      }
		      return false
		    } finally {
		      // The marker must come off whatever happens, or the app's own menu would
		      // stay invisible for the rest of the session.
		      document.documentElement.removeAttribute('data-550c-driving')
		      driving = false
		      // The app's label takes a few frames to catch up with the click that set
		      // it. Reconciling inside that window would read the OLD level and drag the
		      // fader back to it, so the reconcile waits this out.
		      driveSettledUntil = Date.now() + 2500
		    }
		  }

		  function select(next, apply) {
		    // A control for a setting this model does not have must not move: painting a
		    // detent would state a level the harness is not at, which is the whole bug
		    // this state exists to avoid.
		    if (unavailable) return
		    index = Math.max(0, Math.min(LOAD_STOPS.length - 1, next))
		    paint()
		    // Not awaited: the detent should move under the hand, and setting the app's
		    // value takes a few frames while its menus render. `applyLevel` serialises
		    // those drives, so dragging does not start one per step.
		    if (apply === true) void applyLevel(LOAD_STOPS[index])
		  }

		  // No trigger and no panel to open or dismiss: the fader is always on screen,
		  // so the only handlers it needs are the ones that move it.

		  // Pointer handling on the track: press and drag, which is what a rheostat is.
		  // Snapping to detents on release keeps the control honest to the four levels
		  // the harness actually has.
		  const trackIndexAt = (clientX) => {
		    const rect = track.getBoundingClientRect()
		    if (rect.width === 0) return index
		    const fraction = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
		    // The detents sit at their own load positions, so pick the nearest one.
		    let best = 0
		    let bestDistance = Infinity
		    for (let position = 0; position < LOAD_STOPS.length; position += 1) {
		      const distance = Math.abs(LOAD_STOPS[position].load - fraction)
		      if (distance < bestDistance) {
		        bestDistance = distance
		        best = position
		      }
		    }
		    return best
		  }

		  track.addEventListener('pointerdown', (event) => {
		    if (unavailable) return
		    event.preventDefault()
		    track.setPointerCapture(event.pointerId)
		    select(trackIndexAt(event.clientX), false)
		  })
		  track.addEventListener('pointermove', (event) => {
		    if (!track.hasPointerCapture(event.pointerId)) return
		    select(trackIndexAt(event.clientX), false)
		  })
		  track.addEventListener('pointerup', (event) => {
		    if (track.hasPointerCapture(event.pointerId)) track.releasePointerCapture(event.pointerId)
		    select(trackIndexAt(event.clientX), true)
		  })

		  // Keyboard, so the control is not mouse-only.
		  track.addEventListener('keydown', (event) => {
		    if (unavailable) return
		    if (event.key === 'ArrowLeft') {
		      event.preventDefault()
		      select(index - 1, true)
		    }
		    if (event.key === 'ArrowRight') {
		      event.preventDefault()
		      select(index + 1, true)
		    }
		  })

		  paint()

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
		    cancelled = true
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
		    for (const group of document.querySelectorAll('[data-550c-effort]')) {
		      group.removeAttribute('data-550c-effort')
		    }
		    void lastChars
		  }

		  window[CONSOLE_SLOT] = stop
		  return stop
		}
		//#endregion

		//#region part 7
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
		  mark: 'data-550c-mark',
		  panel: 'data-550c-panel',
		}

		/** Setting ids for the host stylesheets, so a re-mount never doubles one. */
		const STYLE_ID = 'dsh-550c-skin-style'
		const LADDER_STYLE_ID = 'dsh-550c-skin-ladder'
		const ROW_STYLE_ID = 'dsh-550c-skin-row-style'

		const ATMOSPHERE_VALUES = ['full', 'scan', 'vignette', 'off']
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
		const DEFAULT_PREFS = {
		  scheme: 'off',
		  atmosphere: 'full',
		  panel: 'full',
		  mono: 'on',
		  mark: 'on',
		  // 【亮度】0 = 原样。四套配色的底色都在 #010101–#04060a，白天确实看不清层次。
		  lightness: '0',
		  eye: 'off',
		  dash: 'on',
		  // 【右栏仪表 · 分件开关】地球 / 链路 / 系统负载，各自可关。
		  dashGlobe: 'on',
		  dashLink: 'on',
		  dashSystem: 'on',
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
		  scheme: { allowed: ['off'].concat(SCHEMES.map((scheme) => scheme.id)), fallback: DEFAULT_PREFS.scheme },
		  atmosphere: { allowed: ATMOSPHERE_VALUES, fallback: DEFAULT_PREFS.atmosphere },
		  panel: { allowed: PANEL_VALUES, fallback: DEFAULT_PREFS.panel },
		  mono: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.mono },
		  mark: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.mark },
		  lightness: { allowed: null, fallback: DEFAULT_PREFS.lightness },
		  eye: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.eye },
		  dash: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dash },
		  dashGlobe: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dashGlobe },
		  dashLink: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dashLink },
		  dashSystem: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dashSystem },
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
		  return out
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
		  for (const [name, value] of Object.entries(skinTokensFor(scheme))) root.style.setProperty(name, value)
		  // The CRT's two strength knobs live here rather than in the stylesheet so the
		  // whole palette, atmosphere included, comes out of one scheme record.
		  const light = (scheme.tone ?? 'dark') === 'light'
		  root.style.setProperty('--c-scan-strength', light ? '0.14' : '0.5')
		  root.style.setProperty('--c-vig-strength', light ? '0.22' : '0.7')
		  applyLift(scheme)
		}

		function retractSkinTokens(scheme) {
		  const root = document.documentElement
		  for (const name of Object.keys(skinTokensFor(scheme))) root.style.removeProperty(name)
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

		/** The effect switches, as attributes on <html>: presentation, not state. */
		function applyEffectAttributes() {
		  const root = document.documentElement
		  root.setAttribute(ATTR.atmosphere, atmosphereOn('scan') ? 'on' : 'off')
		  root.setAttribute(ATTR.vignette, atmosphereOn('vignette') ? 'on' : 'off')
		  root.setAttribute(ATTR.mono, prefs.mono)
		  root.setAttribute(ATTR.mark, prefs.mark)
		  root.setAttribute(ATTR.panel, prefs.panel)
		  root.setAttribute(ATTR.eye, prefs.eye)
		}

		function clearEffectAttributes() {
		  const root = document.documentElement
		  root.removeAttribute(ATTR.atmosphere)
		  root.removeAttribute(ATTR.vignette)
		  root.removeAttribute(ATTR.mono)
		  root.removeAttribute(ATTR.mark)
		  root.removeAttribute(ATTR.panel)
		  root.removeAttribute(ATTR.eye)
		}

		function ensureSkinStyle() {
		  if (document.getElementById(STYLE_ID) !== null) return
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
		    debug('activate: refresh', scheme.id)
		    applySkinTokens(scheme)
		    applyLadder(scheme)
		    // Idempotent: re-asserts the marker and only installs the guard if it is
		    // missing, so a refresh cannot leave dark mode unheld.
		    holdDarkMode(scheme)
		    return
		  }
		  debug('activate', scheme.id)
		  deactivate()

		  const root = document.documentElement
		  root.setAttribute(ATTR.skin, scheme.id)
		  root.setAttribute(ATTR.tone, scheme.tone ?? 'dark')
		  // Claim the shared state. A stale teardown from an earlier module instance
		  // checks this and leaves everything below alone.
		  root.setAttribute(OWNER_ATTR, INSTANCE_ID)
		  applySkinTokens(scheme)
		  applyEffectAttributes()
		  ensureSkinStyle()
		  applyLadder(scheme)
		  holdDarkMode(scheme)

		  mountEye()
		  live = {
		    scheme: scheme,
		    stopCrt: mountCrt(),
		    // The sidebar's dressing and the console backdrop. Mounted after the tokens
		    // so their first painted frame already has the scheme's colours, and after
		    // the CRT layer so the atmosphere reads as being in front of the grid.
		    stopPanel: mountPanel({ sidebar: prefs.panel !== 'off' && prefs.panel !== 'grid', grid: prefs.panel !== 'off' && prefs.panel !== 'sidebar' }),
		    // The dialog mark writes itself out inside the composer and then stays as a
		    // standing READY readout. Mounted after the tokens so its first painted
		    // frame already has the scheme's colours.
		    stopMark: prefs.mark === 'on' ? mountDialogConsole() : null,
		    // 右栏仪表盘：地球 + 链路 + 逐核占用。右栏关着的时候它什么也不做。
		    stopDash: prefs.dash === 'on' ? (setDashParts(), mountDashboard()) : null,
		  }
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
		  const declarations = Object.entries(tokensFor(scheme))
		    .map(([name, value]) => name + ':' + value)
		    .join(';')
		  let style = document.getElementById(LADDER_STYLE_ID)
		  if (style === null) {
		    style = document.createElement('style')
		    style.id = LADDER_STYLE_ID
		    document.head.appendChild(style)
		  }
		  style.textContent = 'html[' + ATTR.skin + '] body{' + declarations + '}'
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
		  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
		  if (document.body === null) return
		  if (dark) document.body.setAttribute(DARK_ATTRIBUTE, '')
		  else document.body.removeAttribute(DARK_ATTRIBUTE)
		}

		/**
		 * Hold the dark marker down while the skin is on.
		 *
		 * `setDarkMode` writes the two things the presenter owns — the root
		 * `color-scheme` and `body[data-ds-dark-theme]` — and the presenter takes them
		 * back on its next apply, exactly as it does with an inline token ladder. The
		 * tokens escaped that by moving into a stylesheet (see `applyLadder`); the dark
		 * marker cannot, because it is an ATTRIBUTE and no stylesheet can set one.
		 *
		 * It matters more than it looks. DSH declares 213 custom properties ONLY under
		 * `body[data-ds-dark-theme]`. With the marker missing, every one of them that
		 * this ladder does not itself declare falls back to its light value — which is
		 * how the menu fill became a near-white wash (`#f8f9fa94`) and the reasoning
		 * block's fade became white. Owning a handful of extra tokens would patch the
		 * symptoms one at a time; keeping the marker on fixes the class.
		 *
		 * The observer writes only when the value is actually wrong, so it cannot spin
		 * on its own writes. It is released in `deactivate`, which is what lets a
		 * light-preferring user get a light UI back when they switch the skin off.
		 */
		function holdDarkMode(scheme) {
		  // 【亮色】纸白主题不成立在 dark 标记下：那会把 DSH 213 个变量的暗色值全部拉回来。
		  if ((scheme?.tone ?? 'dark') === 'light') {
		    releaseDarkMode()
		    setDarkMode(false)
		    return
		  }
		  setDarkMode(true)
		  if (darkGuard !== null) return
		  const assert = () => {
		    // Only while the skin is live: after teardown the presenter owns this again.
		    if (live === null) return
		    if (document.body !== null && !document.body.hasAttribute(DARK_ATTRIBUTE)) {
		      document.body.setAttribute(DARK_ATTRIBUTE, '')
		    }
		    if (document.documentElement.style.colorScheme !== 'dark') {
		      document.documentElement.style.colorScheme = 'dark'
		    }
		  }
		  darkGuard = new MutationObserver(assert)
		  // The presenter rewrites the root's inline style, and removes the body
		  // attribute; both are watched, and both are re-asserted above.
		  darkGuard.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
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
		  if (previous.stopMark !== null) previous.stopMark()
		  if (previous.stopDash !== null) previous.stopDash()
		  // 兜底清理：热重载、状态重放、或者上一版留下的孤儿节点都不会自己走。
		  // 关掉皮肤时这几行必须把侧边栏恢复成原样 —— 之前这里只停了"自己那一个"，
		  // 结果关掉之后还留着两份仪表。
		  if (typeof window.__dsh550cDashStop === 'function') {
		    try { window.__dsh550cDashStop() } catch (error) { /* 已失效的实例 */ }
		  }
		  window.__dsh550cDashStop = null
		  window.__dsh550cConsoleStop = null
		  for (const orphan of document.querySelectorAll('.c-dash')) orphan.remove()
		  for (const orphan of document.querySelectorAll('.c-console-head')) orphan.remove()
		  // Everything below is shared document state. During a live reload this teardown
		  // can run AFTER the replacement instance has claimed it, and stripping it then
		  // is what made the palette vanish while the newer instance's decorations stayed
		  // in the page, unstyled — the composer's raw readouts were the visible symptom.
		  // Only the current owner may hand the shared state back.
		  if (document.documentElement.getAttribute(OWNER_ATTR) !== INSTANCE_ID) {
		    debug('deactivate: a newer instance owns the screen, shared state left alone')
		    return
		  }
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
		  else activate(scheme)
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
		  applyEffectAttributes()
		  // 亮度是"配色之上的一层"，改了必须把 token 和 ladder 一起重写：
		  // 只改其中一个，会让 <html> 的行内变量和 body 的阶梯表各说各话。
		  applySkinTokens(live.scheme)
		  applyLadder(live.scheme)

		  const wantsMark = prefs.mark === 'on'
		  const wantsDash = prefs.dash === 'on'
		  if (!wantsDash) {
		    teardownDash()
		  } else if (live.stopDash === undefined || live.stopDash === null) {
		    setDashParts()
		    live.stopDash = mountDashboard()
		  }

		  if (live.stopMark !== null && !wantsMark) {
		    live.stopMark()
		    live.stopMark = null
		  } else if (live.stopMark === null && wantsMark) {
		    live.stopMark = mountDialogConsole()
		  }

		  // The panel is cheap to rebuild and its node set depends on the sidebar's
		  // current rows, so it is always remounted rather than diffed.
		  if (live.stopPanel !== null) live.stopPanel()
		  live.stopPanel =
		    prefs.panel === 'off'
		      ? null
		      : mountPanel({ sidebar: prefs.panel !== 'grid', grid: prefs.panel !== 'sidebar' })
		}

		/* ── settings rows ───────────────────────────────────────────────────────── */

		/** Row chrome, in DSH tokens so it matches whichever theme is active. */
		const ROW_CSS = `
		.dsh550c-skin-section{display:flex;flex-direction:column;width:100%}
		.dsh550c-skin-row{display:flex;align-items:center;gap:16px;padding:12px 0;flex-wrap:wrap;border-bottom:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28))}
		.dsh550c-skin-section [data-slot]>:last-child>.dsh550c-skin-row{border-bottom:none}
		.dsh550c-skin-row-text{flex:1;min-width:220px}
		.dsh550c-skin-row-title{font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary,#191919)}
		.dsh550c-skin-row-desc{margin-top:2px;font-size:11.5px;line-height:1.5;color:var(--dsw-alias-label-secondary,#666)}
		.dsh550c-skin-row-ctrl{display:flex;align-items:center;gap:8px}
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
		`

		function ensureRowStyle() {
		  if (document.getElementById(ROW_STYLE_ID) !== null) return
		  const style = document.createElement('style')
		  style.id = ROW_STYLE_ID
		  style.textContent = ROW_CSS
		  document.head.appendChild(style)
		}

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
		        { className: 'dsh550c-skin-seg' },
		        props.options.map((option) =>
		          React.createElement(
		            'button',
		            {
		              key: option.value,
		              type: 'button',
		              className: props.value === option.value ? 'on' : '',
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
		function SkinRow(props) {
		  const [current, setCurrent] = React.useState(() => props.readTheme())
		  React.useEffect(() => {
		    ensureRowStyle()
		    return props.onThemeChange(setCurrent)
		  }, [])

		  const options = [{ value: 'off', label: '关闭' }].concat(
		    SCHEMES.map((scheme) => ({ value: scheme.id, label: scheme.label })),
		  )

		  return React.createElement(SegmentRow, {
		    title: '550C 皮肤',
		    note: '把 DSH 换成 550C 控制台配色：磷光四色、扫描线与暗角、等宽字体、方块光标。只改外观，不改 DSH 的布局。关闭即回到 DSH 深色主题。',
		    value: current,
		    options: options,
		    onChoose: (value) => {
		      props.choose(value)
		      setCurrent(value)
		    },
		  })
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

		/** The furniture row: the corner mark, and whether the UI goes monospace. */
		function FurnitureRow() {
		  const [mark, setMark] = React.useState(() => prefs.mark)
		  const [mono, setMono] = React.useState(() => prefs.mono)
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
		        '对话框里的 550C 标志：像素字逐格写出，再逐字打出开机那两行，跑完留在输入框中间当状态读数。等宽套用动画那套 Cascadia Mono + 新宋体。',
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
		            className: mono === 'on' ? 'on' : '',
		            onClick: () => choose('mono', mono === 'on' ? 'off' : 'on', setMono),
		          },
		          '等宽',
		        ),
		      ),
		    ),
		  )
		}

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

		  // Registration first: the activation effect below must already be able to
		  // resolve one of our ids, or a user who left 550C selected would boot into
		  // stock dark for the one frame before the service caught up.
		  ctx.effect(
		    () => {
		      const disposers = SCHEMES.map((scheme) =>
		        theme.register({
		          id: themeId(scheme),
		          // 亮色主题必须注册成 colorScheme: 'light'，否则 DSH 的暗色变量表会把
		          // 我们没声明的那些 token 全部按暗色填进来。
		          colorScheme: (scheme.tone ?? 'dark') === 'light' ? 'light' : 'dark',
		          tokens: tokensFor(scheme),
		        }),
		      )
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
		          if (builtin) prefs = { ...prefs, scheme: 'off', builtin: id }
		          else if (scheme !== null) prefs = { ...prefs, scheme: scheme.id }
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

		  /**
		   * Record a scheme and make it true.
		   *
		   * The theme service is told as well, so the Appearance panel highlights the
		   * matching entry — but the paint happens here, in the same turn, so the skin
		   * never waits on a service that is about to rewind itself.
		   */
		  const setScheme = (next) => {
		    prefs = { ...prefs, scheme: next }
		    writePrefs(prefs)
		    persist()
		    syncSkin()
		    republish()
		    if (next === 'off') theme.setTheme(prefs.builtin)
		    else {
		      const scheme = SCHEMES.find((candidate) => candidate.id === next)
		      if (scheme !== undefined) theme.setTheme(themeId(scheme))
		    }
		  }

		  /**
		   * 录制 / 调试钩子：按 id 直接切配色。
		   * id 取值：'off' 或 SCHEMES 里的 id（white / amber / green / cyan / paper）。
		   * 宣传片录制要用它把"点设置 → 换主题"的过程拍下来。
		   */
		  window.__dsh550cSetScheme = (id) => setScheme(id)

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
		    { className: 'dsh550c-row' },
		    React.createElement(
		      'div',
		      { className: 'dsh550c-row-text' },
		      React.createElement('div', { className: 'dsh550c-row-title' }, '版本与更新'),
		      React.createElement(
		        'div',
		        { className: 'dsh550c-row-desc' },
		        current === null ? '从 npm 查询最新版本。' : '当前 v' + current + '，从 npm 查询最新版本。',
		      ),
		      hostStale && state.status === 'idle'
		        ? React.createElement('div', { className: 'dsh550c-note bad' }, '宿主半边是旧版本，重启客户端后可用。')
		        : null,
		      note,
		    ),
		    React.createElement(
		      'div',
		      { className: 'dsh550c-row-ctrl' },
		      React.createElement(
		        'button',
		        {
		          type: 'button',
		          className: 'dsh550c-preview',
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
		              className: 'dsh550c-preview',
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
		function LightnessRow() {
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
		  React.useEffect(
		    () =>
		      ctx.on('theme/change', () => {
		        bump((n) => n + 1)
		        const scheme = SCHEMES.find((entry) => entry.id === prefs.scheme) ?? null
		        const range = lightnessRange(scheme ?? { tone: 'dark' })
		        const n = Number(prefs.lightness) || 0
		        const clamped = Math.min(range.max, Math.max(range.min, n))
		        if (clamped !== n) commit(String(clamped))
		      }),
		    [],
		  )

		  const scheme = SCHEMES.find((entry) => entry.id === prefs.scheme) ?? null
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
		          ? '纸白在强光或夜里觉得刺眼时，把滑块往左拉低；0 是原样。'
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
		 * 三块读数挤一行：地球 / 链路 / 系统负载 各自一个开关。
		 * 之前是三条独立设置行，占了大半屏，而且改了不会实时生效。
		 */
		function DashPartsRow() {
		  const [parts, setParts] = React.useState(() => ({
		    globe: prefs.dashGlobe !== 'off',
		    link: prefs.dashLink !== 'off',
		    system: prefs.dashSystem !== 'off',
		  }))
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

		function DashPartRow({ title, note, field, order }) {
		  const [value, setValue] = React.useState(() => prefs[field])
		  return React.createElement(SegmentRow, {
		    title,
		    note,
		    value,
		    options: [
		      { value: 'on', label: '显示' },
		      { value: 'off', label: '隐藏' },
		    ],
		    onChoose: (next) => {
		      prefs = { ...prefs, [field]: next }
		      writePrefs(prefs)
		      setValue(next)
		      persist()
		      republish()
		    },
		  })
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

		/**
		 * The colour-scheme row. Amber is the original author's palette — the default,
		 * and the only one that overrides nothing at all.
		 */

		ctx.slots.inject('settings.550c.item', () =>
		  ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-sec-look', order: 10 }, () =>
		    React.createElement(SectionRow, { title: '外观' }),
		  ),
		)

		ctx.slots.inject('settings.550c.item', () =>
		  ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-sec-rightbar', order: 24 }, () =>
		    React.createElement(SectionRow, { title: '右栏' }),
		  ),
		)

		ctx.slots.inject('settings.550c.item', () =>
		  ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-sec-assist', order: 27 }, () =>
		    React.createElement(SectionRow, { title: '辅助' }),
		  ),
		)

		ctx.slots.inject('settings.550c.item', () =>
		    ctx.slots.register(
		      { name: 'settings.550c.item', id: 'skin-550c', order: 11 },
		      function ThemeRow() {
		        return React.createElement(SkinRow, {
		          readTheme: currentScheme,
		          onThemeChange: (listener) =>
		            ctx.on('theme/change', () => {
		              listener(currentScheme())
		            }),
		          choose: setScheme,
		        })
		      },
		    ),
		  )

		  ctx.slots.inject('settings.550c.item', () =>
		    ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-atmosphere', order: 20 }, AtmosphereRow),
		  )
		  ctx.slots.inject('settings.550c.item', () =>
		    ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-lightness', order: 25 }, LightnessRow),
		  )
		  ctx.slots.inject('settings.550c.item', () =>
		    ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-dash', order: 26 }, DashRow),
		  )
		  ctx.slots.inject('settings.550c.item', () =>
		    ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-dash-parts', order: 26.5 }, DashPartsRow),
		  )
		  ctx.slots.inject('settings.550c.item', () =>
		    ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-eye', order: 28 }, EyeRow),
		  )
		  ctx.slots.inject('settings.550c.item', () =>
		    ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-panel', order: 30 }, PanelRow),
		  )
		  ctx.slots.inject('settings.550c.item', () =>
		    ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-furniture', order: 40 }, FurnitureRow),
		  )
		/* 「版本」行：已装版本 / 是否有新版 / 一键更新（与 boot 的同一套机制）。 */
		ctx.slots.inject('settings.550c.item', () =>
		  ctx.slots.register({ name: 'settings.550c.item', id: 'skin-550c-update', order: 50 }, VersionRow),
		)
		}

		exports.name = 'skin-550c'
		exports.inject = ['theme', 'slots']
		exports.apply = apply
		//#endregion
		return module.exports;
	}
});
