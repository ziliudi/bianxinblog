# XinBlog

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

仓库内置独立的 Cloudflare 一键部署工具，目录为 [`deploy-tool/`](./deploy-tool/)。它可验证 Cloudflare API Token、创建或复用 D1 / R2、执行数据库初始化 SQL，并创建 GitHub 集成的 Pages 项目及其 D1 / R2 绑定。使用说明见 [deploy-tool/README.md](./deploy-tool/README.md)。

首次使用前需在 Cloudflare Dashboard 将 GitHub 账号连接到 Pages，并授权访问本仓库；API Token 不能代替 GitHub App 授权。部署工具使用同源 Pages Function 转发 Cloudflare API 请求，Token 不会被持久化。部署工具本身的 Pages 配置为 Root directory `/deploy-tool`、Build command `npm run build`、Build output directory `dist`。

## 部署

XinBlog 使用 Cloudflare Pages Functions、D1 和 R2。部署前需要准备 Cloudflare 账号，并按项目数据库初始化文档创建和绑定所需资源。

- D1 数据库：`myblog-config`、`myblog-users`、`myblog-posts`
- R2 存储桶：`xinblogmedia`
- Worker / Pages Functions 的 R2 绑定名称：`MEDIA_BUCKET`
- D1 绑定名称：`DB_CONFIG`、`DB_USERS`、`DB_POSTS`

数据库初始化 SQL 和配置说明见 [db/数据库初始化.md](./db/数据库初始化.md)。

部署时请根据自己的 Cloudflare 项目配置绑定和环境变量。不要将 Cloudflare API Token 或其他密钥提交到仓库。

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
