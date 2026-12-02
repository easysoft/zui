---
category: utilities/layout
---

# 层级

## 定义

用于控制元素的堆叠层级的工具类。

<Example padding="p-0">
  <table class="table">
    <thead>
      <tr>
        <th>工具类</th>
        <th>属性</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="item in zIndexList">
        <td class="font-mono">{{item.name}}</td>
        <td><code>{{item.desc}}</code></td>
      </tr>
    </tbody>
   </table>
</Example>

## 效果展示

::: tabs

== 示例

<Example background="light-grid">
  <div class="relative h-32">
    <div class="absolute top-0 left-0 z-20 w-20 h-16 secondary rounded center shadow-md">z-20</div>
    <div class="absolute top-4 left-6 z-10 w-20 h-16 primary rounded center shadow-md">z-10</div>
    <div class="absolute top-8 left-8 z-0 w-20 h-16 gray rounded center shadow-md">z-0</div>
  </div>
</Example>

== HTML

```html
<div class="relative h-32">
  <div class="absolute top-0 left-0 z-20 w-20 h-16 secondary rounded center shadow-md">z-20</div>
  <div class="absolute top-4 left-6 z-10 w-20 h-16 primary rounded center shadow-md">z-10</div>
  <div class="absolute top-8 left-8 z-0 w-20 h-16 gray rounded center shadow-md">z-0</div>
</div>
```

:::

<script setup>
const zIndexList = [
    {name: 'z-0', desc: 'z-index: 0;'},
    {name: 'z-10', desc: 'z-index: 10;'},
    {name: 'z-20', desc: 'z-index: 20;'},
    {name: 'z-30', desc: 'z-index: 30;'},
    {name: 'z-40', desc: 'z-index: 40;'},
    {name: 'z-50', desc: 'z-index: 50;'},
    {name: 'z-auto', desc: 'z-index: auto;'},
];
</script>
