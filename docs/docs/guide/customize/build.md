# 打包

## 打包组件库

无参数构建全部符合筛选规则的内置库：

```sh
pnpm build
```

重复 `--lib` 精确选择入口，用 `--name` 指定产物名：

```sh
pnpm build --lib utilities --lib dtable --name zui-table
```

以上产物位于 `dist/zui-table/`，包含 ESM、UMD、CSS、资源和默认启用的 source map。UMD 全局名保持为 `zui`。`build` 不执行类型检查；使用 `pnpm check` 检查源码，使用 `pnpm test:build` 验证分发消费契约。`pnpm publish:npm --tarball <file>` 在发布指定 npm 包前自动执行这两项检查。

最终 CSS 按本次生成的 `build/run-*/main.ts` 中各库的声明顺序合并，库内按自身入口的静态导入顺序递归展开，再追加该库延迟加载的样式。同一 CSS 模块只输出一次；总入口显式选择的库即使被其他库提前依赖，仍保留其声明位置，未显式选择的依赖随首次引用它的库展开。总入口顺序由库的 `zui.order`（默认取库类型顺序）决定，不等同于命令行 `--lib` 的书写顺序。

此规则适用于压缩和未压缩构建，`@zui/utilities` 与其他库使用相同规则；不改变 JavaScript 执行顺序和开发服务的样式加载顺序。最终覆盖结果仍遵循选择器优先级和 `!important` 等 CSS 层叠规则。

### 给已加载的 ZUI 补载组件

只有部分页面需要日历或标签页时，用 `--addon-lib` 在构建主包的同时为每个组件生成独立的补载包。主包提供其余依赖，包括共享样式和词条。

```sh
pnpm build --addon-lib calendar --addon-lib tabs
```

等价的 JSON 配置为 `{"addonLibs": ["calendar", "tabs"]}`。构建会自动从主包入口中移出这两个库，重复指定同一个库只生成一份。主要文件如下，省略了 source map 和静态资源。

```text
dist/zui/
  zui.js
  zui.esm.js
  zui.css
  calendar/calendar.js
  calendar/calendar.css
  tabs/tabs.js
  tabs/tabs.css
```

`--lib` 和 `--exclude` 控制主包入口，`--addon-lib` 指定的库只作为补载入口。`--exclude-not-ready` 同时筛选两者。内置库用短名，扩展库用完整包名，例如 `@example/widget` 输出为 `example-widget/example-widget.js`。

`--name` 和 `--out-dir` 沿用主包规则。每个补载包生成浏览器脚本和组件自身的样式，没有自有样式时省略 CSS。压缩和 source map 选项对所有包生效。`--analyze` 在主包和各补载包目录分别生成报告，公共资源计入主包报告。`--zip` 将整个输出目录打包。任一组件构建失败时保留原有产物。

要让构建自动识别需要拆分的组件，在组件的 `package.json` 中给 `zui` 对象添加 `"addonLib": true`。例如，在 `lib/calendar/package.json` 中设置这个标记后，`pnpm build` 仍将日历打进主包，`pnpm build --auto-addon-libs` 则生成独立的 `calendar/` 目录。也可以用 JSON 配置 `{"autoAddonLibs": true}` 开启自动拆包。

自动拆包只处理全量构建中通过筛选的库，`--exclude calendar` 会跳过日历。用 `--lib` 或 JSON `libs` 显式选库时，构建会忽略自动拆包标记。例如，`pnpm build --auto-addon-libs --lib calendar` 仍生成常规日历包。通过 `--addon-lib` 或 JSON `addonLibs` 手动指定的补载包沿用原有规则，与自动选中的库合并去重。

#### 按库名加载

将 `dist/` 映射到站点根目录后，页面只需引入主包的 JS 和 CSS。加载成功后，`await zui.use(...)` 返回 `zui` 对象本身，可以直接解构出需要的组件。日历打进主包或拆成补载包时都可以用同一份代码。

```html
<meta charset="utf-8">
<link rel="stylesheet" href="/zui/zui.css">
<div id="calendar"></div>
<script src="/zui/zui.js"></script>
<script type="module">
    const {Calendar} = await zui.use('calendar');
    const calendar = new Calendar('#calendar');
</script>
```

同时需要多个库时，可以写 `const {Calendar, Tabs} = await zui.use('calendar', 'tabs')`。内置库用短名，扩展库用完整包名，例如 `await zui.use('@example/widget')`。主包已有的库不会发起请求。同一补载包的并发调用共享一次加载，成功后再次调用直接返回。

