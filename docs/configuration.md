# 配置文档

## 概览

当前项目是一个前端单页应用，主工作目录在 `client/`。运行时没有必须接入的后端服务，记忆提取目前走本地规则回退逻辑。

## 运行要求

- Node.js 20+
- npm 10+
- 支持摄像头和麦克风权限的现代浏览器

## 本地启动

在仓库根目录执行：

```bash
cd client
npm install
npm run dev -- --host 0.0.0.0 --port 4173
```

默认联调地址：

```text
http://127.0.0.1:4173
```

## 环境变量

当前代码里真正使用到的环境变量只有 1 个：

| 变量名 | 默认值 | 作用 |
| --- | --- | --- |
| `VITE_MOCK_MODE` | `false` | 为 `true` 时预加载种子记忆，方便直接进入银河浏览态联调 |

示例：

```bash
cd client
$env:VITE_MOCK_MODE="true"
npm run dev -- --host 0.0.0.0 --port 4173
```

或一行写法：

```bash
VITE_MOCK_MODE=true npm run dev -- --host 0.0.0.0 --port 4173
```

## 静态资源要求

MediaPipe 手势识别依赖以下静态资源路径：

- 模型：`client/public/mediapipe/models/hand_landmarker.task`
- WASM：`client/public/mediapipe/wasm/`

相关代码入口在 [mediaPipePinchEngine.ts](../client/src/features/seal/gesture/mediaPipePinchEngine.ts)：

- `MODEL_ASSET_PATH = "/mediapipe/models/hand_landmarker.task"`
- `WASM_PATH = "/mediapipe/wasm"`

如果你改了 public 目录结构，这两个路径也要一起改。

## 浏览器权限

应用当前会请求两类权限：

- 摄像头：手势识别与银河背景相机层
- 麦克风：录音与语音输入

如果权限被拒绝：

- 银河页仍可打开
- 手势识别会不可用或进入 fallback
- 手势相关联调应优先检查浏览器权限状态

## 当前手势映射

当前主流程里实际用到的手势如下：

| 手势 | 作用 |
| --- | --- |
| `phone-hand` | 开始语音输入 |
| `thumbs-up` | 结束输入，或在目标选择阶段确认 |
| `pinch` | 目标选择 / 浏览锁定 |
| `pointing` | 浏览态高亮最近的日记节点 |
| `fist` | 关闭已打开正文 |

浏览态里的 `pinch` 已经是两阶段逻辑：

1. 先锁定当前高亮节点
2. 同一次捏合周期里快速张开才打开正文

## 当前主要可调参数

如果你要继续调行为，优先看下面这些文件。

### 1. 银河布局

文件：[layout.ts](../client/src/features/galaxy/layout.ts)

主要参数：

- `HORIZONTAL_PADDING`
- `TOP_PADDING`
- `BOTTOM_PADDING`
- `SPINE_AMPLITUDE`
- `BREATHING_AMPLITUDE`

这些参数决定：

- `S` 形主脊占用的舞台范围
- 上下弯折幅度
- 节点贴着主脊呼吸的幅度

### 2. three.js 舞台氛围

文件：[ThreeGalaxyStage.tsx](../client/src/features/galaxy/ThreeGalaxyStage.tsx)

主要可调点：

- `createBackgroundDust()` 的粒子数量和尺寸
- `syncBackgroundDust()` 里的法线偏移与深度偏移
- `syncPathLine()` 的相邻节点连线
- active / locked 时的 `opacity` 增强

这些参数影响的是视觉连续感，不应该改变真实命中坐标。

### 3. pinch 阈值

文件：[mediaPipePinchEngine.ts](../client/src/features/seal/gesture/mediaPipePinchEngine.ts)

当前关键阈值：

- `pinchStartThreshold = 0.05`
- `pinchReleaseThreshold = 0.07`
- `pinchHoldMs = 300`
- `cooldownMs = 1200`

### 4. 浏览态“锁定后张开打开”的阈值

文件：[AppShell.tsx](../client/src/app/AppShell.tsx)

当前关键逻辑：

- `spreadDelta >= 0.05`
- `elapsed <= 900`

### 5. 姿态分类

文件：[classifyHandPose.ts](../client/src/features/seal/gesture/classifyHandPose.ts)

如果你要继续调：

- `thumbs-up`
- `phone-hand`
- `pointing`
- `fist`

就从这里改。

## 测试与构建命令

在 `client/` 目录执行：

```bash
npm test -- src/features/galaxy/layout.test.ts src/features/galaxy/GalaxyView.test.tsx src/app/AppShell.test.tsx src/features/galaxy/threeGalaxyPhysics.test.ts src/features/seal/gesture/poseLabel.test.ts
```

```bash
npm test -- src/features/seal/SealGesture.test.tsx src/features/seal/gesture/classifyHandPose.test.ts src/features/galaxy/layout.test.ts
```

```bash
npm run build
```

## 当前已知现象

- `vite build` 可能出现 chunk size warning，但当前不阻塞构建成功。
- `thumbs-up` 和 `phone-hand` 目前仍带有较强方向依赖，后续如果继续提高手势稳定度，需要重写姿态判定而不是只调一点点阈值。
