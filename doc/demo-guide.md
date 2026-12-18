# 第一、第二部分现场演示手册

仓库：[wxz667/SVG](https://github.com/wxz667/SVG)
第一部分源码：[vscode-extension](https://github.com/wxz667/SVG/tree/main/vscode-extension)
第二部分报告：[SVG CLI 插件式重构](https://github.com/wxz667/SVG/blob/main/doc/submission-report.md)

建议安排：准备工作提前完成；第一部分约 4 分钟，第二部分约 7 分钟，最后展示测试结果约 1 分钟。

**使用说明：标有 PowerShell 的命令在 Windows 终端执行；标有 CLI 的命令在编辑器出现 `svg>` 后输入。复制 CLI 命令时不要额外输入 `svg>`。**

## 0. 提前准备

需要 Node.js 20 或更新版本、VSCode 1.90 或更新版本。以下路径按当前电脑的 `D:\SVG` 编写。

PowerShell：

```powershell
cd D:\SVG
node --version
npm ci
npm ci --prefix vscode-extension
npm run build
npm run build:vscode
npm run check:vscode
npm run test:all
```

预期：扩展类型检查通过；CLI 119 项测试和 VSCode 扩展 3 项测试分别全部通过。依赖安装建议在演示前完成，现场不必重新下载。

打开两个终端：一个用于 VSCode 启动或测试，另一个用于 CLI 演示。关闭旧的 CLI 会话，以免把 PowerShell 命令输入到 `svg>` 中。

## 1. 第一部分：VSCode SVG 扩展

### 1.1 启动扩展开发宿主

PowerShell：

```powershell
cd D:\SVG
code vscode-extension
```

如果 `code` 无法识别，直接在 VSCode 中选择“文件 → 打开文件夹”，打开 `D:\SVG\vscode-extension`。

1. 确认当前 VSCode 打开的是 **vscode-extension 子目录**。
2. 按 F5，在需要选择时选择“运行 SVG 扩展”。
3. 等待新窗口出现，标题应包含“扩展开发宿主”。
4. 新窗口会自动打开 `examples` 目录。

可这样介绍：

> 第一部分实现了两个宿主扩展能力：Explorer 文件装饰和原生 Outline。我们通过 Provider 接口注册功能，由 VSCode 调用并展示结果。

### 1.2 展示 SVG 文件标记

在新窗口左侧 Explorer 查看 `example.svg`，其名称旁应显示 `[]`。再通过 Explorer 的“新建文件/文件夹”操作创建以下对照项：

| 项目 | 类型 | 预期 |
|---|---|---|
| `example.svg` | 现有 SVG 文件 | 显示 `[]` |
| `notes.txt` | 新建文本文件 | 无标记 |
| `folder.svg` | 新建文件夹，注意选择“新建文件夹” | 无标记，即使目录名以 .svg 结尾 |

这两个对照项只用于本地演示，不必提交到 Git。

可这样介绍：

> 提供器除了检查扩展名，还检查文件类型，因此目录不会误标。`[]` 是宿主显示的装饰信息，真实文件名仍是 example.svg，文件内容也没有因为标记而改变。

建议截图：Explorer 同时显示三个项目，便于对比。

### 1.3 展示大纲层级与定位

1. 在扩展开发宿主中打开 `example.svg`。
2. 如果显示成图片预览，右键编辑器标签，选择“重新打开编辑器的方式 → 文本编辑器”。
3. 在 Explorer 下方展开“大纲/Outline”；若看不到，通过“视图 → 打开视图”搜索“大纲”。
4. 展开全部节点，预期结构如下：

```text
svg
└── g#flow
    ├── rect#start
    └── g#nested
        └── text
```

5. 点击 `rect#start`，编辑器应定位到第 3 行的 `<rect ...>`。
6. 指出 `text` 节点没有 id，但仍正确出现在大纲中。

可这样介绍：

> 扩展把 XML 元素树适配为 DocumentSymbol 树。有 id 时显示“标签名#id”，没有 id 时仅显示标签名。定位依赖元素的源码范围，不是用搜索节点名称来模拟导航。

建议截图：大纲选中 `rect#start`，编辑器同时显示第 3 行。

### 1.4 展示编辑更新与不完整 XML

在文本编辑器中操作，暂时不要保存：

1. 将 `id="start"` 改为 `id="start-v2"`，稍等大纲更新，应出现 `rect#start-v2`。
2. 按 Ctrl+Z 恢复，确认大纲恢复为 `rect#start`。
3. 暂时删除最后的 `</svg>`，形成不完整 XML。允许大纲清空，但扩展开发宿主不应崩溃。
4. 再按 Ctrl+Z 恢复，确认大纲重新出现，点击定位仍然有效。

这些操作用来证明大纲反映当前编辑文本，不要求先保存文件。演示结束后，恢复示例原文；如关闭文件时提示保存，可选择不保存此次演示编辑。

### 1.5 用源码解释接口与模式

回到打开扩展源码的原 VSCode 窗口，依次打开：

| 文件 | 展示重点 |
|---|---|
| `src/extension.ts` | activate 注册 FileDecorationProvider 和 DocumentSymbolProvider；subscriptions 管理资源 |
| `src/SvgDecorationProvider.ts` | URI 与文件类型检查，返回 FileDecoration，通过事件请求更新 |
| `src/SvgSymbolProvider.ts` | 组合解析器，把节点与偏移转换成 DocumentSymbol、Range |
| `src/SvgOutlineParser.ts` | 解析和源码位置处理独立于 VSCode API，异常输入返回空结果 |

讲解重点：

> 文件装饰体现附加表现的思想，但它由 Provider 返回元数据、由 VSCode 合成显示，不能直接等同于经典 Decorator 包装链。大纲提供器则体现 Adapter：把解析器的普通节点结构转换为宿主需要的符号对象。VSCode 决定何时调用插件，是控制反转的体现。

## 2. 第二部分：CLI 插件式 SVG 编辑器

### 2.1 准备独立演示目录

以下步骤在 PowerShell 里执行。临时目录每次使用独立名字，避免覆盖项目现有 SVG。

```powershell
$demoRepo = 'D:\SVG'
$demoDir = Join-Path $env:TEMP ('svg-phase2-demo-' + [guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $demoDir | Out-Null
New-Item -ItemType Directory -Path (Join-Path $demoDir 'docs') | Out-Null
Set-Content -LiteralPath (Join-Path $demoDir 'demo.txt') -Value 'demo'
Set-Content -LiteralPath (Join-Path $demoDir '.hidden') -Value 'hidden'
Set-Location $demoDir
node "$demoRepo\dist\cli\Main.js" --star --box --stats --dir
```

启动后出现版本提示和 `svg>`。代码装配在 Main 中选择并实例化插件，再通过共同加载路径注册。

### 2.2 先证明 dir 不依赖 SVG 文档

CLI：

```text
dir
```

预期：

```text
[DIR]  docs
[FILE]  .hidden
[FILE]  demo.txt
```

可这样介绍：

> 此时还没有 init，dir 已经可用。它列举进程当前目录，目录优先、各组按名称排序，也包含点号开头的项目。命令通过目录接口访问适配器，不读取或修改 SVG 文档。

接着输入 `help`，指出其中的 `stats`、`dir` 和 `create box ...`。

### 2.3 创建两个 box，展示容器结构

CLI：

```text
init 800 600
create box n1 120 100 160 60 "开始"
create box n2 520 100 160 60 "处理数据"
group flowchart n1 n2
create line arrow1 280 130 520 130 in flowchart
tree
stats
```

观察：树中有 `g#flowchart`，两个 box 行追加 `(box)`；每个 box 有自动派生的 rect 和 text 子部件；未保存变化追加 `*`。

stats 应输出：

```text
rect: 2  text: 2  line: 1  (total 5, containers 3)
```

可这样介绍：

> ShapeProvider 负责新增图形的创建与读回。box 是复合容器，包含矩形和标题。stats 通过公开模型深度优先遍历，把 flowchart 和两个 box 计为三个容器，根 SVG 不计入；内部五个叶子照常统计。

### 2.4 保存基线，展示属性处理与双标签

CLI：

```text
save demo.svg
tree
set n2 fill #f5a623
set n2 label "处理数据 v2"
show n2
tree
```

观察：

- 保存后原有 `*` 消失，`(box)` 仍保留。
- 修改 fill 后，`n2-rect` 的填充色变为 `#f5a623`。
- 修改 label 后，`n2-label` 的文字变为“处理数据 v2”。
- box 容器行、相关子节点及祖先重新出现修改标记。

`show n2` 的关键内容为：

```text
box#n2  parent=g#flowchart
  data-kind=box
  fill=#f5a623
  label="处理数据 v2"
```

可这样介绍：

> AttributeHandler 扩展的是已有 set 命令的领域语义。它把 fill 写入内部矩形，把 label 写入内部文字。TreeDecorator 提供行尾标签，类型标签与修改标记独立生成后统一拼接。

### 2.5 展示一次 set 是一个 undo 单元

CLI，按顺序执行并观察每次 tree：

```text
undo
tree
undo
tree
redo
redo
tree
```

第一次 undo：标题恢复“处理数据”，颜色仍为橙色。

第二次 undo：颜色恢复默认 `#4a90d9`，文档回到刚才保存的内容，所有 `*` 消失，`(box)` 保留。

两次 redo：颜色与标题再次恢复为修改后的值，`*` 重新出现。

可这样介绍：

> CLI Command 与可撤销 EditCommand 分开。编辑在草稿上执行，成功后保存前后快照；每条 set 是一个整体撤销单元。这里的星号按与基线的内容差异判断，undo 回到保存点后会消失。

注意：本项目 save/read/init/canvas 会建立历史屏障，所以要先保存，再编辑，再演示 undo。不要在刚执行 save 后直接 undo 来演示普通撤销。

### 2.6 展示 Composite 与不变量保护

CLI：

```text
move n2 0 100
show n2-rect
show n2-label
undo
ungroup n2
delete n2-rect
tree
```

整体移动时，矩形 y 从 100 变为 200，文字 y 从 135 变为 235；undo 后恢复。

后两条命令故意演示错误：

```text
error: cannot ungroup composite shape: n2
error: cannot remove required box part: n2-rect
```

错误后仍能执行 tree，原结构保持完整。

可这样介绍：

> box 复用容器的整体操作，但插件拥有必要子部件，不能随意拆散。这些拒绝策略保护复合图形的不变量；失败操作不提交草稿，也不会新增撤销记录。

### 2.7 展示保存读回

CLI：

```text
save demo.svg
read demo.svg
tree
stats
dir
```

预期：读回后两个 box 的类型标签、颜色和标题仍在，`*` 清除；stats 数量不变；dir 多出 `demo.svg`。

可在其他编辑器或浏览器打开临时目录中的 `demo.svg`：保存的是普通 SVG，box 表示为带 `data-kind="box"` 的 g，并没有引入浏览器不认识的 box 标签。

临时目录路径由 `$demoDir` 保存；先用 Ctrl+C 退出 CLI，回到 PowerShell 后输入 `$demoDir` 可查看完整路径。

### 2.8 展示禁用插件与读回降级

在刚才的同一个 PowerShell 终端、同一个临时目录执行：

```powershell
node "$demoRepo\dist\cli\Main.js"
```

CLI：

```text
help
stats
dir
read demo.svg
tree
create box extra 0 0 20 10 "测试"
```

观察：

- help 不再列出 stats、dir 和 box 创建语法。
- stats、dir 分别报 `error: unknown command: stats`、`error: unknown command: dir`。
- demo.svg 仍能读入，但两个 box 降级为普通 g，内部矩形和文字保留。
- 新建 box 报 `error: unknown shape type: box (is the plugin loaded?)`。

这里不要再次 save 覆盖原文件，保留原文件的 box 标记供下一轮演示。

可这样介绍：

> 默认内置能力独立装配，可选插件缺失不会阻止启动。读回通过 provider 匹配，没有 box 插件时回到普通分组，数据仍可访问，但领域语义和标签不再提供。

### 2.9 展示配置装配与一致性验证

Ctrl+C 退出，再在 PowerShell 执行：

```powershell
node "$demoRepo\dist\cli\Main.js" --config "$demoRepo\plugins.all.config.json"
```

CLI：

```text
read demo.svg
tree
stats
```

预期：box 领域语义和标签重新可用。

打开根目录的 `plugins.all.config.json`，展示模块列表；指出相对模块路径以配置文件所在目录为基准，不取决于当前临时工作目录。

退出 CLI，PowerShell：

```powershell
Set-Location $demoRepo
node scripts/verify-integration.mjs
```

预期输出包含：

```text
PASS: all four extensions, box attributes, undo/redo, labels, stats and dir; identical assembly output (3002 bytes).
```

可这样介绍：

> 两种方式只在最外层决定插件来源，共用激活、清单校验和注册路径。验证脚本在固定内容的临时目录执行同一会话，并比较输出字节；日志放在被列举目录外，避免影响 dir 结果。

## 3. 用代码说明第二部分架构

不要逐行讲所有代码，按一次用户命令的调用链展示即可。

| 打开的文件 | 一句话说明 |
|---|---|
| `src/cli/Command.ts`、`CommandRegistry.ts` | 命令通过接口注册，分发器不枚举具体插件名 |
| `src/model/ShapeProvider.ts`、`ShapeFactory.ts` | 同一图形注册表支持创建和读回 |
| `src/plugins/shape-box/BoxProvider.ts`、`Box.ts` | 图形插件实现创建模板、读回匹配和复合容器约束 |
| `src/application/AttributeHandler.ts`、`src/plugins/shape-box/BoxAttributes.ts` | 接口与 box 属性语义分开 |
| `src/application/TreeDecorator.ts`、`src/plugins/tree-star/ModifiedStar.ts` | 标签契约与实例私有状态 |
| `src/plugins/dir/DirectoryAccess.ts`、`NodeDirectory.ts` | Target 接口和真实文件系统 Adapter |
| `src/application/EditCommand.ts`、`History.ts` | 草稿执行、成功提交、前后快照与历史双栈 |
| `src/host/PluginLoader.ts`、`src/cli/Main.ts` | 宿主装配、动态解析、清单校验与暂存注册 |

建议讲解词：

> model 提供领域模型，application 管理事务和历史，commands 封装编辑操作，infrastructure 负责读写，plugins 提供变化，host 连接接口与实现。新增能力主要落在插件与装配处；内核消费扩展接口。注册失败回滚当前插件的暂存结果，保留已经成功加载的插件。

## 4. 最后展示测试、指标和材料位置

PowerShell，仓库根目录：

```powershell
cd D:\SVG
npm run test:all
node docs/metrics/collect.mjs final p2 --stdout
```

测试结果应分别显示 CLI 119 项、扩展 3 项。指标只统计根 `src/` 的 CLI 代码，不把 VSCode 扩展、依赖和编译产物混入。

`p2` 是较早的 CLI 验证快照，第一部分后来合入 main；因此展示两个部分时应使用当前 main。不要声称旧 p2 已包含后来新增的 vscode-extension 目录。

| 材料 | 仓库位置 |
|---|---|
| 第一部分说明与原作者截图 | `vscode-extension/README.md`、`vscode-extension/docs/images/` |
| 第一部分集成与来源 | `doc/vscode-integration.md` |
| 第二部分报告 | `doc/submission-report.md` |
| 四个扩展点清单 | `doc/extension-points.md` |
| 双装配输入与输出 | `doc/transcript/p2-integration.commands`、`p2-code.expected.txt`、`p2-config.expected.txt` |
| 指标脚本与结果 | `docs/metrics/collect.mjs`、`docs/metrics/metrics.md` |

## 5. 现场常见问题

| 现象 | 处理 |
|---|---|
| F5 没有“运行 SVG 扩展” | 确认打开的是 vscode-extension 子目录；先运行 npm run build:vscode |
| SVG 显示为图片而看不到源码 | 右键标签，重新打开方式选“文本编辑器” |
| Outline 没显示 | 在扩展开发宿主中打开示例；展开“大纲”视图，确认 XML 完整 |
| 报找不到 dist/cli/Main.js | 回到仓库根目录运行 npm run build |
| 输入 cd 或 node 后 CLI 报 unknown command | 当前还在 svg> 中；先 Ctrl+C 退出，再执行 PowerShell 命令 |
| box 或 stats 报未知类型/命令 | 检查启动时是否带 --box/--stats，或是否指定 plugins.all.config.json |
| 刚保存后 undo 报错 | 属于文档历史屏障；先执行新的编辑，再 undo |
| 演示的 SVG 找不到 | 退出 CLI 后查看 $demoDir；它在临时目录中，不在仓库根目录 |
| 重复播放报 id already exists | 先 init 建立新文档，或重新启动会话 |

## 6. 时间不足时的最短路线

第一部分：F5 → `[]` 标记 → 大纲层级 → 点击第 3 行 → 改 id 更新 → 不完整 XML 后恢复。

第二部分：带全部插件启动 → init 前 dir → 创建两个 box → tree/stats → save → set fill/label → undo 两次 → redo 两次 → 禁用插件读回降级 → 运行双装配验证脚本。

最后展示两组测试通过，以及仓库中的报告和扩展点清单。

## 7. 补充说明：未完成的对比计划

演示时简要说明：

> 我们原本还计划对 GEM 和 Tuocan 做一个对比，但由于适配问题没能跑通，因此没有完成这部分对比实验。
