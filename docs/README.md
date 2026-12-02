# ZUI 3 文档开发说明

## 验证官网示例

在隔离副本中运行 `pnpm docs:build`，再运行 `pnpm test:docs`。后者使用 Chromium 访问已构建的站点，同时将页面代码标签中的 HTML 放入独立页面，使用同次构建的 JS/CSS 验证。它与 `pnpm test:e2e` 的开发页测试分开运行。

正式文档源在 `docs/docs` 和各库的 `docs` 目录。`docs/_` 下的同步页面和构建产物不手工修改；`docs/_/.vitepress` 中受版本管理的配置和主题组件是源码。

完整运行示例使用唯一的 `data-doc-example` 标识包裹已有示例与代码标签；代码必须提供完整数据和唯一 DOM ID。新增标识后，为 `tests/docs/examples.spec.ts` 补充对应的行为断言。组件预览优先使用 `<ZUI>` 管理实例；自行添加的监听器、计时器和实例须在页面卸载时清理。

构建会检查站内 Markdown 链接，浏览器测试补充四个重点页面的资源、锚点、复制、交互和切页清理。API 契约测试从公开类型与源码默认值核对文档；第三方 CDN 地址在调整版本时单独验证。

子路径部署、诊断文件与上线复测方式见 [CI 维护说明](../.github/CI.md#官网示例门禁)。

## 组件库文档

每个库的官网页面直接放在 `lib/<name>/docs/` 下。例如 `lib/alert/docs/index.md` 的开头为：

```md
---
category: lib/feedback
---

# 消息框
```

`category` 必填，格式为 `<栏目>/<分组>`。官网按该分类生成侧栏和网址。上例出现在「组件 → 反馈与浮层」，网址为 `/lib/feedback/alert/`。普通页面保留文件名，如 `lib/dtable/docs/plugins.md` 使用 `lib/data` 时生成 `/lib/data/dtable/plugins.html`。扩展网址包含完整库名，例如 `/lib/data/@zentao/kanban/`。修改分类时一并更新指向该页的链接。

迁移旧格式时，将页面从原分类目录移到库的 `docs/` 根目录，再按官网实际分组填写 `category`。例如 Alert 原来位于 `docs/lib/components/index.md`，迁移后使用上面的路径和分类。发布时只生成新网址。

标题取正文的第一个一级标题。侧栏需要不同名称时可在 Frontmatter 中添加 `sidebarTitle`。一个库的各页可分别选择分类，例如框架接入页使用 `guide/integration`，工具页使用 `guide/helpers`。页面相对导入的 JS、TS 示例模块与 Markdown 同目录；独立开发资料放在库的 `dev/` 下。

[分类表](../scripts/docs/categories.ts)列出合法标识、中文名称及展示顺序。站点级页面继续放在 `docs/docs/` 对应栏目目录下。

### 组件封面 HTML

每个可视组件库都应提供 `lib/<name>/assets/preview.html`，由现有文档同步流程发布到 `/assets/<name>/preview.html`。完整要求统一维护在[组件预览规范](../.agents/skills/zui-standards/references/component-preview.md)，现有样张见[组件封面](docs/lib/previews.md)。

封面采用 **120 × 120** 的纯 HTML 和 ZUI CSS，以无文字骨架表达主要外观和用途，继承深浅主题，无需 ZUI JavaScript。优先使用公开工具类；复用 `progress-striped` 等组件样式时，宿主也需加载对应 CSS。

官网使用 VitePress 自带的构建期 include 复用片段，路径从同步后的文档根目录开始，不需要客户端加载器：

```md
<!--@include: @/public/assets/button/preview.html-->
```
