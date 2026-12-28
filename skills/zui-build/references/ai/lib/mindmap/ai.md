# 脑图

> 本参考描述 ZUI 3.1.0 源码快照，未经目标发布包验证。本技能内置运行版本为 3.0.0；即使版本号相同，也不能据此推定 API 一致。 workspace 示例需要源码工作区，不能直接推定 npm 或浏览器构建具有同名能力。

> [版本与来源清单](../../manifest.json)；在线源码引用随 main 分支更新，跨库使用参考可离线读取。

## meta

```json
{
  "schemaVersion": 1,
  "library": "mindmap",
  "summary": "可在脑图右侧打开列表浮层，支持双侧或单侧布局、主题切换、旧数据导入、键盘编辑、拖动分支、缩略图、数据快照、PNG 导出和 Markdown 导入导出。",
  "keywords": ["脑图", "思维导图", "分支", "脑图主题", "大纲", "列表浮层", "Mindmap", "mind map", "outline", "ZUI 1", "exportPng", "PNG", "Markdown"]
}
```

## overview

适合围绕一个中心主题拆分任务、梳理需求和演示层级。HTML 节点和 SVG 曲线共享布局，支持鼠标平移、缩放和自定义内容。纵向树形导航可以使用 [Tree](../tree/ai.md)。脑图只接受一棵有序树，每个非根节点有一个父级。

## setup

- workspace 中，`@zui/mindmap` 导出原生类 `Mindmap` 和公开类型，注册原生与 Preact 组件。`@zui/mindmap/react` 导出 Preact 类组件和相同类型。两个入口都带样式，另有仅加载样式的 `@zui/mindmap/css`。推荐加载 `@zui/base` 提供主题，桌面拖动依赖 `@zui/dnd`，右键菜单使用 [ContextMenu](../contextmenu/ai.md) 和 `@zui/menu/css`。
- browser 中，先加载含 mindmap 的 ZUI CSS 和 JS，再用 `new zui.Mindmap(host, options)`。声明式创建可用 `zui-create="Mindmap"`。给宿主明确的高度。
- npm 中，包含本库的标准构建从 `zui` 导出原生类和类型，从 `zui/css` 加载样式。按目标版本核对导出。工作区的 `/react` 子路径供 Preact 使用。

## vanilla

### vanilla-mindmap

```json
{"name":"Mindmap","summary":"创建原生脑图，在组件内编辑单根树，用实例方法保存数据、预览、导出和复制图片或 Markdown。","keywords":["Mindmap.get","getData","setData","exportPng","copyAsImage","importMarkdown","openImportPreview","closeImportPreview","exportMarkdown","copyAsMarkdown","copyTodoList","openExportPreview","closeExportPreview","replaceText","setTaskState","getTaskProgress","getTaskFilter","setTaskFilter","moveNode","toggleNode"]}
```

