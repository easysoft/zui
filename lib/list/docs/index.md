---
category: lib/data
---

# 列表

`List` 显示带图标、说明、操作和复选框的数据条目；`NestedList` 在此基础上支持多层级展开。需要更基础的渲染能力时，可以使用 [通用列表](/lib/data/common-list/)。

## 基本使用

::: tabs

== 示例

<Example>
  <ZUI id="documentList" use="list" :options="{items: [{id: 'guide', text: '使用指南', icon: {'className': 'example-icon example-icon-book', 'style': {'display': 'inline-block', 'width': '1em', 'height': '1em', 'backgroundColor': 'currentColor', 'mask': 'url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M2%204c4-2%207-1%2010%201%203-2%206-3%2010-1v16c-4-2-7-1-10%201-3-2-6-3-10-1zM12%205v16%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat'}}, subtitle: '了解基础用法'}, {id: 'settings', text: '设置', icon: {'className': 'example-icon example-icon-cog', 'style': {'display': 'inline-block', 'width': '1em', 'height': '1em', 'backgroundColor': 'currentColor', 'mask': 'url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M9%202h6l1%204%204%201%202%205-3%203v4l-5%203-4-2-4%201-4-5%202-4-1-4%204-3zM9%2012a3%203%200%201%200%206%200%203%203%200%201%200-6%200%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat'}}, subtitle: '调整显示选项'}, {id: 'archive', text: '归档', disabled: true}]}" />
</Example>

== 完整代码

```html
<ul id="documentList"></ul>

<script>
const list = new zui.List('#documentList', {
    items: [
        {id: 'guide', text: '使用指南', icon: {"className": "example-icon example-icon-book", "style": {"display": "inline-block", "width": "1em", "height": "1em", "backgroundColor": "currentColor", "mask": "url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M2%204c4-2%207-1%2010%201%203-2%206-3%2010-1v16c-4-2-7-1-10%201-3-2-6-3-10-1zM12%205v16%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"}}, subtitle: '了解基础用法'},
        {id: 'settings', text: '设置', icon: {"className": "example-icon example-icon-cog", "style": {"display": "inline-block", "width": "1em", "height": "1em", "backgroundColor": "currentColor", "mask": "url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M9%202h6l1%204%204%201%202%205-3%203v4l-5%203-4-2-4%201-4-5%202-4-1-4%204-3zM9%2012a3%203%200%201%200%206%200%203%203%200%201%200-6%200%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"}}, subtitle: '调整显示选项'},
        {id: 'archive', text: '归档', disabled: true},
    ],
});
</script>
```

:::

默认用 `id` 生成字符串键，也可通过 `itemKey` 指定字段。每项应具有稳定且唯一的键。

## 大量数据分批显示

设置 `maxVisibleItems` 可以减少首次显示时创建的条目组件和 DOM。超过上限时，底部显示“剩余 N 项没有显示，点击显示更多”；每次点击按 `showMoreStep` 指定的数量追加，默认与 `maxVisibleItems` 一致，最后一批不足时显示剩余全部条目。

本例通过键盘追加后，焦点移到新增的第一项；还有剩余条目时，按 Tab 可回到提示按钮。

::: tabs

== 示例

<Example>
  <ZUI id="largeDocumentList" use="list" :options="{maxVisibleItems: 3, showMoreText: '还有 {count} 项，点击继续显示', items: [{id: 'doc-1', text: '使用指南'}, {id: 'doc-2', text: '安装说明'}, {id: 'doc-3', text: '组件目录'}, {id: 'doc-4', text: '主题配置'}, {id: 'doc-5', text: '更新记录'}, {id: 'doc-6', text: '常见问题'}, {id: 'doc-7', text: '贡献指南'}]}" />
</Example>

== 完整代码

```html
<ul id="largeDocumentList"></ul>

<script>
const largeList = new zui.List('#largeDocumentList', {
    maxVisibleItems: 3,
    showMoreText: '还有 {count} 项，点击继续显示',
    items: [
        {id: 'doc-1', text: '使用指南'},
        {id: 'doc-2', text: '安装说明'},
        {id: 'doc-3', text: '组件目录'},
        {id: 'doc-4', text: '主题配置'},
        {id: 'doc-5', text: '更新记录'},
        {id: 'doc-6', text: '常见问题'},
        {id: 'doc-7', text: '贡献指南'},
    ],
});
</script>
```

