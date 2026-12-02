---
category: guide/integration
---

# 在 Vue 中使用 ZUI 组件

在 Vue 3.4 及以上版本中，可以把 ZUI 3 的下拉选择器封装为支持 `v-model` 的 Vue 组件。父组件保存选中值，Picker 渲染在一个空的 `div` 中。

## 用 v-model 绑定选中值

在支持单文件组件的 Vue 工程中运行 `npm install zui@3.1.0`，将下面两个文件放在同一目录。选择“禅道”会更新页面中的产品值，点击“清空”会让选择器恢复占位文字。

```vue [App.vue]
<script setup>
import {ref} from 'vue';
import ZuiPicker from './ZuiPicker.vue';
import 'zui/css';

const product = ref('zui');
const products = [
    {value: 'zui', text: 'ZUI'},
    {value: 'zentao', text: '禅道'},
];
</script>

<template>
    <ZuiPicker v-model="product" :items="products" />
    <p>当前产品：{{ product || '未选择' }}</p>
    <button type="button" @click="product = ''">清空</button>
</template>
```

```vue [ZuiPicker.vue]
<script setup>
import {onBeforeUnmount, onMounted, ref, watch} from 'vue';

const props = defineProps({items: {type: Array, required: true}});
const value = defineModel({type: String, required: true});
const host = ref(null);
const loadFailed = ref(false);
let picker;

const getOptions = () => ({items: props.items, value: value.value});

onMounted(async () => {
    const zui = await import('zui').catch(() => null);
    if (!host.value) return;
    if (!zui) {
        loadFailed.value = true;
        return;
    }

    picker = new zui.Picker(host.value, {
        ...getOptions(),
        $replace: false,
        $notDestroyOnDetach: true,
        placeholder: '请选择产品',
        onChange(next) {
            value.value = next;
        },
    });
});

watch(getOptions, options => {
    picker?.setOptions(options);
    if (picker?.inited) picker.render();
});

onBeforeUnmount(() => picker?.destroy());
</script>

<template>
    <div ref="host"></div>
    <p v-if="loadFailed" role="alert">选择器加载失败。</p>
</template>
```

## 更新与卸载

`defineModel()` 将 Picker 的 `onChange(value, oldValue)` 回调接到父组件的 `v-model`。父组件修改 `product` 或替换 `products` 数组时，`watch` 把新配置交给同一实例。清空时传空字符串。选项来自接口时，给响应式变量赋一个新数组即可，无需深度监听。

`onMounted` 只在客户端执行，因此这两个文件也可以用于 Nuxt 等有服务端渲染的工程。模块加载完成后才读取当前配置和模板引用。如果此时组件已卸载，引用已清空，便会跳过创建。Picker 首次渲染前的变化由 `setOptions()` 保存，初始化完成后才需要调用 `render()`。

条件显示时，将 `v-if` 放在 `<ZuiPicker>` 上，让 Vue 在移除组件前调用 `destroy()`。容器里的子节点交由 Picker 管理。接入其他组件时，按该组件的 API 选择宿主元素，例如输入框或触发按钮。[Picker 选项](/lib/forms/picker/) · [Vue 组件 v-model](https://cn.vuejs.org/guide/components/v-model.html) · [Vue 组合式生命周期](https://cn.vuejs.org/api/composition-api-lifecycle.html)
