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
  for (const orphan of document.querySelectorAll('.c-console-head, .c-ueg-ops')) orphan.remove()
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
let lookSubPage = prefs.scheme === 'ueg' ? 'ueg' : '550c'
const lookPageListeners = new Set()
function setLookSubPage(next) {
  if (next !== '550c' && next !== 'ueg') return
  if (lookSubPage === next) return
  lookSubPage = next
  for (const fn of lookPageListeners) {
    try { fn(next) } catch { /* ignore */ }
  }
}
function useLookSubPage() {
  const [page, setPage] = React.useState(() => lookSubPage)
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
              '独立设计的 UEG 航天指令台对话框、轨道导航侧边栏与正文等宽排版开关。',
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

  // The detent count comes from the model, not from the skin: every model
  // publishes its own effort levels, and the fader has to offer exactly those.
  // Wiring the lookup only says WHERE to ask; the dialog half decides when
  // (once per model) and keeps its fallback detents until an answer arrives.
  // Both catalog routes are accepted because the plugin supports DSH 0.2 and
  // 0.3: 0.3 moved `remote.session.modelCatalog()` to `remote.models.catalog()`.
  // Every property read is guarded — the remote service is a proxy that can
  // throw while the connection is still coming up, and an exception here would
  // take the whole client half down with it.
  try {
    catalogReader = (modelName) => {
      try {
        const remote = ctx.remote
        if (remote === undefined || remote === null) return Promise.resolve(null)
        const models = remote.models
        if (models !== undefined && models !== null && typeof models.catalog === 'function') {
          return Promise.resolve(models.catalog()).then((response) => pickReasoning(response, modelName))
        }
        const session = remote.session
        if (session !== undefined && session !== null && typeof session.modelCatalog === 'function') {
          return Promise.resolve(session.modelCatalog()).then((response) => pickReasoning(response, modelName))
        }
        return Promise.resolve(null)
      } catch {
        return Promise.resolve(null)
      }
    }
  } catch {
    catalogReader = null
  }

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
    const off = ctx.on('theme/change', syncRange)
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
    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-lightness', order: 32 }, activeOnly(LightnessRow)),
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
