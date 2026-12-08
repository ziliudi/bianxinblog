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
- **统一 D1 数据库**：使用一个 `DB_MAIN` 绑定，统一承载站点配置、用户、文章、评论和互动数据。
- **媒体文件使用 R2**：媒体对象通过 `MEDIA_BUCKET` 绑定到 Cloudflare R2 存储，不将媒体文件存储职责改回 D1。
- **移除聊天功能**：本项目不包含 XinBlog 原项目中的聊天室及相关聊天服务，不应将原项目的 CHAT/独立聊天服务配置套用到 Bianxinblog。
- **部署配置以本仓库为准**：配套部署工具针对 Bianxinblog 的目录、SQL 初始化文件和 Cloudflare 资源绑定进行了适配。部署时请使用本项目提供的部署工具，不要直接照搬上游项目的资源绑定名称或聊天服务配置。

感谢 [XinBlog 原项目](https://github.com/xiao-xin8/XinBlog) 的开源工作。本项目的修改以当前仓库代码为准；上游项目后续的功能或配置变化，不代表会自动同步到本项目。
XinBlog 是一个基于 Cloudflare 平台构建的开源个人博客系统，提供文章管理、评论互动、主题外观配置、媒体管理和 AI 写作辅助等功能。

## 功能特性

### 内容管理
- **Markdown 博文系统**：支持代码高亮、LaTeX 数学公式、自动目录、阅读时长、浏览量、分类、标签、封面和摘要。
- **文章分类**：后台编辑文章时可选择已有分类或直接创建新分类；分类信息随文章保存，并支持备份导入导出。
- **文章展示与检索**：支持多种文章列表布局、标签筛选、站内搜索、分页与加载更多。
- **月度存档**：导航栏提供「存档」入口，按年月汇总已发布文章数量；点击月份可查看当月文章列表。
- **热门标签**：首页标签区域按已发布文章实际使用次数排序，仅展示前五个热门标签；页脚不再重复显示标签列表。
- **RSS 订阅**：提供 RSS 2.0 Feed，默认输出最新 50 篇已发布文章，包含标题、摘要、正文、发布时间和文章链接；草稿不会公开输出。
- **阅读互动**：文章点赞与分享，支持多种文章详情页样式。
- **博文导入与备份**：
  - 支持导入 Google Blogger / Blogspot 导出的 Atom XML 文件，以及 XinBlog JSON 备份。
  - 导入文章标题、正文、标签、发布时间和草稿状态等信息。
  - 自动解码 Blogger HTML 实体并清理摘要中的 HTML 标签与空白字符，避免摘要显示 `&nbsp;` 等源码残留。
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
- **R2 媒体库**：图片文件存储于 Cloudflare R2，按网站图标、背景图和博文图片分类；支持上传、管理和用量统计。 媒体文件通过 Worker 的 `/api/v1/media/*` 路由读取，静态资源排除规则不会拦截带图片扩展名的媒体 URL。
- **音乐播放器**：支持网易云歌单和自定义歌曲、歌词显示、播放记忆及独立音乐页面。

### 后台与站点运维
- **可视化管理后台**：管理文章、标签、媒体、评论、用户、友链、AI、留言墙、外观、音乐、导航及站点协议等。
- **数据概览**：查看文章、评论、点赞、注册和阅读量等站点数据。
- **邮件系统**：配置邮件发送方式、模板、验证码和通知。
- **协议与隐私政策**：支持 Markdown 编辑并在前台展示。
- **PWA**：支持将站点安装到支持的设备。

## 一键部署与版本更新

在线部署工具：[https://bianxindeploy.pages.dev](https://bianxindeploy.pages.dev)

部署工具源码：[ziliudi/bianxindeploy](https://github.com/ziliudi/bianxindeploy)。

BianXinBlog 与 BianXinDeploy 是两个独立项目：

- **BianXinBlog**：博客程序源码、版本信息、更新说明和构建发布包。
- **BianXinDeploy**：Cloudflare Pages 资源配置、发布包下载和 Direct Upload 部署。
- 部署工具默认下载本仓库 `ziliudi/bianxinblog` 的官方发布包，也允许管理员在部署工具中指定其他公开 GitHub 博客仓库及分支。它会明确拒绝将 `ziliudi/bianxindeploy` 部署工具仓库作为博客源码。

### 首次部署

1. 在 Cloudflare 创建 API Token，按部署工具页面列出的权限配置 Pages、D1、R2 等权限。
2. 打开 [BianXinDeploy](https://bianxindeploy.pages.dev)，粘贴 Token 并选择 Cloudflare 账户。
3. 输入新的 Pages 项目名称，或选择已有项目。
4. 默认保留 `https://github.com/ziliudi/bianxinblog` 作为源码仓库；如需部署其他博客项目，可在部署工具的源码设置中填写对应公开 GitHub 仓库和分支。工具会复用或创建 `DB_MAIN` D1 和 R2 资源，配置博客运行时绑定，然后下载所选仓库的构建发布包。
5. 工具使用 Cloudflare Pages Direct Upload 上传静态文件和根目录 `_worker.js`。无需将 Cloudflare Pages 连接到 GitHub，也无需授权 Cloudflare GitHub App。

首次部署会创建或复用以下资源：

- D1：`DB_MAIN`
- R2：`MEDIA_BUCKET`
- Workers AI：`AI`
- 环境变量：`JWT_SECRET`

已有项目如果存在完整资源绑定，工具会优先复用；若资源绑定不完整，会停止部署，避免擅自创建替代资源。

### 博客版本更新

项目版本更新记录见 [CHANGELOG.md](./CHANGELOG.md)。RSS 订阅地址为 `https://bianxinblog.pages.dev/rss.xml`，同时兼容 `/feed.xml`；网站页面头部提供 RSS 自动发现声明，可将地址添加到 RSS 阅读器。

每次向本仓库 `main` 分支推送源码后，GitHub Actions 会自动执行构建，并发布包含 `dist/` 和 Pages `_worker.js` 的版本包。

博客后台会检查 GitHub 最新发布版本。检测到更新时，**只向管理员显示更新提示，不会自动部署**：

1. 管理员登录博客后台。
2. 看到新版本提示后，点击「前往更新」。
3. 在 BianXinDeploy 中粘贴 Cloudflare API Token，并确认目标 Pages 项目。
4. 管理员点击「确认更新博客」后，部署工具才会下载最新发布包并执行 Direct Upload。

更新模式会将旧版博客切换到 `DB_MAIN` 并执行幂等初始化 SQL；旧版 `DB_CONFIG`、`DB_USERS`、`DB_POSTS` 数据库不会自动删除。此版本不承诺迁移旧库数据，请在确认不需要旧数据后再升级。R2 媒体文件、Workers AI 和 `JWT_SECRET` 会保留。

如果博客使用自定义域名，部署工具不会从域名猜测 Pages 项目名称；管理员在更新页面从现有 Pages 项目列表中选择正确项目即可。

### 安全与注意事项

- Cloudflare API Token 只保存在部署页面内存中，不写入浏览器持久存储；关闭或刷新页面后清除。每次更新需要管理员重新提供 Token。
- 不要把 Cloudflare API Token 放进博客更新链接、URL 参数或 Git 仓库。
- Direct Upload 上传的是构建完成的文件，不是源码 ZIP。官方 BianXinBlog 构建由本仓库 GitHub Actions 完成；自定义仓库需自行发布 `bianxinblog-pages.zip`，并确保 ZIP 根目录包含 `index.html` 和 `_worker.js`。
- 更新过程中不会清空数据库或 R2。仍建议定期备份 D1 数据库和 R2 媒体文件。
- Direct Upload 项目与 Git 集成项目的 Cloudflare 管理方式不同。新建项目由工具创建为 Direct Upload 项目；已有 Git 集成项目会保留 Git 来源连接信息，但关闭生产与预览自动部署，避免源码推送后绕过管理员确认直接上线，然后使用手动 Direct Upload。

## 技术架构

- **前端**：React 19、TypeScript、Vite，使用 Cloudflare Pages 静态托管。
- **后端**：Cloudflare Pages Functions Worker（`public/_worker.js`）。
- **数据库**：Cloudflare D1（SQLite），通过 `DB_MAIN` 统一存储站点配置、用户、文章和互动数据。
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


### 文章阅读导航
- 文章详情页的上一篇/下一篇按发布时间排列，支持跨分页查找完整文章列表；当前文章不在列表时不会错误指向最新文章。
