# AGENTS.md

## 项目概览

ZUI 3 是一个不依赖 JavaScript 框架的 Web UI 组件库。以 pnpm workspace 管理的 monorepo，使用 Vite 构建，TypeScript 编写，组件内部使用 Preact + Cash（jQuery 子集）实现。最终产物可以以 ESM、UMD 或直接通过 `<script>` 标签方式使用。

## 常用命令

包管理器固定为 **pnpm 12.16.1**（`preinstall` 钩子会拒绝其他包管理器），Node 要求 22.13+。

```sh
pnpm install               # 安装依赖
pnpm dev                   # 启动开发服务器，自动遍历 lib/* 生成左侧导航
pnpm dev --extensions     # 带全部注册扩展一起开发；--extension 可重复指定组名或目录
pnpm storybook            # 内置库 Storybook，默认 127.0.0.1:6006
pnpm storybook --extensions # 包含全部注册扩展；--extension zentao 选择来源
pnpm storybook:build --extensions # 构建扩展场景，可用 --output-dir 指定独立产物目录
pnpm typecheck:storybook   # Storybook 类型检查，支持 --extension zentao
pnpm lint                  # 独立运行 ESLint（开发和构建不隐式执行 lint）
pnpm typecheck             # 检查源码、工具和测试的 TypeScript 类型
pnpm test                  # 运行 Vitest 单元测试与 jsdom 组件测试
pnpm test:coverage         # 运行单元/DOM 测试并生成覆盖率
pnpm test:skills           # 验证仓库内 ZUI 技能脚本
pnpm ai:build              # 从 lib/*/ai.md 生成根 AI 使用索引
pnpm ai:check              # 检查 AI 文档结构、链接、覆盖与索引同步
pnpm ai:export             # 将 AI 参考和独立阅读器导出到 skills/*/references/ai
pnpm ai:check-exports      # 只读检查随包参考、来源与内置运行版本清单同步
pnpm ai:read --lib menu --section vanilla # 按库/章节/条目提取 Markdown
pnpm test:build            # 验证 ESM/UMD/CSS/source map/ZIP/外置 Cash 及 npm 包消费契约
pnpm test:e2e              # 使用 Chromium 运行 Playwright（需先安装浏览器）
pnpm test:e2e:all          # 使用 Chromium、Firefox、WebKit 运行 Playwright
pnpm test:docs             # 用 Chromium 验收已构建的官网示例（先运行 docs:build）
pnpm check                 # lint + typecheck + 单元/DOM + skills + AI 文档的常用提交前检查
pnpm build                 # CLI/JSON → BuildPlan → 独立 build/run-* 入口 → 暂存产物 → 更新输出，不隐式执行类型检查
pnpm build:npm             # 同一次构建生成 npm 运行时与声明，全部成功后更新 dist/zui
pnpm pack:npm              # 独立构建并打包 npm 候选包，默认输出 dist/npm/run-* 的 tgz 与摘要
pnpm docs:dev              # 准备并启动 VitePress 文档站；docs:dev-fast 只服务已准备内容
pnpm docs:build            # 构建文档（CI 中使用 .github/workflows/deploy-docs.yml）
pnpm extend-lib <path>     # 通过软链将外部目录加入 exts/ 并写入 exts/libs.json
pnpm publish:npm --tarball <file> # check + test:build 验证指定包的私有快照后发布同一文件
```

### 开发服务管理

需要使用开发服务（包括 `pnpm dev`、`pnpm dev --extensions` 和文档服务等）时：

- 启动前先检查目标端口、相关进程和页面响应，复用可用服务，并记录服务归属及用途（临时验证或持续预览）。
- 现有服务无法通过简单热更新满足验证需求时，优先选用已确认空闲的新端口启动临时开发服务，无需询问用户。
- 用户启动或归属不明的服务只复用，不代用户停止或重启；只有无法通过新端口完成验证且确需重启这类服务时，才说明原因并请用户自行操作。
- 没有可复用服务时，由 AI Agent 启动。本任务启动的服务由 AI Agent 管理，后续步骤仍沿用这一归属；需要时可重启，不因它已在运行而再次要求用户操作。
- 仅为临时验证启动的服务在验证后结束；用户要求持续预览的服务保持运行。每次启动或重启后都必须告知用户服务地址、端口和运行状态。

