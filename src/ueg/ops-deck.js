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
