---
category: lib/data
---

# 日历

日历（Calendar）以月视图的形式展示一段时间范围内的日历事件，支持多日历集（Category）分组、事件着色、头部导航与自定义操作栏，常用于待办、日程、排班等场景。

## 使用方法

通过 `new zui.Calendar(element, options)` 在指定容器内渲染一个日历，最少只需要传入 `events` 数据。本例展示本月的工作和个人日程。6 日的原型评审和设计交接各有开始时间，驻场调研和版本发布则通过 `allDay: true` 标记为全天。

::: tabs

== 示例

<Example>
  <ZUI id="calendarBasic" use="calendar" :options="{headerTitle: '我的日程', date: today, events: basicEvents}" />
</Example>

== HTML

```html
<div id="calendarBasic"></div>

<script>
const today = new Date();
const year = today.getFullYear();
const month = today.getMonth();

function dateInMonth(day, hour = 0, minute = 0) {
    return new Date(year, month, day, hour, minute);
}

new zui.Calendar('#calendarBasic', {
    headerTitle: '我的日程',
    date: today,
    events: [
        {id: 'planning', title: '迭代规划', start: dateInMonth(2, 10)},
        {id: 'interview', title: '工单访谈', start: dateInMonth(4, 14, 30), color: 'var(--color-warning-500)'},
        {id: 'review', title: '原型评审', start: dateInMonth(6, 10)},
        {id: 'handoff', title: '设计交接', start: dateInMonth(6, 15)},
        {id: 'visit', title: '驻场调研', start: dateInMonth(9), allDay: true, color: 'var(--color-warning-500)'},
        {id: 'training', title: '现场培训', start: dateInMonth(10, 10), color: 'var(--color-warning-500)'},
        {id: 'book-club', title: '读书会', start: dateInMonth(12, 19, 30), color: 'var(--color-special-500)'},
        {id: 'integration', title: '接口联调', start: dateInMonth(15, 14)},
        {id: 'acceptance', title: '用户验收', start: dateInMonth(18, 10)},
        {id: 'release', title: '版本发布', start: dateInMonth(21), allDay: true, color: 'var(--color-success-500)'},
        {id: 'follow-up', title: '客户回访', start: dateInMonth(24, 15, 30)},
        {id: 'badminton', title: '羽毛球', start: dateInMonth(27, 19), color: 'var(--color-special-500)'},
        {id: 'retro', title: '月末复盘', start: new Date(year, month + 1, 0, 16)},
        {id: 'meeting', title: '迭代周会', start: dateInMonth(today.getDate(), 9, 30)},
    ],
});
</script>
```

:::

## 引入

### 通过 npm

标准 npm 包从 `zui` 导入日历，并通过 `zui/css` 加载样式。以下示例沿用上方的 `#calendarBasic` 容器，与全局对象用法选择一种初始化方式即可。

```js
import {Calendar} from 'zui';
import 'zui/css';

const calendar = new Calendar('#calendarBasic', {
    events: [{id: 'meeting', title: '项目周会', start: new Date().setHours(9, 30, 0, 0)}],
});
```

### 通过全局对象

```js
const calendar = new zui.Calendar(element, options);
```

## 头部与操作栏

通过 `headerTitle` 设置标题，通过 `headerActions` 配置头部右侧的操作按钮（基于[工具栏](/lib/navigation/toolbar/)）。点击“今日安排”可查看示例会议的时间。

::: tabs

== 示例

<Example>
  <ZUI
    id="calendarHeader" use="calendar"
    :options="{
        headerTitle: '团队日历',
        headerActions: [
            {text: '今日安排', btnType: 'primary', onClick: showSchedule},
        ],
        events: [
            {id: '1', title: '移动端工单需求评审', start: new Date().setHours(9, 30, 0, 0)},
        ],
    }"
  />
</Example>

== HTML

```html
<style>
#calendarHeader .calendar-header { flex-wrap: wrap; }
</style>

<div id="calendarHeader"></div>

<script>
new zui.Calendar('#calendarHeader', {
    headerTitle: '团队日历',
    headerActions: [
        {text: '今日安排', btnType: 'primary', onClick: () => zui.Messager.show('09:30 · 移动端工单需求评审')},
    ],
    events: [
        {id: '1', title: '移动端工单需求评审', start: new Date().setHours(9, 30, 0, 0)},
    ],
});
</script>
```