开发服务默认仅绑定 `127.0.0.1`，源码、文档、Storybook 默认端口分别为 `5173`、`5174`、`6006`，占用即失败；`--port` 选择新端口，局域网须显式 `--host 0.0.0.0`。`--help` 不发现库或写文件。源码服务在库元数据、注册及 Tailwind 配置变化后自动重启；Storybook 新增库或改变注册仍需重启。

文档 `dev`、`dev-fast`、`watch`、`prepare`、`build` 和 `serve` 共用生成目录占用锁；同一 checkout 的第二个文档流程即使更换端口也会失败。需并行验收时使用隔离副本。`docs:watch` 读取已有准备清单；`docs:dev-fast` 不同步源文件。普通退出会释放资源，强杀遗留锁须确认所属进程已结束后清理。文档服务只增量同步文档和资源，不自动重打包组件运行时。

`pnpm build` 支持的关键参数（透传给 `scripts/build/index.ts`）：

- 无参数构建符合筛选规则的全部内置库；重复 `--lib button --lib dropdown` 精确选择入口，重复 `--exclude icons` 排除入口。内置库使用短名，扩展库使用完整包名，不支持旧组合 DSL、位置参数或短别名。
- `--extensions` 包含全部已注册扩展；重复 `--extension zentao --extension ../other-libs` 指定注册组名或单库／集合目录，与 `--extensions` 互斥。内置库始终可供选择，未指定 `--lib` 时也构建已启用扩展。
- `--name mybuild`、`--version 1.0.0`、`--out-dir dist/mybuild` 指定产物信息；`--include-wip` 包含 WIP，`--exclude-not-ready` 排除未就绪库。
- `--no-minify` 同时关闭 JS/CSS 压缩；`--no-sourcemap` 关闭 source map；`--zip ./dist/mybuild.zip` 指定完整 ZIP 输出路径。
- `--config ./custom-build.json` 加载声明式配置；显式相对路径和绝对路径按指定位置读取。仅提供 `custom-build.json` 或省略扩展的 `custom-build` 时，优先查找工作目录的 `build-configs/custom-build.json`，不存在时再查找工作目录的 `custom-build.json`。高级导出、npm 依赖、外置依赖（例如 `"externals": {"cash-dom": "$"}`）、CSS 和自定义 Vite 配置通过 JSON 指定。
- `--dry-run` 只输出归一化 BuildPlan，不执行安装、prebuild 或清理目录；`--help` 查看参数。CLI 路径相对工作目录，JSON 路径相对配置文件；CLI 标量和 libs/扩展来源覆盖 JSON，exclude 合并。

每次执行只清理自己创建的 `build/run-*` 工作目录和暂存资源；构建、声明及 ZIP 全部完成后再更新最终目标，普通错误会保留或回滚旧产物。ZIP 可以位于输出目录内或外，但不能覆盖生成文件。不同输出的内置库构建可并行；同一目标、父子输出目录、共享 ZIP 或共享扩展源码集合被占用时立即报错，并显示占用进程与锁路径。锁注册表位于当前用户的系统临时目录，异常退出后的残留锁须确认相关进程已结束后手动清理；不自动恢复强杀或断电。目录与外置 ZIP 的替换不保证对并发读取者原子可见。

占用检查将路径大小写变体视为同一资源，实际输出路径的大小写保持原样。

`pnpm build:npm --out-dir <directory>` 可指定 npm 产物目录，运行时与声明来自同一个入口。声明阶段不再单独读取遗留的 `build/main.ts`；普通 `build` 不生成声明。

`pnpm pack:npm [--out-dir <directory>]` 在独立工作目录构建、组装并调用一次 `npm pack`，输出目录仅包含 `.tgz` 和 `artifact.json`（`filename`、`name`、`version`、`size`、SHA-512 `integrity`）。默认输出到 `dist/npm/run-*`；版本读取根 `package.json`，`publish/package.json` 保持只读，不消费已有 `dist/zui` 或 `publish/dist`，失败保留旧包。候选包及摘要清单不是通过发布门禁的凭据。

