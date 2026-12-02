import './style.css';

type CFResult<T> = { success: boolean; result: T; errors?: { message: string }[] };
type Account = { id: string; name: string };
type D1Database = { uuid: string; name: string };
type PagesProject = { name: string };
type Deployment = { id?: string; url?: string };

const OWNER = 'ziliudi';
const REPO = 'bianxinblog';
const BRANCH = 'main';
const API = 'https://api.cloudflare.com/client/v4';
const BUCKET = 'xinblogmedia';
const DATABASES = [
  { name: 'myblog-config', binding: 'DB_CONFIG', sql: 'config.sql' },
  { name: 'myblog-users', binding: 'DB_USERS', sql: 'users.sql' },
  { name: 'myblog-posts', binding: 'DB_POSTS', sql: 'posts.sql' },
] as const;

let token = '';
let selectedAccount = '';
let accounts: Account[] = [];
let projects: PagesProject[] = [];
let running = false;

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#"><span class="brand-mark">X</span><span>XinBlog <i>DEPLOY</i></span></a>
      <span class="secure"><span></span> 浏览器本地执行 · Token 不会保存</span>
    </header>
    <section class="hero">
      <div class="eyebrow">CLOUDFLARE · AUTOMATED DEPLOYMENT</div>
      <h1>把博客部署到<br><em>属于你的云端。</em></h1>
      <p>连接 Cloudflare 账户，自动创建 D1、R2，配置 Pages 绑定，并从 GitHub 拉取源码构建部署。</p>
      <div class="repo-pill"><span class="github-icon">GH</span><span>github.com/${OWNER}/${REPO}</span><b>· ${BRANCH}</b></div>
    </section>
    <section class="panel">
      <div class="panel-head"><div><span class="step">01</span><div><h2>连接 Cloudflare</h2><p>使用具有所需账户权限的 API Token</p></div></div><span id="connection-state" class="state">未连接</span></div>
      <label class="field-label" for="token">Cloudflare API Token</label>
      <div class="token-row"><input id="token" type="password" autocomplete="off" spellcheck="false" placeholder="粘贴 Cloudflare API Token" /><button id="connect" class="button secondary">验证并读取账户</button></div>
      <p class="hint">Token 仅保存在当前页面内存中；刷新或关闭页面即清除。不会写入 Cookie、LocalStorage 或发送到本工具服务器。</p>
      <div class="permission-box">
        <strong>Token 所需权限</strong>
        <div class="permission-grid">
          <span>Pages · Write</span><span>D1 · Edit / Write</span><span>Workers Scripts · Write</span><span>Workers R2 Storage · Write</span><span>Account Settings · Read</span><span>Memberships · Read</span>
        </div>
        <p>请将账户资源范围限定为需要部署的 Cloudflare 账户。Workers Scripts 权限按你的要求列出；当前 XinBlog 采用 Pages Functions，实际脚本随 Pages 一起部署，不会额外创建重复的独立 Worker。</p>
      </div>
      <div id="account-wrap" class="hidden"><label class="field-label" for="account">Cloudflare 账户</label><select id="account"></select></div>
    </section>
    <section class="panel">
      <div class="panel-head"><div><span class="step">02</span><div><h2>部署配置</h2><p>选择或新建 Pages 项目</p></div></div><span class="tag">GitHub 自动构建</span></div>
      <label class="field-label" for="project">Pages 项目名称</label>
      <div class="project-row"><input id="project" maxlength="58" placeholder="例如 xinblog-site" /><select id="existing"><option value="">新建 Pages 项目</option></select></div>
      <div class="resource-grid">
        <div><span class="resource-icon">D1</span><strong>3 个数据库</strong><small>自动创建并初始化 SQL</small></div>
        <div><span class="resource-icon">R2</span><strong>媒体存储桶</strong><small>${BUCKET}</small></div>
        <div><span class="resource-icon">ƒ</span><strong>Pages Worker</strong><small>绑定 D1 + R2</small></div>
      </div>
      <div class="notice"><strong>首次连接 GitHub 的前提</strong><p>Cloudflare 账户必须已通过 Cloudflare Dashboard 的 Workers & Pages → Create application → Pages → Connect to Git，将 GitHub 账号授权并允许访问 ${OWNER}/${REPO}。API Token 不能代替 GitHub App 授权。完成一次授权后，本工具即可通过 API 创建 Git 集成项目并触发 Cloudflare 拉取、构建。</p></div>
      <button id="deploy" class="button primary" disabled><span>开始一键部署</span><span aria-hidden="true">↗</span></button>
      <p class="hint">已有同名 D1 / R2 资源会复用，不会删除或清空现有数据。SQL 使用幂等初始化语句；执行前建议备份现有数据库。</p>
    </section>
    <section id="progress-panel" class="panel hidden">
      <div class="panel-head"><div><span class="step">03</span><div><h2>部署进度</h2><p>正在配置 Cloudflare 资源</p></div></div><span id="progress-state" class="state">执行中</span></div>
      <div id="logs" class="logs" aria-live="polite"></div>
      <div id="result" class="result hidden"></div>
    </section>
    <footer>XinBlog Open Source · Cloudflare Pages + D1 + R2</footer>
  </main>
