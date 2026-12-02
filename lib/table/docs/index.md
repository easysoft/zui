---
category: lib/data
---

# 表格

表格用于展示二维数据。

## 使用方法

为 `<table>` 元素添加 CSS 类 `.table` 来使用表格。

::: tabs

== 示例

<Example>
  <table class="table">
    <thead>
      <tr>
        <th class="nowrap">组成部分</th>
        <th class="nowrap">元素标签</th>
        <th>说明</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td>表头</td>
        <td><code>&lt;thead&gt;</code></td>
        <td>表头通常作为表格第一行，用于展示所有数据的各个属性名称。</td>
      </tr>
      <tr>
        <td>主体</td>
        <td><code>&lt;tbody&gt;</code></td>
        <td>一个或多个行组成表格的主体，每行用于展示一个数据。</td>
      </tr>
      <tr>
        <td>表尾</td>
        <td><code>&lt;tfoot&gt;</code></td>
        <td>表尾通常用于展示一些数据的汇总信息。</td>
      </tr>
    </tbody>
    <tfoot>
      <tr>
        <th>总计</th>
        <th colspan="2">3 个部分</th>
      </tr>
    </tfoot>
  </table>
</Example>

== HTML

```html
<table class="table">
  <thead>
    <tr>
      <th class="nowrap">组成部分</th>
      <th class="nowrap">元素标签</th>
      <th>说明</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>表头</td>
      <td><code>&lt;thead&gt;</code></td>
      <td>表头通常作为表格第一行，用于展示所有数据的各个属性名称。</td>
    </tr>
    <tr>
      <td>主体</td>
      <td><code>&lt;tbody&gt;</code></td>
      <td>一个或多个行组成表格的主体，每行用于展示一个数据。</td>
    </tr>
    <tr>
      <td>表尾</td>
      <td><code>&lt;tfoot&gt;</code></td>
      <td>表尾通常用于展示一些数据的汇总信息。</td>
    </tr>
  </tbody>
  <tfoot>
    <tr>
      <th>总计</th>
      <th colspan="2">3 个部分</th>
    </tr>
  </tfoot>
</table>
```

:::

## 斑马纹表格

以下版本记录属于虚构的客户门户项目，用于比较表格外观。

在 `<table class="table">` 上使用工具类 `.table-striped` 斑马纹表格外观（隔行变色）效果。

::: tabs

== 示例

<Example>
  <table class="table table-striped">
    <thead>
      <tr>
        <th>版本</th>
        <th>发布时间</th>
        <th>主要特性</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th>1.0</th>
        <td>2021-03-01</td>
        <td>上线工单提交与进度查询。</td>
      </tr>
      <tr>
        <th>1.1</th>
        <td>2021-04-12</td>
        <td>修复附件重复上传和通知延迟。</td>
      </tr>
      <tr>
        <th>1.2</th>
        <td>2021-05-18</td>
        <td>支持编辑工单说明并插入截图。</td>
      </tr>
      <tr>
        <th>2.0</th>
        <td>2021-06-05</td>
        <td>适配手机端工单列表与详情页。</td>
      </tr>
      <tr>
        <th>2.1</th>
        <td>2021-07-31</td>
        <td>提交前可预览工单内容和附件。</td>
      </tr>
    </tbody>
  </table>
</Example>

== HTML

```html
<table class="table table-striped">
  <thead>
    <tr>
      <th>版本</th>
      <th>发布时间</th>
      <th>主要特性</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>1.0</th>
      <td>2021-03-01</td>
      <td>上线工单提交与进度查询。</td>
    </tr>
    <tr>
      <th>1.1</th>
      <td>2021-04-12</td>
      <td>修复附件重复上传和通知延迟。</td>
    </tr>
    <tr>
      <th>1.2</th>
      <td>2021-05-18</td>
      <td>支持编辑工单说明并插入截图。</td>
    </tr>
    <tr>
      <th>2.0</th>
      <td>2021-06-05</td>
      <td>适配手机端工单列表与详情页。</td>
    </tr>
    <tr>
      <th>2.1</th>
      <td>2021-07-31</td>
      <td>提交前可预览工单内容和附件。</td>
    </tr>
  </tbody>
</table>
```

:::

## 鼠标悬停变色

在 `<table class="table">` 上使用工具类 `.table-hover`，当鼠标悬停在行上时显示不一样的背景。

