# 脑图 Mindmap

底部可切换「脑图」「列表」「并列」。并列时左侧列表与右侧脑图同步选中和编辑。拖动行首手柄，上下排序、左右调整层级。↑ / ↓ 逐行选择，← / → 折叠或展开。单击选中，再次单击编辑。单击「＋」添加子节点，拖动「＋」选择位置。右击节点可设为任务、拆分、合并或移动。右击分支可完成或重开后代任务、复制待办清单。选中时 Ctrl / ⌘ + Enter 设置或勾选任务。点击进度查看分支待办，按 Enter 补录，Ctrl / ⌘ + ↑ / ↓ 切换待办。勾选后自动选中下一项。右击「在原图中查看」定位当前节点，Esc 返回筛选前的位置。Ctrl / ⌘ + 单击多选，Shift + 单击或 Shift + ↑ / ↓ 在大纲中连选可见行，在脑图中连选同级。Shift + 拖动空白处框选。

拖到节点上缘或下缘插入同级，拖到中间成为子节点。悬停半秒展开折叠分支。Alt / Option + 拖动复制分支。拖入 .md 文件可预览后导入，支持 `- [ ]` 和 `- [x]` 任务列表。Ctrl / ⌘ + V 粘贴分支、Markdown 或缩进大纲为子节点，加按 Shift 粘贴为同级。双侧布局下右击中心主题可自动平衡左右分支。

Enter 在下方加同级，任务可连续录入。Shift + Enter 在上方插入，编辑时换行。Tab 加子节点，Shift + Tab 插入父节点。连续录入时，Esc 取消空占位，Ctrl / ⌘ + Enter 保存并结束。Alt + Enter 聚焦分支。Ctrl / ⌘ + F 搜索，点搜索框左侧箭头展开替换。双指平移，Ctrl / ⌘ + 滚轮缩放，Shift + 1 适应画布。

```html:example
<style>
  #mindmapHost {height: clamp(520px, 68vh, 860px);}
  #mindmapPreview {max-height: 240px; overflow: auto;}
</style>
<div class="flex flex-wrap items-center gap-2 mb-3">
  <select id="mindmapExample" aria-label="选择示例">
    <option value="project">新项目开发</option>
    <option value="tasks">版本发布清单</option>
    <option value="large">1,000 个节点</option>
    <option value="folded">1,000 个节点 · 折叠</option>
  </select>
  <select id="mindmapTheme" aria-label="脑图主题" title="脑图主题">
    <option value="default">默认主题</option>
    <option value="ink">水墨</option>
    <option value="forest">森林</option>
    <option value="candy">糖果</option>
    <option value="midnight">午夜</option>
    <option value="custom">自定义 · 暖橙</option>
  </select>
  <select id="mindmapLayout" aria-label="布局方向" title="布局方向">
    <option value="both">双侧布局</option>
    <option value="left">向左布局</option>
    <option value="right">向右布局</option>
  </select>
  <label>布局密度
    <select id="mindmapDensity">
      <option value="compact">紧凑</option>
      <option value="medium" selected>中等</option>
      <option value="spacious">宽松</option>
    </select>
  </label>
  <label><input id="mindmapReadonly" type="checkbox"> 只读</label>
  <label><input id="mindmapAnimation" type="checkbox" checked> 动画</label>
  <label><input id="mindmapAutoFit" type="checkbox"> 持续适应画布</label>
  <label><input id="mindmapOverview" type="checkbox" checked> 缩略图</label>
  <label><input id="mindmapToolbar" type="checkbox" checked> 工具栏</label>
  <div class="flex flex-wrap items-center gap-1 size-sm ml-auto">
    <button class="btn" type="button" id="mindmapSearch" title="查找与替换 · Ctrl / ⌘ + F">搜索</button>
    <button class="btn" type="button" id="mindmapUndo" title="Ctrl / ⌘ + Z" disabled>撤销</button>
    <button class="btn" type="button" id="mindmapRedo" title="Ctrl / ⌘ + Shift + Z" disabled>重做</button>
    <button class="btn" type="button" id="mindmapRestore">恢复示例</button>
    <button class="btn" type="button" id="mindmapLoad" disabled>载入快照</button>
    <button class="btn" type="button" id="mindmapImport" aria-haspopup="dialog">导入 Markdown</button>
    <button class="btn" type="button" id="mindmapPng" aria-haspopup="dialog">导出 PNG</button>
    <button class="btn" type="button" id="mindmapMarkdown" aria-haspopup="dialog">导出 Markdown</button>
    <button class="btn btn-primary" type="button" id="mindmapSave">导出数据</button>
  </div>
</div>
<div id="mindmapHost" class="border rounded"></div>
<output id="mindmapStatus" aria-live="polite"></output>
<details id="mindmapDetails" hidden>
  <summary>导出快照</summary>
  <pre id="mindmapPreview"></pre>
</details>
```

## 自定义节点

下方脑图使用 Preact 直接挂载。点击状态标签切换任务状态，编辑标题时保留其他字段。

```html:example
<div id="mindmapCustom" class="border rounded h-64"></div>
```
