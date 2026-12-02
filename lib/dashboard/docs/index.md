---
category: lib/interaction
---

# 仪表盘

仪表盘用于创建由多个区块构成的信息展示页面；区块可以灵活排列，并承载图表、表格、卡片等内容。

## 用法

### 一般用法

设置 `grid: 3` 将工作台分为三列。`left` 和 `top` 从 0 开始，指定区块的起始列和行，`size: [宽, 高]` 指定占用的格数。示例首行并排展示三个区块，第二行的发布安排占两列，底部公告横跨三列。所有区块都使用本地 `content`。

::: tabs

== 示例

<Example class="surface">
  <ZUI
    id="dashboardExample" use="dashboard"
    :options="{
        grid: 3,
        gap: 12,
        blocks: [
            {id: 'pending', title: '待办', left: 0, top: 0, size: [1, 2], content: '8 项待处理'},
            {id: 'progress', title: '进度', left: 1, top: 0, size: [1, 2], content: '已完成 9 / 12 项'},
            {id: 'acceptance', title: '验收', left: 2, top: 0, size: [1, 2], content: '2 项待确认'},
            {id: 'release', title: '本周发布', left: 0, top: 2, size: [2, 3], content: '客户门户 v1.2 将于周五 15:00 发布，功能验收已完成，升级演练待确认。'},
            {id: 'team', title: '分工', left: 2, top: 2, size: [1, 3], content: {html: '需求 林悦<br>开发 陈晨<br>验收 王宁<br>发布 李航'}},
            {id: 'notice', title: '项目公告', left: 0, top: 5, size: [3, 2], content: '请在周四下班前补齐发布说明，并将验收记录附在对应任务中。'},
        ],
        blockClass: 'panel',
    }"
  />
</Example>

== HTML

```html
<div id="dashboardExample"></div>

<script>
const dashboard = new zui.Dashboard('#dashboardExample', {
    grid: 3,
    gap: 12,
    blocks: [
        {id: 'pending', title: '待办', left: 0, top: 0, size: [1, 2], content: '8 项待处理'},
        {id: 'progress', title: '进度', left: 1, top: 0, size: [1, 2], content: '已完成 9 / 12 项'},
        {id: 'acceptance', title: '验收', left: 2, top: 0, size: [1, 2], content: '2 项待确认'},
        {id: 'release', title: '本周发布', left: 0, top: 2, size: [2, 3], content: '客户门户 v1.2 将于周五 15:00 发布，功能验收已完成，升级演练待确认。'},
        {id: 'team', title: '分工', left: 2, top: 2, size: [1, 3], content: {html: '需求 林悦<br>开发 陈晨<br>验收 王宁<br>发布 李航'}},
        {id: 'notice', title: '项目公告', left: 0, top: 5, size: [3, 2], content: '请在周四下班前补齐发布说明，并将验收记录附在对应任务中。'},
    ],
    blockClass: 'panel',
});
</script>
```

:::

纯文本、Preact 节点或普通 HTML 内容会显示在 `title` 和工具栏下方，超出区块高度时可滚动。也可以传入以 `.panel` 为根元素的完整[面板](/lib/interaction/panel/)；面板会铺满区块，此时通过 `.panel-heading`、`.panel-title` 和 `.panel-body` 自行组织标题和正文，省略区块的 `title`，避免重复显示标题。

## 选项

通过选项来定义仪表盘上显示的区块或进行其他设置，选项对象支持的属性包括：

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `responsive` | `boolean` | 预留的响应式选项，可选，默认 `false` |
| `blocks` | `BlockSetting[]` | 区块定义列表，可选，默认为 `[]` |
| `grid` | `number` | 网格水平个数，可选，默认为 `3` |
| `gap` | `number` | 区块之间的间隔，可选，默认为 `16` |
| `cellHeight` | `number` | 单个网格的高度，可选，默认为 `64` |
| `cache` | `boolean` \| `string` | 是否缓存异步区块内容；传入字符串时用作缓存命名空间，默认 `true` |
| `blockFetch` | `BlockFetcher` | 区块内容的获取方式，可选，默认为 `undefined` |
| `blockDefaultSize` | `[width: number, height: number]` \| `{width: number, height: number}` | 区块的默认大小，可选，默认为 `[1, 3]` |
| `blockSizeMap` | `Record<string, [width: number, height: number] \| {width: number, height: number}>` | 区块的大小映射表，可选；默认提供 `xs`、`sm`、`md`、`lg`、`xl` 及宽/长变体 |
| `blockMenu` | `ContextMenuOptions` | 定义区块操作菜单 |
| `emptyBlockContent` | `ComponentChildren \| {html: string}` | 未加载内容的占位内容 |
| `onlyLoadVisible` | `boolean` | 是否仅在区块进入可视区后加载，默认 `true` |
| `onLayoutChange` | `(layout: Record<string, {top: number; left: number; width: number; height: number}>) => void` | 区块布局变更回调函数 |

