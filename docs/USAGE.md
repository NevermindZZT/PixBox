# 使用说明（详细）

准备

1. 安装并打开 Adobe UXP Developer Tool（官方工具，用于加载未打包的 UXP 插件）。
2. 在 UXP Developer Tool 中选择 `Load Unpacked Plugin`，然后选择目录 `pixbox-toolbox`。
3. 点击 `Reload` 并在 Photoshop 中打开窗口 -> 扩展，找到 `PixBox Toolbox` 面板。

常见问题

- 如果点击按钮没有任何反应：检查 Photoshop 是否已打开且有活动文档。
- 如果弹出方法未找到错误（如 layer.translate is not a function）：表明当前 Photoshop 版本未导出这些快捷方法，建议查看控制台错误并反馈给我，我会提供针对你的版本的 batchPlay 实现。

调试

1. 打开 UXP Developer Tool 的 Console（或使用 Photoshop 的 Extensibility -> Console），查看插件运行期间抛出的错误。
2. 常见需要调整的点是 `batchPlay` 的事件名前缀或参数结构（不同版本 Action Descriptor 名称略有差异）。
