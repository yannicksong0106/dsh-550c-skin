/**
 * 550C / UEG 外观设置页 React 行组件。
 *
 * 与 src/client.js 的职责分工：
 *   src/client.js         主题注册、prefs 持久化、token/阶梯、暗色守卫、外肤退让与插件生命周期
 *   src/settings-rows.js  纯设置页行组件（SectionRow / SegmentRow / SkinRow / UegSkinPage /
 *                         AtmosphereRow / PanelRow / FurnitureRow / VersionRow / LightnessRow /
 *                         DashRow / DashPartsRow / EyeRow）
 *
 * 依赖关系：由 scripts/build.mjs 拼在 src/client.js 之前进入同一模块作用域，
 * 所有跨文件符号均在 React 渲染/回调阶段按需读取，无模块求值期 TDZ 依赖。
 */
/** 设置页的分组标题：一条小字 + 一条发丝线，把同一类设置圈在一起。 */
function SectionRow(props) {
  React.useEffect(() => {
    ensureRowStyle()
  }, [])
  return React.createElement(
    'div',
    { className: 'dsh550c-skin-section-head' },
    React.createElement('span', { className: 'dsh550c-skin-section-name' }, props.title),
    React.createElement('span', { className: 'dsh550c-skin-section-rule' }),
  )
}

/** A labelled segmented control, the shape the General panel already uses. */
function SegmentRow(props) {
  React.useEffect(() => {
    ensureRowStyle()
  }, [])
  return React.createElement(
    'div',
    { className: 'dsh550c-skin-row' },
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-text' },
      React.createElement('div', { className: 'dsh550c-skin-row-title' }, props.title),
      props.note === undefined ? null : React.createElement('div', { className: 'dsh550c-skin-row-desc' }, props.note),
    ),
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-ctrl' },
      React.createElement(
        'div',
        { className: 'dsh550c-skin-seg', role: 'group', 'aria-label': props.title },
        props.options.map((option) =>
          React.createElement(
            'button',
            {
              key: option.value,
              type: 'button',
              className: props.value === option.value ? 'on' : '',
              'aria-pressed': props.value === option.value,
              onClick: () => props.onChoose(option.value),
            },
            option.label,
          ),
        ),
      ),
    ),
  )
}

/**
 * The scheme row: where a user turns the skin on, changes phosphor, or hands
 * the UI back to stock DSH.
 *
 * It drives `ctx.theme.setTheme` rather than a private flag, so the Appearance
 * cubes, this row and the live skin can never disagree — and the theme
 * preference is durable through DSH's own settings scope, including across the
 * Desktop's per-launch port churn where localStorage would not be.
 */
/** 外观分页状态：在「外观」页内把 550C 皮肤与 UEG 皮肤彻底拆成两张独立子页。 */
let lookSubPage = null
const lookPageListeners = new Set()
function getLookSubPage() {
  if (lookSubPage === null) lookSubPage = prefs.scheme === 'ueg' ? 'ueg' : '550c'
  return lookSubPage
}
function setLookSubPage(next) {
  if (next !== '550c' && next !== 'ueg') return
  if (getLookSubPage() === next) return
  lookSubPage = next
  for (const fn of lookPageListeners) {
    try { fn(next) } catch { /* ignore */ }
  }
}
function useLookSubPage() {
  const [page, setPage] = React.useState(getLookSubPage)
  React.useEffect(() => {
    lookPageListeners.add(setPage)
    return () => { lookPageListeners.delete(setPage) }
  }, [])
  return page
}

