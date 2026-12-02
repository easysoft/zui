---
category: guide/helpers
---

# 本地存储

使用 `zui.store` 保存页面偏好、筛选条件等可序列化为 JSON 的数据。默认实例读写当前源的 [localStorage](https://developer.mozilla.org/zh-CN/docs/Web/API/Window/localStorage)，刷新页面后仍可读取。

只需在当前标签页保留数据时，使用 `zui.store.session` 读写 [sessionStorage](https://developer.mozilla.org/zh-CN/docs/Web/API/Window/sessionStorage)。两者使用相同的读写方法。

## 存储数据

存储数据使用 `Store` 实例上的 `set` 方法。

**示例**

```js
zui.store.set('pageSize', 20);
```

## 读取数据

读取数据使用 `Store` 实例上的 `get` 方法。

**示例**

```js
zui.store.get('pageSize'); // 基于存储数据的例子应该返回 20
```

## 移除数据

移除数据使用 `Store` 实例上的 `remove` 方法。

**示例**

```js
zui.store.remove('pageSize');
```

## 遍历数据

遍历数据使用 `Store` 实例上的 `each` 方法。

**示例**

```js
zui.store.each((name, value) => {
    console.log(name, '=', value);
});
```

## 获取所有数据

获取所有数据使用 `Store` 实例上的 `getAll` 方法。

**示例**

```js
zui.store.set('pageSize', 20);
zui.store.set('viewMode', 'list');

zui.store.getAll(); // 仅含上面两项时： {pageSize: 20, viewMode: 'list'}
```

## 操作本地会话数据

要操作此次会话在本地的数据可以通过 `zui.store.session` 实例上的方法。

**示例**

```js
zui.store.session.set('currentProject', 'customer-portal');
zui.store.session.set('taskFilter', {status: 'active', owner: 'linyue'});

zui.store.session.getAll(); // 仅含上面两项时：{currentProject: 'customer-portal', taskFilter: {status: 'active', owner: 'linyue'}}
```

::: warning
会话数据可在同一标签页的同源页面间访问，刷新后仍保留，关闭该页签后清除。
:::

## 创建独立的读写实例

通常使用默认实例 `zui.store` 即可读写数据，但有时需要一个独立的存储实例，可以通过 `zui.store.create` 方法创建一个 `Store` 实例实现。

**示例**

`zui.store.create(name, type)` 的第二个参数用于指定存储类型，留空时默认创建**本地存储**（`local`）；需要会话存储时必须显式传入 `'session'`。

```js
/* 分别创建一个本地存储和会话存储实例 */
const myStore = zui.store.create('projectTable');
const mySessionStore = zui.store.create('reviewSession', 'session');

/* 分别设置同名的存储的值 */
zui.store.set('pageSize', 10);
myStore.set('pageSize', 20);
mySessionStore.set('pageSize', 50);

/* 他们可以读取到同名的各自的值 */
zui.store.get('pageSize');          // 返回 10
myStore.get('pageSize');            // 返回 20
mySessionStore.get('pageSize');     // 返回 50
```

## 切换存储配置

使用 `switch` 方法可以将实例切换到另一个存储配置（`id`）。切换后已经通过 `zui.store.session` 创建的会话实例也会同步到新的配置，不会继续写入旧配置。

```js
zui.store.switch('linyue'); // 之后 zui.store 和 zui.store.session 都读写 linyue 的界面偏好
```

## 直接使用 `Store` 类

除了默认的 `zui.store` 实例，也可以通过全局对象上的 `zui.Store` 类创建自己的实例。

```js
const myStore = new zui.Store('projectPreferences', 'local');
myStore.set('taskFilter', {status: 'active', owner: 'linyue'});
```

## 模块引入（ESM / npm）

在浏览器项目中，标准 npm 包从 `zui` 导入 `Store` 类或默认实例：

```js
import {Store, store} from 'zui';

const myStore = new Store('projectPreferences', 'local');
myStore.set('taskFilter', {status: 'active', owner: 'linyue'});
```

ZUI 源码工作区可从 `@zui/store` 导入，需要解析工作区包并编译 TypeScript。

## 存储不可用时的回退

在禁用本地存储或受限的环境（如部分沙箱化 iframe）中，`Store` 不会构造失败或抛出异常，而是自动回退到实例内部的内存缓存。此时数据在页面刷新后不会保留，读写行为仍然可用。
