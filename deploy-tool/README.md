# XinBlog Cloudflare 一键部署工具

这是一个独立的静态前端部署工具，可作为 Cloudflare Pages 项目托管。用户在网页中输入自己的 Cloudflare API Token 后，工具直接调用 Cloudflare API：

1. 验证 Token 并读取账户、Pages 项目。
2. 创建或复用 `myblog-config`、`myblog-users`、`myblog-posts` 三个 D1 数据库。
3. 从 GitHub 获取 `db/config.sql`、`db/users.sql`、`db/posts.sql` 并初始化数据库。
4. 创建或复用 `xinblogmedia` R2 bucket。
5. 创建或更新 Pages 项目，绑定 `DB_CONFIG`、`DB_USERS`、`DB_POSTS`、`MEDIA_BUCKET`。
6. 通过 Cloudflare Pages Git Integration 连接 `ziliudi/bianxinblog` 的 `main` 分支，触发 Cloudflare 拉取源码并构建。

## 本地开发

```bash
npm install
npm run dev
npm run build
```

## 将部署工具本身部署到 Cloudflare Pages

- Git repository: `ziliudi/bianxinblog`
- Production branch: `main`
- Root directory: `/deploy-tool`
- Build command: `npm run build`
- Build output directory: `dist`

## API Token 权限

需要在目标账户范围授予：

- Pages: Write
- D1: Edit
- Workers Scripts: Edit（按部署者要求保留；当前博客后端是 Pages Worker，随 Pages 部署，不另建重复 Worker）
- Workers R2 Storage: Edit
- Account Settings: Read（用于读取账户列表；部分账户也可使用 Memberships Read 以满足账户发现权限）

Token 只保存在当前页面 JavaScript 内存变量中，不写入浏览器持久存储，也不传到部署工具的服务器。关闭或刷新页面后会清除。

## GitHub 连接前提

Cloudflare Pages Git Integration 使用 Cloudflare 的 GitHub App。必须先在 Cloudflare Dashboard 完成一次 GitHub 账号连接，并允许该 App 访问 `ziliudi/bianxinblog`。Cloudflare API Token 无法替代 GitHub App OAuth 授权。

## 安全与数据保护

- 已存在同名 D1 / R2 资源会复用，不删除资源。
- SQL 使用 `CREATE TABLE IF NOT EXISTS`、`INSERT OR IGNORE` 等初始化语句；不要将它作为现有生产库的迁移工具。
- 运行初始化 SQL 前仍应备份现有数据库。
- 当前 XinBlog 后端由 Pages Worker `public/_worker.js` 提供，部署时应在 Pages 项目上配置绑定，不需要再创建一个独立的 Workers Script。
- API Token 不会被工具保存；浏览器与 Cloudflare API 的网络请求直接通信。
