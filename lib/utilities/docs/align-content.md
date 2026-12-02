---
category: utilities/flex
---


# align-content

使用 `content-*` 应用 CSS `align-content` 属性设置 Flex 容器中多行子元素沿交叉轴的对齐方式。

## 效果展示

<template v-for="item in alignContentJson">
  <h3><code>{{item}}</code></h3>
  <Example>
    <div :class="item" class="flex flex-wrap h-32 gap-y-2 surface" >
      <div v-for="index in 6" :key="index" class="secondary center basis-1/3 h-6">
        {{index}}
      </div>
    </div>
  </Example>
</template>

<script setup>
  const alignContentJson = [
    'content-center',
    'content-start',
    'content-end',
    'content-between',
    'content-around',
    'content-evenly',
  ];
</script>