function SkinRow(props) {
  const [current, setCurrent] = React.useState(() => props.readTheme())
  React.useEffect(() => {
    ensureRowStyle()
    return props.onThemeChange(setCurrent)
  }, [])

  // 550C 皮肤页只展示纯正的 550C 五套配色，不混入 UEG。
  const classicVal = current === 'ueg' ? 'off' : current
  const options = [{ value: 'off', label: '关闭' }].concat(
    CLASSIC_SCHEMES.map(({ id, label }) => ({ value: id, label })),
  )

  return React.createElement(SegmentRow, {
    title: '550C 皮肤',
    note: current === 'ueg'
      ? '当前正在使用独立的「UEG 皮肤」；点选任意 550C 配色会切回 550C 复古控制台皮肤。'
      : '把 DSH 换成 550C 控制台配色：四套磷光色（白/琥珀/绿/青）与纸白白天模式，只改外观，不改布局。',
    value: classicVal,
    options,
    onChoose: (value) => {
      props.choose(value)
      setCurrent(props.readTheme())
    },
  })
}

/** 外观顶部分页切换条：550C 皮肤 vs UEG 皮肤（完全独立的两页）。 */
function LookPageSwitchRow(props) {
  const page = useLookSubPage()
  const [current, setCurrent] = React.useState(() => props.readTheme())
  React.useEffect(() => {
    ensureRowStyle()
    return props.onThemeChange(setCurrent)
  }, [])
  const classicOn = current !== 'off' && current !== 'ueg'
  const uegOn = current === 'ueg'
  return React.createElement(
    'div',
    { className: 'dsh550c-look-subbar' },
    React.createElement(
      'div',
      { className: 'dsh550c-look-subtabs', role: 'tablist', 'aria-label': '皮肤体系' },
      React.createElement(
        'button',
        {
          type: 'button',
          role: 'tab',
          'aria-selected': page === '550c',
          className: page === '550c' ? 'on' : '',
          onClick: () => setLookSubPage('550c'),
        },
        classicOn ? React.createElement('i', { className: 'dsh550c-look-subdot' }) : null,
        '550C 皮肤',
      ),
      React.createElement(
        'button',
        {
          type: 'button',
          role: 'tab',
          'aria-selected': page === 'ueg',
          className: page === 'ueg' ? 'on' : '',
          onClick: () => setLookSubPage('ueg'),
        },
        uegOn ? React.createElement('i', { className: 'dsh550c-look-subdot' }) : null,
        'UEG 皮肤',
      ),
    ),
    React.createElement(
      'span',
      { className: 'dsh550c-look-subhint' },
      page === 'ueg' ? '独立 UEG 联合政府终端体系 · 与 550C 皮肤互斥' : '经典 550C 磷光控制台体系 · 与 UEG 皮肤互斥',
    ),
  )
}

