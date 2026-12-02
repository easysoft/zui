---
category: lib/navigation
---

# 导航

## 基础用法

使用组件类 `.nav` 来获得导航外观 通常搭配 `<ul>`、`<menu>` 和 `<li>` 标签来使用。

::: tabs

== 示例

<Example class="overflow-x-auto">
  <menu class="nav">
    <li class="item nav-item"><a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a></li>
    <li class="item nav-item"><a><span class="text">产品</span></a></li>
    <li class="item nav-item"><a><span class="text">价格</span></a></li>
    <li class="item nav-item"><a class="disabled"><span class="text">动态</span></a></li>
    <li class="divider"></li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navDropdown">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
    <li class="nav-space"></li>
    <li>
      <div class="btn-group">
        <button type="button" class="btn">预约演示</button>
        <button type="button" class="btn">在线咨询</button>
      </div>
    </li>
    <li class="nav-space w-4 flex-none"></li>
    <li class="toolbar gap-2">
      <button type="button" class="btn primary-outline bg-none">登录</button>
      <button type="button" class="btn primary">注册</button>
    </li>
  </menu>
  <menu id="navDropdown" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</Example>

== HTML

```html
<menu class="nav">
  <li class="item nav-item"><a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a></li>
  <li class="item nav-item"><a><span class="text">产品</span></a></li>
  <li class="item nav-item"><a><span class="text">价格</span></a></li>
  <li class="item nav-item"><a class="disabled"><span class="text">动态</span></a></li>
  <li class="divider"></li>
  <li class="item nav-item">
    <a data-toggle="dropdown" href="#navDropdown">
      <span class="text">更多</span><span class="caret"></span>
    </a>
  </li>
  <li class="nav-space"></li>
  <li>
    <div class="btn-group">
      <button type="button" class="btn">预约演示</button>
      <button type="button" class="btn">在线咨询</button>
    </div>
  </li>
  <li class="nav-space w-4 flex-none"></li>
  <li class="toolbar gap-2">
    <button type="button" class="btn primary-outline bg-none">登录</button>
    <button type="button" class="btn primary">注册</button>
  </li>
</menu>
<menu id="navDropdown" class="dropdown-menu menu">
  <li class="menu-item"><a><span class="text">博客</span></a></li>
  <li class="menu-item"><a><span class="text">项目</span></a></li>
  <li class="menu-item"><a><span class="text">关于我们</span></a></li>
</menu>
```

:::

## 带标题的导航

可以通过 CSS 类 `nav-heading` 给导航项设置标题样式。

::: tabs

== 示例

<Example>
  <menu class="nav overflow-x-auto">
    <li class="nav-heading shrink-0">项目工作台</li>
    <li class="item nav-item"><a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a></li>
    <li class="item nav-item"><a><span class="text">产品</span></a></li>
    <li class="item nav-item"><a><span class="text">价格</span></a></li>
    <li class="item nav-item disabled pointer-events-none"><a><span class="text">动态</span></a></li>
    <li class="divider"></li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navHeadingDropdown">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navHeadingDropdown" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</Example>

== HTML

```html
<menu class="nav overflow-x-auto">
  <li class="nav-heading shrink-0">项目工作台</li>
  <li class="item nav-item"><a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a></li>
  <li class="item nav-item"><a><span class="text">产品</span></a></li>
  <li class="item nav-item"><a><span class="text">价格</span></a></li>
  <li class="item nav-item disabled pointer-events-none"><a><span class="text">动态</span></a></li>
  <li class="divider"></li>
  <li class="item nav-item">
    <a data-toggle="dropdown" href="#navHeadingDropdown">
      <span class="text">更多</span><span class="caret"></span>
    </a>
  </li>
</menu>
<menu id="navHeadingDropdown" class="dropdown-menu menu">
  <li class="menu-item"><a><span class="text">博客</span></a></li>
  <li class="menu-item"><a><span class="text">项目</span></a></li>
  <li class="menu-item"><a><span class="text">关于我们</span></a></li>
</menu>
```

:::

## 导航样式

除了默认样式，还可以通过修饰类为导航应用不同的样式。

### 主要导航 `.nav-primary`

::: tabs

== 示例

<Example class="overflow-x-auto">
  <menu class="nav nav-primary">
    <li class="nav-heading">主要导航</li>
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navPrimaryDropdown">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navPrimaryDropdown" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</Example>

== HTML

