# p2 CLI 集成记录

仓库：https://github.com/wxz667/SVG

合并来源为 PR #1，提交 f670464；在 a1ebffc 基础上快进集成，保留同学的原始提交与作者。
随后修复结构变化的 modified-star 漏标，以及属性处理器重复剥除文本引号的问题，新增两项回归测试。

## 验证

- npm test：119 项测试通过，含已有 final 基线逐字节比较。
- node scripts/verify-integration.mjs：以实际 box 属性演示脚本追加 dir/help，在固定临时目录运行代码装配和配置装配，比较标准输出、错误输出和退出码。
- 输入保存到 doc/transcript/p2-integration.commands；两种装配输出保存到 p2-code.expected.txt、p2-config.expected.txt。
- metrics 通过 node docs/metrics/collect.mjs final HEAD 从历史自动生成；标签建立后可用 node docs/metrics/collect.mjs final p2 --stdout 复核。收尾文档提交不改变 src，指标数字与 p2 相同。

## 范围

本次 p2 标记 CLI 四个扩展点的集成版本，包含 box 属性和双标签效果。
目前仓库没有 VSCode 扩展和 dsh 插件，不把该标签当作全部三部分作业均已交付的证明。
独立演示分支的零内核改动证明、全部指定会话与截图证据仍应按作业要求由小组汇总核验。
现有 dirty ADR 将 init/read/save/resize 视作重置基线；resize 的历史屏障与“上次磁盘保存”的语义差异已沿用原设计，最终报告应明确该取舍。
未跟踪的 flowchart-box.svg 是本地演示产物，本次不纳入提交。
