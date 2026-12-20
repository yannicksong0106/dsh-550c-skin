/**
 * 动态推理档位引擎与 550C / UEG 双端接线验证（对应 dsh-550c-skin#4）。
 */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import vm from 'node:vm'
import { findLatestDshScope, readSkinCss, readUegSource } from '../scripts/sources.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const effortSrc = readFileSync(resolve(root, 'src/effort.js'), 'utf8')
const cssSrc = readSkinCss(root)
const clientSrc = readFileSync(resolve(root, 'src/client.js'), 'utf8')
const uegSrc = readUegSource(root)

function createMiniDom() {
  class MiniEl {
    constructor(tag) {
      this.tagName = tag.toUpperCase()
      this.className = ''
      this.textContent = ''
      this.title = ''
      this.tabIndex = 0
      this.parentElement = null
      this.children = []
      this.dataset = {}
      this.style = {
        setProperty() {},
        removeProperty() {},
      }
      this._attrs = new Map()
      this._listeners = new Map()
      this.clicked = 0
    }
    get firstChild() { return this.children[0] ?? null }
    get isConnected() {
      let cur = this
      while (cur) {
        if (cur === doc.documentElement) return true
        cur = cur.parentElement
      }
      return false
    }
    setAttribute(k, v) { this._attrs.set(k, String(v)) }
    getAttribute(k) { return this._attrs.has(k) ? this._attrs.get(k) : null }
    hasAttribute(k) { return this._attrs.has(k) }
    removeAttribute(k) { this._attrs.delete(k) }
    appendChild(child) {
      if (child.parentElement) child.remove()
      child.parentElement = this
      this.children.push(child)
      return child
    }
    insertBefore(child, ref) {
      if (child.parentElement) child.remove()
      const idx = ref ? this.children.indexOf(ref) : -1
      child.parentElement = this
      if (idx === -1) this.children.push(child)
      else this.children.splice(idx, 0, child)
      return child
    }
    append(...nodes) {
      for (const n of nodes) this.appendChild(n)
    }
    replaceChildren(...nodes) {
      for (const ch of [...this.children]) ch.remove()
      for (const n of nodes) this.appendChild(n)
    }
    remove() {
      if (!this.parentElement) return
      const idx = this.parentElement.children.indexOf(this)
      if (idx >= 0) this.parentElement.children.splice(idx, 1)
      this.parentElement = null
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, [])
      this._listeners.get(type).push(fn)
    }
    removeEventListener(type, fn) {
      const list = this._listeners.get(type)
      if (!list) return
      const idx = list.indexOf(fn)
      if (idx >= 0) list.splice(idx, 1)
    }
    dispatchEvent(ev) {
      for (const fn of this._listeners.get(ev.type) ?? []) fn(ev)
    }
    click() {
      this.clicked += 1
      this.dispatchEvent({ type: 'click', target: this })
    }
    getBoundingClientRect() { return { left: 0, width: 200, top: 0, height: 22 } }
    matches(singleSel) {
      const s = singleSel.trim()
      if (s.startsWith(':scope > ')) return this.matches(s.slice(9))
      if (s === 'button[aria-haspopup="menu"]') {
        return this.tagName === 'BUTTON' && this.getAttribute('aria-haspopup') === 'menu'
      }
      if (s === 'button[role="menuitem"]') {
        return this.tagName === 'BUTTON' && this.getAttribute('role') === 'menuitem'
      }
      if (s === '[data-provider-id][data-model-id]') {
        return this.hasAttribute('data-provider-id') && this.hasAttribute('data-model-id')
      }
      if (s === 'button') return this.tagName === 'BUTTON'
      if (s === '[role="menuitemradio"]') return this.getAttribute('role') === 'menuitemradio'
      const attrSub = /^\[class\*=['"]([^'"]+)['"]\]$/.exec(s)
      if (attrSub) return this.className.includes(attrSub[1])
      const attrExact = /^\[([a-z0-9-]+)\]$/.exec(s)
      if (attrExact) return this.hasAttribute(attrExact[1])
      if (s.startsWith('.')) return this.className.split(/\s+/).includes(s.slice(1))
      return false
    }
    closest(sel) {
      let cur = this
      while (cur) {
        if (cur.matches(sel)) return cur
        cur = cur.parentElement
      }
      return null
    }
    querySelectorAll(sel) {
      const parts = sel.split(',').map((p) => p.trim())
      const directOnly = parts.length === 1 && parts[0].startsWith(':scope > ')
      const out = []
      const walk = (node) => {
        for (const ch of node.children) {
          if (parts.some((p) => ch.matches(p))) out.push(ch)
          if (!directOnly) walk(ch)
        }
      }
      walk(this)
      return out
    }
    querySelector(sel) { return this.querySelectorAll(sel)[0] ?? null }
  }

  const documentElement = new MiniEl('html')
  const body = new MiniEl('body')
  documentElement.appendChild(body)
  const doc = {
    documentElement,
    body,
    hidden: false,
    createElement: (tag) => new MiniEl(tag),
    createElementNS: (_, tag) => new MiniEl(tag),
    querySelectorAll: (sel) => documentElement.querySelectorAll(sel),
    querySelector: (sel) => documentElement.querySelector(sel),
    addEventListener() {},
    removeEventListener() {},
  }
  return { doc, MiniEl }
}

