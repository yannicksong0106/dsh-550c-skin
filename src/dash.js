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

