---
category: guide/usage
---

# 便捷组件声明


在元素上用 `zui-create` 指定已注册的组件名，ZUI 会在页面就绪后创建实例。下面的输入框会打开日期选择器。

::: tabs

== 示例

<Example>
  <div zui-create="datePicker"></div>
</Example>

== HTML

```html
<div zui-create="datePicker"></div>
```

:::

使用 `zui-create-<component>` 定义组件选项。点击下面任一项，即可看到该项的名称。

::: tabs

== 示例

<Example>
  <div zui-create zui-create-list="{items: [{text: '需求说明'}, {text: '验收清单'}], onClickItem: ({item}) => zui.Messager.show(item.text)}"></div>
</Example>

== HTML

```html
<div zui-create zui-create-list="
  {
    items: [{text: '需求说明'}, {text: '验收清单'}],
    onClickItem: ({item}) => zui.Messager.show(item.text)
  }
"></div>
```

:::

动态插入带有 `zui-create` 的元素后，在包含新元素的父容器上调用 `zui.$(container).zuiInit()`。该方法扫描容器的后代元素。
