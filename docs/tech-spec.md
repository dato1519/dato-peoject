# 技术规格说明

## 技术栈

| 层级 | 技术 | 版本要求 | 说明 |
|------|------|----------|------|
| 框架 | Electron | ^33.0.0 | 桌面应用容器 |
| UI | React | ^18.x | 渲染进程界面 |
| 构建 | Vite | ^6.x | React 打包 |
| 数据库 | better-sqlite3 | ^11.x | SQLite 本地存储 |
| 打包 | electron-builder | ^25.x | Windows .exe 安装包 |

## 项目结构

```
clipboard-app/
├── CLAUDE.md
├── package.json
├── vite.config.js
├── electron/
│   ├── main.js          # 主进程入口
│   ├── preload.js       # 预加载脚本
│   └── database.js      # 数据库操作模块
├── src/
│   ├── index.html       # HTML 入口
│   ├── index.jsx        # React 入口
│   ├── App.jsx          # 主应用组件
│   ├── App.css          # 全局样式
│   ├── Card.jsx         # 卡片组件
│   └── Settings.jsx     # 设置面板组件
├── assets/
│   └── icon.png         # 托盘图标 (16x16)
├── docs/
└── dev-log/
```

## 架构

```
┌──────────────────────────────────────────┐
│              Main Process                │
│  ┌──────────┐  ┌──────────────────────┐  │
│  │  Tray    │  │  Clipboard Monitor   │  │
│  │  Manager │  │  (500ms polling)     │  │
│  └──────────┘  └──────────┬───────────┘  │
│                           │              │
│  ┌────────────────────────▼───────────┐  │
│  │           Database Layer           │  │
│  │  (better-sqlite3)                  │  │
│  └────────────┬───────────────────────┘  │
│               │         IPC              │
├───────────────┼──────────────────────────┤
│               │    Renderer Process      │
│  ┌────────────▼───────────────────────┐  │
│  │           React App                │  │
│  │  ┌──────┐ ┌────────┐ ┌────────┐  │  │
│  │  │Search│ │CardList│ │Settings│  │  │
│  │  └──────┘ └────────┘ └────────┘  │  │
│  └────────────────────────────────────┘  │
└──────────────────────────────────────────┘
```

## 数据库 Schema

```sql
CREATE TABLE IF NOT EXISTS clipboard_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL CHECK(type IN ('text', 'image')),
  content TEXT NOT NULL,
  pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
```

## 数据存储路径

- 数据库文件：`%APPDATA%/clipboard-app/data.db`
- 图片文件：`%APPDATA%/clipboard-app/images/YYYY-MM-DD_HHmmss.png`
- 设置文件：`%APPDATA%/clipboard-app/settings.json`

```json
{
  "retentionDays": 3
}
```

## IPC 接口定义

### Renderer → Main (invoke)

| 频道 | 参数 | 返回值 | 说明 |
|------|------|--------|------|
| `db:getAll` | `{ search?, pinned?, page? }` | `ClipboardItem[]` | 获取历史列表 |
| `db:togglePin` | `id: number` | `void` | 切换置顶状态 |
| `db:delete` | `id: number` | `void` | 删除单条记录 |
| `db:copyToClipboard` | `id: number` | `void` | 将内容写回剪贴板 |
| `db:getSettings` | 无 | `Settings` | 获取设置 |
| `db:saveSettings` | `Settings` | `void` | 保存设置 |

### 数据结构

```typescript
interface ClipboardItem {
  id: number;
  type: 'text' | 'image';
  content: string;       // 文字内容或图片绝对路径
  pinned: 0 | 1;
  created_at: string;    // ISO 8601
}

interface Settings {
  retentionDays: 1 | 3 | 5;
}
```

## 剪贴板监听逻辑

```
1. 每 500ms 读取 Electron.clipboard
2. 检测到文本变化：
   - 与上次文本比对，相同则跳过
   - 不同则写入数据库 (type='text')
3. 检测到图片变化：
   - 保存为 PNG 到 images 目录
   - 将文件路径写入数据库 (type='image')
4. 更新 lastText / lastImage 缓存
```

## 到期清理逻辑

```
1. 触发时机：应用启动时 + 每小时检查一次
2. 读取 settings.json 获取 retentionDays
3. 计算截止时间 = now - retentionDays * 86400000ms
4. DELETE FROM clipboard_history WHERE pinned=0 AND created_at < cutoff
5. 同时删除对应的图片文件
```

## 应用行为

- 单实例锁：同一时间只运行一个实例
- 窗口关闭 = 隐藏到托盘（不退出）
- 退出方式：托盘右键菜单 → 退出
- 点击托盘图标：toggle 窗口显示/隐藏
