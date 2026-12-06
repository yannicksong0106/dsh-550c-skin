# dsh-550c-skin

[中文](README.md) | [English](README.en.md)

[![npm](https://img.shields.io/npm/v/dsh-550c-skin?style=flat-square&logo=npm&label=npm)](https://www.npmjs.com/package/dsh-550c-skin)
[![npm downloads](https://img.shields.io/npm/dm/dsh-550c-skin?style=flat-square&label=npm%20%E6%9C%88%E4%B8%8B%E8%BD%BD)](https://www.npmjs.com/package/dsh-550c-skin)
[![npm total](https://img.shields.io/npm/dt/dsh-550c-skin?style=flat-square&label=npm%20%E6%80%BB%E4%B8%8B%E8%BD%BD)](https://www.npmjs.com/package/dsh-550c-skin)
[![Stars](https://img.shields.io/github/stars/yannicksong0106/dsh-550c-skin?style=flat-square&logo=github&label=Stars)](https://github.com/yannicksong0106/dsh-550c-skin/stargazers)
[![Forks](https://img.shields.io/github/forks/yannicksong0106/dsh-550c-skin?style=flat-square&label=Forks)](https://github.com/yannicksong0106/dsh-550c-skin/forks)
[![Last commit](https://img.shields.io/github/last-commit/yannicksong0106/dsh-550c-skin?style=flat-square&label=%E6%9C%80%E8%BF%91%E6%8F%90%E4%BA%A4)](https://github.com/yannicksong0106/dsh-550c-skin/commits/master)
[![License](https://img.shields.io/github/license/yannicksong0106/dsh-550c-skin?style=flat-square&label=%E8%AE%B8%E5%8F%AF%E8%AF%81)](LICENSE)

**把 DeepSeek Harness 的整个界面换成 550C 控制台。**

五套配色（四套 550C 磷光配色 + 纸白白天模式）、一层扫描线、一圈暗角、可独立选择的正文字体、机器读数栏 —— 和 `dsh-550c-boot` 的开机片头是同一套视觉。

![琥珀配色下的主界面](docs/preview-amber.png)

![青色配色下的主界面](docs/preview-cyan.png)

![纸白（亮色主题）下的主界面](docs/preview-paper.png)

---

## 功能

### 🎨 五套配色（面向长时阅读与编码校准）

| 配色 | 感觉 |
| --- | --- |
| **白** | 干净、克制的 P4 单色磷光（默认） |
| **琥珀** | 冷黑底 + 琥珀磷光强调，还原 550C 主机气质 |
| **绿** | 经典 P1 绿磷光显示器，代码与 Diff 语义独立分色 |
| **青** | 冷青色调，偏现代遥测控制台 |
| **纸白** | 亮色主题：纸白底 + 墨色字，白天 / 强光下用 |

五套配色的代码语法高亮（Shiki）、Git Diff 增删行、报错警示、选中态以及主 / 次 / 弱三级文字均按 WCAG AA（≥ 4.5:1）独立校准，保留磷光世界观的同时降低长时编码与看日志的视觉疲劳。也可以选 **关闭**，回到 DSH 原本的外观。

### 📺 屏幕质感

- **扫描线**：一层极淡的横向条纹，可以关掉
- **护眼模式**：整屏一层极淡的暖色，压低蓝光（深色/纸白都能用）
- **暗角**：四角压暗，注意力集中到中间
- **正文字体**：正文可选无衬线 / 等宽；代码、终端与 HUD 始终等宽，不随正文变化
- **机器读数栏**：把界面上的数值换成控制台的写法

### 📊 右栏仪表

右侧栏换成一块读数面板（设置里可以逐块开关）：

| 块 | 是什么 |
| --- | --- |
| **点阵字标** | 550C 字标，按笔顺逐格点亮 |
| **点云地球** | 9 500 个陆地点，9°/s 自转 |
| **链路状态** | LINK ESTABLISHED / 时延 / 主机路由 |
| **系统负载** | CPU 条 + 16 核逐核点阵 |

CPU 读的是 Windows 性能计数器 `% Processor Utility`，和任务管理器同源 —— 不是
`% Processor Time`（16 核机器上它只有 4%，看着像没在干活）。

面板收起或切到功能页时**彻底停画**，不占 CPU。

### ⚙️ 设置

设置里的 **550C → 外观** 页：

- 换配色、调扫描线与暗角、开关等宽字体和面板风格
- **实时生效**，不用重启
- **记住你的选择**：存在本机（宿主半边写状态文件，客户端再拿 localStorage 兜一层）

### 🔄 检查更新

设置页里有**版本**一行：显示当前装的版本、去 npm 上查有没有新版，有的话可以一键更新（桌面端会让你去「设置 → 插件」里装）。

### 🎬 配套片头

同一个套件里还有一个开机片头插件：

> **[dsh-550c-boot](https://www.npmjs.com/package/dsh-550c-boot)** —— 550C 开机动画，接一段可交互的 UEG 访问授权。

两个插件**各自独立安装、互不依赖**；两个都装时，550C 设置页由**先加载的那个**创建，另一个只往页面的子插槽里加自己的行。单独装皮肤时，皮肤自己创建这一页 ——「外观」入口不依赖 boot。

---

## 稳定契约区（跨仓库）

`dsh-550c-skin` 与 `dsh-550c-boot` 各自独立发布、互不 import。下面这几项是**唯一**的跨仓库约定，改动必须两边同步，并由两个仓库的 `scripts/check-skin-contract.mjs` 逐字/结构校验。其余内部实现可以自由重构。

### 1. 页面协调协议

两个包各存一份内容逐字相同的 `src/page-contract.js`（脚本会比对规范化后的 sha）。

- 公共协调对象：`window.__dsh550cSettingsPage = { owner, claimants }`
- **谁先加载谁创建** `settings.section` 页面（id `550c`）；后加载者不抢页面，只按下面的 slot 挂自己的行
- 页面注册统一走 `ctx.slots.inject('settings.section', …)`：插槽尚未声明时自然等待，不需要定时器
- `settings.section` 声明后的**首个 claimant 立刻成为 owner**
- **owner 释放**（disposer / 插件 teardown / 运行期卸载）时，存活的 claimant 立刻**重新选举并重建页面**，入口不会永久空白
- 两个插件同时 claim：JS 单线程，先到先得
- **重复 apply / 热重载幂等**：同一 claimant 重复 claim 只会原地刷新；注册同一 id 走 `dsh550cSafeRegister`，**不抛错**

### 2. 三个稳定 slot

| slot | 分组 | 谁往里挂 |
| --- | --- | --- |
| `settings.550c.item` | 外观 | skin（号段 10..59）；boot 只放 ≥90 的兜底行 |
| `settings.550c.anim.550c` | 550C 片头 | boot（号段 50..89） |
| `settings.550c.anim.ueg` | UEG 授权 | boot（号段 50..89） |

第三方插件可以按这三个 slot 挂载自己的行。不存在 orbit slot。

### 3. 其它公开符号

| 符号 | 归属 | 说明 |
| --- | --- | --- |
| `--dsh-550c-*` | skin | 皮肤对外发布的公开 CSS 变量（选中态 / 代码 / diff / 报错 / 扫描线等），见下文「公共契约」 |
| `__dsh550cSkinVersion` | skin | 宿主半边注入的已装版本号；boot 判「皮肤在不在」只读它 |
| `splashPlayed` | boot | `window.__dsh550cState` 上的标记位：本页面是否已自动播过片头 |

页面 shell（tabs / tablist / tab / tabpanel / 摘要 / 胶囊切换条）与子 slot 声明在两个包里可重复，由跨仓库测试钉住，防止漂移。

---

## 版本

| 版本 | 日期 | 一句话 |
| --- | --- | --- |
| **0.1.0-beta.8** | 2026-12-06 | 平等幂等设置页选举、稳定公开 token、长时编码语义色校准、字体解耦、外部主题/壁纸让位协议 |
| 0.1.0-beta.7 | 2026-11-15 | 设置行号回到 10..59 段（跨仓库约定） |
| 0.1.0-beta.6 | 2026-11-11 | 右栏仪表上线；修 macOS 窗口拖拽、修 TPS 读数 |
| 0.1.0-beta.5 | 2026-10-28 | 亮度滑块 + 纸白主题 |
| 0.1.0-beta.4 | 2026-10-26 | 性能版：开着皮肤不再吃 30% CPU |

完整记录见 [CHANGELOG.md](CHANGELOG.md)。

## 安装

```bash
npm i dsh-550c-skin
```

或者直接在 DSH 里：**设置 → 插件 → 安装** `dsh-550c-skin@latest`。装完重启一次客户端。

---

## 怎么用

```
设置 → 550C → 外观
  配色      关闭 / 白 / 琥珀 / 绿 / 青 / 纸白
  CRT       全部 / 仅扫描线 / 仅暗角 / 关闭
  仪表盘    全部 / 仅侧边栏 / 仅背景 / 关闭
  正文字体  无衬线 / 等宽（代码、终端、HUD 始终等宽）
  右栏仪表  总开关 · 地球 / 链路 / 系统分件开关
  亮度      -60 … 60
  护眼模式  开启 / 关闭
  版本      当前版本 · 检查更新
```

---

## 公共契约（供其它插件使用）

### 稳定契约区

下列名称可以跨版本依赖；破坏它们等同于破坏 API。颜色均为合法 CSS 颜色，字体为完整
`font-family` 值。

- 语义颜色：`--dsh-550c-accent`、`--dsh-550c-accent-strong`、`--dsh-550c-accent-dim`
- 表面：`--dsh-550c-bg`、`--dsh-550c-panel`、`--dsh-550c-border`
- 文字：`--dsh-550c-text`、`--dsh-550c-text-secondary`、`--dsh-550c-text-tertiary`
- 选区：`--dsh-550c-selection-bg`、`--dsh-550c-selection-text`
- 代码：`--dsh-550c-code-bg`、`--dsh-550c-code-text`
- Diff：`--dsh-550c-diff-add-bg`、`--dsh-550c-diff-add-text`、`--dsh-550c-diff-del-bg`、`--dsh-550c-diff-del-text`
- 错误：`--dsh-550c-error`、`--dsh-550c-error-bg`
- CRT：`--dsh-550c-scanline`
- 字体：`--dsh-550c-font-body`、`--dsh-550c-font-code`、`--dsh-550c-font-terminal`、`--dsh-550c-font-hud`

这些值只在 550C 皮肤开启时写入 `<html>`；皮肤关闭或让位给外部宿主时全部清除。

### 自由重构区

`--c-*`、内部属性、`.c-*` 节点、设置行 DOM 以及皮肤自己的仪表实现都不是公共契约，
可在不升主版本的情况下重构。其它插件不得读取或覆盖它们。

### 宿主让位协议

- `html[data-dsh-skin]`：存在且值不是 `550c` / `dsh-550c` 时，550C 立即撤销自己的全部
  token（公开 `--dsh-550c-*` 与私有 `--c-*`）、DSH token 阶梯、样式表、暗色守卫（不误伤外部深色皮肤的 `body[data-ds-dark-theme]`）以及 CRT / 控制台顶栏 / 右栏仪表等全部装饰节点；属性消失后自动无损恢复。
- `body[data-we-wallpaper]`：存在时停用 CRT scan/vignette/bloom、网格、护眼与曝光层，
  配色本身保持 550C。
- 两个属性都由 `MutationObserver` 持续监听，晚于皮肤加载的宿主也能正确让位。
- `.c-crt/.c-eye/.c-lift` 的 z-index 均低于 boot splash 的 `2147482000`。

---

## 已知限制

- **桌面端不能自动更新**（desktop profile 由客户端独占管理）—— 检查更新会告诉你去「设置 → 插件」里装
- 现在是 **beta**（`0.1.0-beta.8`），配色的细节还会调整；稳定契约区除外

---

## 授权与致谢

MIT © [Ziyang Song](https://github.com/yannicksong0106)

配色原稿来自 **[Voidpocket](https://github.com/Voidpocket)** 的 550C 片头动画；皮肤工程由 **Ziyang Song** 完成。详见 [CREDITS.md](CREDITS.md)。
