# ZUI 3

ZUI 3 是一套不依赖特定 JavaScript 框架的 Web UI 组件库。你可以直接使用 CSS 工具类和表单控件，也可以通过原生 DOM API 操作下拉菜单、对话框和数据表格。ZUI 支持按需构建，内置深色模式，可通过 CSS 变量定制主题。

[官网](https://openzui.com/) · [开发文档](https://easysoft.github.io/zui/dev/) · [更新日志](./CHANGELOG.md) · [GitHub](https://github.com/easysoft/zui) · [English](./README.en.md)

## 快速开始

### 通过 CDN 使用

将以下代码保存为 `index.html`，用浏览器打开后点击“显示消息”。

```html
<!doctype html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>ZUI 3</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/zui/dist/zui.css">
</head>
<body>
    <button id="helloZui" type="button" class="btn primary">显示消息</button>
    <script src="https://cdn.jsdelivr.net/npm/zui/dist/zui.js"></script>
    <script>
        document.querySelector('#helloZui').addEventListener('click', () => {
            zui.Messager.show('ZUI 3 已就绪！');
        });
    </script>
</body>
</html>
```

生产环境建议在 CDN 地址中指定版本号，确保 CSS 和 JavaScript 版本一致。

### 通过 npm 包使用

```sh
pnpm add zui
```

在支持 CSS 导入的项目中，直接引入样式和组件。

```js
import 'zui/css';
import {Messager} from 'zui';

Messager.show('ZUI 3 已就绪！');
```

npm 包自带 TypeScript 类型声明。使用服务端渲染（SSR）时，请在客户端加载 ZUI 并初始化组件。

## AI Agent 技能

- `$zui` 帮你在已有项目中接入 ZUI 或排查问题。
- `$zui-build` 在空目录中生成可直接运行的静态页面。

使用 Codex 时，运行以下命令安装插件，然后重启 Codex 并新建会话。

```sh
codex plugin marketplace add easysoft/zui
codex plugin add zui@zui
```

[其他安装方式与调用示例](./skills/README.md) · [源码 API 索引](./ai.md)

## 源码开发

开发环境需要 Node.js 22.13+ 和 pnpm 12.16.1。

```sh
git clone https://github.com/easysoft/zui.git
cd zui
pnpm install
pnpm dev
```

打开 <http://127.0.0.1:5173/> 选择组件，或直接访问[按钮调试页](http://127.0.0.1:5173/button/)。组件源码、调试入口和文档位于 `lib/<库名>/`。

| 命令 | 用途 |
| --- | --- |
| `pnpm docs:dev` | 在 <http://127.0.0.1:5174/> 预览文档 |
| `pnpm test` | 运行单元测试和 DOM 组件测试 |
| `pnpm check` | 检查代码风格、类型和 AI 文档，运行单元、DOM 和技能测试 |
| `pnpm test:e2e` | 在 Chromium 中运行端到端测试 |
| `pnpm build` | 构建浏览器产物到 `dist/zui/` |
| `pnpm test:build` | 验证浏览器产物、npm 包和 TypeScript 声明 |

### 定制构建

用多个 `--lib` 指定要打包的库。以下命令将按钮、下拉菜单及其依赖打包到 `dist/zui-custom/`。

```sh
pnpm build --lib button --lib dropdown --name zui-custom
```

开发、预览和构建时，可用 `--extensions` 加载全部已注册扩展，或重复使用 `--extension <组名或目录>` 指定来源。

[扩展库接入](./docs/docs/guide/customize/exts-lib.md) · [构建选项与体积分析](./docs/docs/guide/customize/build.md) · [npm 打包与发布](./docs/docs/guide/customize/build.md#npm-候选包与发布)

## 参与贡献

欢迎[提交 Issue](https://github.com/easysoft/zui/issues) 或 Pull Request。提交代码前请运行 `pnpm check`，并按[自动化测试指南](./docs/docs/guide/contributes/testing.md)补充与改动相关的测试。

---

[MIT 许可证](./LICENSE) · [ZUI 1 官网](https://openzui.com/1/) · [ZUI 1 源码](https://github.com/easysoft/zui/tree/zui1)
