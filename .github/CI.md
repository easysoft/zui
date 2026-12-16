# CI 门禁维护

## 必需检查

`main` 的目标规则保存在 [`rulesets/main.json`](rulesets/main.json)，与 [`workflows/pr-checks.yml`](workflows/pr-checks.yml) 中的三个 job 名称对应：

- `Quality and coverage`
- `Distribution and documentation builds`
- `Chromium browser contracts`

规则只作用于 `main`，要求通过 Pull Request 合并、分支与目标分支保持更新、三个检查均通过，并禁止删除和强推。检查来源固定为 GitHub Actions（integration ID `15368`），没有绕过角色；不额外要求人工审批数量。

修改 job 名称时必须同步规则。工作流文件或规则 JSON 被提交，不代表远程规则已经生效，也不代表 Actions 已能执行。

## 应用与核对规则

以下命令需要仓库 Administration 写权限。在仓库根目录执行，先检查是否已有同名规则，避免重复创建：

```sh
gh api repos/easysoft/zui/rulesets \
  --jq '.[] | {id, name, enforcement}'
```

不存在同名规则时创建：

```sh
gh api --method POST repos/easysoft/zui/rulesets \
  --input .github/rulesets/main.json
```

已存在时，将 `<ruleset-id>` 替换为查询返回的实际 ID，再更新：

```sh
gh api --method PUT repos/easysoft/zui/rulesets/<ruleset-id> \
  --input .github/rulesets/main.json
```

应用后核对实际规则：

```sh
gh api repos/easysoft/zui/rules/branches/main
```

规则由 GitHub 管理。提交 JSON 不会自动创建、更新或删除远程规则。

## 自托管执行

所有 job 使用 `lightsail-sgp-zui-validation` 的专用标签 `zui-lightsail-validation-20260927`。该 runner 没有默认的 `self-hosted`、`linux` 标签，不要额外添加这些匹配条件，也不要把 runner 显示名称当作标签。

该方案不使用 GitHub 托管 runner、Artifact 上传／下载或 GitHub 依赖缓存。代码、运行状态和日志仍由 GitHub Actions 管理；pnpm store 和浏览器下载保留在服务器上。自托管调度已能在托管 runner 被账单锁定时执行，但不会消除已有账单。

服务器使用独立普通用户 `gh-runner`。启动前核对 `zui-runner-validation.service`、共享 `github-runners.slice` 的资源限制、swap 和其他 runner 状态，保留现有代理服务的隔离。单台 runner 按质量检查、分发构建、浏览器的顺序执行，前置失败时阻止后续昂贵检查。Vitest、Playwright 使用单 worker，PR 的单元／DOM 测试只在覆盖率步骤运行一次。CI 为冷编译及页面首次加载提供更长时间预算，仍以 `--fail-on-flaky-tests` 拒绝依靠重试通过。Playwright 系统依赖由管理员预装，job 只执行 `playwright install` 下载浏览器，不在受限服务中运行 sudo。

持久 runner 只执行本仓库的受信任代码。必须把 `scripts/ci/allow-runner-job.sh` 安装为 root 所有、runner 不可写的 `/etc/zui-runner-validation/allow-job.sh`，并由服务的 `ACTIONS_RUNNER_HOOK_JOB_STARTED` 指向它。该 hook 在 checkout 前拒绝其他仓库、外部 fork PR、`pull_request_target` 和非成功主分支 push 的部署事件。仓库内 PR 还设有 job 条件；不能仅依赖可被 PR 修改的 YAML 条件。外部 fork 的自动检查会跳过，须由维护者审阅后导入本仓库分支重新验证，不能把跳过当作验收通过。

在已推送的功能分支上手动执行 `PR checks` 或 `Main and nightly checks` 可以验收迁移；后者的手动运行也构建并验证文档，但不会部署官网。合并到 `main` 后，完整分发及三种浏览器检查通过才会构建部署文档，`Deploy` 仅接受本仓库 `main` 的成功 push 运行。始终分别核实 runner 在线、job 实际执行、检查通过和部署成功。

main/nightly 的 Chromium、Firefox、WebKit 在同一 job 中以单 worker 顺序执行，复用一次安装和 Vite 开发服务；浏览器报告包含全部三个 project。PR 继续使用独立的 `Chromium browser contracts` 必需检查名称。

## 本地产物

`scripts/ci/preserve-results.sh` 将报告、npm 候选包、分发文件和文档保存在 runner 用户的 `$HOME/zui-ci-results/<run-id>/<run-attempt>/<job>/`。每份归档包含 `results.tar.gz` 和 `commit`，路径会写入 Job Summary；通过服务器下载，不再出现在 GitHub Artifacts 列表。清理只针对这一专用目录中的过期运行，保留当前运行及最近 14 天的结果，不清理其他工作区或 runner 的资料。

