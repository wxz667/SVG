# SVG Outline and Badge（Lab2 第一部分）

VSCode 扩展：Explorer 为普通 SVG 文件显示 `[]`，原生大纲显示 SVG 元素层级；文件名和文件内容均不修改。

## 安装 VSIX

在 VSCode 扩展面板右上角点击 `…`，选择“从 VSIX 安装…”，选中 `svg-outline-badge-0.1.0.vsix`；如有提示，重载窗口。打开 SVG 时请使用文本编辑器。安装包为本地构建产物，不随源码提交；从源码生成：

```sh
npm ci
npm run compile
npx --yes @vscode/vsce package --out svg-outline-badge-0.1.0.vsix
```

已在独立的 VSCode 扩展目录测试安装成功；界面效果需在实际使用窗口中验收。

## 源码开发运行

要求 Node.js 及 VSCode 1.90 或更新版本。

```sh
npm install
npm run check
npm test
npm run compile
```

在 VSCode 打开本目录，按 F5 启动 Extension Development Host；在新窗口打开本项目的 `examples` 文件夹，再通过“以文本编辑器打开”打开 `example.svg`，展开资源管理器的“大纲”。点击节点应跳到对应源码，修改 id 后应自动更新。将 XML 改为不完整内容时大纲允许清空，修复后应恢复。名为 `something.svg` 的目录、非 SVG 文件不应显示标记。

## 验收记录

在未启用插件的开发窗口中，打开 SVG 文本文件时，VSCode 大纲显示“在文档中找不到符号”。启用插件后，大纲显示了 `svg → g#flow → rect#start / g#nested → text` 层级。

用户在扩展开发窗口中确认：SVG 标记只出现在 SVG 文件旁；点击大纲节点可定位源码，编辑后大纲更新，不完整 XML 不会导致崩溃。测试期间曾出现扩展宿主窗口退出，随后用户反馈似乎已正常；日志中曾记录扩展宿主异常退出，但未确定原因，不能声称已修复。

自动化测试覆盖解析器的嵌套、无 ID、编辑前后内容、错误 XML 和部分源码位置，共 3 项测试；这些测试不能替代 VSCode 界面验收。

以下截图由用户在扩展开发窗口中提供，可见 SVG 文件旁的 `[]` 标记、原生大纲层级及编辑器源码：

![SVG 文件标记与大纲](docs/images/vscode-svg-demo.png)

大纲点击定位由用户手动确认。以下两张配套截图分别显示选中的 `rect#start` 节点和编辑器中对应的第 3 行：

![大纲中选中的 rect 节点](docs/images/outline-selection.png)

![定位到 SVG 源码第 3 行](docs/images/outline-source.png)

## 设计

VSCode 宿主管理编辑器、资源管理器及视图生命周期，调用插件注册的 `FileDecorationProvider` 和 `DocumentSymbolProvider`。扩展负责判断文件并返回装饰信息、解析当前文档并构造符号树；当文档变化时，VSCode 请求新的文档符号。文件系统监听器通知宿主重新查询文件装饰。

文件装饰使用宿主提供的 FileDecoration 数据叠加界面，与经典 Decorator 一样提供附加表现，但并不包装文件对象、也不扩展原对象行为，不能简单等同经典 Decorator。`SvgSymbolProvider` 将解析器结果转换成 VSCode 的 `DocumentSymbol`/`Range`，承担适配不同接口的作用；解析器本身并不依赖 VSCode。

Phase 1 的 SVG 领域模型适合画布编辑与 ID 定位，但其读取流程会补 ID、拒绝非内置类型，并丢失原始源码位置；大纲需要保留无 ID 元素、源码位置及编辑中的不完整文本。因此本扩展复用 XML 解析思路与 xmldom，而不直接复用 Phase 1 的文档模型或读入流程。

## 目前限制

只对文件扩展名为 `.svg` 且语言模式为 XML 或 SVG 的文档注册大纲。不解析外部 DTD；不完整或错误 XML 返回空大纲。不同 XML 扩展也可能为同一文档提供大纲。
