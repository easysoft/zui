---
category: utilities/interactivity
---

# 状态响应

## 效果

通过为元素添加工具类 `state` 让按钮在指针悬停、按下或键盘聚焦时显示相应样式。

::: tabs
== 示例

<Example class="col gap-2 items-start">
  <button type="button">普通按钮</button>
  <button type="button" class="state">交互状态</button>
  <div>普通 DIV</div>
  <div class="state">State DIV</div>
  <button type="button" class="state" disabled>禁用状态</button>
  <button type="button" class="btn active">激活状态</button>
</Example>

== HTML

```html
<button type="button">普通按钮</button>
<button type="button" class="state">交互状态</button>
<div>普通 DIV</div>
<div class="state">State DIV</div>
<button type="button" class="state" disabled>禁用状态</button>
<button type="button" class="btn active">激活状态</button>
```
:::

::: tip 提示
在按钮（`.btn`）和导航中的链接（`.item > a` ）已经默认应用了 `state` 工具类，无需再次添加。
:::
