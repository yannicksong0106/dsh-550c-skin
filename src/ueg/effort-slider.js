/** The two edges of each ribbon share their endpoints, but bend independently. */
function createUegEffortTrail() {
  const element = tag => document.createElementNS('http://www.w3.org/2000/svg', tag)
  const trail = element('svg')
  trail.setAttribute('viewBox', '0 -12 200 24')
  trail.setAttribute('preserveAspectRatio', 'none')
  trail.setAttribute('fill', 'none')
  trail.setAttribute('stroke', 'currentColor')
  trail.setAttribute('stroke-linecap', 'round')
  const ribbons = [
    ['C95 0 81 -14 137 -3 S169 2 200 0', 'C60 1 88 -3 137 -2 S197 0 200 0'],
    ['C32 1 52 11 95 2 S176 -5 200 0', 'C31 0 62 6 110 0 S157 -1 200 0'],
  ]
  for (const [edge, inner] of ribbons) {
    const group = element('g')
    const strip = element('path')
    strip.setAttribute('d', 'M0 0 ' + edge + ' M0 0 ' + inner)
    strip.setAttribute('fill', 'currentColor')
    strip.setAttribute('fill-rule', 'evenodd')
    strip.setAttribute('stroke', 'none')
    strip.setAttribute('opacity', '.24')
    const line = element('path')
    line.setAttribute('d', 'M0 0 ' + edge)
    line.setAttribute('vector-effect', 'non-scaling-stroke')
    const filament = element('path')
    filament.setAttribute('d', 'M0 0 ' + inner)
    filament.setAttribute('vector-effect', 'non-scaling-stroke')
    filament.setAttribute('stroke-width', '.55')
    filament.setAttribute('opacity', '.62')
    const glint = element('path')
    glint.setAttribute('d', 'M0 0 ' + edge)
    glint.setAttribute('pathLength', '200')
    glint.setAttribute('stroke-dasharray', '10 190')
    glint.setAttribute('stroke', 'white')
    group.append(strip, line, filament, glint)
    trail.appendChild(group)
  }
  return trail
}

