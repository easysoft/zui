---
category: utilities/typography
---

# 空白处理

## 定义

使用 `whitespace-*` 控制连续空格、文本换行符和自动换行。

<Example padding="p-0">
  <table class="table">
    <thead>
      <tr>
        <th>工具类</th>
        <th>属性</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="item in whitespaceList" :key="item.name">
        <td class="font-mono">{{item.name}}</td>
        <td><code>{{item.desc}}</code></td>
      </tr>
    </tbody>
   </table>
</Example>

## 示例

### 不保留空格不自动换行

使用 `whitespace-nowrap` 会合并连续空白，并让文本保持在同一行。

::: tabs

== 示例

<Example background="light-circle">
  <div class="whitespace-nowrap border canvas w-56 max-w-full overflow-x-auto">{{exampleText}}</div>
</Example>

== HTML

```html
<div class="whitespace-nowrap border canvas w-56 max-w-full overflow-x-auto">  客户门户 v1.2 发布安排
    负责人    林悦
    评审时间  周五 15:00
    发布范围  工单查询、附件预览与消息通知</div>
```

:::

### 保留空格不自动换行

使用 `whitespace-pre` 来保留元素中的换行和空格。文本不会自动换行。

::: tabs

== 示例

<Example background="light-circle">
  <div class="whitespace-pre border canvas w-56 max-w-full overflow-x-auto">{{exampleText}}</div>
</Example>

== HTML

```html
<div class="whitespace-pre border canvas w-56 max-w-full overflow-x-auto">  客户门户 v1.2 发布安排
    负责人    林悦
    评审时间  周五 15:00
    发布范围  工单查询、附件预览与消息通知</div>
```

:::

### 不保留空格自动换行

使用 `whitespace-pre-line` 保留换行符、合并连续空白，并允许自动换行。

::: tabs

== 示例

<Example background="light-circle">
  <div class="whitespace-pre-line border canvas w-56 max-w-full overflow-x-auto">{{exampleText}}</div>
</Example>

== HTML

```html
<div class="whitespace-pre-line border canvas w-56 max-w-full overflow-x-auto">  客户门户 v1.2 发布安排
    负责人    林悦
    评审时间  周五 15:00
    发布范围  工单查询、附件预览与消息通知</div>
```

:::

### 保留空格自动换行

使用 `whitespace-pre-wrap` 保留换行符和连续空格，并允许自动换行。

::: tabs

== 示例

<Example background="light-circle">
  <div class="whitespace-pre-wrap border canvas w-56 max-w-full overflow-x-auto">{{exampleText}}</div>
</Example>

== HTML

```html
<div class="whitespace-pre-wrap border canvas w-56 max-w-full overflow-x-auto">  客户门户 v1.2 发布安排
    负责人    林悦
    评审时间  周五 15:00
    发布范围  工单查询、附件预览与消息通知</div>
```

:::

<script setup>
const whitespaceList = [
    {name: 'whitespace-nowrap',   desc: 'white-space: nowrap;'},
    {name: 'whitespace-pre',      desc: 'white-space: pre;'},
    {name: 'whitespace-pre-line', desc: 'white-space: pre-line;'},
    {name: 'whitespace-pre-wrap', desc: 'white-space: pre-wrap;'},
];
const exampleText = `  客户门户 v1.2 发布安排
    负责人    林悦
    评审时间  周五 15:00
    发布范围  工单查询、附件预览与消息通知`;
</script>