::: tabs

== 示例

<Example>
  <table class="table table-hover">
    <thead>
      <tr>
        <th>版本</th>
        <th>发布时间</th>
        <th>主要特性</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th>1.0</th>
        <td>2021-03-01</td>
        <td>上线工单提交与进度查询。</td>
      </tr>
      <tr>
        <th>1.1</th>
        <td>2021-04-12</td>
        <td>修复附件重复上传和通知延迟。</td>
      </tr>
      <tr>
        <th>1.2</th>
        <td>2021-05-18</td>
        <td>支持编辑工单说明并插入截图。</td>
      </tr>
      <tr>
        <th>2.0</th>
        <td>2021-06-05</td>
        <td>适配手机端工单列表与详情页。</td>
      </tr>
      <tr>
        <th>2.1</th>
        <td>2021-07-31</td>
        <td>提交前可预览工单内容和附件。</td>
      </tr>
    </tbody>
  </table>
</Example>

== HTML

```html
<table class="table table-hover">
  <thead>
    <tr>
      <th>版本</th>
      <th>发布时间</th>
      <th>主要特性</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>1.0</th>
      <td>2021-03-01</td>
      <td>上线工单提交与进度查询。</td>
    </tr>
    <tr>
      <th>1.1</th>
      <td>2021-04-12</td>
      <td>修复附件重复上传和通知延迟。</td>
    </tr>
    <tr>
      <th>1.2</th>
      <td>2021-05-18</td>
      <td>支持编辑工单说明并插入截图。</td>
    </tr>
    <tr>
      <th>2.0</th>
      <td>2021-06-05</td>
      <td>适配手机端工单列表与详情页。</td>
    </tr>
    <tr>
      <th>2.1</th>
      <td>2021-07-31</td>
      <td>提交前可预览工单内容和附件。</td>
    </tr>
  </tbody>
</table>
```

:::

## 完整边框

在 `<table class="table">` 上使用工具类 `.bordered`，为表格添加所有边框。

::: tabs

== 示例

<Example>
  <table class="table bordered">
    <thead>
      <tr>
        <th>版本</th>
        <th>发布时间</th>
        <th>主要特性</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th>1.0</th>
        <td>2021-03-01</td>
        <td>上线工单提交与进度查询。</td>
      </tr>
      <tr>
        <th>1.1</th>
        <td>2021-04-12</td>
        <td>修复附件重复上传和通知延迟。</td>
      </tr>
      <tr>
        <th>1.2</th>
        <td>2021-05-18</td>
        <td>支持编辑工单说明并插入截图。</td>
      </tr>
      <tr>
        <th>2.0</th>
        <td>2021-06-05</td>
        <td>适配手机端工单列表与详情页。</td>
      </tr>
      <tr>
        <th>2.1</th>
        <td>2021-07-31</td>
        <td>提交前可预览工单内容和附件。</td>
      </tr>
    </tbody>
  </table>
</Example>

== HTML

```html
<table class="table bordered">
  <thead>
    <tr>
      <th>版本</th>
      <th>发布时间</th>
      <th>主要特性</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>1.0</th>
      <td>2021-03-01</td>
      <td>上线工单提交与进度查询。</td>
    </tr>
    <tr>
      <th>1.1</th>
      <td>2021-04-12</td>
      <td>修复附件重复上传和通知延迟。</td>
    </tr>
    <tr>
      <th>1.2</th>
      <td>2021-05-18</td>
      <td>支持编辑工单说明并插入截图。</td>
    </tr>
    <tr>
      <th>2.0</th>
      <td>2021-06-05</td>
      <td>适配手机端工单列表与详情页。</td>
    </tr>
    <tr>
      <th>2.1</th>
      <td>2021-07-31</td>
      <td>提交前可预览工单内容和附件。</td>
    </tr>
  </tbody>
</table>
```

:::

## 无边框

在 `<table class="table">` 上使用工具类 `.borderless`，为表格移除所有边框。

::: tabs

== 示例

