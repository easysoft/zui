# 下拉菜单

将动作或菜单折叠到下拉菜单中。

## 使用方法

为触发按钮添加属性 `data-toggle="dropdown"`，然后在触发按钮之后添加一个 `.dropdown-menu` 用于定义菜单列表。

::: tabs

== 示例

<Example class="flex gap-4">
  <button class="btn" type="button" data-toggle="dropdown">文件操作 <span class="caret"></span></button>
  <menu class="dropdown-menu menu">
    <li class="menu-item"><a>复制链接</a></li>
    <li class="menu-item"><a>重命名</a></li>
    <li class="menu-item"><a>导出文件</a></li>
  </menu>
</Example>

== HTML

```html
<button class="btn" type="button" data-toggle="dropdown">文件操作 <span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
```

:::

## 关联菜单元素

你还可以在触发按钮上通过 `data-target` 属性来指定要打开的菜单列表元素，这样不用要求触发按钮和菜单列表元素之间必须按顺序紧邻。

::: tabs

== 示例

<Example class="flex gap-4">
  <div class="toolbar">
    <button class="btn" type="button" data-toggle="dropdown" data-target="#myDropdownMenu">文件操作 <span class="caret"></span></button>
  </div>
  <!-- #myDropdownMenu 可以放置在页面任意位置。 -->
  <menu class="dropdown-menu menu" id="myDropdownMenu">
    <li class="menu-item"><a>复制链接</a></li>
    <li class="menu-item"><a>重命名</a></li>
    <li class="menu-item"><a>导出文件</a></li>
  </menu>
</Example>

== HTML

```html
<div class="toolbar">
  <button class="btn" type="button" data-toggle="dropdown" data-target="#myDropdownMenu">文件操作 <span class="caret"></span></button>
</div>
<!-- #myDropdownMenu 可以放置在页面任意位置。 -->
<menu class="dropdown-menu menu" id="myDropdownMenu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
```

:::

## 手动初始化

你可以通过 `new zui.Dropdown()` 方法在触发按钮上动态初始化下拉菜单组件，这样无需为触发按钮添加属性 `data-toggle="dropdown"`，以及预先创建下拉菜单列表元素 `.dropdown-menu`。

::: tabs

== 示例

<Example class="flex gap-4">
  <button class="btn" type="button" data-toggle="dropdown">文件操作 <span class="caret"></span></button>
  <menu class="dropdown-menu menu">
    <li class="menu-item"><a>复制链接</a></li>
    <li class="menu-item"><a>重命名</a></li>
    <li class="menu-item"><a>导出文件</a></li>
  </menu>
</Example>

== HTML

```html
<button class="btn" type="button" id="myDropdownBtn">文件操作 <span class="caret"></span></button>

<script>
const dropdown = new zui.Dropdown('#myDropdownBtn', {
    items: [
        {text: '复制链接'},
        {text: '重命名'},
        {text: '导出文件'},
    ],
});
</script>
```

:::

## 显示箭头

通过给下拉菜单菜单按钮添加 `data-arrow="true"` 来使下拉菜单展示箭头。

::: tabs

== 示例

<Example>
  <button class="btn" type="button" data-toggle="dropdown" data-arrow="true">文件操作 <span class="caret"></span></button>
  <menu class="dropdown-menu menu">
    <li class="menu-item"><a>复制链接</a></li>
    <li class="menu-item"><a>重命名</a></li>
    <li class="menu-item"><a>导出文件</a></li>
  </menu>
</Example>

== HTML

```html
<button class="btn" type="button" data-toggle="dropdown" data-arrow="true">文件操作 <span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
```

:::

### 改变箭头大小

通过给下拉菜单按钮添加 `data-arrow={size}` 来控制下拉菜单的箭头的大小。

::: tabs

== 示例