:::

`showMoreText` 支持包含 `{count}` 的字符串，或接收剩余条目数量并返回 `CustomContentType` 的回调。未设置时，使用当前语言的默认提示，支持简体中文、繁体中文和英文。例如，以下按固定顺序生成的 10000 条工单用于演示分批显示，可以首次显示 100 项，之后每次追加 50 项：

```js
largeList.render({
    items: Array.from({length: 10000}, (_, index) => ({id: `item-${index}`, text: `工单 #${10001 + index} · ${['登录问题', '附件预览', '导出报表', '消息通知'][index % 4]}`})),
    maxVisibleItems: 100,
    showMoreStep: 50,
    showMoreText: count => `剩余 ${count} 项，点击再显示 50 项`,
});
```

未设置 `maxVisibleItems`、值不大于 `0` 或不是有限数时，不限制显示数量。正数向下取整，小于 `1` 的正数按 `1` 处理。替换 `items` 数据来源或修改上限后，显示数量回到第一批。

`showMoreStep` 未设置、值不大于 `0` 或不是有限数时，使用归一化后的 `maxVisibleItems`；正数同样向下取整且至少为 `1`。修改 `showMoreStep` 只影响下一次追加，不会收起已经显示的条目。子列表继承该选项，也可以通过条目的 `listProps.showMoreStep` 单独覆盖。

分批显示保留完整数据、原始条目索引和勾选状态。普通列表会尽早限制条目处理范围，未显示条目的子列表也不会创建；搜索、自定义过滤和树形勾选仍可能扫描全部数据。随着追加，DOM 数量会持续增加，分批显示不等同于滚动虚拟化。

继承自 `List` 的组件同样支持这些选项，包括 `NestedList`、`Menu`、`Tree`、`Nav` 和 `CardList`。嵌套列表的子级继承设置，每层独立按批次增加；`SearchMenu` 的 `limit` 仍控制允许显示的搜索结果总数，在此范围内再应用分批显示。底部提示可通过 Tab 聚焦，并使用 Enter 或空格键追加条目。

嵌套搜索遇到尚未加载的数据、自定义子级过滤或 `listProps` 覆盖时，会保留无法提前判断的候选分支；余数可能包含展开后才确认无匹配结果的分支，以避免提前加载和创建全部子列表。

### 自动显示下一批

设置 `autoShowMore: true` 后，底部提示按钮进入可见区域时，会自动按 `showMoreStep` 追加条目。追加后按钮仍可见时，继续分批追加，直到按钮移出可见区域或所有条目显示完毕。可见区域同时受页面视口和祖先滚动容器边界限制。

::: tabs

== 示例

<Example>
  <div class="h-64 overflow-auto" tabindex="0" role="region" aria-label="自动分批显示的客户工单">
    <ZUI id="autoDocumentList" use="list" :options="{items: autoMoreItems, maxVisibleItems: 20, showMoreStep: 10, autoShowMore: true}" />
  </div>
</Example>

== 完整代码

```html
<div class="h-64 overflow-auto" tabindex="0" role="region" aria-label="自动分批显示的客户工单">
    <ul id="autoDocumentList"></ul>
</div>

<script>
const autoList = new zui.List('#autoDocumentList', {
    items: Array.from({length: 1000}, (_, index) => ({id: `auto-${index}`, text: `工单 #${10001 + index} · ${['登录问题', '附件预览', '导出报表', '消息通知'][index % 4]}`})),
    maxVisibleItems: 20,
    showMoreStep: 10,
    autoShowMore: true,
});
</script>
```

:::

`autoShowMore` 默认为 `false`，需要与有效的 `maxVisibleItems` 一起使用。开启后仍可手动点击提示；不支持 `IntersectionObserver` 的环境继续使用手动点击。子列表继承该选项，可以通过条目的 `listProps.autoShowMore: false` 单独关闭。

自动追加仅显示已经获取的数据，不会发起远程分页请求。

## 列表项

| 字段 | 说明 |
| --- | --- |
| `text`、`title`、`subtitle` | 文本、标题和补充说明 |
| `icon`、`avatar` | 图标或头像 |
| `url`、`target` | 链接及打开目标 |
| `disabled` | 禁用条目 |
| `checked` | 初始勾选状态 |
| `active`、`selected` | 条目强调状态 |
| `leading`、`trailing`、`trailingIcon` | 前置、后置内容及后置图标 |
| `actions` | 条目工具栏 |
| `content` | 额外内容 |
| `className`、`style`、`attrs` | 根元素外观及 DOM 属性 |
| `innerComponent`、`innerAttrs` | 条目内部元素及其 DOM 属性 |

`text`、`title`、`subtitle` 等内容支持 `CustomContentType`。除普通条目外，还支持 `heading` 标题、`divider` 分割线和 `space` 间距项。

## 勾选条目

点击复选框或聚焦后按空格键切换勾选状态，下方显示当前勾选项的键。

::: tabs

== 示例

<Example>
  <ZUI id="checkableDocuments" use="list" :options="checkableOptions" :beforeCreate="resetCheckedStatus" />
  <p id="checkedDocumentsStatus" class="text-sm mt-2" role="status">{{ checkedStatus }}</p>
</Example>

== 完整代码

```html
<ul id="checkableDocuments"></ul>
<p id="checkedDocumentsStatus" class="text-sm mt-2" role="status">已勾选：无</p>

