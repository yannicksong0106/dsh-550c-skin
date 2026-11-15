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