```html
<menu class="nav nav-primary">
  <li class="nav-heading">主要导航</li>
  <li class="item nav-item">
    <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
  </li>
  <li class="item nav-item">
    <a><span class="text">产品</span></a>
  </li>
  <li class="item nav-item">
    <a><span class="text">价格</span></a>
  </li>
  <li class="item nav-item">
    <a class="disabled"><span class="text">动态</span></a>
  </li>
  <li class="item nav-item">
    <a data-toggle="dropdown" href="#navPrimaryDropdown">
      <span class="text">更多</span><span class="caret"></span>
    </a>
  </li>
</menu>
<menu id="navPrimaryDropdown" class="dropdown-menu menu">
  <li class="menu-item"><a><span class="text">博客</span></a></li>
  <li class="menu-item"><a><span class="text">项目</span></a></li>
  <li class="menu-item"><a><span class="text">关于我们</span></a></li>
</menu>
```

:::

### 次要导航 `.nav-secondary`

::: tabs

== 示例

<Example class="overflow-x-auto">
  <menu class="nav nav-secondary">
    <li class="nav-heading">次要导航</li>
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navSecondaryDropdown">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navSecondaryDropdown" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</Example>

== HTML

```html
<menu class="nav nav-secondary">
  <li class="nav-heading">次要导航</li>
  <li class="item nav-item">
    <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
  </li>
  <li class="item nav-item">
    <a><span class="text">产品</span></a>
  </li>
  <li class="item nav-item">
    <a><span class="text">价格</span></a>
  </li>
  <li class="item nav-item">
    <a class="disabled"><span class="text">动态</span></a>
  </li>
  <li class="item nav-item">
    <a data-toggle="dropdown" href="#navSecondaryDropdown">
      <span class="text">更多</span><span class="caret"></span>
    </a>
  </li>
</menu>
<menu id="navSecondaryDropdown" class="dropdown-menu menu">
  <li class="menu-item"><a><span class="text">博客</span></a></li>
  <li class="menu-item"><a><span class="text">项目</span></a></li>
  <li class="menu-item"><a><span class="text">关于我们</span></a></li>
</menu>
```

:::

### 圆点导航 `.nav-pills`

::: tabs

== 示例

<Example class="overflow-x-auto">
  <menu class="nav nav-pills">
    <li class="nav-heading">圆点导航</li>
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navPillsDropdown">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navPillsDropdown" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</Example>

== HTML

```html
<menu class="nav nav-pills">
  <li class="nav-heading">圆点导航</li>
  <li class="item nav-item">
    <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
  </li>
  <li class="item nav-item">
    <a><span class="text">产品</span></a>
  </li>
  <li class="item nav-item">
    <a><span class="text">价格</span></a>
  </li>
  <li class="item nav-item">
    <a class="disabled"><span class="text">动态</span></a>
  </li>
  <li class="item nav-item">
    <a data-toggle="dropdown" href="#navPillsDropdown">
      <span class="text">更多</span><span class="caret"></span>
    </a>
  </li>
</menu>
<menu id="navPillsDropdown" class="dropdown-menu menu">
  <li class="menu-item"><a><span class="text">博客</span></a></li>
  <li class="menu-item"><a><span class="text">项目</span></a></li>
  <li class="menu-item"><a><span class="text">关于我们</span></a></li>
</menu>
```

:::

### 标签导航 `.nav-tabs`

::: tabs

== 示例

<Example class="overflow-x-auto">
  <menu class="nav nav-tabs">
    <li class="nav-heading">标签导航</li>
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navTabsDropdown">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navTabsDropdown" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</Example>

== HTML

```html
<menu class="nav nav-tabs">
  <li class="nav-heading">标签导航</li>
  <li class="item nav-item">
    <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
  </li>
  <li class="item nav-item">
    <a><span class="text">产品</span></a>
  </li>
  <li class="item nav-item">
    <a><span class="text">价格</span></a>
  </li>
  <li class="item nav-item">
    <a class="disabled"><span class="text">动态</span></a>
  </li>
  <li class="item nav-item">
    <a data-toggle="dropdown" href="#navTabsDropdown">
      <span class="text">更多</span><span class="caret"></span>
    </a>
  </li>
</menu>
<menu id="navTabsDropdown" class="dropdown-menu menu">
  <li class="menu-item"><a><span class="text">博客</span></a></li>
  <li class="menu-item"><a><span class="text">项目</span></a></li>
  <li class="menu-item"><a><span class="text">关于我们</span></a></li>
</menu>
```

:::

### 步骤条 `.nav-steps`

::: tabs

== 示例