<Example>
  <table class="table borderless">
    <thead>
      <tr>
        <th>版本</th>
        <th>发布时间</th>
        <th>主要特性</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th>1.0</th>
        <td>2021-03-01</td>
        <td>上线工单提交与进度查询。</td>
      </tr>
      <tr>
        <th>1.1</th>
        <td>2021-04-12</td>
        <td>修复附件重复上传和通知延迟。</td>
      </tr>
      <tr>
        <th>1.2</th>
        <td>2021-05-18</td>
        <td>支持编辑工单说明并插入截图。</td>
      </tr>
      <tr>
        <th>2.0</th>
        <td>2021-06-05</td>
        <td>适配手机端工单列表与详情页。</td>
      </tr>
      <tr>
        <th>2.1</th>
        <td>2021-07-31</td>
        <td>提交前可预览工单内容和附件。</td>
      </tr>
    </tbody>
  </table>
</Example>

== HTML

```html
<table class="table borderless">
  <thead>
    <tr>
      <th>版本</th>
      <th>发布时间</th>
      <th>主要特性</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>1.0</th>
      <td>2021-03-01</td>
      <td>上线工单提交与进度查询。</td>
    </tr>
    <tr>
      <th>1.1</th>
      <td>2021-04-12</td>
      <td>修复附件重复上传和通知延迟。</td>
    </tr>
    <tr>
      <th>1.2</th>
      <td>2021-05-18</td>
      <td>支持编辑工单说明并插入截图。</td>
    </tr>
    <tr>
      <th>2.0</th>
      <td>2021-06-05</td>
      <td>适配手机端工单列表与详情页。</td>
    </tr>
    <tr>
      <th>2.1</th>
      <td>2021-07-31</td>
      <td>提交前可预览工单内容和附件。</td>
    </tr>
  </tbody>
</table>
```

:::

## 紧凑的表格

在 `<table class="table">` 上使用工具类 `.condensed` 来获得更紧凑的表格。表格中的单元格拥有更小的间距，整体行高减少。

::: tabs

== 示例

<Example>
  <table class="table condensed">
    <thead>
      <tr>
        <th>版本</th>
        <th>发布时间</th>
        <th>主要特性</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th>1.0</th>
        <td>2021-03-01</td>
        <td>上线工单提交与进度查询。</td>
      </tr>
      <tr>
        <th>1.1</th>
        <td>2021-04-12</td>
        <td>修复附件重复上传和通知延迟。</td>
      </tr>
      <tr>
        <th>1.2</th>
        <td>2021-05-18</td>
        <td>支持编辑工单说明并插入截图。</td>
      </tr>
      <tr>
        <th>2.0</th>
        <td>2021-06-05</td>
        <td>适配手机端工单列表与详情页。</td>
      </tr>
      <tr>
        <th>2.1</th>
        <td>2021-07-31</td>
        <td>提交前可预览工单内容和附件。</td>
      </tr>
    </tbody>
  </table>
</Example>

== HTML

```html
<table class="table condensed">
  <thead>
    <tr>
      <th>版本</th>
      <th>发布时间</th>
      <th>主要特性</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>1.0</th>
      <td>2021-03-01</td>
      <td>上线工单提交与进度查询。</td>
    </tr>
    <tr>
      <th>1.1</th>
      <td>2021-04-12</td>
      <td>修复附件重复上传和通知延迟。</td>
    </tr>
    <tr>
      <th>1.2</th>
      <td>2021-05-18</td>
      <td>支持编辑工单说明并插入截图。</td>
    </tr>
    <tr>
      <th>2.0</th>
      <td>2021-06-05</td>
      <td>适配手机端工单列表与详情页。</td>
    </tr>
    <tr>
      <th>2.1</th>
      <td>2021-07-31</td>
      <td>提交前可预览工单内容和附件。</td>
    </tr>
  </tbody>
</table>
```

:::

## 固定布局的表格

在 `<table class="table">` 上使用工具类 `.table-fixed` 来将表格布局方式设置为 `fixed`。

::: tabs

== 示例

<Example>
  <table class="table table-fixed">
    <thead>
      <tr>
        <th>版本</th>
        <th>发布时间</th>
        <th>主要特性</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th>1.0</th>
        <td>2021-03-01</td>
        <td>上线工单提交与进度查询。</td>
      </tr>
      <tr>
        <th>1.1</th>
        <td>2021-04-12</td>
        <td>修复附件重复上传和通知延迟。</td>
      </tr>
      <tr>
        <th>1.2</th>
        <td>2021-05-18</td>
        <td>支持编辑工单说明并插入截图。</td>
      </tr>
      <tr>
        <th>2.0</th>
        <td>2021-06-05</td>
        <td>适配手机端工单列表与详情页。</td>
      </tr>
      <tr>
        <th>3.0</th>
        <td>2021-07-31</td>
        <td>新增工单提交前预览：集中核对联系人、问题描述、现场截图与关联设备，确认信息完整后再提交，减少因资料遗漏而产生的往返沟通。</td>
      </tr>
    </tbody>
  </table>
