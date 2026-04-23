# 项目上下文

## 项目概述

齐鲁自驾图鉴 — 以济南大明湖为起点，可视化展示 15~240 分钟自驾可达的景点、美食、购物、娱乐、文化、自然、休闲场所。覆盖山东省全部16个地级市，收录277个POI。

## 技术栈

- **核心**: Vite 7, TypeScript, Express
- **地图**: Leaflet 1.9 + 高德瓦片（无需 Key）
- **UI**: Tailwind CSS + 自定义 CSS（等时圈可视化、标记、卡片等）
- **字体**: Noto Sans SC（通过 Google Fonts CN 加载）

## 目录结构

```
├── scripts/            # 构建与启动脚本
│   ├── build.sh        # 构建脚本
│   ├── dev.sh          # 开发环境启动脚本
│   ├── prepare.sh      # 预处理脚本
│   └── start.sh        # 生产环境启动脚本
├── server/             # 服务端逻辑
│   ├── routes/         # API 路由
│   ├── server.ts       # Express 服务入口
│   └── vite.ts         # Vite 中间件集成
├── src/                # 前端源码
│   ├── data/
│   │   └── pois.ts     # POI 数据、分类、出行方式、等时圈配置
│   ├── map/
│   │   └── mapController.ts  # Leaflet 地图控制器（等时圈绘制、POI 标记、交互）
│   ├── index.css       # 全局样式（含等时圈、卡片、详情浮层等完整样式）
│   ├── index.ts        # 客户端入口（引入 Leaflet CSS + 自定义 CSS）
│   └── main.ts         # 主逻辑（侧边栏 UI、筛选交互、POI 列表、详情弹窗）
├── index.html          # 入口 HTML
├── package.json        # 项目依赖管理
├── tsconfig.json       # TypeScript 配置
└── vite.config.ts      # Vite 配置
```

## 核心数据结构

- **POI**: 包含 id/name/category/lat/lng/address/description/tags/walkingTime/cyclingTime/transitTime/drivingTime/price/hours/rating/mapUrl?
- **Category**: 景点 | 美食 | 购物 | 娱乐 | 文化 | 自然 | 休闲
- **TravelMode**: driving（仅自驾）
- **IsochroneRange**: 15 | 30 | 45 | 60 | 75 | 90 | 105 | 120 | 135 | 150 | 165 | 180 | 195 | 210 | 225 | 240（分钟）

## 关键组件

### MapController (`src/map/mapController.ts`)
- Leaflet 地图初始化（高德瓦片）
- 等时圈同心圆绘制（根据自驾速度85km/h动态计算半径）
- POI 标记渲染（彩色圆点 + 时间标注 + hover放大 + 点击回调）
- 视野自动适配（切换时间范围时 fitBounds）
- flyToPoi / resetView / fitToMaxIsochrone 方法

### main.ts (`src/main.ts`)
- 侧边栏完整 UI 渲染
- 时间滑块 / 搜索框 / 分类筛选 / 城市筛选 / 免费&高分筛选
- POI 列表按时间排序（可达/超出分组，底部进度条）
- POI 详情浮层（简介/地址/价格/时间/标签/高德地图链接）
- 键盘 ESC 关闭详情

## 包管理规范

**仅允许使用 pnpm** 作为包管理器，**严禁使用 npm 或 yarn**。
常用命令：
- 安装依赖：`pnpm add <package>`
- 安装开发依赖：`pnpm add -D <package>`
- 安装所有依赖：`pnpm install`
- 移除依赖：`pnpm remove <package>`

## 构建与测试

- 开发：`coze dev`（端口 5000，HMR 6000）
- 构建：`pnpm build`
- 类型检查：`pnpm ts-check`
- 代码检查：`pnpm lint`
- 生产启动：`coze start`

## 开发规范

- 使用 Tailwind CSS 进行样式开发
- 地图标记样式通过 `L.divIcon` + CSS class 实现，不依赖图片资源
- 等时圈半径为基于速度的经验估算值（自驾85km/h，含高速+国道混合）

### 编码规范

- 默认按 TypeScript `strict` 心智写代码；优先复用当前作用域已声明的变量、函数、类型和导入，禁止引用未声明标识符或拼错变量名。
- 禁止隐式 `any` 和 `as any`（Leaflet 原型修补除外）；函数参数、返回值、解构项、事件对象、Express `req`/`res`、`catch` 错误在使用前应有明确类型或先完成类型收窄，并清理未使用的变量和导入。