/** UEG 独立皮肤专属设置页（单开一页，彻底独立于 550C 皮肤）。 */
function UegSkinPage(props) {
  const page = useLookSubPage()
  const [current, setCurrent] = React.useState(() => props.readTheme())
  const [uegPalette, setUegPalette] = React.useState(() => prefs.uegPalette)
  const [backdrop, setBackdrop] = React.useState(() => prefs.uegBackdrop)
  const [brand, setBrand] = React.useState(() => prefs.uegBrand)
  const [uegConsole, setUegConsole] = React.useState(() => prefs.uegConsole)
  const [uegSidebar, setUegSidebar] = React.useState(() => prefs.uegSidebar)
  const [bodyFont, setBodyFont] = React.useState(() => prefs.bodyFont)

  React.useEffect(() => {
    ensureRowStyle()
    const offTheme = props.onThemeChange(setCurrent)
    const onPal = () => setUegPalette(prefs.uegPalette)
    window.addEventListener('dsh550c:ueg-palette-change', onPal)
    return () => {
      if (typeof offTheme === 'function') offTheme()
      window.removeEventListener('dsh550c:ueg-palette-change', onPal)
    }
  }, [])

  if (page !== 'ueg') return null
  const active = current === 'ueg'
  const activePal = uegPaletteById(uegPalette)

  const updatePref = (key, next, setter) => {
    prefs = { ...prefs, [key]: next }
    writePrefs(prefs)
    setter(next)
    persist()
    republish()
  }

  const choosePalette = (palId) => {
    if (!UEG_PALETTE_VALUES.includes(palId)) return
    prefs = { ...prefs, uegPalette: palId }
    writePrefs(prefs)
    setUegPalette(palId)
    persist()
    if (!active) {
      props.choose('ueg')
      setCurrent(props.readTheme())
    } else if (typeof window.__dsh550cSetUegOption === 'function') {
      window.__dsh550cSetUegOption('uegPalette', palId)
    } else {
      syncSkin()
    }
  }

  return React.createElement(
    'div',
    { className: 'dsh550c-skin-section' },
    React.createElement(
      'div',
      {
        className: 'dsh550c-ueg-banner',
        style: {
          borderColor: alpha(activePal.accent, activePal.tone === 'light' ? 0.34 : 0.28),
          background: activePal.tone === 'light'
            ? 'linear-gradient(135deg,' + activePal.bgWin + ',' + activePal.bgPanel + ')'
            : 'linear-gradient(135deg,' + mix(activePal.bgPanel, activePal.accent, 0.14) + ',' + activePal.bg + ')',
        },
      },
      React.createElement(
        'div',
        { className: 'dsh550c-ueg-banner-left' },
        React.createElement('img', {
          className: 'dsh550c-ueg-banner-seal',
          src: '/dsh-550c-skin/assets/ueg-seal-white.png',
          alt: 'UEG',
          style: activePal.tone === 'light' ? { filter: 'invert(1) brightness(0.18)' } : undefined,
        }),
        React.createElement(
          'div',
          null,
          React.createElement(
            'div',
            { className: 'dsh550c-ueg-banner-title', style: { color: activePal.text } },
            'UEG 联合政府 · ' + activePal.label,
          ),
          React.createElement(
            'div',
            { className: 'dsh550c-ueg-banner-sub', style: { color: activePal.secondary } },
            activePal.desc + '（独立于 550C 皮肤）',
          ),
        ),
      ),
      React.createElement(
        'span',
        { className: active ? 'dsh550c-ueg-banner-pill' : 'dsh550c-ueg-banner-pill off' },
        active ? '已启用 · ' + activePal.label : '未启用',
      ),
    ),
    React.createElement(SegmentRow, {
      title: 'UEG 皮肤',
      note: '独立启用 UEG 联合政府界面（开启后自动关闭 550C 复古 CRT 与点阵外壳；关闭即回到 DSH 默认主题）。',
      value: active ? 'on' : 'off',
      options: [
        { value: 'on', label: '开启' },
        { value: 'off', label: '关闭' },
      ],
      onChoose: (next) => {
        props.choose(next === 'on' ? 'ueg' : 'off')
        setCurrent(props.readTheme())
      },
    }),
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row' },
      React.createElement(
        'div',
        { className: 'dsh550c-skin-row-text' },
        React.createElement('div', { className: 'dsh550c-skin-row-title' }, 'UEG 配色'),
        React.createElement(
          'div',
          { className: 'dsh550c-skin-row-desc' },
          '五套独立配色：深黑（默认）/ 深蓝 / 暗红 / 暖金 / 浅灰（浅色模式），点选即时切换。',
        ),
      ),
      React.createElement(
        'div',
        { className: 'dsh550c-skin-row-ctrl' },
        React.createElement(
          'div',
          { className: 'dsh550c-skin-seg', role: 'group', 'aria-label': 'UEG 配色' },
          UEG_PALETTES.map((pal) =>
            React.createElement(
              'button',
              {
                key: pal.id,
                type: 'button',
                className: active && uegPalette === pal.id ? 'on' : '',
                'aria-pressed': active && uegPalette === pal.id,
                onClick: () => choosePalette(pal.id),
              },
              React.createElement('i', { className: 'dsh550c-ueg-swatch', style: { background: pal.swatch } }),
              pal.label,
            ),
          ),
        ),
      ),
    ),
    active
      ? React.createElement(SegmentRow, {
          title: '流浪地球对话背景',
          note: '推力极面正对屏幕的精细 3D 流浪地球循环渲染（完整取景不裁切；进对话自动压暗保可读，切设置页自动暂停）。',
          value: backdrop,
          options: [
            { value: 'earth', label: '动态' },
            { value: 'still', label: '静止帧' },
            { value: 'off', label: '关闭' },
          ],
          onChoose: (next) => updatePref('uegBackdrop', next, setBackdrop),
        })
      : null,
    active
      ? React.createElement(SegmentRow, {
          title: 'UEG 品牌接管',
          note: '将首页「探索未至之境 · 预览版」替换为 UEG 联合政府官方锁定横标，并将侧栏与顶栏全部鲸鱼 Logo 替换为 UEG 徽标。',
          value: brand,
          options: [
            { value: 'on', label: '开启' },
            { value: 'off', label: '关闭' },
          ],
          onChoose: (next) => updatePref('uegBrand', next, setBrand),
        })
      : null,
    active
      ? React.createElement(
          'div',
          { className: 'dsh550c-skin-row' },
          React.createElement(
            'div',
            { className: 'dsh550c-skin-row-text' },
            React.createElement('div', { className: 'dsh550c-skin-row-title' }, 'UEG 界面组件'),
            React.createElement(
              'div',
              { className: 'dsh550c-skin-row-desc' },
              '顶部显示吞吐率。在输入框下方拖动流浪地球或点击轨道刻度，调节当前模型的算力。',
            ),
          ),
          React.createElement(
            'div',
            { className: 'dsh550c-skin-row-ctrl' },
            React.createElement(
              'div',
              { className: 'dsh550c-skin-seg' },
              React.createElement(
                'button',
                {
                  type: 'button',
                  className: uegConsole === 'on' ? 'on' : '',
                  onClick: () => updatePref('uegConsole', uegConsole === 'on' ? 'off' : 'on', setUegConsole),
                },
                'UEG 对话台',
              ),
              React.createElement(
                'button',
                {
                  type: 'button',
                  className: uegSidebar === 'on' ? 'on' : '',
                  onClick: () => updatePref('uegSidebar', uegSidebar === 'on' ? 'off' : 'on', setUegSidebar),
                },
                'UEG 侧边栏',
              ),
              React.createElement(
                'button',
                {
                  type: 'button',
                  className: bodyFont === 'mono' ? 'on' : '',
                  onClick: () => updatePref('bodyFont', bodyFont === 'mono' ? 'sans' : 'mono', setBodyFont),
                },
                '正文等宽',
              ),
            ),
          ),
        )
      : null,
  )
}

