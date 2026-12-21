# Lumi 打板工作台（lumi-zt-workbench）

一个**零依赖、纯静态、可加访问码**的 A 股超短打板复盘在线看板。  
页面采用深色金融终端风格，固定 8 段式结构，适合盘后复盘、次日打板计划与个人交易体系沉淀。

> 仅用于复盘模板与前端展示，不构成任何投资建议。

## 在线看板怎么工作

```text
每日生成工作台 → public/latest.html
                → public/reports/report-MMDD.html
                → public/manifest.json（version + 1）
                → 静态托管自动部署
                → public/index.html 每 5 秒轮询 manifest.json
                → 版本变化后 iframe 自动切换到最新一期
```

- **固定链接**：`public/index.html` 是看板外壳，链接永远不变。
- **自动刷新**：每 5 秒拉取 `manifest.json`，只有 `version` 变化时才重载 `latest.html`，不整页闪烁。
- **往期回看**：`public/reports/` 保存历史版本，顶部下拉可切换。
- **手动控制**：顶部提供「刷新」「自动刷新 5s」开关和「复制链接」。

## 访问码门禁

`functions/_middleware.js` 是 Cloudflare Pages Functions 中间件：

- 访问 `?code=你的访问码` 后，验证通过会种一个 30 天 `HttpOnly` cookie；
- 没有正确 cookie 时，所有路径（包括 `latest.html`、`manifest.json`、`reports/*`）都会返回 401 验证页；
- 访问码与 cookie 盐从 Cloudflare 环境变量读取，**不要写进仓库**；
- `public/_routes.json` 将 `/*` 全部纳入 Functions，避免静态文件绕过鉴权。

> 这套门禁依赖 Cloudflare Pages Functions；直接打开 `public/index.html` 只能做本地预览，没有访问码校验。

## 功能结构

1. **情绪面板**：涨停/跌停/炸板/封板率、最高连板、连板与首板、晋级率、涨跌家数、成交额、主要指数。
2. **近 5 个交易日情绪趋势与周期判定**：涨停/跌停/炸板/封板率/最高连板，给出冰点、启动、发酵、高潮、退潮的阶段结论。
3. **题材强度榜**：按涨停原因归因，结合板块指数涨跌判断主线与分支。
4. **连板梯队**：连板高度、封单、封流比、首封时间、开板次数、换手、流通市值。
5. **次日打板候选票池**：4 只连板龙头为主，逐只给出主线、逻辑、关注点与风险。
6. **次日竞价验证清单**：高开幅度、封单匹配、跌停收敛、板块共振、指数方向、开盘强度总闸。
7. **交易纪律**：只做主线核心、仓位上限、止损、不接烂板、只打主动板、总闸门。
8. **一进二票池**：低位低市值 + 强爆发 + 高空间标准的首板进阶观察池。

## 本地预览

无需安装依赖。因为使用了 `fetch` 读取 `manifest.json`，请通过本地静态服务器预览：

```bash
python -m http.server 8000 --directory public
# 浏览器打开 http://localhost:8000
```

直接双击 `public/index.html` 时 iframe 仍可显示，但浏览器通常禁止 `file://` 下的 `fetch`，自动刷新不可用。

## 目录结构

```text
lumi-zt-workbench/
├─ public/
│  ├─ index.html                  # 在线看板外壳（顶栏 + iframe + 5s 轮询）
│  ├─ latest.html                 # 最新一期完整工作台
│  ├─ manifest.json               # 版本号、更新时间、往期报告清单
│  ├─ _routes.json                # 让 Functions 覆盖所有路径
│  └─ reports/
│     ├─ report-1218.html         # 12-18 示例
│     └─ report-1217.html         # 12-17 示例
├─ functions/
│  └─ _middleware.js              # Cloudflare Pages 访问码门禁
├─ README.md
├─ LICENSE
└─ .gitignore
```

## 部署到 Cloudflare Pages（带访问码）

1. 登录 Cloudflare，进入 **Workers & Pages → Create → Pages → Connect to Git**，授权 GitHub 并选择本仓库。
2. 项目名可填 `lumi-zt-workbench`；**Build command 留空**，**Build output directory 填 `public`**。
3. 在 **Settings → Environment variables** 添加两个 Secret：
   - `ACCESS_CODE`：访问码，例如随机 12–20 位字符串；
   - `COOKIE_SALT`：随机字符串，用于 cookie 哈希。
4. 在 **Settings → Runtime → Fail open / closed** 选择 **Fail closed**，避免 Functions 额度耗尽时静态文件绕过鉴权。
5. 重新部署后，分享链接：
   `https://<项目名>.pages.dev/?code=<ACCESS_CODE>`
   访问一次后会种 30 天 cookie，后续直接打开不带 code 的链接也能看。

## 每日更新约定

每日任务生成新的工作台 HTML 后，需要同步做三件事：

1. 用当日报告覆盖 `public/latest.html`，并复制一份到 `public/reports/report-{MMDD}.html`；
2. `public/manifest.json` 的 `version` 递增，`updated` 更新，并把新报告插入 `reports` 数组头部；
3. 提交并推送到托管仓库，Cloudflare Pages 自动重新部署。

## 自定义

- 页面内所有数据均为静态示例，直接在 `public/latest.html` / `public/reports/*.html` 中替换文字即可。
- 配色、间距、卡片、表格样式集中在每份报告的 `<style>` 中。
- **访问码不要写进代码**，只放在 Cloudflare 环境变量里。
- 如需接入实时行情，建议保持前端模板不变，另写数据脚本生成静态报告，避免把接口凭证写进页面。

## 示例数据与合规说明

- 示例数据日期：**2026-12-18（周五收盘）**，数据口径为沪深京 A 股，来源为同花顺问财。
- 示例数据仅用于展示页面结构与字段口径，**不构成投资建议**，也不应被理解为实时推荐。
- 开源代码时请勿提交个人持仓、自选股、账号信息、Cookie、接口密钥或本机路径。
- 如使用第三方行情数据，请遵守对应数据源的服务条款；不要公开再分发受限制的实时行情数据。

## 贡献

欢迎提交 Issue 或 Pull Request，建议包含：

- 变更目的与效果说明；
- 页面截图或关键 HTML 片段；
- 不包含任何个人数据与密钥。

## License

[MIT](./LICENSE)