`new Mindmap(element, options?)` 使用可定位的空宿主和 [MindmapOptions](#types-options)。继承 [ComponentFromReact](../core/ai.md#vanilla-component-from-react) 的静态 `get/ensure`、`$` 视图引用、`render(options?, reset?)` 与 `destroy()`。实例名为 `Mindmap`。第一次渲染前和销毁后 `getData()` 返回 `null`，`getSelectedIds()` 和 `getBacklinks(id)` 返回空数组，`replaceText()` 返回 `0`，其他写入命令返回 `false`。创建后需要立即调用命令时使用 `$onInited`。

`data` 只用于初始化。更新选项、重置选项和父组件重绘都保留编辑结果。更换整图调用 `setData`。除读取、添加、替换、导出和继承方法外，下面的命令都返回 `boolean` 表示是否执行。重复设置、无效位置、只读拒绝和被拦截的修改返回 `false`。

| 方法 | 参数与结果 |
| --- | --- |
| `getData()` | 返回 `MindmapNode` 的独立深拷贝，含隐藏节点、显式样式和业务字段。载入后原 ID 保持稳定 |
| `getView()`、`setView(view)` | 读取或设置 `MindmapView`。`'map'` 仅显示脑图，`'outline'` 打开右侧列表浮层。开关时按失焦规则结束标题编辑，重复或无效值返回 `false` |
| `exportPng(options?)` | 传 [MindmapPngOptions](#types-png-options)，返回 `Promise<Blob>`。使用当前展开状态及聚焦范围，包含视口外节点。只读时也可调用 |
| `copyAsImage(options?)` | 与 `exportPng` 共用 [MindmapPngOptions](#types-png-options)，返回 `Promise<void>`。在用户操作中直接调用，将 PNG 写入系统剪贴板 |
| `openImportPreview(file?)` | 在用户操作中打开 Markdown 文件选择器，传入 `File` 则直接预览。脑图和大纲也支持拖入一个 `.md`、`.markdown` 或 `.json` 文件。只读或不支持原生模态对话框时返回 `false` |
| `closeImportPreview()` | 取消正在读取的文件并关闭导入预览。未打开时返回 `false` |
| `importMarkdown(text, options)` | 按 [MindmapImportOptions](#types-import-options) 直接写入 Markdown 字符串，返回是否成功 |
| `copyTodoList(rootId?)` | 按 Markdown 列表复制指定分支或当前视图根节点下的待办，包含根节点自身。返回 `Promise<boolean>`，无待办时返回 `false`，保留原剪贴板内容。只读时可用 |
| `copyAsMarkdown(options?)` | 接受 [MindmapMarkdownOptions](#types-markdown-options)，在用户操作中复制 Markdown，返回 `Promise<void>`。只读时可用 |
| `exportMarkdown(options?)` | 接受 [MindmapMarkdownOptions](#types-markdown-options)，同步返回 Markdown 字符串，包含折叠的后代 |
| `openExportPreview(options?)` | 接受 `MindmapExportPreviewOptions`，默认打开 [PNG 预览](#types-png-options)，`type: 'markdown'` 打开 [Markdown 预览](#types-markdown-options)。按失焦规则结束标题编辑，画布不可用、根节点 ID 无效或浏览器不支持原生模态对话框时返回 `false` |
| `closeExportPreview()` | 关闭预览并释放图片，未打开时返回 `false` |
| `setData(data)` | 传 `MindmapNodeInput`，先完整校验再替换，清除选择、编辑、搜索、聚焦、临时折叠和拖动并恢复初始视口。允许只读时调用，无 `onChange` |
| `addNode(parentId, node, index?)` | 传父级字符串 ID、输入子树、可选的零基索引。默认追加，返回新节点字符串 ID 或 `false` |
| `insertParent(ids, node?)` | `ids` 为 `string \| readonly string[]`，须为同侧连续的可移动兄弟节点。可传不含子项的可编辑 `MindmapNodeInput`，默认标题为「父主题」。新父节点占据首项原位置并继承方向，返回新 ID 或 `false`。方法调用不打开编辑器 |
| `getTaskFilter()`、`setTaskFilter(filter)` | 读取或切换 [MindmapTaskFilter](#types-options)。`'all'` 清除任务状态筛选，`'todo'` 仅未完成，`'done'` 仅已完成。重复或无效值返回 `false` |
| `getTaskProgress(id?)` | 返回后代任务的 [MindmapTaskProgress](#types-node)。省略 ID 时统计当前聚焦分支或整图，未知 ID 返回 `null` |
| `setTaskPriority(ids, priority)` | 为一个 ID 或 ID 数组设置 [MindmapTaskPriority](#types-node)，传 `null` 清除。跳过普通和只读节点，保持排列顺序，整次修改可一次撤销 |
| `getPriorityFilter()`、`setPriorityFilter(priority)` | 按 `'high'`、`'medium'`、`'low'` 或 `'unset'`（仅未设置优先级的任务）筛选，传 `null` 取消。可与标签和任务状态取交集。筛选中新增待办沿用当前标签与优先级 |
| `setTaskState(ids, state)` | 传单个字符串 ID 或 ID 数组和 [MindmapTaskState](#types-node) 或 `null`。只修改指定的可编辑节点。ID 无效、只读、无变化或被拦截时返回 `false` |
| `updateNode(id, patch)` | 传字符串 ID 和 `MindmapNodePatch`，顶层按字段替换，传 `undefined` 清除可选字段 |
| `splitNode(id, mode)` | 传字符串 ID 和 `'siblings'` 或 `'children'`，将多行标题拆成同级或子节点，返回是否成功。中心主题和当前聚焦根只支持子节点 |
| `mergeNodes(ids)` | 传 `readonly string[]`，合并同一父节点下、当前布局同侧连续的至少两个兄弟节点，返回是否成功。父节点、合并的节点和被移动的直接子节点须可编辑 |
| `removeNode(id, options?)` | 默认删除子树，保护根、只读子树和只读父级。传 `{keepChildren: true}` 将直接子节点按树序提升到原位置，继承一级分支方向。要求自身、父节点和直接子节点可编辑，且不能删除聚焦根 |
| `moveNode(id, position)` | 按 `MindmapPosition` 换父、排序或换边，保留整棵子树的 ID。禁止移动根、移入自身或后代 |
| `moveNodes(ids, position)`、`removeNodes(ids)` | 传 `readonly string[]`，按树序移动或删除独立分支。父子同时选中时仅处理最外层分支。位置按移除全部源分支后计算，任一分支无效时拒绝整批 |
| `openMoveTo()`、`closeMoveTo()` | 为当前选区打开目标选择器，或关闭它并将焦点移回画布。没有可移动的选区、只读或正在编辑时不能打开。已知目标 ID 时可直接用 `moveNodes(ids, {parentId})` |
| `balanceBranches()` | 按当前可见子树高度和垂直间距平衡全图。只改变一级分支的 `side`，保留数组顺序、折叠状态和选区。单侧布局、只读、聚焦、编辑、拖动或无需调整时返回 `false` |
| `selectNode(id)`、`editNode(id)` | 用字符串 ID 选中可见节点或开始内置标题编辑。选中可传 `null` 清除 |
| `selectNodes(ids)`、`getSelectedIds()` | 传 `readonly string[]` 设置选区，节点必须全部可见，传空数组清除。读取返回按选择顺序排列的独立 `string[]`，最后一项为活动节点 |
| `setTag(ids, tag: MindmapTagInput, present = true)` | 给 ID 或 ID 数组添加标签，传 `false` 移除。忽略重复 ID，跳过只读节点，整次编辑可一次撤销 |
| `updateTag(name: string, tag: MindmapTagInput)` | 全图修改同名标签的名称或颜色。只传新名称保留颜色，遇到重名或只读节点时拒绝整次操作 |
| `getTagFilter()`、`setTagFilter(name: string \| null)` | 按标签名称筛选，保留上级路径并临时展开，传 `null` 取消。可与任务状态同时筛选，条件必须命中同一节点。只读可用，筛选不写入文档和编辑历史 |
| `setNodeSidebar(visible: boolean, pinned = false)` | 从节点快捷工具栏或菜单打开详情侧栏，随选择更新。固定后清空选择也保留，未选中时只有固定模式可打开。标题、备注和网页地址失焦保存，任务状态即时保存，均受 `beforeChange` 和只读限制。可跳转到引用和反向引用的节点 |
| `getBacklinks(id: string)` | 按全图树顺序返回引用该目标的来源 ID 数组 `string[]`，包含折叠、聚焦或筛选隐藏的节点。目标不存在或没有来源时返回 `[]`。反向引用由 `references` 自动生成，点击计数可搜索并跳转到来源，只读时可用 |
| `toggleNode(id, collapsed?)` | 切换有子项的非根节点。可明确给出 `true` 折叠、`false` 展开。只读时仅改变当前视图 |
| `expandToLevel(level: number)` | 从当前中心向外展开到指定正整数层级并收起这一层。直接子项为第 1 层，更深的折叠状态保留 |
| `expandAll()`、`collapseAll()` | 全部展开或折叠，包含隐藏分支。聚焦时作用于当前分支，当前中心保持展开 |
| `canUndo()`、`canRedo()` | 查询是否可撤销或重做。全图只读或标题编辑期间返回 `false` |
| `undo()`、`redo()` | 撤销或重做一步，恢复对应的选择、分支位置和折叠状态 |
| `setZoom(value)`、`zoomIn()`、`zoomOut()` | 设置有限正倍率或增减倍率。按上下限约束，`setZoom(1)` 恢复 100% |
| `center()` | 重置平移量，保留当前缩放倍率 |
| `setMinimap(visible: boolean)` | 设置脑图缩略图的显示状态，设置发生变化时返回 `true`，不影响节点和编辑历史 |
| `openSearch(query?: string, options?: MindmapSearchOptions)` | 打开并聚焦搜索框。按树中顺序查找标题和备注，忽略大小写，包含折叠分支。每个节点只出现一次，备注命中时显示高亮片段。替换只匹配可编辑的标题。传 `{rootId: 'design'}` 限定到指定节点及其后代。无效或越过当前范围的 ID 返回 `false` |
| `replaceText(query, value, options?)` | 接受 [MindmapReplaceOptions](#types-replace-options)。按树序从第一处可编辑匹配开始替换，返回实际改变的匹配数。传 `{all: true}` 替换全部，`{rootId: 'design'}` 限定分支。只读、范围无效或被拦截时返回 `0` |
| `closeSearch()` | 关闭搜索并恢复原视角和折叠状态，焦点回到画布。未打开时返回 `false` |
| `goToSearchResult(index?: number)` | 传入从 0 开始的结果或书签序号，省略时确认当前预览项，关闭搜索并选中该节点，保留定位后的视角。等同于点击搜索结果或在搜索框中按 Ctrl / ⌘ + Enter。只临时展开必要的祖先。备注命中时自动打开备注并选中首个匹配片段。定位不改变数据或编辑历史。无匹配时返回 `false` |
| `focusBranch(id?: string)` | 以可见的非根分支为临时中心并适应画布，省略 ID 时使用当前单选项。启用工具栏后，左上角的聚焦路径可跳回任一祖先，点击中心主题返回全图。无子项、不可见或已是当前中心时返回 `false` |
| `exitFocus()` | 一次返回全图，恢复进入前的平移、缩放和选择，未聚焦时返回 `false` |
| `goBack()` / `goForward()` | 后退或前进一个视角，恢复平移、倍率、持续适应、选区、列表滚动位置和聚焦或筛选范围。没有可用记录时返回 `false`。与编辑撤销、重做相互独立 |
| `canGoBack()` / `canGoForward()` | 查询是否有上一个或下一个视角。每个实例最多保留 50 次跳转，新跳转清空前进记录，替换整图清空视角历史 |
| `fit()` | 按可见节点边界居中并缩放，避开左下角面板。默认最多放大到 100%，允许低于默认 20%，显式倍率限制仍优先。隐藏宿主返回 `false` |
| `fitSelection()` | 将可见选中节点一起缩放并居中，默认最多 200%，遵守显式倍率限制。视角改变时退出持续适应。无选区、宿主不可见或视角不变时返回 `false` |
| `setAutoFit(enabled: boolean)` | 开关持续适应画布。开启后立即适应，关闭时保留当前视角。状态改变时返回 `true` |
| `isAutoFit()` | 读取实际开关状态，包括用户平移或缩放后自动退出的情况 |

browser 示例需要包含本库的 ZUI JS 与 CSS。用 `onChange` 接收提交后的差异，按需取完整快照。页面卸载时销毁实例。

```html
<div id="releaseMap" style="height: 400px"></div>
<script>
const map = new zui.Mindmap('#releaseMap', {
    data: {id: 'release', text: '发布计划', children: [
        {id: 'design', text: '设计', side: 'left'},
        {id: 'test', text: '测试', side: 'right'},
    ]},
    minimap: true,
    showToggleButton: true,
    beforeChange(change) {
        return change.type !== 'remove' || change.id !== 'design';
    },
    onChange(change) {
        console.log(change.type, change.id, map.getData());
    },
    $onInited() {
        map.addNode('test', {text: '回归测试'});
    },
});
// 页面卸载时执行 map.destroy()。
</script>
```

## preact

### preact-mindmap

```json
{"name":"Mindmap","summary":"通过 Preact 类组件、ref 和 nodeRender 显示和编辑脑图。"}
```

Props 与 [MindmapOptions](#types-options) 一致。继承 [HElement](../core/ai.md#preact-helement)，内部生成子树，内容来自 `data`、`nodeRender`，无需 JSX children。非受控，重新传入 `data` 不会覆盖当前编辑。挂载后的类组件 ref 直接提供[数据、选择、编辑与视口方法](#vanilla-mindmap)，`getData()` 返回 `MindmapNode`。按 Preact 的生命周期更新和卸载。

workspace TSX 示例使用 Preact。自定义展示时仍由内置输入框编辑 `text`。

```tsx
import '@zui/base';
import {createRef, render} from 'preact';
import {Mindmap} from '@zui/mindmap/react';

const host = document.createElement('div');
document.body.append(host);
const ref = createRef<Mindmap>();
render(
    <Mindmap
        ref={ref}
        style={{height: 360}}
        data={{text: '任务', children: [{text: '联调', data: {owner: '李云'}}]}}
        nodeRender={node => node.data?.owner
            ? <span>{node.text} <small>{String(node.data.owner)}</small></span>
            : undefined}
    />,
    host,
);
console.log(ref.current?.getData());
// 页面卸载时执行 render(null, host) 和 host.remove()。
```

## web-components

无。

## css

### css-mindmap

```json
{"name":".mindmap","summary":"脑图视口、分支节点、连线、工具栏和缩略图的组件样式。","role":"js-component"}
```

`.mindmap` 占满宿主，子元素由 Mindmap 创建并管理。`.mindmap-viewport` 内的 `.mindmap-stage` 同步变换 `.mindmap-node` 和 `.mindmap-lines` 内的 `.mindmap-edge`。通过节点 `className` 追加类。默认 `.mindmap-content` 内有 `.mindmap-title` 及可选的 `.mindmap-caption`。编辑时隐藏原内容并保留其占位。`.mindmap-edit-box` 内的 `.mindmap-editor` 使用原生 `textarea`，从节点原尺寸向外扩展并自动换行，输入期间不调整树布局。提交后分支和连线平滑移动，尊重系统减少动态效果的偏好。`.mindmap-toggle`、`.mindmap-toolbar`、`.mindmap-minimap` 由选项开启。右上角 `.mindmap-action-bar` 包含独立的 `.mindmap-list-toggle` 和 `.mindmap-actions`，跟随 `toolbar` 显隐。列表按钮打开右侧的 `.mindmap-outline-panel`，内部的 `.mindmap-outline` 可独立滚动。搜索框打开时列表排在搜索框下方。选择、拖动、候选目标、折叠、视口框和放置标记由实例维护。

## css-variables

| 变量 | 默认表达式 | 含义及取值 | 声明位置 | 推荐覆盖节点 |
| --- | --- | --- | --- | --- |
| `--mindmap-bg` | `var(--color-canvas, #fff)` | 画布和普通节点背景色 | `.mindmap` | `.mindmap` |
| `--mindmap-fg` | `var(--color-fore, #202938)` | 正文色 | `.mindmap` | `.mindmap` |
| `--mindmap-border` | `var(--color-border, #dce1e9)` | 缩略图与工具栏的面板边框和分隔线颜色 | `.mindmap` | `.mindmap` |
| `--mindmap-accent` | `var(--color-primary-600, #2764d8)` | 中心节点默认背景和选中强调色 | `.mindmap` | `.mindmap` |
| `--mindmap-radius` | `6px` | 节点圆角长度 | `.mindmap` | `.mindmap` |
| `--mindmap-outline-width` | `clamp(300px, 28%, 360px)` | 列表浮层的默认宽度。拖动左边缘可调整，双击恢复默认，实际宽度受容器可用空间限制 | `.mindmap` | `.mindmap-outline-panel` |
| `--mindmap-node-padding` | `5px 9px` | 二级及更深节点的内边距，随 `density` 改变，主题中显式的 `node.padding` 优先 | `.mindmap` | `.mindmap` |
| `--mindmap-line-width` | `2px` | 普通连线宽度 | `.mindmap` | `.mindmap` |
| `--mindmap-branch-width` | `4px` | 一级分支连线宽度 | `.mindmap` | `.mindmap` |
| `--mindmap-line-dash` | `none` | 第二级及以下连线的 SVG 虚线间隔 | `.mindmap-edge` 的回退值 | `.mindmap` |
| `--mindmap-font-family` | `inherit` | 节点字体列表 | `.mindmap-stage` 的回退值 | `.mindmap` |

## javascript

无。

## types

### types-options

```json
{"name":"MindmapOptions / MindmapTaskFilter / MindmapLayout / MindmapDensity / MindmapAction / MindmapNodeRenderContext","summary":"初始数据、布局方向和密度、持续适应画布、交互和回调选项。","keywords":["layout","density","紧凑","hSpace","vSpace","autoFit"]}
```

继承 [HElementProps](../core/ai.md#types-helement-props)，重新定义 `data`、`onChange`、`onSelect` 和 `onToggle`。支持 `lang` 和 `i18n`，内置 `zh_cn`、`zh_tw`、`en`。下表均为可选项。

| 字段 | 类型 | 默认值 | 用途 |
| --- | --- | --- | --- |
| `data` | `MindmapNodeInput` | 本地化的单根主题 | 仅作初值，见[树数据](#types-node) |
| `taskFilter` | `MindmapTaskFilter` | `'all'` | `'todo'`、`'done'` 显示符合状态的任务及其上级。脑图与列表共用筛选结果 |
| `view` | `MindmapView` | `'map'` | `'map'` 仅显示脑图，`'outline'` 同时打开列表浮层。脑图和列表共用数据、选区、折叠、聚焦和历史 |
| `theme` | `string \| MindmapTheme` | `'default'` | 传入[内置主题名称或自定义配置](#types-theme)，可在运行中切换 |
| `readonly` | `boolean` | `false` | 禁止写入，保留选择、临时折叠和视口操作 |
| `draggable` | `boolean` | `true` | 控制拖动脑图节点、加号和大纲手柄。关闭后仍可单击加号、平移画布或编辑标题 |
| `autoPan` | `boolean` | `true` | 拖到边缘时自动平移脑图或滚动大纲。移回中间或移出画布即停，Esc 取消拖动并恢复原视角 |
| `nodeToolbar` | `boolean` | `true` | 选中节点显示快捷工具栏，多选时提供批量操作。关闭 `toolbar` 时一起隐藏，关闭 `contextmenu` 仅移除更多菜单入口 |
| `contextmenu` | `boolean` | `true` | 右击节点打开 `.mindmap-menu`，按权限提供编辑、添加、移动、复制、剪切、粘贴、聚焦、折叠与删除。空白处和交互控件保留原生右键行为 |
| `toolbar` | `boolean` | `true` | 右上角工具栏左侧的「列表」按钮可打开或收起列表浮层。左下角「…」菜单提供居中、适应画布、缩放到选区（有选区时）、缩略图开关和层级操作。右上角 `.mindmap-actions` 依次提供搜索节点、撤销、重做、全屏切换和向下打开的功能菜单。搜索框在工具栏下方展开。功能菜单包含布局、主题、显示设置、复制、导入、导出和快捷键。「显示设置」可切换布局密度、布局动画和持续适应画布。只读时隐藏导入。关闭工具栏后仍可退出聚焦 |
| `minimap` | `boolean` | `false` | 初始是否显示可拖动的缩略图。可通过「…」菜单或 `setMinimap` 切换。开关列表时保持原设置 |
| `showTaskProgress` | `boolean` | `true` | 在有后代任务的分支显示完成进度，适用于脑图、大纲和 PNG |
| `showToggleButton` | `boolean` | 脑图关闭，大纲开启 | 在分支旁显示折叠按钮。折叠后用 `+N` 标出隐藏的全部后代节点数 |
| `showAddButton` | `boolean` | `true` | 在可编辑节点旁单击 `.mindmap-add` 追加子节点，拖动可选择插入位置。在同一父节点、同侧相邻节点之间悬停，点击 `.mindmap-insert` 插入同级。两者均进入标题编辑，独立于 `hotkeys` |
| `zoom`、`zoomMin`、`zoomMax` | `number` | `1`、`0.2`、`4` | 初始、最小、最大倍率 |
| `autoFit` | `boolean` | `false` | 首次渲染、载入新数据、可见内容或容器尺寸变化时自动适应画布。显式缩放限制仍生效 |
| `wheelZoom` | `boolean` | `true` | Ctrl 或 ⌘ + 滚轮围绕指针缩放，受倍率上下限约束。独立于 `readonly`、`toolbar`、`hotkeys`，普通滚轮和节点内的交互控件保留原生行为 |
| `trackpadPan` | `boolean` | `true` | 双指滑动按屏幕像素平移画布，同步缩略图，不改变倍率。通过横向位移、细粒度像素位移和连续性识别，部分高精度鼠标也可能触发。设为 `false` 可交还页面滚动，不影响 `wheelZoom` |
| `layout` | `MindmapLayout` | `'both'` | 双侧按一级分支的 `side` 排列。`'left'`、`'right'` 将分支按数组顺序排在同一侧。用 `map.render({layout: 'right'})` 切换，Preact 更新同名属性 |
| `animation` | `boolean` | `true` | 切换方向、密度、间距、展开折叠和排序时，节点与连线同步过渡。设为 `false` 或系统启用减少动态效果时直接就位，保留拖动预览 |
| `density` | `MindmapDensity` | `'medium'` | 布局密度。用 `map.render({density: 'compact'})` 切换，Preact 更新同名属性。保留选区、撤销记录和缩放倍率，不触发 `onChange`，不写入节点快照 |
| `hSpace`、`vSpace` | `number` | 取决于 `density` | 分别覆盖父子水平间距及相邻子树垂直间距，单位 px。可单独传入，允许 0，设为 `undefined` 恢复预设 |
| `hotkeys` | 布尔或动作映射 | `true` | `false` 关闭快捷键与直接键入，并隐藏快捷键菜单入口。可将任一动作设为快捷键字符串、字符串数组或 `false` |
| `nodeRender` | `(node: Readonly<MindmapNode>, context: MindmapNodeRenderContext) => CustomContentProps['content']` | 无 | 返回 [CustomContent](../core/ai.md#preact-content) 内容，`undefined` 使用默认展示 |
| `beforeChange` | `(change: MindmapChange) => boolean \| void` | 无 | 同步返回 `false` 拒绝整次写入 |
| `onChange` | `(change: MindmapChange) => void` | 无 | 成功写入后通知一次 |
| `onToggle` | `(info: {id: string, collapsed: boolean, temporary: boolean}) => void` | 无 | 实际展开或折叠后通知，临时操作仅通知此回调，不发数据变更 |
| `onSelect` | `(id: string \| null, ids: string[]) => void` | 无 | 选区变化时传活动节点 ID 和选区副本，清空传 `null` 和 `[]` |
| `onNodeClick` | `(id: string, event: MouseEvent) => void` | 无 | 点击节点内容时调用 |
| `onMinimapChange` | `(visible: boolean) => void` | 无 | 缩略图开关变化时通知，可用于同步外部控件 |
| `onLayoutChange` | `(layout: MindmapLayout) => void` | 无 | 用户在功能菜单中切换布局后通知 |
| `onThemeChange` | `(theme: MindmapThemeName) => void` | 无 | 用户在功能菜单中切换内置主题后通知 |
| `onDensityChange` | `(density: MindmapDensity) => void` | 无 | 用户在显示设置中切换布局密度后通知 |
| `onAnimationChange` | `(enabled: boolean) => void` | 无 | 用户在显示设置中开关布局动画后通知 |
| `onAutoFitChange` | `(enabled: boolean) => void` | 无 | 持续适应状态改变时通知，用于同步外部开关 |
| `onTaskFilterChange` | `(filter: MindmapTaskFilter) => void` | 无 | 用户或方法切换任务筛选时通知，载入新文档时清除筛选 |
| `onViewChange` | `(view: MindmapView) => void` | 无 | 打开列表时通知 `'outline'`，收起时通知 `'map'` |

右击单个分支，选择「完成分支待办」或「重开分支任务」，可按菜单标明的数量修改全部可编辑的后代任务，包括折叠和筛选隐藏的任务。分支本身不变。整次操作可一次撤销，受 `beforeChange` 约束。多选、快捷键和 `setTaskState` 仍只修改指定节点。

点击有未完成项的进度，或通过节点菜单选择「查看未完成任务」，以当前分支为临时根，筛选它的未完成后代，选中首项可编辑任务。支持逐层查看。Esc 或 × 逐层返回，恢复选区、折叠和视角，`setTaskFilter('all')` 清除任务状态筛选，独立的标签和优先级筛选继续生效。分支进度的计数不包括该分支自身，保存、默认导出和 `getTaskProgress()` 范围不变。

在「未完成」筛选中，通过复选框、右键或快捷键完成单项任务后，按树序循环选中下一项可编辑的未完成任务。没有可处理项时清空选择。多选、搜索、程序调用和撤销重做不触发自动跳转。

单选时右击「在原图中查看」退出所有任务筛选和分支聚焦，选中目标并在脑图中居中或滚动到大纲对应行。定位只临时展开上级，保留保存数据和编辑历史，只读模式也可用。

有任务时工具栏显示筛选入口。`map.setTaskFilter('todo')` 临时展开当前分支或整图中的命中路径。勾选、改标题和撤销仍可用，查找替换限于可见节点。「未完成」筛选中 Enter 连续添加同级待办，Shift + Enter 向前插入，选中当前根或无选区时 Enter 追加到当前根。保留原有折叠，拖拽、删除和调整层级仍需退出筛选。分支进度、保存、复制和导出的范围不变。点击筛选计数、在画布按 Esc 或调用 `map.setTaskFilter('all')` 恢复原先的折叠、选区和视角。筛选不写入历史。

全屏仅作用于当前脑图，不支持原生全屏时铺满页面视口。功能菜单可切换布局和所有内置主题，无需重建实例。复制图片、Markdown 和待办清单沿用对应实例方法的范围，无待办时禁用清单项。导出 PNG 和 Markdown 时先打开预览。左下角提供缩放、复位和多选计数菜单，单选非根分支时显示 `.mindmap-focus` 聚焦入口。

`map.setView('outline')` 在画布右侧打开可滚动的列表浮层，`map.setView('map')` 收起。浮层不挤压画布，不写入编辑历史。选中列表项时按需平移脑图，适应画布、缩放到选区和搜索定位优先使用列表左侧空间。持续适应会响应浮层开关和宽度变化。悬停节点或列表行时，另一侧高亮对应项，不触发选择、平移或滚动。滚动列表时，顶部显示首个可见节点的上级路径，点击路径可返回并选中该行。拖动左边缘后通过 `@zui/store` 在当前浏览器记住像素宽度，优先按组件根元素的 `id` 区分，其次使用宿主元素的 `id`，两者都没有时共用默认记录。双击左边缘清除记录并恢复 CSS 默认宽度。大纲按文档顺序展示 `.mindmap-outline-item`，↑ / ↓ 逐行选择，← 折叠或返回父节点，→ 展开或进入第一个子节点。框选、缩放和缩略图作用于脑图。PNG 始终按脑图布局生成。

脑图与列表均支持编辑、拖动排序、多选和右键菜单，选中节点、折叠和搜索定位同步。键盘操作跟随焦点。两者有独立的 `role="tree"`，通过各自的 `aria-activedescendant` 指向选中节点。

`MindmapLayout` 为 `'both' | 'left' | 'right'`。切换方向不触发 `onChange`，保留选区和历史。单侧排序保留一级分支原有的 `side`。渲染回调的 `context.side` 表示当前可见方向，`node.side` 和 `getData()` 反映保存的方向。

切换布局方向、密度、间距和展开折叠时，画布自动平移以保持活动节点的屏幕位置。选中项折叠后改用最近的可见上级。没有选择时优先固定展开或折叠的节点，切换到单侧布局会将整图水平居中并保留根节点。移出视口的选中项不会被强制拉回。

开启 `autoFit` 后优先显示整图。搜索定位期间暂停，关闭搜索后恢复。手动平移、拖动缩略图、调整倍率、居中或缩放到选区改变视角时退出，可用 `map.setAutoFit(true)` 恢复。拖动节点不会退出。单次 `fit()` 和 Shift + 1 不改变开关。状态变化不写入节点数据和历史。

`MindmapDensity` 对应以下间距，单位为像素。

| 布局密度 | 水平间距 | 垂直间距 | 普通子节点内边距 |
| --- | --- | --- | --- |
| `'compact'` 紧凑 | 36 | 6 | `3px 6px` |
| `'medium'` 中等 | 60 | 8 | `5px 9px` |
| `'spacious'` 宽松 | 68 | 14 | `7px 10px` |

`MindmapNodeRenderContext` 含 `depth: number`（根为 0）、`side?: MindmapSide`、`selected: boolean`、`collapsed: boolean`。自定义展示只读，标题仍编辑 `text`。按钮、链接、输入控件、可编辑内容和 `[data-mindmap-control]` 独立接收输入。

`MindmapAction` 可配置动作及默认键如下。快捷键语法参照 [core 热键](../core/ai.md#javascript-hotkeys)。

| 动作 | 默认键 |
| --- | --- |
| `selectPrev`、`selectNext`、`selectLeft`、`selectRight` | 方向键 ↑、↓、←、→ |
| `extendPrev`、`extendNext` | Shift + ↑、↓ 扩大或缩小选区。脑图中限同侧兄弟节点，大纲按可见行跨层级连选 |
| `moveUp`、`moveDown` | Alt + ↑、↓ 在同侧同级中移动整个分支 |
| `moveLeft`、`moveRight` | Alt + ←、→ 朝中心提升到原父节点之后，向外移入上一个同侧同级节点的末尾。遵循 `move` 拦截和撤销规则 |
| `addBrother`、`addChild`、`deleteNode` | Enter、Tab 或 Insert、Delete 或 Backspace |
| `prevTask`、`nextTask` | Ctrl / ⌘ + ↑、↓ 在「未完成」筛选中循环查看上一条、下一条待办，包含只读待办。也可点击计数旁的箭头，关闭工具栏后仍可使用快捷键 |
| `toggleTask` | Ctrl / ⌘ + Enter 将选中的普通节点设为任务。全为任务时统一完成未完成项，全部已完成时改回未完成。编辑器中仍为保存并结束 |
| `insertBefore` | Shift + Enter 在单选节点上方插入同级并编辑。中心主题和聚焦分支的根不可用。标题编辑框中仍为换行 |
| `insertParent` | Shift + Tab 插入共同父节点并编辑标题。清除选择后可用 Shift + Tab 离开画布 |
| `pasteSibling` | Ctrl / ⌘ + Shift + V 将分支或缩进大纲插在单选节点的下方，与它同级 |
| `undo`、`redo` | Ctrl / ⌘ + Z 撤销，Ctrl / ⌘ + Shift + Z 或 Ctrl + Y 重做 |
| `toggleNode` | + 或 - |
| `centerCanvas` | Space 或 Control+1 |
| `fitCanvas` | Shift+Digit1 |
| `fitSelection` | Shift+Digit2 |
| `viewBack` / `viewForward` | Alt+Shift+ArrowLeft / Alt+Shift+ArrowRight，等同于左上角的视角后退、前进按钮 |
| `search` | Control+f 或 Meta+f |
| `showShortcuts` | 脑图或列表获得焦点时按 `?` 打开快捷键面板，Esc 关闭。按当前配置显示按键，隐藏已禁用动作和只读时的编辑命令。设为 `false` 只关闭按键，保留菜单入口 |
| `showMenu` | Shift+F10 或 ContextMenu。↑ / ↓ 切换命令，Enter 执行，Esc 关闭并回到画布 |
| `focusBranch` | Alt+Enter 聚焦所选分支。Esc 返回全图 |
| `zoomIn`、`zoomOut`、`zoomReset` | Control+=、Control+-、Control+0 |

### types-theme

```json
{"name":"MindmapTheme / MindmapThemeName / MindmapNodeTheme","summary":"切换内置主题，按层级自定义脑图配色、连线和节点样式。","keywords":["theme","branchColors","midnight","主题"]}
```

`theme` 可传 `MindmapThemeName` 中的名称，或传 `MindmapTheme` 对象。内置 `default`（跟随 ZUI 明暗配色）、`ink`（水墨）、`forest`（森林）、`candy`（糖果）和 `midnight`（午夜）。原生实例用 `map.render({theme: 'ink'})` 切换，Preact 更新同名 prop。切换保留编辑、选区、折叠、撤销记录和视口，不触发 `onChange`，主题不写入 `getData()`。

每次传入的对象独立生效。字段均可选，未指定的字段从 `base` 继承，节点样式逐字段合并。未设置或无法识别的名称回退到 `default`。组件 `style` 中的同名 CSS 变量优先于主题在根元素上设置的变量。

| 字段 | 类型 | 用途 |
| --- | --- | --- |
| `base` | `MindmapThemeName` | 基础主题 |
| `background`、`color`、`accent`、`borderColor` | `string` | 画布背景、文字、交互强调色和面板边框，使用 CSS 颜色 |
| `fontFamily` | `string` | 节点字体列表 |
| `branchColors` | `readonly string[]` | 循环分配一级分支色，子节点继承，节点自身的 `color` 优先。排序保留色板位置，空数组沿用基础色板 |
| `branchWidth`、`lineWidth` | `number` | 一级和更深层连线宽度，单位 px |
| `lineDash` | `string` | 第二级及以下连线的 SVG `stroke-dasharray`，如 `'5 4'` 或 `'none'` |
| `root`、`branch`、`node` | `MindmapNodeTheme` | 中心主题、一级分支、其余节点的样式 |

`MindmapNodeTheme` 支持字符串 `background`、`color`（文字色）、`borderColor`、`boxShadow`，数字 `borderWidth`，以及数字或 CSS 字符串 `borderRadius`、`padding`、`fontSize`、`fontWeight`。数字长度使用 px。分支与子节点样式可引用 `var(--mindmap-color)`。

```ts
import type {Mindmap, MindmapTheme} from '@zui/mindmap';

const theme: MindmapTheme = {
    base: 'forest',
    branchColors: ['#217d70', '#7950ad', '#b64d26'],
    root: {fontSize: 18},
    branch: {borderWidth: 2},
    node: {padding: '4px 8px'},
};
export function applyTheme(map: Mindmap) {
    map.render({theme});
}
```

### types-replace-options

```json
{"name":"MindmapSearchOptions / MindmapReplaceOptions","summary":"限定搜索或替换的起始分支，以及替换一处或全部匹配。","keywords":["replaceText","openSearch","查找与替换","rootId","all"]}
```

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `rootId` | `string` | 当前视图中心主题 ID | 搜索和替换均可限定在指定节点及其后代中，包含折叠项。聚焦时不能越过聚焦分支 |
| `matchesOnly` | `boolean` | `false` | 仅用于搜索。临时只显示匹配节点及其祖先。清空关键词或关闭搜索时恢复，展开替换时暂停筛选 |
| `all` | `boolean` | `false` | 仅用于替换。默认只替换第一处，启用后替换全部可编辑匹配 |

原生实例和 Preact 组件 ref 均可调用 `map.replaceText('任务', '事项', {rootId: 'design', all: true})`。关键词忽略首尾空白和大小写，按字面匹配标题，替换值可以为空，`$1` 等字符保留原文。跳过只读节点。单个标题触发一次 `update`，多个标题触发一次 `batch`，整批共用一次拦截和一次撤销。

### types-import-options

```json
{"name":"MindmapImportOptions","summary":"将 Markdown 追加到指定节点，或明确替换整图。","keywords":["importMarkdown","openImportPreview","closeImportPreview","导入 Markdown","append","replace","parentId"]}
```

| 模式 | 选项 | 说明 |
| --- | --- | --- |
| `'append'` | `parentId: string` 必填 | 将顶层条目依次追加到指定节点，展开路径并选中首个新节点。不能越过聚焦范围 |
| `'replace'` | `title?: string` | 单个顶层条目成为中心主题，多个条目以 `title` 或默认中心主题包裹。聚焦分支或含只读节点时不可用 |

原生实例和 Preact 组件 ref 都可调用 `map.importMarkdown('# 计划\n- 发布', {mode: 'append', parentId: 'design'})`。解析沿用 Markdown 粘贴规则，生成新 ID，导入标题、层级和任务状态。空内容、只读、正在编辑标题、目标无效或被拦截时返回 `false`。导入成功后会清除任务筛选，两种模式都可一次撤销。打开已有数据且需清空历史时用 `setData`。

调用 `map.openImportPreview(file)` 或拖入 UTF-8 文件后，先在本地预览节点总数和层级。Markdown 默认追加到活动节点，未选中时追加到当前中心。明确切换到替换模式并确认后才会替换整图。多个顶层条目以不含扩展名的文件名作为中心主题。按 Esc 取消。

右上角功能菜单可导入 JSON 单根树，兼容旧版数据。允许替换时默认预览替换整图，确认后保留节点 ID。追加时将整棵树作为新分支并生成新 ID。「导出 → 数据（.json）」直接下载 `mindmap.json`，内容与 `getData()` 一致，始终覆盖整图，不包含主题和视口。

### types-markdown-options

```json
{"name":"MindmapMarkdownOptions","summary":"将整图、聚焦分支或指定节点复制或导出为 Markdown。","keywords":["copyAsMarkdown","exportMarkdown","MindmapExportPreviewOptions","Markdown","大纲","rootId","format"]}
```

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `rootId` | `string` | 当前视图中心主题 ID | 可指定隐藏节点，包含折叠的所有后代。无效 ID 导致 `RangeError` |
| `format` | `'list' \| 'heading'` | `'list'` | 使用嵌套列表或一至六级标题。超过六级或同级含任务时，该组及其后代使用列表 |

原生实例和 Preact 组件 ref 都可调用 `map.exportMarkdown({rootId: 'design', format: 'heading'})` 取得字符串。包含已确认的标题、层级和任务状态，特殊符号转义，手动换行以 `<br>` 表示。调用 `map.openExportPreview({type: 'markdown'})` 或在单个节点右键菜单选择「导出 Markdown」可以预览源码、切换格式、复制和下载 `.md` 文件。

在用户操作中调用 `await map.copyAsMarkdown({rootId: 'design'})` 直接复制，剪贴板写入不可用或被拒绝时 Promise 被拒绝。右键「复制为 Markdown」还可复制多个选中的分支，按树顺序去重。普通 Ctrl / ⌘ + C 仍使用原有分支复制。

右击「复制待办清单」只复制未完成任务和必要的上级标题，多选时按树顺序去重。已完成的上级只显示标题，折叠的待办也会复制。在用户操作中调用 `await map.copyTodoList('build')` 指定分支，省略 ID 时使用正在查看进度的分支、聚焦分支或整图。复制成功返回 `true`，未知 ID、未挂载或剪贴板写入失败时 Promise 被拒绝。

### types-png-options

```json
{"name":"MindmapPngOptions","summary":"导出或复制整图与指定分支，可临时展开全部，设置倍率、留白和背景色。","keywords":["exportPng","copyAsImage","rootId","expandAll","PNG","Blob","透明背景"]}
```

| 选项 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `rootId` | `string` | 当前视图的中心主题 ID | 以指定节点为中心单独排版，可指定隐藏节点。该节点展开，后代保留各自的折叠状态。未知 ID 会导致 Promise 以 `RangeError` 拒绝 |
| `expandAll` | `boolean` | `false` | 仅在图片中展开导出范围内的所有后代，忽略数据中的折叠和只读时的临时折叠，保留原图视角、折叠和历史 |
| `scale` | `number` | `2` | 有限正数，独立于页面上的缩放倍率。超大脑图会缩小以适应画布上限 |
| `padding` | `number` | `24` | 缩放前每边留白的像素数，须为非负有限值 |
| `background` | `string` | 主题背景色 | 具体的 CSS 颜色值，可用 `'transparent'` 导出透明背景。CSS 变量需先读取实际颜色 |

原生实例和 Preact 组件 ref 的 `exportPng()` 都返回 `image/png` 的 Blob。方法不触发下载、不结束编辑、不改变视口或历史。导出已确认的标题和当前展开的分支，忽略工具、选区和编辑框。自定义节点保留文字及常用标签样式，外部图片使用替代文字。组件尚未挂载、已销毁、画布没有尺寸、选项无效或图片生成失败时 Promise 被拒绝。

单个节点的右键菜单提供「复制为图片」和「导出 PNG」。后者打开该分支的预览。也可调用 `map.openExportPreview({rootId: 'design', expandAll: true})`，调整倍率、留白、背景和展开范围，点击预览图切换原始尺寸和完整图片。复制与下载使用当前预览的 PNG。按 Esc、调用 `closeExportPreview()`、替换数据或销毁实例会关闭预览。

在点击回调中可直接调用 `await map.copyAsImage({rootId: 'design'})` 复制指定分支。只读时也可用。需要页面有焦点且支持图片剪贴板写入，权限被拒绝或浏览器不支持时 Promise 被拒绝。普通复制分支的快捷键和数据格式保持不变。

workspace 中需要下载时可使用 [downloadFile](../core/ai.md#javascript-download-file)。

```ts
import {downloadFile} from '@zui/core';
import type {Mindmap} from '@zui/mindmap';

export async function downloadMap(map: Mindmap) {
    const image = await map.exportPng({background: 'transparent'});
    await downloadFile(image, 'mindmap.png');
}
```

### types-node

```json
{"name":"MindmapNodeInput / MindmapNode / MindmapSide / MindmapNodePatch / MindmapTaskState / MindmapTaskProgress","summary":"旧树兼容输入、可保存的新树和可编辑字段。"}
```

- 输入要求 `text: string`。`id?: string | number` 缺失时自动补，数字转字符串后校验全树唯一。`children?: readonly MindmapNodeInput[]` 按数组排序。`side?: MindmapSide` 仅一级分支生效，`MindmapSide` 为 `'left' | 'right'`，省略时优先数量较少的一侧，相等时从右侧开始。
- `MindmapTaskProgress` 为 `{done: number, total: number}`。统计全部后代任务，包括折叠和只读任务，排除分支自身与普通节点。无后代任务时两项为 0，隐藏进度不影响查询。
- `tags?: readonly MindmapTagInput[]` 可传标签名称或 `{name: string, color?: string}`。名称去除首尾空白且区分大小写，颜色用六位十六进制值。复用同名标签的颜色，首次出现时未指定颜色则自动选择。输出为 `MindmapTag[]`，每项都有名称和颜色。点击标签筛选，在节点详情或多选快捷操作中管理标签。
- `priority?: MindmapTaskPriority` 仅用于任务，取值为 `'high'`、`'medium'`、`'low'`。缺省不显示旗帜，点击旗帜可筛选。支持快捷工具栏、右键菜单和详情侧栏修改，任务完成后保留，转回普通节点时清除。
- 可选 `taskState?: MindmapTaskState`，取值为 `'todo'` 或 `'done'`，省略为普通节点。脑图和大纲共用状态。可点击任务框或在右键菜单中切换。
- `bookmarked?: boolean` 为真时在节点旁显示书签。右键添加或移除，也可用 `map.updateNode(id, {bookmarked: true})` 添加，用 `undefined` 清除。随 JSON 保存，支持撤销与重做。
- `note?: string` 保存多行纯文本备注。右键添加，悬停图标预览，点击编辑或只读查看。调用 `map.updateNode(id, {note: '评审记录'})` 修改，传 `undefined` 移除。随 JSON 保存并支持撤销重做。
- `link?: string` 绑定单个 HTTP 或 HTTPS 网址，必须是完整地址且不含账号密码。使用 `map.updateNode(id, {link: 'https://example.com/'})` 设置，传 `undefined` 移除。右键编辑或在选中的单个节点上粘贴网址。只读时可在新标签页打开。
- 悬停引用或反向引用图标可预览目标或来源的标题、路径、任务状态和备注摘要。最多显示两项，点击图标可跳转或查看列表。悬停时脑图从来源向可见目标画临时虚线箭头，列表高亮相关行。预览不改变选区、视角或文档。
- 通过快捷键或菜单删除时，仅在会导致引用失效时请求确认。提示列出保留下来的来源及其目标，点击可取消删除并跳转到来源。多选时排除同时删除的来源，保留子节点时排除其子树。实例方法 `removeNode()`、`removeNodes()` 不弹窗，继续由 `beforeChange` 拦截。
- `references?: string[]` 按顺序保存同图目标 ID，载入时数字 ID 转为字符串。用 `map.updateNode('test', {references: ['sort', 'filter']})` 替换引用列表，传 `undefined` 清除。更新时拒绝自引用、重复或新增的未知目标。复制分支时内部引用自动指向副本，外部引用不变。目标删除后保留原 ID，来源显示警告。点击警告或打开「功能菜单 → 失效引用」可定位来源、原位替换目标或单条移除。全图计数包括折叠、聚焦和筛选隐藏的来源。只读时仅可查看和定位。替换和移除均可撤销。
- 可选 `caption: string`、`className: string`、`readonly: boolean`、`collapsed: boolean`、`color: string`、`data: Record<string, unknown>` 和可序列化业务字段。只读与折叠默认关闭。显式颜色优先，子级默认继承分支颜色。一级分支的默认颜色在排序时保持不变，重新载入时按输入顺序分配。需要持久保留颜色时设置 `color`。
- 兼容旧 `subSide`、`collapesed`、`index` 和 `{h, s, l, a?}`、`{r, g, b, a?}` 数字颜色对象。旧树同级索引完整有效时稳定排序。两种拼写共存时优先 `collapesed`。忽略 `type`、`parent`、`count`、`ui`、`changed`、`deletions` 等旧运行字段。
- 导出 `MindmapNode` 要求字符串 `id` 和 `text`，可选 `children: MindmapNode[]`，方向统一用 `side`，折叠统一用 `collapsed`，颜色仅存 CSS 字符串。旧树中与父级相同的后代颜色视为继承。
- `MindmapNodePatch` 支持 `text`、`tags`、`taskState`、`priority`、`bookmarked`、`caption`、`note`、`link`、`references`、`className`、`color`、`readonly`、`data` 和业务字段的部分更新。避免使用保留结构字段。只读节点保护自身与直接子项列表，移动同时检查节点和两端父级，删除检查整棵子树。

原生实例和 Preact ref 均可调用 `map.setTaskState(['filter', 'alert'], 'done')` 批量完成或 `map.setTaskState('alert', null)` 转回普通节点。多选只处理选中的节点，跳过只读节点，父子同时选中时分别更新。单节点触发一次 `update`，多节点触发一次 `batch`，整批可一次撤销。

### types-change

```json
{"name":"MindmapChange / MindmapPosition","summary":"可拦截的新增、更新、移除、移动和折叠变更。"}
```

`MindmapPosition` 包含 `parentId: string`、`index?: number`（移除源节点后的目标列表零基索引，默认末尾）、`side?: MindmapSide`（仅根下）。每种 `MindmapChange` 均有 `id: string` 和 `type` 判别字段。

| type | 其余字段 |
| --- | --- |
| `add`、`remove` | `parentId: string`、`index: number`、`node: MindmapNode` |
| `replace` | Markdown 替换整图。替换前的树 `previous: MindmapNode`、替换后的树 `node: MindmapNode`，`id` 为新根 ID。撤销时交换两棵树 |
| `addMany`、`removeMany` | `parentId: string`、起始位置 `index: number`、有序分支快照 `nodes: MindmapNode[]`，`id` 为首个顶层节点 ID |
| `update` | `previous: MindmapNodePatch`、`patch: MindmapNodePatch` |
| `move` | `from: MindmapPosition`、`to: MindmapPosition` |
| `batch` | `changes: MindmapBranchChange[]` 记录整批的 `add`、`update`、`move` 或 `remove`。各项含 `id` 和相应单节点字段，原索引与目标索引分别基于整批操作前后的树，外层 `id` 为首项 ID |
| `toggle` | `collapsed: boolean` |
| `toggleMany` | 层级操作的 `id` 指向当前中心。`toggles: MindmapToggle[]` 按树序记录持久化的 `{id: string, collapsed: boolean}` |

批量移动、删除和剪切移入只触发一次 `batch`，一次拦截、提交和撤销。只剩一个独立分支时使用对应单节点事件。批量复制后粘贴使用 `addMany`，自动选中全部副本。

右击至少有两条非空行的标题可按行拆分，忽略空白行和行首尾空白。第一行保留原节点 ID、字段和子树，后续行插在同级下方或追加到原有子项末尾。一次 `batch` 包含原节点的 `update` 和每个新节点的 `add`。拆成子节点时自动展开，撤销恢复折叠。

多选后右击「合并节点」按画布从上到下的顺序用换行符拼接标题。首项保留 ID、方向、样式和业务字段，其余节点的附加字段不并入首项，各子树按原序追加。一次 `batch` 首项是标题的 `update`，随后是被合并节点自身的 `remove` 和直接子节点的 `move`。撤销恢复节点、字段、折叠和原选区。

插入父节点触发一次 `batch`，首项 `add` 只含新父节点自身，随后按树序记录原选区各项的 `move`。保留原分支 ID 和折叠状态。菜单和快捷键会选中新父节点并编辑标题，提交改名单独记录。

单选有子项的分支时，菜单的「删除并保留子节点」触发一次 `batch`。首项 `remove` 只含父节点自身，随后逐项 `move`。默认选中第一个提升的子节点。对叶节点调用 `removeNode(id, {keepChildren: true})` 仍为单次 `remove`。Delete、Backspace 和 `removeNodes` 始终删除整条分支。

中心主题菜单的「自动平衡左右分支」按需执行。只读的一级分支保持原位。每轮比较单个或两个分支换边后的高度差，只接受能缩小差距的调整。单个分支换边触发 `move`，多个触发一次 `batch`，各项 `from` 和 `to` 仅方向不同。没有调整时不触发变更事件，也不写入历史。

脑图的「…」菜单和列表的「显示层级」按钮提供第 1 至 3 层、全部展开和全部折叠。任务筛选期间隐藏层级操作。一次操作只计算一次树变更，逐项通知 `onToggle`，可保存的变化只拦截、提交和撤销一次。只读节点仅改变临时状态，整批被拒绝时也不改变临时状态。

新增和移入折叠分支会同时展开目标，只提交一条结构变更。标题改名为独立的 `update`。可持久化的折叠依次调用 `beforeChange`、`onToggle`、`onChange`。只读展开的 `temporary` 为 `true`，导出不受影响。被拒绝或未改变时没有提交通知。

每个实例记录最近 100 步成功的数据写入。撤销和重做沿用 `beforeChange` 和 `onChange`，通过 `history?: 'undo' | 'redo'` 区分来源。`type` 指实际操作，例如撤销删除为 `add`。拒绝时保留历史，成功的新写入清空重做记录。成功的 `setData`、新增含只读节点的分支或将节点设为只读会清空历史。全图只读期间保留历史，临时折叠、选择和视口变化不记录。删除提示中的撤销按钮仅短暂显示。

在任务上通过界面新增同级节点时（包括 Enter 续建和 Shift + Enter 向前插入），新节点以 `taskState: 'todo'` 创建，不继承完成状态或业务字段。新建子节点和在根上按 Enter 默认创建普通节点。

通过界面新增同级或子节点并首次命名时，`add` 和 `update` 仍分别通知，合并为一步撤销，重做直接恢复最终标题。Esc 取消未填写的占位节点时，通过 `history: 'undo'` 的 `remove` 恢复原来的选择、折叠与历史。两次写入间有其他数据变更时，不合并也不自动移除。调用 `addNode` 后再改名仍是两步。

## recipes

### recipes-migrate

```json
{"name":"迁移旧版树并保存","summary":"在标准 npm 构建中导入 ZUI 1 的树，读取规范化快照，再切换只读浏览。"}
```

npm 示例使用已导出 `Mindmap` 的 `zui` 和 `zui/css`，由支持 CSS 导入的打包器处理。

```ts
import 'zui/css';
import {Mindmap, type MindmapNode} from 'zui';

const host = document.createElement('div');
host.style.height = '400px';
document.body.append(host);
const map = new Mindmap(host, {
    data: {text: '计划', children: [{
        id: 7, text: '后续迭代', subSide: 'right', collapesed: true,
        children: [{text: '日历视图'}],
    }]},
    showToggleButton: true,
    $onInited() {
        const saved: MindmapNode = map.getData()!;
        console.log(JSON.stringify(saved));
        map.render({readonly: true});
        map.toggleNode('7', false);
        map.setData(saved);
    },
});
// 页面离开时执行 map.destroy() 和 host.remove()。
```

## constraints

- 传入 JSON 兼容的单根树。旧 `exportJSON()` 字符串需先解析，`exportArray()` 丢失方向，需自行重建树。重复 ID、环、共享节点和非法结构会抛出含路径的异常，载入失败保留原图。
- 仅渲染展开路径，未做视口虚拟化。宿主高度要可测量，业务内容高度变化由 ResizeObserver 处理。全量导出会拷贝整棵树，避免在每帧调用。
- 单击选择，再次单击编辑标题。已有节点和插入的父节点按 Enter 提交。新建同级或子节点时，Enter 保存并续建同级，Tab 保存并续建子节点，Ctrl / ⌘ + Enter 或失焦保存并结束。停用或改绑对应的 Enter 或 Tab 会关闭该键的连续录入。Esc 放弃草稿，首次编辑的标题仍为默认值或空白时同时取消新增。清除选择后用 Tab 离开画布。快捷键限于焦点所在的脑图，输入法合成期间保留原生行为。
- 编辑标题时，Shift + Enter 在光标处换行，提交后保留 `text` 中的换行符。此操作也适用于连续录入或 `hotkeys: false`。输入时只调整编辑框，提交后再更新节点和连线。
- 同级插入提示只在可见节点间显示。只读画布、只读父节点、多选、编辑、拖动或搜索时隐藏，插入仍受 `beforeChange` 控制。
- Ctrl / ⌘ + 单击增减选择，Shift + 单击在脑图中连选同一父节点下同侧的节点，在大纲中连选可见行（含首尾，跳过折叠的后代）。右击选区或点击工具栏的「已选 N 项」打开批量操作菜单。同级节点能整组拖动排序，同侧兄弟节点能用 Alt + 方向键移动。不同父节点的分支可以一起拖到新父节点上。
- Shift + 拖动画布空白处可框选与矩形相交的可见节点，同时按住 Ctrl / ⌘ 可追加。拖动中实时预览，松手后选区变化才触发一次 `onSelect`。Esc 或窗口失焦取消预览。只读或 `draggable: false` 时也可框选，不改变数据或视角。
- 画布获得焦点时，Ctrl / ⌘ + C、X 通过原生剪贴事件复制或剪切选区，单选目标后按 Ctrl / ⌘ + V 追加到子项末尾。复制在实例内保留分支快照，粘贴生成新 ID。剪切只标记分支，Esc 取消，粘贴成功后保留 ID。只读脑图允许复制。复制分支时系统剪贴板只承载 Tab 缩进的标题和匹配标记，业务字段留在实例中。设置 `hotkeys: false` 关闭画布剪贴快捷键，输入控件始终使用原生剪贴行为。
- 在「添加引用」或「管理引用」中开启「多选」，跨搜索词保留勾选，按确认时的勾选顺序追加，整批产生一次可撤销的 `update`。已有目标、自身和失效目标不在候选列表中。反向引用与失效引用替换保持单选。
- 在脑图中单选可编辑节点，拖动箭头手柄到目标即可追加一条引用，单击手柄打开引用窗口。拖动预览不改树结构，支持 Esc 取消和边缘平移，忽略自身及已有目标。只读、筛选、编辑标题或关闭拖拽时隐藏手柄。
- 在同一脑图复制单个或多个节点后，右击单个可编辑节点选择「粘贴为引用」。按选区顺序追加明确选中的节点 ID，跳过自身、已有目标和已删除的节点。仅使用本图内的复制记录，剪切、载入新图或没有新目标时隐藏入口。整批是一次可撤销的 `update`。
- 右击「粘贴为同级节点」或按 Ctrl / ⌘ + Shift + V 将整批分支插入所选节点之后，一级分支沿用目标存储的方向。要求父节点可写且位于当前视图。中心主题、聚焦分支根和多选时不可用。剪切时按移除原分支后的位置插入，不能以剪切中的分支或后代为目标。
- 菜单的快捷键提示跟随 `hotkeys`。`hotkeys: false` 保留鼠标菜单。通过菜单粘贴或按同级粘贴快捷键时读取系统剪贴板，若权限不足则尝试使用当前实例保留的分支。更换数据或目标后忽略迟到的读取结果。
- 「移动到…」打开 `.mindmap-move-to`，按标题或连续路径筛选，忽略大小写，可用空格或 `/` 分隔。包含当前视图的折叠子项，排除只读目标、选区自身及其后代和位置不变的目标。↑ / ↓ 选择，Enter 或单击确认，Esc 取消。确认后按树序追加到目标末尾，自动展开路径并保留选区。只读祖先临时展开，移动和展开可一次撤销。
- 粘贴和导入 Markdown 时，列表项开头的 `[ ]`、`[x]` 或 `[X]` 转换为 `taskState`。标记后需空白或行尾。普通文本、标题、代码块和转义的方括号保持原意。导入预览显示只读复选框。复制为 Markdown 和导出时使用 `- [ ] 标题` 或 `- [x] 标题`。
- 粘贴外部大纲时，每个非空行生成一个节点。自动识别 Markdown 一至六级 `#` 标题、`-`、`+`、`*` 和 `1.`、`1)` 列表，标记后需空白。标题按级别嵌套，其余行在当前标题下按空格和 Tab 缩进排列，Tab 按四列对齐。整段包裹在 md 或 markdown 围栏内时会去掉外层围栏。支持粘贴到子级或同级，在编辑器内保留原文。
- 粘贴单个顶层节点使用 `add`，多个使用 `addMany`，统一拦截和撤销。默认选中第一个新节点。粘贴到根下时按左右分支数量自动分配方向。
- 搜索框 `.mindmap-search` 中，多个匹配节点按树中顺序分批显示标题和上级路径。用 ↑ / ↓ 预览，点击结果直接定位。Enter 和 Shift + Enter 循环切换结果，Esc 关闭。可见匹配节点用 `data-match="other"` 标记，当前项为 `data-match="current"`。搜索定位临时展开当前路径，清空关键词或关闭后恢复，支持只读模式，不写入历史或触发 `onChange`、`onToggle`。
- 单选分支时，勾选「仅在该分支」可限定搜索范围。切换查找与替换时保留范围，取消勾选或关闭搜索即可解除。只读时支持分支搜索，隐藏替换入口。展开替换后按可编辑的匹配位置计数，在替换框按 Enter 只改当前一处。
- `map.openSearch('任务', {rootId: 'design', matchesOnly: true})` 同时限定搜索分支和筛选可见节点。脑图、列表和缩略图都保留路径，未命中时仅显示当前视图的中心主题。点击结果会结束筛选并定位。
- `map.openSearch('')` 在普通查找下按树序列出当前范围内的书签，保留原视角。↑ / ↓ 预览，Enter 或点击定位。也可用 `map.goToSearchResult(0)` 跳到第一项。只读时允许导航。
- 聚焦时临时展开分支根，子项沿用原方向，`nodeRender` 的 `depth` 从当前根的 0 开始。缩略图和搜索仅覆盖当前分支，编辑、撤销和 `getData()` 仍使用完整数据。进入和退出聚焦支持只读模式，不写入历史或触发 `onChange`、`onToggle`。聚焦根不能通过界面移动、删除、剪切或折叠。
- 列表顶部的「筛选列表」在当前分支及已有筛选范围内查找标题和备注，保留结果路径。输入、↑ / ↓ 浏览和 Esc 清除不改变脑图、选择或编辑历史。Enter 或点击定位时临时展开折叠的上级。
- 滚动列表使当前选中行离开可见区域时，顶部显示带方向的「回到选中项」。点击仅滚动列表并恢复列表焦点，多选、画布位置和编辑历史保持不变。
- 大纲跨层级选区只对最外层分支执行复制、删除和移动，保留各自子树。Alt + ↑ / ↓ 以上边界或下边界的同级节点为目标，Alt + ← / → 按第一条分支统一调整层级。整组移动只需撤销一次。
- 大纲中拖动行首 `.mindmap-outline-grip` 手柄，上下选择顺序、左右调整层级。插入线按目标层级缩进，高亮目标父节点。支持多选，父子同时选中时仅移动最外层分支。可以从行首手柄拖到脑图节点，也可以从脑图拖到列表行。跨视图时，中间接收子节点，上下边缘在同级前后插入，按住 Alt / Option 拖动可复制。松手只提交一次，按 Esc、窗口失焦或在无效位置松手取消并恢复原滚动位置。
- 拖动 `.mindmap-add` 只在原节点的直接子项中预览插入位置。双侧布局的根节点可左右换边，折叠节点临时展开。按 Esc 或在画布外松手取消，预览和取消不写入历史。有效松手时才发起一次 `add`，通过 `beforeChange` 后进入标题编辑。
- 拖到同级空白处可预览排序，一级分支可以跨中心换边。拖到非中心节点的上、下四分之一区域，可跨分支插入其前后，按目标父节点权限判断。中间区域追加为子项。虚线标出新位置，其他分支随连线让位，系统开启减少动态效果时直接显示目标位置。松手后才提交变更，预览和取消均不触发 `onChange`。
- 通过拖拽移动或复制分支时，`.mindmap-drop-hint` 随指针显示目标路径、移入或上下插入方式。不可放置时显示原因，松手或取消后移除。该提示不参与文档和图片导出。
- 拖到脑图或列表中可编辑的折叠节点中间停留 500 毫秒，临时展开一层，支持逐层深入。拖出列表时收起列表内临时展开的路径。移出分支或取消后恢复折叠，预览不触发 `onToggle`。放入分支时仅保存通往新父节点的展开路径，与本次操作一起撤销。
- Alt / Option + 拖动复制一个或多个可移动分支，拖动中按下或松开该键可切换复制和移动。加号表示复制，放下后选中新分支。保留业务字段、折叠状态和树顺序，为全部副本生成新 ID，不读写剪贴板。单次触发 `add` 或 `addMany`，一次撤销。含只读节点的分支不支持拖动复制。
- 平移、缩放和选择均不触发 `onChange`。移除宿主前销毁实例或卸载 Preact 子树。

## references

- [官网用法与迁移示例](<https://github.com/easysoft/zui/blob/main/lib/mindmap/docs/index.md>)
- [元数据和公开入口](<https://github.com/easysoft/zui/blob/main/lib/mindmap/package.json>)
- [原生类](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/vanilla/index.ts>)
- [Preact 组件](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/component/mindmap.tsx>)
- [PNG 导出](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/component/png.ts>)
- [Markdown 与缩进大纲](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/markdown.ts>)
- [导出预览](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/component/export-preview.tsx>)
- [公开类型](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/types.ts>)
- [布局密度和间距](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/layout.ts>)
- [内置主题和样式解析](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/theme.ts>)
- [导入和命令](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/model.ts>)
- [键盘动作](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/component/keyboard.ts>)
- [样式](<https://github.com/easysoft/zui/blob/main/lib/mindmap/src/style/mindmap.css>)
