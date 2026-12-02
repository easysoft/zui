---
category: lib/controls
---

# 标签

标签通常用于对内容进行标记。

## 使用方法

使用 `.label` 类来获得标签的外观和交互体验，通常用在元素 `<span>` 上。

::: tabs

== 示例

<Example>
  <span class="label">待评审</span>
</Example>

== HTML

```html
<span class="label">待评审</span>
```

:::

## 外观类型

配合丰富的[CSS 工具类](/utilities/)来实现不同标签的外观。

### 常用

::: tabs

== 示例

<Example class="flex gap-4 flex-wrap" background="light-circle">
  <span class="label primary">进行中</span>
  <span class="label black rounded-none">已归档</span>
  <span class="label dark-outline rounded-full">外部协作</span>
  <span class="label success-pale">已完成</span>
</Example>

== HTML

```html
<span class="label primary">进行中</span>
<span class="label black rounded-none">已归档</span>
<span class="label dark-outline rounded-full">外部协作</span>
<span class="label success-pale">已完成</span>
```

:::

### 实心

::: tabs

== 示例

<Example class="row flex-wrap gap-3" background="light-circle">
  <span v-for="skin in zui.skin.accent" class="label capitalize" :class="skin">{{skin}}</span>
</Example>

== HTML

```html
<span class="label capitalize primary">primary</span>
<span class="label capitalize secondary">secondary</span>
<span class="label capitalize success">success</span>
<span class="label capitalize warning">warning</span>
<span class="label capitalize danger">danger</span>
<span class="label capitalize important">important</span>
<span class="label capitalize special">special</span>
<span class="label capitalize gray">gray</span>
```

:::

### 灰度

::: tabs

== 示例

<Example class="row flex-wrap gap-3" background="light-circle">
  <span v-for="skin in zui.skin.gray" class="label capitalize" :class="skin">{{skin}}</span>
</Example>

== HTML

```html
<span class="label capitalize gray-50">gray-50</span>
<span class="label capitalize gray-100">gray-100</span>
<span class="label capitalize gray-200">gray-200</span>
<span class="label capitalize gray-300">gray-300</span>
<span class="label capitalize gray-400">gray-400</span>
<span class="label capitalize gray-500">gray-500</span>
<span class="label capitalize gray-600">gray-600</span>
<span class="label capitalize gray-700">gray-700</span>
<span class="label capitalize gray-800">gray-800</span>
<span class="label capitalize gray-900">gray-900</span>
<span class="label capitalize gray-950">gray-950</span>
```

:::

### 轮廓

::: tabs

== 示例

<Example class="row flex-wrap gap-3" background="light-circle">
  <span v-for="skin in zui.skin.outline" class="label capitalize" :class="skin">{{skin}}</span>
</Example>

== HTML

```html
<span class="label capitalize outline">outline</span>
<span class="label capitalize primary-outline">primary-outline</span>
<span class="label capitalize secondary-outline">secondary-outline</span>
<span class="label capitalize success-outline">success-outline</span>
<span class="label capitalize warning-outline">warning-outline</span>
<span class="label capitalize danger-outline">danger-outline</span>
<span class="label capitalize important-outline">important-outline</span>
<span class="label capitalize special-outline">special-outline</span>
```

:::

### 浅色

::: tabs

== 示例

<Example class="row flex-wrap gap-3" background="light-circle">
  <span v-for="skin in zui.skin.pale" class="label capitalize" :class="skin">{{skin}}</span>
</Example>

== HTML

```html
<span class="label capitalize primary-pale">primary-pale</span>
<span class="label capitalize secondary-pale">secondary-pale</span>
<span class="label capitalize success-pale">success-pale</span>
<span class="label capitalize warning-pale">warning-pale</span>
<span class="label capitalize danger-pale">danger-pale</span>
<span class="label capitalize important-pale">important-pale</span>
<span class="label capitalize special-pale">special-pale</span>
<span class="label capitalize gray-50-pale">gray-50-pale</span>
<span class="label capitalize gray-100-pale">gray-100-pale</span>
<span class="label capitalize gray-200-pale">gray-200-pale</span>
<span class="label capitalize gray-300-pale">gray-300-pale</span>
<span class="label capitalize gray-400-pale">gray-400-pale</span>
<span class="label capitalize gray-500-pale">gray-500-pale</span>
<span class="label capitalize gray-600-pale">gray-600-pale</span>
<span class="label capitalize gray-700-pale">gray-700-pale</span>
<span class="label capitalize gray-800-pale">gray-800-pale</span>
<span class="label capitalize gray-900-pale">gray-900-pale</span>
<span class="label capitalize gray-950-pale">gray-950-pale</span>
```

