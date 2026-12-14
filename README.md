<div align="center">
  <img src="docs/icon-blue.png" width="104" alt="Hamster Planner（蓝调）" />
  &nbsp;
  <img src="docs/icon-pink.png" width="104" alt="Hamster Planner（粉雾）" />

  <h1>🐹 小仓鼠工作台 · Hamster Planner</h1>

  <p>把课表、DDL、按日倒计时和桌面文件夹收进一个淡粉色磨砂玻璃工作台，<br/>再配一个常驻桌面的透明小组件——随手记一笔，两边立刻同步。</p>

  <p>
    <a href="https://tauri.app"><img src="https://img.shields.io/badge/Tauri-2.x-24C8DB?logo=tauri&logoColor=white" alt="Tauri 2" /></a>
    <img src="https://img.shields.io/badge/macOS-12%2B-000000?logo=apple&logoColor=white" alt="macOS 12+" />
    <img src="https://img.shields.io/badge/universal-arm64%20%7C%20x86__64-4C9F70" alt="Universal" />
    <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT" /></a>
  </p>

  <p>
    <a href="https://github.com/xiaoxiaoLee424/hamster-planner/releases/latest"><b>⬇️ 下载最新版</b></a>
    &nbsp;·&nbsp;
    <a href="#-快速开始">快速开始</a>
    &nbsp;·&nbsp;
    <a href="#-从源码构建">从源码构建</a>
  </p>
</div>

![三竖栏小仓鼠工作台](docs/preview-main.png)

## 🐹 两个窗口，一份数据

<table>
<tr>
<td width="330" valign="top"><img src="docs/preview-widget.png" width="300" alt="桌面小组件" /></td>
<td valign="top">

**主工作台** · 1280 × 820，macOS 透明标题栏

- 左栏：小仓鼠桌宠（啃瓜子 / 戴眼镜 / 元气加油 / 打盹）+ 自然语言排期 + 拟物文件夹
- 中栏：月历 + 节日标签 + 当日时间轴（并发任务并排、冲突标红、漏学重排）
- 右栏：按日倒计时 / 正计时 + DDL 看板（**单列 / 分栏** 两种视图）

**桌面小组件** · 360 × 468，透明无边框、常驻置顶

- 小仓鼠状态、按日倒计时 / 正计时、最紧迫 DDL、今日安排
- 一句话快捷输入，写完主窗口实时刷新
- 拖动顶部移动位置，双击卡片唤回工作台，`Esc` 隐藏

两个窗口共用同一份 `localStorage`，通过 `storage` 事件跨窗口实时同步；没有账号、没有服务器。

</td>
</tr>
</table>

## 🎨 界面主题

顶部控制条右侧的 **「粉 / 蓝」** 可以一键切换界面主题，主窗口和桌面小组件会同时换色，选择跟数据一起保存在本地，重启后仍然生效。

![蓝色主题](docs/preview-main-blue.png)

## ✨ 功能

- 🗓 **月历 + 当日时间轴**：节日/节气标注，同时间段任务左右并排，冲突自动标红并可一键顺延到空闲槽
- 🐹 **小仓鼠排期**：直接说「明天下午2点到4点图书馆看论文」「周五前交实验报告」，自动判断是日程还是 DDL
- 📚 **长线目标拆解**：说「准备四六级」，确认截止日/基础/每日投入后生成 3 套方案，一键铺进未来日历
- 📂 **拟物文件夹**：新建彩色文件夹，拖入 `.zip / .pdf / .docx / .py` 等任意文件，按预计时长一键排期
- ⏳ **按日计时**：倒计时「还有 X 天」与正计时「已经第 X 天」并排显示
- ✅ **DDL 看板**：紧迫度排序、逾期/今天/3 天内分组（分栏视图）、勾选归档与撤销、一键排入日历
- 🎨 **粉色 / 蓝色双主题**：顶部一键切换，主窗口与桌面小组件同步换色，主按钮、DDL 徽标、日历选中态一起跟随
- 🧰 **初始化 / 备份**：加载示例数据、清空重来、导出/导入 JSON 备份、批量粘贴导入课表

## 🖼 App 图标（与界面主题独立）

界面主题是运行时切换的；App 图标需要在打包时选择，蓝调 / 粉雾两份 PNG 都放在 `docs/` 里。



