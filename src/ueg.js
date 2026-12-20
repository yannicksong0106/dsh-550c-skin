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