也可以忽略返回值，继续通过 `zui.Calendar` 访问组件。下面的函数在用户打开日历时才加载资源，重复打开时通过 `Calendar.get` 复用实例。

```js
async function openCalendar() {
    await zui.use('calendar');
    return zui.Calendar.get('#calendar') ?? new zui.Calendar('#calendar');
}
```

`use` 需要导出 Core 的浏览器全局主包。`--addon-lib` 和 `--auto-addon-libs` 都会把补载包清单写入主包。`use` 根据清单调用 `getLib`，默认从主包脚本所在目录加载实际生成的 CSS 和 JS。补载目录单独部署时，在首次调用前用 `zui.setLibRoot('/assets/zui/')` 指定根目录。

库名未知、资源请求失败或脚本未成功执行时，`use` 返回的 Promise 会拒绝。修复问题后可以再次调用。同一页面也可以直接用 `<link>` 和 `<script>` 依次引入补载包的样式和脚本。

#### 单独构建补载包

已有主包时，用 `pnpm build --addon --lib calendar` 单独生成 `dist/addons/calendar/calendar.js` 和 `calendar.css`。这条命令不会更新已有主包的清单，需自行引入文件，例如 `await zui.getLib(['/addons/calendar/calendar.css', '/addons/calendar/calendar.js'])`。建议使用与主包相同版本的源码。`--addon` 与 `--addon-lib` 互斥。

若日历和标签页总是一起使用，可以把它们打到同一份 `extras.js` 和 `extras.css` 中。页面只需加载这组文件，即可使用 `zui.Calendar` 和 `zui.Tabs`。

```sh
pnpm build --addon --lib calendar --lib tabs --name extras
```

等价的 JSON 配置为 `{"addon": true, "libs": ["calendar", "tabs"], "name": "extras"}`。补载模式要求显式选库，默认输出到 `dist/addons/<name>/`，单库名取库短名，多库名默认为 `zui-custom`。仅生成浏览器脚本（IIFE），没有自有样式的组件省略 CSS。默认关闭 Tailwind preflight。`--out-dir`、`--analyze`、`--zip`、压缩和 source map 参数仍然生效。

#### 依赖与冲突检查

- `--addon-lib copy-btn` 需要主包提供 `zui.Tooltip`。如果也指定了 `--addon-lib tooltip`，`await zui.use('copy-btn')` 会先加载 Tooltip。手动引入脚本时也要遵循这个顺序。用 `--addon --lib copy-btn --lib tooltip` 合并构建时，两者在包内复用一份 Tooltip，主包须提供 `zui.Popover` 并排除两个目标组件。
- 其余 `@zui/*` 具名导入从 `zui` 获取，`/react` 视图从 `zui.reactComponents` 获取。Calendar 需要 Core、日期辅助方法、Toolbar 和 List 视图、CSS 图标及日期时间选择器的共享词条。自定义主包需同时提供这些资源。可用 `--analyze` 检查补载包的外置依赖及文件来源。
- 跨库样式依赖通过脚本中的公开入口引入，例如 `import '@zui/css-icons'`。CSS 的 `@import` 会在编译时展开，若引入未选择的库的样式，构建会指出对应文件并停止。
- Preact、Signals 和 Cash 复用主包公开成员。`core` 不能作为补载目标。单独用 `--addon` 构建时，不能用 `dependencies` 或 `externals` 覆盖这些运行时或 `@zui/*`。未映射的子路径或运行时成员会在构建时报错，例如当前 `list` 使用的 `preact.toChildArray`。`--dry-run` 只解析计划，实际编译时才检查导入。
- 从主包入口移出的组件仍可能被其他库间接注册。补载脚本在执行组件代码前检查所需的 JS 成员、同名导出和注册表。全部目标构造函数已加载且注册引用一致时跳过。缺少成员、同名冲突或仅部分组件已加载时会报错，已生效的 CSS 不会撤销。

### 按库查看打包体积

在需要分析的构建命令后添加 `--analyze`：

```sh
pnpm build --analyze
pnpm build --lib button --lib dropdown --analyze
pnpm build --extension zentao --analyze
pnpm build:npm --analyze --out-dir ./dist/npm-preview
```

构建成功后，输出目录增加 `build-analysis.html` 和 `build-analysis.json`。直接用浏览器打开 HTML，即可切换输出文件，查看实际体积、gzip 大小、来源占比和包体积排行；支持搜索包名、按来源筛选、排序和展开模块明细。页面内嵌样式、脚本和数据，不依赖 CDN 或服务器，离线也可查看；深浅主题跟随系统。搜索和筛选只影响当前页面，不修改报告数据。