function loadEffortSandbox(extraSource = '') {
  const { doc, MiniEl } = createMiniDom()
  const win = {
    document: doc,
    localStorage: { getItem: () => null, setItem() {} },
    location: { pathname: '/chat/test', search: '' },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
    setInterval: () => 1,
    clearInterval() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    matchMedia: () => ({ matches: false }),
    getComputedStyle: () => ({ position: 'static', getPropertyValue: () => '' }),
  }
  const sandbox = {
    window: win,
    document: doc,
    console,
    performance: { now: () => Date.now() },
    MutationObserver: class { observe() {} disconnect() {} },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail } },
    setTimeout: globalThis.setTimeout.bind(globalThis),
    clearTimeout: globalThis.clearTimeout.bind(globalThis),
  }
  vm.createContext(sandbox)
  vm.runInContext(
    effortSrc +
      '\n' +
      extraSource +
      `\n;globalThis.__api = {
        DEFAULT_EFFORT_STOPS,
        buildEffortStops,
        effortStopsKey,
        effortHeatLevel,
        effortDetentRadius,
        matchEffortStopIndex,
        attachEffortCatalog,
        setEffortCatalogGroupsForTest,
        resetEffortCatalogState,
        readComposerModelName,
        readComposerEffortLabel,
        resolveComposerEffortStops,
        markEffortCells,
        clearEffortCellMarks,
        driveEffortMenu,
        subscribeEffortCatalog,
        mountUegExperience: typeof mountUegExperience === 'function' ? mountUegExperience : null,
      };`,
    sandbox,
  )
  return { api: sandbox.__api, doc, MiniEl, win }
}

function buildComposer(doc, { modelLabel, ariaLabel, effortText }) {
  const card = doc.createElement('div')
  card.setAttribute('data-composer-card', '')
  const row = doc.createElement('div')
  row.className = 'x12_row'
  const tools = doc.createElement('div')
  tools.className = 'x12_tools'
  const trailing = doc.createElement('div')
  trailing.className = 'x12_trailing'

  const trigger = doc.createElement('button')
  trigger.setAttribute('aria-haspopup', 'menu')
  if (ariaLabel) trigger.setAttribute('aria-label', ariaLabel)
  if (modelLabel !== undefined) {
    const lbl = doc.createElement('span')
    lbl.className = 'wq12_triggerLabel'
    lbl.textContent = modelLabel
    trigger.appendChild(lbl)
  }
  let effEl = null
  if (effortText !== undefined) {
    effEl = doc.createElement('span')
    effEl.className = 'wq12_triggerEffort'
    effEl.textContent = effortText
    trigger.appendChild(effEl)
  }

  trailing.appendChild(trigger)
  row.append(tools, trailing)
  card.appendChild(row)
  doc.body.appendChild(card)
  return { card, row, trailing, trigger, effEl }
}

test('6-stop model builds all six stops with 满载 → 超载 escalating order and non-overlapping radius', () => {
  const { api } = loadEffortSandbox()
  const stops = api.buildEffortStops([
    { id: 'off', name: 'Off' },
    { id: 'low', name: 'Low' },
    { id: 'medium', name: 'Medium' },
    { id: 'high', name: 'High' },
    { id: 'xhigh', name: 'XHigh' },
    { id: 'max', name: 'Max' },
  ])
  assert.deepEqual(Array.from(stops, (s) => s.id), ['off', 'low', 'medium', 'high', 'xhigh', 'max'])
  assert.deepEqual(Array.from(stops, (s) => s.label), ['空载', '轻载', '中载', '重载', '满载', '超载'])
  assert.equal(stops[0].load, 0.06)
  assert.equal(stops[5].load, 0.98)
  const spacing = stops[1].load - stops[0].load
  const radius = api.effortDetentRadius(stops)
  assert.ok(radius > 0.04 && radius < spacing * 0.45, `radius ${radius} must stay well below half spacing ${spacing / 2}`)
  assert.equal(api.effortHeatLevel(stops, 0), 'low')
  assert.equal(api.effortHeatLevel(stops, 2), 'mid')
  assert.equal(api.effortHeatLevel(stops, 4), 'high')
  assert.equal(api.effortHeatLevel(stops, 5), 'max')
})

test('classic 4-stop model preserves 空载 / 轻载 / 重载 / 满载 and 0.095 detent radius', () => {
  const { api } = loadEffortSandbox()
  const stops = api.DEFAULT_EFFORT_STOPS
  assert.deepEqual(Array.from(stops, (s) => s.label), ['空载', '轻载', '重载', '满载'])
  assert.equal(api.effortDetentRadius(stops), 0.095)
  assert.deepEqual(
    [0, 1, 2, 3].map((i) => api.effortHeatLevel(stops, i)),
    ['low', 'mid', 'high', 'max'],
  )
})