/** The native range handles dragging, keyboard input and accessibility. */
function createUegEffortSlider(card) {
  const slider = document.createElement('div')
  slider.className = 'c-ueg-effort'
  slider.hidden = true
  const caption = document.createElement('span')
  caption.className = 'c-ueg-effort-caption'
  caption.textContent = '算力'
  caption.setAttribute('aria-hidden', 'true')
  const track = document.createElement('div')
  track.className = 'c-ueg-effort-track'
  const rail = document.createElement('div')
  rail.className = 'c-ueg-effort-rail'
  rail.setAttribute('aria-hidden', 'true')
  const marks = document.createElement('div')
  marks.className = 'c-ueg-effort-marks'
  const wake = document.createElement('div')
  wake.className = 'c-ueg-effort-wake'
  const planet = document.createElement('span')
  planet.className = 'c-ueg-effort-planet'
  const earth = document.createElement('video')
  earth.muted = true
  earth.playsInline = true
  earth.preload = 'auto'
  earth.tabIndex = -1
  earth.addEventListener('loadeddata', () => { planet.dataset.ready = 'true' })
  earth.addEventListener('error', () => { planet.dataset.ready = 'false' })
  planet.appendChild(earth)
  wake.append(createUegEffortTrail(), planet)
  rail.append(marks, wake)
  const readout = document.createElement('span')
  readout.className = 'c-ueg-effort-now'
  readout.setAttribute('aria-hidden', 'true')
  const range = document.createElement('input')
  range.className = 'c-ueg-effort-range'
  range.type = 'range'
  range.min = '0'
  range.step = '1'
  range.setAttribute('aria-label', '算力（思考强度）')
  track.append(rail, range)
  slider.append(caption, track, readout)
  let row = null
  let trailing = null
  let stopped = false
  let menu = null
  let effortItem = null

  // DSH cycles through button refs, including display:none entries. Skip the
  // replaced row so the arrow keys can still reach the other menu actions.
  function onMenuKey(event) {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
    const items = Array.from(menu.querySelectorAll('button'))
      .filter(item => !item.disabled && item.offsetWidth > 0)
    if (!items.length) return
    const index = items.indexOf(document.activeElement)
    const step = event.key === 'ArrowDown' ? 1 : -1
    event.preventDefault()
    event.stopPropagation()
    const start = index < 0 && step < 0 ? 0 : index
    items[(start + step + items.length) % items.length].focus()
  }

  function clearMenu() {
    menu?.removeEventListener('keydown', onMenuKey, true)
    effortItem?.removeAttribute('data-ueg-effort-item')
    menu = effortItem = null
  }

  function syncMenu() {
    if (stopped || slider.hidden || !slider.isConnected) return clearMenu()
    const button = trailing?.querySelector('[class*="_triggerEffort"]')?.closest('button')
    if (!button || button.getAttribute('aria-expanded') === 'false') return clearMenu()
    const id = button.getAttribute('aria-controls')
    const root = (id && document.getElementById(id)) || document.querySelector('[data-model-menu]')
    if (!root) return clearMenu()
    const label = Array.from(root.querySelectorAll('[class*="_cellLabel"]'))
      .find(node => /^(?:推理等级|推理强度|思考强度|(?:reasoning )?effort|reasoning level)$/i.test(node.textContent.trim()))
    const item = label?.closest('button') ?? label?.parentElement
    if (item && item === effortItem && root === menu) return
    clearMenu()
    if (!item) return
    menu = root
    effortItem = item
    item.setAttribute('data-ueg-effort-item', '')
    menu.addEventListener('keydown', onMenuKey, true)
  }

  // DSH can switch either group to icons independently. Fit the slider in the
  // actual gap, including both row gaps even when it is currently stacked.
  function position() {
    if (stopped || !row?.isConnected) return
    const style = window.getComputedStyle(row)
    const px = value => parseFloat(value) || 0
    let space = row.clientWidth - px(style.paddingLeft) - px(style.paddingRight)
    for (const child of row.children) {
      if (child !== slider && child.offsetWidth) space -= child.offsetWidth + px(style.columnGap)
    }
    const stacked = space < 168 + Math.max(0, stops.length - 4) * 22
    const parent = stacked ? row.parentElement : row
    const anchor = stacked ? row : trailing
    slider.dataset.stacked = String(stacked)
    if (slider.parentElement !== parent) parent.insertBefore(slider, anchor)
  }
  const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(position) : null
  function attach() {
    const next = card.querySelector('[class*="_trailing"]')
    const parent = next?.parentElement
    if (!parent?.matches('[class*="_row"]')) {
      clearMenu()
      resize?.disconnect()
      row = trailing = null
      slider.remove()
      return
    }
    if (next === trailing && parent === row && slider.isConnected) return
    resize?.disconnect()
    row = parent
    trailing = next
    position()
    resize?.observe(row)
    for (const child of row.children) if (child !== slider) resize?.observe(child)
    sync(true)
  }

  let stops = []
  let model = null
  let lastRender = null
  let retryAfter = 0
  let preview = false
  let drag = null
  let pending = null
  let applying = false
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  function playThrust() {
    if (earth.paused && !reduced.matches && !document.hidden && !slider.hidden) {
      earth.play().catch(() => {}) // Keep the first frame if playback is blocked.
    }
  }
  function updateMotion() {
    if (reduced.matches || document.hidden) earth.pause?.()
  }
  reduced.addEventListener?.('change', updateMotion)
  document.addEventListener('visibilitychange', updateMotion)
  const modelKey = () => {
    const { providerId, modelId } = readComposerModelSelection(card)
    return JSON.stringify([providerId, modelId || readComposerModelName(card)])
  }
  const detached = () => stopped || !slider.isConnected || !trailing?.isConnected
  const cancelled = () => detached() || model !== modelKey()
  const selected = () => matchEffortStopIndex(stops, readComposerEffortLabel(card))

  const shortNames = {
    off: '关', default: '默认', minimal: '极低', low: '低',
    medium: '中', high: '高', xhigh: '超高', max: '最大',
  }
  let marksKey = null
  function renderStops() {
    const key = effortStopsKey(stops)
    if (key === marksKey) return
    marksKey = key
    marks.replaceChildren(...stops.map((stop) => {
      const mark = document.createElement('span')
      mark.dataset.label = shortNames[stop.canonical] ?? stop.name
      return mark
    }))
    range.max = String(stops.length - 1)
    // Keep neighbouring stops clickable on compact, many-stop rails.
    track.style.setProperty('--radius', 'min(16px, ' + 50 / stops.length + '%)')
    position()
  }

  let current = null
  let target = 0
  let velocity = 0
  let frame = null
  let lastTime = 0
  function drawPlanet(fraction) {
    current = fraction
    const position = fraction * 100 + '%'
    wake.style.width = position
    marks.style.setProperty('--passed', position)
  }

  // Exact critically damped spring step in seconds. Tighter under the pointer,
  // slower on release. Clamp the approach so an abrupt reversal can't overshoot.
  function advance(now) {
    const dt = Math.max(0, (now - lastTime) / 1000)
    lastTime = now
    const omega = drag ? 66 : 34
    const distance = current - target
    const impulse = velocity + omega * distance
    const decay = Math.exp(-omega * dt)
    const remaining = (distance + impulse * dt) * decay
    if (reduced.matches || Math.abs(remaining) < 0.0004 || distance * remaining <= 0) {
      frame = null
      velocity = 0
      drawPlanet(target)
      return
    }
    velocity = (velocity - omega * impulse * dt) * decay
    drawPlanet(target + remaining)
    frame = window.requestAnimationFrame(advance)
  }

  function movePlanet(fraction, immediate = false) {
    target = fraction
    if (immediate || current === null || reduced.matches || !window.requestAnimationFrame) {
      if (frame !== null) window.cancelAnimationFrame(frame)
      frame = null
      velocity = 0
      drawPlanet(target)
      return
    }
    if ((target - current) * velocity < 0) velocity = 0
    if (frame === null && current !== target) {
      lastTime = performance.now()
      frame = window.requestAnimationFrame(advance)
    }
  }

  function paint(index) {
    range.value = String(index)
    range.title = '算力 · ' + stops[index].name
    readout.textContent = marks.children[index].dataset.label
    range.setAttribute('aria-valuetext', readout.textContent)
    slider.dataset.level = effortHeatLevel(stops, index)
    if (!drag?.moving) movePlanet(index / (stops.length - 1))
    for (let i = 0; i < marks.children.length; i++) {
      marks.children[i].dataset.selected = String(i === index)
    }
  }

  // Reuse the console's telemetry tick. Never move the thumb under the pointer.
  function sync(force = false) {
    if (detached() || applying) return
    if (preview && !cancelled()) return
    preview = false
    if (drag) earth.loop = false
    drag = null
    const previousModel = model
    model = modelKey()
    const label = readComposerEffortLabel(card)
    const stamp = JSON.stringify([model, label])
    if (!force && stamp === lastRender && Date.now() < retryAfter) return
    const resolved = resolveComposerEffortStops(card)
    // The catalog subscription invalidates a known model. Unresolved models
    // can retry on the same cadence as the shared catalog fetcher.
    retryAfter = resolved.source === 'catalog' ? Infinity : Date.now() + 8000
    lastRender = stamp
    stops = resolved.stops
    const index = matchEffortStopIndex(stops, label)
    slider.hidden = !resolved.available || stops.length < 2 || index === null
    syncMenu()
    if (slider.hidden) {
      earth.pause?.()
      return
    }
    if (!earth.src) earth.src = UEG_ASSETS.finaleEarth
    if (model !== previousModel || marksKey !== effortStopsKey(stops)) {
      movePlanet(index / (stops.length - 1), true)
    }
    renderStops()
    paint(index)
  }

  // Only the position interpolates between stops. The native input remains
  // the source of truth for the preview label and the committed value.
  range.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || cancelled()) return
    const { left, width } = rail.getBoundingClientRect()
    if (width <= 0) return
    drag = { id: event.pointerId, left, width }
    earth.loop = true
    playThrust()
    preview = true
    lastRender = null
  })
  range.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return
    drag.moving = true
    const fraction = Math.max(0, Math.min(1, (event.clientX - drag.left) / drag.width))
    const intervals = stops.length - 1
    const delta = fraction - Math.round(fraction * intervals) / intervals
    // Ease into a shallow detent without crossing a neighbouring selection.
    const radius = Math.min(14 / drag.width, 0.28 / intervals)
    const pull = Math.max(0, 1 - Math.abs(delta) / radius)
    movePlanet(fraction - delta * 0.85 * pull * pull * (3 - 2 * pull))
  })
  range.addEventListener('input', () => {
    if (cancelled()) return sync()
    playThrust()
    preview = true
    lastRender = null
    paint(Number(range.value))
  })
  // A drag back to its starting stop may finish without a change event.
  function release() {
    preview = false
    drag = null
    earth.loop = false
    if (!slider.hidden) movePlanet(Number(range.value) / (stops.length - 1))
  }
  range.addEventListener('pointerup', release)
  range.addEventListener('pointercancel', () => { release(); sync() })
  range.addEventListener('change', async () => {
    release()
    if (cancelled() || slider.hidden) return sync()
    lastRender = null
    pending = stops[Number(range.value)]
    if (applying) return
    applying = true
    try {
      // Native menu clicks must be serial. Keep only the latest queued detent.
      while (pending && !cancelled()) {
        const target = pending
        pending = null
        if (stops[selected()]?.id === target.id) continue
        await driveEffortMenu(target, {
          getHost: () => card,
          getStops: () => stops,
          sleep: (ms) => new Promise((done) => window.setTimeout(done, ms)),
          isCancelled: cancelled,
        })
      }
    } catch (error) {
      if (!detached()) console.warn('UEG 思考强度切换失败', error)
    } finally {
      pending = null
      applying = false
      sync()
    }
  })
  return {
    attach,
    sync,
    syncMenu,
    stop() {
      stopped = true
      clearMenu()
      if (frame !== null) window.cancelAnimationFrame(frame)
      reduced.removeEventListener?.('change', updateMotion)
      document.removeEventListener('visibilitychange', updateMotion)
      earth.pause?.()
      earth.removeAttribute('src')
      earth.load?.()
      resize?.disconnect()
      slider.remove()
    },
  }
}
