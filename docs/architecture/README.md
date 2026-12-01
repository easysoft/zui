# ZUI 1.x 架构地图

这个分支交付可直接用 script 和 link 加载的 jQuery 组件、Less 源码、独立插件和两种整包。使用者包括加载标准包的应用、叠加定制配置的构建者、文档站和单独发布的管理后台模板。维护边界是插件名、选项、事件及取消语义、DOM/data 属性、表单值、存储键、资源路径和有序的包内容。README 和 Bower 清单还约定了旧浏览器与 jQuery 兼容。

## 从一处找到改动入口

| 需要改变的概念 | 权威输入与接口 | 消费方及校验位置 |
| --- | --- | --- |
| 组件组成、依赖、包内顺序、资源目的地 | 根 zui.json 的 lib 与 builds。tools/build-sources.js 展开单个构建的有序输入 | Gulp 下的 standard、lite、theme、langs、seperate、doc 和独立构建。tests/manifest.js 检查引用与构建环，tests/build-sources.js 检查具体顺序与重入 |
| 编译与定制 | gulpfile.js 读取 package.json 的版本与项目元数据，依次合并可选 zui.templates.json、zui.custom.json 和显式 --config。gulpfile.custom.js 接收已装配的工具与 buildBundle/startWatchSrc | Gulp 3、Node 10.13。构建 JS 时按清单拼接、按包选择 Babel 后压缩；Less 经编译、前缀、排序及压缩；resource 保留清单指定的相对布局 |
| 设计系统 | src/less/basic/colorset.less 的色板；variables.less 和 variables.theme.less 两个公开入口；variables.shared.less 管理共享组件默认值；basic/mixins.less 管理 Less mixin | controls、components、modules、views 下的组件类，以及主题和文档在线编译。定制覆盖次序见决策记录 |
| 图标 | src/fonts 的字体资源，src/less/controls/icons.variables.less 与 icons.set.less 负责公开变量、类与别名。src/fonts/icons.json 是检索目录的权威输入，doc 构建复制为 docs/icons.json | dist/fonts、CSS、文档图标搜索承担不同职责。图标命名差异见任务池 |
| 公共运行时 | src/js/jquery.extensions.js 安装 $.zui 命名空间、语言注册和事件助手；string、date、array、asap 等提供单项能力 | 先加载 jQuery 和所需主包，再加载独立插件。$.fn 插件方法、构造器及 .data('zui.…') 实例仍由对应插件维护 |
| UI 交互 | src/js 下的组件与同名或相应 Less。从简单的 alert/button/tab，到 modal/tooltip/popover、tree、drag/drop、picker、datagrid 等 | Bootstrap 衍生组件保留事件命名和 noConflict 等各自契约。插件选项与 data API 见 docs/part，可交互的入口在 docs/examples |
| 上游库和适配 | assets 保存第三方输入；src/js 中也有项目维护的 Chart、Chosen、KindEditor 源码和插件；zui.json 指定嵌入或随包复制的部分 | dist/lib 提供独立包，部分需与主包合用。修改适配时检查第三方许可证、脚本顺序、SWF/XAP 与语言资源路径 |
| 文档站 | 中文 index.html、英文 en/index.html；src/js/doc.js 是共享客户端；docs/part 与 en/docs/part 是独立文案；各自的 docs/index.json 提供导航 | 根与英文生产文档的 zui.min.json 都来自根清单；两语言的 icons.min.json 都从清单声明的源图标目录生成。英文 debug 还会读取旧的 en/zui.json。tests/distribution-metadata.js 校验六个压缩 JSON 和公开图标目录 |
| 下载与发布 | package.json 的 files、bower.json 的 main 和 zui.json 的输出路径共同构成发行边界。dist 是跟踪的产物；src/js/colorset.js 也是 Less 生成物 | 独立插件改动只提交受影响的产物。docs/download 保存历史发布包，归档对应当时版本 |
| 管理后台模板 | template 是独立的 Webpack 4 多页面项目，有自己的锁文件。template/webpack.config.js 从页面入口派生 HTML 和 chunk；壳的 activenav.js 通过 tabs 打开 iframe 子页 | template/src/index、src/page、src/public；form 和 detail 调用 public/kindeditor.js 注册宿主编辑器；启动与生产构建在 template 目录内执行。登录页演示导航，身份验证由实际应用实现 |

## 依赖图

下面是主要装配路径。查看带字段名的**全部声明边和源码路径**，在根目录运行 `node tools/dependency-graph.js > /tmp/zui.dot`。已安装 Graphviz 时可运行 `dot -Tsvg /tmp/zui.dot -o /tmp/zui.svg`。图直接读取当前 zui.json，节点前缀 build/ 与 lib/ 区分同名构建和组件。对某个包实际会编译哪些文件及其顺序，使用 tools/build-sources.js；清单里的 require 是关系元数据。

```mermaid
flowchart LR
    config["zui.json + 定制清单"] --> gulp["Gulp 3"]
    styles["色板、组件变量、Less、字体"] --> gulp
    scripts["组件 JS、语言包、第三方资源"] --> gulp
    gulp --> bundles["dist 主包、Lite、独立包"]
    gulp --> docs["docs/js、css、双语文档数据"]
    styles --> colors["生成 src/js/colorset.js"]
    colors --> gulp
    bundles --> app["使用 jQuery 的宿主应用"]
    bundles --> site["文档站 / 示例"]
    docs --> site
    template["template/src"] --> webpack["Webpack 多页面模板"]
```

