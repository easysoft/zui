---
category: lib/data
---

# 脑图

Mindmap 支持直接在脑图上编辑，也可以从右上角打开列表浮层，按层级整理节点。脑图和列表共用选区、折叠状态和撤销记录。

## 基础用法

给容器设置明确的高度。单击「任务看板」选中节点，再次单击改名。点击「后续迭代」旁的 `+1` 展开子项，点击加号添加子节点。切换主题或间距会保留编辑内容。点击「导出 PNG」预览并下载图片，或用「导出数据」保存快照，之后点「载入快照」恢复。

::: tabs

== 示例

<Example>
  <div class="flex items-center flex-wrap gap-2 mb-2">
    <button type="button" class="btn primary" @click="saveMap">导出数据</button>
    <button type="button" class="btn" aria-haspopup="dialog" :disabled="readonly" @click="importMap">导入 Markdown</button>
    <button type="button" class="btn" aria-haspopup="dialog" @click="previewMap('png')">导出 PNG</button>
    <button type="button" class="btn" aria-haspopup="dialog" @click="previewMap('markdown')">导出 Markdown</button>
    <button type="button" class="btn" :disabled="!saved" @click="loadMap">载入快照</button>
    <select aria-label="脑图主题" :value="theme" @change="setTheme">
      <option value="default">默认主题</option>
      <option value="ink">水墨</option>
      <option value="forest">森林</option>
      <option value="candy">糖果</option>
      <option value="midnight">午夜</option>
    </select>
    <select aria-label="布局方向" v-model="layout" @change="setLayout">
      <option value="both">双侧布局</option>
      <option value="left">向左布局</option>
      <option value="right">向右布局</option>
    </select>
    <label>布局密度
      <select v-model="density" @change="setDensity">
        <option value="compact">紧凑</option>
        <option value="medium">中等</option>
        <option value="spacious">宽松</option>
      </select>
    </label>
    <label class="flex items-center gap-1"><input type="checkbox" :checked="readonly" @change="setReadonly">只读</label>
    <label class="flex items-center gap-1"><input type="checkbox" :checked="autoFit" @change="setAutoFit">持续适应画布</label>
  </div>
  <ZUI id="projectMap" use="mindmap" className="border rounded" :style="{height: '420px'}" :options="mapOptions" :beforeCreate="resetDemo" />
  <details v-if="saved" class="mt-2">
    <summary>查看导出数据</summary>
    <pre id="projectSnapshot" style="max-height: 240px; overflow: auto">{{ JSON.stringify(saved, null, 4) }}</pre>
  </details>
</Example>

== HTML

```html
<button type="button" id="saveMap">导出数据</button>
<button type="button" id="importMap" aria-haspopup="dialog">导入 Markdown</button>
<button type="button" id="previewMap" aria-haspopup="dialog">导出 PNG</button>
<button type="button" id="previewMarkdown" aria-haspopup="dialog">导出 Markdown</button>
<button type="button" id="loadMap" disabled>载入快照</button>
<select id="mapTheme" aria-label="脑图主题">
    <option value="default">默认主题</option>
    <option value="ink">水墨</option>
    <option value="forest">森林</option>
    <option value="candy">糖果</option>
    <option value="midnight">午夜</option>
</select>
<select id="mapLayout" aria-label="布局方向">
    <option value="both">双侧布局</option>
    <option value="left">向左布局</option>
    <option value="right">向右布局</option>
</select>
<label>布局密度
    <select id="mapDensity">
        <option value="compact">紧凑</option>
        <option value="medium" selected>中等</option>
        <option value="spacious">宽松</option>
    </select>
</label>
<label><input type="checkbox" id="readonlyMap">只读</label>
<label><input type="checkbox" id="autoFitMap">持续适应画布</label>
<div id="projectMap" style="height: 420px"></div>
<details id="mapDetails" hidden>
    <summary>查看导出数据</summary>
    <pre id="projectSnapshot" style="max-height: 240px; overflow: auto"></pre>
</details>
```

== JS

```js
const data = {
    id: 'project', text: '新项目开发',
    children: [
        {id: 'design', text: '产品设计', side: 'left', children: [
            {id: 'board', text: '任务看板'},
            {id: 'detail', text: '任务详情页'},
        ]},
        {id: 'build', text: '功能开发', side: 'right', children: [
            {id: 'filter', text: '负责人筛选', taskState: 'done'},
            {id: 'alert', text: '消息提醒', taskState: 'todo'},
        ]},
        {id: 'backlog', text: '后续迭代', side: 'right', collapsed: true, children: [
            {id: 'calendar', text: '日历视图'},
        ]},
    ],
}
const autoFit = document.querySelector('#autoFitMap');
const map = new zui.Mindmap('#projectMap', {
    data, showToggleButton: true, minimap: true,
    onAutoFitChange(enabled) {
        autoFit.checked = enabled;
    },
    onLayoutChange(value) {
        document.querySelector('#mapLayout').value = value;
    },
    onThemeChange(value) {
        document.querySelector('#mapTheme').value = value;
    },
    $onInited() {
        this.fit();
    },
});
let saved;
const load = document.querySelector('#loadMap');
document.querySelector('#saveMap').onclick = () => {
    saved = map.getData();
    if (saved) {
        load.disabled = false;
        document.querySelector('#mapDetails').hidden = false;
        document.querySelector('#projectSnapshot').textContent = JSON.stringify(saved, null, 4);
    }
};
const importButton = document.querySelector('#importMap');
importButton.onclick = () => map.openImportPreview();
document.querySelector('#previewMap').onclick = () => map.openExportPreview();
document.querySelector('#previewMarkdown').onclick = () => map.openExportPreview({type: 'markdown'});
load.onclick = () => {
    map.setData(saved);
    map.fit();
};
document.querySelector('#mapTheme').onchange = event => {
    map.render({theme: event.target.value});
};
document.querySelector('#mapLayout').onchange = event => {
    map.render({layout: event.target.value});
};
document.querySelector('#mapDensity').onchange = event => {
    map.render({density: event.target.value});
};
document.querySelector('#readonlyMap').onchange = event => {
    importButton.disabled = event.target.checked;
    map.render({readonly: event.target.checked});
};
autoFit.onchange = () => map.setAutoFit(autoFit.checked);
```

:::

组件在创建时读取 `data`，之后独立维护编辑结果。`map.render({readonly: true})` 更新选项时保留这棵树。打开另一张脑图请调用 `map.setData(tree)`。需要在初次渲染后立即调用实例方法时使用 `$onInited`。离开页面时调用 `map.destroy()`，并移除页面自行添加的事件处理器。

## 右上角工具栏

