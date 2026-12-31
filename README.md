# Motion Lab · 科普短视频工作流

把口播内容拆成可视化的因果过程。Codex 负责编写脚本、分镜与 Canvas 动画，Node.js 驱动 Chromium 逐帧绘图，FFmpeg 拼接、合入已有旁白，FFprobe 验收视频。默认 1080×1920、30 fps。

![月相示例的三个镜头](docs/moon.jpg)

## 在 Codex 中使用

打开本仓库，调用 [science-video](.agents/skills/science-video/SKILL.md)。例如：

> $science-video 做一条 50 秒的科普短片，讲清为什么高铁转弯时轨道要向内倾斜。用受力示意和乘客视角解释，标明简化条件。先做静音版，交付 MP4 和可编辑项目。

没有 Codex 也可运行示例和编辑项目。命令行生成的默认草稿只显示动态文字。新题目的原理图、脚本和语义分镜由编程助手或人完成。月相示例可选 MiniMax 配音。未内置转写、音效下载或平台发布。

## 快速开始

建议 Node.js 22+，需要 FFmpeg（含 libx264）、FFprobe 和中文字体。Linux 可安装 fonts-noto-cjk。已有系统 Chromium 时可用 CHROME 环境变量指定路径，或安装 Playwright 的 Chromium。

```sh
npm ci
npx playwright-core install chromium
npm test
npm run demo
```

样片位于 examples/moon/out/final.mp4。月相示意简化了轨道、比例与时间，忽略月食。

## 制作自己的短片

```sh
npm run new -- orbit ./talk.srt
node build.mjs projects/orbit check
node build.mjs projects/orbit preview
node build.mjs projects/orbit render
# 可选，把录音放在 projects/orbit 内，时间零点与 SRT 相同
node build.mjs projects/orbit render voice.wav
```

省略 talk.srt 可创建占位项目。项目名仅使用英文字母、数字、短横线和下划线。重复创建会停止。默认忽略 projects/ 和 out/，避免提交录音、草稿和渲染缓存。

| 文件 | 编辑方法 |
|---|---|
| transcription.srt | UTF-8 字幕，序号递增，时间不重叠，毫秒精度 |
| plan.json | 首镜从第一条开始。每镜 from 是首条字幕编号，title 是标题，visual 由绘图代码解释。删除中间的分镜项即可合并 |
| art.js | 实现 draw(s,i)，i 从零起，s.count 为镜头帧数，s.first+i 为全片帧号。window.movie 提供 cues、origin、fps、frames、width、height |

check 生成 out/timeline.json。起点为第一条字幕开始，终点为末条结束，间隙归前一镜。preview 生成每镜首中尾 JPG。render 覆盖同名输出，生成每镜 shot.mp4 和静音 final.mp4。带录音时另存 narrated.mp4，按首条字幕起点裁去录音前段，短则补静音，长则截断。请人工复听。仅运行可信项目，art.js 会在浏览器内执行。

[工作流调研与参考项目](docs/research.md) 记录早期 3:4 原型，当前版本以本页为准。

## MiniMax 月相配音

[打开 Actions](../../actions/workflows/minimax.yml)，选择 Run workflow，默认 male-qn-daxuesheng（青年大学生），另可选青涩青年、精英青年。使用中国站的 Actions 仓库密钥 MINIMAX_API_KEY。每次按六条示例字幕分别调用 speech-2.8-hd，消耗账号额度。仅手动触发。错误码 1008 表示账户余额不足，补足后再运行。生成的月相成片在运行页面的 Artifacts 下保留一天，公开仓库的产物可被他人下载，请勿填入私人内容。

脚本根据每段配音的实际长度重建字幕。离线验证可以运行 node minimax.mjs --mock 和 node build.mjs projects/minimax-moon render voice.wav，模拟音为测试单音。输出会覆盖 projects/minimax-moon 下的同名文件。
