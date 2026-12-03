---
category: lib/navigation
---

# 菜单

菜单用于展示一个操作列表，也可以用于构建更复杂的组件，例如右键菜单、下拉菜单等。如果需要通过 JS 动态创建菜单，可以使用[菜单生成器](/lib/navigation/menu/js.html)

## 使用方法

使用类 `.menu` 和 `.menu-item` 按照如下结构来构建一个静态菜单：

::: tabs

== 示例

<Example background="light-grid">
  <menu class="menu w-32">
    <li class="menu-item"><a>剪切</a></li>
    <li class="menu-item"><a>复制</a></li>
    <li class="menu-item"><a>粘贴</a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu w-32">
  <li class="menu-item"><a>剪切</a></li>
  <li class="menu-item"><a>复制</a></li>
  <li class="menu-item"><a>粘贴</a></li>
</menu>
```

:::

## 弹出层外观

给 `.menu` 添加 `.popup`，菜单就会带有圆角、背景和阴影。需要点击按钮展开菜单并将其定位在按钮旁时，参见[下拉菜单](/lib/navigation/dropdown/)。

::: tabs

== 示例

<Example background="light-grid">
  <menu class="menu popup w-32">
    <li class="menu-item"><a :href="withBase('/guide/start/')">快速开始</a></li>
    <li class="menu-item"><a :href="withBase('/lib/components/')">组件总览</a></li>
    <li class="menu-item"><a :href="withBase('/utilities/')">CSS 工具类</a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu popup w-32">
  <li class="menu-item"><a href="/guide/start/">快速开始</a></li>
  <li class="menu-item"><a href="/lib/components/">组件总览</a></li>
  <li class="menu-item"><a href="/utilities/">CSS 工具类</a></li>
</menu>
```

:::

## 标题

使用类 `.menu-heading` 来创建一个标题：

::: tabs

== 示例

<Example>
  <menu class="menu w-32">
    <li class="menu-heading">更多操作</li>
    <li class="menu-item"><a>剪切</a></li>
    <li class="menu-item"><a>复制</a></li>
    <li class="menu-item"><a>粘贴</a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu w-32">
  <li class="menu-heading">更多操作</li>
  <li class="menu-item"><a>剪切</a></li>
  <li class="menu-item"><a>复制</a></li>
  <li class="menu-item"><a>粘贴</a></li>
</menu>
```

:::

## 分割线

使用类 `.divider` 来添加一个分割线：

::: tabs

== 示例

<Example>
  <menu class="menu w-32">
    <li class="menu-item"><a>剪切</a></li>
    <li class="divider"></li>
    <li class="menu-item"><a>复制</a></li>
    <li class="menu-item"><a>粘贴</a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu w-32">
  <li class="menu-item"><a>剪切</a></li>
  <li class="divider"></li>
  <li class="menu-item"><a>复制</a></li>
  <li class="menu-item"><a>粘贴</a></li>
</menu>
```

:::

## 包含图标

可以在菜单项内添加图标，但如果是部分菜单项拥有图标，可以通过为 `.menu` 添加工具类 `.has-icons` 来让图标以及文本进行对齐：

::: tabs

== 示例

<Example>
  <menu class="menu has-icons w-32">
    <li class="menu-item"><a><i class="item-icon i-copy"></i> <div class="item-content">复制</div></a></li>
    <li class="menu-item"><a><i class="item-icon"></i> <div class="item-content">粘贴</div></a></li>
    <li class="menu-item"><a><i class="item-icon"></i><div class="item-content">剪切</div></a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu has-icons w-32">
  <li class="menu-item"><a><i class="item-icon i-copy"></i> <div class="item-content">复制</div></a></li>
  <li class="menu-item"><a><i class="item-icon"></i> <div class="item-content">粘贴</div></a></li>
  <li class="menu-item"><a><i class="item-icon"></i><div class="item-content">剪切</div></a></li>
</menu>
```

:::

## 禁用的菜单项

为 `.menu-item` 添加工具类 `.disabled` 来将菜单项禁用：

::: tabs

== 示例

<Example>
  <menu class="menu w-32">
    <li class="menu-item"><a>复制</a></li>
    <li class="menu-item disabled"><a>粘贴</a></li>
    <li class="menu-item"><a>剪切</a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu w-32">
  <li class="menu-item"><a>复制</a></li>
  <li class="menu-item disabled"><a>粘贴</a></li>
  <li class="menu-item"><a>剪切</a></li>
</menu>
```

:::

## 标记激活项

为 `.menu-item` 内的 `<a>` 元素添加工具类 `.active` 来将菜单项标记为激活状态：

::: tabs

== 示例

