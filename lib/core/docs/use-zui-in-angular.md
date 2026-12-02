---
category: guide/integration
---

# 在 Angular 中使用 ZUI 组件

在 Angular 20 及以上版本中，可以用独立组件包装 ZUI 3 的下拉选择器。父组件通过 `[(value)]` 读写选中值，Picker 渲染在子组件的空容器中。

## 用 `[(value)]` 绑定选中值

在 Angular 工程中运行 `npm install zui@3.1.0`，在全局样式文件中引入 ZUI 样式，让选择器和弹出菜单都能使用。

```css [src/styles.css]
@import 'zui/css';
```

将下面两个 TypeScript 文件放在同一目录。选择“禅道”会更新 `product` 信号，点击“清空”会把空字符串传回选择器。

```ts [app.ts]
import {Component, signal} from '@angular/core';
import {ZuiPickerComponent} from './zui-picker.component';

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [ZuiPickerComponent],
    template: `
        <app-zui-picker [items]="products" [(value)]="product" />
        <p>当前产品：{{ product() || '未选择' }}</p>
        <button type="button" (click)="product.set('')">清空</button>
    `,
})
export class App {
    readonly product = signal('zui');
    readonly products = [
        {value: 'zui', text: 'ZUI'},
        {value: 'zentao', text: '禅道'},
    ];
}
```

```ts [zui-picker.component.ts]
import {afterNextRender, Component, DestroyRef, effect, ElementRef, inject, input, model, signal, viewChild} from '@angular/core';
import type {Picker, PickerOptions} from 'zui';

@Component({
    selector: 'app-zui-picker',
    standalone: true,
    template: `
        <div #host></div>
        @if (loadFailed()) { <p role="alert">选择器加载失败。</p> }
    `,
})
export class ZuiPickerComponent {
    readonly items = input.required<PickerOptions['items']>();
    readonly value = model.required<string>();
    protected readonly loadFailed = signal(false);

    private readonly host = viewChild.required<ElementRef<HTMLDivElement>>('host');
    private picker?: Picker;

    private getOptions() {
        return {items: this.items(), value: this.value()};
    }

    constructor() {
        const destroyRef = inject(DestroyRef);
        afterNextRender(async () => {
            const zui = await import('zui').catch(() => null);
            if (destroyRef.destroyed) return;
            if (!zui) {
                this.loadFailed.set(true);
                return;
            }

            this.picker = new zui.Picker(this.host().nativeElement, {
                ...this.getOptions(),
                $replace: false,
                $notDestroyOnDetach: true,
                placeholder: '请选择产品',
                onChange: next => this.value.set(next),
            });
        });

        effect(() => {
            const options = this.getOptions();
            this.picker?.setOptions(options);
            if (this.picker?.inited) this.picker.render();
        });
        destroyRef.onDestroy(() => this.picker?.destroy());
    }
}
```

## 更新与卸载

`model.required<string>()` 提供 `value` 输入和 `valueChange` 输出。Picker 的 `onChange` 收到选中值后写入模型，父组件的信号随之更新。父组件更新信号或替换选项数组时，`effect` 将新值传给已有实例。初始化前通过 `setOptions()` 保存配置，完成后调用 `render()` 刷新。

`afterNextRender` 只在浏览器运行，因此可以在此处动态导入依赖 DOM 的 ZUI 运行时。顶部的 `import type` 只提供 TypeScript 类型。模块加载后再读取当前输入和视图引用。路由离开或 `@if` 移除组件时，`DestroyRef` 负责销毁实例。加载期间销毁则跳过创建。

其他组件需要绑定输入框或触发按钮时，按其 API 更换模板中的 `#host` 元素和 `ElementRef` 类型。[Picker 选项](/lib/forms/picker/) · [Angular 双向绑定](https://angular.dev/guide/templates/two-way-binding) · [Angular 渲染回调](https://angular.dev/api/core/afterNextRender)
