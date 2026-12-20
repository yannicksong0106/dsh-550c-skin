#!/usr/bin/env node
/**
 * 发布边界检查（dsh-550c-skin）。
 *
 * 三层证据：
 *   1. package.json 的 files 必须是明确白名单、零运行时依赖；
 *   2. `npm pack --dry-run --json` 真实清单不得包含 Orbit / dsh-start-2 / tools / labs / WASM / 原生模块 / 绝对路径；
 *   3. 打包后的 lib/client.js、lib/index.js 与 src/* 不得残留未获授权的 Orbit 配色、徽标或星图代码。
 *
 * 只做 dry-run，不写 tarball。
 */
import { readFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(here, '..')
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'))

const ALLOWED_FILES = [
  'lib',
  'assets/wandering-earth-bg.webm',
  'assets/ueg-finale-earth.webm',
  'assets/wandering-earth-poster.jpg',
  'assets/ueg-seal-white.png',
  'assets/ueg-lockup-white.png',
  'cordis.patch.yml',
  'README.md',
  'README.en.md',
  'CHANGELOG.md',
  'CREDITS.md',
  'LICENSE',
  'src',
]

const REQUIRED_PACKED = [
  'lib/client.js',
  'lib/index.js',
  'assets/wandering-earth-bg.webm',
  'assets/ueg-finale-earth.webm',
  'assets/wandering-earth-poster.jpg',
  'assets/ueg-seal-white.png',
  'assets/ueg-lockup-white.png',
  'cordis.patch.yml',
  'src/palettes.js',
  'src/css/550c.css',
  'src/css/ueg.css',
  'src/css/modes-dash.css',
  'src/ueg/earth-shaders.js',
  'src/ueg/effort-slider.js',
  'src/ueg/sidebar.js',
  'src/ueg/ops-deck.js',
  'src/ueg.js',
  'src/page-contract.js',
  'src/settings-rows.js',
  'README.md',
  'README.en.md',
  'CREDITS.md',
  'LICENSE',
]

const FORBIDDEN_PATHS = [
  [/(^|[\\/])orbit([\\/]|-|\.|$)/i, 'Orbit 文件'],
  [/(^|[\\/])dsh-start-2([\\/]|$)/i, 'dsh-start-2 路径'],
  [/(^|[\\/])(?:tools|labs|preview|\.verify)([\\/]|$)/i, '内部工具或预览目录'],
  [/\.(?:wav|wasm|node)$/i, '音频/WASM/原生二进制'],
  [/^[A-Za-z]:[\\/]/, 'Windows 绝对路径'],
  [/^\/(?:Users|home|var|tmp|opt|etc)(?:\/|$)/i, 'POSIX 绝对路径'],
]

const FORBIDDEN_CODE = [
  [/\borbit-(?:launch|lunar|aurora|day)\b/i, '未发布 Orbit 配色 ID'],
  [/\bbuildOrbitEmblem\b/, '未授权 Orbit 徽标构造器'],
  [/\bdata-550c-family\b/, 'Orbit 主题族标记'],
  [/\bc-(?:orbit|cosmos)-/, 'Orbit / 星图样式类'],
  [/\bTIANLIAN\b/, 'Orbit 标识文案'],
  [/settings\.550c\.anim\.orbit/, 'Orbit 设置页插槽'],
  [/dsh-start-2/i, 'dsh-start-2 路径引用'],
  [/天宫空间站/, '未授权航天项目文案'],
]

const failures = []
const check = (ok, message) => {
  if (!ok) failures.push(message)
}

check(
  Object.keys(pkg.dependencies ?? {}).length === 0,
  `禁止在运行时引入 dependencies：${Object.keys(pkg.dependencies ?? {}).join(', ')}`,
)

const files = pkg.files
check(Array.isArray(files), 'package.json files 必须是数组')
for (const entry of Array.isArray(files) ? files : []) {
  check(!entry.includes('*'), `files 必须是明确白名单，拒绝通配符：${entry}`)
  check(ALLOWED_FILES.includes(entry), `files 含未批准条目：${entry}`)
  for (const [pattern, label] of FORBIDDEN_PATHS) check(!pattern.test(entry), `files 含${label}：${entry}`)
}
for (const entry of ALLOWED_FILES) check(files.includes(entry), `files 缺少必需条目：${entry}`)

const npmCli = process.env.npm_execpath
const packed = npmCli
  ? spawnSync(process.execPath, [npmCli, 'pack', '--dry-run', '--json', '--ignore-scripts'], {
      cwd: root,
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    })
  : spawnSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
      cwd: root,
      encoding: 'utf8',
      shell: process.platform === 'win32',
      maxBuffer: 32 * 1024 * 1024,
    })
if (packed.status !== 0) {
  console.error(packed.stderr || packed.stdout || 'npm pack dry-run failed')
  process.exit(1)
}

let manifest
try {
  manifest = JSON.parse(packed.stdout)[0]
} catch (error) {
  console.error(`无法解析 npm pack dry-run JSON：${String(error?.message ?? error)}`)
  process.exit(1)
}
const paths = (manifest.files ?? []).map((file) => file.path)
check(paths.length > 0, 'npm pack dry-run 清单为空')
for (const path of paths) {
  for (const [pattern, label] of FORBIDDEN_PATHS) check(!pattern.test(path), `npm pack 清单含${label}：${path}`)
}
for (const path of REQUIRED_PACKED) check(paths.includes(path), `npm pack 清单缺少必需文件：${path}`)

const shippedCode = paths.filter((path) => /^(?:lib|src)\//.test(path))
for (const relative of shippedCode) {
  const content = readFileSync(resolve(root, relative), 'utf8')
  for (const [pattern, label] of FORBIDDEN_CODE) {
    check(!pattern.test(content), `${relative} 残留${label}（命中 ${pattern}）`)
  }
}

if (failures.length > 0) {
  console.error('release boundary: FAIL')
  for (const failure of failures) console.error('  ✗ ' + failure)
  process.exit(1)
}

console.log(`release boundary: OK (${paths.length} packed files, pure 550C surface verified)`)
for (const path of paths) console.log('  ✓ ' + path)
