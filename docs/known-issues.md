# 文档示例走查发现的组件缺陷

## SearchBox 键盘操作

使用标准版 jQuery 和 ZUI，在 `<input id="q" type="search">` 上可分别复现以下问题。每次从新页面开始。

* **Esc 清空抛出异常。** 执行 `$('#q').searchBox({escToClear: true})`，输入 `hello` 后按 Esc。预期搜索值清空，实际仍为 `hello`，并抛出 `this.setSearch is not a function`。在 `src/js/searchbox.js` 的 `keydown` 处理器中，`this` 指向输入元素。
* **单独监听回车事件不会收到通知。** 执行 `$('#q').on('onPressEnter', function () { console.log('enter'); }).searchBox()`，聚焦后按 Enter。预期输出一次 `enter`，实际没有输出。同一处理器只有在初始化选项提供 `onPressEnter` 时才分发回车事件。
