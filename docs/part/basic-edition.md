section: basic
id: edition
description: 选择合适的版本
icon: icon-code-fork
filter: xuanzebanben xzbb
---

# 选择版本和定制

ZUI 中提供了众多丰富的 Web 组件，几乎为你准备构建现代Web应用所有基础内容。但大部分场景并不需要所有组件，所以并没有将所有内容打包为一个 CSS 文件和一个 JS 文件。标准版中仅包含常用的组件，这些组件用于绝大部分场景。

在构建轻量级的应用时需要的内容更少。ZUI预编译版本中提供了一个简洁的版本。简洁版包含了 ZUI 中大部分常用内容，经过压缩后体积更小。你可以在 dist 目录下找到文件名包含 '.lite' 的文件即为简洁版。

## 标准版

在标准版中包含绝大部分常用组件。预编译的标准版包含以下文件：

```
zui/
└── dist/
    ├── css/                    CSS文件
    │   ├── zui.css
    │   └── zui.min.css
    ├── js/                     Javascript文件
    │   ├── zui.js
    │   └── zui.min.js
    └── fonts/                  图标字体文件
        ├── zenicon.eot
        ├── zenicon.ttf
        ├── zenicon.woff
        └── zenicon.svg
```

## 简洁版

在简洁版中包含大部分常用组件。标准版中已包含简洁版的所有内容。预编译的简洁版包含以下文件：

```
zui/
└── dist/
    ├── css/                     CSS文件
    │   ├── zui.lite.css
    │   └── zui.lite.min.css
    ├── js/                      Javascript文件
    │   ├── zui.lite.js
    │   └── zui.lite.min.js
    └── fonts/                   图标字体文件
        ├── zenicon.eot
        ├── zenicon.ttf
        ├── zenicon.woff
        └── zenicon.svg
```

## 独立组件

一些组件可能既不包含在标准版中，也没有包含在简洁版中，使用时只需要按需引用对应的资源文件即可。你可以在以下目录中找到独立组件包含的资源文件：

```
zui/
└── dist/
    └── lib/                      独立加载的组件
        ├── chosen/               Chosen组件
        ├── datetimepicker/       日期时间选择组件
        ├── datatable/            数据表格组件
        └── ...                   更多组件....
```

<div class="alert alert-warning-inverse">
  <h4>提示</h4>
  <p>ZUI 包含的很多独立组件都需要jQuery和ZUI的其他基础插件支持，所以尽量配合 jQuery 和 ZUI 标准版或简洁版来使用。</p>
</div>

## 组件清单

组件清单帮助你快速查找所需的组件是否包含在指定版本中。在 ZUI 中目前包含 <span class="components-count"></span> 个可以选择使用的组件（不包括合并组件）。

<table class="table table-bordered" id="buildTable">
  <thead>
    <tr>
      <th data-width="auto">组件</th>
      <th data-width="7%" style="width: 7%" class="text-center">标准版</th>
      <th data-width="7%" style="width: 7%" class="text-center">简洁版</th>
      <th data-width="7%" style="width: 7%" class="text-center">独立组件</th>
      <th data-width="15%" style="width: 15%" class="text-center">来源</th>
      <th data-width="9%" style="width: 9%" class="text-center">许可</th>
      <th data-width="30%" style="width: 30%" class="text-center">版本及描述</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td colspan="5" class="text-muted">正在加载列表...</td>
    </tr>
  </tbody>
</table>

<div class="alert alert-primary-inverse">
  <h4>提示</h4>
  <p>几乎所有第三方组件都经过 ZUI 定制，这些组件一般也不会一直与官方最新版本保持同步。</p>
</div>

## 用 Node 24 构建

使用 Node.js 24 LTS，在 ZUI 源码根目录安装构建器依赖，再选择要生成的目标。

```sh
npm --prefix tools/builder ci
npm run build -- picker
```

`picker` 输出到 `dist/lib/picker/`。将目标换成 `dist` 可生成整套发行包，`standard`、`lite`、`theme` 分别构建标准版、简洁版和主题，`doc` 更新文档站点的资源。运行 `npm run watch -- picker` 会先构建，再监听源码变更并重建该目标。

构建器依次合并 `zui.json`、根目录中存在的 `zui.templates.json`、`zui.custom.json`，最后按命令行顺序应用 `--config`。参数支持相对于源码根目录的模块路径，`~t/` 指向 `templates/`。如果项目在 `templates/site/zui.json` 中定义了 `site`，可运行以下命令。

```sh
npm run build -- site --config=~t/site/zui.json
```

## 使用原有 Gulp 任务

项目通过 `gulpfile.custom.js` 调用 Gulp 插件、重命名文件或部署到其他目录时，可继续使用同版本的 Gulp 3 入口。在 Node 10.13 环境中，从源码根目录运行以下命令。下表中的 `gulp` 可用 `npx gulp` 调用本地安装的版本。