/** The atmosphere row: how much CRT to show. */
function AtmosphereRow() {
  const [value, setValue] = React.useState(() => prefs.atmosphere)
  return React.createElement(SegmentRow, {
    title: 'CRT 气氛',
    note: '扫描线、暗角、磷光辉光与极轻微的闪烁。默认强度是照着 12px 中文的可读性调的。',
    value: value,
    options: [
      { value: 'full', label: '全部' },
      { value: 'scan', label: '仅扫描线' },
      { value: 'vignette', label: '仅暗角' },
      { value: 'off', label: '关闭' },
    ],
    onChoose: (next) => {
      prefs = { ...prefs, atmosphere: next }
      writePrefs(prefs)
      setValue(next)
      // PUSH IT TO THE HOST TOO. `writePrefs` only reaches localStorage, and on
      // Desktop that is NOT durable: the app takes a new port every launch, an
      // origin is host+port, so localStorage starts empty each time. The host's
      // state file is the only record that survives — the scheme row always
      // persisted, and these two did not, which means atmosphere and the console
      // furniture silently reset on every Desktop restart while the colour stuck.
      persist()
      republish()
    },
  })
}

/**
 * The instrument-panel row: how much of the console's own furniture is drawn.
 *
 * This preference shipped WITHOUT a row for one commit — the field, the host
 * whitelist, the attribute and the mount/unmount were all wired, and the only way
 * to reach any of it was to edit the state file by hand. A preference with no UI
 * is not a preference, it is a setting for the person who wrote it.
 */