<script>
const checkableList = new zui.List('#checkableDocuments', {
    checkbox: true,
    checkOnClick: true,
    items: [{id: 'docs', text: '检查文档'}, {id: 'build', text: '检查构建'}],
    onCheck() {
        const checkedKeys = this.getChecks();
        document.getElementById('checkedDocumentsStatus').textContent = `已勾选：${checkedKeys.join('、') || '无'}`;
    },
});
</script>
```

:::

`checkbox` 可以为 `true` 或复选框选项。`checkOnClick: true` 只响应复选框区域；设为 `'any'` 后还响应条目内容和图标，也可传入自定义选择器。`onCheck` 的第一个参数是本次修改的键与状态映射；使用回调中的 `this.getChecks()` 查询完整的当前勾选项。不要把勾选状态与 `active` 激活状态混为一谈。

## 多层级列表

使用 `NestedList`，通过条目的 `items` 定义子级。

::: tabs

== 示例

<Example>
  <ZUI id="nestedDocuments" use="nestedList" :options="{defaultNestedShow: false, accordion: false, items: [{id: 'docs', text: '文档', items: [{id: 'intro', text: '介绍'}, {id: 'api', text: 'API'}]}, {id: 'changes', text: '更新记录'}]}" />
</Example>

== 完整代码

```html
<ul id="nestedDocuments"></ul>

<script>
const nested = new zui.NestedList('#nestedDocuments', {
    items: [
        {id: 'docs', text: '文档', items: [{id: 'intro', text: '介绍'}, {id: 'api', text: 'API'}]},
        {id: 'changes', text: '更新记录'},
    ],
    defaultNestedShow: false,
    accordion: false,
});
</script>
```

:::

`defaultNestedShow` 设置初始展开状态；`nestedShow` 可由调用方控制展开状态。两者可以是布尔值或键路径映射。`accordion: true` 用于手风琴式展开，`indent` 默认为 `20` 像素。

嵌套节点通过键路径定位，子级使用父级键加冒号连接，例如 `docs:intro`。`onToggle(keyPath, show, reset)` 返回 `false` 可阻止切换。

## 使用页面上的 datalist

将 `items` 设为 `#id`，列表会按文档顺序读取对应 `<datalist>` 的选项。多个组件可以共用同一份数据。

::: tabs

== 示例

<Example>
  <ZUI id="team-list" use="list" :options="{items: '#list-teams', itemKey: 'value'}" />
  <datalist id="list-teams">
    <option value="dev" label="研发" data-code="001"></option>
    <option value="qa" label="测试" disabled></option>
  </datalist>
</Example>

== 完整代码

```html
<div id="team-list"></div>
<datalist id="list-teams">
    <option value="dev" label="研发" data-code="001"></option>
    <option value="qa" label="测试" disabled></option>
</datalist>
<script>
const teamList = new zui.List('#team-list', {items: '#list-teams', itemKey: 'value'});
</script>
```

:::

第一项的数据是 `{value: 'dev', text: '研发', 'data-code': '001'}`，第二项的 `disabled` 为 `true`。修改选项后，调用 `teamList.$?.load()` 刷新列表。

## 异步数据

`items` 可使用 ZUI Fetcher 配置，或返回数组的异步函数。组件首次挂载时加载数据，替换数据配置后会重新加载。