<Example class="flex flex-wrap gap-4">
  <div v-for="item in 3" class="flex-1">
    <div class="font-bold pb-4">
      {{'data-arrow = ' + 4*item }}
    </div>
    <button class="btn" type="button" data-toggle="dropdown" :data-arrow="4 * item">文件操作 <span class="caret"></span></button>
    <menu class="dropdown-menu menu">
      <li class="menu-item"><a>复制链接</a></li>
      <li class="menu-item"><a>重命名</a></li>
      <li class="menu-item"><a>导出文件</a></li>
    </menu>
  </div>
</Example>

== HTML

```html
<div class="flex flex-wrap gap-4">
  <div class="flex-1">
    <div class="font-bold pb-4">data-arrow = 4</div>
    <button class="btn" type="button" data-toggle="dropdown" data-arrow="4">文件操作 <span class="caret"></span></button>
    <menu class="dropdown-menu menu">
      <li class="menu-item"><a>复制链接</a></li>
      <li class="menu-item"><a>重命名</a></li>
      <li class="menu-item"><a>导出文件</a></li>
    </menu>
  </div>
  <div class="flex-1">
    <div class="font-bold pb-4">data-arrow = 8</div>
    <button class="btn" type="button" data-toggle="dropdown" data-arrow="8">文件操作 <span class="caret"></span></button>
    <menu class="dropdown-menu menu">
      <li class="menu-item"><a>复制链接</a></li>
      <li class="menu-item"><a>重命名</a></li>
      <li class="menu-item"><a>导出文件</a></li>
    </menu>
  </div>
  <div class="flex-1">
    <div class="font-bold pb-4">data-arrow = 12</div>
    <button class="btn" type="button" data-toggle="dropdown" data-arrow="12">文件操作 <span class="caret"></span></button>
    <menu class="dropdown-menu menu">
      <li class="menu-item"><a>复制链接</a></li>
      <li class="menu-item"><a>重命名</a></li>
      <li class="menu-item"><a>导出文件</a></li>
    </menu>
  </div>
</div>
```

:::

## 鼠标悬停展开菜单

为触发按钮添加属性 `data-trigger="hover"` 实现鼠标悬停展开菜单。

::: tabs

== 示例

<Example>
  <button class="btn" type="button" data-toggle="dropdown" data-trigger="hover">文件操作 <span class="caret"></span></button>
  <menu class="dropdown-menu menu">
    <li class="menu-item"><a>复制链接</a></li>
    <li class="menu-item"><a>重命名</a></li>
    <li class="menu-item"><a>导出文件</a></li>
  </menu>
</Example>

== HTML

```html
<button class="btn" type="button" data-toggle="dropdown" data-trigger="hover">文件操作 <span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
```

:::

## 浮动方向

通过 `data-placement=*` 属性控制弹出方向。

::: tabs

== 示例

<Example class="flex flex-wrap gap-4">
  <div v-for = "item in arrayPlacement">
    <button class="btn" type="button" data-toggle="dropdown" :data-placement="item.placement" data-arrow="true">{{item.name}}<span class="caret"></span></button>
    <menu class="dropdown-menu menu">
      <li class="menu-item"><a>复制链接</a></li>
      <li class="menu-item"><a>重命名</a></li>
      <li class="menu-item"><a>导出文件</a></li>
    </menu>
    <div class="w-48 py-2 font-bold text-sm">
    {{ 'data-placement = ' + item.placement}}
    </div>
  </div>
</Example>

== HTML

```html
<button class="btn" type="button" data-toggle="dropdown" data-placement="top-start" data-arrow="true">上方左侧对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="top" data-arrow="true">上方居中对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="top-end" data-arrow="true">上方右侧对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="bottom-start" data-arrow="true">下方左侧对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="bottom" data-arrow="true">下方居中对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="bottom-end" data-arrow="true">下方右侧对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="left-start" data-arrow="true">左侧上方对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="left" data-arrow="true">左侧居中对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="left-end" data-arrow="true">左侧下方对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="right-start" data-arrow="true">右侧上方对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="right" data-arrow="true">右侧居中对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
<button class="btn" type="button" data-toggle="dropdown" data-placement="right-end" data-arrow="true">右侧下方对齐<span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item"><a>重命名</a></li>
  <li class="menu-item"><a>导出文件</a></li>
</menu>
```

