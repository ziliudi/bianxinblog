import './style.css';

type CFResult<T> = { success: boolean; result: T; errors?: { message: string }[]; messages?: { message: string }[] };
type Account = { id: string; name: string };
type D1Database = { uuid: string; name: string };
type PagesProject = { name: string; subdomain?: string };
type LogKind = 'info' | 'success' | 'error' | 'warn';

const REPO_OWNER = 'ziliudi';
const REPO_NAME = 'bianxinblog';
const BRANCH = 'main';
const DB_DEFS = [
  { name: 'myblog-config', binding: 'DB_CONFIG', sql: 'config.sql' },
  { name: 'myblog-users', binding: 'DB_USERS', sql: 'users.sql' },
  { name: 'myblog-posts', binding: 'DB_POSTS', sql: 'posts.sql' },
] as const;
const BUCKET_NAME = 'xinblogmedia';
const API = 'https://api.cloudflare.com/client/v4';

let token = '';
let accounts: Account[] = [];
let projects: PagesProject[] = [];
let selectedAccount = '';
let running = false;

const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <main class="shell">
    <header class="topbar">
      <a class="brand" href="#" aria-label="XinBlog"><span class="brand-mark">X</span><span>XinBlog <i>DEPLOY</i></span></a>
      <span class="secure"><span></span> 浏览器本地执行 · Token 不会保存</span>
    </header>
    <section class="hero">
      <div class="eyebrow">CLOUDFLARE · AUTOMATED DEPLOYMENT</div>
      <h1>把博客部署到<br><em>属于你的云端。</em></h1>
      <p>连接 Cloudflare 账户，自动创建 D1、R2，配置 Pages 绑定，并从 GitHub 拉取源码构建部署。</p>
      <div class="repo-pill"><span class="github-icon">GH</span><span>github.com/${REPO_OWNER}/${REPO_NAME}</span><b>· ${BRANCH}</b></div>
    </section>
    <section class="panel">
      <div class="panel-head"><div><span class="step">01</span><div><h2>连接 Cloudflare</h2><p>使用具有所需账户权限的 API Token</p></div></div><span id="connection-state" class="state">未连接</span></div>
      <label class="field-label" for="token">Cloudflare API Token</label>
      <div class="token-row"><input id="token" type="password" autocomplete="off" spellcheck="false" placeholder="粘贴 Cloudflare API Token" /><button id="connect" class="button secondary">验证并读取账户</button></div>
      <p class="hint">Token 仅保存在当前页面内存中；刷新或关闭页面即清除。不会写入 Cookie、LocalStorage 或发送到本工具服务器。</p>
      <div class="permission-box">
        <strong>Token 所需权限</strong>
        <div class="permission-grid">
          <span>Pages · Write</span><span>D1 · Edit / Write</span><span>Workers Scripts · Write</span><span>Workers R2 Storage · Write</span><span>Account Settings · Read</span>
        </div>
        <p>请将账户资源范围限定为需要部署的 Cloudflare 账户。Workers Scripts 权限按你的要求列出；当前 XinBlog 采用 Pages Functions，实际脚本随 Pages 一起部署，不会额外创建重复的独立 Worker。</p>
      </div>
      <div id="account-wrap" class="hidden">
        <label class="field-label" for="account">Cloudflare 账户</label>
        <select id="account"></select>
      </div>
    </section>
    <section class="panel">
      <div class="panel-head"><div><span class="step">02</span><div><h2>部署配置</h2><p>选择或新建 Pages 项目</p></div></div><span class="tag">GitHub 自动构建</span></div>
      <label class="field-label" for="project">Pages 项目名称</label>
      <div class="project-row"><input id="project" maxlength="58" placeholder="例如 xinblog-site" /><select id="existing"><option value="">新建 Pages 项目</option></select></div>
      <div class="resource-grid">
        <div><span class="resource-icon">D1</span><strong>3 个数据库</strong><small>自动创建并初始化 SQL</small></div>
        <div><span class="resource-icon">R2</span><strong>媒体存储桶</strong><small>${BUCKET_NAME}</small></div>
        <div><span class="resource-icon">ƒ</span><strong>Pages Worker</strong><small>绑定 D1 + R2</small></div>
      </div>
      <div class="notice"><strong>首次连接 GitHub 的前提</strong><p>Cloudflare 账户必须已通过 Cloudflare Dashboard 的 Workers & Pages → Create application → Pages → Connect to Git，将 GitHub 账号授权并允许访问 ${REPO_OWNER}/${REPO_NAME}。API Token 不能代替 GitHub App 授权。完成一次授权后，本工具即可通过 API 创建 Git 集成项目并触发 Cloudflare 拉取、构建。</p></div>
      <button id="deploy" class="button primary" disabled><span>开始一键部署</span><span aria-hidden="true">↗</span></button>
      <p class="hint">已有同名 D1 / R2 资源会复用，不会删除或清空现有数据。SQL 使用幂等初始化语句。</p>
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

