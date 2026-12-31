# Motion Lab · 三电协同／棚拍微距版

75 秒竖屏静音字幕片。第 0、450、1110、1710 帧进入四幕。固定 1080 × 1920、30 fps、H.264、BT.709，显示时间为帧号除以 30。字幕时间轴沿用前版工程的 29 条 SRT。

## 两套实现

上一级目录的 Three.js 版负责自由视角和结构拆解。本目录单独实现微距版，延续了 5 秒转子试片使用的 C++17 软件光栅器。各镜头按帧索引独立求值，画面按深度测试、棚灯反射、光带和粒子、暗角和颗粒顺序合成，最后叠加字幕与仪表。

机位变化有范围限制。整车、底盘、功率板和固定绕组使用本项目生成的 4 张概念图投影到带深度的表面。不可见面没有完整建模。转子、轴承、花键、齿轮和光路由程序绘制。开场采用垂直俯拍扫描，收尾在同机位合拢车身。全片用微距切换代替连续的大幅绕拍。本版没有使用 SwiftShader 或 Three.js 后处理。

## 本地构建

推荐 Windows 的 WSL 2 Ubuntu，或 Linux x86-64。需要 g++、Bash、ImageMagick 的 convert 和 montage、带 libass 与 libx264 的 FFmpeg、FFprobe、Node.js 22，以及 Noto Sans CJK SC 和 DejaVu Sans Mono 字体。没有在线依赖或付费接口。

进入本目录。完整项目包已提供 4 张图、字幕和可复用的 5 秒片段。公开代码不含视频、图像或台词。仅有代码时需将 body.png、chassis.png、inverter.png、studio.png 与 transcription.srt 放到本目录，图片标定尺寸为 941 × 1672。

```sh
bash render.sh preview
bash render.sh render
node verify.mjs out/EV-Studio.mp4
```

先检查 out/keyframes.jpg，再启动长渲染。工作文件放在 out。默认并行数为 4，内存或 CPU 有限时可运行 JOBS=2 bash render.sh render。完成的分段会被复用。修改镜头或素材后，先将旧 out 目录改名。只修改字幕时运行 bash render.sh finish。

## 编辑

- film.cpp 中的 car、inverter、motorShot、gears 分别控制四类机位。shot 负责剪辑。按帧调用可得到无字幕 RGB24 图像。
- motor.cpp 控制花键、转子、轴承、材质、投影和试片轨迹。默认用 Motor-Macro.mp4 作为第 1380 至 1529 帧的预渲染素材。需要对该段重算时运行 REBUILD_MACRO=1 bash render.sh render。
- overlay.mjs 生成 ASS 字幕和 10 Hz 数字仪表，字幕基于 transcription.srt。修改时保持分幕时间和 75 秒总时长。
- verify.mjs 检查完整解码、时间戳、帧数、规格和字幕顺序。输出为 out/verify.json。
- storyboard.md 记录镜头和解释重点，sources.md 包含建模假设和参考资料。完整包里另有 voice.md。

若已有按时间对齐的普通话录音，可保留成片画质，直接混入音轨。

```sh
ffmpeg -i out/EV-Studio.mp4 -i voice.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -af apad -t 75 -movflags +faststart out/EV-Narrated.mp4
```
