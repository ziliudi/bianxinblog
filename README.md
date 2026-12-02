# Bianxinblog

> Bianxinblog 是基于 [XinBlog 原项目](https://github.com/xiao-xin8/XinBlog) 修改和整理的 Cloudflare Pages 个人博客项目。保留原项目的核心博客能力与 Cloudflare 全栈部署思路，并根据本项目的实际代码和资源绑定方式进行了调整。

- **在线示例站点**：[https://bianxinblog.pages.dev](https://bianxinblog.pages.dev)
- **一键部署工具**：[https://bianxindeploy.pages.dev](https://bianxindeploy.pages.dev)
- **本项目源码**：[https://github.com/ziliudi/bianxinblog](https://github.com/ziliudi/bianxinblog)
- **上游原项目 XinBlog**：[https://github.com/xiao-xin8/XinBlog](https://github.com/xiao-xin8/XinBlog)

## 项目来源与修改说明

本项目并非从零独立开发，而是以 [XinBlog](https://github.com/xiao-xin8/XinBlog) 为基础进行二次修改。原项目提供了博客前端、文章与站点管理、账号权限、主题配置及 Cloudflare Pages 运行架构；Bianxinblog 在此基础上，结合自身部署目标和实际代码进行了功能取舍、资源调整与维护。

主要调整包括：

- **沿用并调整博客基础架构**：保留 React、TypeScript、Vite 前端，以及 Cloudflare Pages 静态站点和 Pages Worker（`public/_worker.js`）提供后端 API 的整体方式。
- **按本项目划分 D1 数据**：使用 `DB_CONFIG`、`DB_USERS`、`DB_POSTS` 三个 D1 绑定，分别承载站点配置、用户和文章相关数据。
- **媒体文件使用 R2**：媒体对象通过 `MEDIA_BUCKET` 绑定到 Cloudflare R2 存储，不将媒体文件存储职责改回 D1。
- **移除聊天功能**：本项目不包含 XinBlog 原项目中的聊天室及相关聊天服务，不应将原项目的 CHAT/独立聊天服务配置套用到 Bianxinblog。
- **部署配置以本仓库为准**：配套部署工具针对 Bianxinblog 的目录、SQL 初始化文件和 Cloudflare 资源绑定进行了适配。部署时请使用本项目提供的部署工具，不要直接照搬上游项目的资源绑定名称或聊天服务配置。

感谢 [XinBlog 原项目](https://github.com/xiao-xin8/XinBlog) 的开源工作。本项目的修改以当前仓库代码为准；上游项目后续的功能或配置变化，不代表会自动同步到本项目。
XinBlog 是一个基于 Cloudflare 平台构建的开源个人博客系统，提供文章管理、评论互动、主题外观配置、媒体管理和 AI 写作辅助等功能。

## 功能特性

### 内容管理
- **Markdown 博文系统**：支持代码高亮、LaTeX 数学公式、自动目录、阅读时长、浏览量、标签、封面和摘要。
- **文章展示与检索**：支持多种文章列表布局、标签筛选、站内搜索、分页与加载更多。
- **阅读互动**：文章点赞与分享，支持多种文章详情页样式。
- **博文导入与备份**：
  - 支持导入 Google Blogger / Blogspot 导出的 Atom XML 文件，以及 XinBlog JSON 备份。
  - 导入文章标题、正文、标签、发布时间和草稿状态等信息。
  - 自动尝试下载正文中的外部图片并保存到 R2，成功后替换为本站图片地址；下载失败时保留原链接。
  - 相同 slug 的文章会跳过，不覆盖已有文章。
  - 支持将文章、标签及关联信息导出为 XinBlog JSON 文件。
  - 当前备份导出包含文章数据和图片 URL，不包含 R2 图片二进制文件。

### 社区互动
- **评论系统**：支持回复、嵌套楼层和后台审核管理，可配置评论通知。
- **留言墙**：支持多种展示风格、匿名留言和审核。
- **友链管理**：前台提交申请，后台审核及管理，可上传友链头像。

### AI 能力
- **AI 写作助手**：支持文章生成、格式优化、智能摘要和对话润色。
- **模型配置**：可配置自定义模型服务与密钥；密钥由后端管理。
- **兼容接口**：提供 OpenAI 兼容接口，可供支持该协议的客户端接入。

### 主题与外观
- **主题配置**：可在后台调整站点配色、文章卡片、详情页和场景效果。
- **个性化设置**：支持字体、鼠标光标、背景、间距和导航配置。
- **导航布局**：支持侧边栏与顶部导航栏布局。
- **首屏布局**：可组合个人介绍、时钟、一言、音乐、文章和标签等组件。

### 账号与安全
- **账号体系**：支持注册、登录、密码找回，以及个人资料和密码管理。
- **人机验证**：支持算术验证、Cloudflare Turnstile 等验证方式，并可按场景配置。
- **权限管理**：区分用户、管理员和站主权限。

### 媒体与音乐
- **R2 媒体库**：图片文件存储于 Cloudflare R2，按网站图标、背景图和博文图片分类；支持上传、管理和用量统计。
- **音乐播放器**：支持网易云歌单和自定义歌曲、歌词显示、播放记忆及独立音乐页面。

### 后台与站点运维
- **可视化管理后台**：管理文章、标签、媒体、评论、用户、友链、AI、留言墙、外观、音乐、导航及站点协议等。
- **数据概览**：查看文章、评论、点赞、注册和阅读量等站点数据。
- **邮件系统**：配置邮件发送方式、模板、验证码和通知。
- **协议与隐私政策**：支持 Markdown 编辑并在前台展示。
- **PWA**：支持将站点安装到支持的设备。

## 一键部署工具

可以使用在线部署工具自动将 XinBlog 部署到 Cloudflare：

**部署工具网站：[https://bianxindeploy.pages.dev](https://bianxindeploy.pages.dev)**

部署工具源码：[ziliudi/bianxindeploy](https://github.com/ziliudi/bianxindeploy)。

工具默认使用本仓库 `https://github.com/ziliudi/bianxinblog` 作为博客源码；如果你使用了魔改版，也可以在工具中选择“使用魔改版仓库”，填写自己的 GitHub 仓库地址。工具会根据所选仓库下载数据库初始化 SQL，并将该仓库配置为 Cloudflare Pages 的 Git 源码。

### 使用在线工具部署

1. **准备 Cloudflare 账号和 API Token**
   - 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/)。
   - 创建一个具有下列权限的 API Token，并将资源范围限制在需要部署的账户：
     - Account：Pages — Read、Edit（读写）。
     - Account：D1 — Read、Edit（读写）。
     - Account：Workers Scripts — Read、Edit（读写）。
     - Account：Workers R2 Storage — Read、Edit（读写）。
     - Account：Account Settings — Read。
     - User：Memberships — Read。
   - 创建后复制 Token。不要将 Token 发给他人或提交到 Git 仓库。

2. **授权 Cloudflare 连接 GitHub**
   - 在 Cloudflare Dashboard 中进入 **Workers 和 Pages → 创建应用程序 → Pages → 连接到 Git**，按页面提示连接 GitHub。
   - 确保 Cloudflare 的 GitHub App 有权访问要部署的源码仓库。
   - 使用默认源码时，授权 `ziliudi/bianxinblog`；使用魔改版时，授权你填写的自定义仓库。API Token 不能代替 GitHub App 的仓库授权。

3. **打开部署工具并连接账户**
   - 访问 [https://bianxindeploy.pages.dev](https://bianxindeploy.pages.dev)。
   - 粘贴 Cloudflare API Token，点击“验证并读取账户”，然后选择要部署到的 Cloudflare 账户。

4. **选择源码仓库并设置 Pages 项目**
   - 默认选择 `ziliudi/bianxinblog` 即可部署官方仓库。
   - 如需部署魔改版，选择“使用魔改版仓库”，填写完整 GitHub 仓库地址，例如 `https://github.com/你的用户名/你的仓库名`。自定义仓库当前按 `main` 分支部署，并应包含 XinBlog 所需的构建脚本、`db/config.sql`、`db/users.sql`、`db/posts.sql` 及兼容的 Pages Worker 代码。
   - 填写 Pages 项目名称；如果要更新已有项目，也可以从已有项目列表中选择。

5. **开始部署并检查结果**
   - 点击“开始一键部署”，确认操作后等待工具逐项创建或复用资源、初始化数据库、配置 Pages。
   - 工具会创建或复用以下 D1 数据库：`myblog-config`、`myblog-users`、`myblog-posts`；创建或复用 R2 存储桶：`xinblogmedia`。
   - 随后配置 Pages 的 GitHub 源码、构建设置和运行时绑定，并触发所选仓库 `main` 分支的构建。工具配置的构建命令为 `npm run build:pages`，输出目录为 `dist`。
   - “已触发构建”不代表构建已经成功。请进入 Cloudflare Dashboard 对应 Pages 项目的 **部署（Deployments）** 页面，确认最新部署状态为成功，再打开分配的 `*.pages.dev` 网站。

### 部署前请留意

- 已存在同名 D1 数据库或 R2 存储桶时，工具会复用它们，不会自动删除资源；但会对数据库执行所选源码仓库中的初始化 SQL。**对已有数据库操作前，请先备份数据**，并确认你了解 SQL 内容。
- 默认资源名称固定为上述三个 D1 数据库和 `xinblogmedia` 存储桶。同一个 Cloudflare 账户部署多个博客实例时可能复用这些资源，请先考虑数据隔离，避免不同站点共用数据。
- Token 仅保存在当前浏览器页面的 JavaScript 内存中，不会写入浏览器持久存储；刷新或关闭页面后即清除。请勿在不可信设备上操作。
- XinBlog 后端使用 Cloudflare Pages Functions，随 Pages 项目一起部署，不需要额外创建一个独立的重复 Worker。
- 如构建失败，请先在 Cloudflare Pages 的部署日志中查看具体错误，并确认 GitHub App 已获准访问所选仓库。

## 技术架构

- **前端**：React 19、TypeScript、Vite，使用 Cloudflare Pages 静态托管。
- **后端**：Cloudflare Pages Functions Worker（`public/_worker.js`）。
- **数据库**：Cloudflare D1（SQLite），分别存储站点配置、用户数据和文章数据。
- **对象存储**：Cloudflare R2，存放图片等媒体文件。

## 项目结构

```text
src/
├── api/        API 客户端与业务接口
├── components/ 通用组件、前台框架、文章、评论、音乐和后台组件
├── pages/      前台页面与管理后台
├── router/     路由与权限守卫
├── stores/     Zustand 状态管理
├── theme/      运行时主题生成
├── themes/     内置主题
├── types/      类型定义
├── utils/      工具函数
└── hooks/      自定义 Hooks

db/             数据库初始化 SQL 与说明
public/         静态资源与 Pages Worker
```

## 技术栈

React 19 · TypeScript · Vite · Material UI · Zustand · React Router · react-markdown

Cloudflare Pages · Cloudflare Workers · D1 · R2 · Workers AI

## License

[MIT](./LICENSE) © 2026 XinBlog

## 开发

安装依赖并启动本地开发环境：

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
```