</Example>

== HTML

```html
<table class="table table-fixed">
  <thead>
    <tr>
      <th>版本</th>
      <th>发布时间</th>
      <th>主要特性</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>1.0</th>
      <td>2021-03-01</td>
      <td>上线工单提交与进度查询。</td>
    </tr>
    <tr>
      <th>1.1</th>
      <td>2021-04-12</td>
      <td>修复附件重复上传和通知延迟。</td>
    </tr>
    <tr>
      <th>1.2</th>
      <td>2021-05-18</td>
      <td>支持编辑工单说明并插入截图。</td>
    </tr>
    <tr>
      <th>2.0</th>
      <td>2021-06-05</td>
      <td>适配手机端工单列表与详情页。</td>
    </tr>
    <tr>
      <th>3.0</th>
      <td>2021-07-31</td>
      <td>新增工单提交前预览：集中核对联系人、问题描述、现场截图与关联设备，确认信息完整后再提交，减少因资料遗漏而产生的往返沟通。</td>
    </tr>
  </tbody>
</table>
```

:::

::: info 关于表格的固定布局
表格和列的宽度通过表格的宽度来设置，某一列的宽度仅由该列首行的单元格决定。在当前列中，该单元格所在行之后的行并不会影响整个列宽。

使用“fixed”布局方式时，整个表格可以在其首行被下载后就被解析和渲染。这样对于“automatic”自动布局方式来说可以加速渲染，但是其后的单元格内容并不会自适应当前列宽。任何一个包含溢出内容的单元格可以使用 overflow 属性控制是否允许内容溢出。

参考：https://developer.mozilla.org/zh-CN/docs/Web/CSS/table-layout
:::


## 固定表头和表尾

为表格的外层容器添加 `h-64` 限制高度，并使用 `overflow-auto` 让超出容器的数据行可以滚动。

在 `<thead>` 上使用 `sticky top-0`，在 `<tfoot>` 上使用 `sticky bottom-0`，即可让表头和表尾在容器滚动时保持可见。表头默认带有背景色，表尾使用 `surface` 添加不透明背景；两者配合 `z-1` 覆盖滚动的数据行，避免文字重叠。

::: tabs

== 示例

<Example>
  <div class="h-64 overflow-auto" tabindex="0" role="region" aria-label="可滚动的版本记录">
    <table class="table table-striped">
      <thead class="sticky top-0 z-1">
        <tr>
          <th scope="col">版本</th>
          <th scope="col">发布时间</th>
          <th scope="col">主要特性</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <th scope="row">1.0</th>
          <td>2021-03-01</td>
          <td>上线工单提交与进度查询。</td>
        </tr>
        <tr>
          <th scope="row">1.1</th>
          <td>2021-04-12</td>
          <td>修复附件重复上传和通知延迟。</td>
        </tr>
        <tr>
          <th scope="row">1.2</th>
          <td>2021-05-18</td>
          <td>支持编辑工单说明并插入截图。</td>
        </tr>
        <tr>
          <th scope="row">2.0</th>
          <td>2021-06-05</td>
          <td>适配手机端工单列表与详情页。</td>
        </tr>
        <tr>
          <th scope="row">2.1</th>
          <td>2021-07-31</td>
          <td>提交前可预览工单内容和附件。</td>
        </tr>
        <tr>
          <th scope="row">2.2</th>
          <td>2021-08-20</td>
          <td>支持按状态筛选工单。</td>
        </tr>
        <tr>
          <th scope="row">3.0</th>
          <td>2021-09-16</td>
          <td>新增工单统计和报表导出。</td>
        </tr>
        <tr>
          <th scope="row">3.1</th>
          <td>2021-10-08</td>
          <td>优化消息通知与附件预览。</td>
        </tr>
      </tbody>
      <tfoot class="sticky bottom-0 z-1 surface">
        <tr>
          <th scope="row">总计</th>
          <td colspan="2">8 个版本</td>
        </tr>
      </tfoot>
    </table>
  </div>
