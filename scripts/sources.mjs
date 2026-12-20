/**
 * Shared source-file manifest for dsh-550c-skin.
 *
 * Keeps `scripts/build.mjs`, unit/contract tests, and local preview tools
 * reading the exact same ordered CSS and UEG modules without hardcoding paths
 * in five different files.
 */
import { existsSync, readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'

export const SKIN_CSS_FILES = [
  'src/css/550c.css',
  'src/css/ueg.css',
  'src/css/modes-dash.css',
]

export const UEG_JS_FILES = [
  'src/ueg/effort-slider.js',
  'src/ueg/earth-shaders.js',
  'src/ueg/sidebar.js',
  'src/ueg/ops-deck.js',
  'src/ueg.js',
]

export function readSkinCss(root) {
  return SKIN_CSS_FILES.map((file) => readFileSync(resolve(root, file), 'utf8')).join('\n')
}

export function readUegSource(root) {
  return UEG_JS_FILES.map((file) => readFileSync(resolve(root, file), 'utf8').trimEnd()).join('\n\n')
}

export function compareSemver(a, b) {
  const parse = (v) => {
    const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?/.exec(String(v ?? ''))
    return m ? { nums: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] ?? null } : null
  }
  const l = parse(a)
  const r = parse(b)
  if (!l && !r) return 0
  if (!l) return -1
  if (!r) return 1
  for (let i = 0; i < 3; i += 1) {
    if (l.nums[i] !== r.nums[i]) return l.nums[i] - r.nums[i]
  }
  if (l.pre === r.pre) return 0
  if (l.pre === null) return 1
  if (r.pre === null) return -1
  return l.pre.localeCompare(r.pre, undefined, { numeric: true })
}

function readInstalledDshVersion(scopeDir) {
  // Cordis has its own version sequence and cannot identify the DSH release.
  for (const pkgName of ['dsh-client-ui-theme', 'dsh']) {
    const p = join(scopeDir, pkgName, 'package.json')
    if (!existsSync(p)) continue
    try {
      const ver = JSON.parse(readFileSync(p, 'utf8')).version
      if (typeof ver === 'string' && ver !== '') return ver
    } catch { /* ignore */ }
  }
  return '0.0.0'
}

/**
 * Locate the newest installed `@deepseek-ai` scope directory on this machine.
 *
 * Resolution order:
 *   1. Explicit `DSH_PACKAGES_DIR` (used to test against an arbitrary DSH release, e.g. 0.3.0-rc.3)
 *   2. When `DSH_HOME` is explicitly overridden (e.g. clean-CI isolation), search ONLY under `$DSH_HOME`
 *   3. Otherwise scan both Desktop installations (`DeepSeek Harness`, `DSH Desktop`) and `$DSH_HOME/profiles/*`,
 *      picking the candidate with the highest installed `@deepseek-ai/dsh` version so stale 0.1.x leftovers
 *      never mask real 0.2.x / 0.3.x breaking changes.
 */
export function findLatestDshScope(requiredFile) {
  const override = process.env.DSH_PACKAGES_DIR
  if (override) {
    const dir = resolve(override)
    if (existsSync(dir) && (!requiredFile || existsSync(join(dir, requiredFile)))) {
      return { dir, version: readInstalledDshVersion(dir) }
    }
    return null
  }

  const dshHome = process.env.DSH_HOME || join(homedir(), '.dsh')
  const candidates = [
    join(dshHome, 'profiles', 'desktop', 'node_modules', '@deepseek-ai'),
    join(dshHome, 'profiles', 'web', 'node_modules', '@deepseek-ai'),
    join(dshHome, 'profiles', 'node_modules', '@deepseek-ai'),
  ]
  // Respect explicit DSH_HOME override in CI simulations without leaking host desktop installs.
  if (!process.env.DSH_HOME) {
    const localAppData = process.env.LOCALAPPDATA
    if (localAppData) {
      candidates.push(
        join(localAppData, 'Programs', 'DeepSeek Harness', 'resources', 'app', 'dsh', 'node_modules', '@deepseek-ai'),
        join(localAppData, 'Programs', 'DSH Desktop', 'resources', 'app', 'node_modules', '@deepseek-ai'),
      )
    }
  }

  let best = null
  for (const dir of candidates) {
    if (!existsSync(dir)) continue
    if (requiredFile && !existsSync(join(dir, requiredFile))) continue
    const version = readInstalledDshVersion(dir)
    if (best === null || compareSemver(version, best.version) > 0) {
      best = { dir, version }
    }
  }
  return best
}
