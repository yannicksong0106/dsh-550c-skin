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
function mountDashboard() {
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

  const head = make('div', 'c-dash-head', root)
  make('span', 'c-dash-head-title', head).textContent = 'PANEL / START'
  const clock = make('b', 'c-dash-clock', head)

  const globeBox = make('div', 'c-dash-globe', root)
  const canvas = make('canvas', 'c-dash-canvas', globeBox)
  const globeLabel = make('div', 'c-dash-globe-label', globeBox)
  globeLabel.textContent = 'PLANETARY NETWORK'
  const globeSpeed = make('div', 'c-dash-globe-speed', globeBox)

  const linkCard = make('div', 'c-dash-card', root)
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

  const sysCard = make('div', 'c-dash-card', root)
  make('div', 'c-dash-card-label', sysCard).textContent = 'SYSTEM LOAD'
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
  const resize = () => {
    const rect = canvas.getBoundingClientRect()
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    size = Math.max(1, Math.round(rect.width * dpr))
    canvas.width = size
    canvas.height = size
    ctx2d = canvas.getContext('2d')
  }

  const drawGlobe = (ms) => {
    if (ctx2d === null || size === 0) return
    const half = size / 2
    const radius = half - size * 0.06
    ctx2d.clearRect(0, 0, size, size)
    const shade = ctx2d.createRadialGradient(half - radius * 0.38, half - radius * 0.38, radius * 0.05, half, half, radius)
    shade.addColorStop(0, hexToRgba(palette.bright, 0.1))
    shade.addColorStop(1, hexToRgba(palette.amber, 0.02))
    ctx2d.beginPath()
    ctx2d.arc(half, half, radius, 0, 6.2832)
    ctx2d.fillStyle = shade
    ctx2d.fill()
    ctx2d.strokeStyle = hexToRgba(palette.amber, 0.22)
    ctx2d.lineWidth = Math.max(1, size / 180)
    ctx2d.stroke()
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
  const fitMatrix = () => {
    const width = root.clientWidth
    if (width === 0 || state.threads === 0) return
    const wide = width > 460
    if (wide) root.dataset.wide = 'on'
    else delete root.dataset.wide
    const perRow = wide ? 16 : 8
    rebuildMatrix(state.threads, perRow)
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
  const frame = (ms) => {
    raf = window.requestAnimationFrame(frame)
    drawGlobe(ms)
  }

  /* ── mount / re-mount ─────────────────────────────────────────────────── */
  let host = null
  let inserted = false
  const attach = () => {
    // 插到面板的**内容区**（tabHostBody），不是 panelBody —— 后者是个 flex 行，
    // 里面还并排放着 panel 的 surface；插在那儿会变成"多出来的一栏"。
    const next = document.querySelector('[data-rightbar-col] [class*="_tabHostBody"]')
      ?? document.querySelector('[data-rightbar-col] [class*="_panelBody"]')
    if (next === null) {
      if (host !== null) { root.remove(); host = null; inserted = false }
      return
    }
    if (next !== host) {
      host = next
      inserted = false
    }
    if (!inserted || root.parentElement !== host) {
      host.insertBefore(root, host.firstChild)
      inserted = true
      resize()
      fitMatrix()
    }
  }

  const paletteObserver = new MutationObserver(() => readPalette())
  paletteObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-550c', 'data-550c-tone'] })

  const observer = new MutationObserver(() => attach())
  attach()
  observer.observe(document.body, { childList: true, subtree: true })

  resize()
  renderState()
  void poll()
  pollTimer = window.setInterval(() => { void poll(); renderState() }, 1500)
  raf = window.requestAnimationFrame(frame)

  return function stop() {
    observer.disconnect()
    paletteObserver.disconnect()
    if (pollTimer !== null) window.clearInterval(pollTimer)
    if (raf !== null) window.cancelAnimationFrame(raf)
    for (const node of created) node.remove()
    root.remove()
  }
}

