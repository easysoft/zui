# 治理进度

起点为 zui1 的 867a3d4879（784 个受版本管理的文件）。采用从已提交源码建立的隔离 worktree。原工作区的本地源码、示例、定制构建和分发文件不属于此基线。以根库每次开页、渲染或切换选择/页码，以及开发者重复执行构建的成本作为性能验收场景。

| 批次 | 迁移与验证 |
| --- | --- |
| 53f3ab73d6 · 构建依赖 | 从 Gulp 中移除对 includes 的累积修改，逐项比对 165 个组件与 11 个命名构建的 JS、Less、resource 有序输入。加入清单引用、循环、独立包与重复解析的测试，并接入 npm test。 |
| 7193b423a3 · 模板入口 | 页面名称、chunk 与 HTML 配置在一次登记中产生。现有 15 个 HTML、15 个 JS 和 14 个 CSS 的 SHA-256 与迁移前一致。 |
| 95537005a1、44fb1aaa9b · Gulp CLI | 未知目标和失败子任务返回非零；配置错误在清理 dist 前停止。真实 Gulp 子进程验证成功构建、压缩失败、未知目标、显式覆盖、损坏覆盖和既有文件保留。 |
| 1a9a4b47ed · 主题默认值 | 归一 418 项重复定义。对照基线编译 standard、lite、theme 和变量探针；比较 488 项基础变量、452 项独立主题变量、全量定制覆盖与反向导入。三个包 CSS 字节一致。Less 2.5.3 浏览器编辑器实际应用新颜色和 9px 圆角。 |
| 7b5d958e36 · Picker | 修复撤销后新分支与被否决修改的游标更新，修复可变数组污染历史。真实 picker.html 上验证模型、select、中文标签和按钮及打开下拉时的勾选，共 35 项断言。独立包重建也纳入基线中已提交但此前未分发的历史功能。 |
| 17ee3c5a92、fd43f776fe · 退役声明 | 移除两份旧 Grunt 输入列表及已退役的 navbars.fixedleft 依赖。两语言生产元数据重新生成；176 个有序输入计划相同，standard 的 8 个文件与旧清单构建结果相同。要重新引入同名自定义项，需由该 overlay 显式声明依赖。 |
| 44e82e6238、881993f0db · DataGrid | 缓存按键替换，遵循 cacheSize，过期回调由当前请求所有者判别。真实 remote-datagrid.html 验证 1→2→1 页只发出两次请求，慢请求返回前切回缓存页后，遮罩、可见行和分页一致。模型测试覆盖换数据源及延迟渲染窗口。 |
| 88938157bb · 模板主题 | 两个调色板共享 11 个字号和行高定义。明暗两套各 44 个生产产物与各自的旧版逐字节一致。 |
| bf5db88871 · 安装与 CI | 两份锁文件分别替换 530 和 1046 个地址。递归核对所有其余字段及完整性摘要相同。Node 10.13 空缓存安装根库 616 个包、模板 1046 个包。为 zui1 的 PR 与 push 配置根库契约、Gulp 失败路径及两个项目的生产构建。 |
| 05e0c13b70 · 分页兼容 | 恢复旧 goToPage 与 gotoPage 共享实现，保留链式返回，两个入口均在真实翻页示例中验证。 |
| ca66bedf0f、72e5fb52e1 · 模板编辑器 | form/detail 迁移到同一个 KindEditor 适配器；修复自动分配 ID 与弹窗隐藏 fullscreen。用两份实际 Webpack 页面 bundle 和本地宿主替身验证启动顺序、UID、工具栏、实例映射、错误路径及 jQuery 链式调用。 |
| e29dd55da0 · 源文件约束 | 用 Gulp 的实际路径规则核对 216 个 JS、Less 和 resource 声明，只有指定的用户变量文件可缺省。注入丢失路径和无匹配的 glob 时检查会失败。 |
| f3ab84eda1 · 思维导图 | 两个公开新增方法共享一次节点创建流程。临时构建独立包，在示例中验证根节点、兄弟、子节点、取消事件、焦点与回调顺序。默认分发范围保持原样。 |
| d0c167b842、b3a729a827 · 文档 | 图标和按钮页在中英文 Chrome 中分别比对 23、14 行菜单的文本、顺序与链接。单次完整 doc 构建验证源图标数由 344 增至 345 后，公开目录和两语言压缩目录同时更新。 |
| a20b8c434d · 核心分发 | 同步基线源码已有的 resize 空数据保护与 ZUI 3 父窗口关闭桥接。四份标准版/Lite 普通与压缩包的 Chrome 契约检查从 8/16 变为 16/16。ZUI 1.x 使用真实模态框与 jQuery 轮询，ZUI 3 使用同源宿主替身。 |

## 复验

使用 Node 10.13.0，根目录执行 `npm ci --ignore-scripts --no-audit`、`npm test` 和 `npm run test:gulp`。在隔离 checkout 分别执行 `./node_modules/.bin/gulp dist` 与 `./node_modules/.bin/gulp doc`。运行 `node tests/integration/distribution.js` 检查重新生成的内容。在 template 下单独安装锁定依赖并执行 `npm run build`，回到仓库根运行 `node tests/integration/template-editor.js`。检查机器声明图可运行 `node tools/dependency-graph.js | dot -Tcanon > /dev/null`。仓库内浏览器示例用于覆盖真实 jQuery、DOM、CSS 和原生表单。