function PanelRow() {
  const [value, setValue] = React.useState(() => prefs.panel)
  return React.createElement(SegmentRow, {
    title: '仪表盘',
    note: '侧边栏的四角括线与通道刻度、对话区的坐标网格。全是绝对定位的装饰，不参与布局、也吃不掉点击——关掉只是少一些氛围，不影响任何功能。',
    value,
    options: [
      { value: 'full', label: '全部' },
      { value: 'sidebar', label: '仅侧边栏' },
      { value: 'grid', label: '仅背景' },
      { value: 'off', label: '关闭' },
    ],
    onChoose: (next) => {
      prefs = { ...prefs, panel: next }
      writePrefs(prefs)
      setValue(next)
      persist()
      republish()
    },
  })
}

/**
 * The 550C page's column.
 *
 * The same shape as the host's own section (`display:flex; flex-direction:column;
 * width:100%`) so the shell lays the rows inside it out exactly as it lays out
 * the General page's.
 */
/* 「550C」页的分组筛选条：和 boot 插件里那份保持一致 ——
   谁注册这个页面谁就要渲染它，否则 boot 让位时筛选条会跟着消失。
   以后新增启动动画：这里和 boot 的 PANEL_TABS 都要加一项。 */

/** The furniture row: the corner mark, and whether body copy uses sans or monospace. */
function FurnitureRow() {
  const [mark, setMark] = React.useState(() => prefs.mark)
  const [bodyFont, setBodyFont] = React.useState(() => prefs.bodyFont)
  const choose = (key, next, setter) => {
    prefs = { ...prefs, [key]: next }
    writePrefs(prefs)
    setter(next)
    // See the note on the atmosphere row: localStorage is per-origin and Desktop
    // changes port every launch, so the host's record is the durable one.
    persist()
    republish()
  }
  return React.createElement(
    'div',
    { className: 'dsh550c-skin-row' },
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-text' },
      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '控制台外观'),
      React.createElement(
        'div',
        { className: 'dsh550c-skin-row-desc' },
        '对话框顶部的 550C 点阵标志、吞吐读数与算力荷载滑块；正文可选无衬线/等宽，代码、终端与 HUD 始终等宽。',
      ),
    ),
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-ctrl' },
      React.createElement(
        'div',
        { className: 'dsh550c-skin-seg' },
        React.createElement(
          'button',
          {
            type: 'button',
            className: mark === 'on' ? 'on' : '',
            onClick: () => choose('mark', mark === 'on' ? 'off' : 'on', setMark),
          },
          '550C 标志',
        ),
        React.createElement(
          'button',
          {
            type: 'button',
            className: bodyFont === 'mono' ? 'on' : '',
            onClick: () => choose('bodyFont', bodyFont === 'mono' ? 'sans' : 'mono', setBodyFont),
          },
          '正文等宽',
        ),
      ),
    ),
  )
}

/* 「版本」设置行：显示已装版本、是否有新版，并可以一键更新。
   实现与 dsh-550c-boot 的 VersionRow 一致 —— 这里只换了包名与路由。 */