:::

## 日历集分组

通过 `categories` 定义多个日历集，每个事件通过 `category` 字段关联到对应日历集；未指定 `category` 的事件会归入 `defaultCategory`（默认 `DEFAULT`）。日历集的 `color` 会作为关联事件的默认颜色。

::: tabs

== 示例

<Example>
  <ZUI
    id="calendarCategories" use="calendar"
    :options="{
        headerTitle: '多日历集',
        categories: [
            {id: 'work',     name: '工作', color: 'var(--color-primary-500)'},
            {id: 'personal', name: '个人', color: 'var(--color-success-500)'},
            {id: 'travel',   name: '出行', color: 'var(--color-warning-500)'},
        ],
        events: [
            {id: '1', title: '版本发布',   category: 'work',     start: new Date().setHours(9, 30, 0, 0)},
            {id: '2', title: '下班后游泳',       category: 'personal', start: new Date().setHours(19, 0, 0, 0) + 86400000},
            {id: '3', title: '北京客户现场调研',   category: 'travel',   start: new Date().setHours(9, 30, 0, 0) + 2 * 86400000, allDay: true},
        ],
    }"
  />
</Example>

== HTML

```html
<div id="calendarCategories"></div>

<script>
new zui.Calendar('#calendarCategories', {
    headerTitle: '多日历集',
    categories: [
        {id: 'work',     name: '工作', color: 'var(--color-primary-500)'},
        {id: 'personal', name: '个人', color: 'var(--color-success-500)'},
        {id: 'travel',   name: '出行', color: 'var(--color-warning-500)'},
    ],
    events: [
        {id: '1', title: '版本发布',   category: 'work',     start: new Date().setHours(9, 30, 0, 0)},
        {id: '2', title: '下班后游泳',       category: 'personal', start: new Date().setHours(19, 0, 0, 0) + 86400000},
        {id: '3', title: '北京客户现场调研',   category: 'travel',   start: new Date().setHours(9, 30, 0, 0) + 2 * 86400000, allDay: true},
    ],
});
</script>
```

:::

## 自定义事件样式

通过事件自身的 `color` 与 `background` 可覆盖日历集的默认颜色，通过 `icon` 可在事件前添加图标。

```html
<div id="calendarStyle"></div>

<script>
new zui.Calendar('#calendarStyle', {
    headerTitle: '自定义事件样式',
    events: [
        {id: 'report', title: '提交发布验收报告', start: new Date().setHours(9, 30, 0, 0), icon: {"className": "example-icon example-icon-bell", "style": {"display": "inline-block", "width": "1em", "height": "1em", "backgroundColor": "currentColor", "mask": "url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M5%208a7%207%200%200%201%2014%200v8l3%203H2l3-3zM9%2022h6%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"}}, color: 'var(--color-danger-500)'},
        {id: 'accepted', title: '客户门户验收通过', start: new Date().setHours(14, 0, 0, 0), background: 'var(--color-success-500)', color: '#fff'},
    ],
});
</script>
```

## 自定义事件渲染

通过 `eventRender` 拦截每个事件项的渲染，返回新的[列表项](/lib/data/list/)属性进行覆盖；返回 `false` 可隐藏该事件。下面用 `text` 为事件文字添加日历集名称，并隐藏已取消的评审。

```html
<div id="calendarRender"></div>

<script>
new zui.Calendar('#calendarRender', {
    categories: [{id: 'work', name: '工作'}],
    events: [
        {id: 'meeting', title: '项目周会', category: 'work', start: new Date().setHours(9, 30, 0, 0)},
        {id: 'cancelled', title: '已取消的评审', category: 'work', start: new Date().setHours(14, 0, 0, 0), data: {cancelled: true}},
    ],
    eventRender(event, category) {
        if (event.data?.cancelled) return false;
        return {text: `[${category.name}] ${event.title}`};
    },
});
</script>
```

## 点击交互