## 预设区块尺寸

```ts
blockSizeMap: {
    xs: [1, 3],
    sm: [1, 4],
    md: [1, 5],
    lg: [1, 6],
    xl: [1, 8],
    xsWide: [2, 3],
    smWide: [2, 4],
    mdWide: [2, 5],
    lgWide: [2, 6],
    xlWide: [2, 8],
    xsLong: [3, 3],
    smLong: [3, 4],
    mdLong: [3, 5],
    lgLong: [3, 6],
    xlLong: [3, 8],
}
```

## 区块定义

仪表盘上可以显示一个或多个区块，在初始化时需要按需传入相应的内容，每个区块定义对象支持的属性包括：

| 属性 | 类型 | 说明 |
| --- | --- | --- |
| `id` | `string` | 区块的唯一标识，必须 |
| `size` | `string` \| `{width: number, height: number}` \| `[width: number, height: number]` | 区块的大小，可选，默认为 `md` |
| `left` | `number` | 区块的起始列，从 0 计数，可选 |
| `top` | `number` | 区块的起始行，从 0 计数，可选 |
| `fetch` | `BlockFetcher` | 区块内容的获取方式，可选，默认为 `undefined` |
| `title` | `string` | 区块的标题，可选，默认为 `undefined` |
| `toolbar` | `ToolbarOptions` | 区块的工具栏，可选，默认为 `undefined` |
| `placeholder` | `ComponentChildren` | 区块的占位内容，可选，默认为 `undefined` |
| `content` | `CustomContentType` | 区块的内容，可选，默认为 `undefined`，当设置为 `{html: string}` 时可以设置 HTML。 |
| `menu` | `ContextMenuOptions` | 区块的右键菜单，可选，默认为 `undefined` |

## 方法

### `load`

手动重新载入指定区块的内容。可选的 `fetcher` 会覆盖该区块当前的获取方式：

```ts
function load(id: string, fetcher?: BlockFetcher): void;
```

### `update`

更新指定区块的属性；当 `fetch` 发生变化时，区块会重新进入待加载状态：

```ts
function update(info: Partial<BlockInfo> & {id: string}, callback?: () => void): void;
```

### `add`

向仪表盘添加一个或多个区块：

```ts
function add(blocks: BlockSetting | BlockSetting[]): void;
```

### `delete`

移除指定区块：

```ts
function delete(id: string): void;
```

### `reset`

使用新的区块定义重置仪表盘，并取消旧区块的待处理加载结果：

```ts
function reset(blockSettings: BlockSetting[]): void;
```

通过原生组件实例的 `$` 属性可访问这些方法，例如 `dashboard.$?.update({id: 'pending', content: '待办已全部完成。'})`；配置远程 `fetch` 后，也可通过 `dashboard.$?.load('pending')` 重新加载区块。

### `render`

原生组件实例的 `render` 方法可传入新的选项以重新渲染仪表盘：

```ts
function render(options?: Partial<DashboardOptions>, reset?: boolean): void;
```

## API

### `BlockFetcher`

```ts
type BlockFetchUrl = string;

type BlockFetchInit = RequestInit & {url: string};

type BlockFetchFn = (id: string, block: BlockSetting) => BlockFetchInit;

type BlockFetcher = BlockFetchInit | BlockFetchUrl | BlockFetchFn;
```

### `BlockSetting`

```ts
type BlockInfo = {
    id: string | number;
    size?: string | {width: number, height: number} | [width: number, height: number];
    left?: number;
    top?: number;
    fetch?: BlockFetcher;
    title?: string;
    toolbar?: ToolbarOptions;
    placeholder?: ComponentChildren;
    content?: ComponentChildren | {html: string};
    menu?: ContextMenuOptions;
};
```

### `DashboardOptions`

```ts
type DashboardOptions =  {
    responsive?: boolean;
    blocks?: BlockSetting[];
    grid?: number;
    gap?: number;
    cellHeight?: number;
    cache?: boolean | string;
    blockFetch?: BlockFetcher;
    blockDefaultSize?: [width: number, height: number] | {width: number, height: number};
    blockSizeMap?: Record<string, [width: number, height: number] | {width: number, height: number}>;
    blockMenu?: ContextMenuOptions;
    emptyBlockContent?: ComponentChildren | {html: string};
    onlyLoadVisible?: boolean;
    onClickMenu?: (info: {item: MenuItemOptions; event: MouseEvent}, block: BlockInfo) => void;
    onLayoutChange?: (layout: Record<string, {top: number; left: number; width: number; height: number}>) => void;
    onLoad?: (info: BlockInfo) => void;
    onLoadFail?: (error: Error, info: BlockInfo) => void;
};
```
