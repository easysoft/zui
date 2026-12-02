---
category: utilities/flex
---

# align-items

使用 `items-*` 设置 Flex 容器中子元素沿交叉轴的对齐方式。

<template v-for="item in alignItemsJson">
  <h3><code>{{item}}</code></h3>
  <Example>
    <div :class="item" class="flex h-24 gap-2 surface" >
      <div v-for="(size, index) in ['text-sm', 'text-base', 'text-xl']" :key="size" :class="size" class="secondary grow p-2 text-center">
        {{index + 1}}
      </div>
    </div>
  </Example>
</template>

<script setup>
  const alignItemsJson = [
    'items-center',
    'items-start',
    'items-end',
    'items-baseline',
    'items-stretch',
  ]
</script>
