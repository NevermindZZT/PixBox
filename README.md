# PixBox Toolbox (Photoshop 插件)

![version](https://img.shields.io/badge/version-1.0.0-brightgreen.svg)
![license](https://img.shields.io/badge/license-Apache%202.0-blue.svg)

简体中文文档 — 一个轻量的 Photoshop UXP 面板插件，提供若干常用的图层批处理小工具，帮助快速整理与调整画面元素。

## 主要功能

- 图层随机位置：将选中图层随机移动到画布内（可允许超出画布）。
- 图层大小批量修改：按指定宽度或高度等比缩放，或为每个图层应用范围内的随机尺寸。
- 图层批量旋转：对选中图层统一旋转或为每个图层随机旋转（指定范围）。
- 图层对齐排列：按水平或垂直方向排列选中图层，支持自定义间距与三种对齐（起始/中心/结束）。

## 目录结构（重要文件）

- `manifest.json` — 插件清单
- `index.html` — 面板主界面
- `styles.css` — 面板样式
- `main.js` — 前端事件绑定与 UI 逻辑
- `tools/` — 工具实现脚本：`randomize.js`、`resize.js`、`rotate.js`、`align.js`、`utils.js` 等

## 调试（使用 UXP Developer Tool）

1. 下载或克隆本仓库到本地。
2. 打开 Adobe UXP Developer Tool，选择 `File` → `Add Plugin`，定位到本项目目录， 选择 `manifest.json`。
3. 在 UXP 工具中运行/刷新插件，会在 Photoshop 的扩展面板中显示 `PixBox Toolbox`。

## 安装

1. 使用打包好的插件文件（`.ccx` 格式），通过 Adobe Creative Cloud 桌面应用安装。

2. 或者将本项目目录复制到 Photoshop 插件目录下（比如 PS 2026 默认位于 `C:\Program Files\Adobe\Adobe Photoshop 2026\Plug-ins`），然后重启 Photoshop。之后在 `增效工具` 面板中找到 `PixBox Toolbox`。

## 使用说明（快速）

- 图层随机位置
  - 选中图层 → 勾选或取消 `允许图层超出画布` → 点击 `随机移动选中图层`。

- 图层大小批量修改
  - 选择 `按宽度` 或 `按高度` → 输入目标像素值 → 点击 `批量修改大小（保持宽高比）`。
  - 或置入最小/最大值后点击 `随机修改大小（范围）`，每个图层会获得独立随机目标尺寸。

- 图层批量旋转
  - 输入角度后点击 `应用统一旋转`，或者设置最小/最大角度后点击 `按范围随机旋转`。

- 图层对齐排列
  - 选择 `水平排列` 或 `垂直排列` → 设置 `间距(px)` → 在 `对齐方式` 选择 `起始/中心/结束` → 点击 `应用排列`。
  - 注意：插件会按你在图层面板中的顺序逐层排列（默认从包含选中图层边界的最小左/上坐标开始）。

## License

This project is licensed under the Apache License 2.0 — see the [LICENSE](LICENSE) file for details.
