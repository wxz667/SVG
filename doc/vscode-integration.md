# 第一部分合入记录

## 来源与目录

- 目标仓库：https://github.com/wxz667/SVG
- 来源仓库：https://github.com/nianyucatfish/vscode-svg-helper
- 导入提交：16d709dc2a83e63023f399d766153681250df24b
- 目录：vscode-extension/
- 方式：Git subtree，不压缩原始提交；源作者 nianyucatfish 的历史保留为合并提交的祖先。

仅在目标仓库新增目录和调整测试/文档，不推送源仓库，也不修改其分支和标签。

## 本仓库的适配

1. 将扩展测试入口改为明确的编译产物路径，避免 Windows Node.js 20 对通配符不展开而无法运行测试。
2. 根目录增加 test:cli、test:vscode、test:all、build:vscode、check:vscode；CLI 测试限定 tests 目录，避免自动发现扩展编译产物后混计测试数量。
3. 扩展 package.json 的 repository 指向本仓库及子目录，原始来源在扩展 README 和本记录保留。
4. 修正文档中的复用对象名称：本仓库使用 Canvas、DocumentView 和 saxes，扩展使用独立 xmldom 解析器。
5. 不把 VSCode 文件计入 CLI 的 metrics：现有 collect.mjs 从 Git 历史只收集根 src/。

## 构建和验证

从根目录执行：

```sh
npm ci
npm ci --prefix vscode-extension
npm run check:vscode
npm run test:all
node scripts/verify-integration.mjs
```

扩展编译输出为 vscode-extension/out/，CLI 编译输出为 dist/；均由 gitignore 排除，依赖包和临时构建产物不提交。

## 运行证据的来源

随源仓库导入的三张截图展示 SVG 的 [] 标记、rect#start 大纲节点及源码第 3 行定位；本次已查看截图内容。
图片链接见 [扩展报告](../vscode-extension/README.md)。这些是原作者提交的实际界面截图，本次命令行验证不声称重新执行了图形界面验收。
解析测试覆盖嵌套、无 id 元素、编辑前后结果、不完整 XML 和源码范围。文件装饰器会检查普通文件与目录类型，文件系统监听通过事件通知宿主重新查询装饰。

## 标签与报告

已经发布的 p2 保持为先前 CLI 验证快照，本次合入位于其后的 main 提交，不移动公共标签。
第一部分和第二部分现在共处同一仓库；如最终交付必须让 p2 包含新增目录，需要小组另行统一安排标签，不以强推偷偷替换旧快照。
第二部分专项报告 doc/submission-report.md 按已有要求保持只讲 CLI；第一部分材料通过本记录和扩展自身 README 引用。

## 本次验证结果

npm run check:vscode 通过；npm run test:all 中 CLI 119 项、VSCode 3 项分别全部通过。CLI 实际会话双装配仍为 3002 字节，逐字节一致。本次未改根 src/ 下的 CLI 运行代码。