function VersionRow() {
  const [current] = React.useState(() =>
    typeof window[VERSION_GLOBAL] === 'string' && window[VERSION_GLOBAL] !== '' ? window[VERSION_GLOBAL] : null,
  )
  const [state, setState] = React.useState({ status: 'idle', payload: null, error: null })
  const [applying, setApplying] = React.useState({ status: 'idle', result: null })
  const [copied, setCopied] = React.useState(false)

  React.useEffect(() => {
    ensureRowStyle()
  }, [])

  const check = React.useCallback(() => {
    setState({ status: 'checking', payload: null, error: null })
    setApplying({ status: 'idle', result: null })
    setCopied(false)
    let failed = false
    fetch(UPDATE_ROUTE, { headers: { accept: 'application/json' } })
      .then((response) => {
        if (!response.ok) throw new Error('HTTP ' + String(response.status))
        return response.json()
      })
      .then((payload) => {
        if (!failed) setState({ status: 'done', payload: payload, error: null })
      })
      .catch((error) => {
        failed = true
        setState({ status: 'failed', payload: null, error: String(error?.message ?? error) })
      })
  }, [])

  const apply = React.useCallback(() => {
    setApplying({ status: 'running', result: null })
    fetch(APPLY_ROUTE, { method: 'POST', headers: { accept: 'application/json' } })
      .then((response) => response.json().then((payload) => ({ ok: response.ok, payload: payload })))
      .then((answer) => setApplying({ status: answer.payload?.ok === true ? 'done' : 'failed', result: answer.payload }))
      .catch((error) => setApplying({ status: 'failed', result: { hint: String(error?.message ?? error) } }))
  }, [])

  const copy = React.useCallback((text) => {
    setCopied(false)
    try {
      const clipboard = navigator.clipboard
      if (clipboard !== undefined && typeof clipboard.writeText === 'function') {
        clipboard.writeText(text).then(
          () => setCopied(true),
          () => setCopied(false),
        )
      }
    } catch (error) {
      /* clipboard refused: the spec is on screen to select by hand */
    }
  }, [])

  const openPackagePage = React.useCallback(() => {
    const url = state.payload?.url ?? PACKAGE_URL
    try {
      window.open(url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      /* a blocked popup is not worth an error state; the URL is public */
    }
  }, [state.payload])

  const payload = state.payload
  const source = payload?.source === 'npmmirror' ? '国内镜像' : payload?.source === 'npmjs' ? 'npm 官方' : null
  const outdated = state.status === 'done' && payload !== null && payload.state === 'outdated'
  const canApply = payload?.canApply === true
  // The host half loads when the process starts, the client half on every page
  // load — so a refresh can show this row while the host still has no routes.
  const hostStale = current === null
  let note = null

  if (state.status === 'checking') {
    note = React.createElement('div', { className: 'dsh550c-note' }, '检查中…')
  } else if (state.status === 'failed') {
    note = React.createElement(
      'div',
      { className: 'dsh550c-note bad' },
      /404/.test(state.error) ? '宿主半边是旧版本，重启客户端后可用。' : '检查失败：' + state.error,
      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: openPackagePage }, '打开 npm 页面'),
    )
  } else if (outdated && applying.status === 'running') {
    note = React.createElement('div', { className: 'dsh550c-note up' }, '更新中…')
  } else if (outdated && applying.status === 'done') {
    note = React.createElement(
      'div',
      { className: 'dsh550c-note up' },
      '已更新到 v' + String(applying.result?.version ?? payload.latest) + '，重启客户端生效。',
    )
  } else if (outdated && applying.status === 'failed') {
    note = React.createElement(
      'div',
      { className: 'dsh550c-note bad' },
      String(applying.result?.hint ?? '更新失败。'),
      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: () => copy(INSTALL_SPEC) }, copied ? '已复制' : '复制包名'),
    )
  } else if (outdated) {
    note = React.createElement(
      'div',
      { className: 'dsh550c-note up' },
      '有新版本 v' + String(payload.latest) + '。',
      canApply
        ? '点「立即更新」，然后重启客户端。'
        : React.createElement(
            'span',
            null,
            '在 设置 → 插件 里装 ',
            React.createElement('span', { className: 'dsh550c-code' }, INSTALL_SPEC),
            '，然后重启。',
          ),
      canApply
        ? null
        : React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: () => copy(INSTALL_SPEC) }, copied ? '已复制' : '复制包名'),
    )
  } else if (state.status === 'done') {
    note = React.createElement(
      'div',
      { className: 'dsh550c-note' },
      payload !== null && payload.state === 'unknown'
        ? '查不到最新版本。'
        : '已是最新 v' + String(payload?.current ?? current ?? '?') + '。',
      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: openPackagePage }, '打开 npm 页面'),
    )
  }

  return React.createElement(
    'div',
    { className: 'dsh550c-skin-row' },
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-text' },
      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '版本与更新'),
      React.createElement(
        'div',
        { className: 'dsh550c-skin-row-desc' },
        current === null ? '从 npm 查询最新版本。' : '当前 v' + current + '，从 npm 查询最新版本。',
      ),
      hostStale && state.status === 'idle'
        ? React.createElement('div', { className: 'dsh550c-note bad' }, '宿主半边是旧版本，重启客户端后可用。')
        : null,
      note,
    ),
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-ctrl' },
      React.createElement(
        'button',
        {
          type: 'button',
          className: 'dsh550c-skin-btn',
          disabled: state.status === 'checking',
          onClick: check,
        },
        state.status === 'checking' ? '检查中…' : '检查更新',
      ),
      outdated && canApply && applying.status !== 'done'
        ? React.createElement(
            'button',
            {
              type: 'button',
              className: 'dsh550c-skin-btn',
              disabled: applying.status === 'running',
              onClick: apply,
            },
            applying.status === 'running' ? '更新中…' : '立即更新',
          )
        : null,
    ),
  )
}

