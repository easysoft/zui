---
category: utilities/interactivity
---

# 禁用

## 效果

`disabled` 类会降低元素的不透明度并应用灰度效果。原生按钮和表单控件使用 `disabled` 属性即可同时获得禁用行为和样式。

::: tabs

== 示例

<Example>
  <div class="row flex-wrap items-center gap-3">
    <span class="disabled">禁用外观</span>
    <button type="button" class="btn" disabled>禁用按钮</button>
    <label>编号 <input class="w-24 form-control" value="001" disabled></label>
  </div>
</Example>

== HTML

```html
<div class="row flex-wrap items-center gap-3">
  <span class="disabled">禁用外观</span>
  <button type="button" class="btn" disabled>禁用按钮</button>
  <label>编号 <input class="w-24 form-control" value="001" disabled></label>
</div>
```

:::

`disabled` 类只改变外观。要让指针事件穿过元素，参见[指针事件](/utilities/interactivity/utilities/pointer-events.html)。
