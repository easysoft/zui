# 文档示例走查发现的组件缺陷

## SearchBox 键盘操作

使用标准版 jQuery 和 ZUI，在 `<input id="q" type="search">` 上可分别复现以下问题。每次从新页面开始。

* **Esc 清空抛出异常。** 执行 `$('#q').searchBox({escToClear: true})`，输入 `hello` 后按 Esc。预期搜索值清空，实际仍为 `hello`，并抛出 `this.setSearch is not a function`。在 `src/js/searchbox.js` 的 `keydown` 处理器中，`this` 指向输入元素。
* **单独监听回车事件不会收到通知。** 执行 `$('#q').on('onPressEnter', function () { console.log('enter'); }).searchBox()`，聚焦后按 Enter。预期输出一次 `enter`，实际没有输出。同一处理器只有在初始化选项提供 `onPressEnter` 时才分发回车事件。

## Calendar 日程修改与删除

在已初始化的日历中，取实例 `var calendar = $('#calendar').data('zui.calendar')`，用 `calendar.addEvents({id: 'meeting', title: '周会', start: new Date(), end: new Date()})` 加入日程。以下操作可分别复现。

* **更新后仍显示旧标题。** 执行 `calendar.updateEvents({event: 'meeting', changes: [{change: 'title', to: '评审会'}]})`，再读 `calendar.getEvent('meeting').title`，结果仍为“周会”。`src/js/calendar.js` 的 `updateEvents` 遍历外层更新对象，未读取其中的变更列表。
* **按 ID 删除会抛出异常。** 执行 `calendar.removeEvents('meeting')` 会抛出 `ReferenceError: fasle is not defined`，日程仍存在。`removeEvents` 在处理已找到的 ID 时引用了拼错的布尔值。

## Pager 混用内置和自定义元素

在 `<ul class="pager"></ul>` 上执行以下代码。预期“记录”和总页数一起显示，实际在渲染第二项时抛出 `creator.call is not a function`。`src/js/pager.js` 的 `render` 在映射中找不到内置项时尝试调用整个映射对象。

```js
$('.pager').pager({
    elements: 'custom,total_page_text',
    elementCreator: {
        custom: function () { return $('<span>记录</span>'); }
    }
});
```

## Picker 继承表单控件样式

加载独立 Picker 后，在 `<select id="assignee" class="form-control"><option>A</option></select>` 上调用 `$('#assignee').picker({inheritFormItemClasses: true})`。预期生成的选择器保留 `form-control`，实际在初始化时抛出读取 `addClass` 的异常。`src/js/picker.js` 在创建 `$container` 前就尝试向它添加样式类。
