---
category: guide/helpers
---

# Cash（jQuery）扩展

ZUI 3 通过 `zui.$` 提供 [Cash](https://github.com/fabiospampinato/cash) 和组件插件。Cash 实现了常用的 jQuery API，具体差异见[迁移指南](https://github.com/fabiospampinato/cash/blob/master/docs/migration_guide.md)。

## Cash 组件调用方式

### 获取组件实例 `$.fn.zui`

**定义：**

```ts
/* 获取元素上最近创建的组件实例。 */
$(selector).zui();

/* 获取元素上全部组件实例的映射。 */
$(selector).zui(true);

/* 按已注册的名称查找当前元素或最近祖先上的组件实例。 */
$(selector).zui(componentName);

/* 当元素上被初始化了多个同名组件实例的情况下，获取元素上指定名称的最后一个符合特定 key 组件实例，当前元素没有对应实例时，自动向父级元素查找，直到找到。 */
$(selector).zui(componentName, key);

/* 当元素上被初始化了多个同名组件实例的情况下，获取所有指定名称的组件实例。 */
$(selector).zui(componentName, true);
```

下面在导航元素上创建组件，再取回同一个实例更新菜单：

```html
<nav id="cashNav"></nav>
<script>
new zui.Nav('#cashNav', {items: [{text: '项目概览'}]});
const nav = zui.$('#cashNav').zui();
nav.render({items: [{text: '项目概览'}, {text: '任务看板'}]});
</script>
```

### 初始化组件实例或调用组件方法

使用 `zui.defineFn(组件名)` 注册对应的 Cash 插件方法，每种组件在应用入口注册一次即可。

**定义：**

```ts
/* 无选项形式在元素上初始化一个组件。 */
$(selector).componentName();

/* 指定选项在元素上初始化一个组件。 */
$(selector).componentName(options);

/* 当元素上已经有被初始化的组件，则会使用选项调用 render 方法。 */
$(selector).componentName(renderOptions);

/* 调用组件实例上的方法，或者组件实例 $ 对象上的方法。 */
$(selector).componentName(methodName);

/* 调用组件实例上的方法并指定方法参数。 */
$(selector).componentName(methodName, ...args);
```

下面用插件方法初始化下拉选择器。点击按钮后，可通过插件调用实例方法：

```html
<div id="cashPicker"></div>
<button id="cashSelect" type="button" class="btn">选择禅道</button>
<script>
zui.defineFn('picker');
const $picker = zui.$('#cashPicker');
$picker.picker({items: [{value: 'zentao', text: '禅道'}, {value: 'zui', text: 'ZUI'}]});
document.querySelector('#cashSelect').addEventListener('click', () => {
    $picker.picker('setValue', 'zentao');
});
</script>
```

组件卸载前可调用 `$picker.picker('destroy')` 销毁实例。

## 辅助方法

### `$.fn.resize()` 监听元素尺寸变化

::: info 定义：

```ts
$.fn.resize(callback: ResizeObserverCallback): ResizeObserver;
```

**参数**：

* `callback`：回调函数，定义为 `(entries: ResizeObserverEntry[], observer: ResizeObserver): void;`。

**返回值**：`ResizeObserver`：[ResizeObserver](https://developer.mozilla.org/en-US/docs/Web/API/ResizeObserver) 对象。

:::