`;

const $ = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector)!;
const tokenInput = $('#token') as HTMLInputElement;
const accountSelect = $('#account') as HTMLSelectElement;
const projectInput = $('#project') as HTMLInputElement;
const existingSelect = $('#existing') as HTMLSelectElement;
const connectButton = $('#connect') as HTMLButtonElement;
const deployButton = $('#deploy') as HTMLButtonElement;

function log(message: string, kind: 'info' | 'success' | 'error' = 'info') {
  const row = document.createElement('div');
  row.className = `log ${kind}`;
  const time = document.createElement('time');
  time.textContent = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  const content = document.createElement('span');
  content.textContent = message;
  row.append(time, content);
  $('#logs').append(row);
  row.scrollIntoView({ block: 'nearest' });
}

function setConnection(connected: boolean, label: string) {
  const state = $('#connection-state');
  state.textContent = label;
  state.className = `state ${connected ? 'connected' : ''}`;
  deployButton.disabled = !connected || running || !selectedAccount;
}

async function cf<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
  });
  const payload = (await response.json()) as CFResult<T>;
  if (!response.ok || !payload.success) {
    throw new Error(payload.errors?.map((item) => item.message).join('；') || `Cloudflare API 请求失败（HTTP ${response.status}）`);
  }
  return payload.result;
}

function accountPath() {
  if (!selectedAccount) throw new Error('请先选择 Cloudflare 账户');
  return `/accounts/${selectedAccount}`;
}

async function listPages() {
  const all: PagesProject[] = [];
  for (let page = 1; page <= 100; page++) {
    const batch = await cf<PagesProject[]>(`${accountPath()}/pages/projects?page=${page}&per_page=10`);
    all.push(...(batch || []));
    if (!batch || batch.length < 10) break;
  }
  projects = all;
  existingSelect.innerHTML = '<option value="">新建 Pages 项目</option>';
  for (const item of projects) {
    const option = document.createElement('option');
    option.value = item.name;
    option.textContent = item.name;
    existingSelect.append(option);
  }
}

async function verifyAndLoad() {
  token = tokenInput.value.trim();
  if (!token) return alert('请先输入 Cloudflare API Token');
  connectButton.disabled = true;
  connectButton.textContent = '验证中…';
  try {
    const verify = await cf<{ status: string }>('/user/tokens/verify');
    if (verify.status !== 'active') throw new Error('API Token 当前不是 active 状态');
    accounts = await cf<Account[]>('/accounts');
    if (!accounts.length) throw new Error('当前 Token 没有可访问的 Cloudflare 账户');
    accountSelect.innerHTML = '';
    for (const account of accounts) {
      const option = document.createElement('option');
      option.value = account.id;
      option.textContent = account.name;
      accountSelect.append(option);
    }
    selectedAccount = accounts[0].id;
    $('#account-wrap').classList.remove('hidden');
    await listPages();
    setConnection(true, '已连接');
    log('Token 验证成功，已读取账户与 Pages 项目。', 'success');
  } catch (error) {
    token = '';
    setConnection(false, '验证失败');
    const message = error instanceof Error ? error.message : String(error);
    log(message, 'error');
    alert(`连接失败：${message}`);
  } finally {
    connectButton.disabled = false;
    connectButton.textContent = '验证并读取账户';
  }
}

async function ensureD1(name: string): Promise<D1Database> {
  const list = await cf<D1Database[]>(`${accountPath()}/d1/database?name=${encodeURIComponent(name)}&per_page=10`);
  const found = (list || []).find((db) => db.name === name);
  if (found) {
    log(`复用 D1：${name}`, 'success');
    return found;
  }
  const created = await cf<D1Database>(`${accountPath()}/d1/database`, {
    method: 'POST',
    body: JSON.stringify({ name, primary_location_hint: 'wnam' }),
  });
  log(`已创建 D1：${name}`, 'success');
  return created;
}

async function initializeD1(database: D1Database, sqlFile: string) {
  const response = await fetch(`https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/db/${encodeURIComponent(sqlFile)}`);
  if (!response.ok) throw new Error(`读取 db/${sqlFile} 失败：HTTP ${response.status}`);
  const sql = await response.text();
  await cf(`${accountPath()}/d1/database/${database.uuid}/query`, {
    method: 'POST',
    body: JSON.stringify({ sql }),
  });
  log(`${database.name} 初始化 SQL 已执行`, 'success');
}

async function ensureBucket() {
  const result = await cf<{ buckets: { name: string }[] }>(`${accountPath()}/r2/buckets`);
  if ((result.buckets || []).some((bucket) => bucket.name === BUCKET)) {
    log(`复用 R2 存储桶：${BUCKET}`, 'success');
    return;
  }
  await cf(`${accountPath()}/r2/buckets`, {
    method: 'POST',
    body: JSON.stringify({ name: BUCKET, location: 'WNAM' }),
  });
  log(`已创建 R2 存储桶：${BUCKET}`, 'success');
}

function deploymentConfig(ids: Record<string, string>) {
  return {
    compatibility_date: '2026-12-03',
    compatibility_flags: ['nodejs_compat'],
    d1_databases: {
      DB_CONFIG: { id: ids.DB_CONFIG },
      DB_USERS: { id: ids.DB_USERS },
      DB_POSTS: { id: ids.DB_POSTS },
    },
    r2_buckets: { MEDIA_BUCKET: { name: BUCKET } },
  };
}

async function ensurePages(name: string, ids: Record<string, string>) {
  const config = deploymentConfig(ids);
  const gitSource = {
    type: 'github',
    config: {
      owner: OWNER,
      repo_name: REPO,
      production_branch: BRANCH,
      deployments_enabled: true,
      production_deployments_enabled: true,
      preview_deployment_setting: 'all',
    },
  };
  const buildConfig = {
    build_command: 'npm run build:pages',
    destination_dir: 'dist',
    root_dir: '/',
    build_caching: true,
  };
  const current = projects.find((project) => project.name === name);
  if (current) {
    await cf(`${accountPath()}/pages/projects/${encodeURIComponent(name)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        source: gitSource,
        build_config: buildConfig,
        deployment_configs: { production: config, preview: config },
      }),
    });
    log(`已更新 Pages 项目源码、构建配置与绑定：${name}`, 'success');
  } else {
    await cf(`${accountPath()}/pages/projects`, {
      method: 'POST',
      body: JSON.stringify({
        name,
        production_branch: BRANCH,
        source: gitSource,
        build_config: buildConfig,
        deployment_configs: { production: config, preview: config },
      }),
    });
    log(`已创建 Git 集成 Pages 项目：${name}`, 'success');
  }
}

