section: basic
id: hello
description: 文档基本结构
icon: icon-smile
filter: helloworld helloworld
---

# Hello world

下载并解压 [ZUI 生产包](#basic/download)，将下面的代码保存为与 `dist/` 文件夹同级的 `index.html`，用浏览器打开。点击关闭按钮即可收起欢迎消息。

```html
<!DOCTYPE html>
<html lang="zh-cn">
  <head>
    <meta charset="utf-8">
    <meta http-equiv="X-UA-Compatible" content="IE=edge">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Hello, ZUI!</title>
    <link rel="stylesheet" href="dist/css/zui.min.css">
  </head>
  <body class="container">
    <h1>Hello, ZUI!</h1>
    <div class="alert alert-success">
      <button type="button" class="close" data-dismiss="alert" aria-label="关闭">&times;</button>
      欢迎使用 ZUI。
    </div>

    <script src="dist/lib/jquery/jquery.js"></script>
    <script src="dist/js/zui.min.js"></script>
  </body>
</html>
```

如需兼容 IE8，请参阅[兼容 IE 浏览器](#basic/ie)。
