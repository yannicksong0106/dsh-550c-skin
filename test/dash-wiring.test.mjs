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

test('the dashboard is a singleton', () => {
  assert.match(source, /let activeDashboard = null/, 'there must be a module level instance slot')
  assert.match(source, /if \(activeDashboard !== null\)/, 'mountDashboard must stop the previous instance')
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
