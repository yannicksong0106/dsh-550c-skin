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
 *      与四角瞄准角标，彻底摆脱 550C 像素点阵风格。
 *   4. UEG 轨道导航侧边栏（uegSidebar）：
 *      深空玻璃轨道侧栏装饰与棱形会话通道指示灯。
 */

const UEG_ASSETS = {
  earthBg: '/dsh-550c-skin/assets/wandering-earth-bg.webm',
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
      // 确认是空白会话 Hero 标题（含鱼或 previewBadge 或 探索未至之境）
      const looksLikeHero =
        headline.querySelector('[class*="_fishHitbox"], [class*="_previewBadge"], [class*="_titleGroup"]') !== null ||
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
    if (card.querySelector(':scope > .c-ueg-console-head') === null) {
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
      created.push(head)

      consoleHead = head
      consoleBusFill = fill
      consoleTpsVal = tps
      consoleSessionId = node
      consoleStatusDot = dot
      consoleStatusText = stText
    }
  }

  const syncUegTelemetry = () => {
    if (disposed || document.hidden || consoleHead === null || !consoleHead.isConnected) return
    const card = document.querySelector('[data-composer-card]')
    if (card === null) return
    let working = false
    for (const btn of card.querySelectorAll('button[aria-label]')) {
      if (STOP_LABELS.has(btn.getAttribute('aria-label'))) { working = true; break }
    }
    if (!working) {
      working = document.querySelector('[data-chat-running], [data-streaming], [data-state="running"]') !== null
    }
    if (working) consoleHead.setAttribute('data-ueg-working', '')
    else consoleHead.removeAttribute('data-ueg-working')
    if (consoleStatusText !== null) consoleStatusText.textContent = working ? 'ENGAGED' : 'ONLINE'
    if (consoleSessionId !== null) consoleSessionId.textContent = shortSessionCode()
    const rate = readAppTps()
    if (consoleTpsVal !== null) {
      consoleTpsVal.textContent = rate !== null && rate >= 0.05 ? rate.toFixed(rate >= 100 ? 0 : 1) + ' T/S' : ''
    }
    if (consoleBusFill !== null) {
      const pct = working ? Math.max(16, Math.min(100, ((rate ?? 120) / 360) * 100)) : 0
      consoleBusFill.style.width = pct.toFixed(1) + '%'
    }
    window.__dsh550cLiveTps = { rate: working ? (rate ?? null) : null, working, estimated: false, at: Date.now() }
    syncWbTelemetry(window.__dsh550cLiveTps)
    syncOpsTps(window.__dsh550cLiveTps)
    try {
      window.dispatchEvent(new CustomEvent('dsh550c:tps', { detail: window.__dsh550cLiveTps }))
    } catch { /* ignore */ }
  }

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
    if (disposed || document.hidden || wbDockClock === null) return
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
    if (disposed || wbSidebar === null) return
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
      if (disposed) { wbRaf = null; return }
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
      if (wbOvLog === null || disposed) return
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
      if (disposed) return
      if (wbOverlay !== null) wbOverlay.setAttribute('data-state', 'handoff')
      if (wbIdBar !== null) wbIdBar.setAttribute('data-state', 'streaming')
      if (wbDock !== null) wbDock.setAttribute('data-state', 'streaming')
    }, 325))

    wbTimers.push(window.setTimeout(() => {
      if (disposed) return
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
    if (disposed || wbSidebar === null || wbRoot === null) return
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
    if (!options.sidebar || disposed) return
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
      syncOpsPermit()
    }
  }
  if (typeof document.addEventListener === 'function') document.addEventListener('keydown', onWbKeyDown)
  if (typeof window.addEventListener === 'function') window.addEventListener('storage', onWbStorage)
  if (options.sidebar) wbClockTimer = window.setInterval(syncWbClock, 1000)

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

  const OPS_VERT_SRC = `
    attribute vec2 a_pos;
    void main() {
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `

  // 实时 3D《流浪地球》“再见太阳系”侧视推进 GLSL 着色器（写实深蓝地表与大陆 + 左侧日照冰雾晨昏线 + 右侧弧形行星发动机群火炬带 + 向右拖曳的域扭曲丝绸蓝紫电离尾焰 + 远景孤星）
  const OPS_FRAG_SRC = `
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
  const OPS_PT_VERT_SRC = `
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

  const OPS_PT_FRAG_SRC = `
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
  const buildOpsParticleData = () => {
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
    if (disposed || document.hidden || opsRoot === null || !opsRoot.isConnected) return false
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
    const vs = compile(gl.VERTEX_SHADER, OPS_VERT_SRC)
    const fs = compile(gl.FRAGMENT_SHADER, OPS_FRAG_SRC)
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
    const pvs = compile(gl.VERTEX_SHADER, OPS_PT_VERT_SRC)
    const pfs = compile(gl.FRAGMENT_SHADER, OPS_PT_FRAG_SRC)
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
        const built = buildOpsParticleData()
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
    if (disposed) { opsRaf = null; return }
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
    const panel = document.querySelector('[data-rightbar-col]')
    if (panel === null || panel.clientWidth < 120) return
    let target = null
    let el = panel.querySelector('[class*="_guide"]') ?? panel.querySelector('[class*="tabBody"]')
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
      if (wbCollapsed === true && wbSidebar !== null) {
        const tgl = wbSidebar.querySelector('[class*="_toggle"]')
        if (tgl && typeof tgl.click === 'function') tgl.click()
      } else {
        triggerWbStream()
      }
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
    if (!options.sidebar || disposed) return
    const panel = document.querySelector('[data-rightbar-col]')
    if (panel === null) {
      if (opsRoot !== null && opsRoot.parentElement !== null) opsRoot.remove()
      return
    }
    const inGuide = panel.querySelector('[class*="_guide"]') !== null
    if (!inGuide) {
      if (opsRoot !== null && opsRoot.parentElement !== null) opsRoot.remove()
      return
    }
    const host = panel.querySelector('[class*="tabBody"]') ?? panel.querySelector('[class*="_tabHostBody"]')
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

  const runPass = () => {
    if (disposed) return
    attachEarth()
    applyBrandTakeover()
    attachUegComposer()
    attachUegSidebar()
    attachUegRightbar()
  }

  runPass()
  syncUegTelemetry()

  if (document.body !== null) {
    let queued = false
    observer = new MutationObserver(() => {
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
    tpsTimer = window.setInterval(syncUegTelemetry, 450)
  }

  const onVis = () => {
    syncEarthPlayback()
    if (!document.hidden) {
      syncUegTelemetry()
      syncWbClock()
      if (isOpsVisible()) {
        syncOpsReadouts()
        void pollOpsMetrics()
      }
    }
  }
  document.addEventListener('visibilitychange', onVis)

  return {
    sync() {
      syncEarthPlayback()
      runPass()
    },
    syncBackdrop(mode) {
      options.backdrop = mode
      attachEarth()
      syncEarthPlayback()
      syncOpsBackdropBtn()
    },
    syncPalette(palId) {
      const nextId =
        palId ||
        (typeof document !== 'undefined' ? document.documentElement.getAttribute('data-ueg-palette') : null) ||
        'obsidian'
      const changed = nextId !== currentPaletteId
      syncWbPaletteDots(nextId)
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
    stop() {
      disposed = true
      clearWbSequence()
      clearWbRowStamps()
      restoreOpsScroll()
      document.removeEventListener('visibilitychange', onVis)
      if (typeof document.removeEventListener === 'function') document.removeEventListener('keydown', onWbKeyDown)
      if (typeof window.removeEventListener === 'function') window.removeEventListener('storage', onWbStorage)
      if (observer !== null) { observer.disconnect(); observer = null }
      if (wbAttrObserver !== null) { wbAttrObserver.disconnect(); wbAttrObserver = null }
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
      if (tpsTimer !== null) { window.clearInterval(tpsTimer); tpsTimer = null }
      if (wbClockTimer !== null) { window.clearInterval(wbClockTimer); wbClockTimer = null }
      if (opsPollTimer !== null) { window.clearInterval(opsPollTimer); opsPollTimer = null }
      if (opsClockTimer !== null) { window.clearInterval(opsClockTimer); opsClockTimer = null }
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