`pnpm publish:npm --tarball <file>` 必须显式指定已有包。命令创建同字节私有快照，执行 `check` 和 `test:build`（npm 消费测试使用该快照），再核对摘要并通过 `npm publish --ignore-scripts` 发布同一快照；不重建或重新打包该候选包，不允许跳过门禁，不自动递增版本或创建 Git tag。单独验证已有包使用 `ZUI_NPM_TARBALL=/absolute/path/package.tgz pnpm exec vitest run --project build tests/build/npm-consumer.test.ts`。

普通 `test:build` 通过相同打包流程创建并验证 npm 候选包，保存在独立的 `test-results/npm-package/`。PR 和 main/nightly CI 将同一 `.tgz` 与摘要清单保存在自托管 runner 的 `$HOME/zui-ci-results/<run-id>/<run-attempt>/<job>/`，保留 14 天，不使用 GitHub Artifact、不额外构建或自动发布；具体路径见 Job Summary 和 `.github/CI.md`。原浏览器分发和文档流程保持独立。

单库本地调试：直接 `pnpm dev`，浏览器访问 `/<lib-name>/` 即可加载该 lib 的 `dev.ts`（见 `index.html` + `src/main.ts` + `src/libs.ts`，会按 `lib/*/package.json` 自动发现）。自动化测试分为 `tests/unit`（Node 纯逻辑）、`tests/dom`（Vitest + jsdom）、`tests/build`（最终分发消费）和 `tests/e2e`（Playwright 真实浏览器）；调试页继续用于人工交互和样式验证。

## 仓库结构与构建模型

```
lib/<name>/         内置库 workspace 包，名为 @zui/<name>；库清单以当前 lib/*/package.json 为准
  src/              组件源代码；通常拆 component/（preact JSX）+ vanilla/（原生 wrapper）+ style/ + types/
  dev.ts            pnpm dev 时该 lib 的 playground 入口；自由调用 onPageLoad/onPageUpdate
  docs/*.md  组件文档，由 scripts/docs 同步进 docs/_ 给 VitePress
  assets/preview.html  可视组件库的标准静态预览，纯 HTML、120×120、支持深浅主题
  package.json      额外的 `zui` 字段（type、displayName、contributes）描述该 lib 的元信息
config/             共享 Tailwind 主题
dev/                zui-dev 包：暴露 onPageLoad / onPageUpdate 等 dev 期辅助
docs/               VitePress 站点，源 markdown 由 lib/*/docs 同步生成
exts/               外部扩展库（gitignored）：通过 `pnpm extend-lib` 软链入 exts/，配置在 exts/libs.json
scripts/            构建/文档/lib 元信息处理（build, libs, docs, dev, utilities）
src/                pnpm dev 入口（开发首页 + lib 导航 + hot reload 桥接）
tests/              单元、DOM、构建消费与 Playwright 浏览器测试
build/、dist/、publish/   构建中间产物 / 最终产物（gitignored）
```

### 库的"贡献"模型

`lib/*/package.json` 中 `zui` 字段是该 lib 的元数据契约（在 `scripts/libs/lib-info.ts`、`lib-type.ts`、`lib-contributes.ts` 定义）：

- `type` 决定其在构建/导航中的归类与排序（`config` → `css-base` → `control` → `js-helpers` → `component` → `js-ui` → `css-utilities` → `js-lib`）。
- `contributes.css = ['class', 'var']` 表示该 lib 输出 CSS 类与 CSS 变量；`contributes.js = ['class','var','method','module','component']` 表示输出哪些 JS 形态。`scripts/build` 会据此决定如何生成 `build/` 下的入口聚合代码与 tailwind 配置合并。
- 顶层 `wip: true` 不参与发现；`zui.wip: true` 和 `zui.separately: true` 默认不进入全量构建，显式 `--lib` 可选择，`--include-wip` 可纳入前者。`zui.notReady: true` 在使用 `--exclude-not-ready` 时排除。

### Vanilla / React 双形态组件

`@zui/core` 是基础设施（`lib/core/src/main.ts` 汇出 cash、i18n、ajax、helpers、dom、react、component）。

