# 历史粘贴板 (Clipboard History) — 项目指引

## 项目简介
一款 Windows 桌面应用（Electron + React），后台监听系统剪贴板，自动记录用户复制的文字和图片。支持历史浏览、搜索、置顶、删除和存储期限管理。

## 开发原则
- **分阶段推进**：严格按 `docs/dev-steps.md` 中的 10 个阶段顺序开发，不跳跃、不混合
- **每阶段必验证**：完成功能后立即按验收标准测试，通过才进入下一阶段
- **稳定优先**：不一口气做太多。遇到阻塞先记录到 dev-log，不要绕行

## 关键文件路径

### 规范文档
- [docs/requirements.md](docs/requirements.md) — 用户需求规格，功能列表，用户故事
- [docs/tech-spec.md](docs/tech-spec.md) — 技术方案，架构图，数据库 schema，IPC 接口定义
- [docs/design-spec.md](docs/design-spec.md) — UI 色彩、字体、布局、交互状态规范
- [docs/dev-steps.md](docs/dev-steps.md) — 10 阶段详细执行清单（每阶段含验收标准）
- [docs/dev-rules.md](docs/dev-rules.md) — 编码规范，命名规则，Git 提交格式，开发流程

### 开发日志
- [dev-log/](dev-log/) — 每次开发会话结束后创建 `dev-log/YYYY-MM-DD.md`，记录已完成、待办和问题

### 源代码
- [electron/main.js](electron/main.js) — Electron 主进程（窗口、托盘、剪贴板监听）
- [electron/preload.js](electron/preload.js) — IPC 桥接脚本
- [electron/database.js](electron/database.js) — SQLite 数据库操作
- [src/](src/) — React 前端（App、Card、Settings 组件 + 样式）

## 技术栈速查
- **桌面框架**: Electron ^33
- **UI**: React ^18 + Vite ^6
- **数据库**: better-sqlite3 ^11
- **打包**: electron-builder ^25 → Windows NSIS .exe

## 常用命令
- `npm start` — 启动开发模式（Electron + Vite dev server）
- `npm run build` — 构建 Windows 安装包

## 当前状态
查看 `dev-log/` 中最新的日志文件了解当前进度。
