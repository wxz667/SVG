# Lab1 Phase 2：插件实践与插件式重构报告

项目仓库：[wxz667/SVG](https://github.com/wxz667/SVG)  
CLI 验证版本：[p2 标签](https://github.com/wxz667/SVG/tree/p2)  
报告整理日期：2026 年 12 月 15 日

## 阅读说明与交付状态

本报告围绕 VSCode 扩展机制、SVG 编辑器的架构与设计决策、dsh 插件需求，以及与智能体协作的经验展开。其中 SVG CLI 的内容对应仓库中的真实代码和运行记录；VSCode 与 dsh 两节是预提交方案，尚不能作为实现及真实演示证据。

| 部分 | 当前可核验内容 | 尚待补充 |
|---|---|---|
| VSCode 插件 | 本报告中的接口选择、职责划分和模式分析 | 扩展源码、启动步骤核验、文件标记与大纲定位截图 |
| SVG CLI | 四个扩展点、box、stats、dir、双装配、119 项自动化测试、历史指标 | 完整指定会话及独立新增插件差异证明的最终汇总 |
| dsh 插件 | 本报告提出的需求、边界和演示方案 | 实际插件源码、宿主版本、安装验证及运行录像/截图 |
| 智能体协作 | 真实开发过程中的任务拆分、检查与修正记录 | 可结合小组成员的实际经历继续补充 |

因此，`p2` 当前用于标记 CLI 集成版本，不表示三个部分已经全部验收。第一、第三部分若已由其他成员在独立仓库完成，应补入代码链接与演示证据，再把对应章节改为实现报告。

## 一、VSCode 插件中使用的设计模式以及扩展方法

### 1. 功能目标与职责划分

本实验的 VSCode 扩展包含两个目标：在 Explorer 中为 SVG 文件附加 `[]` 标记；在原生 Outline 中显示 SVG 元素的嵌套结构，点击节点可以定位源代码，编辑之后更新大纲。

VSCode 负责文件管理界面、文档生命周期、大纲视图与源码导航；扩展负责识别 SVG 文件、解析 XML、生成显示信息。标记仅是界面上的附加信息，不修改文件名和文件内容。大纲适配器也不应为了显示结构而改写用户文档。

### 2. 扩展方法：声明、注册与宿主回调

按照 VSCode 官方的扩展结构，`package.json` 用于描述扩展入口和激活条件，入口中的 `activate(context)` 完成运行时注册，注册返回的资源放入 `context.subscriptions` 管理生命周期。静态声明与运行时注册承担不同职责，不能只写 manifest 就认为实现了功能。参考：[Extension Anatomy](https://code.visualstudio.com/api/get-started/extension-anatomy)。

本项目计划选择以下接入点，实际类名需在拿到扩展源码后核对：

| 功能 | 扩展契约与注册方式 | 插件需要返回的内容 |
|---|---|---|
| SVG 文件标记 | 实现 `FileDecorationProvider`，通过 `window.registerFileDecorationProvider` 注册 | SVG 普通文件对应的 `FileDecoration`，其他文件或目录不返回标记 |
| SVG 原生大纲 | 实现 `DocumentSymbolProvider`，通过 `languages.registerDocumentSymbolProvider` 注册 | 具有名称、层级与源码范围的 `DocumentSymbol[]` |

上述 API 与符号范围约束以 [VSCode API](https://code.visualstudio.com/api/references/vscode-api) 为准。大纲节点应提供完整元素范围和定位范围，后者位于前者之内。

调用关系如下：

```text
VSCode 激活扩展
  → activate 注册 Provider 实例
  → 宿主需要标记/符号时调用 Provider
  → Provider 调用文件判断或 XML 解析逻辑
  → 返回装饰信息/符号树
  → VSCode 渲染界面并处理源码导航
```

### 3. 设计模式分析

**控制反转与面向接口。** 插件不主动控制 Explorer 或 Outline 的刷新流程，而是实现宿主约定的接口，由宿主在需要时回调。扩展对象通过注册组合到宿主中，减少对宿主内部类和窗口实现的依赖。这是接口驱动的扩展机制，也是后续 CLI 插件化设计的参考。

**Decorator：效果相似，结构不能直接等同。** 文件装饰在已有文件条目旁增加标记，体现了附加职责且不修改原对象的思想。但经典 GoF Decorator 通常要求装饰对象与被装饰对象实现共同接口，并通过包装和委托扩展行为。VSCode 的 `FileDecorationProvider` 返回装饰元数据，由宿主合成界面，未必存在经典的对象包装链。报告应区分“文件装饰功能”与“严格实现经典装饰器模式”，不能因为 API 含有 Decoration 就直接判定二者完全相同。

**Adapter：解析树到宿主符号树。** XML 解析器产生通用元素节点；Outline 接口要求 `DocumentSymbol`。适配器负责把标签和 `id` 转成节点名称，把父子关系转成 `children`，把源码偏移转成文档位置。其 Target 是 `DocumentSymbolProvider` 契约，Adaptee 是 XML 解析结果，Adapter 是符号提供者，Client 是请求符号的 VSCode。解析器无需依赖 VSCode 类型，因此可单独测试和复用。

**树形组合与 Composite 的关系。** XML 元素和符号节点均可以递归包含子节点，适合统一遍历根、容器和叶子。但仅使用树形数据结构，不足以证明实现了经典 Composite 类结构；应结合实际接口是否统一、操作是否多态处理进行判断。

### 4. 模块划分与代码复用

建议把扩展划分为入口装配、文件标记 Provider、符号适配器、带源码位置的 XML 解析器四部分。VSCode API 依赖集中在入口与适配层，XML 解析与遍历保持独立。

现有 CLI 的 `SvgCodec` 会生成可编辑模型，并对图形类型及属性施加领域限制；而大纲应显示任意 SVG 元素，并保留源码位置。现有 `XmlElement` 也没有保存元素的开始/结束偏移。因此可以复用 XML 解析思路、递归遍历方法和部分测试样例，不宜未经改造直接将严格的 CLI 解码器当作完整的大纲解析器。

### 5. 待补的真实验证

需要实际覆盖：SVG 文件有标记、普通文件和目录无标记；嵌套分组和无 id 节点的层级正确；点击节点定位正确；编辑后大纲更新；不完整 XML 不导致扩展崩溃。解析失败时可清空大纲，但需要在源码中处理异常。

本节尚无真实运行截图，不能用概念图代替验收截图。

## 二、SVG 编辑器的设计决策、模块划分与效果分析

### 1. 重构目标

Phase 1 已具备六种图形、编辑命令、撤销重做与 SVG 读写，但图形工厂和 CLI 命令注册表直接包含具体实现。新增类型或命令需要修改已有分发表。

Phase 2 的目标是在保持原有行为的同时，将变化集中到四个扩展点。稳定内核负责查找、注册、分发、模型约束和事务；插件负责新增图形、命令、标签和属性语义；宿主负责决定加载哪些插件。

### 2. 模块划分

| 模块 | 职责 | 主要依赖 |
|---|---|---|
| `src/model` | 图形、容器、画布、数值校验、图形扩展契约 | 领域抽象 |
| `src/application` | 编辑会话、历史、属性处理、树渲染与标签契约 | model |
| `src/commands` | 各种可撤销编辑操作 | application、model |
| `src/infrastructure` | SVG 编解码、文件存储 | application、model、XML/文件系统库 |
| `src/cli` | 分词、参数检查、命令扩展契约、会话与入口 | 公开应用接口；入口承担装配 |
| `src/host` | 默认能力装配、插件解析和注册校验 | 公开注册接口与注册表 |
| `src/plugins` | 内置能力与可选扩展实现 | 公开领域模型和扩展契约 |

依赖方向必须结合文件判断：`Main.ts` 是组合根，`CliSession` 保留默认装配入口；不能笼统声称所有 cli 文件都是无宿主依赖的纯内核。`CommandRegistry` 与 `ShapeFactory` 的分发逻辑则不导入具体插件实现。

### 3. 重构前后依赖图

重构前的关键问题是注册表直接知道具体类型：

```plantuml
@startuml
class CommandRegistry
class ShapeFactory
package "具体编辑命令" as Commands
package "六种具体图形" as Shapes
class Editor
CommandRegistry --> Commands
CommandRegistry --> Editor
ShapeFactory --> Shapes
@enduml
```

重构后由宿主连接接口与实现：

```plantuml
@startuml
package "宿主与组合根" {
  class Main
  class PluginLoader
  class DefaultCommands
  class DefaultShapes
}
package "稳定框架" {
  class CommandRegistry
  class ShapeFactory
  class AttributeRuntime
  class Editor
  class DocumentView
  interface Command
  interface ShapeProvider
  interface AttributeHandler
  interface TreeDecorator
}
package "插件实现" {
  class StatsCommand
  class DirCommand
  class BoxProvider
  class BoxAttributes
  class BoxTypeLabel
  class ModifiedStar
}
Main --> PluginLoader
Main --> DefaultCommands
Main --> DefaultShapes
PluginLoader --> CommandRegistry
PluginLoader --> ShapeFactory
PluginLoader --> AttributeRuntime
PluginLoader --> Editor
CommandRegistry --> Command
ShapeFactory --> ShapeProvider
AttributeRuntime --> AttributeHandler
DocumentView --> TreeDecorator
StatsCommand ..|> Command
DirCommand ..|> Command
BoxProvider ..|> ShapeProvider
BoxAttributes ..|> AttributeHandler
BoxTypeLabel ..|> TreeDecorator
ModifiedStar ..|> TreeDecorator
@enduml
```

### 4. 四个扩展点与调用关系

| 扩展点 | 调用位置 | 实现与效果 |
|---|---|---|
| `ShapeProvider` | `CreateCommand` → `ShapeFactory.create`；`SvgCodec` → `ShapeFactory.restore` | 六种内置图形与 box 共用注册机制 |
| `Command` | `CliSession` → `CommandRegistry.execute` | 内置命令、stats 和 dir 通过注册表分发，插件声明语法及文档前置条件 |
| `TreeDecorator` | `DocumentView` 汇总装饰结果 | `(box)` 与 `*` 独立产生，再按顺序拼接 |
| `AttributeHandler` | `SetCommand` → `AttributeRuntime.set` | box 的 fill 修改内部矩形，label 修改内部文字 |

接口、注册位置、禁用行为和错误约定的完整清单见 [extension-points.md](extension-points.md)。以下重点说明取舍与影响。

### 5. 主要设计决策

**ADR-1：CLI 命令与编辑事务分开。** `Command` 代表用户可调用的入口；`EditCommand` 代表可撤销编辑。stats 和 dir 只读，不进入撤销栈，也不建立文档历史屏障。这样不会为了支持一条非编辑命令而制造空撤销记录。

**ADR-2：一次编辑使用一个草稿事务。** `EditCommand.execute` 先克隆当前文档，再执行具体修改，成功后保存前后快照。`History` 只有在命令成功后才写入历史。因此属性处理器即使修改多个子部件，仍只有一个 undo 单元；部分修改后抛错也不会提交草稿或清空 redo 分支。代价是大文档的快照时间和内存开销，当前以实现可靠性优先。

**ADR-3：属性处理器优先，失败不兜底重试。** `AttributeRuntime` 按 order、name 确定顺序，首个命中处理器执行；没有命中才回到原属性规则。同顺序且 scope 重叠的注册会被保守拒绝。处理器执行异常时交给事务回滚，不再次执行默认属性写入，避免部分成功与重复修改。

**ADR-4：box 是复合容器，SVG 表示仍为 g。** `Box` 继承 `Group`，含 `<id>-rect` 和 `<id>-label` 两个必要部件，可嵌套、移动、缩放或整体删除。对必要部件的删除与移出会被拒绝。通用 `assertCanUngroup` 钩子允许复合容器拒绝解组，内核无需按 box 名称分支。该钩子属于先行框架建设，不能把包含此改动的整个提交说成“零内核改动接入”。

**ADR-5：读回优先级和降级。** box 序列化为带 `data-kind="box"` 的 g。恢复时，box provider 的优先级高于普通 g；最高优先级并列则拒绝。未装插件时降级为普通分组，保留子节点但移除领域标记。已装插件而必要子部件损坏时拒绝整个读入；全局重复 id 同样必须拒绝。

**ADR-6：dirty 标签由插件持有基线。** `ModifiedStar` 的状态封装在实例中。除属性和文字外，比较还考虑父节点、子节点顺序和根节点结构，因此重新归属、重排及删除都能反映变化。undo 回到基线时标记消失。当前版本在 init/read/save/resize 后重设基线，resize 的选择沿用现有设计；它与严格的“上次磁盘保存”语义存在差别，应在最终验收时明确。标签按 order、name 排列，`(box)` 在 `*` 前。

**ADR-7：代码与配置共用暂存注册。** 两种方式都调用 `PluginLoader.activate`。插件先向暂存注册表登记，激活成功并通过 contributes 集合校验后统一提交。重名、清单不匹配或激活失败时，当前插件的注册全部丢弃，已有插件继续保留；这不承诺撤销第三方插件自行造成的外部副作用。字符串模块解析仅在宿主进行，加载器不维护具体插件名称映射。

### 6. 设计模式及效果

| 模式/原则 | 对应实现 | 效果与边界 |
|---|---|---|
| Command | CLI Command、编辑 EditCommand | 分离请求入口与事务操作，支持注册、撤销与重做 |
| Memento | 编辑前后 Canvas 快照 | 避免逐字段编写逆操作，但增加克隆开销 |
| Template Method | EditCommand.execute 调用 apply | 统一执行顺序和成功后提交规则 |
| Composite | Shape、Group、Box | 对叶子和容器统一执行 move/scale 等操作 |
| Adapter | DirectoryAccess、NodeDirectory | dir 脱离 Node 文件系统细节，可以用测试替身验证 |
| Decorator 思想 | TreeDecorator 与标签汇总 | 在已有树行追加信息；实现是标签提供者组合，不等同于经典包装链 |
| Strategy 思想 | ShapeProvider、AttributeHandler | 将创建、读回和属性语义交给注册对象选择 |
| OCP / DIP | 接口在框架侧，装配在宿主侧 | 追加实现时减少对分发核心的改动；仍需要真实提交差异证明边界 |

### 7. 实际运行与效果分析

```sh
npm ci
npm test
npm run build
node scripts/verify-integration.mjs
npm run cli -- --star --box --stats --dir
npm run cli -- --config plugins.all.config.json
```

在启用全部插件后可执行：

```text
init 800 600
create box n1 120 100 160 60 "开始"
set n1 fill #f5a623
set n1 label "处理数据 v2"
tree
undo
redo
stats
dir
```

fill 的实际写入目标为 `n1-rect`，label 的写入目标为 `n1-label`；树行由独立插件追加类型标签和修改标记。stats 把 box 计为容器，内部矩形和文字分别计入叶子类型。dir 使用进程当前目录，未 init 时也可使用。

实际验证结果：119 项自动化测试通过；完整插件组合的代码装配与配置装配输出均为 3002 字节，逐字节相同。输入和日志见 [集成会话](transcript/p2-integration.commands)、[代码装配输出](transcript/p2-code.expected.txt)、[配置装配输出](transcript/p2-config.expected.txt)。默认入口还执行了相对 final 的基线输出比较。

指标通过脚本从 Git 历史采集，不手填。`final → p2` 的 CLI 汇总为：

| 类别 | final 有效代码行 | p2 有效代码行 | final 复杂度 | p2 复杂度 |
|---|---:|---:|---:|---:|
| 内核 | 1084 | 1182 | 419 | 474 |
| 装配 | 29 | 186 | 13 | 114 |
| 插件 | 0 | 414 | 0 | 167 |
| 合计 | 1113 | 1782 | 432 | 755 |

统计定义、逐文件职责与数据源见 [metrics.md](../docs/metrics/metrics.md)，复核命令为 `node docs/metrics/collect.mjs final p2 --stdout`。这些指标衡量代码规模与分支复杂度，不是运行速度。总量增长说明框架建设与新增功能有成本，不能单凭数字声称复杂度降低；实际收益体现在职责分离、独立测试以及新增能力的接入位置更加集中。

## 三、dsh 插件的需求说明和演示方案

> 本节为需求提案，尚无实际 dsh 插件或宿主演示。名称与界面均为拟定内容。

### 1. 需求：SVG 检查助手

拟开发“SVG 检查助手”插件，帮助智能体在生成或修改 SVG 后检查结构问题，减少仅凭文本判断文件正确性的情况。它与本项目的 CLI 形成可复用的领域能力，但不直接开放任意终端执行。

| 项目 | 需求 |
|---|---|
| 使用者 | 使用 dsh 编写流程图或维护 SVG 的用户 |
| 输入 | 用户明确选择的 SVG 内容或工作区文件 |
| 输出 | XML 可解析性、重复 id、元素树、类型统计、box 必要部件检查结果 |
| 边界 | 默认只读，不自动修复、覆盖文件或执行 SVG 脚本 |
| 失败处理 | 返回可理解的错误，单次检查失败不影响后续会话 |
| 扩展方式 | 在宿主公布的插件契约下注册检查能力，领域检查与宿主适配分开 |

现有 CLI 的 SVG 解码规则比通用 SVG 更严格，因此提案必须区分“XML 语法错误”“本项目不支持的 SVG 特性”和“领域结构错误”，不能把不支持 path 等特性误报为所有 SVG 标准都不允许。

### 2. 模块方案

建议分为 dsh 入口适配、输入校验、SVG 检查服务、结果格式化四个模块。检查服务返回普通结构化数据，不依赖聊天 UI；适配层负责把结果交给宿主。这样可独立测试检查逻辑，再验证宿主注册与卸载行为。

DSH 官方开发文档说明插件通过 bundle 声明与 patch 接入配置，具体安装与发布方式应遵循其当前版本，而不能假定与本项目的 `plugins.config.json` 相同。参考：[DSH 插件发布说明](https://github.com/deepseek-ai/deepseek-harness/blob/master/docs/user/develop/basic/publish.md)。实际开发前需要固定宿主版本并核对所使用的能力接口。

### 3. 演示脚本（预期，未执行）

1. 在指定 dsh 版本安装并启用插件，记录版本、安装命令和插件清单。
2. 让用户选择一个包含矩形和文字的 SVG，发起结构检查，观察返回的元素树及统计。
3. 提供一个重复 id 的文件，检查输出应指出重复标识。
4. 提供一个损坏的 box，检查应指出缺失的必要部件，原文件内容保持不变。
5. 提供不完整 XML，检查应报告错误，随后仍能检查正常文件。
6. 禁用插件，确认它注册的能力不再可用，其他会话能力仍正常。

该脚本用于后续录制真实演示，不是已经发生的运行记录。还需补源码链接、测试日志、安装验证和截图/视频，才能满足本部分的实现及演示要求。

## 四、与智能体协作的经验

### 1. 先定义边界，再分阶段实现

本次协作先阅读实验要求和 Phase 1 代码，再分阶段完成 Command 与 stats、ShapeProvider 与六种图形迁移、dir 与配置加载，随后补充 box。各阶段明确已完成内容与未完成项，避免把“定义接口”当成“全部需求完成”。

智能体适合梳理调用链、迁移重复注册逻辑、编写测试和整理运行证据；人需要确认分工、架构边界及交付范围。尤其 box 同时涉及图形、属性和树标签，应约定接口后协作，而不是由多个成员各自写一套互不兼容的对象模型。

### 2. 用可复现证据检查建议

代码建议必须经过编译和行为验证。我们保留了 final 基线，用相同命令比较输出；dir 既使用测试替身，也使用固定临时目录；代码装配和配置装配运行同一会话，并进行逐字节比较。失败回滚不仅检查错误文字，还检查文档与 redo 分支是否保持。

这些验证比“功能看起来能运行”更可靠，也能防止只测试正常路径而遗漏撤销和失败路径。

### 3. 对智能体建议的实际修正

| 检查点 | 发现的问题 | 修正与证据 |
|---|---|---|
| dirty 状态 | 只比较属性和文字会漏掉重新归属、节点顺序及删除带来的结构变化 | 补充父节点、子节点顺序和根结构签名，新增 undo 返回基线的测试 |
| 标题属性 | tokenizer 已处理语法引号，属性处理器再次剥除可能丢失用户输入的字面引号 | 直接使用传入文本，新增带引号标题的回归测试 |
| Git 提交拆分 | 第二阶段和第三阶段改动混在工作区 | 独立暂存第二阶段版本，单独编译并通过 87 项测试，再分别提交 |
| 远程集成 | 同学的代码没有进入 main，而是在 PR #1 | 检查 PR 引用并快进集成，保留原始作者与提交历史 |
| 文档真实性 | CLI 测试通过不能证明 VSCode、dsh 已实现 | 在报告中分别标明真实实现、设计方案和待补演示 |

### 4. 经验与改进

任务描述应给出输入、输出、错误格式、兼容要求和验收方式，不能只说“做成插件式”。对于设计模式，应检查接口、对象组合和调用方向，不能仅凭类名归类。

提交前应先运行与改动相关的测试，再检查差异范围；稳定后避免为了“看起来更全面”而无目的反复测试。多人协作时，应尽早约定公开领域接口、处理器事务边界和插件注册清单，减少末期集成修改。

智能体生成的说明也必须审查。没有源码支持的功能、没有运行过的演示以及没有真实截图的界面，不应写成已经完成。这也是本报告保留待补状态的原因。

## 五、提交与后续补齐清单

- CLI 的代码和指标已保存到仓库，验证标签为 p2；本报告作为后续文档提交保留在 main，不移动已经发布的标签。
- 第一部分需要补入 VSCode 插件源码及两类真实界面截图，并依据实际代码核对本报告的模式分析。
- 第三部分需要补入真实 dsh 插件及宿主演示；如果小组采用了不同主题，应替换本报告的提案，不能套用未实现的功能。
- 最终验收还需要核对独立新增插件的 A/B 差异证据、完整指定会话、各成员贡献和最终提交范围。

仓库入口：[https://github.com/wxz667/SVG](https://github.com/wxz667/SVG)。
