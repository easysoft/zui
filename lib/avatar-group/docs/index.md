---
category: lib/controls
---

# 头像组

头像组用于将多个头像堆叠显示，例如参与项目评审的协作成员。

## 基本使用

将多个[头像](/lib/controls/avatar/)放置在 `<div class="avatar-group">` 内即可创建一个头像组。代码中的头像图片路径相对于示例页面。

::: tabs

== 示例

<Example class="flex gap-4 flex-wrap items-end">
  <div class="avatar-group">
    <div class="avatar circle"><img src="/assets/avatar/avatar.png" alt="林悦的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-2.png" alt="王宁的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-3.png" alt="周敏的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-4.png" alt="李航的头像"></div>
    <div class="avatar circle gray-200" title="另有 10 位协作成员">+10</div>
  </div>
</Example>

== HTML

```html
<div class="avatar-group">
  <div class="avatar circle"><img src="./assets/avatar/avatar.png" alt="林悦的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-2.png" alt="王宁的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-3.png" alt="周敏的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-4.png" alt="李航的头像"></div>
  <div class="avatar circle gray-200" title="另有 10 位协作成员">+10</div>
</div>
```

:::


## 尺寸

当使用不同大小的头像时，可以通过为 `.avatar-group` 添加同样等级的 `size-*` 辅助类以获得统一的堆叠间距。

::: tabs

== 示例

<Example class="flex gap-4 flex-wrap items-end">
  <div class="avatar-group size-xs">
    <div class="avatar size-xs circle"><img src="/assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
    <div class="avatar size-xs circle"><img src="/assets/avatar/avatar-2.png" alt="王宁的头像"></div>
    <div class="avatar size-xs circle"><img src="/assets/avatar/avatar-3.png" alt="周敏的头像"></div>
  </div>
  <div class="avatar-group size-sm">
    <div class="avatar size-sm circle"><img src="/assets/avatar/avatar-4.png" alt="李航的头像"></div>
    <div class="avatar size-sm circle"><img src="/assets/avatar/avatar-5.png" alt="何雨的头像"></div>
    <div class="avatar size-sm circle"><img src="/assets/avatar/avatar-6.png" alt="宋佳的头像"></div>
  </div>
  <div class="avatar-group">
    <div class="avatar circle"><img src="/assets/avatar/avatar-7.png" alt="许舟的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-8.png" alt="赵岚的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-9.png" alt="顾远的头像"></div>
  </div>
  <div class="avatar-group size-lg">
    <div class="avatar size-lg circle"><img src="/assets/avatar/avatar-10.png" alt="陆川的头像"></div>
    <div class="avatar size-lg circle"><img src="/assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
    <div class="avatar size-lg circle"><img src="/assets/avatar/avatar-2.png" alt="王宁的头像"></div>
  </div>
  <div class="avatar-group size-xl">
    <div class="avatar size-xl circle"><img src="/assets/avatar/avatar-3.png" alt="周敏的头像"></div>
    <div class="avatar size-xl circle"><img src="/assets/avatar/avatar-4.png" alt="李航的头像"></div>
    <div class="avatar size-xl circle"><img src="/assets/avatar/avatar-5.png" alt="何雨的头像"></div>
  </div>
</Example>

== HTML

```html
<div class="avatar-group size-xs">
  <div class="avatar size-xs circle"><img src="./assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
  <div class="avatar size-xs circle"><img src="./assets/avatar/avatar-2.png" alt="王宁的头像"></div>
  <div class="avatar size-xs circle"><img src="./assets/avatar/avatar-3.png" alt="周敏的头像"></div>
</div>
<div class="avatar-group size-sm">
  <div class="avatar size-sm circle"><img src="./assets/avatar/avatar-4.png" alt="李航的头像"></div>
  <div class="avatar size-sm circle"><img src="./assets/avatar/avatar-5.png" alt="何雨的头像"></div>
  <div class="avatar size-sm circle"><img src="./assets/avatar/avatar-6.png" alt="宋佳的头像"></div>
</div>
<div class="avatar-group">
  <div class="avatar circle"><img src="./assets/avatar/avatar-7.png" alt="许舟的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-8.png" alt="赵岚的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-9.png" alt="顾远的头像"></div>
</div>
<div class="avatar-group size-lg">
  <div class="avatar size-lg circle"><img src="./assets/avatar/avatar-10.png" alt="陆川的头像"></div>
  <div class="avatar size-lg circle"><img src="./assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
  <div class="avatar size-lg circle"><img src="./assets/avatar/avatar-2.png" alt="王宁的头像"></div>
</div>
<div class="avatar-group size-xl">
  <div class="avatar size-xl circle"><img src="./assets/avatar/avatar-3.png" alt="周敏的头像"></div>
  <div class="avatar size-xl circle"><img src="./assets/avatar/avatar-4.png" alt="李航的头像"></div>
  <div class="avatar size-xl circle"><img src="./assets/avatar/avatar-5.png" alt="何雨的头像"></div>
</div>
```

:::


## 堆叠间距

使用工具类 `gap-*` 来调整堆叠间距。默认间距等同于 `gap-2.5`，小于 `2.5` 将使得间距比默认间距更小，反之则更大。

::: tabs

== 示例

