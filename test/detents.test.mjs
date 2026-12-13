/**
 * The detent ladder follows the model, not the skin.
 *
 * Effort levels are published per model (`off/minimal/low/medium/high/xhigh/max`
 * and subsets of it). The skin used to hardcode four, so a model offering
 * `medium` had no position on the fader to reach it — and because the skin hides
 * the app's own effort picker, that level became unreachable altogether.
 *
 * These checks cover the pure translation (`stopsFromEfforts`) and the wiring
 * that feeds it (both catalog routes, and the `let` that lets the table be
 * replaced at runtime).
 */
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const dialog = readFileSync(new URL('../src/dialog.js', import.meta.url), 'utf8')
const client = readFileSync(new URL('../src/client.js', import.meta.url), 'utf8')

const sandbox = { console }
vm.createContext(sandbox)
vm.runInContext(dialog, sandbox)

const efforts = (ids) => ids.map((id) => ({ id, name: id.toUpperCase() }))

test('every level the model publishes becomes a detent, in its order', () => {
  const stops = sandbox.stopsFromEfforts(efforts(['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max']))
  assert.equal(stops.length, 7)
  assert.deepEqual(
    stops.map((stop) => stop.id),
    ['off', 'minimal', 'low', 'medium', 'high', 'xhigh', 'max'],
  )
  // The load ladder must rise monotonically, end to end.
  for (let i = 1; i < stops.length; i += 1) assert.ok(stops[i].load > stops[i - 1].load)
  assert.ok(stops[0].load > 0 && stops.at(-1).load <= 1)
})

test('a four-level model keeps four detents', () => {
  const stops = sandbox.stopsFromEfforts(efforts(['off', 'low', 'high', 'max']))
  assert.deepEqual(
    stops.map((stop) => stop.id),
    ['off', 'low', 'high', 'max'],
  )
})

test('a model with fewer than two levels keeps the fallback table', () => {
  assert.equal(sandbox.stopsFromEfforts([]), null)
  assert.equal(sandbox.stopsFromEfforts(null), null)
  assert.equal(sandbox.stopsFromEfforts(efforts(['high'])), null)
})

test('labels come from the level id, and unknown ids fall back to the model name', () => {
  const stops = sandbox.stopsFromEfforts([
    { id: 'medium', name: 'Medium' },
    { id: 'yolo', name: 'Yolo' },
  ])
  assert.equal(stops[0].label, '中载')
  assert.equal(stops[1].label, 'Yolo')
})

test('the menu drive matches the model own spelling before the translated table', () => {
  const stops = sandbox.stopsFromEfforts([{ id: 'medium', name: 'Balanced' }, { id: 'high', name: 'High' }])
  const names = stops[0].names
  assert.equal(names[0], 'Balanced')
  assert.ok(names.includes('中载'), 'the translated spelling must still be offered')
  assert.ok(names.includes('medium'), 'the bare id must still be offered')
})

test('the detent table is replaceable at runtime', () => {
  // `const` here would make applyStops() throw in strict mode, silently pinning
  // the fader to the fallback four stops.
  assert.match(dialog, /let LOAD_STOPS = \[/, 'LOAD_STOPS must be declared with let')
  assert.match(dialog, /function applyStops\(/, 'applyStops must exist')
  assert.match(dialog, /function refreshStopsFromCatalog\(/, 'the catalog refresh must exist')
  assert.match(dialog, /refreshStopsFromCatalog\(\)/, 'the sync loop must call the refresh')
})

test('the client half wires both catalog routes, guarded', () => {
  // DSH 0.3 moved remote.session.modelCatalog() to remote.models.catalog();
  // the plugin still declares engines.dsh >=0.2.0-rc.1, so both are accepted.
  assert.match(client, /\.models\.catalog\(\)/, 'the 0.3 route must be wired')
  assert.match(client, /\.session\.modelCatalog\(\)/, 'the 0.2 route must be wired')
  assert.match(client, /catalogReader = \(modelName\) =>/, 'the reader must be assigned for the dialog half')
})
