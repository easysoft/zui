section: basic
id: hello
description: Document structure
icon: icon-smile
filter: helloworld helloworld
---

# Hello World

Download and extract the [ZUI distribution](#basic/download). Save the following as `index.html` next to the extracted `dist/` folder, then open it in a browser. Click the close button to dismiss the message.

```html
<!DOCTYPE html>
<html lang="en">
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
      <button type="button" class="close" data-dismiss="alert" aria-label="Close">&times;</button>
      Welcome to your first ZUI page.
    </div>

    <script src="dist/lib/jquery/jquery.js"></script>
    <script src="dist/js/zui.min.js"></script>
  </body>
</html>
```

For IE8 support, see [Internet Explorer compatibility](#basic/ie).