<Example class="flex gap-4 flex-wrap items-end">
  <div class="avatar-group gap-0">
    <div class="avatar circle"><img src="/assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-2.png" alt="王宁的头像"></div>
    <div class="avatar circle gray-200">0</div>
  </div>
  <div class="avatar-group gap-1">
    <div class="avatar circle"><img src="/assets/avatar/avatar-4.png" alt="李航的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-5.png" alt="何雨的头像"></div>
    <div class="avatar circle gray-200">1</div>
  </div>
  <div class="avatar-group gap-2">
    <div class="avatar circle"><img src="/assets/avatar/avatar-7.png" alt="许舟的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-8.png" alt="赵岚的头像"></div>
    <div class="avatar circle gray-200">2</div>
  </div>
  <div class="avatar-group">
    <div class="avatar circle"><img src="/assets/avatar/avatar-10.png" alt="陆川的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
    <div class="avatar circle gray-200">2.5</div>
  </div>
  <div class="avatar-group gap-3">
    <div class="avatar circle"><img src="/assets/avatar/avatar-3.png" alt="周敏的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-4.png" alt="李航的头像"></div>
    <div class="avatar circle gray-200">3</div>
  </div>
  <div class="avatar-group gap-3.5">
    <div class="avatar circle"><img src="/assets/avatar/avatar-6.png" alt="宋佳的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-7.png" alt="许舟的头像"></div>
    <div class="avatar circle gray-200">3.5</div>
  </div>
</Example>

== HTML

```html
<div class="avatar-group gap-0">
  <div class="avatar circle"><img src="./assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-2.png" alt="王宁的头像"></div>
  <div class="avatar circle gray-200">0</div>
</div>
<div class="avatar-group gap-1">
  <div class="avatar circle"><img src="./assets/avatar/avatar-4.png" alt="李航的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-5.png" alt="何雨的头像"></div>
  <div class="avatar circle gray-200">1</div>
</div>
<div class="avatar-group gap-2">
  <div class="avatar circle"><img src="./assets/avatar/avatar-7.png" alt="许舟的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-8.png" alt="赵岚的头像"></div>
  <div class="avatar circle gray-200">2</div>
</div>
<div class="avatar-group">
  <div class="avatar circle"><img src="./assets/avatar/avatar-10.png" alt="陆川的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
  <div class="avatar circle gray-200">2.5</div>
</div>
<div class="avatar-group gap-3">
  <div class="avatar circle"><img src="./assets/avatar/avatar-3.png" alt="周敏的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-4.png" alt="李航的头像"></div>
  <div class="avatar circle gray-200">3</div>
</div>
<div class="avatar-group gap-3.5">
  <div class="avatar circle"><img src="./assets/avatar/avatar-6.png" alt="宋佳的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-7.png" alt="许舟的头像"></div>
  <div class="avatar circle gray-200">3.5</div>
</div>
```

:::

## CSS 类

头像组提供了如下 CSS 类：

| 类             |  类型  | 作用                 |
| -------------- | :----: | -------------------- |
| `avatar-group` | 实体类 | 元素作为头像组组件   |
| `size-xs`      | 工具类 | 头像组使用超小号尺寸 |
| `size-sm`      | 工具类 | 头像组使用小号尺寸   |
| `size-lg`      | 工具类 | 头像组使用大号尺寸   |
| `size-xl`      | 工具类 | 头像组使用超大号尺寸 |

## CSS 变量

头像组提供了如下 CSS 变量：

| 变量名称                     | 变量含义                                     | 默认值                 |
| ---------------------------- | -------------------------------------------- | ---------------------- |
| `--avatar-group-ring-width`  | 堆叠头像描边宽度                             | `1px`                  |
| `--avatar-group-ring-color`  | 堆叠头像描边颜色，用于将相邻头像分隔开       | `var(--color-canvas)`  |

描边默认使用页面画布颜色，因此头像组置于非画布背景（例如彩色卡片）之上时，需要覆盖 `--avatar-group-ring-color`：

::: tabs

== 示例

<Example class="flex gap-4 flex-wrap items-end bg-primary-500 p-3">
  <div class="avatar-group">
    <div class="avatar circle"><img src="/assets/avatar/avatar-1.png" alt="陈晨的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-2.png" alt="王宁的头像"></div>
    <div class="avatar circle gray-200" title="另有 10 位协作成员">+10</div>
  </div>
  <div class="avatar-group" style="--avatar-group-ring-color: var(--color-primary-500);">
    <div class="avatar circle"><img src="/assets/avatar/avatar-3.png" alt="周敏的头像"></div>
    <div class="avatar circle"><img src="/assets/avatar/avatar-4.png" alt="李航的头像"></div>
    <div class="avatar circle gray-200" title="另有 10 位协作成员">+10</div>
  </div>
</Example>

== HTML

```html
<div class="avatar-group" style="--avatar-group-ring-color: var(--color-primary-500);">
  <div class="avatar circle"><img src="./assets/avatar/avatar-3.png" alt="周敏的头像"></div>
  <div class="avatar circle"><img src="./assets/avatar/avatar-4.png" alt="李航的头像"></div>
  <div class="avatar circle gray-200" title="另有 10 位协作成员">+10</div>
</div>
```

:::

## 参考

- [头像](/lib/controls/avatar/)
