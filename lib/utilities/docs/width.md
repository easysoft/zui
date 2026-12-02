---
category: utilities/sizing
---

# 宽度

## 固定值

通过工具类 `w-*` 设置宽度为固定值，包含如下工具类：

<Example padding="p-0" class="overflow-auto" style="max-height: 300px">
  <table class="table">
    <thead class="sticky top-0">
      <tr>
        <th>工具类</th>
        <th>CSS 属性</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="h in fixedWidths" :key="h">
        <td class="font-mono">w-{{h}}</td>
        <td><code>width: {{h === 'px' ? '1px' : (h / 4) + 'rem'}};</code></td>
      </tr>
    </tbody>
  </table>
</Example>

## 百分比

通过工具类 `w-*` 设置宽度为百分比，包含如下工具类：

<Example padding="p-0" class="overflow-auto" style="max-height: 300px">
  <table class="table">
    <thead class="sticky top-0">
      <tr>
        <th>工具类</th>
        <th>CSS 属性</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="h in percentWidths" :key="h">
        <td class="font-mono">w-{{h}}</td>
        <td><code>width: {{h === 'full' ? '100' : Math.round(1000000000 * h.split('/')[0]/h.split('/')[1])/10000000}}%;</code></td>
      </tr>
    </tbody>
  </table>
</Example>

## 特殊值

通过工具类 `w-*` 设置宽度为特殊值，包含如下工具类：

<Example padding="p-0" class="overflow-auto" style="max-height: 300px">
  <table class="table">
    <thead class="sticky top-0">
      <tr>
        <th>工具类</th>
        <th>CSS 属性</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="[name, value] in specialWidths" :key="name">
        <td class="font-mono">w-{{name}}</td>
        <td><code>width: {{value ?? name}};</code></td>
      </tr>
    </tbody>
  </table>
</Example>

## 限制最大宽度

通过工具类 `max-w-*` 限制元素的最大宽度，包含如下工具类：

<Example padding="p-0" class="overflow-auto" style="max-height: 300px">
  <table class="table">
    <thead class="sticky top-0">
      <tr>
        <th>工具类</th>
        <th>CSS 属性</th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="[name, value] in maxWidths" :key="name">
        <td class="font-mono">max-w-{{name}}</td>
        <td><code>max-width: {{value ?? name}};</code></td>
      </tr>
    </tbody>
  </table>
</Example>

<script setup>
const fixedWidths = '0,px,0.5,1,1.5,2,2.5,3,3.5,4,5,6,7,8,9,10,11,12,14,16,20,24,28,32,36,40,44,48,52,56,60,64,72,80,96'.split(',');
const percentWidths = '1/2,1/3,2/3,1/4,2/4,3/4,1/5,2/5,3/5,4/5,1/6,2/6,3/6,4/6,5/6,1/12,2/12,3/12,4/12,5/12,6/12,7/12,8/12,9/12,10/12,11/12,12/12,full'.split(',');
const specialWidths = 'auto,screen:100vw,fit:fit-content,min:min-content,max:max-content'.split(',').map(v => v.split(':'));
const maxWidths = '0:0px,full:100%,none,xs:20rem,sm:24rem,md:28rem,lg:32rem,xl:36rem,2xl:42rem,3xl:48rem,4xl:56rem,5xl:64rem,6xl:72rem,7xl:80rem,min:min-content,max:max-content,fit:fit-content'.split(',').map(v => v.split(':'));
</script>
