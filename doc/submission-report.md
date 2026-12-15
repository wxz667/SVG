# 第二部分：SVG CLI 插件式重构报告

项目仓库：[wxz667/SVG](https://github.com/wxz667/SVG)  
验证版本：[p2 标签](https://github.com/wxz667/SVG/tree/p2)  
报告整理日期：2026 年 12 月 15 日

## 报告范围与个人工作

本文仅说明第二部分 SVG CLI 插件式重构中的设计决策、模块划分、依赖关系、设计模式及效果分析。

个人主要完成 ShapeProvider 与 Command 两个扩展点：图形注册及六种内置图形迁移、box 图形层、命令注册及内置命令迁移、stats、dir 与文件系统适配器，以及代码/配置装配基础。TreeDecorator 和 AttributeHandler 由同学实现，随后进行集成、问题修正和回归验证。下文对这两项的介绍用于说明最终架构及与个人工作的衔接，不将其原始实现计为个人独立完成。

## SVG 编辑器的设计决策、模块划分与效果分析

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

## 个人交付与验证记录

| 阶段 | 主要交付 | 提交 |
|---|---|---|
| 命令扩展 | Command、内置命令迁移、stats | 2195710 |
| 图形扩展 | ShapeProvider、六种图形注册、创建与读回接入 | 088b322 |
| 目录与装配 | dir、文件系统适配器、配置加载与暂存注册 | 0afa939 |
| 框架前置能力 | 容器解组校验钩子 | 735a25b |
| box 图形层 | 复合图形、必要部件保护、保存读回、嵌套与历史 | a1ebffc |
| 联合集成 | 合入同学的另外两个扩展点，修复结构 dirty 与标题引号问题 | ebf41f3 |

详细扩展点契约见 [extension-points.md](extension-points.md)，集成验证记录见 [p2-integration.md](p2-integration.md)。

当前 119 项测试通过，运行记录和指标已提交。完整指定会话、独立新增插件 A/B 差异证明仍需要按任务要求最终汇总核验；测试通过本身不能替代这些交付证据。