- 所有"JS 组件"继承 `Component`（`lib/core/src/component/component.ts`），提供 `NAME / KEY / NAMESPACE / ATTR_KEY (z-use-xxx)` 等约定、自动 DOM data 关联、事件命名空间、`Component.get(element)` 取实例等。
- 富交互组件常用模式：`component/xxx.tsx` 写 Preact 组件，`vanilla/xxx.ts` 继承 `ComponentFromReact` 把 Preact 组件包成"原生类"，对外暴露 `new Menu('#menu', options)` 这种形态（见 `lib/menu`）。`component/share.ts` 中 `registerReactComponent(components)` 把 React 组件登记到 `<z-use-xxx>` 元素自动初始化体系。
- 不要直接引入 React，**用 Preact**：`vite.config.ts` 把 `jsx` 注入为 `import {h} from 'preact'`，`jsxFactory: h`，`jsxFragment: Fragment`；`lib/*/tsconfig.json` 设 `"jsxImportSource": "preact"`。
- Preact 组件**禁止使用 hooks**，包括 `preact/hooks`、自定义 hooks，以及 `useSignal`、`useComputed`、`useSignalEffect` 等 signals hooks。响应式状态推荐使用 `@zui/core` 导出的 `signal`、`computed`，按需使用 `batch` 和 `effect`；组件卸载或销毁时须清理 `effect` 及其资源。具体遵循[状态与副作用规范](.agents/skills/zui-standards/references/component.md#preact-状态与副作用)。

### 路径别名与 lib 解析

`vite.config.ts` 注册了下列别名（写代码时直接引用即可）：

- `@zui/<name>` → `lib/<name>`（workspace symlinks 也行）
- `zui-dev` → `dev/`，`zui-config` → `config/`
- `~/` → 仓库根，`@/` → 当前 lib 根（会优先用当前 lib 的源文件解析）
- exts 中 `sourceType === 'exts'` 的库会按其 `name` 自动注册别名

`scripts/libs/query.ts` 的 `getLibs()` 是发现/合并 build-in 与 exts 库的统一入口；同时会做缓存（`.cache/`）。

开发服务与 Storybook 复用无写入的来源发现入口，默认仅内置库；`--extensions` 与可重复的 `--extension <组名或目录>` 互斥，内置库始终可用。旧 `*:exts`、来源 `--lib` / `--exts` 及 `BUILD_LIBS` 已移除，构建的具体库 `--lib` 保持不变。场景位于每个库根目录的 `*.stories.ts(x)`；不加载 `dev.ts`。扩展场景通过 `~/.storybook/zui` 使用宿主适配器，扩展包别名、替换、Tailwind 预设与源码刷新一同生效。已发现库内增删场景会自动更新索引；新增库或改变注册后须重启本任务服务或另开端口验证。扩展巡检使用与构建一致的 `--extension` / `--extensions`，独立产物目录通过 `STORYBOOK_OUTPUT_DIR` 传给 `pnpm test:storybook`；不要让默认 CI 依赖本机扩展。

### 源码与文档接入边界

涉及跨库导入、公开入口、类型导出或接入示例时，遵循[源码与文档接入规范](.agents/skills/zui-standards/references/consumption.md)：仓库源码通过 `@zui/*` 的真实公开入口复用能力；官网普通 JS 示例使用全局 `zui`；npm 示例以目标发布包的实际导出为准。源码工作区入口、Preact 组件和独立插件不能按名称推定为 npm 可用入口。接入说明修复不顺带改变目标版本或发布配置。

### 文档与样式

- 查找现有能力时先读根目录 [ai.md](ai.md)，再按需读 `lib/<name>/ai.md`；也可使用 `pnpm ai:read --lib <name> --section <section> --entry <entry>` 精确提取（entry 要求同时指定 section）。
- 新库及公开 API、CSS 契约或接入方式变更时，按 [AI 使用参考规范](.agents/skills/zui-standards/references/ai-documentation.md) 维护库内 `ai.md`，然后运行 `pnpm ai:build` 与 `pnpm ai:check`。根 `ai.md` 为生成物，不手工编辑；结构通过不代表 API 和示例已完成运行验收。
- `skills/zui` 与 `skills/zui-build` 随包携带独立 AI 参考。更新库级参考、公开源码、根版本、阅读器或内置资源清单后运行 `pnpm ai:export`，再用 `pnpm ai:check-exports` 验证同步；后者纳入 `pnpm check`。只读任务不生成副本。随包文档是带提交及内容摘要的源码快照，运行版本单独记录；不能据此将当前源码 API 视为已发布能力。详见 [应用侧技能说明](skills/README.md#随包-ai-参考)。

- 官网库文档平铺在 `lib/<name>/docs/*.md`，每页以 YAML Frontmatter 指定 `category`（如 `lib/feedback`），由它决定导航分组和公开网址。标题取正文首个一级标题，侧栏可单独设置 `sidebarTitle`。`pnpm docs:dev` 会先跑 `scripts/docs/prepare.ts` 同步到 `docs/_`，再启 VitePress。监听阶段 `scripts/docs/watch.ts` 会增量同步。
- 每个可视组件库须提供 `assets/preview.html` 标准预览；新建时随库交付，维护时检查缺失并随主要外观或用途变化同步更新。适用范围、无文字骨架风格、纯 HTML、120 × 120、深浅主题、文档接入与验收统一遵循[组件预览规范](.agents/skills/zui-standards/references/component-preview.md)。
- CSS 源码中的 Tailwind `@apply` 使用 **prefix `-`**（见 `tailwind.config.cjs`），例如 `@apply -flex -p-4`，保留该前缀。对外 HTML 和文档示例使用实际公开的 ZUI 类名，例如 `flex`、`p-4`；不要假定所有 Tailwind utility 都有公开别名。深色模式走 `media`，但开发首页 `index.html` 中也有 `class="dark"` 切换脚本。
- 全局 PostCSS 走 `postcss.config.cjs`，支持 `--cssnano`、`--rem2px` 等构建参数（通过 env 透传）。

## 代码风格与约定

- ESLint 配置 `eslint.config.js`：基于 `@stylistic` 自定义化 —— **4 空格缩进**、**末尾分号**、**1tbs 大括号**、对象大括号紧贴（`{a: 1}` 而非 `{ a: 1 }`）、`quoteProps: as-needed`。提交前跑 `pnpm lint`；开发和构建不隐式执行 lint。
- 未使用变量以 `_` 开头可豁免（`argsIgnorePattern: '^_'`）。
- TS 严格模式开启，但 `noImplicitReturns: false`；类型路径走 `@zui/*` 别名。

## 代码提交

代码提交参考 `.agents/skills/zui-commit/SKILL.md`。用户直接调用 `/zui-commit`、`$zui-commit` 或要求使用本技能，即视为提交授权；范围明确、审查无问题且必要检查通过后直接提交，不再次确认。已有暂存变更时保留该快照；暂存区为空且未指定范围时，选择本仓库内的可提交改动。明确只要求分析、评审或生成提交信息时保持只读；仅讨论或修改技能本身不构成提交请求。

## 容易踩的坑

- 修改某 lib 后想看效果：用 `pnpm dev` + 浏览器访问 `/<lib-name>/`，不要去找全局 demo 页；HMR 走自定义事件 `zui:lib-page-updated`（见 `src/main.ts`）。
- 想看打包后的整体结果：跑 `pnpm build`，默认输出在 `dist/zui/`。`build/` 下每次分配独立工作目录，不要手工清空其他构建仍在使用的目录。
- 引用其他 lib 走 `@zui/<name>`，**不要写相对路径**穿过 lib 边界，否则 build config 解析（`isExportPathInLib`）会拒绝。
- `lib/<name>/dev.ts` 里使用的 `onPageLoad`/`onPageUpdate` 是 `dev/` 注入的全局函数，仅在开发模式生效。
- exts/ 是 gitignored，CI 上没有；写代码不要硬依赖某个 ext lib 的存在。
- Playwright 首次运行前执行 `pnpm exec playwright install chromium`；完整跨浏览器检查安装 `chromium firefox webkit`。视觉基线按 project/操作系统保存，只使用本机 Chromium 评审并在确认像素变化正确后更新；CI 跳过平台相关的视觉比对。
- axe 只能覆盖可自动检测的可访问性问题；键盘顺序、焦点、屏幕阅读器、缩放和兼容性下限仍需人工验证。