JSON 保留每个包内的模块明细，大小单位为字节，也可从 HTML 页面下载。报告随本次构建更新，指定 ZIP 时也会进入归档。默认不生成报告；JSON 配置支持 `"analyze": true`，`pnpm build --no-analyze` 可覆盖它。`--dry-run` 仍只输出计划。

统计口径：

- 最终文件分别列出实际大小和整文件 gzip 大小。ESM、UMD 是不同分发格式，应分别查看。
- JS 包贡献使用 Rollup tree-shaking 后、最终压缩前的模块代码字节，与最终压缩文件大小不是同一口径；占比以模块贡献合计为分母，不表示移除该库就能节省同样大小。共享依赖按实际模块归属统计，每个输出文件内只计算一次。
- CSS 按最终输出片段归属到样式入口；PostCSS `@import` 展开的样式和 Tailwind 生成内容归入该入口。无法归属的内容单列，不摊给某个组件。
- 随库复制及构建输出的独立资源按实际文件统计，内联资源已包含在 JS/CSS 内。source map、类型声明和报告自身不计入。
- 实际引用的外置依赖单独列出，不计入包内体积；没有输出代码的库不列入贡献表。关闭 source map 时仍可生成相同口径的报告。

该分析不改变模块选择、压缩设置和运行时代码，也不会自动保存历次构建的对比；保留不同构建的输出目录即可比较 JSON 明细。

### npm 运行时与声明

```sh
pnpm build:npm
pnpm build:npm --out-dir ./dist/npm-preview
```

该命令使用完整 npm 预设，排除未就绪库，默认输出到 `dist/zui/`。运行时代码和 TypeScript 声明在同一次构建中生成，全部成功后更新输出目录。普通 `pnpm build` 继续只生成浏览器产物；不再单独执行声明脚本或读取上次构建留下的入口。

### npm 候选包与发布

创建可以安装验证的 npm 候选包：

```sh
pnpm pack:npm
pnpm pack:npm --out-dir ./dist/npm-candidate
```

`pack:npm` 在独立工作目录完成本次运行时与声明构建、组装，并只调用一次 `npm pack`。默认输出到 `dist/npm/run-*`；指定 `--out-dir` 可选择输出目录。输出仅包含 `.tgz` 和 `artifact.json`，清单记录 `filename`、`name`、`version`、`size` 及 SHA-512 `integrity`。版本取自根 `package.json`，`publish/package.json` 只作为只读模板；已有 `dist/zui` 和 `publish/dist` 不作为打包输入。打包失败保留输出目录中的旧包。

打包成功表示候选包已生成，摘要清单用于核对文件，不代表包已通过检查。单独验证已有候选包可运行：

```sh
ZUI_NPM_TARBALL=/absolute/path/zui-3.1.0.tgz pnpm exec vitest run --project build tests/build/npm-consumer.test.ts
```

将示例路径替换为本次输出的实际 `.tgz` 路径。确认需要发布后，显式传入该文件：

```sh
pnpm publish:npm --tarball ./dist/npm-candidate/zui-3.1.0.tgz
```

发布命令先创建指定文件的同字节私有快照，执行 `pnpm check` 和 `pnpm test:build`，其中 npm 消费测试安装该快照。检查通过并再次核对摘要后，命令通过 `npm publish --ignore-scripts` 上传同一快照。该流程不重新构建或打包候选包，不提供跳过检查的参数，也不会自动递增版本或创建 Git tag；缺少 `--tarball` 时不会发布。

PR 和 main/nightly CI 将 `test:build` 生成并验证的同一候选包与摘要清单保存在自托管 runner 上，保留 14 天。归档路径见 Job Summary。下载 CI 包后仍须通过上述发布命令的检查。

### 工作目录、并发与失败处理

每次构建在 `build/run-*` 中准备入口、依赖和资源，结束后只清理自己的工作目录。编译、声明和 ZIP 先在独立暂存路径完成，再更新最终目录；中途失败会保留旧产物，替换失败会尝试恢复备份。ZIP 返回成功时已经完成写入，归档根目录始终使用最终输出目录名。ZIP 可以位于输出目录内部，但不能覆盖其他生成文件，也不会把自身归档进去。

不同输出的内置库构建可以并行。同一输出、父子输出目录、共享 ZIP 或共享扩展源码集合被另一构建占用时，命令会立即报错，显示占用进程和锁路径；等待该构建结束后重试。扩展 prebuild 依次执行，资源复制与编译使用它完成后生成的文件。