| 蓝调（App 默认） | 粉雾（备选） |
| :---: | :---: |
| <img src="docs/icon-blue.png" width="132"> | <img src="docs/icon-pink.png" width="132"> |

图标主体是一页月历 + 一张浮在右下角的 DDL 清单卡：日历里有一格打了勾，清单卡上勾掉两项，白色圆角底、外角透明。想换配色，用另一张 PNG 重新生成即可：

```bash
npx tauri icon docs/icon-pink.png   # 或在 docs/icon-blue.png / docs/icon-pink.png 之间切换
```

## 📦 下载安装

> macOS 12+，通用包（Apple Silicon / Intel 均可）。

1. 到 [Releases](https://github.com/xiaoxiaoLee424/hamster-planner/releases/latest) 下载 `Hamster.Planner_0.1.0_universal.dmg`
2. 打开 dmg，把 **Hamster Planner** 拖进「应用程序」
3. **首次打开会被 macOS 拦截**（应用未做 Apple 公证）。如果弹窗只有「完成 / 移到废纸篓」，点「完成」，然后在「终端」执行：

   ```bash
   xattr -dr com.apple.quarantine "/Applications/Hamster Planner.app"
   open "/Applications/Hamster Planner.app"
   ```

   也可以：系统设置 → 隐私与安全性 → 底部「仍要打开」；或右键 App → 打开。每次更新版本后可能需要再执行一次。

## 🚀 快速开始

1. 打开 App，点顶部 **「初始化 / 备份」→「加载示例数据体验」**，先看看完整效果
2. 点顶部 **「桌面小组件 ↗」** 可以把小组件重新叫出来
3. 在小组件底部输入框写一句话（例如「明天下午3点到4点去图书馆」），回车即写入
4. 关闭主窗口只会**收进小组件**，不会退出 App；要退出请用 `⌘Q`

## 🔐 数据与隐私

- 所有数据只保存在本机 WebView 的 `localStorage`（key：`hamster_planner_v6_state`），不联网、不上传
- 「初始化 / 备份 → 导出本地备份」会写到 `~/Downloads/hamster-planner-backup-<日期>.json`
- 换电脑：旧机导出 JSON → 新机同一入口导入即可

## 🛠 从源码构建

需要：macOS 12+、Xcode Command Line Tools、Node.js 20+、Rust stable。

```bash
git clone https://github.com/xiaoxiaoLee424/hamster-planner.git
cd hamster-planner
npm install

npm run tauri dev        # 开发模式（Vite 热更新 + 双窗口）
npm run tauri build      # 当前架构打包（.app / .dmg 在 src-tauri/target/release/bundle）

# 通用包（Apple Silicon + Intel）
rustup target add x86_64-apple-darwin
npm run tauri build -- --target universal-apple-darwin
```

只想调前端样式时，`npm run dev` 能在浏览器里单页预览（桌面窗口能力会自动降级）。

## 📁 项目结构

```
hamster-planner/
├─ index.html              # 主工作台（三竖栏）
├─ widget.html             # 独立桌面小组件
├─ src/
│  ├─ styles.css           # Tailwind v4 + 磨砂玻璃样式
│  ├─ main.ts              # 主窗口 Tauri 胶水：收进小组件 / 唤出小组件 / 备份写盘
│  ├─ widget.ts            # 小组件逻辑：数据同步、快捷写入、双击唤回、右下角定位
│  └─ widget.css           # 小组件样式（透明窗口）
├─ src-tauri/
│  ├─ src/lib.rs           # save_backup：把 JSON 备份写入 ~/Downloads
│  ├─ tauri.conf.json      # 双窗口配置
│  └─ capabilities/        # 拖拽 / 显示隐藏 / 定位等窗口权限
└─ docs/                   # README 截图
```

## ⚠️ 已知限制

- 安装包**未签名、未公证**，首次启动需要右键「打开」（见上）
- 目前只发布 macOS 版；Tauri / 前端代码本身是跨平台的，其他平台需自行编译
- 数据存本机，不做云同步
- 小组件为透明置顶窗口，全屏视频/演示时可能盖在最上层，可用 `Esc` 或右上角 ✕ 收起

## 📄 License

[MIT](LICENSE) © 2026 xiaoxiaoLee424

---

如果这个小仓鼠帮到了你，欢迎点个 ⭐ Star 支持一下～
