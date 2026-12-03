---
category: lib/controls
---

# 基础排版

`typography` 为标题、链接、列表、代码和引用提供基础样式，也提供 `.article` 容器来排版完整文章。无需 JavaScript 初始化。

## 文章容器

::: tabs

== 示例

<Example>
  <article class="article">
    <h3>客户门户 v1.2 发布计划</h3>
    <p>本次交付新增<strong>附件预览</strong>与<strong>消息通知</strong>，计划<strong>周五 18:00</strong>发布。</p>
    <h4>交付范围</h4>
    <ul>
      <li>完成图片与 PDF 预览验收。</li>
      <li>检查移动端上传和消息接收范围。</li>
    </ul>
    <blockquote>全部验收项通过后，由项目负责人确认发布。</blockquote>
    <h4>验收安排</h4>
    <table>
      <thead>
        <tr><th scope="col">功能</th><th scope="col">验收重点</th><th scope="col">状态</th></tr>
      </thead>
      <tbody>
        <tr><td>附件预览</td><td>图片缩放、PDF 翻页</td><td>已通过</td></tr>
        <tr><td>消息通知</td><td>接收范围、未读计数</td><td>验证中</td></tr>
        <tr><td>移动端上传</td><td>文件选择、上传进度</td><td>待验收</td></tr>
      </tbody>
    </table>
    <h4>配置示例</h4>
    <p>在 <code>releaseConfig</code> 中记录版本和功能开关，便于发布前核对。</p>
    <pre><code>const releaseConfig = {
    version: '1.2.0',
    preview: true,
    notifications: true,
};</code></pre>
    <h4>发布步骤</h4>
    <ol>
      <li>完成验收并备份当前配置。</li>
      <li>更新资源，核对版本号与功能开关。</li>
      <li>验证关键流程，确认消息通知正常。</li>
    </ol>
    <hr>
    <p>操作说明参见<a :href="withBase('/guide/start/')">使用指南</a>。<em>发布后持续观察 30 分钟</em>，发现异常及时回滚。</p>
  </article>
</Example>

== HTML

```html
<article class="article">
  <h3>客户门户 v1.2 发布计划</h3>
  <p>本次交付新增<strong>附件预览</strong>与<strong>消息通知</strong>，计划<strong>周五 18:00</strong>发布。</p>
  <h4>交付范围</h4>
  <ul>
    <li>完成图片与 PDF 预览验收。</li>
    <li>检查移动端上传和消息接收范围。</li>
  </ul>
  <blockquote>全部验收项通过后，由项目负责人确认发布。</blockquote>
  <h4>验收安排</h4>
  <table>
    <thead>
      <tr><th scope="col">功能</th><th scope="col">验收重点</th><th scope="col">状态</th></tr>
    </thead>
    <tbody>
      <tr><td>附件预览</td><td>图片缩放、PDF 翻页</td><td>已通过</td></tr>
      <tr><td>消息通知</td><td>接收范围、未读计数</td><td>验证中</td></tr>
      <tr><td>移动端上传</td><td>文件选择、上传进度</td><td>待验收</td></tr>
    </tbody>
  </table>
  <h4>配置示例</h4>
  <p>在 <code>releaseConfig</code> 中记录版本和功能开关，便于发布前核对。</p>
  <pre><code>const releaseConfig = {
    version: '1.2.0',
    preview: true,
    notifications: true,
};</code></pre>
  <h4>发布步骤</h4>
  <ol>
    <li>完成验收并备份当前配置。</li>
    <li>更新资源，核对版本号与功能开关。</li>
    <li>验证关键流程，确认消息通知正常。</li>
  </ol>
  <hr>
  <p>操作说明参见<a href="/guide/start/">使用指南</a>。<em>发布后持续观察 30 分钟</em>，发现异常及时回滚。</p>
</article>
```

:::

`.article` 统一段落、标题、媒体、列表和表格之间的间距，并对长文本换行。它采用 `white-space: pre-wrap`，源内容中的换行和连续空格会保留；生成文章 HTML 时应避免不必要的文本空白。

