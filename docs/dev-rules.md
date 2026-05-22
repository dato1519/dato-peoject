# 开发约定与规则

## 代码规范

### 通用
- 使用 ES 模块语法 (`import`/`export`)
- 缩进：2 空格
- 字符串：使用单引号（JSX 属性中用双引号）
- 分号：省略（保持项目一致即可）

### 文件命名
- JavaScript/JSX 文件：小写 + 连字符（如 `preload.js`, `Card.jsx` 已存在则保持）
- 组件文件：PascalCase（如 `App.jsx`, `Card.jsx`, `Settings.jsx`）
- CSS 文件：与组件同名（如 `App.css`）

### 注释规则
- 不写解释代码在做什么的注释（代码命名应自解释）
- 只在代码行为存在"坑"或非常规处理时写一行简短注释说明原因

### React 组件
- 函数组件 + Hooks（不用 class 组件）
- 每个组件一个文件
- 样式写在对应的 .css 文件中，用 className 引用

## Git 规范
- 每个阶段完成后提交一个 commit
- Commit 格式: `feat(阶段X): 简短描述`
- 不在 commit 中包含 node_modules、dist、.env

## 测试
- 每阶段完成后手动按验收标准测试
- 不要求自动化测试
- 发现问题立即在当前阶段修复，不遗留到下一阶段

## 数据安全
- 不硬编码绝对路径，使用 `app.getPath('userData')`
- 数据库操作使用参数化查询（better-sqlite3 默认支持）
- 不读取、传输或记录用户数据到网络

## 开发流程
1. 查看 docs/dev-steps.md 确认当前阶段
2. 实现本阶段功能
3. 按验收标准测试
4. 更新 dev-log/ 日志
5. 提交 commit
6. 进入下一阶段