</Example>

== HTML

```html
<div class="h-64 overflow-auto" tabindex="0" role="region" aria-label="可滚动的版本记录">
  <table class="table table-striped">
    <thead class="sticky top-0 z-1">
      <tr>
        <th scope="col">版本</th>
        <th scope="col">发布时间</th>
        <th scope="col">主要特性</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th scope="row">1.0</th>
        <td>2021-03-01</td>
        <td>上线工单提交与进度查询。</td>
      </tr>
      <tr>
        <th scope="row">1.1</th>
        <td>2021-04-12</td>
        <td>修复附件重复上传和通知延迟。</td>
      </tr>
      <tr>
        <th scope="row">1.2</th>
        <td>2021-05-18</td>
        <td>支持编辑工单说明并插入截图。</td>
      </tr>
      <tr>
        <th scope="row">2.0</th>
        <td>2021-06-05</td>
        <td>适配手机端工单列表与详情页。</td>
      </tr>
      <tr>
        <th scope="row">2.1</th>
        <td>2021-07-31</td>
        <td>提交前可预览工单内容和附件。</td>
      </tr>
      <tr>
        <th scope="row">2.2</th>
        <td>2021-08-20</td>
        <td>支持按状态筛选工单。</td>
      </tr>
      <tr>
        <th scope="row">3.0</th>
        <td>2021-09-16</td>
        <td>新增工单统计和报表导出。</td>
      </tr>
      <tr>
        <th scope="row">3.1</th>
        <td>2021-10-08</td>
        <td>优化消息通知与附件预览。</td>
      </tr>
    </tbody>
    <tfoot class="sticky bottom-0 z-1 surface">
      <tr>
        <th scope="row">总计</th>
        <td colspan="2">8 个版本</td>
      </tr>
    </tfoot>
  </table>
</div>
```

:::

## 自动宽度

通常表格宽度为 `100%`，与表格所属的父级元素宽度保持一致，但有时希望表格的宽度能够按照实际内容宽度展示。此时可以通过配合使用 CSS 工具类 `w-auto` 来设置表格宽度为自动，同时推荐使用工具类 `max-w-full` 来限制表格最大宽度不超过父级元素宽度（`100%`）。

::: tabs

== 示例

<Example>
  <table class="table w-auto max-w-full">
    <thead>
      <tr>
        <th>版本</th>
        <th>发布时间</th>
        <th>主要特性</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <th>1.0</th>
        <td>2021-03-01</td>
        <td>上线工单提交与进度查询。</td>
      </tr>
      <tr>
        <th>1.1</th>
        <td>2021-04-12</td>
        <td>修复附件重复上传和通知延迟。</td>
      </tr>
      <tr>
        <th>1.2</th>
        <td>2021-05-18</td>
        <td>支持编辑工单说明并插入截图。</td>
      </tr>
      <tr>
        <th>2.0</th>
        <td>2021-06-05</td>
        <td>适配手机端工单列表与详情页。</td>
      </tr>
      <tr>
        <th>2.1</th>
        <td>2021-07-31</td>
        <td>提交前可预览工单内容和附件。</td>
      </tr>
    </tbody>
  </table>
</Example>

== HTML

```html
<table class="table w-auto max-w-full">
  <thead>
    <tr>
      <th>版本</th>
      <th>发布时间</th>
      <th>主要特性</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <th>1.0</th>
      <td>2021-03-01</td>
      <td>上线工单提交与进度查询。</td>
    </tr>
    <tr>
      <th>1.1</th>
      <td>2021-04-12</td>
      <td>修复附件重复上传和通知延迟。</td>
    </tr>
    <tr>
      <th>1.2</th>
      <td>2021-05-18</td>
      <td>支持编辑工单说明并插入截图。</td>
    </tr>
    <tr>
      <th>2.0</th>
      <td>2021-06-05</td>
      <td>适配手机端工单列表与详情页。</td>
    </tr>
    <tr>
      <th>2.1</th>
      <td>2021-07-31</td>
      <td>提交前可预览工单内容和附件。</td>
    </tr>
  </tbody>
</table>
```

:::

## 特殊外观

为行元素 `<tr>` 或单元格 `<td>`、`<th>` 应用 [CSS 工具类](/utilities/) 来获得特殊外观。

::: tabs

== 示例

