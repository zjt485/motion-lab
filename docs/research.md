# Vibe Motion 工作流复现笔记

**知识类短视频可以从一个编程助手、Canvas 和 FFmpeg 开始。** 我用这套组合做了 14 秒的《月亮为何有圆缺？》。它验证了从已定分镜到成片的流程。换一个选题时，需要重新设计分镜和画面。项目包含原创绘图代码和字幕，不含上游仓库代码、音频或媒体素材。

## 作者公开过两种做法

[组织主页的创作说明](https://github.com/vibe-motion/.github/blob/7b774b1e4f9d1c4943bc27d9c0322166811f0b93/profile/README.md)把工作分成三步。先去 [MotionFace](https://motionface.cc/) 挑一两个接近目标的参考，向 AI 描述保留什么、要怎么改。接着直接写 HTML 和 Canvas 动画。最后用 [sound](https://github.com/vibe-motion/sound) 按动作搜索短音效，试听再选。做音乐驱动的短片才需要另看 dance。主页明确把 auto-motion 和两套脚手架列入早期项目。

早期 [auto-motion 的分镜指令](https://github.com/vibe-motion/auto-motion/blob/17ead629d010f7e5495f645d46fafd6876482c32/PROMPT.md) 更适合学习如何管理长脚本。Codex 按语义合并相邻字幕，为每镜建目录并保留全文。它逐镜调用 [Claude Code 脚本](https://github.com/vibe-motion/auto-motion/blob/17ead629d010f7e5495f645d46fafd6876482c32/exampleFolder/run-claude-ai.sh)，要求用 HyperFrames 生成无音轨 MP4，再用 FFmpeg 统一规格并拼接。README 示例字幕里提到的模型和 Remotion 描述的是示例文案内容。复跑应以执行脚本为准。

原版需要已登录的 Codex CLI、Claude Code、Node.js 22+、jq、FFmpeg、FFprobe 和网络。脚本会跳过部分权限确认，建议先审阅，放在隔离目录里跑。当前环境没有 Claude CLI，未执行双模型调度。原仓库 [validate.sh](https://github.com/vibe-motion/auto-motion/blob/17ead629d010f7e5495f645d46fafd6876482c32/auto-test/validate.sh) 针对约一秒的测试片，还会检查 Claude 阶段日志，长片不能直接套用。这里改成按每镜实际帧数验收。

## 我们可以怎样做一条片

1. 先定口播和时长。已有录音时，先校对 SRT 中的术语、数字和换气点。没有录音的试片可以先手写时间码。若后面要合入原声，记得按首条字幕时间裁齐，或保留片头空白。
2. 找 1–2 个参考，只提取排版、镜头节奏、物体的运动方式。把要讲清的关系写成动作。例如讲月相时，在同一画面里同步展示月球绕地球运动和地面看到的亮面变化。
3. 先做一个最难的镜头，检查静音时能否看懂。固定字体、色板和构图，再扩展到其他镜头。画面按帧计算，避免依赖实时播放速度。
4. 按绝对时间把切点映射到最近的帧，再用相邻切点相减。停顿保留在上一镜，避免每镜分别取整导致长片漂移。逐镜渲染并检查，统一后拼接。
5. 最后处理旁白、字幕与音效。给具体动作列时间点、长度、声音质感，试听后再混音。sound 默认不限制许可，商用项目可先筛 CC0，逐条核验。画面在手机上还要检查平台按钮遮挡。本样片只做了静音画面和字幕，未做音频或发布测试。

## 22 个公开仓库逐项索引

按 GitHub 组织公开清单核对，包含 1 个 Fork。检查范围为默认分支的文档、目录与相关入口文件。下表链接固定到检查时的版本。未逐行审计全部实现，也未运行每个项目。组织中有其他作者的贡献，不能把每个项目都视为同一位创作者每期必用的工具。

| 仓库与证据入口 | 用途 | 对我们最有用的部分 |
|---|---|---|
| [.github](https://github.com/vibe-motion/.github/blob/7b774b1e4f9d1c4943bc27d9c0322166811f0b93/profile/README.md) | 当前做法及早期项目说明 | 选路线先看这里 |
| [auto-motion](https://github.com/vibe-motion/auto-motion/blob/17ead629d010f7e5495f645d46fafd6876482c32/PROMPT.md) | SRT分镜、逐镜调度、拼接 | 时间覆盖和独立镜头目录 |
| [sound](https://github.com/vibe-motion/sound/blob/5cedc7e0fd0f2021221198184c778c50d5228fdd/SKILL.md) | Freesound音效搜索与试听 | 按动作、时长和授权筛选 |
| [dance](https://github.com/vibe-motion/dance/blob/11986f6fd1e746648b86e226799c5c121062b3d6/SKILL.md) | 按重拍、停顿设计运动与转场 | 音乐短片才需要 |
| [skills](https://github.com/vibe-motion/skills/blob/f558ec411484b7b20893dff0a1d4408dd386044c/README.md) | 17个顶层技能目录，含刻度、聚光灯、透视等 | 按镜头查找，部分依赖远程服务 |
| [remotion-code-motion-explainer](https://github.com/vibe-motion/remotion-code-motion-explainer/blob/d93c64393ae4c2a5485a3f8ddf4413c1e6fbe994/SKILL.md) | 讲解动画与镜头检索 | 文档列出63个镜头条目、65个合成，可借鉴连续空间设计 |
| [remotion-starter](https://github.com/vibe-motion/remotion-starter/blob/6a521397cb2470466d52a9ba4106e227bfee170e/README.md) | Claude与Remotion口播工作台 | 系列化后分离组件库、内容参数和检查规则 |
| [create-vibe-motion](https://github.com/vibe-motion/create-vibe-motion/blob/2657ae9abadb89714bdabf0d3aef210e60ce1223/README.md) | Remotion工程生成器 | 需要React组件和时间轴时选用 |
| [create-vibe-motion-3d](https://github.com/vibe-motion/create-vibe-motion-3d/blob/b88aa9999ab37b6202b5d7370a91e85ded0e1919/README.md) | Three.js与Puppeteer逐帧导出 | 需要空间运镜时选用 |
| [live](https://github.com/vibe-motion/live/blob/dcc5ee8384497c351b725ec1eff23ba17c16377d/SKILL.md) | 静态图分层、遮挡和景深 | 需要额外图像模型，适合短插镜 |
| [colorize](https://github.com/vibe-motion/colorize/blob/b44ac72dc9fceb8d83ae5f36b87e66167ff032fe/README.md) | Python与OpenGL上色转场 | 黑白到彩色的揭示效果 |
| [fisheye-motion](https://github.com/vibe-motion/fisheye-motion/blob/c163ee8c20ffcbba384e792ff0bc26618a392aba/README.md) | 桶形畸变、扫描线和聚焦 | 屏幕讲解的强调镜头 |
| [claude-typer](https://github.com/vibe-motion/claude-typer/blob/bd6f097ac155e30020c60b9f75fd4ff0cb8aae44/shared/features/claudeTyper/scenes/ClaudeTyperScene.jsx) | 输入框打字和角色动作 | 参考按帧编排输入节奏 |
| [procedural-fish](https://github.com/vibe-motion/procedural-fish/blob/2036ba01df3c3fb4ff5844cbd64c9328dab2b246/shared/features/demoMotion/scenes/DemoMotionScene.jsx) | Canvas鱼体运动接入Remotion | 参数化单体动画 |
| [threejs-boids](https://github.com/vibe-motion/threejs-boids/blob/b184c3762130321c9bd90222fcbd67719fcf4628/src/fish-school-simulation.js) | 三维鱼群和避障 | 固定随机种子，便于重现运动 |
| [threejs-earth](https://github.com/vibe-motion/threejs-earth/blob/19fbaf6c0f054db7baed2e86ed33255b38aa4928/src/routeConfig.js) | 地球航线与镜头 | 地理内容可从路线配置入手 |
| [3D-Chladni](https://github.com/vibe-motion/3D-Chladni/blob/74d31fa1abfcb6d0725b557a17b21ea6ce7b0790/README.zh-CN.md) | 克拉尼图形与粒子可视化 | 学习图形原理，核对独立素材许可 |
| [hoverslam](https://github.com/vibe-motion/hoverslam/blob/fe133fbeaa4846f54584872602d4ba6f90f28e6d/docs/ARCHITECTURE.md) | 车辆软体与推进仿真 | 将物理计算和渲染分开 |
| [iphone18pro](https://github.com/vibe-motion/iphone18pro/blob/519ef3e95c304dabd0e50dcf3d4c0be36fb8e6e0/README.md) | 产品镜头模型、材质和尺寸 | 参考产品建模与镜头准备 |
| [cursorswarm](https://github.com/vibe-motion/cursorswarm/blob/eef4b5e38dcfe30064d5272d8ce5ee738d855f80/README.md) | Fork，群光标重建网页 | 参考界面演示的动作顺序 |
| [jumping-clawd](https://github.com/vibe-motion/jumping-clawd/blob/512825a075370077f3e8157f202a906c1851d6a0/README.md) | 浏览器扩展小游戏 | 与字幕出片无直接依赖 |
| [vibe-motion.github.io](https://github.com/vibe-motion/vibe-motion.github.io/blob/b3da3a5b9a15dfe95153a2b443e3c3972204611e/index.html) | 静态展示站与社交链接 | 用于查找公开入口 |

**复用边界**　remotion-starter 和 remotion-code-motion-explainer 根目录有 MIT 许可。3D-Chladni 的代码采用 Apache-2.0，[部分媒体和预设另有非商业限制](https://github.com/vibe-motion/3D-Chladni/blob/74d31fa1abfcb6d0725b557a17b21ea6ce7b0790/ASSET_LICENSE.md)。其余仓库在本次 GitHub 清单中没有识别到统一的根许可。公开可读并不自动授予复制、商用或再分发权限。具体代码、素材、字体和音频应逐项确认。

## 复跑这个样片

建议 Node.js 22+、FFmpeg（含 libx264）、FFprobe、Chromium 和中文字体（如 Noto Sans CJK SC）。在解压目录执行以下命令。

```sh
npm ci
npm run demo
```

Linux 会优先寻找 /usr/bin/chromium 或 /usr/bin/google-chrome。也可以用 CHROME 环境变量指定浏览器可执行文件。没有浏览器时，在 npm ci 后运行 npx playwright-core install chromium 再执行 npm run demo。

- transcription.srt 是 6 条原创字幕。plan.json 的 from 表示该镜头起始字幕序号。art.js 定义三种月相画面和字幕布局。build.mjs 读取分镜、启动浏览器、导出每帧、调用 FFmpeg 并检查结果。
- out/timeline.json 记录每个镜头的起止毫秒、首帧和帧数。out/scene-*/ 包含该镜的配置、预览图与视频。out/final.mp4 是最终结果。重新运行会覆盖同名输出。
- 已测片段为 0–4.1 秒、4.1–9 秒、9–14 秒，分别有 123、147、150 帧。成片为 H.264、1080×1440、30 fps、420 帧、无音轨。画面为简化示意，天体距离和大小不按比例，时间经过加速。竖幅采用早期模板的 3:4。要改为 9:16 需同步修改画布、布局和验收参数。

## 换题时可交给编程助手的提示词

> 读完整份 transcription.srt，先用一句话写明观众看完要理解的关系。把连续表达同一概念的字幕归为一镜，生成 plan.json。每镜有 from、title、visual 三个字段，from 是首条字幕编号。保留每次停顿。先列出每镜的起始状态、动作、结束状态和与下一镜的衔接。重写 art.js 让画面解释这次的文案，替换月相案例的固定文字、图案和数据。保留 draw(s,i) 接口，用 i 和 s.count 算局部进度，用 s.first+i 算全片帧号。不要依赖实时时钟。执行 npm run demo，抽查每镜首、中、尾和切点，修正遮挡、错字和时长问题。交付成片、分镜表和按秒标注的音效建议，列出仍需人工确认的地方。