<Example background="light-circle" class="overflow-auto">
  <menu class="nav nav-steps canvas">
    <li class="nav-item item"><a class="selected"><span class="text">填写项目信息</span></a></li>
    <li class="nav-item item"><a class="selected"><span class="text">确定交付范围</span></a></li>
    <li class="nav-item item"><a class="active"><span class="text">分配团队成员</span></a></li>
    <li class="nav-item item"><a><span class="text">设置项目计划</span></a></li>
    <li class="nav-item item"><a><span class="text">配置通知方式</span></a></li>
    <li class="nav-item item"><a><span class="text">预览项目设置</span></a></li>
    <li class="nav-item item"><a class="disabled"><span class="text">完成创建</span></a></li>
  </menu>
</Example>

== HTML

```html
<menu class="nav nav-steps canvas">
  <li class="nav-item item"><a class="selected"><span class="text">填写项目信息</span></a></li>
  <li class="nav-item item"><a class="selected"><span class="text">确定交付范围</span></a></li>
  <li class="nav-item item"><a class="active"><span class="text">分配团队成员</span></a></li>
  <li class="nav-item item"><a><span class="text">设置项目计划</span></a></li>
  <li class="nav-item item"><a><span class="text">配置通知方式</span></a></li>
  <li class="nav-item item"><a><span class="text">预览项目设置</span></a></li>
  <li class="nav-item item"><a class="disabled"><span class="text">完成创建</span></a></li>
</menu>
```

:::

## 垂直排列

使用修饰类 `nav-stacked` 使导航获得垂直排列样式，可搭配其他各种样式的导航使用。

::: tabs

== 示例

<Example class="flex flex-wrap gap-5">
  <div v-for="navType in ['primary', 'secondary', 'pills', 'tabs']" class="flex-1">
    <div class="text-md pb-4 font-bold">
      <code>.nav-{{navType}}</code>
    </div>
    <menu class="nav nav-stacked" :class="`nav-${navType}`">
      <li class="nav-heading">{{({primary: '主要导航', secondary: '次要导航', pills: '圆点导航', tabs: '标签导航'})[navType]}}</li>
      <li class="item nav-item">
        <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
      </li>
      <li class="item nav-item">
        <a><span class="text">产品</span></a>
      </li>
      <li class="item nav-item">
        <a><span class="text">价格</span></a>
      </li>
      <li class="item nav-item">
        <a class="disabled"><span class="text">动态</span></a>
      </li>
      <li class="item nav-item">
        <a data-toggle="dropdown" :href="'#navStackedDropdown-' + navType">
          <span class="text">更多</span><span class="caret"></span>
        </a>
      </li>
    </menu>
    <menu :id="'navStackedDropdown-' + navType" class="dropdown-menu menu">
      <li class="menu-item"><a><span class="text">博客</span></a></li>
      <li class="menu-item"><a><span class="text">项目</span></a></li>
      <li class="menu-item"><a><span class="text">关于我们</span></a></li>
    </menu>
  </div>
</Example>

== HTML

```html
<div class="flex-1">
  <div class="text-md pb-4 font-bold">
    <code>.nav-primary</code>
  </div>
  <menu class="nav nav-stacked nav-primary">
    <li class="nav-heading">主要导航</li>
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navStackedDropdown-primary">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navStackedDropdown-primary" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</div>
<div class="flex-1">
  <div class="text-md pb-4 font-bold">
    <code>.nav-secondary</code>
  </div>
  <menu class="nav nav-stacked nav-secondary">
    <li class="nav-heading">次要导航</li>
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navStackedDropdown-secondary">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navStackedDropdown-secondary" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</div>
<div class="flex-1">
  <div class="text-md pb-4 font-bold">
    <code>.nav-pills</code>
  </div>
  <menu class="nav nav-stacked nav-pills">
    <li class="nav-heading">圆点导航</li>
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navStackedDropdown-pills">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navStackedDropdown-pills" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</div>
<div class="flex-1">
  <div class="text-md pb-4 font-bold">
    <code>.nav-tabs</code>
  </div>
  <menu class="nav nav-stacked nav-tabs">
    <li class="nav-heading">标签导航</li>
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navStackedDropdown-tabs">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navStackedDropdown-tabs" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</div>
```

:::

## 自适应宽度的导航

使用修饰类 `nav-justified` 使导航获得自适应宽度样式，可搭配其他各种样式的导航使用。

::: tabs

== 示例