## 标题

`h1` 到 `h6` 使用预设字号、粗体和正常行高。`.h1` 到 `.h6` 可将相应外观应用于其他元素。

::: tabs

== 示例

<Example class="space-y-2">
  <div class="h1">一级标题外观</div>
  <div class="h2">二级标题外观</div>
  <div class="h3">三级标题外观</div>
  <div class="h4">四级标题外观</div>
  <div class="h5">五级标题外观</div>
  <div class="h6">六级标题外观</div>
</Example>

== HTML

```html
<div class="h1">一级标题外观</div>
<div class="h2">二级标题外观</div>
<div class="h3">三级标题外观</div>
```

:::

标题标签用于表达内容层级，应按页面结构选择。`.h*` 类只改变外观，不会让普通元素获得标题语义。字号配置见 [字体配置](/guide/config/base/font)。

## 链接与列表

链接默认使用链接颜色，悬停时改变颜色，键盘聚焦时显示焦点轮廓。无序列表使用圆点，有序列表使用数字；`dt` 加粗，`dd` 缩进。

::: tabs

== 示例

<Example class="space-y-3">
  <a href="#文章容器">查看文章容器示例</a>
  <ol><li>确认范围</li><li>完成验证</li></ol>
  <dl><dt>文档</dt><dd>说明用途、用法和限制。</dd></dl>
</Example>

== HTML

```html
<a href="/guide/">查看使用指南</a>
<ol><li>确认范围</li><li>完成验证</li></ol>
<dl><dt>文档</dt><dd>说明用途、用法和限制。</dd></dl>
```

:::

需要调整列表符号或文本外观时，可组合 [列表样式工具类](/utilities/typography/utilities/list-style) 和其他排版工具类。

## 代码与引用

行内 `code` 或 `.code` 提供强调色背景；`pre` 提供内边距和溢出滚动，其内部 `code` 会取消行内代码的背景。该库不负责语法高亮。

::: tabs

== 示例

<Example class="space-y-3">
  <p>使用 <code>zui.Messager.show()</code> 显示消息。</p>
  <pre><code>const releaseVersion = '1.2.0';</code></pre>
  <blockquote>先验证，再发布。<figcaption>项目约定</figcaption></blockquote>
</Example>

== HTML

```html
<p>使用 <code>zui.Messager.show()</code> 显示消息。</p>
<pre><code>const releaseVersion = '1.2.0';</code></pre>
<blockquote>先验证，再发布。<figcaption>项目约定</figcaption></blockquote>
```

:::

`blockquote` 或 `.blockquote` 提供左侧边线，内部 `figcaption` 使用较小的辅助文字。`var` 和 `samp` 默认加粗。

## CSS 变量

| 变量 | 默认值 | 作用 |
| --- | --- | --- |
| `--font-h1-size` | `2.25rem` | 一级标题字号 |
| `--article-p-space` | `0.5em` | 文章段落、列表及媒体等的上下间距 |
| `--article-heading-space` | `0.5em` | 文章标题上下间距 |
| `--article-hr-space` | `1.5em` | 文章分割线上下间距 |
| `--article-cell-padding` | `0.25rem 0.75rem` | 文章表格单元格内边距 |

文章字号使用全局 `--font-size-article`；表头背景优先使用 `--table-head-bg`，否则回退到灰色背景。

```html
<article class="article" style="--article-p-space: 1em; --article-heading-space: 0.75em">
  <h2>自定义文章间距</h2>
  <p>变量可在单个容器上覆盖。</p>
</article>
```

## 引入

在 ZUI 源码工作区内可通过库名引入：

```js
import '@zui/typography';
```

`@zui/typography` 是源码工作区包。普通应用按[快速上手](/guide/start/)加载 ZUI 样式；按需构建时包含 `typography` 库。

基础元素规则会影响页面中的同名 HTML 元素，文章间距等增强规则仅作用于 `.article` 容器。

<script setup>
import {withBase} from 'vitepress';
</script>