/**
 * 亮度行：把四套配色整体抬亮几档。
 *
 * 底色太黑不是审美问题而是可用性问题：白天或低亮度屏上，侧栏、卡片、输入框
 * 的层次会糊成一片。抬的是加法不是乘法——色相不动，只抬曝光。
 */
function LightnessRow(props) {
  const [value, setValue] = React.useState(() => prefs.lightness)
  const [, bump] = React.useState(0)

  const commit = (next) => {
    prefs = { ...prefs, lightness: next }
    writePrefs(prefs)
    setValue(next)
    persist()
    republish()
  }

  // 换配色时把档位夹进新配色的区间：纸白是 -60…0，深色是 0…60。
  // 不夹的话，从琥珀(+40)切到纸白，滑块会显示在右端之外，读数也自相矛盾。
  React.useEffect(() => {
    const syncRange = () => {
      bump((n) => n + 1)
      const raw = SCHEMES.find((entry) => entry.id === prefs.scheme) ?? null
      const resolved = raw !== null ? resolveScheme(raw, prefs.uegPalette) : null
      const range = lightnessRange(resolved ?? { tone: 'dark' })
      const n = Number(prefs.lightness) || 0
      const clamped = Math.min(range.max, Math.max(range.min, n))
      if (clamped !== n) commit(String(clamped))
    }
    const off = typeof props?.onThemeChange === 'function' ? props.onThemeChange(syncRange) : null
    window.addEventListener('dsh550c:ueg-palette-change', syncRange)
    return () => {
      if (typeof off === 'function') off()
      window.removeEventListener('dsh550c:ueg-palette-change', syncRange)
    }
  }, [])

  const rawScheme = SCHEMES.find((entry) => entry.id === prefs.scheme) ?? null
  const scheme = rawScheme !== null ? resolveScheme(rawScheme, prefs.uegPalette) : null
  const range = lightnessRange(scheme ?? { tone: 'dark' })
  const shown = Math.min(range.max, Math.max(range.min, Number(value) || 0))
  const light = (scheme?.tone ?? 'dark') === 'light'

  return React.createElement(
    'div',
    { className: 'dsh550c-skin-row' },
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-text' },
      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '亮度'),
      React.createElement(
        'div',
        { className: 'dsh550c-skin-row-desc' },
        light
          ? '纸白主题在强光或夜里觉得刺眼时，把滑块往左拉低；0 是原样。'
          : '把深色配色整体抬亮：底色、面板、正文一起抬，色相不变。0 是原样，往右拉。',
      ),
    ),
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-ctrl' },
      React.createElement(
        'div',
        { className: 'dsh550c-skin-slider' },
        React.createElement('input', {
          type: 'range',
          min: range.min,
          max: range.max,
          step: 5,
          value: shown,
          'aria-label': '亮度',
          onChange: (event) => commit(String(Number(event.target.value))),
        }),
        React.createElement(
          'span',
          { className: 'dsh550c-skin-slider-value' },
          shown === 0 ? '原样' : (shown > 0 ? '+' : '') + shown,
        ),
      ),
    ),
  )
}

