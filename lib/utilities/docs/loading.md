---
category: utilities/interactivity
---

# 加载指示器

## 用法

通过为元素添加 `load-indicator` 来让其拥有加载指示器的能力，通过添加或移除 `loading` 类来控制加载指示器的显示与隐藏。

::: tabs

== 示例

<Example>
  <div class="col items-start gap-3">
    <div id="loadExample" class="load-indicator relative center h-40 w-full secondary-pale" data-loading="正在加载">
      项目工单
    </div>
    <button type="button" class="btn primary" aria-controls="loadExample" aria-pressed="false"
      onclick="this.setAttribute('aria-pressed', document.getElementById('loadExample').classList.toggle('loading'))">切换加载状态</button>
  </div>
</Example>

== HTML

```html
<div class="col items-start gap-3">
  <div id="loadExample" class="load-indicator relative center h-40 w-full secondary-pale" data-loading="正在加载">
    项目工单
  </div>
  <button type="button" class="btn primary" aria-controls="loadExample" aria-pressed="false"
    onclick="this.setAttribute('aria-pressed', document.getElementById('loadExample').classList.toggle('loading'))">切换加载状态</button>
</div>
```

:::

::: tip 提示
为容器添加 `relative`，让遮罩和指示器定位在该容器内。
:::

## 加载文本

通过 `data-loading` 属性设置加载文本，文本会在加载动画下方显示，并随 `loading` 类一起显示或隐藏。

::: tabs

== 示例

<Example>
  <div class="load-indicator loading relative h-40 secondary-pale" data-loading="正在加载项目工单，请稍候。"></div>
</Example>

== HTML

```html
<div class="load-indicator loading relative h-40 secondary-pale" data-loading="正在加载项目工单，请稍候。"></div>
```

:::