```js
list.render({
    items: async () => {
        const response = await fetch('/api/documents');
        if (!response.ok) throw new Error('文档加载失败');
        return response.json(); // 返回列表项数组。
    },
    onLoad(items) {
        return items.filter(item => !item.archived);
    },
    onLoadFail: '暂时无法加载文档，请稍后重试。',
});
```

`onLoad` 可转换加载结果；`onLoadFail` 可使用内容或错误处理函数。需要刷新同一配置时，在实例初始化完成后调用 `list.$?.load()`。

## 常用选项与事件

除 [通用列表选项](/lib/data/common-list/#选项) 外，还支持：

<Props>
maxVisibleItems?: number; // 首次显示的条目数量；默认不限制。
showMoreStep?: number; // 每次追加的条目数量；默认与 maxVisibleItems 一致。
autoShowMore?: boolean = false; // 底部提示进入可见区域时自动追加条目。
showMoreText?: string | ((remaining: number) =&gt; CustomContentType); // 底部提示，字符串中的 {count} 替换为剩余条目数。
divider?: boolean; // 显示条目分割线。
multiline?: boolean; // 多行条目外观。
checkbox?: boolean | CheckboxProps; // 显示复选框。
checkOnClick?: boolean | string; // 点击条目时勾选，可指定匹配元素的选择器。
selectOnChecked?: boolean; // 勾选时应用选中外观。
active?: string | string[] | Record&lt;string, boolean&gt;; // 激活的条目键。
multipleActive?: boolean; // 是否允许多项激活。
activeOnHover?: boolean; // 悬停时激活条目。
hoverItemActions?: boolean; // 悬停时显示条目工具栏。
onActive?: (keys: string[], active: boolean) =&gt; void; // 激活状态变化。
onCheck?: (change: object, checks: string[]) =&gt; void; // 勾选状态变化。
onLoad?: (items: ListItem[]) =&gt; void | ListItem[]; // 数据加载完成。
onLoadFail?: CustomContentType | ((error: Error) =&gt; CustomContentType | void); // 加载失败内容。
afterRender?: (firstRender: boolean) =&gt; void; // 每次渲染后调用。
beforeDestroy?: () =&gt; void; // 销毁前调用。
</Props>

## 实例方法

原生实例使用 `render(options)` 更新选项，内部 Preact 实例通过 `$` 访问。以下方法在初始化完成后使用：

```js
list.render({items: [{id: 'release-notes', text: '客户门户 v1.2 发布说明'}]});
await list.$?.toggleChecked('release-notes', true);
const checks = list.$?.getChecks();
await list.$?.toggleActive('new', true);
const activeKeys = list.$?.getActiveKeys();
await list.$?.toggleAllChecked(false);
list.destroy();
```

`NestedList` 额外提供 `toggle(keyPath, show?)`、`toggleAll(show)` 和 `isExpanded(keyPath)`。删除容器前应调用原生实例的 `destroy()`。

## 源码工作区入口与键盘交互

以下入口用于 ZUI 源码工作区，需要解析 `@zui/*` 并编译 TypeScript；使用 JSX 时还需配置 Preact。标准 npm 包通过 `zui` 和 `zui/css` 接入。

```ts
import {List, NestedList} from '@zui/list';
import {List as ListView, NestedList as NestedListView} from '@zui/list/react';
import type {ListProps, ListItem, NestedListProps} from '@zui/list';
```

Preact 入口使用时还需加载包含列表样式的 ZUI CSS。列表不会自动成为键盘菜单；导航项应使用链接，操作项应提供可聚焦的按钮，勾选场景可使用复选框的原生键盘操作。

<script setup>
import {ref} from 'vue';

const checkedStatus = ref('已勾选：无');
function resetCheckedStatus() {
    checkedStatus.value = '已勾选：无';
}
const checkableOptions = {
    checkbox: true,
    checkOnClick: true,
    items: [{id: 'docs', text: '检查文档'}, {id: 'build', text: '检查构建'}],
    onCheck() {
        const checkedKeys = this.getChecks();
        checkedStatus.value = `已勾选：${checkedKeys.join('、') || '无'}`;
    },
};
const autoMoreItems = Array.from({length: 1000}, (_, index) => ({id: `auto-${index}`, text: `工单 #${10001 + index} · ${['登录问题', '附件预览', '导出报表', '消息通知'][index % 4]}`}));
</script>