/** 护眼模式：整屏加一层暖色乘法层，压低蓝光。开关是全局的，和配色无关。 */
function DashRow() {
  const [value, setValue] = React.useState(() => prefs.dash)
  return React.createElement(SegmentRow, {
    title: '右栏仪表',
    note: '右栏顶部一块读数：地球、链路状态、逐核占用。关掉就只剩原来的四个入口。',
    value,
    options: [
      { value: 'on', label: '开启' },
      { value: 'off', label: '关闭' },
    ],
    onChoose: (next) => {
      setValue(next)
      window.__dsh550cSetDash(next)
    },
  })
}
/**
 * 三块读数挤一行：地球 / 链路 / 系统负载 各自一个开关；总开关关闭时自动收起。
 */
function DashPartsRow() {
  const [dashOn, setDashOn] = React.useState(() => prefs.dash !== 'off')
  const [parts, setParts] = React.useState(() => ({
    globe: prefs.dashGlobe !== 'off',
    link: prefs.dashLink !== 'off',
    system: prefs.dashSystem !== 'off',
  }))
  React.useEffect(() => {
    const onDash = () => setDashOn(prefs.dash !== 'off')
    window.addEventListener('dsh550c:dash-change', onDash)
    return () => {
      window.removeEventListener('dsh550c:dash-change', onDash)
    }
  }, [])
  if (!dashOn) return null
  const items = [
    { key: 'globe', field: 'dashGlobe', label: '地球' },
    { key: 'link', field: 'dashLink', label: '链路' },
    { key: 'system', field: 'dashSystem', label: '系统' },
  ]
  return React.createElement(
    'div',
    { className: 'dsh550c-skin-row' },
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-text' },
      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '右栏仪表 · 显示内容'),
      React.createElement('div', { className: 'dsh550c-skin-row-desc' }, '三块读数各自开关，改完立刻生效。'),
    ),
    React.createElement(
      'div',
      { className: 'dsh550c-skin-row-ctrl' },
      React.createElement(
        'div',
        { className: 'dsh550c-skin-seg' },
        items.map((item) =>
          React.createElement(
            'button',
            {
              key: item.key,
              type: 'button',
              className: parts[item.key] ? 'on' : '',
              onClick: () => {
                const next = parts[item.key] ? 'off' : 'on'
                setParts({ ...parts, [item.key]: next === 'on' })
                window.__dsh550cSetDashPart(item.field, next)
              },
            },
            item.label,
          ),
        ),
      ),
    ),
  )
}

function EyeRow() {
  const [value, setValue] = React.useState(() => prefs.eye)
  return React.createElement(SegmentRow, {
    title: '护眼模式',
    note: '在整块界面上叠一层很淡的暖色，压低蓝光；深色和纸白都能用，不影响配色本身。',
    value,
    options: [
      { value: 'on', label: '开启' },
      { value: 'off', label: '关闭' },
    ],
    onChoose: (next) => {
      prefs = { ...prefs, eye: next }
      writePrefs(prefs)
      setValue(next)
      persist()
      republish()
    },
  })
}