为保持跨平台行为一致，占用检查将路径的大小写变体视为同一资源，即使当前文件系统区分大小写；实际输出路径的大小写保持原样。

锁位于当前用户的系统临时目录。强杀或断电后的锁不会自动抢占，须确认相关进程已结束后，按报错路径处理残留。此流程不提供崩溃自动恢复，也不保证输出目录与外置 ZIP 对并发读取者同时切换；恢复失败时会保留备份并报告路径，提交后的备份清理失败只提示残留。

### 常用参数

| 参数 | 用途 |
| --- | --- |
| `--config <file\|name>` | 加载声明式 JSON 配置；仅提供文件名时优先查找 `build-configs/`，可省略 `.json` |
| `--lib <name>` | 精确选择入口，可重复；内置库用短名，扩展库用完整包名 |
| `--addon-lib <name>` | 从主包入口移出指定库，在主包目录下逐库生成补载包，可重复 |
| `--auto-addon-libs` | 全量构建时将标记了 `zui.addonLib: true` 的库逐个打成补载包，默认关闭 |
| `--addon` | 将显式选择的库合并成一份浏览器补载包，复用页面上的全局 `zui` |
| `--exclude <name>` | 排除入口，可重复；不会禁止其他库内部导入依赖 |
| `--extensions` | 加载全部已注册扩展来源 |
| `--extension <组名或目录>` | 指定扩展来源，可重复；与 `--extensions` 互斥 |
| `--name <name>`、`--version <version>` | 指定产物名称、版本 |
| `--out-dir <directory>` | 指定产物目录 |
| `--minify`、`--no-minify` | 启用或关闭压缩；关闭时同时影响 JS 和 CSS |
| `--sourcemap`、`--no-sourcemap` | 启用或关闭 source map |
| `--analyze`、`--no-analyze` | 启用或关闭本次构建的按包体积报告，默认关闭 |
| `--include-wip` | 将 `zui.wip` 库纳入全量选择 |
| `--exclude-not-ready` | 排除 `zui.notReady` 库 |
| `--zip <path>` | 指定 ZIP 的完整输出路径，例如 `./dist/zui-custom.zip` |
| `--dry-run` | 输出归一化构建计划，不安装依赖、执行 prebuild 或修改构建目录 |
| `--help` | 显示参数说明 |

默认全量选择跳过 `zui.wip` 和 `zui.separately` 库；显式 `--lib` 可以选择它们。顶层 `package.json#wip` 库不参与发现。`--exclude-not-ready` 在显式选择时同样生效。

### 指定扩展来源

内置库始终可供选择。没有 `--lib` 时，会构建内置库以及已启用扩展中符合筛选规则的库；指定 `--lib` 后只构建列出的入口。

```sh
# 全部已注册扩展
pnpm build --extensions

# 指定一个或多个注册组
pnpm build --extension zentao --extension another-group

# 直接指定单库或扩展集合目录，无须先注册
pnpm build --extension ../zui_exts/zentao

# 从指定来源选择一个扩展库
pnpm build --extension zentao --lib @zentao/status-label
```

组名来自 `exts/libs.json`。相对目录使用 `./` 或 `../` 前缀，也支持绝对路径。来源缺失或无效时，构建在清理目录前报错。

### JSON 配置

`--config` 支持以下形式，项目路径指运行命令时的工作目录：

| 参数示例 | 读取规则 |
| --- | --- |
| `./path/to/config.json` | 按相对项目路径读取；`path/to/config.json` 同样支持 |
| `/user/path/to/config.json` | 按磁盘绝对路径读取 |
| `config.json` | 优先读取 `./build-configs/config.json`，不存在时读取 `./config.json` |
| `config` | 补全 `.json`，按 `config.json` 的顺序查找 |

显式路径不搜索 `build-configs/`。优先位置的配置存在但内容无效时直接报错。配置中的相对路径以选中的配置文件所在目录为基准，例如 `build-configs/config.json` 中的 `"outDir": "../dist/custom"` 指向项目的 `dist/custom/`。

保存以下内容为 `custom-build.json`，执行 `pnpm build --config ./custom-build.json`：

```json
{
  "name": "custom",
  "libs": ["pager"],
  "outDir": "./dist/custom",
  "extensions": false,
  "exports": {
    "pager": [{"path": "react"}]
  },
  "externals": {"cash-dom": "$"},
  "sourcemap": true,
  "css": {"minify": true, "remToPx": false, "preflight": true}
}
```

配置使用 `name`、`version`、`libs`、`addonLibs`、`autoAddonLibs`、`addon`、`exclude`、`extensions`、`outDir`、`minify`、`sourcemap`、`analyze`、`includeWip`、`excludeNotReady`、`zip` 等字段。扩展来源支持 `false`、`true` 或组名／目录数组。

