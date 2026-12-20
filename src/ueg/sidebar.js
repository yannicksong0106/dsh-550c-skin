/**
 * UEG 左侧便携式身份工作台：620ms 核验流式加载、通行证抽屉、二维码与底栏遥测坞。
 */
function createUegSidebarWorkbench(rt) {
  const { options, isDisposed, trackStamp, created, reducedMotion, shortSessionCode, onPermitChanged } = rt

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
    if (isDisposed() || document.hidden || wbDockClock === null) return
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
    if (isDisposed() || wbSidebar === null) return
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
      if (isDisposed()) { wbRaf = null; return }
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
      if (wbOvLog === null || isDisposed()) return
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
      if (isDisposed()) return
      if (wbOverlay !== null) wbOverlay.setAttribute('data-state', 'handoff')
      if (wbIdBar !== null) wbIdBar.setAttribute('data-state', 'streaming')
      if (wbDock !== null) wbDock.setAttribute('data-state', 'streaming')
    }, 325))

    wbTimers.push(window.setTimeout(() => {
      if (isDisposed()) return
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
    if (isDisposed() || wbSidebar === null || wbRoot === null) return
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
    if (!options.sidebar || isDisposed()) return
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
      onPermitChanged()
    }
  }
  if (typeof document.addEventListener === 'function') document.addEventListener('keydown', onWbKeyDown)
  if (typeof window.addEventListener === 'function') window.addEventListener('storage', onWbStorage)
  if (options.sidebar) wbClockTimer = window.setInterval(syncWbClock, 1000)

  return {
    attach: attachUegSidebar,
    syncTelemetry: syncWbTelemetry,
    syncClock: syncWbClock,
    syncPaletteDots: syncWbPaletteDots,
    getPaletteId: () => currentPaletteId,
    replayPermitStream() {
      if (wbCollapsed === true && wbSidebar !== null) {
        const tgl = wbSidebar.querySelector('[class*="_toggle"]')
        if (tgl && typeof tgl.click === 'function') tgl.click()
      } else {
        triggerWbStream()
      }
    },
    stop() {
      clearWbSequence()
      clearWbRowStamps()
      if (typeof document.removeEventListener === 'function') document.removeEventListener('keydown', onWbKeyDown)
      if (typeof window.removeEventListener === 'function') window.removeEventListener('storage', onWbStorage)
      if (wbAttrObserver !== null) { wbAttrObserver.disconnect(); wbAttrObserver = null }
      if (wbClockTimer !== null) { window.clearInterval(wbClockTimer); wbClockTimer = null }
    },
  }
}
