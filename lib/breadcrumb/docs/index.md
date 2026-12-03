---
category: lib/navigation
---

# 面包屑

## 基本使用

使用类 `.breadcrumb` 来实现面包屑，用有序列表表示页面层级，用 `aria-current="page"` 标记当前页。

::: tabs

== 示例

<Example>
  <ol class="breadcrumb">
    <li><a :href="withBase('/')">首页</a></li>
    <li><a :href="withBase('/lib/components/')">组件</a></li>
    <li class="active" aria-current="page">面包屑</li>
  </ol>
</Example>

== HTML

```html
<ol class="breadcrumb">
  <li><a href="/">首页</a></li>
  <li><a href="/lib/components/">组件</a></li>
  <li class="active" aria-current="page">面包屑</li>
</ol>
```

:::

## CSS 类

面包屑提供了如下 CSS 类

| 类        | 类型           | 作用  |
| ------------- |:-------------:| ----- |
| `breadcrumb`      | 实体类 | 元素作为面包屑组件 |

## CSS 变量

| 变量名称 | 变量含义 |
| -------- | -------- |
| `--breadcrumb-divider`           | 层级间的分隔符，默认为 `"/"` |
| `--breadcrumb-divider-color`     | 面包屑分割元素颜色 |
| `--breadcrumb-color-active`      | 面包屑选中态元素颜色 |

<script setup>
import {withBase} from 'vitepress';
</script>