点击工具栏左侧的「列表」打开[列表浮层](#列表浮层)，再次点击收起。

点击放大镜或按 Ctrl / ⌘ + F，在工具栏下方打开搜索框。可编辑时，点击搜索框左侧的箭头展开替换选项。按 Esc 关闭搜索并回到当前视图。

点击全屏按钮左侧的「撤销」或「重做」，回退或恢复一步编辑。没有对应记录、正在编辑标题或整图只读时，按钮不可用。

点击全屏按钮放大当前脑图，再次点击或按 Esc 退出。浏览器不支持或不允许原生全屏时，脑图会铺满当前页面的可视区域。切换全屏会保留选区、缩放和编辑历史。

点击最右侧的菜单按钮向下打开功能菜单。悬停或点击分类可打开子菜单，也可以用 ↑ / ↓ 选择、→ 进入、← 返回。

| 分类 | 操作 |
| --- | --- |
| 布局 | 「双侧自动」按一级分支原有方向排列。「左侧」和「右侧」临时把分支放在同一侧 |
| 主题 | 选择默认主题、水墨、森林、糖果或午夜。当前使用的内置主题带有勾选标记 |
| 显示设置 | 选择紧凑、中等或宽松布局，单独开关布局动画和持续适应画布。这些设置不计入编辑历史 |
| 复制 | 复制当前脑图或聚焦分支的图片、Markdown，或复制待办清单。没有待办时清单项不可用 |
| 导入 | 选择 Markdown 或 JSON 文件，在预览中确认导入。只读时隐藏此入口 |
| 导出 | 预览并下载 PNG、Markdown，或直接下载完整脑图的 JSON 数据 |
| 快捷键 | 分组查看当前快捷键。改键后显示实际按键，只读时隐藏编辑操作 |

### 保存和恢复 JSON 数据

选择「导出 → 数据（.json）」下载 `mindmap.json`。文件内容与 `getData()` 一致，包含完整节点树、ID、折叠状态、任务和业务字段。聚焦、筛选和切换布局都不会缩小保存范围。主题、缩放和编辑历史不写入文件。

选择「导入 → 数据（.json）」或拖入 UTF-8 编码的单根脑图文件。组件会先校验数据并显示预览，按 Esc 可取消。支持 ZUI 1 的旧版树形数据。

- **替换整图**会保留文件中的节点 ID，点击「确认替换」后生效。聚焦分支或图中有只读节点时只能追加。
- **追加到节点**会将整棵树作为一个新分支插入，并生成新 ID，以便重复使用同一份数据。

## 导出 PNG

点击「导出 PNG」预览当前脑图。要分享单个分支，右击「产品设计」并选择「导出 PNG」。在预览中调整倍率、四周留白和背景，勾选「展开全部节点」可以把折叠的内容也放进图片。下方显示成图的实际像素尺寸。点击图片查看原始尺寸，再次点击恢复全图。

「复制为图片」和「下载 PNG」使用预览中的同一张图片。按 Esc 或调用 `map.closeExportPreview()` 关闭预览。预览使用浏览器原生模态对话框，打开时会按失焦规则结束标题编辑。可传入初始选项，例如 `map.openExportPreview({rootId: 'design', expandAll: true})`。

### 直接导出

`await map.exportPng()` 直接返回 MIME 类型为 `image/png` 的 `Blob`，可用于下载或上传。

默认导出当前展开的全部节点，包括画布视口外的节点。聚焦时默认只导出当前分支。图片保留主题、连线、标题和副标题，不包含缩略图、工具栏、选中框或编辑器。调用方法不会调整视角或结束编辑，正在编辑的标题使用上次确认的内容。

传入 `rootId` 指定图片的中心主题。效果与聚焦这个节点后导出一致，节点本身会展开，后代默认保留各自的折叠状态。隐藏的节点也可以通过 ID 导出，无效 ID 会导致 Promise 以 `RangeError` 拒绝。

```js
const image = await map.exportPng({
    rootId: 'design',
    expandAll: true,
    scale: 2,
    padding: 24,
    background: 'transparent',
});
await zui.downloadFile(image, 'mindmap.png');
```

| 选项 | 默认值 | 说明 |
| --- | --- | --- |
| `rootId` | 当前视图的中心主题 | 要导出的节点 ID，传入字符串 |
| `expandAll` | `false` | 设为 `true` 时，仅在图片中展开导出范围内的全部后代。保留画布上的折叠状态和撤销记录，只读时同样有效 |
| `scale` | `2` | 正数，指定每个布局像素对应的图片像素数，独立于画布缩放。超大脑图会自动降低倍率以保留完整布局 |
| `padding` | `24` | 缩放前四周的留白，单位为像素，可设为 `0` |
| `background` | 当前主题背景色 | 传入具体的 CSS 颜色值，如 `'#f5f7fa'` 或 `'transparent'`。使用 CSS 变量时请先读取实际颜色 |

请在组件已挂载、画布有尺寸时调用。参数无效或浏览器无法生成图片时，Promise 会被拒绝。自定义节点保留文字和常用标签样式，外部图片使用替代文字。

### 复制为图片

右击任意节点，选择「复制为图片」，即可在支持图片的应用中粘贴该分支。只读时也能复制。Ctrl / ⌘ + C 仍然复制可编辑的分支和文本大纲。

在按钮点击等用户操作中直接调用 `await map.copyAsImage({background: 'transparent'})`，参数与 `exportPng` 相同。使用 HTTPS 或本机调试地址，并保持页面有焦点。浏览器不支持图片剪贴板或拒绝写入时，Promise 会被拒绝，可改用「导出 PNG」。

## 导入 Markdown

选中要追加内容的节点，点击「导入 Markdown」或拖入一个 UTF-8 编码的 `.md` / `.markdown` 文件。脑图和大纲都支持导入。文件只在浏览器中读取。预览列出层级、任务状态和节点总数，确认前可按 Esc 取消。

- 默认**追加到节点**。多选时追加到活动节点，未选择时追加到当前中心主题。导入后选中第一个新节点。
- 要**替换整图**，请在预览中明确选择并点击「确认替换」。只有一个顶层条目时，它就是中心主题。多个顶层条目会放在以文件名命名的中心主题下。聚焦分支或图中含有只读节点时不提供此操作。

导入与粘贴 Markdown 共用解析规则。标题与列表形成层级，标题内的 `<br>` 还原为换行。导入会生成新 ID，保留标题、层级和[任务状态](#markdown-任务列表)。两种操作都可一次撤销，撤销后可继续撤销之前的编辑。

```js
// 在按钮点击事件中打开文件选择器。已有 File 时可直接传入。
map.openImportPreview();

// 已有 Markdown 字符串时，可以跳过预览直接写入。
const source = '# 版本计划\n- [x] 确定范围\n- [ ] 发布';
map.importMarkdown(source, {mode: 'append', parentId: 'design'});
```

导入成功后会清除已有的任务筛选。需要只看未完成项时，可再次调用 `map.setTaskFilter('todo')`。

直接替换整图时使用 `map.importMarkdown(source, {mode: 'replace', title: '版本规划'})`。`title` 仅用于多个顶层条目，省略时使用「中心主题」。只读、目标不可编辑、内容为空或被 `beforeChange` 拦截时返回 `false`。

### Markdown 任务列表

把下面的内容粘贴到选中的节点，或保存为 `.md` 文件导入。脑图会识别三项任务，其中一项已完成。「发布说明」保留为普通节点。

```markdown
# 版本发布
- [x] 需求确认
- [ ] 功能开发
  - [ ] 联调测试
- 发布说明
```

`[ ]` 表示未完成，`[x]` 和 `[X]` 表示已完成。标记应紧跟在列表符号之后，与标题之间留一个空格。无序和有序列表都支持。普通文本、标题和代码块里的标记保留原文。要在列表中按字面保留 `[x]`，可以写成 `- \[x\] 示例`。

## 复制为 Markdown

右击节点，选择「复制为 Markdown」，即可把分支粘贴到文档或聊天窗口。多选时按原树顺序复制，选区中已经包含父节点的子项不会重复。只读时也可用。

复制结果是嵌套的无序列表，包含折叠的后代。输出标题、层级及任务状态，省略节点 ID、样式、副标题及业务数据。标题中的换行写为 `<br>`，粘回脑图时恢复为同一节点内的换行。

在按钮点击等用户操作中调用 `await map.copyAsMarkdown({rootId: 'design'})` 可直接复制指定分支。省略 `rootId` 时复制当前聚焦分支或整图。页面需要焦点和剪贴板写入权限。普通 Ctrl / ⌘ + C 仍然复制可编辑的分支和 Tab 缩进大纲。

## 复制待办清单

右击「功能开发」，选择「复制待办清单」。初始示例中「负责人筛选」已完成，粘贴到 Markdown 文档后只会看到以下内容。

```markdown
- 功能开发
  - [ ] 消息提醒
```

选中的分支和折叠的子节点都会参与查找。未完成任务保留复选框，普通或已完成的上级只保留必要的分组标题。多选时按原树顺序去重，只读时也可复制。没有待办时菜单隐藏此项。

在按钮点击等用户操作中调用 `await map.copyTodoList('build')` 可复制指定分支。省略 ID 时，优先使用点击进度后正在查看的分支，其次是聚焦分支或整图。成功返回 `true`，没有待办时返回 `false` 并保留原剪贴板内容。节点不存在、组件未挂载或剪贴板写入失败时，Promise 被拒绝。

## 导出 Markdown

点击「导出 Markdown」可查看整图的源码。聚焦后只导出当前分支。也可以右击某个节点，选择「导出 Markdown」，将它作为文档的根。预览中的「列表」和「标题」可随时切换，复制和下载 `.md` 文件使用同一份内容，包含折叠的后代。

调用 `map.exportMarkdown()` 可直接取得字符串。默认使用嵌套列表。`format: 'heading'` 从一级标题开始，超过六级后用嵌套列表保留层级。同级中有任务时，该组及其下级改用列表，以保留勾选状态和原有层级。其他分支仍可使用标题。需要还原完整节点数据时请使用 `getData()`。

```js
const source = map.exportMarkdown({rootId: 'design', format: 'heading'});
map.openExportPreview({type: 'markdown', rootId: 'design', format: 'heading'});
```

`copyAsMarkdown` 和 `exportMarkdown` 接受相同选项。指定不存在的 `rootId` 时，前者返回被拒绝的 Promise，后者抛出 `RangeError`。

## 列表浮层

点击右上角的「列表」，在脑图右侧打开可滚动的大纲。再次点击「列表」收起浮层。浮层不挤压画布。在列表中选择节点时，脑图会平移到能看清该节点的位置，已在可见区域的节点保持原位。适应画布、缩放到选区和搜索定位都会优先使用列表左侧的空间。启用持续适应后，开关列表或调整宽度会自动重新适应。

拖动列表左边缘调整宽度，松手后在当前浏览器记住设置。再次打开列表或刷新页面时沿用上次的宽度。拖动中按 Esc 取消，双击左边缘恢复默认宽度。也可以聚焦左边缘后按 ← / → 微调，按 Enter 恢复默认宽度。

- 在列表顶部输入关键词，可筛选当前范围内的标题和备注，包括折叠的后代。每条结果带有上级路径。用 ↑ / ↓ 选择，按 Enter 或点击结果定位。按 Esc 或点清除可回到原来的列表位置，输入时脑图保持不动。
- 向下滚动列表，顶部会显示首个可见节点的上级路径。点击路径中的任一级即可回到该行并选中节点。聚焦分支时，路径从聚焦节点开始。
- 选中行滚出列表或被顶部路径完全遮住时，点击筛选框右侧的「回到选中项」返回。箭头指向选中行所在方向，多选时返回最后选中的一行，保留整个选区和脑图视角。
- 鼠标悬停在列表行或脑图节点上时，另一侧会高亮对应节点。移开鼠标后高亮消失，选区、画布位置和列表滚动位置保持不变。
- 大纲按树中的顺序逐行排列，缩进表示层级。↑ / ↓ 选择上一行或下一行。← 折叠当前分支，已折叠时回到父节点。→ 展开分支，已展开时进入第一个子节点。
- 脑图和列表都支持多选、添加和编辑节点、粘贴 Markdown、搜索、聚焦分支和右键菜单。大纲中用 Alt / Option + ↑ / ↓ 调整同级顺序，用 Alt / Option + ← / → 减少或增加缩进。
- 按住 Shift 单击另一行或按 Shift + ↑ / ↓，按可见顺序跨层级连选。反向移动可以缩小选区。折叠的子项不占选中行数，复制、移动或删除父项时仍随分支一起处理。
- 拖动选中行的手柄可整组移动。用 Alt / Option + ↑ 或 ↓ 分别按第一条或最后一条分支的位置上移、下移。← 或 → 配合 Alt / Option，以第一条分支为准统一调整层级。父子同时选中只处理最外层分支。
- 悬停或选中一行，拖动行首手柄。上下移动选择插入位置，左右移动调整缩进。插入线标出新位置，目标父节点会高亮。松手后按一次撤销即可还原。
- 可以把脑图节点拖到列表，也可以把列表行首手柄拖到脑图。拖到目标中间成为子节点，拖到上、下边缘插入同级。高亮和插入线会跟随落点，按住 Alt / Option 拖动可复制分支。松手后按一次撤销即可还原。
- 移动或复制分支时，指针旁会显示操作方式和目标路径。拖到自己的后代、只读目标或原位置时，提示会说明无法放置的原因。按 Esc 或松手即可关闭提示。
- 从脑图或列表拖到折叠行中间，停留半秒即可展开，再拖入子项可逐层深入。移出分支或取消拖动会恢复折叠。放入子项后，一次撤销即可还原位置和展开状态。
- 拖到列表上下边缘可自动滚动。按 Esc、窗口失焦或在无效位置松手会取消拖动并恢复滚动位置。框选、缩放和缩略图在脑图中使用。大纲中导出 PNG 仍生成图形脑图。

在列表里选中「产品设计」，按 ↓ 移到「任务看板」，脑图同步选中该节点。再次单击列表行可修改标题。键盘操作跟随当前焦点。列表获得焦点时按 Esc 可收起浮层，正在编辑、搜索或筛选时会优先退出当前操作。开关列表时按失焦规则提交正在编辑的标题，开关操作本身不计入撤销历史。

设置 `view: 'outline'` 可在初始化时打开列表。设置 `toolbar: false` 会隐藏列表按钮和工具栏，仍可调用实例方法控制列表。

```js
map.setView('outline'); // 打开列表
const current = map.getView(); // 'outline'
map.setView('map'); // 收起列表
```

## 布局方向

默认的 `layout: 'both'` 按一级分支的 `side` 分列左右。调用 `map.render({layout: 'right'})` 让所有分支从根节点向右展开，改成 `'left'` 则向左展开。Preact 直接更新 `layout` 属性。

单侧布局按 `children` 的顺序从上到下排列。切换布局保留数据、选区和撤销记录。单侧排序后切回双侧，一级分支仍回到各自原来的一侧。自定义节点可用 `context.side` 读取当前显示方向。自动平衡左右分支仅在双侧布局下可用。

切换方向、调整间距、展开或折叠分支时，节点和连线同步过渡。用 `map.render({animation: false})` 关闭过渡，拖动时仍可预览落点。系统启用「减少动态效果」时自动跳过动画。

选中「功能开发」，再切换布局方向或密度。组件会平移画布，让该节点留在屏幕原位，保留当前缩放倍率。多选时以活动节点为准，收起选中项所在分支时改用最近的可见上级。没有选中节点时，切换到单侧会将整图水平居中，窄画布会优先让根节点留在视野中。

## 持续适应画布

创建时传入 `autoFit: true`，或调用 `map.setAutoFit(true)` 立即适应画布。编辑节点、展开折叠、切换布局或改变容器尺寸时，组件会重新计算位置和倍率，让可见内容避开缩略图和工具栏。此时优先显示整图，搜索定位期间暂时显示当前结果。

手动平移、拖动缩略图或调整倍率会退出持续适应，保留调整后的视角。用 `onAutoFitChange` 同步外部开关，调用 `map.isAutoFit()` 查询当前状态。只想适应一次时使用 `map.fit()`、左下角「…」菜单中的「适应画布」或 Shift + 1。

选中一个或多个节点，按 Shift + 2 或在左下角「…」菜单选择「缩放到选区」，让所选节点一起居中显示。缩放范围只计算选中的节点，未选中的后代不计入。视角发生变化时会退出持续适应，选区保持不变。

## 布局密度

用 `density` 调整节点间距，默认使用中等布局。切换时调用 `map.render({density: 'compact'})`，Preact 直接更新 `density` 属性。切换保留当前缩放、选区和撤销记录。

| 布局 | 父子水平间距 | 相邻子树垂直间距 | 二级及更深节点内边距 |
| --- | --- | --- | --- |
| `compact` 紧凑 | 36px | 6px | 3px 6px |
| `medium` 中等 | 60px | 8px | 5px 9px |
| `spacious` 宽松 | 68px | 14px | 7px 10px |

可以单独覆盖一个方向。例如 `{density: 'compact', hSpace: 48}` 会将水平间距调至 48px，垂直间距仍为 6px。将 `hSpace` 或 `vSpace` 设为 `undefined` 可恢复跟随当前档位。主题中指定的 `node.padding` 优先于预设内边距。

## 主题

创建时用 `theme: 'forest'` 指定主题。切换时调用 `map.render({theme: 'midnight'})`，Preact 直接更新 `theme` 属性。切换会同步更新缩略图和工具栏，保留选区、缩放和撤销记录。主题属于视图配置，`getData()` 只导出节点数据。

| 名称 | 风格 |
| --- | --- |
| `default` 默认 | 跟随页面的 ZUI 明暗配色，使用彩色分支 |
| `ink` 水墨 | 米白底、宋体、细线和带下划线的一级分支 |
| `forest` 森林 | 浅绿底、圆角分支和白色胶囊节点 |
| `candy` 糖果 | 粉色底、彩色粗线和带立体阴影的一级分支 |
| `midnight` 午夜 | 深蓝底、亮色分支和细虚线 |

传入配置对象可以只修改一部分样式。例如，沿用森林主题的节点形状，换成暖色系并加粗一级连线。

```js
map.render({
    theme: {
        base: 'forest',
        background: '#fff8ee',
        color: '#512d20',
        accent: '#b64314',
        branchColors: ['#ce5729', '#b78524', '#aa5268'],
        branchWidth: 4,
        root: {fontSize: 18},
        branch: {borderWidth: 2},
        node: {padding: '4px 8px'},
    },
});
```

每次传入的 `theme` 都从指定的 `base` 开始，按字段覆盖。省略 `base` 或名称无法识别时使用 `default`。用 `map.render({theme: 'default'})` 恢复默认外观。

| 配置项 | 含义 |
| --- | --- |
| `background`、`color`、`accent`、`borderColor` | 画布背景、文字、交互强调色和浮动面板边框，均为 CSS 颜色 |
| `fontFamily` | 节点字体，使用 CSS 字体列表 |
| `branchColors` | 一级分支循环使用的颜色数组。子节点继承所在分支的颜色，节点数据中的 `color` 优先。空数组沿用基础主题的色板 |
| `branchWidth`、`lineWidth` | 一级和更深层连线的宽度，单位为像素 |
| `lineDash` | 第二级及以下连线的 SVG 虚线间隔，如 `'5 4'`，设为 `'none'` 使用实线 |
| `root`、`branch`、`node` | 分别设置中心主题、一级分支和其余节点的样式。每组都可以单独覆盖下述字段 |

节点样式支持背景色 `background`、文字颜色 `color`、边框颜色 `borderColor`、边框宽度 `borderWidth`、圆角 `borderRadius`、内边距 `padding`、字号 `fontSize`、字重 `fontWeight` 和阴影 `boxShadow`。长度用数字表示像素，圆角、内边距和字号也接受 CSS 字符串。分支和子节点样式中可用 `var(--mindmap-color)` 引用当前分支色。

## 节点标签

在「节点详情」里选择「管理标签」，可搜索已有标签，也可输入新名称、选择颜色后回车创建。多选后可直接点击快捷工具栏的标签按钮。半选表示只有部分可编辑节点带有该标签，单击可补齐，点击已选标签旁的 × 可批量移除。点击标签列表右侧的编辑图标，同步修改整张脑图中的同名标签。

点击脑图、列表或侧栏中的标签即可筛选，再次点击或关闭左下角的筛选条可清除。筛选保留匹配节点和上级路径，临时展开折叠分支。标签与任务状态取交集，所有条件须由同一节点满足。关闭最后一个筛选条件后恢复原选区和视角。

```js
map.setTag(['filter', 'alert'], {name: '验收', color: '#0d9488'});
map.setTagFilter('验收');
map.updateTag('验收', {name: '待验收', color: '#2563eb'});
map.setTagFilter(null);
map.setTag('alert', '待验收', false);
```

标签名称会去除首尾空白，区分大小写。可直接传名称或 `{name, color}`，颜色为六位十六进制色值。同名标签复用已有颜色，JSON 按 `{name, color}` 保存。批量增删跳过只读节点。统一改名和改色遇到只读节点时整体拒绝，禁止把两个已有标签改为同名。

## 任务节点

在上面的示例中，点击「消息提醒」前的复选框即可完成任务。打开列表后，勾选结果保持同步。右击普通节点可选择「设为任务」，右击任务可将其转回普通节点。

选中一个或多个节点后，按 Ctrl / ⌘ + Enter 将其中的普通节点设为任务。如果选中的都是任务，则完成未完成项。全部已完成时再次按下，可改回未完成。编辑标题时，这组按键仍然保存并结束编辑。

```js
map.setTaskState('alert', 'todo');
map.setTaskState(['filter', 'alert'], 'done');
map.setTaskState('alert', null); // 转回普通节点
```

选中任务后按 Enter，在下方新建未完成任务。输入标题后继续按 Enter 可逐条录入，按 Esc 取消最后一个空占位。Shift + Enter 在选中任务上方插入未完成任务。Tab 添加的子节点仍是普通节点。

多选和快捷键只修改选中的可编辑节点，不自动勾选后代。单个变化触发一次 `update`，多个变化触发一次 `batch`，都可以一次撤销。只读任务仍会显示状态。

### 分支进度

「功能开发」旁的 `1/2` 表示两项任务中已完成一项。勾选「消息提醒」后，它和中心节点的进度会一起更新。进度按全部后代任务统计，包括已折叠和只读的任务。分支自身的勾选状态只计入上级，普通节点不计入分母。

点击 `1/2` 或右击「功能开发」选择「查看未完成任务」，即可单独查看「消息提醒」。首条可编辑的待办会自动选中，按 Ctrl / ⌘ + Enter 即可完成。只读模式也可查看，已全部完成的分支只显示统计。

可以继续点击下级分支的进度。按 Esc 或点击筛选计数旁的 × 逐层返回，恢复先前的选区和视角。在筛选菜单可通过「全部节点」或「清除全部筛选」一次退出所有筛选。查看待办不会改变折叠状态、保存数据或默认导出范围。

脑图、大纲和 PNG 默认显示进度。没有后代任务时自动隐藏。可设置 `showTaskProgress: false` 隐藏所有进度，仍可调用 `map.getTaskProgress()` 获取统计。

### 批量完成与重开

右击「功能开发」，选择「完成分支待办（1）」，可一次完成该分支下的「消息提醒」。此时右击选择「重开分支任务（2）」，会将「负责人筛选」和「消息提醒」都改为未完成。点击提示中的「撤销」可恢复操作前的状态。

括号内的数字是将要修改的任务数。操作包含折叠和筛选隐藏的后代任务，跳过分支自身、普通节点和只读任务。只读模式、多选或没有可修改任务时，隐藏相应菜单项。

### 任务优先级

选中任务后，在快捷工具栏点击旗帜，或在右键菜单、节点详情里设置优先级。高、中、低分别显示红、橙、蓝色旗帜。未设置时不显示旗帜。多选可批量设置，跳过普通节点和只读任务。优先级不改变顺序，完成任务时保留，转回普通节点时清除。

点击旗帜可按对应优先级筛选，再次点击取消。也可从「筛选任务」选择优先级，其中「未设置」只显示没有优先级的任务。可同时筛选标签和任务状态，关闭某一项时保留其他条件。筛选中新增待办会带上当前的标签和优先级。

```js
map.setTaskPriority(['filter', 'alert'], 'high');
map.setPriorityFilter('high');
map.setTaskFilter('todo');
map.setPriorityFilter(null); // 只取消优先级筛选
map.setTaskPriority('alert', null); // 清除该任务的优先级
```

### 任务筛选

有任务时，工具栏会出现「筛选任务」。选择「未完成」或「已完成」后，脑图和大纲只保留符合条件的任务及其上级。折叠的路径会临时展开。勾选任务后，列表和计数立即更新。即使没有匹配项，也可以点击筛选计数旁的 × 或在画布上按 Esc 返回。

```js
map.setTaskFilter('todo');
map.getTaskFilter(); // 'todo'
map.setTaskFilter('done');
map.setTaskFilter('all'); // 清除任务状态筛选，保留标签和优先级筛选
```

筛选「未完成」时，点击计数旁的 ↑ / ↓ 或在画布按 Ctrl / ⌘ + ↑ / ↓，可按大纲顺序循环查看当前范围的待办。跳过分组标题和已完成项，保留只读待办。切换时只改变选中项，不会勾选任务。

筛选「未完成」时，勾选单项会按大纲顺序选中下一项，跳过只读任务。到末尾后从头继续，全部处理完后清空选择。每按一次 Ctrl / ⌘ + Enter 完成一项，长按不会连续勾选。多选、搜索和调用 `setTaskState` 时不会自动跳转。

筛选「未完成」时，选中节点按 Enter 在下方添加同级待办，Shift + Enter 在上方插入。选中当前根节点或没有选中节点时，Enter 在当前根节点下追加待办。可连续录入，也可以从右键菜单添加。按 Esc 取消空占位，再按 Esc 返回。退出筛选后，原有折叠和隐藏节点的顺序保持不变。

右击筛选中的单个节点，选择「在原图中查看」，可退出全部筛选和分支聚焦，保留目标选中状态。脑图按原来的缩放比例将节点移到画布中央，大纲滚动到对应行。只临时展开定位路径，不修改保存数据或撤销记录。按 Esc 则按原有规则逐层返回，恢复先前的选区。

筛选范围是当前聚焦分支或整图。可继续修改标题、勾选任务、撤销和重做。查找与替换仅作用于可见节点。需要拖拽、删除或调整层级时，先清除筛选。进度、保存、复制和导出保留完整分支。筛选本身不写入编辑历史。

## 编辑和浏览

在脑图或列表中按 `?` 可打开快捷键面板，也可从右上角「功能菜单 → 快捷键」进入。按 Esc 关闭并返回原视图。编辑标题或输入搜索词时，`?` 仍会正常输入。

设置 `hotkeys: {showShortcuts: 'F1'}` 可以改键，设为 `{showShortcuts: false}` 可只保留菜单入口。设置 `hotkeys: false` 会同时隐藏该入口。

| 操作 | 结果 |
| --- | --- |
| 单击节点，再次单击 | 选中后进入编辑，原有标题全选。选中后直接打字会从首个字符开始输入 |
| Ctrl / ⌘ + 单击 | 将节点加入选区或移出选区，可跨分支选择 |
| Shift + 拖动空白处 | 框选与矩形相交的可见节点。再按住 Ctrl / ⌘ 可追加到已有选区。按 Esc 取消框选 |
| Shift + 单击、Shift + ↑ / ↓ | 脑图中连选同一父节点下、同一侧的节点。大纲中可跨层级连选可见行。可以反向缩小选区 |
| 右击节点、Shift + F10 或菜单键 | 打开节点菜单。用 ↑ / ↓ 选择，Enter 执行，Esc 返回原节点 |
| 右击「移动到…」 | 按标题或路径搜索新父节点。用 ↑ / ↓ 选择，Enter 确认，也可直接单击结果。Esc 取消 |
| 右击中心主题，选择「自动平衡左右分支」 | 根据当前可见高度调整一级分支的左右位置，保留分支顺序和折叠状态 |
| 编辑已有标题 | Enter 或失焦提交，Esc 放弃修改 |
| 编辑标题时按 Shift + Enter | 在光标处换行。连续录入时也可以在同一节点中输入多行 |
| 右击多行标题，选择「拆分为同级节点」或「拆分为子节点」 | 第一条非空行留在原节点，其余行依次插到下方或追加到子节点末尾。忽略空白行和行首尾空白 |
| 连选同级，右击「合并节点」 | 按从上到下的顺序合并标题，每个标题另起一行。各节点的子树按原顺序接到第一项下方 |
| 新建同级或子节点时 | Enter 保存并继续添加同级，Tab 保存并添加子节点。Ctrl / ⌘ + Enter 或失焦保存并结束。标题仍为默认值或已清空时，Esc 取消这次新增 |
| ↑ / ↓、← / → | 在同侧同级节点或父子节点间移动选择 |
| Ctrl / ⌘ + ↑ / ↓ | 筛选未完成任务时，切换到上一条或下一条待办 |
| Alt + ↑ / ↓ | 将选中分支在同侧同级中上移或下移一位 |
| Alt + ← / → | 朝中心移动提升一级，排在原父节点之后。向外移动成为上一个同级节点的最后一个子项 |
| Alt + Enter | 聚焦选中的分支，按 Esc 返回全图 |
| Alt / Option + Shift + ← / → | 后退到上一个视角或前进到下一个视角 |
| Enter、Tab 或 Insert | 单选时 Enter 新增同级，根上新增一级分支。Tab 或 Insert 新增子项 |
| 选中节点后按 Shift + Enter | 在它上方插入同级节点并编辑，可继续录入。右键也可选「在上方插入同级节点」。中心主题和当前聚焦的分支根没有同级 |
| Shift + Tab | 为一个节点或同侧连续的兄弟节点插入共同父节点，随即编辑新标题 |
| 悬停或选中节点，点击外侧的加号 | 在末尾添加子节点并编辑标题。折叠分支会自动展开，根节点会向分支较少的一侧添加 |
| 拖动节点外侧的加号 | 在该节点的子项中选择插入位置，松手后编辑标题。双侧布局下，拖动中心主题的加号还可选择左右方向 |
| 在同侧相邻的两个同级节点之间悬停 | 点击出现的加号或横线，在两者之间插入节点并编辑标题。可以继续用 Enter 和 Tab 连续录入 |
| Delete 或 Backspace | 删除选中节点及其子树，优先选中相邻同级。可点击删除提示中的「撤销」恢复分支 |
| 右击「删除并保留子节点」 | 仅删除当前节点，子节点按原顺序补到它的位置，选中第一个子节点 |
| Ctrl / ⌘ + Z | 撤销上一步编辑 |
| Ctrl / ⌘ + Shift + Z 或 Ctrl + Y | 重做 |
| Ctrl / ⌘ + F | 搜索节点标题和备注。↑ / ↓ 预览列表中的匹配项，Enter 查看下一个，Shift + Enter 查看上一个，Ctrl / ⌘ + Enter 定位并选中，Esc 返回搜索前的位置 |
| Ctrl / ⌘ + C、X、V | 复制或剪切所选分支，单选目标节点后粘贴到子项末尾。按 Esc 取消待粘贴的剪切 |
| Ctrl / ⌘ + Shift + V | 将分支或缩进大纲插到所选节点的下方，与它同级。也可右击选择「粘贴为同级节点」 |
| + 或 - | 切换单选的非根分支的展开状态 |
| Esc | 取消拖动、取消编辑或清除选择。清除选择后按 Tab 可离开画布 |
| 拖动节点 | 拖到目标节点上缘或下缘，插在它之前或之后。拖到中间，追加为子项。拖到空白处可同级排序，一级分支跨过中心可换边 |
| 拖到折叠节点中间停留半秒 | 临时展开，可逐层深入。移出分支或按 Esc 恢复折叠。放入分支后，按一次撤销可同时恢复位置和折叠状态 |
| Alt / Option + 拖动节点 | 复制整条分支或选中的多条分支。拖动中按住该键显示加号，松开该键切回移动。按 Esc 取消 |
| 拖住节点停在画布边缘 | 自动平移，越靠近边缘移动越快。移回中间或移出画布即停，按 Esc 取消拖动并恢复原视角 |
| 「…」菜单中的「显示缩略图」或「隐藏缩略图」 | 显示或隐藏缩放工具栏上方的缩略图 |
| 拖动空白处或缩略图 | 平移画布。按空格、Ctrl+1 或选择「…」中的「居中」回到中心 |
| 触控板双指滑动 | 按滑动方向水平、垂直或斜向平移画布，保留惯性滚动 |
| Shift + 1 或「…」菜单中的「适应画布」 | 按当前展开的内容缩放并居中，避开缩略图和工具栏 |
| Shift + 2 或「…」菜单中的「缩放到选区」 | 将所选节点一起缩放并居中 |
| 脑图的「…」菜单或列表的「显示层级」按钮 | 展开到第 1、2、3 层，或全部展开、全部折叠。任务筛选期间隐藏这些操作 |
| Ctrl+=、Ctrl+-、Ctrl+0 | 放大、缩小、恢复 100%。浏览器占用快捷键时可使用工具栏 |
| Ctrl 或 ⌘ + 鼠标滚轮 | 以指针所在位置为中心缩放，普通滚轮仍可滚动页面 |

脑图根据横向位移、细小的像素位移和连续滚动来识别触控板手势。部分高精度鼠标也可能产生类似事件。需要让页面接收这些滚动时，设置 `trackpadPan: false`，按键缩放仍由 `wheelZoom` 单独控制。

标题编辑框初始大小与节点一致。输入较长的标题时，编辑框向分支外侧延伸，中心主题向两侧延伸。达到宽度上限后自动换行，靠近画布边缘时会调整位置。按 Shift + Enter 手动换行时，编辑框会随内容增高，换行符保存在节点的 `text` 中。输入过程中其他节点和连线保持原位，提交后分支平滑移到新位置。系统开启「减少动态效果」时直接显示最终布局。

选中「需求分析」按 Enter，输入「范围」后再按 Enter，输入「计划」后按 Tab，输入「排期」后按 Ctrl / ⌘ + Enter。「范围」和「计划」会成为同级分支，「排期」是「计划」的子节点。

快捷键限于当前获得焦点的画布。按钮、链接和输入法选词保留原生按键行为。连续录入仅使用仍绑定到新增同级和新增子项的 Enter 和 Tab。按 Esc 清除选择后，可用 Tab 或 Shift + Tab 离开画布。用 `hotkeys: {addChild: 'Insert', insertParent: false, deleteNode: false}` 可释放这两个快捷键并禁用快捷键删除。

选中「任务看板」，按住 Shift 单击「任务详情页」，再按 Shift + Tab 或右击选择「插入父节点」。输入「页面设计」并回车，这两项就归到新父节点下。原分支保留顺序、ID 和折叠状态。按 Esc 取消改名会保留新父节点。

右击「页面设计」选择「删除并保留子节点」，两项就会回到「产品设计」下。删除一级分支时，子节点继承该分支的左右方向。折叠中的子节点也会保留，撤销时恢复原来的折叠状态。

要跨分支移动，可选中一项或多项，右击「移动到…」并搜索「日历视图」。同名节点可用父级路径区分，例如输入「后续迭代 / 日历视图」。确认后，选中分支按树序追加到目标的子项末尾，画布展开这条路径并显示移动结果。撤销一次即可恢复原位置和折叠状态。聚焦时只能选择当前分支内的目标。

左右两侧高度相差较大时，可右击「新项目开发」选择「自动平衡左右分支」。组件会计入可见子树的高度和垂直间距，折叠的分支只占一个节点的高度。只读的一级分支固定在原侧。一次撤销即可恢复所有换边的分支。后续编辑仍保留手动安排的位置。

选中节点后，可在快捷工具栏设置任务、编辑备注和链接、建立引用或切换书签。在列表中选中节点时，快捷工具栏显示在浮层底部。多选时可以批量设置任务、复制和移动分支。点击「…」打开完整的节点菜单。编辑和拖动时工具栏自动隐藏。设置 `nodeToolbar: false` 可单独关闭快捷工具栏。

点击快捷工具栏的「节点详情」或从右键菜单打开右侧栏。切换选中节点时，侧栏会跟随更新。点击图钉固定侧栏，清空选择后也会保留。大画布为侧栏预留空间，小画布上以浮层显示。

可直接修改标题、任务状态、备注和网页地址。输入框失焦或按 Ctrl / ⌘ + Enter 保存，Esc 取消当前字段的输入。点击引用或反向引用可跳转到相应节点。只读时可查看详情和跳转。

右击「后续迭代」可以直接展开、聚焦或编辑这个分支。菜单只列出当前节点允许的操作，右侧提示会随快捷键设置更新。画布空白处和输入框仍使用浏览器菜单。设置 `contextmenu: false` 可关闭节点菜单。通过菜单粘贴或按同级粘贴快捷键时，浏览器可能会请求读取剪贴板的权限。若无法读取，组件会尝试使用本图中最近复制或剪切的分支。

按住 Ctrl 或 ⌘，依次单击「产品设计」和「功能开发」。右击其中任意一个，或点击工具栏上的「已选 2 项」，可以一起复制、剪切或删除。普通单击回到单选，点击空白处清空选择。

将「产品设计」旁的加号拖到「任务看板」与「任务详情页」之间。两个分支会让开，虚线框和连线标出新节点的位置。拖动折叠节点的加号时，子项会临时展开。按 Esc 或在画布外松手可取消创建，恢复原来的折叠状态。

同级分支可以整组拖动排序，同侧的同级分支也可以用 Alt + 方向键一起移动。来自不同父节点的分支也能整组插到另一节点前后。虚线框和虚线连接标出新位置，实线仍连接原父节点。松手时按树中的顺序移入，父子同时选中时只处理最外层分支。整批操作只需撤销一次。若有分支禁止移动或删除，相应操作对整批无效。

按住 Alt（macOS 上为 Option）拖动时，原分支保留在图中。看到加号后先松开鼠标，即可在预览位置创建副本并选中。副本及其所有后代使用新 ID，保留业务字段和折叠状态，剪贴板内容不变。含只读节点的分支无法拖动复制。

例如，选中右侧的「后续迭代」，按 Alt + → 可将它移入「功能开发」，按 Alt + ← 可再提升一级。左侧分支的方向相反。移入折叠节点会自动展开，按一次撤销即可恢复位置和折叠状态。

在同一张脑图里复制粘贴会保留折叠的子项、颜色设置和业务字段，并生成新的节点 ID。粘贴到其他应用时可得到用 Tab 缩进的标题大纲。剪切后，原分支以虚线标记，粘贴成功时才移动，ID 保持不变。不能剪切中心主题，也不能把分支移到自身或其后代之下。只读脑图可以复制。设置 `hotkeys: false` 可关闭画布的剪贴操作。

复制下方大纲，在示例里单选「产品设计」后按 Ctrl / ⌘ + Shift + V，两个新分支会插在「产品设计」与「需求分析」之间，都在中心主题左侧。按 Ctrl / ⌘ + V 则会追加到「产品设计」的子项末尾。中心主题、当前聚焦的分支根以及父节点只读的节点都无法粘贴同级。可通过 `hotkeys.pasteSibling` 改键或禁用同级粘贴快捷键。

纯文本大纲的每个非空行生成一个节点，归入前面最近且缩进更少的节点下。支持空格和 Tab，Tab 按四列对齐。粘贴后选中第一个新节点，按一次撤销即可移除整批内容。

```text
界面设计
    原型设计
    交互设计
技术开发
    前端开发
    后端开发
```

**粘贴 Markdown**

选中节点后粘贴下面的 Markdown，会新增「新项目开发」分支，「产品设计」和「功能开发」是它的子节点。粘贴为同级节点时也会识别层级。在标题编辑框中粘贴仍然插入原文。

```markdown
# 新项目开发
## 产品设计
- 原型设计
  1. 线框图
  2. 高保真
- 交互设计
## 功能开发
- 前端开发
- 后端开发
```

支持一至六级 `#` 标题、`-`、`+`、`*` 列表以及 `1.`、`1)` 编号。标记和标题之间需要空白，列表按缩进嵌套，标题跳级时直接归入上一个较浅的标题。粘贴内容只作为文本处理。

**节点备注**

右击节点选择「添加备注」。Enter 换行，Ctrl / ⌘ + Enter 保存，Esc 放弃本次编辑。保存后将鼠标移到备注图标上即可预览，点击图标能编辑或移除备注。只读时仍可查看、复制全文。

备注使用多行纯文本，随 JSON 保存，支持撤销和重做。可通过 `map.updateNode(id, {note: '需要复核'})` 设置，传入 `{note: undefined}` 清除。要让说明一直显示在标题下方，可使用 `caption`。

**外部链接**

单选可编辑节点，粘贴一个完整的 HTTP 或 HTTPS 地址即可绑定或替换链接。也可右击选择「添加链接」或「编辑链接」。点击节点旁的链接图标会在新标签页打开网页。地址不能包含账号和密码。链接随 JSON 保存，支持撤销、重做和只读打开。

标题编辑框内粘贴网址仍会插入文本。粘贴多行大纲、粘贴为同级节点或复制脑图内的分支时，仍按原来的方式创建节点。

**节点引用**

右击「回归测试」选择「添加引用」，搜索「拖拽排序」，点击匹配项或按 Enter 建立引用。可用 ↑ / ↓ 选择，同名节点通过上级路径区分。在「管理引用」里继续搜索可以添加更多目标，点击目标旁的 × 可以移除引用。

要同时引用多个节点，在引用窗口点击「多选」。可更换关键词继续勾选，已选数量显示在底部。用 ↑ / ↓ 移动、Enter 勾选或取消，点击「添加引用」或按 Ctrl / ⌘ + Enter 按勾选顺序一次添加。关闭窗口放弃未确认的选择，保存后一次撤销可恢复原有引用。

在脑图中单选一个可编辑节点，拖动外侧上方的箭头手柄到另一个节点。虚线跟随指针，目标高亮后松开即可建立引用。按 Esc 或松到空白处取消。单击手柄也能打开引用选择窗口。拖动「＋」仍然用于创建子节点。

也可以选中「拖拽排序」和「消息提醒」，按 Ctrl / ⌘ + C 或右击「复制」。单选「回归测试」，右击「粘贴为引用」，它就会同时引用这两个节点。再次粘贴时会跳过已有的引用、自身和已删除的节点。没有可添加的引用时隐藏该菜单项。

「粘贴为引用」只使用当前脑图最近复制的选区，包含明确选中的子节点，无需读取系统剪贴板。剪切不会提供引用。一次撤销即可移除本次新增的全部引用。

悬停引用图标可以查看目标的标题、上级路径、任务状态和备注摘要。反向引用图标也能预览来源。脑图用带箭头的虚线连接当前可见的相关节点，箭头始终由来源指向目标。列表会高亮相关行。悬停不会展开折叠的分支。一次最多预览两项，其余会显示数量，移开鼠标即可收起。

点击引用图标可直接跳转到单个目标，有多个目标时先从列表选择。跳转会临时展开折叠路径，需要时退出聚焦或任务筛选。点击「视角后退」回到来源。只读时同样可以跳转。

引用按 ID 关联，修改标题或移动节点后仍然有效。复制分支时，同时复制的节点会引用彼此的副本。引用随 JSON 保存，添加、替换和移除均可撤销。

**删除前查看影响**

按 Delete、Backspace 或通过菜单删除节点时，如果有其他节点引用将被删除的内容，窗口会列出将失效的引用数量和「来源 → 目标」。点击一行可取消删除并定位到来源。直接按 Esc 或点击「取消」会保留原选区。

多选时只统计来自删除范围以外的引用。「删除并保留子节点」只检查被移除的父节点。没有引用受影响时直接删除。实例方法 `removeNode()` 和 `removeNodes()` 仍同步执行，不打开确认窗口。

**修复失效引用**

删除目标后，来源节点的引用图标会变成警告标记。悬停时可看到失效目标的 ID。点击标记后，用「重新选择」搜索新目标，或点「×」移除该条引用。替换会保留原有顺序。撤销删除也能恢复原来的连接。

右上角「功能菜单」在存在失效引用时显示「失效引用」及总数。打开后可以逐条处理全图中的失效引用，点击来源标题可定位到原节点。只读时仍可查看和定位。

**反向引用**

建立引用后，「拖拽排序」旁的回箭头和数字表示有多少个节点引用了它。点击数字或右击选择「被引用 1 次」可查看来源及上级路径。输入标题筛选来源，点击一项或按 Enter 跳转，点击「视角后退」返回。只读时也可使用。

来源包含全图中被折叠、聚焦或筛选隐藏的节点。移动节点、移除引用或撤销后，列表和计数随之更新。JSON 只需保存来源节点的 `references`。

**节点书签**

右击节点选择「添加书签」，标题旁会出现书签图标。打开搜索框，留空即可按树中顺序浏览书签及其路径。点击书签可直接定位，也可按 ↑ / ↓ 预览，再按 Enter 跳转。按 Esc 取消预览，跳转后可用「视角后退」返回。

右击已标记的节点可移除书签。书签随脑图 JSON 保存，支持撤销和重做。只读时可以查看和跳转。聚焦分支、限定搜索范围或筛选任务时，只列出范围内的书签。

**查找与替换**

搜索框下方列出匹配的标题和上级路径，便于区分同名节点。按 ↑ / ↓ 预览，只有一个标题匹配时显示完整路径。点击任一结果或在搜索框中按 Ctrl / ⌘ + Enter，可关闭搜索并留在选中的节点上。定位只临时展开沿途的折叠分支，不改变保存的数据。

搜索也会查找备注，结果中会高亮显示命中的原文片段。点击这类结果或按 Ctrl / ⌘ + Enter 会定位节点、打开备注并选中首处匹配。标题和备注同时命中时只列一次。展开替换后仅查找可编辑的标题。

搜索按树中顺序匹配，忽略大小写。试着搜索「日历」，画布会临时展开「后续迭代」并定位到「日历视图」。所有可见结果都会高亮，当前结果加粗标记。清空关键词、按 Esc 或点击关闭按钮会恢复原视角和折叠状态。搜索也适用于只读脑图，不修改数据或撤销记录。要保留浏览器的查找快捷键，可设置 `hotkeys: {search: false}`，再用自己的按钮调用 `map.openSearch()`。

单选「产品设计」，按 Ctrl / ⌘ + F 搜索「任务」。勾选「仅在『产品设计』分支」后，只显示该分支里的「任务看板」和「任务详情页」。搜索范围包含折叠的后代，取消勾选即可恢复当前视图的全部结果。分支内搜索也适用于只读模式。

勾选「仅显示匹配节点」，脑图、列表和缩略图会一起隐藏无关分支，保留每个结果到中心主题的路径。没有匹配时只显示中心主题。清空关键词或按 Esc 恢复原图，点击结果则在原图中定位。筛选期间暂停拖拽和层级调整，展开替换时暂停筛选。也可调用 `map.openSearch('任务', {rootId: 'design', matchesOnly: true})`。

点击搜索框左侧的箭头，输入「事项」，保留上面的分支限定并选择「全部替换」。其他分支不受影响。点击提示里的「撤销」即可整批恢复。展开或收起替换时都会保留搜索范围。

展开替换后，计数按可编辑的匹配位置计算，在「替换为」中按 Enter 只改当前一处。关键词按字面查找，替换值留空会删除匹配文字。只修改标题，跳过只读节点，保留折叠状态。聚焦时操作范围限于当前分支。

```js
// 在折叠的「后续迭代」分支内，将所有「日历」改为「日程」。
const count = map.replaceText('日历', '日程', {rootId: 'backlog', all: true});
```

**聚焦分支**

例如，直接聚焦「任务看板」后，左上角的面包屑显示「新项目开发 › 产品设计 › 任务看板」。点击「产品设计」可以浏览上一级分支，点击「新项目开发」返回全图并恢复首次聚焦前的视角和选择。路径过长时可以横向滚动。

选中「后续迭代」，点击左下角的「聚焦分支」或按 Alt + Enter。画布会临时展开这个分支，保留原来的左右方向并自动适应画布。缩略图和搜索范围随之缩小。点击「返回全图」或按 Esc 恢复原来的位置、缩放和选择。正在编辑或搜索时，第一次 Esc 先退出编辑或搜索。

聚焦也适用于只读脑图。进入和退出聚焦都不修改数据或占用撤销记录。聚焦时可以编辑分支内容，`getData()` 始终导出完整脑图。当前分支的根不能用鼠标或快捷键删除、剪切或移动。

**视角前进与后退**

例如，搜索并定位到「日历视图」后按 Shift + 2 放大。点击左上角的后退箭头，第一次回到定位时的倍率，第二次回到搜索前的位置和选区。点击前进箭头可以沿原路返回。视角切换不撤销已编辑的标题。

确认搜索结果、聚焦或退出分支、点击面包屑、在原图中查看任务，以及手动居中、适应画布或缩放到选区都会记录跳转。搜索预览、持续适应画布、平移和滚轮缩放不会逐步记录。每张图最多保留 50 次跳转，后退后发生新的跳转会清空前进记录，替换整图会清空视角历史。

**展开和折叠**

从当前中心向外数，直接子节点是第 1 层。「展开到第 1 层」保留更深处的折叠设置，稍后打开某个分支可以继续浏览。「全部折叠」会收起所有分支，包括已经隐藏的分支。一次层级操作可以整体撤销。聚焦时只调整当前分支，只读时只改变视图。

开启 `showToggleButton` 后，折叠按钮显示该分支隐藏的节点总数。例如两个子节点各有五个子节点时，按钮显示 `+12`。点击数字展开当前分支，更深层的折叠设置会保留。

新建同级或子节点并首次命名后，撤销一次就能移除整个节点，重做会恢复最终标题。连续录入时，每个节点各占一步。按 Esc 取消还没填写的新节点，会恢复原选择、折叠状态和重做记录。

每张脑图保留最近 100 步新增、删除、修改、移动和折叠操作。撤销会还原分支位置、自动展开前的状态和原选择。平移、缩放、选中和临时展开不占用编辑历史。撤销后提交新编辑会清空重做记录。载入整图、将节点设为只读或加入含只读节点的分支会清空历史。全图切换到只读时暂停撤销和重做，恢复可编辑后可以继续使用。

撤销和重做仍经过 `beforeChange`，成功后触发一次 `onChange`。`change.history` 分别为 `'undo'` 和 `'redo'`，`type` 表示这次实际写入的操作。例如撤销删除时收到 `add`。拒绝操作会保留原有历史。

新增和首次命名分别触发 `add`、`update`。取消占位节点会触发带 `history: 'undo'` 的 `remove`，可以用 `beforeChange` 拦截。如果中间另有数据写入，则各步独立记录，Esc 只放弃标题草稿。

## 自定义节点

通过 `nodeRender` 返回文本、元素描述或 Preact 节点。返回 `undefined` 时显示默认标题与说明。下例额外使用 Label 样式。编辑时输入框只显示标题，提交后状态标签会重新显示。

::: tabs

== 示例

<Example>
  <ZUI id="statusMap" use="mindmap" :options="statusOptions" :style="{height: '180px'}" />
</Example>

== HTML

```html
<div id="statusMap" style="height: 180px"></div>
```

== JS

```js
const statusMap = new zui.Mindmap('#statusMap', {
    data: {text: '发布计划', children: [
        {text: '功能开发', side: 'left', data: {status: '已完成'}},
        {text: '回归测试', side: 'right', data: {status: '进行中'}},
    ]},
    toolbar: false,
    hSpace: 36,
    nodeRender(node) {
        const status = node.data?.status;
        if (typeof status === 'string') {
            return [node.text, {tag: 'span', className: 'label ml-1', children: status}];
        }
    },
});
```

:::

组件负责外层节点、折叠按钮和行内编辑器。自定义按钮、链接、表单控件以及带 `data-mindmap-control` 的区域可独立操作。更新业务字段时调用 `updateNode(id, {data: ...})`，传入完整的新 `data` 对象。

## 从 ZUI 1 迁移

可以直接传入旧版单根树或 `exportData()` 的结果。旧版 `exportJSON()` 的字符串先用 `JSON.parse` 解析。旧版 `exportArray()` 缺少分支方向，需由业务方先还原为树。

```js
const legacy = {
    text: '发布计划',
    children: [{
        id: 7, text: '后续迭代', subSide: 'right', collapesed: true,
        children: [{text: '日历视图'}],
    }],
};
map.setData(legacy);
const tree = map.getData();
// tree.children[0] 的 id 为 '7'，side 为 'right'，collapsed 为 true。
```

| ZUI 1 用法 | ZUI 3 用法 |
| --- | --- |
| `$(host).mindmap(options)` | `new zui.Mindmap(host, options)`，用 `zui.Mindmap.get(host)` 查询实例 |
| `exportData()`、`exportJSON()` | `getData()` 获取独立的新格式快照，需要字符串时用 `JSON.stringify` |
| `subSide`、`collapesed` | 读入后统一写为 `side`、`collapsed`。两种折叠拼写并存时按旧版实际使用的 `collapesed` 读取 |
| `type`、`parent`、`index`、`count` | 用 `children` 表达层级和顺序。旧树同级都有有效 `index` 时按它稳定排序，包括折叠的子项 |
| `beforeAdd`、`beforeDelete`、`beforeMove`、`beforeSort` | 在 `beforeChange` 中根据 `change.type` 决定是否允许写入 |
| `afterAdd`、`afterDelete`、`afterMove`、`afterSort`、`onTextChanged` | 在 `onChange` 中读取差异。重排、换边和换父统一为 `move` |
| `onNodeActive`、`nodeTeamplate`、`hotkeyEnable` | 分别使用 `onSelect`、`nodeRender`、`hotkeys` |

导入保留业务字段，过滤 `ui`、`changed`、`deletions` 等运行状态。旧版 HSL、RGB 颜色对象转换为 CSS 颜色字符串。旧后代与父级相同的颜色按继承处理，移动后跟随新分支。旧数据无法区分手工设置的同色和自动继承色。

## 节点数据

`MindmapNodeInput` 接收新旧节点。`getData()` 返回的 `MindmapNode` 包含所有后代，连同当前折叠的内容。节点说明与标题默认按纯文本显示。

<Props>
id?: string | number; // 输入可省略，自动补齐。导出时始终为唯一字符串。
text: string; // 标题。
children?: MindmapNodeInput[]; // 按顺序排列的子节点。
side?: 'left' | 'right'; // 仅一级分支有效。省略时分到数量较少的一侧，相等时先右。
collapsed?: boolean = false; // 非根分支是否折叠。
caption?: string; // 标题下方的说明。
note?: string; // 可预览和编辑的多行纯文本备注。
link?: string; // 完整的 HTTP 或 HTTPS 网页地址。
references?: (string | number)[]; // 同一脑图内的目标节点 ID，载入后统一为字符串。
tags?: MindmapTagInput[]; // 标签名称或 {name, color} 数组。
priority?: 'high' | 'medium' | 'low'; // 仅适用于任务，省略表示未设置。
taskState?: 'todo' | 'done'; // 未完成或已完成。省略时为普通节点。
bookmarked?: boolean = false; // 在空搜索框的书签列表中显示此节点。
color?: string; // CSS 颜色。后代默认继承分支颜色。
className?: string; // 添加在节点外层的类名。
readonly?: boolean = false; // 保护本节点及其直接子项列表。
data?: Record&lt;string, unknown&gt;; // 可序列化的业务数据。
</Props>

数字 ID 会转成字符串，因此 `1` 与 `'1'` 重复。初始化或载入时遇到重复 ID、循环引用、共享节点或非法结构会抛出带路径的异常。载入失败时保留原图。

## 选项

<Props>
data?: MindmapNodeInput; // 创建时的单根树，省略时生成本地化的中心主题。
theme?: string | MindmapTheme = 'default'; // 内置主题名称或以 base 为基础的自定义配置。
readonly?: boolean = false; // 只读浏览，仍可选择、展开、平移和缩放。
draggable?: boolean = true; // 允许拖动脑图节点、加号和大纲手柄。关闭后仍可单击加号或平移画布。
autoPan?: boolean = true; // 拖到边缘时自动平移脑图或滚动大纲。
nodeToolbar?: boolean = true; // 选中节点显示快捷工具栏，跟随 toolbar 总开关。
contextmenu?: boolean = true; // 右击节点或按 Shift + F10 打开操作菜单。
taskFilter?: 'all' | 'todo' | 'done' = "all"; // 按任务状态筛选，默认显示全部节点。
view?: 'map' | 'outline' = "map"; // 默认只显示脑图，设为 'outline' 同时打开右侧列表浮层。
toolbar?: boolean = true; // 显示列表按钮、缩放与层级工具、搜索、撤销、重做、全屏按钮和功能菜单，选中有子项的非根节点时显示聚焦入口。
minimap?: boolean = false; // 初始是否显示可拖动的缩略图。可在「…」菜单中切换。
showTaskProgress?: boolean; // 在有后代任务的分支上显示已完成数和总数，默认开启。
showToggleButton?: boolean; // 显示展开和折叠按钮，默认在大纲中显示，在脑图中隐藏。
showAddButton?: boolean = true; // 显示节点外侧的添加子节点按钮和同级节点之间的插入按钮，独立于快捷键。
hotkeys?: boolean | Partial&lt;Record&lt;MindmapAction, string | string[] | false&gt;&gt; = true; // 允许快捷键，也可以按动作改键或关闭。
zoom?: number = 1; // 初始缩放倍率。
zoomMin?: number = 0.2; // 最小倍率。
zoomMax?: number = 4; // 最大倍率。
wheelZoom?: boolean = true; // 按住 Ctrl 或 ⌘ 滚动滚轮时，固定指针下的画布位置。只读或隐藏工具栏时仍可使用。
autoFit?: boolean = false; // 持续适应内容和容器尺寸变化，手动平移或缩放后退出。
trackpadPan?: boolean = true; // 触控板双指滑动平移画布，适用于只读和编辑模式。
layout?: 'both' | 'left' | 'right' = "both"; // 分支向两侧、左侧或右侧展开。
animation?: boolean = true; // 节点与连接线同步过渡，遵循系统减少动态效果设置。
density?: 'compact' | 'medium' | 'spacious' = "medium"; // 布局密度，控制水平和垂直间距及普通子节点内边距。
hSpace?: number; // 覆盖当前密度的父子节点水平间距，单位为像素。
vSpace?: number; // 覆盖当前密度的相邻子树垂直间距，单位为像素。
</Props>

支持 `zh_cn`、`zh_tw` 和 `en`。可在 `.mindmap` 上覆盖 `--mindmap-bg`、`--mindmap-fg`、`--mindmap-accent`、`--mindmap-radius`、`--mindmap-node-padding`、`--mindmap-line-width` 与 `--mindmap-branch-width` 调整外观。主题通过行内样式设置的变量，可用组件 `style` 选项中的同名变量覆盖。

## 回调

| 回调 | 触发时机 |
| --- | --- |
| `nodeRender(node, context)` | 自定义节点内容，接收只读节点信息及 `depth`、`side`、`selected`、`collapsed` |
| `beforeChange(change)` | 提交前同步返回 `false` 可拒绝整个操作 |
| `onChange(change)` | 每次成功写入后通知一次，可以立即调用 `getData()` |
| `onToggle({id, collapsed, temporary})` | 折叠或展开后通知，`temporary` 表示仅当前视图改变 |
| `onSelect(id, ids)` | 选区变化。首个参数为当前活动节点 ID，第二个参数为选区 ID 数组的副本。清空时分别为 `null` 和 `[]` |
| `onNodeClick(id, event)` | 点击节点内容时收到节点 ID 和鼠标事件 |
| `onMinimapChange(visible)` | 缩略图开关变化时通知，用于同步外部控件。开关列表不会改变这一设置 |
| `onLayoutChange(layout)` | 用户从功能菜单切换布局后触发，参数为 `'both'`、`'left'` 或 `'right'` |
| `onThemeChange(theme)` | 用户从功能菜单切换内置主题后触发，参数为主题名称 |
| `onDensityChange(density)` | 用户在显示设置中切换密度后触发，参数为 `'compact'`、`'medium'` 或 `'spacious'` |
| `onAnimationChange(enabled)` | 用户在显示设置中开关布局动画后触发，参数为布尔值 |
| `onAutoFitChange(enabled)` | 持续适应状态改变时通知，手动平移或缩放退出时收到 `false` |
| `onTaskFilterChange(filter)` | 用户或 `setTaskFilter` 切换筛选时通知。载入新文档时会清除已有筛选 |
| `onViewChange(view)` | 打开列表时收到 `'outline'`，收起时收到 `'map'` |

`change` 含 `id` 和 `type`。`add`、`remove` 提供 `parentId`、`index` 和节点快照 `node`，`update` 提供 `previous` 和 `patch`，`move` 提供 `from` 和 `to`，`toggle` 提供 `collapsed`。新增后改名会分别触发一次 `add` 和一次 `update`。移动或新增到折叠分支时同时展开目标，仅提交一次结构变更。

粘贴复制的多个分支或含多个顶层节点的大纲时，一次触发 `addMany`，撤销时为 `removeMany`。两者提供 `parentId`、起始位置 `index` 和有序的分支快照数组 `nodes`，`id` 指向第一个顶层节点。粘贴本图复制的分支后选中全部副本，粘贴外部大纲后选中第一个新节点。

导入 Markdown 时，追加使用 `add` 或 `addMany`。替换整图触发一次 `replace`，`previous` 和 `node` 分别为替换前、后的树，`id` 为新中心主题的 ID。撤销时交换两棵树。

批量移动、剪切后移入或删除多个分支时，`beforeChange` 和 `onChange` 各收到一次 `batch`。其中 `id` 指向第一个分支，`changes` 依次记录每个分支的 `move` 或 `remove`，撤销删除时为 `add`。原位置以整批操作前的树为准，目标位置以整批操作后的树为准。`beforeChange` 返回 `false` 可拦截整批操作。去重后只有一个分支时沿用单节点事件。

插入父节点和删除并保留子节点各使用一次 `batch`。首项 `add` 或 `remove` 只包含父节点自身，后续 `move` 按顺序记录各子节点的位置变化。整批可一次撤销。随后提交的标题修改单独记录。

按行拆分触发一次 `batch`，首项 `update` 修改原节点标题，后续 `add` 记录各新节点。原节点保留 ID、样式、业务字段和已有子树。追加子节点时会展开折叠分支，撤销时恢复原文和折叠状态。

合并保留最上方节点的 ID、样式和业务字段。其余节点的附加字段不会写入首项。一次 `batch` 依次记录首项的 `update`、其余节点自身的 `remove` 和子节点的 `move`。合并后可以点击提示中的「撤销」恢复所有节点、字段、折叠状态和选区。

可编辑分支的折叠状态随树保存。全图或该节点只读时，展开和折叠仅触发 `onToggle`，导出仍保留原状态。解除全图只读时恢复可编辑分支的状态。选择、拖动画布和缩放均不触发 `onChange`。

一次调整层级会为实际变化的每个分支触发 `onToggle`。存在可保存的变化时，`beforeChange` 和 `onChange` 各接收一次 `toggleMany`。其中 `id` 是当前中心的 ID，`toggles` 只包含要保存的 `{id, collapsed}`。拒绝这次操作会同时取消临时变化。

## 实例方法

挂载前和销毁后，原生实例的 `getData()` 返回 `null`，`getSelectedIds()` 和 `getBacklinks(id)` 返回空数组，`replaceText()` 返回 `0`，其他写入返回 `false`。除读取、创建、替换、导出和基类方法外，命令用布尔值表示是否执行。无效目标、相同值和被拒绝的操作不产生变更通知。

| 方法 | 用途 |
| --- | --- |
| `getData()`、`setData(tree)` | 获取快照或校验后替换整图。载入会退出聚焦，清空选择、草稿与临时展开，恢复初始视口，不触发 `onChange` |
| `getView()`、`setView(view)` | 读取或设置[列表浮层](#列表浮层)的开关状态。`'outline'` 打开，`'map'` 收起。重复或无效的值返回 `false` |
| `exportPng(options?)` | 接受 `MindmapPngOptions`，返回 `Promise<Blob>`。详见[导出 PNG](#导出-png) |
| `copyAsImage(options?)` | 将 PNG 写入系统剪贴板，接受 `MindmapPngOptions`，返回 `Promise<void>`。详见[复制为图片](#复制为图片) |
| `openImportPreview(file?)` | 默认打开 Markdown 文件选择器，传入 `File` 可直接预览 [Markdown](#导入-markdown) 或 [JSON](#保存和恢复-json-数据)。只读或浏览器不支持原生模态对话框时返回 `false` |
| `closeImportPreview()` | 取消文件读取并关闭导入预览，未打开时返回 `false` |
| `importMarkdown(text, options)` | 按 `MindmapImportOptions` 将字符串追加到指定节点或替换整图。返回是否写入，详见[导入 Markdown](#导入-markdown) |
| `copyAsMarkdown(options?)` | 将 Markdown 写入剪贴板，接受 `MindmapMarkdownOptions`，返回 `Promise<void>`。详见[复制为 Markdown](#复制为-markdown) |
| `copyTodoList(rootId?)` | [复制待办清单](#复制待办清单)，返回 `Promise<boolean>`。可传入分支 ID，省略时使用当前视图的根节点 |
| `exportMarkdown(options?)` | 接受 `MindmapMarkdownOptions`，返回字符串。详见[导出 Markdown](#导出-markdown) |
| `openExportPreview(options?)` | 接受 `MindmapExportPreviewOptions`，默认打开 [PNG 预览](#导出-png)，`type: 'markdown'` 打开源码预览。目标无效、画布不可用或浏览器不支持原生模态对话框时返回 `false` |
| `closeExportPreview()` | 关闭预览并释放图片，未打开时返回 `false` |
| `addNode(parentId, node, index?)` | 在指定位置插入子树，默认追加。成功返回新节点 ID，失败返回 `false` |
| `insertParent(ids, node?)` | 传单个 ID 或同侧连续兄弟节点的 ID 数组。新父节点须可编辑且不带子项，默认标题为「父主题」。返回新 ID 或 `false`。通过方法调用时不进入编辑状态 |
| `setTag(ids, tag, present = true)` | 给指定 ID 或 ID 数组添加[节点标签](#节点标签)，传 `false` 移除 |
| `updateTag(name, tag)` | 全图统一改名或更改颜色。只传新名称保留原颜色 |
| `getTagFilter()`、`setTagFilter(name)` | 读取或设置单个标签筛选，`null` 表示不限制标签 |
| `getTaskFilter()`、`setTaskFilter(filter)` | 读取或切换[任务筛选](#任务筛选)。取值为 `'all'`、`'todo'` 或 `'done'`。重复或无效值返回 `false` |
| `getTaskProgress(id?)` | 返回[分支进度](#分支进度) `{done, total}`。省略 ID 时统计当前聚焦分支或整图，无后代任务时两项均为 0，未知 ID 返回 `null` |
| `setTaskPriority(ids, priority)` | 为一个或多个任务设置[优先级](#任务优先级)，传 `null` 清除 |
| `getPriorityFilter()`、`setPriorityFilter(priority)` | 按高、中、低或未设置筛选任务，对应 `'high'`、`'medium'`、`'low'`、`'unset'`。传 `null` 取消优先级筛选 |
| `setTaskState(ids, state)` | 为单个 ID 或 ID 数组设置[任务状态](#任务节点)。传 `null` 转回普通节点。ID 无效、没有变化或被拒绝时返回 `false` |
| `updateNode(id, patch)` | 修改文本、样式或业务字段。ID、层级、顺序、方向与折叠由专用操作维护 |
| `splitNode(id, mode)` | 传 `'siblings'` 拆为同级，传 `'children'` 拆为子节点。至少需要两条非空行，中心主题及聚焦分支的根只能拆为子节点。返回是否成功 |
| `mergeNodes(ids)` | 合并同一父节点下、当前布局同侧连续的至少两个兄弟节点。要求父节点、选中节点和需要移动的直接子节点可编辑。返回是否成功 |
| `removeNode(id, options?)` | 默认删除子树，保护根和包含只读节点的子树。传 `{keepChildren: true}` 只删除当前节点，要求自身、父节点和直接子节点都可编辑，且不能删除聚焦根 |
| `moveNode(id, {parentId, index, side})` | 按移除原节点后的目标列表计算从 0 开始的索引，默认追加。仅移到根下可指定方向 |
| `moveNodes(ids, position)`、`removeNodes(ids)` | 按树序移动或删除多个分支。移动的索引以移除全部源分支后的目标列表为准 |
| `openMoveTo()`、`closeMoveTo()` | 为当前选区打开目标选择器，或取消选择并将焦点移回画布。没有可移动的选区时无法打开 |
| `balanceBranches()` | 按当前可见高度平衡全图，成功返回 `true`。单侧布局、只读、聚焦、编辑、拖动中或无需调整时返回 `false` |
| `selectNode(id)`、`editNode(id)` | 选中可见节点或编辑其标题。`selectNode(null)` 清除选择 |
| `selectNodes(ids)`、`getSelectedIds()` | 用字符串 ID 数组设置选区，所有节点都须可见，传 `[]` 清空。读取返回独立数组，最后一项为活动节点 |
| `setNodeSidebar(visible, pinned = false)` | 打开或关闭节点详情侧栏。未选中节点时可用 `setNodeSidebar(true, true)` 固定展开 |
| `getBacklinks(id: string)` | 按全图树顺序返回引用该节点的来源 ID 数组。目标不存在或没有来源时返回 `[]` |
| `toggleNode(id, collapsed?)` | 切换或指定展开状态，`true` 表示折叠 |
| `expandToLevel(level)` | 展开至指定层级并收起这一层，层级为正整数。更深层保持原状态 |
| `expandAll()`、`collapseAll()` | 展开或折叠当前视图范围内的全部分支，当前中心始终展开 |
| `canUndo()`、`canRedo()` | 查询当前是否有可用的撤销、重做记录。只读或正在编辑标题时返回 `false` |
| `undo()`、`redo()` | 撤销或重做一步，返回是否成功 |
| `setZoom(value)`、`zoomIn()`、`zoomOut()` | 调整倍率，`setZoom(1)` 恢复原始比例 |
| `center()` | 居中并保留倍率 |
| `setMinimap(visible)` | 设置脑图缩略图的显示状态，设置发生变化时返回 `true` |
| `openSearch(query?: string, options?: MindmapSearchOptions)` | 打开并聚焦搜索框，例如 `map.openSearch('任务', {rootId: 'design'})` 只查找指定节点和后代。节点不存在或超出当前视图范围时返回 `false` |
| `replaceText(query, value, options?)` | 按树序从第一处可编辑匹配开始替换，返回实际改变的匹配数。传 `{all: true}` 替换全部，`{rootId: 'backlog'}` 限定分支。只读、范围无效或被拦截时返回 `0` |
| `closeSearch()` | 关闭搜索，清除高亮，恢复原视角并将焦点交回画布 |
| `goToSearchResult(index?: number)` | 关闭搜索并选中指定结果或书签（序号从 0 开始），省略时选中当前预览项。没有对应项时返回 `false` |
| `focusBranch(id?: string)` | 聚焦可见的非根分支，例如 `map.focusBranch('backlog')`。省略 ID 时使用当前单选项。没有子项或目标不可见时返回 `false` |
| `exitFocus()` | 退出聚焦。连续聚焦多层时一次返回全图，未聚焦时返回 `false` |
| `goBack()` / `goForward()` | 后退或前进一个视角，恢复位置、倍率、持续适应、选区、列表滚动位置和聚焦或筛选范围。没有可用记录时返回 `false` |
| `canGoBack()` / `canGoForward()` | 查询是否可以后退或前进。隐藏工具栏时仍可通过方法和快捷键切换视角 |
| `fit()` | 让当前展开的脑图完整可见，通常最大为 100%。大图可低于默认的 20%，显式设置的 `zoomMin` 和 `zoomMax` 仍优先。宿主不可见时返回 `false` |
| `fitSelection()` | 缩放到选区，默认最多放大到 200%，显式设置的 `zoomMin` 和 `zoomMax` 仍优先。无选区、宿主不可见或视角不变时返回 `false` |
| `setAutoFit(enabled)` | 开启或关闭持续适应画布，状态改变时返回 `true`。关闭后保留当前视角 |
| `isAutoFit()` | 返回是否已开启持续适应画布 |
| `render(options)`、`destroy()` | 更新选项、卸载实例 |

## 模块接入

在 ZUI 源码工作区，`@zui/mindmap` 导出原生类与公开类型，`@zui/mindmap/react` 导出 Preact 类组件，两者都加载样式。单独加载样式可用 `@zui/mindmap/css`。Preact 的 `ref` 提供同一组数据和视口方法，卸载由 Preact 负责。

```tsx
import '@zui/base';
import {createRef, render} from 'preact';
import {Mindmap} from '@zui/mindmap/react';

const host = document.createElement('div');
document.body.append(host);
const ref = createRef<Mindmap>();
render(<Mindmap ref={ref} style={{height: 360}} data={{text: '项目计划'}} />, host);
// 页面卸载时执行 render(null, host) 和 host.remove()。
```

使用已包含脑图的标准 npm 构建时，从 `zui` 导入 `Mindmap`，从 `zui/css` 加载样式。接入前请核对目标版本的实际导出。

<script setup>
import {ref, shallowRef} from 'vue';

const data = {
    id: 'project', text: '新项目开发',
    children: [
        {id: 'design', text: '产品设计', side: 'left', children: [
            {id: 'board', text: '任务看板'},
            {id: 'detail', text: '任务详情页'},
        ]},
        {id: 'build', text: '功能开发', side: 'right', children: [
            {id: 'filter', text: '负责人筛选', taskState: 'done'},
            {id: 'alert', text: '消息提醒', taskState: 'todo'},
        ]},
        {id: 'backlog', text: '后续迭代', side: 'right', collapsed: true, children: [
            {id: 'calendar', text: '日历视图'},
        ]},
    ],
}
const autoFit = ref(false);
const mapOptions = {
    data, showToggleButton: true, minimap: true,
    onAutoFitChange(enabled) {
        autoFit.value = enabled;
    },
    onLayoutChange(value) {
        layout.value = value;
    },
    onThemeChange(value) {
        theme.value = value;
    },
    $onInited() {
        this.fit();
    },
};
const statusOptions = {
    data: {text: '发布计划', children: [
        {text: '功能开发', side: 'left', data: {status: '已完成'}},
        {text: '回归测试', side: 'right', data: {status: '进行中'}},
    ]},
    toolbar: false,
    hSpace: 36,
    nodeRender(node) {
        const status = node.data?.status;
        if (typeof status === 'string') {
            return [node.text, {tag: 'span', className: 'label ml-1', children: status}];
        }
    },
};
const saved = shallowRef(null);
const readonly = ref(false);
const theme = ref('default');
const layout = ref('both');
const density = ref('medium');

function resetDemo() {
    readonly.value = false;
    autoFit.value = false;
    theme.value = 'default';
    layout.value = 'both';
    density.value = 'medium';
    saved.value = null;
}

function saveMap() {
    saved.value = zui.Mindmap.get('#projectMap')?.getData() ?? null;
}

function importMap() {
    zui.Mindmap.get('#projectMap')?.openImportPreview();
}

function previewMap(type) {
    zui.Mindmap.get('#projectMap')?.openExportPreview({type});
}

function loadMap() {
    if (saved.value) {
        const map = zui.Mindmap.get('#projectMap');
        map?.setData(saved.value);
        map?.fit();
    }
}

function setTheme(event) {
    theme.value = event.target.value;
    zui.Mindmap.get('#projectMap')?.render({theme: theme.value});
}

function setLayout() {
    zui.Mindmap.get('#projectMap')?.render({layout: layout.value});
}

function setDensity() {
    zui.Mindmap.get('#projectMap')?.render({density: density.value});
}

function setReadonly(event) {
    readonly.value = event.target.checked;
    zui.Mindmap.get('#projectMap')?.render({readonly: readonly.value});
}

function setAutoFit(event) {
    zui.Mindmap.get('#projectMap')?.setAutoFit(event.target.checked);
}
</script>