CLI 显式值优先于 JSON，再使用默认值。重复 `--lib`、`--addon-lib` 和扩展来源参数分别整体替换 JSON 的 `libs`、`addonLibs` 和 `extensions`。`--exclude` 与 JSON 的 `exclude` 合并。CLI 路径相对当前工作目录，JSON 路径相对配置文件所在目录。

高级选项也放在 JSON：

- `dependencies` 声明额外 npm 入口，必须显式填写版本，例如 `"dependencies": {"clipboard": "^2.0.11"}`。
- `exports` 按库覆盖入口。`path` 是库的子入口；没有 `targets` 时导出全部公开成员。`"targets": {"default": "Clipboard"}` 表示默认导出别名，`{"foo": "bar"}` 表示具名导出别名，`{"*": "tools"}` 表示命名空间导出。`"sideEffect": true` 只导入副作用，与 `targets` 互斥。
- `externals` 将依赖名映射到 UMD 全局名，ESM 中保留包导入；使用外置 Cash 的 UMD 产物前须提供全局 `$`。
- `css` 独立配置 CSS 压缩、rem 转换和 preflight。`--no-minify` 总是同时关闭 JS/CSS 压缩；仅关闭 CSS 压缩使用 `"css": {"minify": false}`。
- `viteConfig` 指向 Vite 配置文件，支持异步配置和插件函数。入口、文件名、输出目录、压缩及样式管线由构建计划管理，不能在自定义 Vite 配置中重复设置。

### 从旧参数迁移

旧的短参数、位置参数、组合 DSL 和解析后的配置快照不再接受。常见迁移如下：

| 旧写法 | 新写法 |
| --- | --- |
| `--lib=zui` | 省略 `--lib` |
| `--lib="button dropdown"` 或位置参数 `button dropdown` | `--lib button --lib dropdown` |
| `--lib="zui !icons"`、`--ignore icons` | `--exclude icons` |
| `--exts=buildIn,exts --lib=zui*exts` | `--extensions` |
| `--exts=buildIn,zentao --lib=zui*zentao` | `--extension zentao` |
| `--lib=pager~react` | JSON `"libs": ["pager"], "exports": {"pager": [{"path": "react"}]}` |
| `+clipboard@^2.0.11` | JSON `"dependencies": {"clipboard": "^2.0.11"}` |
| `--noCash` | JSON `"externals": {"cash-dom": "$"}` |
| `--outDir`、`--noMinify`、`--noSourceMap` | `--out-dir`、`--no-minify`、`--no-sourcemap` |
| `--includeWip`、`--ignoreNotReady` | `--include-wip`、`--exclude-not-ready` |
| `--zip zui.zip --zipOut dist` | `--zip ./dist/zui.zip` |
| `--viteFile custom.vite.ts` | JSON `"viteConfig": "./custom.vite.ts"` |
| `--cssnano`、`--rem2px`、`--noPreflightStyle` | JSON `css.minify`、`css.remToPx`、`css.preflight` |
| `--save`、`--saveConfig` | `--dry-run`，需要保存时将标准输出重定向到文件 |
| `--config` 读取旧构建快照 | 改写为本文的声明式 JSON；计划输出仅供诊断 |
| `pnpm build:vite` | `pnpm build`；单独类型检查使用 `pnpm typecheck` |

开发服务与 Storybook 统一使用 `--extensions` 或重复 `--extension <组名或目录>` 选择扩展来源；旧 `*:exts` 命令、来源 `--lib` / `--exts` 和 `BUILD_LIBS` 已移除。本文构建命令的 `--lib` 仍用于选择具体库。

## 打包文档

执行如下命令进行打包文档网站：

```sh
pnpm docs:build
```

包含全部已注册扩展文档使用 `pnpm docs:build --extensions`。需要限定扩展来源或入口时，先执行 `pnpm docs:prepare --copy --extension zentao --lib @zentao/status-label`，再执行 `pnpm docs:build --prepared`。文档准备与组件构建共用选择规则，不提前清空 public 目录；`--build=no` 可只同步文档而跳过产物构建，并保留已有 ZUI 产物与 ZIP。文档清单和图标在构建成功后更新，整个文档站不作为一个事务替换。

文档开发与生成流程共用单写入者锁；服务运行期间准备或构建会明确失败，需先结束所属服务或使用隔离副本。默认文档服务为 `http://127.0.0.1:5174`，端口占用即失败，可用 `--port` 更换。
