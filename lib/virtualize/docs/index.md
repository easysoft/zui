---
category: lib/data
---

# 虚拟渲染

`VirtualList` 基于 TanStack Virtual，只渲染可见范围及其附近的条目，支持固定尺寸、动态测量、水平滚动和多列瀑布流。

## 基本使用

下面按工单编号顺序生成 10,000 条待分派记录，每项高度为 36px。数据固定，便于对比滚动位置。

::: tabs

== 示例

<Example>
  <ZUI id="virtual-list-fixed" use="virtualList" :options="fixedOptions" />
</Example>

== 完整代码

```html
<div id="virtual-list-fixed"></div>

<script>
new zui.VirtualList('#virtual-list-fixed', {
    count: 10000,
    estimateSize: () => 36,
    height: 240,
    overscan: 5,
    className: 'border rounded',
    attrs: {'aria-label': '待分派工单列表'},
    itemClassName: 'flex items-center px-3 border-b',
    renderItem: item => `工单 #${10001 + item.index} · 待分派`,
});
</script>
```

:::

`count` 是条目数量，`estimateSize(index)` 返回滚动方向上的尺寸，`renderItem(item, virtualizer)` 返回条目内容。组件负责条目容器和定位，回调无需设置 `position`、`transform` 或测量 ref。

滚动区域默认可聚焦。调用方应通过 `attrs` 提供有意义的 `aria-label`，并在 `renderItem` 中使用符合数据用途的语义和交互元素。

## 动态高度

内容高度未知时，设置 `dynamic: true`。`estimateSize` 提供初始估计，条目挂载和内容尺寸变化后自动测量。对于换行、图片等内容，选择接近实际高度的估计值，减少首次滚动时的位置调整。

::: tabs

== 示例

<Example>
  <ZUI id="virtual-list-dynamic" use="virtualList" :options="dynamicOptions" />
</Example>

== 完整代码

```html
<div id="virtual-list-dynamic"></div>

<script>
const updates = [
    '已复现登录超时，等待确认会话过期策略。',
    '附件预览已修复。\n验证范围：PNG、JPEG 和 PDF。\n下一步：安排移动端回归测试。',
    '客户确认导出报表符合要求，工单已关闭。',
    '消息通知需要补充接收人规则。\n当前方案：默认通知负责人，抄送参与人；已归档项目不发送日常提醒。\n待确认：外部协作成员是否接收每周摘要。',
    '已提交修复，等待代码评审。',
    '完成移动端图片上传回归。\n弱网环境下保留已填写的描述，上传中断后可重新选择文件。\n大图压缩和多图连续上传均通过检查，计划随下个版本发布。',
];
const notes = Array.from({length: 500}, (_, index) => ({
    id: `note-${index}`,
    text: `工单 #${10001 + index} 处理记录\n${updates[index % updates.length]}`,
}));

new zui.VirtualList('#virtual-list-dynamic', {
    count: notes.length,
    getItemKey: index => notes[index].id,
    estimateSize: () => 80,
    dynamic: true,
    height: 280,
    className: 'border rounded',
    attrs: {'aria-label': '工单处理记录列表'},
    itemClassName: 'p-3 border-b',
    itemStyle: {whiteSpace: 'pre-wrap'},
    renderItem: item => notes[item.index].text,
});
</script>
```

:::

`dynamic` 默认为 `false`，此时组件直接使用 `estimateSize` 的返回值设置条目高度或宽度。动态测量会调整尚未确认的条目位置；需要准确跳转时使用默认即时滚动。

## 水平与多列

设置 `horizontal: true` 后，`estimateSize` 表示条目宽度。为滚动区域指定高度，宽度可以使用数字或 CSS 长度。

::: tabs

== 示例

<Example>
  <ZUI id="virtual-list-horizontal" use="virtualList" :options="horizontalOptions" />
</Example>

== 完整代码

```html
<div id="virtual-list-horizontal"></div>

<script>
new zui.VirtualList('#virtual-list-horizontal', {
    count: 1000,
    estimateSize: () => 160,
    horizontal: true,
    height: 100,
    width: '100%',
    gap: 8,
    paddingStart: 8,
    paddingEnd: 8,
    className: 'border rounded',
    attrs: {'aria-label': '水平卡片列表'},
    itemClassName: 'flex items-center justify-center bg-surface rounded',
    renderItem: item => `客户档案 #${1001 + item.index}`,
});
</script>
```

:::

`lanes: 3` 可沿横向分成三列瀑布流，列宽自动均分；启用水平滚动时则分成三行。`gap` 控制沿滚动方向的条目间距。`lanes` 仍然只有一个滚动方向，不提供行、列同时虚拟化的双轴网格。

::: tabs

== 示例

<Example>
  <ZUI id="virtual-list-lanes" use="virtualList" :options="lanesOptions" />
</Example>

== 完整代码

```html
<div id="virtual-list-lanes"></div>

