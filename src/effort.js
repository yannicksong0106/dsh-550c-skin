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
