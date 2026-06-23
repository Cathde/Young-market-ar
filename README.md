# 今天你要买什么菜？

MediaPipe + Canvas 2D 蔬果面具交互原型。摄像头画面和人脸识别均在本机浏览器内处理。

## 运行

```bash
cd /Users/claw/Desktop/课程/虚拟展馆/young-market-ar
npm run dev
```

在 Edge 中打开：

```text
http://127.0.0.1:5173/
```

首次使用需要允许摄像头权限。建议现场使用 Edge 全屏模式。开启代理时优先使用
`127.0.0.1`；若仍无法访问，请把 `localhost` 和 `127.0.0.1` 加入代理绕过列表。

## 项目规则

- 始终保持 `9:16` 竖屏舞台。
- 检测最多三张脸，只使用画面面积最大的一张。
- 脸离开超过 1.0 秒后重置，再次进入时更换蔬果。
- 摄像头画面镜像显示。
- 面具和信息纸片跟随脸部位置、大小和倾斜角度。
- 不拍照、不录像、不上传。

## 修改价格和文案

在 `src/main.js` 顶部的 `produce` 数组中修改：

- `price`：示意价格
- `tip`：挑选技巧
- `serving`：做法与每人建议购买量
- `bargain`：砍价话术

## 静态预览

不使用摄像头时，可用隐藏预览参数检查排版：

```text
http://localhost:5173/?demo=strawberry
http://localhost:5173/?demo=tomato
http://localhost:5173/?demo=orange
http://localhost:5173/?demo=cabbage
http://localhost:5173/?demo=eggplant
http://localhost:5173/?demo=corn
http://localhost:5173/?demo=pumpkin
```

## 发布到 GitHub Pages

1. 在 GitHub 新建一个仓库，例如 `young-market-ar`。
2. 把本项目文件夹里的内容上传到这个仓库，不需要上传 `node_modules`、`dist` 和 `qa-*` 截图。
3. 在仓库页面进入 `Settings` -> `Pages`。
4. 在 `Build and deployment` 里把 `Source` 改为 `GitHub Actions`。
5. 回到仓库的 `Actions` 页面，等待 `Deploy to GitHub Pages` 运行完成。
6. 完成后，GitHub Pages 会生成一个公开链接，通常类似：

```text
https://你的用户名.github.io/仓库名/
```

公开链接必须是 `https://`，浏览器才会允许网页申请摄像头权限。