function log(message: string, kind: LogKind = 'info') {
  const row = document.createElement('div');
  row.className = `log ${kind}`;
  const time = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  row.innerHTML = `<time>${time}</time><span></span>`;
  row.querySelector('span')!.textContent = message;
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
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
  });
  const payload = (await response.json()) as CFResult<T>;
  if (!response.ok || !payload.success) {
    const message = payload.errors?.map((e) => e.message).join('；') || `Cloudflare API 请求失败（HTTP ${response.status}）`;
    throw new Error(message);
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
    log(error instanceof Error ? error.message : String(error), 'error');
    alert(`连接失败：${error instanceof Error ? error.message : String(error)}`);
  } finally {
    connectButton.disabled = false;
    connectButton.textContent = '验证并读取账户';
  }
}

function splitSql(source: string): string[] {
  const statements: string[] = [];
  let current = '';
  let quote = '';
  let lineComment = false;
  let blockComment = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    const next = source[i + 1];
    if (lineComment) {
      current += char;
      if (char === '\n') lineComment = false;
      continue;
    }
    if (blockComment) {
      current += char;
      if (char === '*' && next === '/') {
        current += next;
        i++;
        blockComment = false;
      }
      continue;
    }
    if (!quote && char === '-' && next === '-') {
      current += char + next;
      i++;
      lineComment = true;
      continue;
    }
    if (!quote && char === '/' && next === '*') {
      current += char + next;
      i++;
      blockComment = true;
      continue;
    }
    if (quote) {
      current += char;
      if (char === quote) {
        if (next === quote) {
          current += next;
          i++;
        } else quote = '';
      }
      continue;
    }
    if (char === "'" || char === '"' || char === '`') {
      quote = char;
      current += char;
      continue;
    }
    if (char === ';') {
      if (current.trim()) statements.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }
  if (current.trim()) statements.push(current.trim());
  return statements;
}

async function ensureD1(name: string): Promise<D1Database> {
  const list = await cf<D1Database[]>(`${accountPath()}/d1/database?per_page=100`);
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
  const response = await fetch(`https://raw.githubusercontent.com/${REPO_OWNER}/${REPO_NAME}/${BRANCH}/db/${encodeURIComponent(sqlFile)}`);
  if (!response.ok) throw new Error(`读取 db/${sqlFile} 失败：HTTP ${response.status}`);
  const sql = await response.text();
  const statements = splitSql(sql);
  for (let i = 0; i < statements.length; i++) {
    await cf(`${accountPath()}/d1/database/${database.uuid}/query`, {
      method: 'POST',
      body: JSON.stringify({ sql: statements[i] }),
    });
  }
  log(`${database.name} 初始化完成（${statements.length} 条 SQL）`, 'success');
}

async function ensureBucket() {
  const list = await cf<{ buckets: { name: string }[] }>(`${accountPath()}/r2/buckets`);
  if ((list.buckets || []).some((bucket) => bucket.name === BUCKET_NAME)) {
    log(`复用 R2 存储桶：${BUCKET_NAME}`, 'success');
    return;
  }
  await cf(`${accountPath()}/r2/buckets`, {
    method: 'POST',
    body: JSON.stringify({ name: BUCKET_NAME, location: 'WNAM' }),
  });
  log(`已创建 R2 存储桶：${BUCKET_NAME}`, 'success');
}

