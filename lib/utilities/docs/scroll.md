---
category: utilities/interactivity
---

# 滚动

使用 `scroll-smooth` 或 `scroll-auto` 控制滚动容器通过脚本或锚点定位内容时的滚动方式。

## 平滑滚动

<Example>
  <div ref="smooth" class="scroll-smooth overflow-auto h-24">
    <div v-for="(color, index) in colors" :key="color" :class="color" class="center h-full font-bold text-xl">{{index + 1}}</div>
  </div>
  <div class="row flex-wrap items-center justify-center gap-2 mt-2">
    <span>滚动到</span>
    <button v-for="number in 4" :key="number" type="button" class="btn" :aria-label="'平滑滚动到第 ' + number + ' 项'" @click="scrollToItem(smooth, number)">{{number}}</button>
  </div>
</Example>

## 立即滚动

<Example>
  <div ref="instant" class="scroll-auto overflow-auto h-24">
    <div v-for="(color, index) in colors" :key="color" :class="color" class="center h-full font-bold text-xl">{{index + 1}}</div>
  </div>
  <div class="row flex-wrap items-center justify-center gap-2 mt-2">
    <span>滚动到</span>
    <button v-for="number in 4" :key="number" type="button" class="btn" :aria-label="'立即滚动到第 ' + number + ' 项'" @click="scrollToItem(instant, number)">{{number}}</button>
  </div>
</Example>

<script setup>
import {ref} from 'vue';

const smooth = ref(null);
const instant = ref(null);
const colors = ['primary-pale', 'success-pale', 'danger-pale', 'warning-pale'];

function scrollToItem(container, number) {
    container.scrollTo({top: container.clientHeight * (number - 1)});
}
</script>

<style scoped>
@media (prefers-reduced-motion: reduce) {
  .scroll-smooth {scroll-behavior: auto;}
}
</style>
