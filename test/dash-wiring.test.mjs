import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

/**
 * 接线自检。
 *
 * 这一版连续出过三次"函数被整块替换吞掉"的事故：sizeRightbar 只剩调用、
 * insertNow 里 resize/fitMatrix 消失、画布一直 1×1。静态检查拦不住这类问题，
 * 因为文件仍然是合法 JS —— 所以这里盯住那几处**必须存在的调用**。
 */
const source = readFileSync(new URL('../src/dash.js', import.meta.url), 'utf8')

test('the right sidebar sizer still exists before it is called', () => {
  assert.match(source, /const sizeRightbar = \(\) => \{/, 'sizeRightbar must be defined')
  const definition = source.indexOf('const sizeRightbar = () => {')
  const call = source.indexOf('sizeRightbar()', definition)
  assert.ok(definition > 0 && call > definition, 'sizeRightbar must be defined before it is called')
})

test('mounting a dashboard resizes the canvas and fits the matrix', () => {
  const start = source.indexOf('const insertNow = () => {')
  assert.ok(start > 0, 'insertNow must exist')
  const body = source.slice(start, source.indexOf('const attach = () => {', start))
  assert.match(body, /resize\(\)/, 'insertNow must size the globe canvas')
  assert.match(body, /fitMatrix\(\)/, 'insertNow must fit the core matrix')
  assert.match(body, /new ResizeObserver/, 'insertNow must install the size observer')
})

test('the dashboard is a singleton across module instances', () => {
  // 热重载会换一个模块实例，模块级变量管不到旧实例 —— 单例必须挂在 window 上。
  assert.match(source, /const DASH_SLOT = '__dsh550cDashStop'/, 'the singleton must live on window')
  assert.match(source, /const previous = window\[DASH_SLOT\]/, 'mountDashboard must stop the previous instance')
  assert.match(source, /window\[DASH_SLOT\] = stop/, 'the disposer must be published')
})

test('turning the skin off sweeps the dashboard and the console', () => {
  const client = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')
  assert.match(client, /querySelectorAll\('\.c-dash'\)/, 'deactivate must sweep stray dashboards')
  assert.match(client, /querySelectorAll\('\.c-console-head'\)/, 'deactivate must sweep stray consoles')
})

test('no debug leftovers write to the host document', () => {
  assert.ok(!source.includes('__d550c'), 'debug globals must not ship')
  assert.ok(!/setAttribute\('data-550c-dbg/.test(source), 'debug attributes must not ship')
})

test('the host lookup prefers the tab body', () => {
  const start = source.indexOf('const findHost = () => {')
  const body = source.slice(start, source.indexOf('const insertNow', start))
  assert.match(body, /tabBody/, 'findHost must look for the tab body')
  assert.ok(!/panelBody'\]\s*\)\s*\?\?/.test(body), 'findHost must not fall back to the panel body')
})

test('every dashboard block still has its styles', () => {
  // 又是同一类事故：整块替换把某段 CSS 连带删掉，页面看起来"就是不对"，
  // 构建和语法检查都不会报。这里钉住必须存在的选择器。
  const css = readFileSync(new URL('../src/skin.css', import.meta.url), 'utf8')
  for (const selector of ['.c-dash-mark', '.c-dash-canvas', '.c-dash-globe', '.c-dash-card', '.c-dash-ghost', '.c-dash-matrix']) {
    assert.ok(css.includes(selector), selector + ' must keep its styles')
  }
})
