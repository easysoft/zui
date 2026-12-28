# 脑图 Mindmap

单击选中节点，再次单击编辑。点击「＋」添加子节点，拖动「＋」选择插入位置。右击节点查看更多操作。点击右上角「列表」打开或收起大纲。按 `?` 或从右上角功能菜单查看快捷键。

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
  <label><input id="mindmapReadonly" type="checkbox"> 只读</label>
  <label><input id="mindmapToolbar" type="checkbox" checked> 工具栏</label>
  <label><input id="mindmapCustomTheme" type="checkbox"> 自定义暖橙主题</label>
  <div class="flex flex-wrap items-center gap-1 size-sm ml-auto">
    <button class="btn" type="button" id="mindmapSave">保存快照</button>
    <button class="btn" type="button" id="mindmapLoad" disabled>载入快照</button>
    <button class="btn" type="button" id="mindmapRestore">恢复示例</button>
  </div>
</div>
<div id="mindmapHost" class="border rounded"></div>
<output id="mindmapStatus" aria-live="polite"></output>
<details id="mindmapDetails" hidden>
  <summary>查看快照</summary>
  <pre id="mindmapPreview"></pre>
</details>
```

## 自定义节点

下方脑图使用 Preact 直接挂载。点击状态标签切换任务状态，编辑标题时保留其他字段。

```html:example
<div id="mindmapCustom" class="border rounded h-64"></div>
```
