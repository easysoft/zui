---
category: guide/integration
---

# 在 Svelte 中使用 ZUI 组件

在 Svelte 5 中，可以用 `bind:value` 将业务状态与 ZUI 3 下拉选择器的值双向绑定。Svelte 管理容器的挂载和卸载，Picker 负责容器内的交互。

## 用 bind:value 绑定选中值

在 Svelte 5 工程中运行 `npm install zui@3.1.0`，将下面两个文件放在同一目录。在选择器中选择“禅道”会更新 `product`，点击“清空”会把空字符串传回选择器。

```svelte [App.svelte]
<script>
    import ZuiPicker from './ZuiPicker.svelte';
    import 'zui/css';

    let product = $state('zui');
    const products = [
        {value: 'zui', text: 'ZUI'},
        {value: 'zentao', text: '禅道'},
    ];
</script>

<ZuiPicker items={products} bind:value={product} />
<p>当前产品：{product || '未选择'}</p>
<button type="button" onclick={() => product = ''}>清空</button>
```

```svelte [ZuiPicker.svelte]
<script>
    import {onMount} from 'svelte';

    let {items, value = $bindable('')} = $props();
    let host;
    let picker;
    let loadFailed = $state(false);

    onMount(() => {
        let active = true;
        import('zui').then(({Picker}) => {
            if (!active) return;
            picker = new Picker(host, {
                items,
                value,
                $replace: false,
                $notDestroyOnDetach: true,
                placeholder: '请选择产品',
                onChange(next) {
                    value = next;
                },
            });
        }, () => {
            if (active) loadFailed = true;
        });

        return () => {
            active = false;
            picker?.destroy();
        };
    });

    $effect(() => {
        const options = {items, value};
        picker?.setOptions(options);
        if (picker?.inited) picker.render();
    });
</script>

<div bind:this={host}></div>
{#if loadFailed}<p role="alert">选择器加载失败。</p>{/if}
```

## 更新与卸载

`$bindable` 让 Picker 的 `onChange` 回调可以回写父组件。反过来，父组件修改选中值或替换选项数组时，`$effect` 将最新的 `value` 和 `items` 交给现有实例。Picker 首次渲染会读取保存的配置，后续更新用 `render()` 刷新。

在 SvelteKit 服务端渲染时，`onMount` 中的动态导入只在浏览器执行。保留同步的 `onMount` 回调，Svelte 才能接收它返回的清理函数。用 `{#if}` 移除 `<ZuiPicker>` 时，该函数销毁实例。若模块仍在下载，`active` 会阻止它在卸载后创建实例。

接入其他组件时，将其所需的宿主元素交给 ZUI，Svelte 的按钮、提示等内容放在宿主外。[Picker 选项](/lib/forms/picker/) · [Svelte 生命周期](https://svelte.dev/docs/svelte/lifecycle-hooks) · [Svelte 可绑定属性](https://svelte.dev/docs/svelte/$bindable)