`onClickDay` 与 `onClickEvent` 分别响应日期格与事件项的点击。回调函数内 `this` 指向 Calendar 实例，可以调用其方法获取上下文。点击日期、事件或切换月份后，下方文字会显示结果。

```html
<div id="calendarInteractions"></div>
<p id="calendarInteractionStatus" role="status">点击日期或事件查看结果。</p>

<script>
const calendarStatus = document.getElementById('calendarInteractionStatus');
new zui.Calendar('#calendarInteractions', {
    categories: [{id: 'work', name: '工作'}],
    events: [
        {id: 'meeting', title: '项目周会', category: 'work', start: new Date().setHours(9, 30, 0, 0)},
    ],
    onClickDay(date) {
        const dayEvents = this.getDayEvents(date);
        calendarStatus.textContent = `${date.toLocaleDateString()}：共 ${dayEvents.length} 个事件。`;
    },
    onClickEvent(event, category) {
        calendarStatus.textContent = `已选择：${event.title}（${category.name}）。`;
    },
    onSwitchDate(date) {
        calendarStatus.textContent = `当前月份：${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}。`;
    },
});
</script>
```

## 选项

| 名称 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `date` | `DateLike` | 当前时间 | 初始展示的日期 |
| `view` | `'month' \| 'week' \| 'day'` | `'month'` | 视图模式（当前实现以月视图为主） |
| `events` | `CalendarEvent[]` | `[]` | 日历事件数据 |
| `categories` | `CalendarCategory[]` | `[]` | 日历集数据 |
| `defaultCategory` | `string` | `'DEFAULT'` | 未指定 `category` 的事件归属的日历集 ID |
| `readonly` | `boolean` | `false` | 是否只读 |
| `weekStart` | `number` | `1` | 一周从星期几开始（0 表示周日，1 表示周一） |
| `dateFormat` | `string \| (date) => string` | `'yyyy-MM-dd'` | 日期格式 |
| `monthFormat` | `string \| (date) => string` | `'yyyy-MM'` | 月份格式 |
| `maxEventCount` | `number` | `5` | 单日格内最多展示的事件数，超出折叠为「更多」 |
| `headerTitle` | `CustomContentType` | — | 头部标题，可为字符串、VNode 或渲染函数 |
| `headerActions` | `ToolbarSetting` | — | 头部右侧操作栏，参考 [工具栏](/lib/navigation/toolbar/) |
| `headerProps` | `Partial<CalendarHeaderProps>` | — | 头部组件附加属性 |
| `actions` | `ToolbarSetting` | — | 全局操作配置 |
| `eventRender` | `function` | — | 自定义事件项渲染，返回 `false` 可隐藏 |
| `onClickEvent` | `(event, category, e) => void` | — | 事件项点击回调 |
| `onClickDay` | `(date, e) => void` | — | 日期格点击回调 |
| `onSwitchDate` | `(date, mode) => void` | — | 切换日期回调 |

## 实例方法

| 方法 | 说明 |
| --- | --- |
| `switchDate(date)` | 切换当前展示的日期 |
| `getDayEvents(date)` | 获取指定日期的全部事件 |
| `getEvent(id)` | 按 ID 查找事件 |
| `getCategory(id)` | 按 ID 查找日历集 |
| `modifyEvents(events)` | 增量更新事件（与已有数据按 `id` 合并） |
| `modifyCategories(categories)` | 增量更新日历集 |
| `clickEvent(eventID, mouseEvent)` | 触发事件项点击行为，等价于用户点击对应事件 |
| `clickDay(dateStr, mouseEvent)` | 触发日期格点击行为，等价于用户点击对应日期 |

## 数据结构

文档中的 `DateLike` 类型来自 `@zui/helpers`，可接受以下任意形式：

- `Date` 对象
- 时间戳数字（毫秒，例如 `Date.now()`）
- 可被 `new Date(...)` 识别的字符串（例如 `'2026-05-28'`）

### `CalendarEvent`