PR 的 npm 包位于 `build` 归档，main/nightly 的包和完整分发位于 `distributions` 归档。归档保留测试生成的同一 `.tgz` 与 `artifact.json`，不为留存重新打包。失败任务也保留已生成的诊断，不能把存在归档作为验证成功的凭据。

文档构建与部署继续使用不同权限的 job。main 部署读取上游成功运行的 ID、attempt 和 SHA，dev 部署读取本次运行的相同信息；核对 `commit` 后提取文档。部署任务不 checkout 或执行项目源代码，也不重新构建。两个任务必须路由到同一台持久 runner；若以后扩容为多台，需要先提供共享存储。取消后未完成的归档不得用于部署。

## 本地验证

PR、main/夜间检查和 dev 文档部署在安装锁定依赖后运行 `pnpm audit --audit-level=high`，发现 high/critical 漏洞或审计服务失败时阻止后续检查和部署。审计覆盖开发依赖，不使用 `--ignore-registry-errors`。`pnpm-workspace.yaml` 中仅对已应用本地补丁的 `GHSA-vfj7-8cjw-p6xm` 设置带复核期限的例外，`tests/unit/braces-security.test.ts` 验证实际安装的补丁；不得删除补丁而保留例外。CI 使用 Node.js 22 系列最新补丁，并从根 `package.json` 的 `packageManager` 读取 pnpm 版本。

pnpm 安装 Action 固定为支持 pnpm 12 原生发行方式的 `pnpm/action-setup` 6.1.0，并锁定完整提交 SHA。升级时需同时验证安装、缓存路径和 frozen-lockfile 行为。

按变更范围运行 `pnpm check`、`pnpm test:build`、文档构建和 Chromium 检查。构建、文档及浏览器验证会写入生成目录，应在隔离副本中执行，避免覆盖已有 `build/`、`dist/`、`docs/_` 和测试报告。

PR 和 main/nightly 的质量检查运行 `pnpm ai:check` 与 `pnpm ai:check-exports`，核对源码参考、根索引及 `skills/*/references/ai/` 随包副本。CI 只读检查，不自动生成；维护者更新参考、公开源码或内置资源清单后运行 `pnpm ai:export`，将对应副本一起交付。内容摘要未变时复用随包记录的捕获提交，支持不含旧提交的浅克隆。文档结构、导出同步和版本提示通过，不代表目标发布包的全部 API 已经运行验收。

本地通过用于提交前验证，不能冒充或替代 GitHub 必需检查的状态。

## 官网示例门禁

PR 的 `Distribution and documentation builds` 在文档构建后运行 `pnpm test:docs --workers=1 --fail-on-flaky-tests`。基础巡检从构建产物自动发现全部文档页面，检查页面内容、站内链接与锚点、资源加载和页面脚本错误；同时保留快速上手、Tree、SearchBox 和 FileList 的深度验收，并覆盖 DTable 客户端切页、懒加载及 Dashboard 复制代码和布局回归。main 和 dev 也运行同一检查，失败时只留存诊断，不执行部署。必需检查名称保持不变。

本地先运行 `pnpm docs:build`，再运行 `pnpm test:docs`。浏览器检查不隐式重建文档；默认在端口 4174 临时预览产物，结束后关闭自身服务。端口被占用时会失败，不能停止不属于本任务的服务。

构建和检查必须使用相同的 `BASE_PATH`。例如，main 使用 `BASE_PATH=/zui/3/`，dev 使用 `BASE_PATH=/zui/dev/`；两步都要传入该变量。截图和 trace 位于 `test-results/docs/`，HTML 报告位于 `playwright-report/docs/`，CI 将诊断归档到上述服务器本地目录。

部署后，可通过 `PLAYWRIGHT_DOCS_BASE_URL=https://实际站点/部署目录/ pnpm test:docs --workers=1` 复测。URL 以斜杠结尾，指向网站根目录；此模式不启动本地服务。部署验收须保留同一次构建的本地 `docs/_/.vitepress/dist` 和对应源码，作为页面清单及内容核对依据。复制代码检查只将新页面导航定向到测试生成的独立 HTML，不写入远程网站。

新增示例遵循现有 `<Example>`、`<ZUI>` 和代码标签写法，完整运行示例用 `data-doc-example` 标识。官网测试直接提取页面代码，不复制到独立 fixture；新增标识时同时补充行为断言。第三方 CDN 在修改版本或地址时单独检查，不成为 PR 的网络依赖。