<Example class="col gap-4">
  <div v-for="item in navTypes">
    <menu class="nav nav-justified overflow-x-auto" :class="'nav-' + item.class ">
      <li class="item nav-item">
        <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
      </li>
      <li class="item nav-item">
        <a><span class="text">产品</span></a>
      </li>
      <li class="item nav-item">
        <a><span class="text">价格</span></a>
      </li>
      <li class="item nav-item">
        <a class="disabled"><span class="text">动态</span></a>
      </li>
      <li class="item nav-item">
        <a data-toggle="dropdown" :href="'#navJustifiedDropdown-' + item.class">
          <span class="text">更多</span><span class="caret"></span>
        </a>
      </li>
    </menu>
    <menu :id="'navJustifiedDropdown-' + item.class" class="dropdown-menu menu">
      <li class="menu-item"><a><span class="text">博客</span></a></li>
      <li class="menu-item"><a><span class="text">项目</span></a></li>
      <li class="menu-item"><a><span class="text">关于我们</span></a></li>
    </menu>
  </div>
</Example>

== HTML

```html
<div>
  <menu class="nav nav-justified nav-primary overflow-x-auto">
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navJustifiedDropdown-primary">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navJustifiedDropdown-primary" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</div>
<div>
  <menu class="nav nav-justified nav-secondary overflow-x-auto">
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navJustifiedDropdown-secondary">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navJustifiedDropdown-secondary" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</div>
<div>
  <menu class="nav nav-justified nav-tabs overflow-x-auto">
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navJustifiedDropdown-tabs">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navJustifiedDropdown-tabs" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</div>
<div>
  <menu class="nav nav-justified nav-pills overflow-x-auto">
    <li class="item nav-item">
      <a class="active"><i class="example-icon example-icon-home" style="display:inline-block;width:1em;height:1em;background-color:currentColor;mask:url(data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%2024%2024%22%3E%3Cpath%20d%3D%22M3%2011l9-8%209%208M5%2010v11h14V10M9%2021v-7h6v7%22%20fill%3D%22none%22%20stroke%3D%22black%22%20stroke-width%3D%221.7%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%2F%3E%3C%2Fsvg%3E) center / contain no-repeat"></i><span class="text">首页</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">产品</span></a>
    </li>
    <li class="item nav-item">
      <a><span class="text">价格</span></a>
    </li>
    <li class="item nav-item">
      <a class="disabled"><span class="text">动态</span></a>
    </li>
    <li class="item nav-item">
      <a data-toggle="dropdown" href="#navJustifiedDropdown-pills">
        <span class="text">更多</span><span class="caret"></span>
      </a>
    </li>
  </menu>
  <menu id="navJustifiedDropdown-pills" class="dropdown-menu menu">
    <li class="menu-item"><a><span class="text">博客</span></a></li>
    <li class="menu-item"><a><span class="text">项目</span></a></li>
    <li class="menu-item"><a><span class="text">关于我们</span></a></li>
  </menu>
</div>
```

:::

::: tip 提示
自适应宽度修饰类不能和垂直排列修饰类混用。
:::

## CSS 类

导航提供了如下 CSS 类

| 类        | 类型           | 作用  |
| ------------- |:-------------:| ----- |
| `nav`              | 实体类 | 元素导航组件 |
| `nav-item`         | 实体类 | 元素导航条目组件 |
| `nav-heading`      | 实体类 | 导航标题组件 |
| `nav-divider`      | 实体类 | 导航分割线组件 |
| `active`           | 修饰类 | 为导航元素启用选中态样式 |
| `nav-steps`        | 修饰类 | 按步骤展示流程 |
| `nav-primary`      | 修饰类 | 为导航元素启用主要导航样式 |
| `nav-secondary`    | 修饰类 | 为导航元素启用次要导航样式 |
| `nav-tabs`         | 修饰类 | 为导航元素启用标签风格导航样式 |
| `nav-pills`        | 修饰类 | 为导航元素启用圆点导航样式 |
| `nav-stacked`      | 修饰类 | 为导航元素启用垂直排列导航样式 |
| `nav-justified`    | 修饰类 | 为导航元素启用自适应宽度导航样式 |


## CSS 变量

| 变量名称 | 变量含义 |
| -------- | -------- |
| --nav-heading-color            | 导航标题字体颜色 |

<script setup>
const navTypes = [
    {class: 'primary', name: '主要'},
    {class: 'secondary', name: '次要'},
    {class: 'tabs', name: '标签风格'},
    {class: 'pills', name: '圆点'},
];
</script>
