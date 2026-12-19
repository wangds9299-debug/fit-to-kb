# fit-to-kb

**在浏览器里把图片压缩到指定大小以内，并且保留能放下的最高画质。**

[English](./README.md) · [在线演示](https://wangds9299-debug.github.io/fit-to-kb/) · 零依赖 · 约 3 KB · MIT

电商平台、报名表、后台上传经常要求"主图不超过 500 KB"。写死 `quality: 0.7` 要么超限，要么白白损失画质。`fit-to-kb` 用二分查找编码质量，刚好落在目标以内；只有最低可接受质量都放不下时才按比例缩小尺寸。

```js
import { fitToKB } from 'fit-to-kb';

const { blob, quality, width, height } = await fitToKB(file, { maxKB: 500 });
// blob.size <= 500 * 1024，且是能放下的最高画质
```

## 特点

- **精确卡线、画质优先**：先试最高质量，不行再在 `[minQuality, maxQuality]` 里二分 7 次（精度约 1%）。
- **必要时才缩图**，等比缩放，有最小边保护。
- **本来就够小的文件原样返回**，不重复编码。
- **PNG 友好**：PNG 没有质量参数，超限时转 JPEG（也可 `format: 'png'` 强制保留），透明区域铺白底不发黑。
- **主线程和 Web Worker 都能跑**（优先用 `OffscreenCanvas` + `createImageBitmap`，自动处理 EXIF 方向）。
- **纯本地**，图片不出浏览器。

## 安装

```bash
npm i github:wangds9299-debug/fit-to-kb
```

免构建直接用：

```html
<script type="module">
  import { fitToKB } from 'https://cdn.jsdelivr.net/gh/wangds9299-debug/fit-to-kb/src/index.js';
</script>
```

## API

`fitToKB(input, options)`：`input` 可以是 `File`/`Blob`、`<img>`、`<canvas>`、`ImageBitmap`；`options` 直接传数字表示 KB，或传对象：

| 参数 | 默认 | 说明 |
|---|---|---|
| `maxKB` / `maxBytes` | — | 目标大小（必填其一），1 KB = 1024 字节 |
| `maxDimension` | `0` | 最长边上限（0 不限） |
| `format` | `'auto'` | `'auto'`、`'jpeg'`、`'webp'`、`'png'` |
| `minQuality` / `maxQuality` | `0.14` / `0.92` | 质量搜索范围 |
| `iterations` | `7` | 二分次数 |
| `maxScaleSteps` | `6` | 最多缩图轮数 |
| `minSide` | `120` | 短边不小于此值 |
| `background` | `'#ffffff'` | JPEG 底色 |

返回 `{ blob, width, height, type, quality, attempts, resized, originalSize, fits }`。

`fitAllToKB(inputs, options, onProgress?)`：批量版，带进度回调。

## 常用写法

```js
// 淘宝/亚马逊主图：最长边 2000px，1 MB 以内，WebP
await fitToKB(file, { maxKB: 1024, maxDimension: 2000, format: 'webp' });

// 头像 200 KB 限制，在 Worker 里跑
await fitToKB(await createImageBitmap(file), 200);
```

## 来源

从 [OpenEcom AI Studio](https://github.com/wangds9299-debug/OpenEcom-AI-Studio)（本地优先的 AI 电商作图工作台）的"批量压缩到指定 KB"功能中抽出。

## 许可

MIT

## 谁在用

- [OpenEcom AI Studio](https://github.com/wangds9299-debug/OpenEcom-AI-Studio)：本地优先的 AI 电商作图工作台（fit-to-kb 就是从它抽出来的）。