test('matching prioritizes catalog effort.name and prevents High from colliding with XHigh / Extra High', () => {
  const { api } = loadEffortSandbox()
  const stops = api.buildEffortStops([
    { id: 'off', name: '关闭' },
    { id: 'minimal', name: '极低' },
    { id: 'low', name: '低' },
    { id: 'medium', name: '平衡模式' },
    { id: 'high', name: 'High' },
    { id: 'xhigh', name: 'Extra High' },
    { id: 'max', name: '最高' },
  ])
  assert.equal(api.matchEffortStopIndex(stops, '极低'), 1)
  assert.equal(api.matchEffortStopIndex(stops, '低'), 2)
  assert.equal(api.matchEffortStopIndex(stops, '平衡模式'), 3)
  assert.equal(api.matchEffortStopIndex(stops, 'High'), 4)
  assert.equal(api.matchEffortStopIndex(stops, 'Extra High'), 5)
  assert.equal(api.matchEffortStopIndex(stops, 'XHigh'), 5)
  assert.equal(api.matchEffortStopIndex(stops, '超高'), 5)
  assert.equal(api.matchEffortStopIndex(stops, '最高'), 6)
})

test('DSH 0.3.0-rc.1 remote.models.catalog() and 0.2.x remote.session.modelCatalog() both resolve dynamic stops', async () => {
  // DSH 0.3.0-rc.1 path
  {
    const { api, doc } = loadEffortSandbox()
    let notified = 0
    api.subscribeEffortCatalog(() => { notified += 1 })
    const detach = api.attachEffortCatalog({
      inject(deps, cb) {
        if (deps.includes('remote.models')) {
          cb({
            remote: {
              models: {
                catalog: async () => ({
                  ok: true,
                  value: {
                    groups: [
                      {
                        id: 'custom',
                        name: 'Custom OpenAI',
                        models: [
                          {
                            id: 'gpt-5-custom',
                            name: 'GPT-5 Custom',
                            reasoning: {
                              defaultEffort: 'medium',
                              efforts: [
                                { id: 'off', name: 'Off' },
                                { id: 'low', name: 'Low' },
                                { id: 'medium', name: 'Medium' },
                                { id: 'high', name: 'High' },
                                { id: 'xhigh', name: 'XHigh' },
                                { id: 'max', name: 'Max' },
                              ],
                            },
                          },
                          { id: 'plain-chat', name: 'Plain Chat' },
                        ],
                      },
                    ],
                  },
                }),
              },
            },
          })
        }
        return () => {}
      },
    })
    await new Promise((r) => setTimeout(r, 10))
    assert.ok(notified >= 1)

    const { card } = buildComposer(doc, {
      modelLabel: 'GPT-5 Custom',
      ariaLabel: '选择模型，当前 GPT-5 Custom，推理等级 Medium',
      effortText: 'Medium',
    })
    const res = api.resolveComposerEffortStops(card)
    assert.equal(res.source, 'catalog')
    assert.equal(res.available, true)
    assert.deepEqual(Array.from(res.stops, (s) => s.id), ['off', 'low', 'medium', 'high', 'xhigh', 'max'])
    assert.equal(api.matchEffortStopIndex(res.stops, 'Medium'), 2)
    assert.equal(api.matchEffortStopIndex(res.stops, 'XHigh'), 4)

    // Non-reasoning model reports unavailable
    card.querySelector('[class*="_triggerLabel"]').textContent = 'Plain Chat'
    const resPlain = api.resolveComposerEffortStops(card)
    assert.equal(resPlain.source, 'catalog')
    assert.equal(resPlain.available, false)
    detach()
  }

  // DSH 0.2.x path + aria-label fallback when _triggerLabel absent + providerDefault prepend
  {
    const { api, doc } = loadEffortSandbox()
    const detach = api.attachEffortCatalog({
      remote: {
        session: {
          modelCatalog: async () => ({
            ok: true,
            value: {
              groups: [
                {
                  id: 'deepseek',
                  name: 'DeepSeek',
                  models: [
                    {
                      id: 'ds-v4',
                      name: 'DeepSeek-V4',
                      reasoning: {
                        efforts: [
                          { id: 'off', name: '关闭' },
                          { id: 'medium', name: '中' },
                          { id: 'max', name: '最高' },
                        ],
                      },
                    },
                  ],
                },
              ],
            },
          }),
        },
      },
    })
    await new Promise((r) => setTimeout(r, 10))
    const { card } = buildComposer(doc, {
      ariaLabel: '选择模型，当前 DeepSeek-V4，推理等级 中',
      effortText: '中',
    })
    assert.equal(api.readComposerModelName(card), 'DeepSeek-V4')
    const res = api.resolveComposerEffortStops(card)
    assert.equal(res.source, 'catalog')
    assert.deepEqual(Array.from(res.stops, (s) => s.id), ['default', 'off', 'medium', 'max'])
    assert.deepEqual(Array.from(res.stops, (s) => s.label), ['默认', '空载', '中载', '满载'])
    detach()
  }
})