:::

### 浅色描边

::: tabs

== 示例

<Example class="row flex-wrap gap-3" background="light-circle">
  <span v-for="skin in zui.skin.pale" class="label capitalize" :class="`${skin} ring-${skin.replace('-pale', '')}`">{{skin}}</span>
</Example>

== HTML

```html
<span class="label capitalize primary-pale ring-primary">primary-pale</span>
<span class="label capitalize secondary-pale ring-secondary">secondary-pale</span>
<span class="label capitalize success-pale ring-success">success-pale</span>
<span class="label capitalize warning-pale ring-warning">warning-pale</span>
<span class="label capitalize danger-pale ring-danger">danger-pale</span>
<span class="label capitalize important-pale ring-important">important-pale</span>
<span class="label capitalize special-pale ring-special">special-pale</span>
<span class="label capitalize gray-50-pale ring-gray-50">gray-50-pale</span>
<span class="label capitalize gray-100-pale ring-gray-100">gray-100-pale</span>
<span class="label capitalize gray-200-pale ring-gray-200">gray-200-pale</span>
<span class="label capitalize gray-300-pale ring-gray-300">gray-300-pale</span>
<span class="label capitalize gray-400-pale ring-gray-400">gray-400-pale</span>
<span class="label capitalize gray-500-pale ring-gray-500">gray-500-pale</span>
<span class="label capitalize gray-600-pale ring-gray-600">gray-600-pale</span>
<span class="label capitalize gray-700-pale ring-gray-700">gray-700-pale</span>
<span class="label capitalize gray-800-pale ring-gray-800">gray-800-pale</span>
<span class="label capitalize gray-900-pale ring-gray-900">gray-900-pale</span>
<span class="label capitalize gray-950-pale ring-gray-950">gray-950-pale</span>
```

:::

### 透明

::: tabs

== 示例

<Example class="row flex-wrap gap-3" background="light-circle">
  <span v-for="skin in zui.skin.ghost" class="label capitalize" :class="skin">{{skin}}</span>
</Example>

== HTML

```html
<span class="label capitalize ghost">ghost</span>
<span class="label capitalize primary-ghost">primary-ghost</span>
<span class="label capitalize secondary-ghost">secondary-ghost</span>
<span class="label capitalize success-ghost">success-ghost</span>
<span class="label capitalize warning-ghost">warning-ghost</span>
<span class="label capitalize danger-ghost">danger-ghost</span>
<span class="label capitalize important-ghost">important-ghost</span>
<span class="label capitalize special-ghost">special-ghost</span>
```

:::

## 尺寸

除了默认大小，标签还提供了额外的 2 种预设尺寸。

::: tabs

== 示例

<Example class="flex gap-4 flex-wrap items-end">
  <span class="label size-sm">小标签</span>
  <span class="label">普通大小</span>
  <span class="label size-lg">大标签</span>
</Example>

== HTML

```html
<span class="label size-sm">小标签</span>
<span class="label">普通大小</span>
<span class="label size-lg">大标签</span>
```

:::

## 圆角

通过工具类 `rounded-*` 来应用不同的圆角样式。

::: tabs

== 示例

<Example class="flex gap-4 flex-wrap items-end">
  <span class="label rounded-none">无圆角</span>
  <span class="label rounded-sm">小圆角</span>
  <span class="label rounded">普通圆角</span>
  <span class="label rounded-md">中等圆角</span>
  <span class="label rounded-lg">大圆角</span>
  <span class="label rounded-xl">超大圆角</span>
  <span class="label rounded-full">完整圆角</span>
</Example>

== HTML

```html
<span class="label rounded-none">无圆角</span>
<span class="label rounded-sm">小圆角</span>
<span class="label rounded">普通圆角</span>
<span class="label rounded-md">中等圆角</span>
<span class="label rounded-lg">大圆角</span>
<span class="label rounded-xl">超大圆角</span>
<span class="label rounded-full">完整圆角</span>
```

:::

## 圆点标签

当与工具类 `label-dot` 一起使用时则获得圆点标签。圆点标签同样响应尺寸类 `size-*`。

::: tabs

== 示例