:::

## 多级子菜单

多级子菜单仅支持通过手动初始化的方式创建。

::: tabs

== 示例

<Example>
  <button class="btn" type="button" zui-create="dropdown" :data-items="JSON.stringify(nestedMenuItems)">多级菜单按钮 <span class="caret"></span></button>
</Example>

== HTML

```html
<button class="btn" type="button" data-toggle="dropdown" id="dropdownToggle" > 多级菜单按钮 </button>

<script>
const dropdown = new zui.Dropdown('#dropdownToggle', {
    arrow: true,
    menu: {
        items: [
            {text: '复制', icon: {"className": "i-copy", "aria-hidden": true}},
            {text: '粘贴'},
            {text: '剪切'},
            {text: '更多操作', items:[
                {text: '导入', icon: {"className": "i-upload", "aria-hidden": true}},
                {text: '导出', icon: {"className": "i-download", "aria-hidden": true}},
                {text: '保存', icon: {"className": "example-icon example-icon-save", "aria-hidden": true, "style": {"display": "inline-block", "width": "1em", "height": "1em", "backgroundColor": "currentColor", "mask": "url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M4%203h13l4%204v14H3V3zM7%203v6h9V3M7%2021v-8h10v8%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"}}, onClick: (event) => console.log('> menuItem.clicked', event)},
                {text: '保持菜单展开', className: 'not-hide-menu'},
            ]},
        ],
    },
});
</script>
```

:::

## 自定义菜单

通常情况下下拉菜单列表使用 `<menu>` 元素，你也可以替换为其他元素或内容

::: tabs

== 示例

<Example class="flex gap-4">
  <button class="btn" type="button" data-toggle="dropdown">自定义下拉菜单 <span class="caret"></span></button>
  <menu class="dropdown-menu custom flex-1 flex-wrap bg-canvas">
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">5</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">10</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">15</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">20</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">25</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">30</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">35</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">40</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">45</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">50</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">55</span>
      <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">60</span>
  </menu>
</Example>

== HTML

```html
<button class="btn" type="button" data-toggle="dropdown">自定义下拉菜单 <span class="caret"></span></button>
<menu class="dropdown-menu custom flex-1 flex-wrap bg-canvas">
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">5</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">10</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">15</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">20</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">25</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">30</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">35</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">40</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">45</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">50</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">55</span>
  <span class="w-1/3 justify-center border border-r-0 border-b-0 border-dotted inline-flex">60</span>
</menu>
```

:::

## 禁用的菜单项

为菜单项 `<li>` 添加 `.disabled` 类即可获得禁用外观。

::: tabs

== 示例

<Example class="flex gap-4">
  <button class="btn" type="button" data-toggle="dropdown">文件操作 <span class="caret"></span></button>
  <menu class="dropdown-menu menu">
      <li class="menu-item"><a>复制链接</a></li>
      <li class="menu-item disabled"><a>删除（无权限）</a></li>
  </menu>
</Example>

== HTML

```html
<button class="btn" type="button" data-toggle="dropdown">文件操作 <span class="caret"></span></button>
<menu class="dropdown-menu menu">
  <li class="menu-item"><a>复制链接</a></li>
  <li class="menu-item disabled"><a>删除（无权限）</a></li>
</menu>
```

:::

## 标题和分割线

在菜单的 `<li>` 上使用 `.menu-heading` 显示分组标题，使用 `.divider` 显示分割线。

::: tabs

== 示例