基础巡检不把示例容器中的示意链接当作文档导航，也不验证外部站点的可用性。它覆盖全部页面的加载与基础完整性，不等同于所有组件交互、版本及发布文案均已验收；已有资源路径缺陷仍会使对应部署路径的检查失败。

## Storybook 场景门禁

PR 的 `Chromium browser contracts` 和 main/nightly 的 `Chromium, Firefox and WebKit browser contracts` 在原有浏览器测试后执行 `pnpm storybook:build`，再运行 `pnpm test:storybook --workers=1 --fail-on-flaky-tests`。Storybook 使用 Chromium，复用该 job 安装的浏览器，必需检查名称和前置质量门禁保持不变。

巡检从 `dist/storybook/index.json` 自动发现所有 story，并核对 `lib/*/*.stories.ts`、`lib/*/*.stories.tsx` 均已进入构建；每个场景分别在浅色与深色下检查有效渲染、页面和控制台错误、失败资源。交互回归覆盖主题工具栏、系统外观变化与浮层主题继承，Controls、Actions、原生表单、分页双向同步、嵌套菜单、弹窗关闭和焦点恢复、场景切换后的浮层与滚动锁清理、Tabs 和窄屏表单；SearchBox 另覆盖防抖、Enter／Escape、中文输入、清空取消待执行通知、快捷键重新配置和卸载清理。新增场景自动纳入双主题基础巡检，业务特有的交互仍需新增断言。

表单回归包含 Checkbox 未选／已选／半选状态、Controls 与 Actions、Tab／空格操作、禁用与原生提交语义、开关外观及窄屏长文案，InputControl 输入／清空、禁用与只读的原生提交语义、邮箱和必填校验恢复，以及 Picker 单选／多选提交、Controls 双向同步、搜索无匹配、禁用选项、键盘选择与删除、空数据、异步加载／空结果／失败恢复、快速搜索、浮层卸载和手机宽度下的长内容；DatetimePicker 覆盖日期／时间选择、手工输入校验、清空、范围限制、禁用／只读、分钟步长、手机宽度和浮层卸载。

本地先构建，再运行 `pnpm test:storybook`。测试默认用 Vite 在 `127.0.0.1:6007` 预览静态产物，端口占用时失败，结束后停止自己的服务；`PLAYWRIGHT_STORYBOOK_BASE_URL` 可指向已确认的开发或静态服务，URL 以 `/` 结尾，本地构建索引须与该服务的场景一致。此模式只连接，不负责启动或停止外部服务。

`tests/storybook/accessibility.spec.ts` 为 InputControl 和 SearchBox 的可清空／禁用／只读状态、Checkbox 的半选／禁用／开关，以及展开的 Dropdown 和 Modal 确认框建立双主题可访问性门禁。axe 执行 WCAG 2.1 A/AA 自动规则（包含对比度，不禁用规则），扫描真实预览和 body 浮层；失败时附加完整违规 JSON。键盘回归验证 Tab 顺序、清空后焦点返回、空格切换、菜单触发器焦点和 Modal 焦点循环／Escape 返回。该门禁随 `pnpm test:storybook` 进入现有 CI，不受视觉基线跳过开关影响。覆盖范围为这些代表场景，不代表完整可访问性认证；InputControl 错误提示、Picker 和 DatetimePicker 的对比度及语义问题尚待独立治理，屏幕阅读器与缩放仍需人工验收。

`tests/storybook/visual.spec.ts` 在本机 Chromium 比较 46 张组件区域基线，覆盖深浅主题下的按钮状态、Checkbox 半选／禁用／开关、SearchBox 默认／禁用／紧凑／窄屏长内容、输入校验错误、Picker 单选／多选／空数据展开及异步加载／失败／空结果、DatetimePicker 弹层／范围限制／窄屏分钟步长、菜单、弹窗和窄屏分页。日期场景固定时钟及上海时区，异步场景用受控时钟固定响应阶段。基线按 project／操作系统保存在 `tests/storybook/__screenshots__/`；普通运行不自动生成缺失基线。CI 或 `PLAYWRIGHT_SKIP_VISUAL=1` 跳过这 46 项像素比对，保留其他布局与交互断言，也不会生成或接受快照。

本地构建后，运行 `pnpm test:storybook visual.spec.ts --project=chromium` 比较截图。确认外观变化符合预期后，给该命令加上 `--update-snapshots` 更新基线。逐张检查变更的 PNG，再运行原命令复核，通过后将截图与测试一起提交。

HTML 报告保存在 `playwright-report/storybook/`，失败截图、视频和 trace 保存在 `test-results/storybook/`。现有 `browser` / `browsers` 归档会保留这些诊断，即使检查失败也会执行留存；不自动发布或部署 Storybook。
