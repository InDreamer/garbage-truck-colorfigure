# 压缩式垃圾车 · 结构拆解图

一个自包含的交互式等距(isometric)手绘风格页面:拖动旋转垃圾车,开启透视模式查看内部压缩机构的工作过程。

直接用浏览器打开 `truck.html` 即可。

## 构建

`truck.html` 由 `core.js` 和 `src/*.js` 拼接生成:

```
python3 mk.py
```

## 开发辅助

- `shot.sh` / `pw.py`:用无头 Chromium / Playwright 截图和做交互测试