```ts
type CalendarEvent = {
    /** 唯一标识 */
    id: string;
    /** 标题 */
    title: string;
    /** 所属日历集 ID */
    category?: string;
    /** 是否全天事件 */
    allDay?: boolean;
    /** 描述 */
    desc?: string;
    /** 开始时间 */
    start: DateLike;
    /** 结束时间 */
    end?: DateLike;
    /** 文字颜色 */
    color?: string;
    /** 背景颜色 */
    background?: string;
    /** 图标 */
    icon?: IconType;
    /** 是否只读 */
    readonly?: boolean;
    /** 是否隐藏 */
    hidden?: boolean;
    /** 排序 */
    order?: number;
    /** 自定义数据 */
    data?: Record<string, unknown>;
};
```

### `CalendarCategory`

```ts
type CalendarCategory = {
    /** 唯一标识 */
    id: string;
    /** 名称 */
    name?: string;
    /** 描述 */
    desc?: string;
    /** 默认文字颜色 */
    color?: string;
    /** 默认背景颜色 */
    background?: string;
    /** 默认图标 */
    icon?: IconType;
    /** 该日历集下的事件（与 `events` 选项中的事件一并合并） */
    events?: CalendarEvent[];
    /** 是否只读 */
    readonly?: boolean;
    /** 排序 */
    order?: number;
    /** 是否隐藏 */
    hidden?: boolean;
    /** 自定义数据 */
    data?: Record<string, unknown>;
};
```

## CSS 类

| 类 | 作用 |
| --- | --- |
| `calendar` | 日历根元素 |
| `calendar-header` | 头部容器 |
| `calendar-header-title` | 头部标题 |
| `calendar-header-nav` | 头部导航按钮（今天 / 上月 / 下月） |
| `calendar-header-actions` | 头部右侧操作栏 |
| `calendar-body` | 日历主体容器 |
| `calendar-month-view` | 月视图容器 |
| `calendar-month-view-row` | 月视图周行 |
| `calendar-month-view-day` | 月视图日期格 |
| `calendar-month-view-day.is-today` | 当天日期格 |
| `calendar-month-view-day.is-out-month` | 非当月日期格 |
| `calendar-event-list-item` | 事件项 |
| `calendar-event-list-item-more` | 「更多事件」入口 |

## CSS 变量

| 变量 | 作用 | 默认值 |
| --- | --- | --- |
| `--calendar-event-color` | 事件项的默认主题色 | `var(--color-primary-500)` |

<script setup>
const today = new Date();
const year = today.getFullYear();
const month = today.getMonth();

function dateInMonth(day, hour = 0, minute = 0) {
    return new Date(year, month, day, hour, minute);
}

const basicEvents = [
    {id: 'planning', title: '迭代规划', start: dateInMonth(2, 10)},
    {id: 'interview', title: '工单访谈', start: dateInMonth(4, 14, 30), color: 'var(--color-warning-500)'},
    {id: 'review', title: '原型评审', start: dateInMonth(6, 10)},
    {id: 'handoff', title: '设计交接', start: dateInMonth(6, 15)},
    {id: 'visit', title: '驻场调研', start: dateInMonth(9), allDay: true, color: 'var(--color-warning-500)'},
    {id: 'training', title: '现场培训', start: dateInMonth(10, 10), color: 'var(--color-warning-500)'},
    {id: 'book-club', title: '读书会', start: dateInMonth(12, 19, 30), color: 'var(--color-special-500)'},
    {id: 'integration', title: '接口联调', start: dateInMonth(15, 14)},
    {id: 'acceptance', title: '用户验收', start: dateInMonth(18, 10)},
    {id: 'release', title: '版本发布', start: dateInMonth(21), allDay: true, color: 'var(--color-success-500)'},
    {id: 'follow-up', title: '客户回访', start: dateInMonth(24, 15, 30)},
    {id: 'badminton', title: '羽毛球', start: dateInMonth(27, 19), color: 'var(--color-special-500)'},
    {id: 'retro', title: '月末复盘', start: new Date(year, month + 1, 0, 16)},
    {id: 'meeting', title: '迭代周会', start: dateInMonth(today.getDate(), 9, 30)},
];

function showSchedule() {
    window.zui.Messager.show('09:30 · 移动端工单需求评审');
}
</script>

<style scoped>
#calendarHeader :deep(.calendar-header) { flex-wrap: wrap; }
</style>
