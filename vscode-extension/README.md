# Lab1 Phase 2 第一部分 · VSCode SVG 扩展交付报告

本项目实现 SVG 文件标记与源码大纲。扩展在资源管理器中为 SVG 文件显示 `[]`，保留文件名与内容。在文本编辑器中打开 SVG 后，原生大纲展示元素层级，并支持定位到源码。

## 安装与使用

- **安装包**　在 VSCode 扩展面板的 `…` 菜单中选择“从 VSIX 安装…”，选中 `svg-outline-badge-0.1.0.vsix`。从本仓库构建安装包的方法如下。

  ```sh
  npm ci
  npm run compile
  npx --yes @vscode/vsce package --out svg-outline-badge-0.1.0.vsix
  ```

- **源码运行**　在 VSCode 1.90 或更新版本中打开本仓库的 `vscode-extension/` 目录，执行 `npm ci` 和 `npm run compile`。在“运行和调试”面板选择“运行 SVG 扩展”，启动扩展开发宿主。
- **查看效果**　打开 [示例目录](examples)，在资源管理器查看标记，然后以文本编辑器打开 [example.svg](examples/example.svg)，展开“大纲”并点击节点。

## 实现设计

VSCode 宿主管理扩展生命周期、资源管理器、大纲视图和编辑器导航。扩展激活时，[入口模块](src/extension.ts) 注册文件装饰与文档符号两个提供器。宿主需要渲染文件条目或更新大纲时调用相应接口。

| 功能 | 对象组合与调用关系 |
| --- | --- |
| 文件标记 | VSCode 调用 `SvgDecorationProvider.provideFileDecoration` 并传入文件 URI。提供器检查扩展名和文件类型，返回 `FileDecoration`，由资源管理器呈现 `[]`。文件系统监听器通知宿主重新查询装饰。 |
| SVG 大纲 | VSCode 调用 `SvgSymbolProvider.provideDocumentSymbols`。提供器组合 `SvgOutlineParser`，将当前文本解析成含源码位置的节点树，再转换为 `DocumentSymbol` 和 `Range`。宿主据此展示层级和定位源码，编辑后会重新请求符号。 |

**Decorator 的对应关系。** 两者都在原有对象之外附加表现。经典 Decorator 通常实现与被包装对象相同的接口，并将请求委托给该对象。本扩展通过独立提供器返回装饰元数据，文件条目与标记的组合由 VSCode 完成。

**Adapter 的对应关系。** 文件装饰提供器将 URI 路径、文件类型和 SVG 判断规则转换为宿主接口所需的 `FileDecoration`。这是规则与宿主接口之间的数据适配。经典对象适配器通常包装一个已有对象并转发调用。更直接的例子是 `SvgSymbolProvider`，它持有独立解析器，并把解析结果适配为 VSCode 文档符号。

## Phase 1 代码复用评估

| 模块 | 评估 |
| --- | --- |
| SVG 解析 | 本扩展独立使用 `@xmldom/xmldom`；本仓库 CLI 使用 `saxes`。Phase 1 的 `SvgCodec` 服务于 CLI 导入，包含补 ID、图形类型检查和几何归一化。扩展需要保留原始标签、可选 ID 和源码位置，因此使用独立的 `SvgOutlineParser`。 |
| 领域模型 | 本仓库的 `Canvas` 和 `Shape` 面向图形编辑、唯一 ID 和几何操作。大纲仅需要名称、源码范围和子节点，采用更小的节点结构。 |
| 树遍历 | 复用深度优先递归的思路。本仓库 `DocumentView.tree()` 和 `branches()` 遍历领域对象并输出带缩进的终端文本。扩展遍历 XML 元素并保留结构，最终生成 VSCode 需要的嵌套符号，因此无需引入文本渲染代码。 |

## 验收与运行效果

对照启用扩展前后的表现，示例 SVG 从无符号的大纲变为可展开的元素树。在 VSCode 中检查了文件标记、节点点击定位、编辑后的大纲更新，以及 XML 暂时不完整时的处理。自动化验证通过 `npm run check` 和 `npm test` 执行，3 项测试覆盖嵌套、无 ID 元素、编辑前后的解析结果、不完整 XML 和源码范围。

**文件标记。** 资源管理器中的 `example.svg` 右侧显示 `[]`。

![SVG 文件标记](docs/images/vscode-svg-demo.png)

**大纲定位。** 选中 `rect#start` 后，编辑器定位到第 3 行。未指定 ID 的元素显示为 `text`。

![在大纲中选中 rect#start](docs/images/outline-selection.png)

![定位到源码第 3 行](docs/images/outline-source.png)

## 合入来源

本目录来自 [nianyucatfish/vscode-svg-helper](https://github.com/nianyucatfish/vscode-svg-helper)，导入版本为 `16d709dc2a83e63023f399d766153681250df24b`。通过 Git subtree 保留原始历史与作者；本仓库的适配只在 wxz667/SVG 中进行，未向源仓库提交改动。
