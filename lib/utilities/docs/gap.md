---
category: utilities/flex
---

# gap

`gap-*` 同时设置行间距和列间距。`gap-x-*` 只设置列间距，`gap-y-*` 只设置行间距。间距只出现在项目之间。

<template v-for="item in ['gap-4', 'gap-x-4', 'gap-y-4']" :key="item">
  <h2><code>{{item}}</code></h2>
  <Example>
    <div :class="item" class="flex flex-wrap w-40 surface">
      <div v-for="index in 4" :key="index" class="center secondary w-16 h-8">{{index}}</div>
    </div>
  </Example>
</template>

三个方向均支持 `0`、`px`、`0.5`、`1`、`1.5`、`2`、`2.5`、`3`、`3.5`、`4`、`5`、`6`、`7`、`8`。`px` 表示 1px，数字按[间距步长](/guide/config/base/spacing.html)换算。另外可用 `gap-3px` 将行间距和列间距都设为 3px。