<script>
new zui.VirtualList('#virtual-list-lanes', {
    count: 600,
    estimateSize: index => 72 + (index % 4) * 24,
    height: 320,
    lanes: 3,
    gap: 8,
    className: 'border rounded',
    attrs: {'aria-label': '三列工单列表'},
    itemClassName: 'flex items-center justify-center border rounded bg-surface px-2 text-center',
    renderItem: item => `第 ${item.lane + 1} 列 · 工单 #${10001 + item.index}`,
});
</script>
```

:::

## 数据更新与定位

数据由调用方持有，通过 `render(options)` 更新列表选项。数据替换或排序后，为每个条目提供稳定且唯一的 `getItemKey`，并传入新的回调，让核心重新读取对应关系。

离开渲染范围的条目会卸载，不应依靠条目内部状态保存业务数据。

```js
let rows = [{id: 'ticket-10001', text: '登录超时：待分派'}, {id: 'ticket-10002', text: '附件预览：处理中'}];
const list = new zui.VirtualList('#virtualList', {
    count: rows.length,
    estimateSize: () => 36,
    getItemKey: index => rows[index].id,
    height: 240,
    renderItem: item => rows[item.index].text,
});
list.render(); // 需要立即调用定位方法时，主动完成首次渲染。

function replaceRows(nextRows) {
    rows = nextRows;
    list.render({
        count: rows.length,
        getItemKey: index => rows[index].id,
        renderItem: item => rows[item.index].text,
    });
    list.scrollToOffset(0);
}

