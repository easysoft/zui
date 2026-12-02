---
category: lib/feedback
---

# 环形进度条

环形进度条生成器允许通过 JS 动态创建一个环形进度条。

## 使用方法

### 简单使用

::: tabs

== 示例

<Example>
  <p>验收尚未开始：0 / 8 项</p>
  <div zui-create="ProgressCircle"></div>
</Example>

== HTML

```html
<p>验收尚未开始：0 / 8 项</p>
<div id="progressCircleExample"></div>

<script>
const progressCircle = new zui.ProgressCircle('#progressCircleExample');
</script>
```

:::

### 指定参数

::: tabs

== 示例

<Example>
  <p>验收进度：已通过 6 / 8 项（75%）</p>
  <div zui-create="ProgressCircle" data-text="6/8" data-percent="75" data-size="128" data-circle-color="var(--color-success-500)"></div>
</Example>

== HTML

```html
<p>验收进度：已通过 6 / 8 项（75%）</p>
<div id="progressCircleExample"></div>

<script>
const progressCircle = new zui.ProgressCircle('#progressCircleExample', {
    percent: 75,
    text: '6/8',
    size: 128,
    circleColor: 'var(--color-success-500)',
});
</script>
```

:::

## 选项

<Props>
/** SVG 元素 CSS 类名。 */
className?: string;

/** 百分比。 */
percent?: number;

/** 环形进度条的尺寸（长和宽相等）。 */
size?: number;

/** 环形部分的宽度，如果指定为小于 1 的数，则按 size 的比例取值。 */
circleWidth?: number;

/** 环形部分的背景色。 */
circleBg?: string;

/** 环形部分的前景色。 */
circleColor?: string;

/** 是否在中间区域显示百分比文本，或者直接指定要显示的文本。 */
text?: string | boolean;

/** 百分比文本的样式。 */
textStyle?: string | JSX.CSSProperties;

/** 百分比文本的 X 坐标。 */
textX?: number;

/** 百分比文本的 Y 坐标。 */
textY?: number;
</Props>
