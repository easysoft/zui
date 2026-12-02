---
category: utilities/effects
---

# 动画

## 旋转

使用 `animate-spin` 给元素添加旋转动画效果。

<Example>
  <button type="button" class="btn">
    <i class="animate-spin spinner"></i> 加载中
  </button>
</Example>

```html
<button type="button" class="btn">
  <i class="animate-spin spinner"></i> 加载中
</button>
```

## 水波纹

使用 `animate-ping` 给元素添加水波纹动画。

<Example>
  <span class="inline-flex items-center gap-2">
    <span class="animate-ping w-2 h-2 success circle" aria-hidden="true"></span> 在线
  </span>
</Example>

```html
<span class="inline-flex items-center gap-2">
  <span class="animate-ping w-2 h-2 success circle" aria-hidden="true"></span> 在线
</span>
```

## 脉冲

使用 `animate-pulse` 给元素添加脉冲动画。

<Example>
  <div class="animate-pulse row gap-4 w-full p-4">
    <div class="w-16 h-16 shrink-0 gray-pale circle">
    </div>
    <div class="flex-1 min-w-0">
      <div class="h-4 w-1/2 gray-pale mb-2 rounded"></div>
      <div class="h-4 w-full gray-pale mb-2 rounded"></div>
      <div class="h-4 w-2/3 gray-pale rounded"></div>
    </div>
  </div>
</Example>

```html
<div class="animate-pulse row gap-4 w-full p-4">
  <div class="w-16 h-16 shrink-0 gray-pale circle">
  </div>
  <div class="flex-1 min-w-0">
    <div class="h-4 w-1/2 gray-pale mb-2 rounded"></div>
    <div class="h-4 w-full gray-pale mb-2 rounded"></div>
    <div class="h-4 w-2/3 gray-pale rounded"></div>
  </div>
</div>
```

## 弹跳

使用 `animate-bounce` 给元素添加弹跳动画。

<Example>
  <button type="button" class="btn success">
    <i class="animate-bounce chevron-down"></i> 下载
  </button>
</Example>

```html
<button type="button" class="btn success">
  <i class="animate-bounce chevron-down"></i> 下载
</button>
```
