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
 * The fallback detents, in the harness's own order and with its own ids.
 *
 * The ids are the real level names the harness uses — `off`, `low`, `high`,
 * `max`, read from its own effort submenu rather than assumed. (An earlier pass
 * assumed `default/low/high/max`; the real set has no `default`, it has `off`.)
 *
 * The labels are what this console calls them. They are a load ladder because
 * that is exactly what the control trades: more reasoning effort is more compute
 * spent per answer, so the steps are named the way a machine's load is named —
 * no load, light, heavy, full.
 *
 * These four are only the FALLBACK: effort levels are published by each model
 * (`off/minimal/low/medium/high/xhigh/max` and subsets), so a model that offers
 * `medium` cannot be reached through a four-stop fader at all. `refreshStops`
 * asks the host for the current model's own list and replaces this array; when
 * that lookup is unavailable the four stops below keep the control working.
 */
let LOAD_STOPS = [
  { id: 'off', label: '空载', load: 0.06 },
  { id: 'low', label: '轻载', load: 0.37 },
  { id: 'high', label: '重载', load: 0.68 },
  { id: 'max', label: '满载', load: 0.98 },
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
  minimal: ['Minimal', '最小', '微载'],
  low: ['Low', '低', '轻载'],
  medium: ['Medium', '中', '中载'],
  high: ['High', '高', '重载'],
  xhigh: ['Xhigh', 'XHigh', 'Extra high', '极高', '超高', '超载'],
  max: ['Max', '最高', '满载'],
}

/**
 * What this console calls each level the host may publish.
 *
 * Ids outside this table are not dropped — `stopsFromEfforts` falls back to the
 * model's own name, so a level added to the protocol later still shows up.
 */
const LEVEL_LABELS = {
  off: '空载',
  minimal: '微载',
  low: '轻载',
  medium: '中载',
  high: '重载',
  xhigh: '超载',
  max: '满载',
}

/**
 * Reads one model's reasoning metadata from the host, or null.
 *
 * Wired by the client half in `apply()`; null until that happens, which is what
 * keeps the fader on the fallback detents instead of failing.
 *
 * @type {null | ((modelName: string) => Promise<object|null>)}
 */
let catalogReader = null

/**
 * How a detent may be spelled in the harness's effort submenu.
 *
 * The model's own name comes first because that is exactly the text on the
 * option button; the table above is the translated fallback.
 */
const namesOf = (stop) =>
  Array.isArray(stop.names) && stop.names.length > 0 ? stop.names : EFFORT_NAMES[stop.id] ?? []

/**
 * Turn `model.reasoning.efforts` into detents.
 *
 * Fewer than two levels is not a ladder — keep the fallback rather than give the
 * user a one-stop control.
 *
 * @returns {Array<{ id: string, label: string, names: string[], load: number }> | null}
 */
function stopsFromEfforts(efforts) {
  const list = (efforts ?? []).filter(
    (effort) => effort !== null && typeof effort === 'object' && effort.id !== undefined && effort.id !== null,
  )
  if (list.length < 2) return null
  return list.map((effort, position) => ({
    id: effort.id,
    label:
      LEVEL_LABELS[effort.id] ??
      (typeof effort.name === 'string' && effort.name !== '' ? effort.name : String(effort.id)),
    names: [...new Set([effort.name, ...(EFFORT_NAMES[effort.id] ?? []), String(effort.id)])].filter(
      (name) => typeof name === 'string' && name !== '',
    ),
    load: 0.06 + 0.92 * (position / (list.length - 1)),
  }))
}

/**
 * Find one model's `reasoning` in a catalog response.
 *
 * Both catalog routes answer in the same shape (`value.groups[].models[]`):
 * `remote.models.catalog()` on DSH 0.3 and `remote.session.modelCatalog()` on
 * 0.2, so the skin parses one response format either way.
 */
