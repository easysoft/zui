---
category: utilities/interactivity
---

# 指针事件

## 效果

点击复选框可对比两种指针命中方式。`pointer-events-none` 让指针穿过元素，两项仍可用 Tab 键聚焦并按空格切换。

::: tabs

== 示例

<Example>
  <div class="col items-start gap-3">
    <div class="row items-center gap-2">
      <input type="checkbox" class="pointer-events-auto" aria-labelledby="pointerAutoLabel">
      <span id="pointerAutoLabel">pointer-events-auto</span>
    </div>
    <div class="row items-center gap-2">
      <input type="checkbox" class="pointer-events-none" aria-labelledby="pointerNoneLabel">
      <span id="pointerNoneLabel">pointer-events-none</span>
    </div>
  </div>
</Example>

== HTML

```html
<div class="col items-start gap-3">
  <div class="row items-center gap-2">
    <input type="checkbox" class="pointer-events-auto" aria-labelledby="pointerAutoLabel">
    <span id="pointerAutoLabel">pointer-events-auto</span>
  </div>
  <div class="row items-center gap-2">
    <input type="checkbox" class="pointer-events-none" aria-labelledby="pointerNoneLabel">
    <span id="pointerNoneLabel">pointer-events-none</span>
  </div>
</div>
```

:::