async function runDeployment() {
  const name = projectInput.value.trim() || existingSelect.value;
  if (!name) return alert('请填写 Pages 项目名称');
  if (!/^[a-z0-9][a-z0-9-]{0,57}[a-z0-9]$|^[a-z0-9]$/.test(name)) return alert('Pages 项目名称仅允许小写字母、数字和连字符，且不能以连字符开头或结尾。');
  if (!selectedAccount || !token) return alert('请先连接 Cloudflare');
  if (!confirm(`即将为账户创建/复用 D1、R2，并配置 Pages 项目「${name}」。已有数据库会执行幂等初始化 SQL，继续吗？`)) return;

  running = true;
  deployButton.disabled = true;
  $('#progress-panel').classList.remove('hidden');
  $('#logs').innerHTML = '';
  $('#result').classList.add('hidden');
  $('#progress-state').textContent = '执行中';
  try {
    const ids: Record<string, string> = {};
    for (const definition of DATABASES) {
      log(`检查数据库：${definition.name}`);
      const database = await ensureD1(definition.name);
      ids[definition.binding] = database.uuid;
      await initializeD1(database, definition.sql);
    }
    log('检查 R2 媒体存储桶…');
    await ensureBucket();
    log('配置 Pages Git 仓库、构建命令和运行时绑定…');
    await ensurePages(name, ids);
    const deployment = await cf<Deployment>(`${accountPath()}/pages/projects/${encodeURIComponent(name)}/deployments`, {
      method: 'POST',
      body: JSON.stringify({ branch: BRANCH }),
    });
    log(`已触发 GitHub ${BRANCH} 分支构建。${deployment.id ? ` Deployment: ${deployment.id}` : ''}`, 'success');
    $('#progress-state').textContent = '构建已触发';
    const result = $('#result');
    result.classList.remove('hidden');
    const siteUrl = deployment.url || `https://${name}.pages.dev`;
    result.innerHTML = `<h3>已触发 Cloudflare Pages 构建</h3><p>Cloudflare 正在从 GitHub 的 ${BRANCH} 分支拉取源码并构建。请在 Deployments 页面查看构建阶段和最终状态。</p><a href="${siteUrl}" target="_blank" rel="noreferrer">打开部署站点 ↗</a><p class="muted">如果 GitHub App 尚未授权访问仓库，Cloudflare 将无法拉取源码，请先完成一次授权。</p>`;
  } catch (error) {
    log(error instanceof Error ? error.message : String(error), 'error');
    $('#progress-state').textContent = '失败';
  } finally {
    running = false;
    deployButton.disabled = !token || !selectedAccount;
  }
}

connectButton.addEventListener('click', verifyAndLoad);
accountSelect.addEventListener('change', async () => {
  selectedAccount = accountSelect.value;
  deployButton.disabled = true;
  try {
    await listPages();
    setConnection(true, '已连接');
  } catch (error) {
    log(error instanceof Error ? error.message : String(error), 'error');
    setConnection(false, '读取失败');
  }
});
existingSelect.addEventListener('change', () => {
  if (existingSelect.value) projectInput.value = existingSelect.value;
});
projectInput.addEventListener('input', () => {
  if (existingSelect.value && projectInput.value !== existingSelect.value) existingSelect.value = '';
  deployButton.disabled = !token || !selectedAccount || running;
});
deployButton.addEventListener('click', runDeployment);
window.addEventListener('beforeunload', () => { token = ''; });