<Example class="flex gap-4">
  <button class="btn" type="button" data-toggle="dropdown">文件操作 <span class="caret"></span></button>
  <menu class="dropdown-menu menu">
      <li class="menu-heading">文件操作</li>
      <li class="menu-item"><a>复制链接</a></li>
      <li class="menu-item"><a>重命名</a></li>
      <li class="divider"></li>
      <li class="menu-heading">更多操作</li>
      <li class="menu-item"><a>修改</a></li>
  </menu>
</Example>

== HTML

```html
<button class="btn" type="button" data-toggle="dropdown">文件操作 <span class="caret"></span></button>
<menu class="dropdown-menu menu">
    <li class="menu-heading">文件操作</li>
    <li class="menu-item"><a>复制链接</a></li>
    <li class="menu-item"><a>重命名</a></li>
    <li class="divider"></li>
    <li class="menu-heading">更多操作</li>
    <li class="menu-item"><a>修改</a></li>
</menu>
```

:::

## CSS 类

下拉菜单使用以下 CSS 类。

| 类        | 类型           | 作用  |
| -------------|:-------------:| ----- |
| `dropdown`         | 实体类 | 元素作为下拉菜单组件 |
| `dropdown-menu`    | 实体类 | 元素作为下拉菜单列表   |
| `menu-heading`  | 实体类 | 元素作为下拉菜单中的标题 |
| `caret`            | 实体类 | 元素作为下拉菜单icon图标 |
| `divider`            | 实体类 | 元素作为下拉菜单分割线 |

## CSS 变量

| 变量名称 | 变量含义 |
| -------- | ---------|
| `--menu-min-width` | 下拉菜单最小宽度，默认 `7rem` |
| `--menu-max-width` | 下拉菜单最大宽度，默认 `20rem` |

在 `.dropdown-menu` 上设置宽度变量。背景、悬停和选中颜色见[菜单 CSS 变量](/lib/components/menu/#css-变量)。

## API

### `DropdownOptions`

操作菜单定义对象。

#### `trigger`

触发方式

* 类型：`click | hover | manual`；
* 必选：否。

#### `arrow`

箭头大小 为 true 则为默认12

* 类型：`boolean | number`；
* 必选：否。

#### `offset`

偏移量

* 类型：`number`；
* 必选：否。

#### `menu`

菜单对象 详细配置可参考 [菜单](/lib/components/menu/index.html)。

* 类型：`object`；
* 必选：否。

<script setup>
const arrayPlacement = [
    {placement: 'top-start', name: '上方左侧对齐'},
    {placement: 'top', name: '上方居中对齐'},
    {placement: 'top-end', name: '上方右侧对齐'},
    {placement: 'bottom-start', name: '下方左侧对齐'},
    {placement: 'bottom', name: '下方居中对齐'},
    {placement: 'bottom-end', name: '下方右侧对齐'},
    {placement: 'left-start', name: '左侧上方对齐'},
    {placement: 'left', name: '左侧居中对齐'},
    {placement: 'left-end', name: '左侧下方对齐'},
    {placement: 'right-start', name: '右侧上方对齐'},
    {placement: 'right', name: '右侧居中对齐'},
    {placement: 'right-end', name: '右侧下方对齐'},
];
const nestedMenuItems = [
    {text: '复制', icon: {"className": "i-copy", "aria-hidden": true}},
    {text: '粘贴'},
    {text: '剪切'},
    {text: '更多操作', items:[
        {text: '导入', icon: {"className": "i-upload", "aria-hidden": true}},
        {text: '导出', icon: {"className": "i-download", "aria-hidden": true}},
        {text: '保存', icon: {"className": "example-icon example-icon-save", "aria-hidden": true, "style": {"display": "inline-block", "width": "1em", "height": "1em", "backgroundColor": "currentColor", "mask": "url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M4%203h13l4%204v14H3V3zM7%203v6h9V3M7%2021v-8h10v8%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"}}, onClick: (event) => console.log('> menuItem.clicked', event)},
        {text: '保持菜单展开', className: 'not-hide-menu'},
    ]},
];
</script>