list.scrollToIndex(1, {align: 'center'});
replaceRows([]); // 清空列表。
```

原生实例提供以下方法：

| 成员 | 说明 |
| --- | --- |
| `virtualizer` | 当前 TanStack `Virtualizer` 实例，组件挂载后可用。 |
| `scrollToIndex(index, options?)` | 滚动到指定索引，`align` 可为 `start`、`center`、`end` 或 `auto`。 |
| `scrollToOffset(offset, options?)` | 滚动到指定像素位置。 |
| `measure()` | 清除尺寸测量缓存并重新计算。 |
| `render(options?)` | 更新选项并渲染；未提供的选项保留当前值。 |
| `destroy()` | 卸载组件，清理观察器和滚动监听。 |

创建原生实例后，首次渲染由 ZUI 生命周期安排；需要读取核心实例时等待组件完成挂载，或先调用 `render()`。删除容器前调用 `destroy()`。

## 选项

尺寸单位为 CSS 像素，`overscan` 的单位为**条目数**。除以下适配层选项外，还可直接使用 TanStack 的 `initialOffset`、`initialRect`、`rangeExtractor`、`scrollPaddingStart`、`scrollPaddingEnd`、`onChange` 等核心选项。滚动元素、滚动观察和滚动方法由组件接入。

<Props>
count: number; // 数据条目总数。
estimateSize: (index: number) =&gt; number; // 固定尺寸或动态测量前的预估尺寸。
renderItem: (item: VirtualItem, virtualizer: Virtualizer) =&gt; ComponentChildren; // 渲染条目内容。
height?: number | string; // 滚动区域高度。
width?: number | string; // 滚动区域宽度。
dynamic?: boolean = false; // 根据真实 DOM 尺寸测量条目。
horizontal?: boolean = false; // 横向滚动。
overscan?: number = 1; // 可见范围前后额外渲染的条目数。
gap?: number = 0; // 条目间距。
paddingStart?: number = 0; // 滚动方向起始留白。
paddingEnd?: number = 0; // 滚动方向结束留白。
lanes?: number = 1; // 列数；横向滚动时为行数。
getItemKey?: (index: number) =&gt; string | number | bigint; // 默认使用索引。
itemClassName?: ClassNameLike; // 条目容器的辅助类。
itemStyle?: CSSProperties | ((item: VirtualItem) =&gt; CSSProperties); // 条目容器样式。
onChange?: (virtualizer: Virtualizer, sync: boolean) =&gt; void; // 核心状态变化；sync 表示当前处于滚动过程中。
</Props>

`renderItem` 收到的 `VirtualItem` 包含 `index`、`key`、`start`、`end`、`size` 和 `lane`。完整核心选项见 [TanStack Virtualizer API](https://tanstack.com/virtual/latest/docs/api/virtualizer)。

## Preact 入口（源码工作区）

以下入口用于 ZUI 源码工作区，需要解析 `@zui/*`、编译 TypeScript/JSX 并配置 Preact，页面需加载 ZUI 样式。从 `@zui/virtualize/react` 引入同名类组件；无需 hooks。

```tsx
import {VirtualList} from '@zui/virtualize/react';

<VirtualList
    count={10000}
    estimateSize={() => 36}
    height={240}
    renderItem={item => `工单 #${10001 + item.index} · 待分派`}
/>;
```

## 无界面控制器

需要自定义 DOM 结构或自行组合多个虚拟器时，使用 `createVirtualizer`。它只管理核心实例和生命周期，由调用方渲染条目。

ZUI 源码工作区中的其他组件可以从独立入口 `@zui/virtualize/virtualizer` 引入，需要解析工作区包并编译 TypeScript。该入口不会加载 ZUI 列表组件、自动注册或样式：

```ts
import {createVirtualizer, createWindowVirtualizer} from '@zui/virtualize/virtualizer';
import type {ElementVirtualizerOptions, VirtualItem} from '@zui/virtualize/virtualizer';
```

该工作区入口也导出 `VirtualizerController`、`Virtualizer`、`defaultRangeExtractor` 和相关核心类型。标准 npm 包从 `zui` 导入 `createVirtualizer`、`createWindowVirtualizer` 等公开成员；使用整库脚本时通过 `zui.createVirtualizer` 访问。

```js
const viewport = document.querySelector('#viewport');
const content = document.querySelector('#content');
const controller = zui.createVirtualizer({
    count: 10000,
    getScrollElement: () => viewport,
    estimateSize: () => 36,
    onChange: renderItems,
});

function renderItems() {
    const virtualizer = controller.instance;
    content.style.height = `${virtualizer.getTotalSize()}px`;
    content.replaceChildren(...virtualizer.getVirtualItems().map(item => {
        const element = document.createElement('div');
        element.textContent = `工单 #${10001 + item.index} · 待分派`;
        element.style.cssText = `position:absolute;top:0;left:0;width:100%;height:${item.size}px;transform:translateY(${item.start}px)`;
        return element;
    }));
    controller.update(); // DOM 提交后同步核心。
}

controller.mount(); // 容器进入 DOM 后挂载。
renderItems();
// 离开页面时调用 controller.destroy()。
```

对应容器：

```html
<div id="viewport" style="height:240px;overflow:auto" tabindex="0" role="region" aria-label="虚拟列表">
    <div id="content" style="position:relative"></div>
</div>
```

`controller.setOptions(options)` 使用完整选项替换当前配置，本身不提交 DOM；重新渲染后调用 `controller.update()`。需要以浏览器窗口为滚动容器时使用 `createWindowVirtualizer`，其返回值和生命周期方法相同。

<script setup>
const fixedOptions = {
    count: 10000,
    estimateSize: () => 36,
    height: 240,
    overscan: 5,
    className: 'border rounded',
    attrs: {'aria-label': '待分派工单列表'},
    itemClassName: 'flex items-center px-3 border-b',
    renderItem: item => `工单 #${10001 + item.index} · 待分派`,
};

const updates = [
    '已复现登录超时，等待确认会话过期策略。',
    '附件预览已修复。\n验证范围：PNG、JPEG 和 PDF。\n下一步：安排移动端回归测试。',
    '客户确认导出报表符合要求，工单已关闭。',
    '消息通知需要补充接收人规则。\n当前方案：默认通知负责人，抄送参与人；已归档项目不发送日常提醒。\n待确认：外部协作成员是否接收每周摘要。',
    '已提交修复，等待代码评审。',
    '完成移动端图片上传回归。\n弱网环境下保留已填写的描述，上传中断后可重新选择文件。\n大图压缩和多图连续上传均通过检查，计划随下个版本发布。',
];
const notes = Array.from({length: 500}, (_, index) => ({
    id: `note-${index}`,
    text: `工单 #${10001 + index} 处理记录\n${updates[index % updates.length]}`,
}));

const dynamicOptions = {
    count: notes.length,
    getItemKey: index => notes[index].id,
    estimateSize: () => 80,
    dynamic: true,
    height: 280,
    className: 'border rounded',
    attrs: {'aria-label': '工单处理记录列表'},
    itemClassName: 'p-3 border-b',
    itemStyle: {whiteSpace: 'pre-wrap'},
    renderItem: item => notes[item.index].text,
};

const horizontalOptions = {
    count: 1000,
    estimateSize: () => 160,
    horizontal: true,
    height: 100,
    width: '100%',
    gap: 8,
    paddingStart: 8,
    paddingEnd: 8,
    className: 'border rounded',
    attrs: {'aria-label': '水平卡片列表'},
    itemClassName: 'flex items-center justify-center bg-surface rounded',
    renderItem: item => `客户档案 #${1001 + item.index}`,
};

const lanesOptions = {
    count: 600,
    estimateSize: index => 72 + (index % 4) * 24,
    height: 320,
    lanes: 3,
    gap: 8,
    className: 'border rounded',
    attrs: {'aria-label': '三列工单列表'},
    itemClassName: 'flex items-center justify-center border rounded bg-surface px-2 text-center',
    renderItem: item => `第 ${item.lane + 1} 列 · 工单 #${10001 + item.index}`,
};
</script>