<Example>
  <table class="table">
    <thead>
      <tr class="black">
        <th>版本</th>
        <th>发布时间</th>
        <th class="text-important">主要特性</th>
      </tr>
    </thead>
    <tbody>
      <tr class="primary-pale">
        <th>1.0</th>
        <td>2021-03-01</td>
        <td>上线工单提交与进度查询。</td>
      </tr>
      <tr class="danger">
        <th>1.1</th>
        <td>2021-04-12</td>
        <td>修复附件重复上传和通知延迟。</td>
      </tr>
      <tr>
        <th>1.2</th>
        <td>2021-05-18</td>
        <td>支持编辑工单说明并插入截图。</td>
      </tr>
      <tr>
        <th>2.0</th>
        <td class="text-warning">2021-06-05</td>
        <td class="success">适配手机端工单列表与详情页。</td>
      </tr>
      <tr class="disabled">
        <th>2.1</th>
        <td>2021-07-31</td>
        <td>提交前可预览工单内容和附件。</td>
      </tr>
    </tbody>
  </table>
</Example>

== HTML

```html
<table class="table">
  <thead>
    <tr class="black">
      <th>版本</th>
      <th>发布时间</th>
      <th class="text-important">主要特性</th>
    </tr>
  </thead>
  <tbody>
    <tr class="primary-pale">
      <th>1.0</th>
      <td>2021-03-01</td>
      <td>上线工单提交与进度查询。</td>
    </tr>
    <tr class="danger">
      <th>1.1</th>
      <td>2021-04-12</td>
      <td>修复附件重复上传和通知延迟。</td>
    </tr>
    <tr>
      <th>1.2</th>
      <td>2021-05-18</td>
      <td>支持编辑工单说明并插入截图。</td>
    </tr>
    <tr>
      <th>2.0</th>
      <td class="text-warning">2021-06-05</td>
      <td class="success">适配手机端工单列表与详情页。</td>
    </tr>
    <tr class="disabled">
      <th>2.1</th>
      <td>2021-07-31</td>
      <td>提交前可预览工单内容和附件。</td>
    </tr>
  </tbody>
</table>
```

:::

## CSS 类

表格提供了如下 CSS 类：

| 类              |  类型  | 作用                     |
| --------------- | :----: | ------------------------ |
| `table`         | 实体类 | 元素作为表格组件         |
| `table-striped` | 工具类 | 为表格启用斑马纹效果     |
| `table-hover`   | 工具类 | 为表格启用行悬停变色效果 |
| `table-fixed`   | 工具类 | 为表格启用固定布局       |
| `borderless`    | 工具类 | 移除表格所有边框         |
| `bordered`      | 工具类 | 为表格添加完整边框       |
| `condensed`     | 工具类 | 为表格启用紧凑布局       |

`borderless`、`bordered`、`condensed` 需与 `table` 组合使用（如 `<table class="table condensed">`），单独使用不会生效；`table-striped`、`table-hover`、`table-fixed` 可直接使用。

## CSS 变量

表格提供了如下 CSS 变量：

| 变量名称                | 变量含义                       | 默认值                                    |
| ----------------------- | ------------------------------ | ----------------------------------------- |
| `--table-head-bg`       | 表头背景色                     | `var(--color-surface)`                    |
| `--table-striped-color` | 表格斑马纹行背景色             | 浅色 `var(--color-gray-50)`，深色 `var(--color-surface-light)`                    |
| `--table-hover-color`   | 表格行响应鼠标悬停变化背景颜色 | 主题色，浅色透明度 `.05`，深色 `.12` |
| `--table-border-color`  | 表格边框颜色                   | `var(--color-border)`                     |

这些变量声明在 `.table` 上，而不是 `:root`。覆盖时需要作用到表格元素本身，例如自定义 `.table` 规则、更具体的选择器或行内 `style`；在 `:root` 上覆盖不会生效，因为元素上直接匹配的声明始终优先于继承而来的值。

```css
/* 生效 */
.table {
  --table-head-bg: var(--color-primary-100);
}

/* 不生效 */
:root {
  --table-head-bg: var(--color-primary-100);
}
```

声明在 `.table` 上还使得其中的 `var()` 在每个表格元素上求值，因此位于 `.dark`、`.light-in-dark` 等局部主题作用域内的表格，能够取到所在作用域的颜色。