function pickReasoning(response, modelName) {
  const groups = response === null || response === undefined ? null : response.value?.groups
  if (!Array.isArray(groups)) return null
  for (const group of groups) {
    const models = group === null || group === undefined ? null : group.models
    if (!Array.isArray(models)) continue
    for (const model of models) {
      if (model === null || model === undefined) continue
      if (model.name === modelName || model.id === modelName) return model.reasoning ?? null
    }
  }
  return null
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

  const track = document.createElement('div')
  track.className = 'c-load-track'
  track.setAttribute('role', 'slider')
  track.setAttribute('aria-label', loadKey.textContent)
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
  // 四个物理定位刻度槽：拖拽时配合磁吸阻尼提供明确的档位手感与精准视觉锚点。
  const detents = document.createElement('div')
  detents.className = 'c-load-detents'
  detents.setAttribute('aria-hidden', 'true')
  const notchNodes = LOAD_STOPS.map((stop) => {
    const notch = document.createElement('span')
    notch.className = 'c-load-notch'
    notch.style.left = (stop.load * 100).toFixed(1) + '%'
    detents.appendChild(notch)
    return notch
  })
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
    const label = (document.querySelector('[class*="_triggerEffort"]')?.textContent ?? '').trim()
    if (label === '') return null
    for (let position = 0; position < LOAD_STOPS.length; position += 1) {
      const names = namesOf(LOAD_STOPS[position])
      // Exact first, so `Off` cannot be satisfied by a longer label containing it.
      if (names.some((name) => label === name)) return position
    }
    for (let position = 0; position < LOAD_STOPS.length; position += 1) {
      const names = namesOf(LOAD_STOPS[position])
      if (names.some((name) => label.includes(name))) return position
    }
    return null
  }

  /** The model whose detents we already asked the host about. */
  let stopsModel = null
  let stopsFetching = false

  /**
   * Replace the detent table: the aria bound and the current position both
   * depend on it, so both are recomputed and the track repainted.
   */
  function applyStops(next) {
    const same =
      next.length === LOAD_STOPS.length && next.every((stop, position) => stop.id === LOAD_STOPS[position].id)
    if (same) return
    LOAD_STOPS = next
    track.setAttribute('aria-valuemax', String(LOAD_STOPS.length - 1))
    const position = appEffortIndex()
    index = position === null ? 0 : position
    paint()
  }

  /**
   * Ask the host how many detents this model actually publishes.
   *
   * The four hardcoded levels are a subset of what models publish, and a model
   * that offers `medium` simply cannot be reached through a four-stop fader —
   * the option exists in the app's menu but there is no position to drag to.
   * One lookup per model is enough: the answer cannot change without the model
   * changing, and a failed lookup is retried on the next sync.
   */
  function refreshStopsFromCatalog() {
    if (catalogReader === null || stopsFetching) return
    const suffix = document.querySelector('[class*="_triggerEffort"]')
    const trigger = suffix === null ? null : suffix.closest('button')
    const label = trigger === null ? '' : trigger.getAttribute('aria-label') ?? ''
    const zh = label.match(/当前\s*(.+?)\s*[，,]\s*推理等级/)
    const en = zh === null ? label.match(/current\s+(.+?)\s*,\s*reasoning effort/i) : null
    const modelName = (zh !== null ? zh[1] : en !== null ? en[1] : '').trim()
    if (modelName === '' || modelName === stopsModel) return
    stopsFetching = true
    Promise.resolve()
      .then(() => catalogReader(modelName))
      .then((reasoning) => {
        const next = stopsFromEfforts(reasoning === null || reasoning === undefined ? null : reasoning.efforts)
        if (next === null) return
        stopsModel = modelName
        applyStops(next)
      })
      .catch(() => { /* the next sync tries again */ })
      .finally(() => {
        stopsFetching = false
      })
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

    refreshStopsFromCatalog()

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

  /** 当前视觉滑块位置与阻尼弹簧物理状态（只在滑动/归位时跑 rAF，静止零开销）。 */
  let visualFraction = LOAD_STOPS[0].load
  let targetFraction = LOAD_STOPS[0].load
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
    const level = activeIndex >= 3 ? 'max' : activeIndex === 2 ? 'high' : activeIndex === 1 ? 'mid' : 'low'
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
    const stop = LOAD_STOPS[index]
    const label = stopLabel(stop)
    loadNow.textContent = label
    track.setAttribute('aria-valuenow', String(index))
    track.setAttribute('aria-valuetext', label)
    load.setAttribute('data-550c-load', String(Math.round(stop.load * 100)))
    targetFraction = stop.load
    if (animate === true && !document.hidden) {
      ensureSliderMotion()
    } else {
      visualFraction = stop.load
      visualVelocity = 0
      renderVisualFraction(visualFraction, index)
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
    const wanted = namesOf(stop)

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

  function select(next, apply, animate) {
    if (unavailable) return
    const clamped = Math.max(0, Math.min(LOAD_STOPS.length - 1, next))
    const changed = clamped !== index
    index = clamped
    if (changed) kickDetent()
    paint(animate !== false)
    if (apply === true) void applyLevel(LOAD_STOPS[index])
  }

  // 磁吸卡槽阻尼算法：靠近任一档位（±9.5%）时施加三次平滑磁吸阻力（0.28× 降速贴合），
  // 推过阻力阈值后丝滑滑出到下一卡槽；松手时弹簧阻尼精准落定。
  let pointerActive = false
  let wheelLockUntil = 0

  const rawFractionAt = (clientX) => {
    const rect = track.getBoundingClientRect()
    if (rect.width === 0) return LOAD_STOPS[index].load
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
  }

  const nearestDetentIndex = (fraction) => {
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

  const applyDetentDamping = (raw) => {
    const nearest = nearestDetentIndex(raw)
    const center = LOAD_STOPS[nearest].load
    const dist = raw - center
    const radius = 0.095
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
      const stop = LOAD_STOPS[index]
      const label = stopLabel(stop)
      loadNow.textContent = label
      track.setAttribute('aria-valuenow', String(index))
      track.setAttribute('aria-valuetext', label)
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
      select(event.key === 'Home' ? 0 : LOAD_STOPS.length - 1, true, true)
    }
  })

  paint(false)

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
    for (const group of document.querySelectorAll('[data-550c-effort]')) {
      group.removeAttribute('data-550c-effort')
    }
    void lastChars
  }

  window[CONSOLE_SLOT] = stop
  return stop
}
