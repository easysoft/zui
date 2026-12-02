---
category: lib/feedback
---

# 进度条

## 使用方法

使用 CSS 类 `.progress` 和 `.progress-bar` 来创建进度条，通过为 `.progress-bar` 设置 CSS `width` 来展示进度。下面以 20 项验收任务为例，完成 8 项时进度为 40%。

::: tabs

== 示例

<Example>
  <p class="mb-2">验收进度：已完成 8 / 20 项（40%）</p>
  <div class="progress">
    <div class="progress-bar" style="width: 40%"></div>
  </div>
</Example>

== HTML

```html
<p class="mb-2">验收进度：已完成 8 / 20 项（40%）</p>
<div class="progress">
  <div class="progress-bar"  style="width: 40%"></div>
</div>
```

:::

## JavaScript 组件

`ProgressBar` 同时提供原生包装器和 Preact 组件；百分比会限制在 `0` 到 `100` 之间，并带有 `progressbar` 无障碍语义。

### 原生实例

页面加载 ZUI 后，先准备容器，再创建实例：

```html
<div id="progressBarExample"></div>
```

```js
const progress = new zui.ProgressBar('#progressBarExample', {
    percent: 65, // 已完成 13 / 20 项。
    height: 20,
    width: 320,
});
```

### Preact（源码工作区）

以下入口用于 ZUI 源码工作区，需要解析 `@zui/*`、编译 TypeScript/JSX 并配置 Preact；样式通过 `@zui/progress/css` 或已加载的 ZUI CSS 提供。标准 npm 包使用 `zui` 和 `zui/css`，原生实例用法同上。

```tsx
import {ProgressBar} from '@zui/progress/react';

<ProgressBar percent={65} height={20} width={320} />
```

## 颜色主题

给 `.progress-bar` 元素添加 `.*` 等颜色[CSS工具类](/utilities/skin/utilities/solid.html)，得到各种颜色的进度条。

::: tabs

== 示例

<Example>
  <template v-for="(item, index) in zui.skin.accent" >
    <div class="progress mb-5">
      <div :class="item" class="progress-bar" :style="`width: ${(index + 1) * 10}%`"></div>
    </div>
  </template>
</Example>

== HTML

```html
<div class="progress">
  <div class="progress-bar primary" style="width: 40%"></div>
</div>
```

:::

## 圆角大小

给 `.progress` 元素添加 `.rounded-*` [CSS工具类](/utilities/borders/utilities/border-radius)，给进度条添加不同大小的圆角。

::: tabs

== 示例

<Example class="col gap-4">
  <div v-for="item in zui.skin.rounded" :class="item" class="progress h-8">
    <div class="progress-bar" style="width: 40%"></div>
  </div>
</Example>

== HTML

```html
<div class="progress rounded-full">
  <div class="progress-bar" style="width: 40%"></div>
</div>
```

:::

## 特殊效果

### 条纹效果

给 `.progress` 元素添加 `.progress-striped` 工具类，给进度条添加条纹效果。

::: tabs

== 示例

<Example>
  <div class="progress progress-striped">
    <div class="progress-bar" style="width: 40%"></div>
  </div>
</Example>

== HTML

```html
<div class="progress progress-striped">
  <div class="progress-bar"  style="width: 40%"></div>
</div>
```

:::

### 动画效果

给使用了 `progress-striped` 工具类的元素添加 `.active` 工具类,给条纹进度条添加向左滑动的动画。

::: tabs

== 示例

<Example>
  <div class="progress progress-striped active">
    <div class="progress-bar" style="width: 40%"></div>
  </div>
</Example>

== HTML

```html
<div class="progress progress-striped active">
  <div class="progress-bar" style="width: 40%"></div>
</div>
```

:::

### 堆叠效果

给 `.progress` 元素添加多个 `progress-bar` 元素，使多个进度条堆叠展示。下面的 20 项任务中，8 项已完成（40%）、4 项待复核（20%）、2 项受阻（10%），其余 6 项尚未开始（30%）。

::: tabs

== 示例

<Example>
  <div class="progress">
    <div class="progress-bar success" style="width: 40%"></div>
    <div class="progress-bar warning" style="width: 20%"></div>
    <div class="progress-bar danger" style="width: 10%"></div>
  </div>
</Example>

== HTML

```html
 <div class="progress">
   <div class="progress-bar success" style="width: 40%"></div>
   <div class="progress-bar warning" style="width: 20%"></div>
   <div class="progress-bar danger" style="width: 10%"></div>
 </div>
```

:::

## CSS 类

进度条提供了如下 CSS 类：

| 类        | 类型           | 作用  |
| ------------- |:-------------:| ----- |
| `progress`          | 实体类 | 元素作为进度条容器组件 |
| `progress-bar`      | 实体类 | 元素作为进度条组件 |
| `progress-striped`  | 工具类 | 为进度条组件启用条纹样式 |
| `active`            | 工具类 | 为条纹样式进度条组件启用动画效果 |

## CSS 变量

| 变量名称 | 变量含义 |
| -------- | -------- |
| `--progress-bg`           | 进度条组件背景颜色 |
| `--progress-bar-color`    | 进度条组件颜色     |
| `--progress-radius`       | 进度条组件圆角大小 |
| `--progress-striped-size` | 进度条组件条纹大小 |