<Example>
  <menu class="menu w-32">
    <li class="menu-item"><a>复制</a></li>
    <li class="menu-item"><a class="active">粘贴</a></li>
    <li class="menu-item"><a>剪切</a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu w-32">
  <li class="menu-item"><a>复制</a></li>
  <li class="menu-item"><a class="active">粘贴</a></li>
  <li class="menu-item"><a>剪切</a></li>
</menu>
```

:::

## 标记选中项

为 `.menu-item` 内的 `<a>` 元素添加工具类 `.selected` 来将菜单项标记为选中状态：

::: tabs

== 示例

<Example>
  <menu class="menu w-32">
    <li class="menu-item"><a>复制</a></li>
    <li class="menu-item"><a class="selected">粘贴</a></li>
    <li class="menu-item"><a>剪切</a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu w-32">
  <li class="menu-item"><a>复制</a></li>
  <li class="menu-item"><a class="selected">粘贴</a></li>
  <li class="menu-item"><a>剪切</a></li>
</menu>
```

:::

## 尾部图标

直接将图标 `.icon` 元素添加到菜单项 `.menu-item` 内尾部，图标将自动靠右侧对齐：

::: tabs

== 示例

<Example>
  <menu class="menu w-32">
    <li class="menu-item"><a class="active">已复制 <i class="text-success i-check"></i></a></li>
    <li class="menu-item"><a>粘贴</a></li>
    <li class="menu-item"><a>剪切</a></li>
    <li class="menu-item"><a>更多 <i class="caret-right"></i></a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu w-32">
  <li class="menu-item"><a class="active">已复制 <i class="text-success i-check"></i></a></li>
  <li class="menu-item"><a>粘贴</a></li>
  <li class="menu-item"><a>剪切</a></li>
  <li class="menu-item"><a>更多 <i class="caret-right"></i></a></li>
</menu>
```

:::

## 自定义菜单项

可以在 `.menu` 内放置头像、身份信息等自定义内容。将示例中的图片路径换成自己的头像地址。

::: tabs

== 示例

<Example>
  <menu class="menu w-36">
    <li class="row items-center gap-2 py-1 px-2">
      <div class="avatar circle flex-none"><img src="/assets/avatar/avatar.png" alt=""></div>
      <div class="flex-auto">
        <div>林悦</div>
        <div class="text-gray text-sm">linyue</div>
      </div>
    </li>
    <li class="divider"></li>
    <li class="menu-item"><a href="#">个人资料</a></li>
    <li class="menu-item"><a href="#">修改密码</a></li>
    <li class="menu-item"><a href="#">主题</a></li>
    <li class="divider"></li>
    <li class="text-danger menu-item"><a href="#">退出</a></li>
  </menu>
</Example>

== HTML

```html
<menu class="menu w-36">
  <li class="row items-center gap-2 py-1 px-2">
    <div class="avatar circle flex-none"><img src="./assets/avatar/avatar.png" alt=""></div>
    <div class="flex-auto">
      <div>林悦</div>
      <div class="text-gray text-sm">linyue</div>
    </div>
  </li>
  <li class="divider"></li>
  <li class="menu-item"><a href="#">个人资料</a></li>
  <li class="menu-item"><a href="#">修改密码</a></li>
  <li class="menu-item"><a href="#">主题</a></li>
  <li class="divider"></li>
  <li class="text-danger menu-item"><a href="#">退出</a></li>
</menu>
```

:::

## CSS 类

菜单提供了如下 CSS 类：

| 类        | 类型           | 作用  |
| ------------- |:-------------:| ----- |
| `menu`      | 实体类 | 元素作为菜单 |
| `menu-item`      | 实体类 | 元素作为菜单项 |
| `menu-heading`      | 实体类      |   元素作为菜单标题 |
| `divider`      | 实体类      |   元素作为分割线 |
| `has-icons`      | 工具类      |   与 `menu` 一起使用，标记菜单内包含图标 |
| `active`      | 工具类      |   标记菜单项为激活状态 |
| `selected`      | 工具类      |   标记菜单项为选中状态 |
| `disabled`      | 工具类      |   标记菜单项为禁用状态 |

## CSS 变量

可在菜单容器上覆盖以下变量。

| CSS 变量名        | 作用           | 默认值 |
| ------------- |:------------- | --- |
| `--menu-bg` | 菜单背景颜色 | `var(--color-canvas)` |
| `--menu-active-bg` | 悬停或激活项的背景色 | `var(--color-primary-500)` |
| `--menu-active-color` | 悬停或激活项的文字颜色 | `var(--color-canvas)` |
| `--menu-selected-bg` | 选中项的背景色 | `var(--color-primary-50)` |
| `--menu-selected-color` | 选中项的文字颜色 | `var(--color-primary-500)` |
| `--menu-icon-opacity` | 菜单项图标透明度 | `.5` |
| `--menu-heading-color` | 菜单标题文字颜色 | `var(--color-gray-500)` |

<script setup>
import {withBase} from 'vitepress';
</script>
