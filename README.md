# PixBox Toolbox (Photoshop 插件)

简体中文文档 — 一个轻量的 Photoshop UXP 面板插件，包含两个小工具：

- 图层随机位置（将选中图层随机移动）
- 图层大小批量修改（按指定宽度或高度等比缩放）

## 目录结构

- manifest.json — 插件清单
- index.html — 面板主界面
- styles.css — 样式
- main.js — 插件逻辑与 Photoshop 操作

## 安装与测试（UXP）

1. 将本文件夹 `pixbox-toolbox` 放到你的 UXP 插件目录，或使用 Adobe UXP Developer Tool 导入。推荐使用 UXP Developer Tool：

   - 打开 UXP Developer Tool，选择 "Load Unpacked Plugin"，指向本项目目录 `pixbox-toolbox`。
   - 启动或重启 Photoshop，打开菜单栏窗格 -> 扩展面板 -> 找到 "PixBox Toolbox" 面板。

## 使用说明

1. 图层随机位置
   - 勾选 `允许图层超出画布` 则图层可能移出画布边界；不勾选则保证整个图层在画布内。
   - 选中若干图层后点击 `随机移动选中图层` 即可。

2. 图层大小批量修改
   - 选择按宽度或按高度模式，输入像素值（整数），点击 `批量修改大小（保持宽高比）`。
   - 将对每个选中图层按选中模式等比缩放（保持宽高比）。