test('fallback keeps 4 stops when catalog is unavailable and auto-includes inferred medium/xhigh', () => {
  const { api, doc } = loadEffortSandbox()
  const { card, effEl } = buildComposer(doc, {
    modelLabel: 'Unknown Model',
    effortText: 'High',
  })
  const base = api.resolveComposerEffortStops(card)
  assert.equal(base.source, 'fallback')
  assert.deepEqual(Array.from(base.stops, (s) => s.id), ['off', 'low', 'high', 'max'])

  effEl.textContent = 'Medium'
  const withMed = api.resolveComposerEffortStops(card)
  assert.equal(withMed.source, 'inferred')
  assert.deepEqual(Array.from(withMed.stops, (s) => s.id), ['off', 'low', 'medium', 'high', 'max'])
  assert.equal(api.matchEffortStopIndex(withMed.stops, 'Medium'), 2)
})

function buildEffortMenu(api, doc) {
  const { card, trigger, effEl } = buildComposer(doc, {
    modelLabel: 'GPT-5 Custom',
    effortText: 'Low',
  })
  const stops = api.buildEffortStops([
    { id: 'off', name: 'Off' },
    { id: 'low', name: 'Low' },
    { id: 'medium', name: 'Medium' },
    { id: 'high', name: 'High' },
    { id: 'xhigh', name: 'XHigh' },
    { id: 'max', name: 'Max' },
  ])

  let menu = null
  trigger.addEventListener('click', () => {
    if (menu) menu.remove()
    menu = doc.createElement('div')
    menu.className = 'm1_menu'
    const cell = doc.createElement('div')
    cell.className = 'm1_cell'
    const lbl = doc.createElement('span')
    lbl.className = 'm1_cellLabel'
    lbl.textContent = '推理等级'
    cell.appendChild(lbl)
    cell.addEventListener('click', () => {
      menu.replaceChildren()
      for (const s of stops) {
        const opt = doc.createElement('button')
        opt.setAttribute('role', 'menuitemradio')
        opt.className = 'm1_option'
        const nameSpan = doc.createElement('span')
        nameSpan.className = 'm1_modelName'
        nameSpan.textContent = s.name
        opt.appendChild(nameSpan)
        opt.addEventListener('click', () => {
          effEl.textContent = s.name
        })
        menu.appendChild(opt)
      }
    })
    menu.appendChild(cell)
    doc.body.appendChild(menu)
  })
  doc.body.addEventListener('click', () => {
    if (menu) { menu.remove(); menu = null }
  })

  return { card, trigger, effEl, stops }
}

test('driveEffortMenu selects medium & xhigh invisibly and cleans up data-550c-driving', async () => {
  const { api, doc } = loadEffortSandbox()
  const { card, effEl, stops } = buildEffortMenu(api, doc)
  const okMed = await api.driveEffortMenu(stops[2], {
    getHost: () => card,
    getStops: () => stops,
    sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 2))),
  })
  assert.equal(okMed, true)
  assert.equal(effEl.textContent, 'Medium')
  assert.equal(doc.documentElement.hasAttribute('data-550c-driving'), false)

  const okXhigh = await api.driveEffortMenu(stops[4], {
    getHost: () => card,
    getStops: () => stops,
    sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 2))),
  })
  assert.equal(okXhigh, true)
  assert.equal(effEl.textContent, 'XHigh')
  assert.equal(doc.documentElement.hasAttribute('data-550c-driving'), false)
})

test('UEG slider follows the host effort and preserves the underlying controls', () => {
  const { api, doc } = loadEffortSandbox(uegSrc)
  const { card, row } = buildComposer(doc, {
    modelLabel: 'GPT-5 Custom',
    effortText: 'XHigh',
  })
  api.setEffortCatalogGroupsForTest([
    {
      id: 'custom',
      name: 'Custom',
      models: [
        {
          id: 'gpt-5-custom',
          name: 'GPT-5 Custom',
          reasoning: {
            defaultEffort: 'medium',
            efforts: [
              { id: 'off', name: 'Off' },
              { id: 'low', name: 'Low' },
              { id: 'medium', name: 'Medium' },
              { id: 'high', name: 'High' },
              { id: 'xhigh', name: 'XHigh' },
              { id: 'max', name: 'Max' },
            ],
          },
        },
      ],
    },
  ])

  const ueg = api.mountUegExperience({
    palette: 'cobalt',
    backdrop: 'off',
    brand: false,
    console: true,
    sidebar: false,
  })
  assert.ok(card.querySelector('.c-ueg-console-head') !== null, 'UEG must mount frameless console header')
  const slider = card.querySelector('.c-ueg-effort-range')
  assert.equal(slider.type, 'range')
  assert.equal(slider.max, '5')
  assert.equal(slider.value, '4')
  assert.equal(slider.closest('[aria-hidden]'), null)
  assert.equal(slider.getAttribute('aria-label'), '算力（思考强度）')
  const marks = card.querySelector('.c-ueg-effort-marks')
  assert.deepEqual(Array.from(marks.children, mark => mark.dataset.label), ['关', '低', '中', '高', '超高', '最大'])
  assert.equal(marks.children[4].dataset.selected, 'true')
  assert.equal(card.querySelector('.c-ueg-effort-wake').style.width, '80%')
  assert.equal(card.querySelector('.c-ueg-effort-now').textContent, '超高')
  assert.equal(row.children[1].querySelector('.c-ueg-effort-range'), slider)
  const head = card.querySelector('.c-ueg-console-head')
  assert.equal(head.querySelector('.c-ueg-effort'), null)
  assert.ok(head.querySelector('.c-ueg-bus-fill'))
  assert.notEqual(head.querySelector('.c-ueg-bus').hidden, true)
  const suffix = row.querySelector('[class*="_triggerEffort"]')
  suffix.textContent = 'Off'
  ueg.sync()
  assert.equal(slider.value, '0')
  assert.equal(slider.getAttribute('aria-valuetext'), '关')
  assert.equal(marks.children[0].dataset.selected, 'true')
  assert.equal(marks.children[4].dataset.selected, 'false')
  assert.equal(card.querySelector('.c-ueg-effort-wake').style.width, '0%')
  suffix.textContent = ''
  ueg.sync()
  assert.equal(card.querySelector('.c-ueg-effort').hidden, true)
  assert.notEqual(card.querySelector('.c-ueg-bus').hidden, true)
  assert.equal(card.querySelectorAll('.c-ueg-effort-range').length, 1)
  assert.ok(row.querySelector('[class*="_triggerEffort"]') !== null, 'DSH native effort trigger remains intact')

  ueg.stop()
  assert.equal(card.querySelector('.c-ueg-effort'), null)
  assert.equal(card.querySelector('.c-ueg-console-head'), null, 'UEG stop() must clean up console header')
})

