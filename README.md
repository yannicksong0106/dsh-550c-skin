<div align="center">

# dsh-550c-skin

**把 DeepSeek Harness 重绘为经典 550C 磷光控制台，或独立 UEG 联合政府航天工作台**

[简体中文](README.md) · [English](README.en.md)

[![npm](https://img.shields.io/npm/v/dsh-550c-skin?style=flat-square&logo=npm&label=npm&color=d97706)](https://www.npmjs.com/package/dsh-550c-skin)
[![npm downloads](https://img.shields.io/npm/dm/dsh-550c-skin?style=flat-square&label=%E6%9C%88%E4%B8%8B%E8%BD%BD)](https://www.npmjs.com/package/dsh-550c-skin)
[![npm total](https://img.shields.io/npm/dt/dsh-550c-skin?style=flat-square&label=%E6%80%BB%E4%B8%8B%E8%BD%BD)](https://www.npmjs.com/package/dsh-550c-skin)
[![Stars](https://img.shields.io/github/stars/yannicksong0106/dsh-550c-skin?style=flat-square&logo=github&label=Stars)](https://github.com/yannicksong0106/dsh-550c-skin/stargazers)
[![Forks](https://img.shields.io/github/forks/yannicksong0106/dsh-550c-skin?style=flat-square&label=Forks)](https://github.com/yannicksong0106/dsh-550c-skin/forks)
[![License](https://img.shields.io/badge/license-MITNC--1.0-red?style=flat-square)](LICENSE)

[视觉预览](#-视觉预览) · [UEG 航天皮肤](#-ueg-联合政府航天皮肤) · [经典 550C 配色](#-五套经典-550c-配色) · [右栏仪表](#-屏幕质感与右栏仪表) · [快速安装](#-快速安装) · [设置项](#-设置总览) · [公共契约](#-公共契约与让位协议) · [更新日志](CHANGELOG.md)

<br>

<img src="docs/preview-amber.png" alt="550C 琥珀磷光主界面" width="100%" />

<sub>经典 550C 五套磷光配色（含纸白白天模式、CRT 与 16 核右栏仪表）+ 全新独立 UEG 航天皮肤（深黑/深蓝/暗红/暖金/浅灰五套配色、动态流浪地球背景、620ms 便携身份工作台、写实与 32K 纯粒子 3D 地球）—— 与 <code>dsh-550c-boot</code> 共用同一套视觉语言。</sub>

</div>

---

## 🖼 视觉预览

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/preview-amber.png" alt="琥珀磷光主界面" width="100%" /><br>
      <sub><b>琥珀磷光 · Amber</b> · 冷黑底 + 琥珀高亮，还原 550C 主机控制台</sub>
    </td>
    <td width="50%" align="center">
      <img src="docs/preview-cyan.png" alt="冷青终端主界面" width="100%" /><br>
      <sub><b>冷青终端 · Cyan</b> · 冷静克制的遥测面板质感</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="middle">
      <img src="docs/dash-real.png" alt="右栏实时仪表：点阵字标、点云地球、链路与 16 核负载" height="420" /><br>
      <sub><b>右栏实时仪表 · 深色</b> · 9,500 点陆地地球 + 16 线程点阵负载</sub>
    </td>
    <td width="50%" align="center" valign="middle">
      <img src="docs/dash-paper.png" alt="纸白白天模式与右栏仪表" height="420" /><br>
      <sub><b>纸白白天模式 · Paper</b> · 暖档案纸底 + 墨黑字，强光下同样清晰</sub>
    </td>
  </tr>
</table>

---

## 🛰️ UEG 联合政府航天皮肤

全新独立视觉体系，在 **设置 → 550C → 外观** 中独立开关，与经典 550C 复古 CRT 风格完全隔离，原生适配 `dsh-550c-boot` 的 UEG 三幕开机演出：

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🪪 620ms 便携身份工作台 &amp; 五套配色</h3>
      <ul>
        <li><b>流式身份核验展开</b>：每次展开左栏自动播放 620ms「<code>UEG ACCESS PERMIT</code> 核验波纹 → 逐层流式挂载 → 便携工作台」无缝过渡</li>
        <li><b>随时展开完整证件</b>：顶部常驻紧凑身份卡，点击展开完整证件信息、自适应二维码与快捷配色切换栏</li>
        <li><b>五套航天配色热切</b>：<b>深黑（默认）/ 深蓝 / 暗红 / 暖金 / 浅灰（日间浅色模式）</b>，全顶栏、左右侧栏与二维码零闪烁同步切换</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🌍 动态流浪地球 &amp; 32K 纯粒子 3D 地球</h3>
      <ul>
        <li><b>推力极面动态背景</b>：对话区内置 Blender 渲染流浪地球推力极面动态背景与无框 <code>UEG // COMMAND LINK</code> 实时吞吐指令台</li>
        <li><b>算力调节</b>　拖动输入框下方的流浪地球，松手后应用。也可点击菱形刻度或用方向键逐档调节。滑块按工具栏剩余宽度伸缩，可用时隐藏模型菜单中的「推理等级」和模型名旁的档位。关闭 UEG 对话台或滑块不可用时，恢复原生入口。顶部光带独立显示吞吐率。</li>
        <li><b>右侧 <code>UEG // OPS DECK</code></b>：实时 WebGL 3D 流浪地球，支持鼠标拖拽自由 3D 旋转，同步展示实时 <code>NEURAL UPLINK</code> 算力波形</li>
        <li><b>写实 / 32K 粒子双形态</b>：一键在写实大气夜灯地球与 <b>32,000 颗纯 GPU 粒子</b>立体点云之间切换</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🎨 五套经典 550C 配色

五套配色的代码语法高亮（Shiki）、Git Diff 增删行、报错警示、选中态与主 / 次 / 弱三级文字均按 **WCAG AA（≥ 4.5:1）** 独立校准，保留磷光世界观的同时降低长时编码与阅读日志的视觉疲劳；随时可切回 **关闭** 还原 DSH 默认外观。

| 配色 | 明暗 | 气质与定位 |
| --- | :---: | --- |
| **白（默认）** | 深色 | 干净、克制的 P4 单色磷光，最适合全天高频编码 |
| **琥珀** | 深色 | 冷黑底 + 琥珀磷光强调，还原 550C 主机经典气质 |
| **绿** | 深色 | 经典 P1 绿磷光显示器，代码语法与 Diff 独立分色 |
| **青** | 深色 | 冷青色调，偏现代遥测控制台风格 |
| **纸白** | 亮色 | 暖档案纸底 `#f3efe6` + 墨色字 `#1c1b19`，自动关闭辉光并压低扫描线 |

---

## ✨ 屏幕质感与右栏仪表

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>📺 屏幕处理与排版</h3>
      <ul>
        <li><b>CRT 扫描线与暗角</b>：可组合或分别关闭（全部 / 仅扫描线 / 仅暗角 / 关闭）</li>
        <li><b>正文字体解耦</b>：正文自由切换无衬线 / 等宽；代码、终端与 HUD 始终等宽</li>
        <li><b>整屏亮度曝光</b>：深色 <code>0…+60</code>（screen 提亮），纸白 <code>-60…0</code>（multiply 压暗）</li>
        <li><b>暖色护眼层</b>：极淡 multiply 暖洗压低蓝光，深色与纸白均可叠加</li>
        <li><b>后台零空转</b>：窗口切后台自动暂停全部 CSS 动画，面板收起彻底停画</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>📊 右栏实时读数仪表</h3>
      <ul>
        <li><b>550C 点阵字标</b>：按笔顺逐格点亮，任务执行时轻呼吸</li>
        <li><b>点云地球</b>：9,500 个 Natural Earth 陆地点，9°/s 平滑自转</li>
        <li><b>链路状态</b>：实时显示 <code>LINK ESTABLISHED</code>、时延与吞吐读数</li>
        <li><b>系统负载</b>：CPU 条 + 16 核逐核点阵，直取 Windows <code>% Processor Utility</code>（与任务管理器同源）</li>
        <li><b>按块开关</b>：地球 / 链路 / 系统三块均可在设置里独立启用或隐藏</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🚀 快速安装

### 方式一：在 DSH 客户端内安装（推荐）

打开 DeepSeek Harness → **设置 → 插件 → 安装**：

```text
dsh-550c-skin@latest
```

安装完成后重启一次客户端即可生效。

### 方式二：命令行安装

```bash
npm i dsh-550c-skin
```

---

## 🎛️ 设置总览

所有外观项集中在 **设置 → 550C → 外观**，改动即时生效，无需重启：

| 设置项 | 可选值与说明 |
| --- | --- |
| **独立 UEG 皮肤** | 独立分组：一键启用/关闭 UEG 航天工作台；内置 **五套配色（深黑 / 深蓝 / 暗红 / 暖金 / 浅灰）**、动态流浪地球背景、UEG 品牌替换、指令台与便携侧边栏开关 |
| **经典 550C 配色** | `关闭` / `白` / `琥珀` / `绿` / `青` / `纸白` |
| **CRT** | `全部` / `仅扫描线` / `仅暗角` / `关闭`（仅经典 550C 生效） |
| **仪表盘** | `全部` / `仅侧边栏` / `仅背景` / `关闭` |
| **正文字体** | `无衬线` / `等宽`（代码、终端与 HUD 始终保持等宽） |
| **右栏仪表** | 总开关 · 地球 / 链路 / 系统三块独立开关（UEG 模式下自动呈现 `UEG // OPS DECK` 3D 流浪地球与双形态切换） |
| **亮度** | 滑块 `-60 … +60`（区间随深色 / 亮色自动适配） |
| **护眼模式** | `开启` / `关闭` |
| **版本** | 当前已装版本 · 直连 npm 检查更新 |

---

## 🎬 配套片头与版本历程

<table>
  <tr>
    <td>
      <b><a href="https://github.com/yannicksong0106/dsh-550c-boot">dsh-550c-boot</a></b>
      &nbsp;·&nbsp;
      <a href="https://www.npmjs.com/package/dsh-550c-boot">npm</a><br>
      同套件开机演出插件：550C 片头（五档倍速 + IndexedDB 200 MB 曲库）+ 可交互 UEG 三幕访问授权（中/英双语女声/男声配音 + 人声闪避背景音乐）。<br>
      <sub>两个插件完全独立、零代码依赖；单装皮肤即可创建完整的 550C 设置页，双装时由先加载方建页、另一方自动挂入子插槽。</sub>
    </td>
  </tr>
</table>

### 近期版本

| 版本 | 日期 | 要点 |
| --- | --- | --- |
| **0.1.0-beta.11** | 2026-12-20 | UEG 增加流浪地球算力滑块，收起重复的推理选项，改进模型档位识别及旧版主题兼容性检查 |
| **0.1.0-beta.10** | 2026-12-14 | 修复 issue #4（550C 推理档位按模型目录动态解析 `medium`/`xhigh`/`max`，兼容 DSH 0.3.x & 0.2.x 与 Cordis v4），UEG 左右侧栏重构为冷钢重工机能风格并修正 3D 地球推进发动机分布 |
| 0.1.0-beta.9 | 2026-12-12 | 新增独立 UEG 联合政府航天皮肤：五套深浅配色原地热切、620ms 便携身份工作台、动态流浪地球背景、右侧 WebGL 写实/32K 纯粒子 3D 地球（含浅灰无框光学融合），以及桌面端顶栏与右栏色阶全同步 |
| 0.1.0-beta.8 | 2026-12-06 | 平等幂等设置页选举、稳定公开 `--dsh-550c-*` token、五套配色 WCAG AA 校准、正文字体解耦、外部皮肤/壁纸让位协议 |
| 0.1.0-beta.7 | 2026-11-15 | 外观设置行号回到跨仓库 `10..59` 约定区间 |
| 0.1.0-beta.6 | 2026-11-11 | 右栏实时仪表上线；修复 macOS 窗口拖拽与 DSH 0.2.2 TPS 读数 |
| 0.1.0-beta.5 | 2026-10-28 | 整屏亮度滑块 + 纸白白天模式 + 护眼层 |
| 0.1.0-beta.4 | 2026-10-26 | 性能优化：消除合成层重绘，后台切窗自动停转 |

完整变更记录见 [CHANGELOG.md](CHANGELOG.md)。

---

## 🧩 公共契约与让位协议

<details>
<summary><b>展开查看公共 CSS Token 契约、宿主让位协议与跨仓库页面协调规范</b></summary>

### 1. 稳定公开 Token（供其它插件依赖）

下列 CSS 变量只在 550C 皮肤激活时写入 `<html>`，关闭或让位给外部皮肤时全部清除；破坏它们等同于破坏 API：

| 分类 | 公开变量 |
| --- | --- |
| **语义强调** | `--dsh-550c-accent`、`--dsh-550c-accent-strong`、`--dsh-550c-accent-dim` |
| **表面与边框** | `--dsh-550c-bg`、`--dsh-550c-panel`、`--dsh-550c-border` |
| **三级文字** | `--dsh-550c-text`、`--dsh-550c-text-secondary`、`--dsh-550c-text-tertiary` |
| **选区与代码** | `--dsh-550c-selection-bg`、`--dsh-550c-selection-text`、`--dsh-550c-code-bg`、`--dsh-550c-code-text` |
| **Git Diff** | `--dsh-550c-diff-add-bg`、`--dsh-550c-diff-add-text`、`--dsh-550c-diff-del-bg`、`--dsh-550c-diff-del-text` |
| **报错与 CRT** | `--dsh-550c-error`、`--dsh-550c-error-bg`、`--dsh-550c-scanline` |
| **字体栈** | `--dsh-550c-font-body`、`--dsh-550c-font-code`、`--dsh-550c-font-terminal`、`--dsh-550c-font-hud` |

> `--c-*`、内部属性、`.c-*` 节点与仪表内部 DOM 属于自由重构区，外部插件不应依赖。

### 2. 宿主让位协议

- **`html[data-dsh-skin]`**：当存在且值不为 `550c` / `dsh-550c` 时，550C 立即撤回全部公开与私有 token、DSH token 阶梯、样式表、暗色守卫（不误伤外部深色皮肤的 `body[data-ds-dark-theme]`）以及全部装饰节点；属性移除后自动无损恢复。
- **`body[data-we-wallpaper]`**：存在时停用 CRT 扫描线/暗角/辉光、背景网格、护眼与曝光层，保留 550C 配色本身。
- 两项属性均由 `MutationObserver` 持续监听；`.c-crt` / `.c-eye` / `.c-lift` 的 z-index 均低于 boot splash 的 `2147482000`。

### 3. 跨仓库设置页协调（dsh-550c-skin ↔ dsh-550c-boot）

两个包各持有一份逐字相同的 `src/page-contract.js`，经 `scripts/check-skin-contract.mjs` 自动校验：

- 协调对象：`window.__dsh550cSettingsPage = { owner, claimants }`；谁先加载谁创建 `settings.section` 页面（id `550c`），owner 卸载时存活方立刻重新选举重建。
- 三个稳定插槽：`settings.550c.item`（skin `10..59` / boot 兜底 `≥90`）、`settings.550c.anim.550c`（boot `50..89`）、`settings.550c.anim.ueg`（boot `50..89`）；不存在 orbit slot。
- 其它公开符号：`__dsh550cSkinVersion`（skin 宿主注入）、`splashPlayed`（boot 标记位）。

</details>

---

## 📌 已知限制

- **桌面端更新方式**：桌面端由客户端独占管理 `desktop` profile，检查更新会提示前往 **设置 → 插件** 安装。
- **Beta 阶段**仍会微调视觉细节，公开 Token 与跨包契约保持向后兼容。

---

<div align="center">

从 0.1.0-beta.11 起，Ziyang Song 的新增原创内容采用 [MITNC-1.0](LICENSE)。此前按 MIT 发布的内容和第三方贡献保留原许可，详见 [CREDITS.md](CREDITS.md)。

© [Ziyang Song](https://github.com/yannicksong0106) · 配色原稿来自 [Voidpocket](https://github.com/Voidpocket) · 详见 [CREDITS.md](CREDITS.md)

</div>