```sh
npm ci --ignore-scripts
npx gulp build -picker
```

<table class="table table-bordered">
  <thead>
    <tr>
      <th style="width: 200px">命令</th>
      <th style="width: 40%">说明</th>
      <th>输出目录</th>
    </tr>
  </thead>
  <tbody>
    <tr>
      <td>`gulp build -standard`</td>
      <td>编译标准版</td>
      <td>
        <ul>
          <li>`dist/js/zui*.js`</li>
          <li>`dist/css/zui*.css`</li>
          <li>`dist/fonts/**`</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td>`gulp build -lite`</td>
      <td>编译简洁版</td>
      <td>
        <ul>
          <li>`dist/js/zui.lite*.js`</li>
          <li>`dist/css/zui.lite*.css`</li>
          <li>`dist/fonts/**`</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td>`gulp build -dist`</td>
      <td>编译标准版和简洁版以及常用独立组件</td>
      <td>
        <ul>
          <li>`dist/js/**`</li>
          <li>`dist/css/**`</li>
          <li>`dist/fonts/**`</li>
          <li>`dist/lib/*/**`</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td>`gulp dist`</td>
      <td>`gulp build -dist`的简单写法</td>
      <td>
        <ul>
          <li>`dist/js/**`</li>
          <li>`dist/css/**`</li>
          <li>`dist/fonts/**`</li>
          <li>`dist/lib/*/**`</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td>`gulp lib`</td>
      <td>`gulp build -lib`的简单写法，编译所有独立组件</td>
      <td>
        <ul>
          <li>`dist/lib/**`</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td>`gulp build -doc`</td>
      <td>编译文档所需资源</td>
      <td>
        <ul>
          <li>`docs/js/doc*.js`</li>
          <li>`docs/css/doc*.css`</li>
          <li>`docs/fonts/**`</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td>`gulp build -theme`</td>
      <td>编译主题</td>
      <td>
        <ul>
          <li>`dist/css/zui-theme*.css`</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td>`gulp build -[build name]`</td>
      <td>编译独立组件包，`[build name]`为组件包名称，可以为`calendar`、`kindeditor`、`chosen`等</td>
      <td>
        <ul>
          <li>`dist/lib/[build name]/**`</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td>`gulp build -[control name]`</td>
      <td>编译单独控件，`[control name]`为控件名称，可以为`button`、`alerts`、`panels`等</td>
      <td>
        <ul>
          <li>`dist/lib/[control name]/**`</li>
        </ul>
      </td>
    </tr>
    <tr>
      <td>`gulp watch:doc`</td>
      <td colspan="2">监听`src/`目录下的文件变更，当文件发生更改之后立即调用 `gulp build -doc`命令。</td>
    </tr>
    <tr>
      <td>`gulp watch:dist`</td>
      <td colspan="2">监听`src/`目录下的文件变更，当文件发生更改之后立即调用 `gulp build -dist`命令。</td>
    </tr>
    <tr>
      <td>`gulp watch:theme`</td>
      <td colspan="2">监听`src/`目录下的文件变更，当文件发生更改之后立即调用 `gulp build -theme`命令。</td>
    </tr>
    <tr>
      <td>`gulp prettify:js`</td>
      <td colspan="2">整理并优化`src/`目录下所有javascript源码文件的代码格式。</td>
    </tr>
  </tbody>
</table>

你也可以通过编辑`gulpfile.js`文件来定义自己的编译任务。

### 自定义gulpfile

你可以在ZUI源码根目录新建一个`gulpfile.custom.js`文件，然后在此文件中自定义更多的gulp任务。

```js
// 文件：gulpfile.custom.js
// 必须导出一个函数 function(gulp, $)
module.exports = function(gulp, $) {
    // 自定义gulp任务'hello'
    gulp.task('hello', function() {
        console.log('hello world!');
    });

    // 第二个参数 $ 包含gulpfile.js中大部分可用工具函数和数据
    // $: {
    //     less: less,
    //     cssmin: cssmin,
    //     csscomb: csscomb,
    //     autoprefixer: autoprefixer,
    //     concat: concat,
    //     header: header,
    //     uglify: uglify,
    //     rename: rename,
    //     change: change,
    //     sourcemaps: sourcemaps,
    //     prettify: jsbeautifier
    //     buildBundle: buildBundle,
    //     zui: zui,
    //     pkg: pkg,
    //     del: del,
    //     mkdirp: mkdirp,
    //     runSequence: runSequence
    // }
};
```

<script>
function onPageLoad() {
  return false;
}
function afterPageLoad() {
    if($.doc) {
        $.doc.displayPkgLibTable($('#buildTable'));
    }
    setTimeout($.doc.stopPageLoading, 1500);
}
</script>
