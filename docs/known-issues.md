# 文档示例走查发现的组件缺陷

勾选项已修复。以下保留修复前的复现步骤和现象，供[浏览器回归测试](../tests/integration/component-regressions.html)对照。

## SearchBox 键盘操作

加载 jQuery 和 ZUI 标准版，在 `<input id="q" type="search">` 上可分别复现以下问题。每次从新页面开始。

* [x] **Esc 清空抛出异常。** 执行 `$('#q').searchBox({escToClear: true})`，输入 `hello` 后按 Esc。预期搜索值清空，实际仍为 `hello`，并抛出 `this.setSearch is not a function`。在 `src/js/searchbox.js` 的 `keydown` 处理器中，`this` 指向输入元素。
* [x] **单独监听回车事件不会收到通知。** 执行 `$('#q').on('onPressEnter', function () { console.log('enter'); }).searchBox()`，聚焦后按 Enter。预期输出一次 `enter`，实际没有输出。同一处理器只有在初始化选项提供 `onPressEnter` 时才分发回车事件。
* [x] **连续输入时提前触发搜索。** 将 `changeDelay` 设为 500 毫秒，输入 `a`，约 400 毫秒后再输入 `b`。预期等待最后一次输入后 500 毫秒才收到 `onSearchChange`，实际在第一次输入后约 500 毫秒即收到 `ab`。输入处理器在创建新定时器前保留了上一轮定时器。

## Calendar 日程与分类

在已初始化的日历中，取实例 `var calendar = $('#calendar').data('zui.calendar')`，用 `calendar.addEvents({id: 'meeting', title: '周会', start: new Date(), end: new Date()})` 加入日程。以下操作可分别复现。

* [x] **更新后仍显示旧标题。** 执行 `calendar.updateEvents({event: 'meeting', changes: [{change: 'title', to: '评审会'}]})`，再读 `calendar.getEvent('meeting').title`，结果仍为“周会”。`src/js/calendar.js` 的 `updateEvents` 遍历外层更新对象，未读取其中的变更列表。
* [x] **按 ID 删除会抛出异常。** 执行 `calendar.removeEvents('meeting')` 会抛出 `ReferenceError: fasle is not defined`，日程仍存在。`removeEvents` 在处理已找到的 ID 时引用了拼错的布尔值。
* [x] **初始化后无法新增日历分类。** 在同一实例调用 `calendar.addCalendars({name: 'work', color: 'blue'})`，分发 `beforeAddCalendars` 时读取 `options` 抛错，分类没有加入。`addCalendars` 将正在遍历的分类对象当作组件实例传入事件分发器。
* [x] **跨日拖动会破坏日程时长。** 加载 Droppable，启用 `dragThenDrop: true`。把 12 月 1 日 10:00 至 11:00 的日程拖到 12 月 2 日，预期结束时间为 12 月 2 日 11:00，实际为 12 月 1 日 12:00。月视图的 `drop` 回调给原结束时间加上了原日程时长。

## Pager 混用内置和自定义元素

* [x] 在 `<ul class="pager"></ul>` 上执行以下代码。预期“记录”和总页数一起显示，实际在渲染第二项时抛出 `creator.call is not a function`。`src/js/pager.js` 的 `render` 在映射中找不到内置项时尝试调用整个映射对象。

```js
$('.pager').pager({
    elements: 'custom,total_page_text',
    elementCreator: {
        custom: function () { return $('<span>记录</span>'); }
    }
});
```

## Picker 继承表单控件样式

* [x] 加载独立 Picker 后，在 `<select id="assignee" class="form-control"><option>A</option></select>` 上调用 `$('#assignee').picker({inheritFormItemClasses: true})`。预期生成的选择器保留 `form-control`，实际在初始化时抛出读取 `addClass` 的异常。`src/js/picker.js` 在创建 `$container` 前就尝试向它添加样式类。

## ColorPicker 实例的读取

* [x] 在新窗口中对 `<button id="color" type="button"></button>` 调用 `$('#color').colorPicker()`，再读 `$('#color').data('zui.colorPicker')`，结果为 `undefined`。`src/js/colorpicker.js` 使用浏览器的 `window.name` 作为 jQuery 数据键，通常是空字符串，导致公开的实例键取不到值。

## Treemap 开启排序

* [x] 用 `$('#org').treemap({data: [{id: 'team', text: '项目组'}], sort: true})` 初始化一个空的 `<div id="org"></div>`。预期展示排好序的节点，实际在首次渲染时抛出读取 `sort` 的异常，传入排序函数也会触发。`src/js/treemap.js` 的 `render` 调用无参的 `createNodes()`，后者在取默认节点数组前调用了 `nodes.sort()`。