- **装配关系。** dpds 为常规依赖，libDpds 在独立包忽略常规依赖时仍生效，例如 datagrid 的 mousewheel。settingDpds 先于 includes 处理。资源别名 ~/ 在 JS 与 Less 下分别解析，资源路径中的双斜线指定复制保留路径的起点。seperate 是已有构建名，gulp build -lib 会映射到它。
- **运行时关系。** 动态 data API、jQuery 插件方法、回调和宿主全局无法完全靠构建清单表达。Calendar 直接依赖 $.zui.store.pageGet；Tree 在存储可用且开启 preserve 时持久化；DataGrid 按配置调用 pager、selectable、draggable；Picker 通过 $.ajax 取远程数据，启用 sortValuesByDnd 时使用 sortable。文档的独立包示例先加载主包。组件只有在所需能力都由目标加载方式提供时才可独立使用。
- **文档视图。** src/js/doc.js 的 getBuildList 将组合节点纳入文档展示，getLibSource 按组件前缀收集源码。Gulp 在构建时只输出有源码的节点。更改成员展示或实际打包规则时，分别检查页面与构建清单。
- **历史。** 2014 年 ffa01384a1 将标准包和 Lite 的输入改由组件清单管理。随后 lib/builds 从 package.json 迁至 zui.json。2020 年开始共用文档脚本并维护英文页面，现有主包仍需支持旧插件与宿主。

## 状态、数据与外部边界

| 状态或操作 | 所有者与生命周期 | 对外读取和写入点 |
| --- | --- | --- |
| 全局语言与共享工具 | $.zui.langDataMap 由 jquery.extensions.js 注册；lang 资源扩展它。window.config.clientLang、页面 lang 与默认语言参与选择 | addLangData/getLangData、各组件自身的默认词表及实例 lang 选项 |
| 页面持久化 | src/js/store.js 拥有 storage 后端和内存回退。page 缓存在实例上，以 pathname + search 分区 | get/set、pageGet/pageSet 等；Calendar、Tree、Dashboard、DataTable 和文档分别决定持久化哪些业务值。序列化、键前缀和禁用行为是兼容面 |
| 选择和表单 | Picker 实例拥有 value、候选列表、搜索词及多选历史。DOM 标签和原生表单是同一次 setValue 的投影 | setValue/getValue、undo/reselect、beforeChange/change、原生 input/select 的 val()。有 remote、静态列表、单选和多选调用方 |
| 表格 | DataTable 增强已有表格和布局。DataGrid 实例拥有 dataSource、缓存、pager、排序、选中行和渲染布局 | DataGrid 可从 DOM、数组、getByIndex、自定义 loader 或远端响应取数。getFilterParams/loadData/resetData 连接筛选、页数据和渲染；缓存只属于当前数据源；pendingLoad 标识当前有效回调，切换数据源、命中缓存或完成请求时释放 |
| 弹层、标签、树和拖拽 | 实例拥有可见性、标签集合、树节点状态和当前手势；部分组件用 document 事件委派。Modal 还涉及 body 滚动条与遮罩 | modal.trigger 处理 Ajax/iframe、等待超时和损坏提示；Tabs 维护 tab ID、iframe/Ajax 与事件；拖拽、排序、选择使用不同回调与坐标语义 |
| 上传与远端操作 | Uploader 将文件队列与状态委托给 Plupload。DataGrid、Picker、Tabs、ModalTrigger 和 MarkDoc 各自控制远端响应如何转换成 UI | 调用方提供 URL、loader、converter、选项或回调。重试上传由队列状态和选项驱动，自动重放任意 Ajax 操作会改变宿主行为 |
| 文档缓存 | doc.js 的 loadData 结合 URL、版本与 $.zui.store；主题预览还可缓存编译 CSS | 导航、查询和本地主题由文档站维护。运行时调试提示由组件回调、console 或可选 debug 工具输出；构建失败通过 CLI 退出码报告 |
| 身份、数据服务与环境 | 这个仓库发布浏览器库和示例。实际应用决定会话、权限、持久数据与远端错误协议；模板 server.js 是 Webpack 开发中间件 | 保持远端选项、请求回调和原生表单接口。构建环境与配置覆盖由两个项目的包清单、锁文件及 Gulp 参数管理 |

## 并行工作

从上表确定负责的源码与生成物。两个改动都涉及同一组件实例状态、同一 Gulp 入口或同一个 dist 文件时，先合并源码再构建。样式验证包含变量值、覆盖次序、编译后 CSS 和浏览器 Less 入口；运行时验证包含 DOM、表单、事件及独立包。使用 Node 10.13 在Git 源码仓库的根目录运行 `npm test`、`npm run test:gulp`，然后重建受影响产物。完整构建在隔离 checkout 中运行，dist/doc 任务会先清理自己的输出目录。

[决策记录](decisions.md) · [批次和验证](progress.md) · [优化任务池](backlog.md)
