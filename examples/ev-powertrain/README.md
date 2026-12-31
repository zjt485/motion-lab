# EV Powertrain · 3D X 光透视

一个可按时间定位的 Three.js 科普动画。镜头依次穿过车辆外壳、功率半桥、电机和回收路径。全片 75 秒，1080 × 1920，30 fps，2,250 帧，MP4 / H.264，静音。所有造型均通过几何体、曲线和着色器生成，无外部模型加载或付费服务。

## 快速运行

在这个子目录执行命令。环境需要 Node.js 22.17+ 或 24、FFmpeg（含 libx264）、FFprobe，以及 Noto Sans CJK SC 或微软雅黑。Windows 和 macOS 可在 npm ci 后执行 `npx playwright-core install chromium`，或将 CHROME 环境变量设为浏览器可执行文件的绝对路径。Linux 默认从依赖包解出 Chromium 和 SwiftShader。

```sh
npm ci
node make.mjs preview
node make.mjs render
node verify.mjs
```

- 预览会输出 out/t2.png、out/t30.png、out/t46.png 和 out/t60.png。先检查构图与字幕，之后再执行 render。
- 片源字幕为 UTF-8 的 transcription.srt。交付压缩包内含字幕，公开代码分支不包含项目口播和字幕，未放入 SRT 时仅显示遥测信息。时间轴基于秒数，字幕按起点包含、终点排除处理，片尾最后一句在 73.25 秒淡出。
- 完整渲染使用 14 段断点文件。输入内容变化时需要重新运行 preview。中途停止后再次运行 render，已验收且输入一致的片段会被复用。修改编码参数后应先另存旧的 out 目录。
- 最终成片在 out/EV-XRay.mp4。verify.mjs 校验视频流、尺寸、速率、时长、每一帧的时间戳与完整解码，结果写入 out/verify.json。
- 本地浏览可运行 `node make.mjs serve`，在浏览器中打开程序打印的本机地址。空格暂停或继续，左右方向键逐帧，点击画布按横向位置定位。浏览器预览播放的实际流畅度取决于设备性能。

## 并行与复现

在两个终端分别启动 `node make.mjs render 0 2` 和 `node make.mjs render 1 2`。两者都结束后运行 `node make.mjs render` 完成拼接，再运行 `node verify.mjs`。每个渲染进程都会启动 Chromium，内存紧张时直接使用单进程命令。

- 画面由 film.js 内的 render(t) 生成。离线第 i 帧的采样时间为 i / 30。固定步长预积分只读表控制机械角度与回充电量，任何时刻均可直接定位。
- WebGLRenderer 使用 DPR 1，关闭实时阴影。主画面保持 1080 × 1920。EffectComposer、UnrealBloomPass 使用 540 × 960 的输入，辉光通过二次采样合回主画面。为保留高饱和光带，亮度筛选使用 RGB 最大通道。
- PMREMGenerator 从 RoomEnvironment 生成环境贴图。先用基于物理的材质拍摄金属球，再用视空间法线查表近似环境反射，以降低软件渲染开销。着色器模拟菲涅耳轮廓、激光切面、网格与雾感。没有实时光线追踪。
- 镜头由 CatmullRomCurve3 分别控制相机和焦点。三维几何按材质合并，粒子使用加法混合。速度线贴近相机，字幕和遥测叠加在后处理之后。
- 四幕边界为第 0、450、1110、1710 帧。镜头改变空间尺度时用短促光晕衔接。车速、转速和电量为科普示例。物理简化、参考链接和镜头说明见 sources.md、storyboard.md。