function effortSliderFixture() {
  const { api, doc, win } = loadEffortSandbox(uegSrc)
  const { card, trigger, effEl, stops } = buildEffortMenu(api, doc)
  const catalog = efforts => api.setEffortCatalogGroupsForTest([{
    id: 'custom',
    models: [{ id: 'gpt', name: 'GPT-5 Custom', reasoning: { defaultEffort: 'high', efforts } }],
  }])
  catalog(stops)
  win.setTimeout = (fn) => setTimeout(fn, 0)
  const ueg = api.mountUegExperience({ backdrop: 'off', console: true, brand: false, sidebar: false })
  const slider = card.querySelector('.c-ueg-effort-range')
  function input(value) {
    slider.value = String(value)
    slider.dispatchEvent({ type: 'input' })
  }
  // MiniEl.dispatchEvent does not return promises. Await the async handler directly.
  const commit = () => slider._listeners.get('change')[0]()
  return { card, trigger, effEl, stops, catalog, doc, win, ueg, slider, input, commit }
}

test('UEG planet follows the pointer between stops and snaps back on release or cancel', () => {
  const { card, trigger, slider, input, ueg } = effortSliderFixture()
  const wake = card.querySelector('.c-ueg-effort-wake')
  const down = { type: 'pointerdown', isPrimary: true, pointerId: 1, button: 0 }
  slider.dispatchEvent(down)
  slider.dispatchEvent({ type: 'pointermove', pointerId: 1, clientX: 44 })
  const pulled = parseFloat(wake.style.width)
  assert.ok(pulled > 20 && pulled < 22, 'a nearby stop gently attracts the globe')
  slider.dispatchEvent({ type: 'pointerup', pointerId: 1 })
  assert.equal(wake.style.width, '20%')
  slider.dispatchEvent(down)
  slider.dispatchEvent({ type: 'pointermove', pointerId: 1, clientX: 146 })
  input(4)
  ueg.sync()
  assert.equal(wake.style.width, '73%')
  slider.dispatchEvent({ type: 'pointercancel', pointerId: 1 })
  assert.equal(wake.style.width, '20%')
  assert.equal(trigger.clicked, 0)
  ueg.stop()
})

test('UEG finale Earth settles without overshooting on reversal and stops on teardown', () => {
  const { card, win, slider, ueg } = effortSliderFixture()
  const planet = card.querySelector('.c-ueg-effort-planet')
  assert.equal(planet.firstChild.src, '/dsh-550c-skin/assets/ueg-finale-earth.webm')
  const wake = card.querySelector('.c-ueg-effort-wake')
  const position = () => parseFloat(wake.style.width)
  let frame
  win.requestAnimationFrame = cb => { frame = cb; return 1 }
  win.cancelAnimationFrame = () => { frame = null }
  slider.dispatchEvent({ type: 'pointerdown', isPrimary: true, pointerId: 1, button: 0 })
  slider.dispatchEvent({ type: 'pointermove', pointerId: 1, clientX: 200 })
  const t = Date.now()
  frame(t + 16)
  const halfway = position()
  assert.ok(halfway > 20 && halfway < 100)
  slider.dispatchEvent({ type: 'pointermove', pointerId: 1, clientX: 0 })
  frame(t + 32)
  assert.ok(position() > 0 && position() < halfway)
  frame(t + 250)
  assert.equal(position(), 0)
  slider.dispatchEvent({ type: 'pointerup', pointerId: 1 })
  ueg.stop()
  assert.equal(frame, null)
})