<Example class="flex gap-4 items-end">
  <span class="label label-dot"></span>
  <span class="label label-dot primary"></span>
  <span class="label label-dot secondary"></span>
  <span class="label label-dot success"></span>
  <span class="label label-dot warning"></span>
  <span class="label label-dot danger"></span>
  <span class="label label-dot important"></span>
  <span class="label label-dot special"></span>
  <span class="label label-dot lighter"></span>
  <span class="label label-dot light"></span>
  <span class="label label-dot gray"></span>
  <span class="label label-dot dark"></span>
</Example>

== 尺寸

<Example class="flex gap-4 items-center">
  <span class="label label-dot size-sm"></span>
  <span class="label label-dot"></span>
  <span class="label label-dot size-lg"></span>
  <span class="label label-dot primary size-sm"></span>
  <span class="label label-dot primary"></span>
  <span class="label label-dot primary size-lg"></span>
</Example>

== HTML

```html
<span class="label label-dot"></span>
<span class="label label-dot primary"></span>
<span class="label label-dot secondary"></span>
<span class="label label-dot success"></span>
<span class="label label-dot warning"></span>
<span class="label label-dot danger"></span>
<span class="label label-dot important"></span>
<span class="label label-dot special"></span>
<span class="label label-dot lighter"></span>
<span class="label label-dot light"></span>
<span class="label label-dot gray"></span>
<span class="label label-dot dark"></span>

<span class="label label-dot size-sm"></span>
<span class="label label-dot"></span>
<span class="label label-dot size-lg"></span>
```

:::

## 与按钮组合使用

::: tabs

== 示例

<Example class="flex flex-wrap gap-4 items-end">
  <button class="btn" type="button">待办 <span class="label size-sm rounded-full">8</span></button>
  <button class="btn success-outline" type="button">已完成 <span class="label size-sm success rounded-full">24</span></button>
  <button class="btn danger-pale" type="button">未读通知 <span class="label label-dot danger"></span></button>
</Example>

== HTML

```html
<div class="flex flex-wrap gap-4 items-end">
  <button class="btn" type="button">待办 <span class="label size-sm rounded-full">8</span></button>
  <button class="btn success-outline" type="button">已完成 <span class="label size-sm success rounded-full">24</span></button>
  <button class="btn danger-pale" type="button">未读通知 <span class="label label-dot danger"></span></button>
</div>
```

:::

## CSS 类

标签提供了如下 CSS 类：

| 类        | 类型           | 作用  |
| ------------- |:-------------:| ----- |
| `label`      | 实体类 | 元素作为标签组件 |
| `label-dot`      | 工具类 | 标签使用圆形外观 |
| `size-sm`      | 工具类      |   标签使用小号尺寸 |
| `size-lg`      | 工具类      |   标签使用大号尺寸 |

`label-dot` 需要与 `label` 一起使用。圆点直径随尺寸类变化：`size-sm` 为 6px，默认为 8px，`size-lg` 为 12px。

## CSS 变量

标签提供了如下 CSS 变量：

| 变量名称               | 变量含义     | 默认值                                |
| ---------------------- | ------------ | ------------------------------------- |
| `--label-bg`           | 标签背景色   | `rgba(var(--color-canvas-rgb), .1)`   |
| `--label-color`        | 标签文字颜色 | `var(--color-gray-500)`               |
| `--label-border-color` | 标签边框颜色 | `var(--color-gray-300)`               |
| `--label-radius`       | 标签圆角     | `var(--radius)`                       |

`--label-bg` 默认取页面画布色 `--color-canvas` 的 10%。因此标签直接放在页面背景上时没有可见填充，只由边框勾勒轮廓；放在带底色的容器中时，则把容器底色朝画布色提亮或压暗约 10%。浅色主题下提亮、深色主题下压暗，两者方向相反而自洽。需要实心标签时使用 [CSS 工具类](/utilities/)中的皮肤类（如 `primary`、`success-pale`），它们会直接覆盖 `background-color`。

这些变量声明在 `.label` 上，而不是 `:root`。覆盖时需要作用到标签元素本身，例如自定义 `.label` 规则、更具体的选择器或行内 `style`；在 `:root` 上覆盖不会生效，因为元素上直接匹配的声明始终优先于继承而来的值。

```css
/* 生效 */
.label {
  --label-bg: var(--color-primary-100);
}

/* 不生效 */
:root {
  --label-bg: var(--color-primary-100);
}
```

声明在 `.label` 上还使得其中的 `var()` 在每个标签元素上求值，因此位于 `.dark`、`.light-in-dark` 等局部主题作用域内的标签，能够取到所在作用域的颜色。