function pageDeploymentConfig(dbIds: Record<string, string>) {
  return {
    compatibility_date: '2026-12-03',
    compatibility_flags: ['nodejs_compat'],
    d1_databases: {
      DB_CONFIG: { id: dbIds.DB_CONFIG },
      DB_USERS: { id: dbIds.DB_USERS },
      DB_POSTS: { id: dbIds.DB_POSTS },
    },
    r2_buckets: { MEDIA_BUCKET: { name: BUCKET_NAME } },
  };
}

async function ensurePages(projectName: string, dbIds: Record<string, string>) {
  const config = pageDeploymentConfig(dbIds);
  const current = projects.find((project) => project.name === projectName);
  if (current) {
    await cf(`${accountPath()}/pages/projects/${encodeURIComponent(projectName)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        source: {
          type: 'github',
          config: {
            owner: REPO_OWNER,
            repo_name: REPO_NAME,
            production_branch: BRANCH,
            deployments_enabled: true,
            production_deployments_enabled: true,
            preview_deployment_setting: 'all',
          },
        },
        build_config: {
          build_command: 'npm run build:pages',
          destination_dir: 'dist',
          root_dir: '/',
          build_caching: true,
        },
        deployment_configs: { production: config, preview: config },
      }),
    });
    log(`已更新 Pages 项目绑定：${projectName}`, 'success');
    return;
  }
  await cf(`${accountPath()}/pages/projects`, {
    method: 'POST',
    body: JSON.stringify({
      name: projectName,
      production_branch: BRANCH,
      source: {
        type: 'github',
        config: {
          owner: REPO_OWNER,
          repo_name: REPO_NAME,
          production_branch: BRANCH,
          deployments_enabled: true,
          production_deployments_enabled: true,
          preview_deployment_setting: 'all',
        },
      },
      build_config: {
        build_command: 'npm run build:pages',
        destination_dir: 'dist',
        root_dir: '/',
        build_caching: true,
      },
      deployment_configs: { production: config, preview: config },
    }),
  });
  log(`已创建 Git 集成 Pages 项目：${projectName}`, 'success');
}

async function runDeployment() {
  const projectName = projectInput.value.trim() || existingSelect.value;
  if (!projectName) return alert('请填写 Pages 项目名称');
  if (!/^[a-z0-9][a-z0-9-]{0,57}[a-z0-9]$|^[a-z0-9]$/.test(projectName)) {
    return alert('Pages 项目名称仅允许小写字母、数字和连字符，且不能以连字符开头或结尾。');
  }
  if (!selectedAccount || !token) return alert('请先连接 Cloudflare');
  if (!confirm(`即将为账户创建/复用 D1、R2，并配置 Pages 项目「${projectName}」。已有数据库会执行幂等初始化 SQL，继续吗？`)) return;

  running = true;
  deployButton.disabled = true;
  $('#progress-panel').classList.remove('hidden');
  $('#logs').innerHTML = '';
  $('#result').classList.add('hidden');
  $('#progress-state').textContent = '执行中';
  try {
    log('开始检查并创建 D1 数据库…');
    const dbIds: Record<string, string> = {};
    for (const def of DB_DEFS) {
      const db = await ensureD1(def.name);
      dbIds[def.binding] = db.uuid;
      await initializeD1(db, def.sql);
    }
    log('检查 R2 媒体存储桶…');
    await ensureBucket();
    log('创建 / 更新 Pages 项目并配置生产、预览环境绑定…');
    await ensurePages(projectName, dbIds);
    log('Cloudflare 已收到 Git 集成配置，正在从 GitHub 拉取源码并构建。', 'success');
    $('#progress-state').textContent = '已提交';
    const result = $('#result');
    result.classList.remove('hidden');
    result.innerHTML = `<h3>部署配置已提交</h3><p>Pages 构建由 Cloudflare 自动触发。首次 GitHub 集成若尚未授权，请先在 Cloudflare Dashboard 完成 GitHub App 连接。</p><a href="https://${projectName}.pages.dev" target="_blank" rel="noreferrer">打开 ${projectName}.pages.dev ↗</a><p class="muted">构建完成时间取决于 Cloudflare 构建队列；可在 Pages 项目 Deployments 中查看实时状态。</p>`;
  } catch (error) {
    log(error instanceof Error ? error.message : String(error), 'error');
    $('#progress-state').textContent = '失败';
  } finally {
    running = false;
    deployButton.disabled = false;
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