test('UEG previews locally, cancels a drag and serializes consecutive changes', async () => {
  const { trigger, effEl, ueg, slider, input, commit } = effortSliderFixture()
  input(4)
  ueg.sync()
  assert.equal(slider.value, '4')
  assert.equal(effEl.textContent, 'Low')
  assert.equal(trigger.clicked, 0)
  slider.dispatchEvent({ type: 'pointercancel' })
  assert.equal(slider.value, '1')
  assert.equal(slider.getAttribute('aria-valuetext'), '低')
  input(2)
  const applying = commit()
  input(3)
  await commit()
  input(5)
  await commit()
  await applying
  assert.equal(effEl.textContent, 'Max')
  assert.equal(trigger.clicked, 2)
  ueg.stop()
})

test('UEG hides the bottom control with a single stop and cancels a stale pending drive', async () => {
  const { card, trigger, stops, catalog, doc, ueg, slider, input, commit } = effortSliderFixture()
  catalog(stops.slice(1, 2))
  ueg.sync()
  assert.equal(card.querySelector('.c-ueg-effort').hidden, true)
  catalog([stops[1], stops[3]])
  ueg.sync()
  assert.equal(slider.max, '1')
  assert.equal(slider.value, '0')
  const marks = card.querySelector('.c-ueg-effort-marks')
  assert.deepEqual(Array.from(marks.children, mark => mark.dataset.label), ['低', '高'])
  input(1)
  assert.equal(card.querySelector('.c-ueg-effort-wake').style.width, '100%')
  assert.equal(card.querySelector('.c-ueg-effort').dataset.level, 'max')
  const drive = commit()
  trigger.firstChild.textContent = 'Other model'
  await drive
  assert.equal(trigger.clicked, 0)
  assert.equal(doc.documentElement.hasAttribute('data-550c-driving'), false)
  trigger.firstChild.textContent = 'GPT-5 Custom'
  ueg.sync()
  input(1)
  const last = commit()
  ueg.stop()
  await last
  assert.equal(trigger.clicked, 0)
  assert.equal(doc.documentElement.hasAttribute('data-550c-driving'), false)
})

test('UEG replaces only the current model menu effort row, restoring it when unavailable or stopped', () => {
  const { doc, trigger, ueg, effEl } = effortSliderFixture()
  function addMenu(labels) {
    const root = doc.createElement('div')
    for (const text of labels) {
      const button = doc.createElement('button')
      button.setAttribute('role', 'menuitem')
      const label = doc.createElement('span')
      label.className = 'dsh_cellLabel'
      label.textContent = text
      button.appendChild(label)
      root.appendChild(button)
    }
    doc.body.appendChild(root)
    return root
  }
  const unrelated = addMenu(['推理等级'])
  const menu = addMenu(['模型', '推理等级', '智能体团队协作'])
  doc.getElementById = id => id === 'chooser' ? menu : null
  trigger.setAttribute('aria-expanded', 'true')
  trigger.setAttribute('aria-controls', 'chooser')
  const marked = () => Array.from(doc.querySelectorAll('[data-ueg-effort-item]'))
  ueg.sync()
  assert.deepEqual(marked(), [menu.children[1]])
  assert.ok(!unrelated.firstChild.hasAttribute('data-ueg-effort-item'))
  effEl.textContent = ''
  ueg.sync()
  assert.equal(marked().length, 0)
  effEl.textContent = 'Low'
  trigger.removeAttribute('aria-controls')
  menu.setAttribute('data-model-menu', '')
  menu.children[1].firstChild.textContent = 'Effort'
  ueg.sync()
  assert.deepEqual(marked(), [menu.children[1]])
  ueg.stop()
  assert.equal(marked().length, 0)
})

test('UEG uses actual toolbar space and moves above the tools only when needed', () => {
  const { card, trigger, ueg, catalog, stops } = effortSliderFixture()
  const trailing = trigger.parentElement
  const row = trailing.parentElement
  row.clientWidth = 590
  row.firstChild.offsetWidth = 140
  trailing.offsetWidth = 90
  catalog(stops.slice(0, 5))
  ueg.sync()
  const control = card.querySelector('.c-ueg-effort')
  assert.equal(control.parentElement, row)
  trailing.offsetWidth = 260
  catalog(stops)
  ueg.sync()
  assert.equal(control.parentElement, card)
  assert.equal(control.dataset.stacked, 'true')
  trailing.offsetWidth = 90
  catalog(stops.slice(0, 5))
  ueg.sync()
  assert.equal(control.parentElement, row)
  ueg.stop()
})

test('exports.inject stays safe and each skin hides only the effort UI it replaces', () => {
  assert.match(clientSrc, /exports\.inject\s*=\s*\['theme',\s*'slots'\]/)
  const cssClean = cssSrc.replace(/\/\*[\s\S]*?\*\//g, '')
  assert.match(cssClean, /html\[data-550c\]:not\(\[data-ueg-skin='on'\]\)\[data-550c-mark='on'\]\s+\[class\*='_triggerEffort'\]/)
  const suffixRules = cssClean.split('\n').filter(line => line.includes('_triggerEffort') && line.includes('data-ueg-skin') && !line.includes(':not([data-ueg-skin'))
  assert.equal(suffixRules.length, 1)
  assert.ok(suffixRules[0].includes('[data-composer-card]:has(.c-ueg-effort:not([hidden]))'))
  assert.ok(cssClean.includes("html[data-550c][data-ueg-skin='on'] [data-ueg-effort-item]"))
  assert.equal(/html\[data-550c\]\s+\[class\*='_triggerEffort'\]/.test(cssClean), false, 'must not globally hide _triggerEffort')
  assert.equal(
    /[A-Za-z0-9]{5,}_(?:triggerEffort|triggerLabel|cell|cellLabel|menu|option|modelName|row|trailing)/.test(effortSrc),
    false,
    'src/effort.js must never contain CSS-module hashes',
  )
})

test('built lib/client.js activates cleanly inside real Cordis v4 with or without remote services', async (t) => {
  const scope = findLatestDshScope('cordis/lib/index.js')
  const cordisPath = scope ? join(scope.dir, 'cordis', 'lib', 'index.js') : null
  if (!cordisPath || !existsSync(cordisPath)) {
    t.skip('local @deepseek-ai/cordis not installed')
    return
  }
  const cordis = await import(pathToFileURL(cordisPath).href)
  const bundle = readFileSync(resolve(root, 'lib/client.js'), 'utf8')

  for (const mode of ['no-remote', 'remote-session', 'remote-models']) {
    let registered = null
    const { doc } = createMiniDom()
    const head = doc.createElement('head')
    doc.documentElement.appendChild(head)
    doc.head = head
    doc.getElementById = () => null
    const store = new Map([
      ['dsh-550c-skin:prefs', JSON.stringify({ scheme: 'ueg', uegPalette: 'arctic', uegConsole: 'on' })],
    ])
    const win = {
      __ModuleLoader__: { load(entry) { registered = entry } },
      document: doc,
      localStorage: {
        getItem: (k) => store.get(k) ?? null,
        setItem: (k, v) => store.set(k, v),
        removeItem: (k) => store.delete(k),
      },
      location: { pathname: '/', search: '' },
      setTimeout: () => 1,
      clearTimeout() {},
      setInterval: () => 1,
      clearInterval() {},
      requestAnimationFrame: () => 1,
      cancelAnimationFrame() {},
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {},
      matchMedia: () => ({ matches: false }),
      getComputedStyle: () => ({ position: 'static', getPropertyValue: () => '' }),
    }
    const sandbox = {
      window: win,
      document: doc,
      console,
      performance: { now: () => 0 },
      MutationObserver: class { observe() {} disconnect() {} },
      ResizeObserver: class { observe() {} disconnect() {} },
      CustomEvent: class {},
      fetch: () => Promise.resolve({ ok: false }),
    }
    sandbox.globalThis = sandbox
    vm.createContext(sandbox)
    vm.runInContext(bundle, sandbox)
    const exp = registered.factory((id) => {
      if (id === 'react') {
        return {
          createElement: () => ({}),
          useState: (v) => [typeof v === 'function' ? v() : v, () => {}],
          useEffect() {},
        }
      }
      throw new Error('unexpected require: ' + id)
    })

    const rootCtx = new cordis.Context()
    rootCtx.provide('theme', {
      register: () => () => {},
      setTheme() {},
      getTheme: () => ({ active: { colorScheme: 'light' }, preference: 'light' }),
    })
    let registeredRows = 0
    rootCtx.provide('slots', {
      inject: (_name, fn) => {
        registeredRows += 1
        return fn()
      },
      register: () => () => {},
    })
    let catalogCalls = 0
    if (mode === 'remote-session') {
      rootCtx.provide('remote', {})
      rootCtx.provide('remote.session', {
        modelCatalog: async () => {
          catalogCalls += 1
          return { ok: true, value: { groups: [] } }
        },
      })
    } else if (mode === 'remote-models') {
      rootCtx.provide('remote', {})
      rootCtx.provide('remote.models', {
        catalog: async () => {
          catalogCalls += 1
          return { ok: true, value: { groups: [] } }
        },
      })
    }

    const errors = []
    rootCtx.on('internal/error', (err) => errors.push(err))
    const fiber = rootCtx.plugin(exp)
    await new Promise((r) => setTimeout(r, 60))
    assert.deepEqual(errors, [], `Cordis errors in mode ${mode}`)
    assert.equal(fiber.state, 2, `skin fiber must be ACTIVE (2) in mode ${mode}, got ${fiber.state}`)
    assert.ok(registeredRows >= 10, `skin settings rows must register in mode ${mode}`)
    assert.equal(doc.documentElement.getAttribute('data-ueg-skin'), 'on', `UEG skin must activate in mode ${mode}`)
    if (mode !== 'no-remote') {
      assert.equal(catalogCalls, 1, `catalog RPC must be called once in mode ${mode}`)
    }
    await fiber.dispose()
  }
})

test('DSH 0.3.0-rc.3 ModelSelect: data-provider-id/data-model-id badge lookup, OFF_HIDDEN_PROVIDERS, [data-model-menu] & remote.$on', async () => {
  const { api, doc } = loadEffortSandbox()
  const events = new Map()
  let catalogVersion = 1
  const catalogV1 = [
    {
      id: 'deepseek-official',
      models: [
        {
          id: 'deepseek-reasoner',
          name: 'DeepSeek-V3.2',
          reasoning: {
            defaultEffort: 'high',
            efforts: [
              { id: 'off', name: '关闭' },
              { id: 'low', name: '低' },
              { id: 'high', name: '高' },
            ],
          },
        },
      ],
    },
    {
      id: 'custom-provider',
      models: [
        {
          id: 'deepseek-reasoner',
          name: 'DeepSeek-V3.2',
          reasoning: {
            defaultEffort: 'medium',
            efforts: [
              { id: 'off', name: 'Off' },
              { id: 'low', name: 'Low' },
              { id: 'medium', name: 'Medium' },
              { id: 'high', name: 'High' },
            ],
          },
        },
      ],
    },
  ]
  const detach = api.attachEffortCatalog({
    inject: (_deps, cb) => {
      cb({
        remote: {
          models: {
            catalog: async () => ({
              ok: true,
              value: {
                groups: catalogVersion === 1
                  ? catalogV1
                  : [
                      {
                        id: 'deepseek-official',
                        models: [
                          {
                            id: 'deepseek-reasoner',
                            name: 'DeepSeek-V3.2',
                            reasoning: {
                              defaultEffort: 'high',
                              efforts: [
                                { id: 'off', name: '关闭' },
                                { id: 'low', name: '低' },
                                { id: 'medium', name: '中' },
                                { id: 'high', name: '高' },
                              ],
                            },
                          },
                        ],
                      },
                    ],
              },
            }),
          },
          $on: (name, fn) => {
            events.set(name, fn)
            return () => events.delete(name)
          },
        },
      })
      return () => {}
    },
  })
  await new Promise((r) => setTimeout(r, 10))

  // Build DSH 0.3.0-rc.3 trigger with badge + data-provider-id/data-model-id
  const card = doc.createElement('div')
  card.setAttribute('data-composer-card', '')
  const trigger = doc.createElement('button')
  trigger.setAttribute('aria-haspopup', 'menu')
  const tLabel = doc.createElement('span')
  tLabel.className = '_7KE1Ra_triggerLabel'
  const tagged = doc.createElement('span')
  tagged.setAttribute('data-provider-id', 'deepseek-official')
  tagged.setAttribute('data-model-id', 'deepseek-reasoner')
  const badge = doc.createElement('span')
  badge.className = '_7KE1Ra_badge'
  badge.textContent = 'NEW'
  const nameText = doc.createElement('span')
  nameText.className = '_7KE1Ra_badgedNameText'
  nameText.textContent = 'DeepSeek-V3.2'
  tagged.appendChild(badge)
  tagged.appendChild(nameText)
  tLabel.appendChild(tagged)
  const tEffort = doc.createElement('span')
  tEffort.className = '_7KE1Ra_triggerEffort'
  tEffort.textContent = '高'
  trigger.appendChild(tLabel)
  trigger.appendChild(tEffort)
  card.appendChild(trigger)
  doc.body.appendChild(card)

  // Official provider hides `off` (defaultEffort is 'high'), leaving ['low', 'high']
  const resOfficial = api.resolveComposerEffortStops(card)
  assert.equal(resOfficial.source, 'catalog')
  assert.deepEqual(Array.from(resOfficial.stops, (s) => s.id), ['low', 'high'])

  // Switching data-provider-id to custom-provider with identical model name/id keeps `off` and resolves 4 stops
  tagged.setAttribute('data-provider-id', 'custom-provider')
  const resCustom = api.resolveComposerEffortStops(card)
  assert.deepEqual(Array.from(resCustom.stops, (s) => s.id), ['off', 'low', 'medium', 'high'])

  // remote.$on('llm/models-updated') refreshes catalog automatically
  tagged.setAttribute('data-provider-id', 'deepseek-official')
  catalogVersion = 2
  assert.ok(events.has('llm/models-updated'), 'must subscribe to llm/models-updated')
  events.get('llm/models-updated')()
  await new Promise((r) => setTimeout(r, 10))
  const resRefreshed = api.resolveComposerEffortStops(card)
  assert.deepEqual(Array.from(resRefreshed.stops, (s) => s.id), ['low', 'medium', 'high'])

  // Drive a flat single-pane [data-model-menu] directly exposing [role="menuitemradio"]
  let menuNode = null
  trigger.addEventListener('click', () => {
    if (menuNode) menuNode.remove()
    menuNode = doc.createElement('div')
    menuNode.setAttribute('data-model-menu', '')
    for (const label of ['低', '中', '高']) {
      const opt = doc.createElement('button')
      opt.setAttribute('role', 'menuitemradio')
      opt.textContent = label
      opt.addEventListener('click', () => { tEffort.textContent = label })
      menuNode.appendChild(opt)
    }
    doc.body.appendChild(menuNode)
  })
  const okFlat = await api.driveEffortMenu(
    resRefreshed.stops.find((s) => s.id === 'medium'),
    { getHost: () => card, getStops: () => resRefreshed.stops, sleep: () => Promise.resolve() },
  )
  assert.equal(okFlat, true, 'must drive flat [data-model-menu] without requiring secondary cell click')
  assert.equal(tEffort.textContent, '中')
  assert.equal(doc.documentElement.hasAttribute('data-550c-driving'), false)

  detach()
  assert.equal(events.size, 0, 'detaching must unsubscribe all remote.$on listeners')
})
