# Middle-Mile Optimization · Demo

一个自包含的 HTML demo：中程优化套件（Middle-Mile Optimization）下 5 个模块的统一入口，含 Data Gov 与 LH Copilot 的可用页面、Simulation Analysis 的 concept demo；其余模块留了可替换的页面骨架，方便各模块 owner 各自设计后并进同一个 demo。

**在线地址**：https://andyyu6227.github.io/middle-mile-demo/
**仓库**：https://github.com/andyyu6227/middle-mile-demo （public）

## 里面有什么

| 二级模块 | 状态 | 文件 |
|---|---|---|
| LH Planner | **Usable demo**（Linehaul Planning 首页 1:1 截图；右上角 Open in SPX UAT 打开真工具） | `modules/lh-planner.html` + `modules/lh-planner-home.png` |
| LH Copilot | 可用（dashboard tab，按真实组件 1:1 复刻） | `index.html` + `modules/lh-copilot-workspace.html` |
| Network Optimization Toolbox | **Usable demo**（首页是 Network Plan Studio 首页 1:1 静态截图，右上角 Open demo 打开线上工具；需 VPN + 工具账号） | `modules/network-opt.html` + `modules/network-opt-home.png` |
| Simulation Analysis | **Concept demo**（Scenario canvas + 导入 LH Planner plan 版本 + plan check） | `modules/simulation.html` |
| Data Gov | 可用（KPI + 工单 + 数据集单页；校验支持**规则计算**和**人工审批**；新 dataset 有 `Initializing` 生命周期；右上角 + 可新增 dataset / 校验规则 / 发起签核） | `index.html` 内置 |

另外 `user-flow.html`（用户流程）和 `architecture.html`（产品架构）是两张说明图，在 Data Gov 页顶栏可点开。

## 目录结构

```
index.html                      ← 套件外壳 + Data Gov + LH Copilot
modules/registry.js             ← 菜单 key → 模块页面 的映射（共用的唯一一个文件）
modules/<module>.html           ← 每个模块一个自包含页面，owner 自己改
modules/lh-copilot-workspace.html ← LH Copilot 站点工作台（从真实 app 抓取的静态快照）
modules/network-opt-home.png    ← Network Plan Studio 首页 1:1 截图（1440×900 屏幕下正好铺满模块区）
modules/lh-planner-home.png     ← LH Planner · Linehaul Planning 首页 1:1 截图（1140×695 @2x，1440 屏正好铺满模块区）
modules/lh-planner-app.html     ← 早期交互原型（Ops Console 月历 + DAY DETAIL，已脱敏），当前页面不再引用，留档用
user-flow.html                  ← 用户流程图
architecture.html               ← 产品架构图
.github/workflows/pages.yml     ← push to main 自动发布到 GitHub Pages
```

`modules/lh-planner.html` 同 network-opt 一套打法：36px 状态条 + 一张 1:1 截图（`modules/lh-planner-home.png`，取自 spx.uat 的 Linehaul Planning 首页），右上角 `Open in SPX UAT` 打开真工具（要 VPN + SPX 账号）。注意这张截图带 SPX 的斜纹水印（CONFIDENTIAL + 账号邮箱），已确认直接放在 public 仓库。

`modules/network-opt.html` 展示的是内网在线工具 **Network Plan Studio**（`http://sg10.aip.mlp.shopee.io/aip-svc-100287/feedback-network/`）的首页：一张 **1:1 静态截图**（`modules/network-opt-home.png`，不重画、不 mock），上面一条 36px 状态条只写 `Usable demo`（这个 demo 是能直接用的，不标 concept），右上角 `Open demo` 直接打开线上工具做细节操作。

为什么不 iframe 了：这个工具要 VPN + 自己的账号，https 的 Pages 又拦 http 的 frame（混合内容），框进来在线上永远只是一张错误卡片。静态截图 + 外链在哪儿都能看，也不受网络环境影响。

要更新截图：打开工具 → 登录 → 停在首页 → DevTools device toolbar 设 1140×760、DPR 2 → 截图 → 覆盖 `modules/network-opt-home.png`（不要裁、不要修图）；`index.html` 不用动。

`modules/simulation.html` 是 **Simulation Analysis 的 concept demo**（页面右上角有 `CONCEPT DEMO` 标）：一个 scenario canvas（供需 / routing / 排班 / SOC 四个 stage 拼装），可以在 Trip planning 的 **Source of Long Haul Planning** 里选 Fixed timetable / Long Haul Planning Algo，或者**导入某个版本的 LH Planner plan**（内置 W48 v3 / W48 v1 / W49 draft 三个版本，也可以传 JSON 导出的 plan），跑完之后结果页多一块 **Plan check**：逐 sorting centre 比对计划趟次 vs 预测需求、多少小时没排、多少小时超 dock 上限，并给 verdict（Plan holds / Exceptions to review / Plan fails the check）。数据全是 illustrative，不连生产。

`modules/lh-copilot-workspace.html` 是 LH Copilot 真实 dashboard 里那块 iframe（case list + dock chart + lane heatmap）的整页快照，所以视觉 1:1；它偏大（约 1.2MB，含 84 条 lane × 71 个时段的渲染数据）。要更新它，用真实 app 重新抓一次 iframe 的 HTML 覆盖这个文件即可，`index.html` 不需要动。

## 数据校验：规则计算 + 人工审批（可以并存）

两种机制互相独立，**同一个 dataset 可以同时用**；dataset 只有在它启用的所有机制都通过后才算 validated。

- **By calculation**：校验引擎按规则集跑（Not null / Unique / Range / Regex / Row count / Freshness），结果是 `Passed` / `Failed` / `Running`。
- **By human approval**：dataset 的 Data PIC 指定 approver 和 SLA 截止时间；每个 approver 在截止时间内签核；全部签完 → 该机制通过；到期没签完 → 系统自动建 ticket 派给 dataset PIC 去催。

数据集详情的 `Validation` tab 现在是两段：`By calculation`（规则表 + Add rule / Run validation）和 `By human approval`（签核卡 / 空状态），都常驻，按需使用。

页面上的入口：

- Data Gov → 数据集表 `Validation` 列：综合结果 badge + 每种机制一行（`Calc · 2 rules · failing` / `Sign-off · 2/3` / `SLA missed`）。
- Data Gov 右上角 `My tasks`：待你签核的 approval + 指派给你（或你创建）且未关闭的 ticket，一个入口处理完。
- 数据集详情 → `Validation` tab：approver 列表（各自截止倒计时 + Approve / Reject）、进度条、审批 timeline；SLA 超时后卡片顶部出现 `SLA missed` 和关联 ticket 按钮。
- Data Gov → 数据集面板 `+` → `Request sign-off`：选 dataset、勾 approver、选 SLA（4 / 8 / 24 / 48h）、写备注，发起签核。

内置的四条演示路径（打开 demo 直接能看到）：

| dataset | 状态 |
|---|---|
| `ds_lh_002` Sortation Center Capacity | 规则 + 签核都启用且都通过：`Passed` + `Approved` |
| `ds_lh_005` Linehaul Trip Schedule | 只有签核在跑（规则 1 条但未启用）：last approver 是你，Approve 后 `In progress → Passed` |
| `ds_lh_007` Route Cost Master | 规则失败 + 签核超 SLA：`Failed` + `TKT-2044`，可 Review errors / Remind / Reassign |
| `ds_lh_010` Driver Availability | 没有规则、没有签核：Validate tab 显示两段空状态，可按需加规则或派签核 |

其余 dataset 按启用的机制组合。全部是假数据、无后端，刷新页面回到初始状态。

## Dataset 注册与管理

- `+ → New dataset` 只填：名称、**Type**（`HIVE` / `API` / `.csv` / `Google Sheet`）、更新频率、Owner PIC、源连接 URL、描述。**校验方式和 Consumed by 不在创建时选**，前者进 dataset 详情再设，后者由接入的模块决定（新 dataset 在表里显示 `—`）。
- **HIVE / API 的 Update frequency 只读**（由上游表/接口的调度决定，创建和 Config 里都不可改）；`.csv` / `Google Sheet` 可自己设。
- 源连接旁边的 `instructions` 打开「How to register a dataset」，按类型给出写法（HIVE 表路径、API endpoint、S3/文件路径、Sheet 共享链接）。
- 创建后立刻出现在 Data Gov，状态是 **`Initializing`**（蓝色呼吸点）：后台做首次同步 / 探查。演示里约 6 秒后：
  - 源连接可读 → `Online`：同时自动 profiling 出字段 schema（Overview 的 Field Schema 此时出现），开始按频率刷新，校验和 ticketing 从这时才生效；
  - 源不可读（比如创建时没填源连接）→ `Offline`（没有可用版本），并自动建一张 ticket 派给 dataset PIC。
- **Overview 只读**：Metadata 只读；**Field Schema 也由系统生成、不可手工编辑**——字段由首次同步自动 profiling 出来（`Auto-profiled`），保证字段名和数据内容一致。其他元数据编辑统一在 `Config` tab：名称、Type、源连接、Owner PIC、更新频率、Freshness SLA、版本、retention、敏感度，每次改动写进 Change Log。
- Overview 的 `Source Connection` 带外链，点击在 source 系统里打开（demo 里是示意 URL，没有真实连接）。

### Update Frequency 和 Freshness SLA 的区别

- **Update Frequency** = 这个数据源**多久刷新一次**（ingestion cadence），决定同步任务怎么排。例：`Hourly`。
- **Freshness SLA** = 数据**最多能晚多久**还不算事故（允许的延迟上限 + 优先级），超了 Data Gov 就把 dataset 标成延迟 / Offline 并建 ticket。例：`P1 · 1h` 意味着每小时刷一次、晚于 1h 就报警。
- 两者配对使用：`Every 5 min + P1 · 5min`、`Daily + P2 · 24h`；改频率通常要一起改 SLA。

## 数据状态机

Data Source Status（数据集可用性）和 Validation Status（这张数据能不能用）是两套独立状态：一个 dataset 可以 `Online` 但校验 `Failed`。

### Data Source Status

「版本」= 一次按 Update Frequency 的刷新/更新。状态按"这次更新成没成、数据源落后几个版本"来定，不再有 Bug 状态。

| 状态 | 含义 | 怎么进入 | 怎么离开 |
|---|---|---|---|
| `Initializing` | 刚注册，首次同步 / 探查中，还没有可用版本 | 新建 dataset | 同步成功 → `Online`；同步失败 → `Offline`（+ticket） |
| `Online` | 本次更新成功，对外提供当前版本 | 初始同步成功 / 从其他状态恢复 | 本次更新失败 → `Degraded`；数据源连续 2+ 个版本没更新 → `Offline` |
| `Degraded` | **本次数据更新失败，已启用上一版本的数据**，下游仍可用但是旧版本 | 刷新/同步/校验失败 | 下次更新成功 → `Online`；数据源连续 2+ 个版本没更新 → `Offline` |
| `Offline` | **数据源超过两个及以上版本没有更新**，只剩很旧的版本 | 连续 2+ 个版本未更新（或首次同步失败、无可用版本） | 数据源恢复更新 → `Online`（可先 `Retry sync` → `Initializing`） |

### Validation Status

| 方式 | 状态流 |
|---|---|
| `By calculation`（规则计算） | `Not configured` → `Running` → `Passed` / `Failed`；`Failed` 会建 ticket，修复后重跑回到 `Running → Passed` |
| `By human approval`（人工审批） | `Not configured` → `In progress` → `Approved` / `Rejected`；`In progress` 超 SLA 自动建 ticket（状态仍是 `In progress`，等人签）；任一 approver Reject → `Rejected` + 修复 ticket；全部签完 → `Approved`（完成） |

页面上：Data Gov 表 `Status` 列看数据集可用性（`Initializing` 带呼吸点），`Validation` 列看校验方式 + 结果；dataset 详情顶部是当前数据集状态，`Initializing` 时会有蓝色提示条并禁用 `Run Validation`。 详情 `Overview` 的 **Lifecycle** 卡片把两套状态机直接画出来（当前状态高亮），方便对着 demo 讲状态流转。

### Ticket Status

`Open` → `In Progress` → `Validating` → `Resolved` → `Closed`

- `Open`：由校验引擎 / 签核 SLA 监控 / 首次同步失败自动创建，自动指派给 dataset PIC；
- `In Progress`：owner 点 `Start → In Progress`；
- `Validating`：owner 填 resolution note 后点 `Mark Resolved → Validate`，系统重跑校验（demo 里约 2.5s 自动通过）；
- `Resolved`：确认修复；签核类 ticket 在所有 approver 签完后也会自动变成 `Resolved`；
- `Closed`：手动关闭。

Data Gov 左侧 `Tickets` 列表点任意一条即打开右侧明细抽屉：Basic Info、签核信息（如果是签核类 ticket）、Status Flow + 操作按钮、Timeline、Comments；抽屉里的 `Open dataset →` 可以跳到对应 dataset。

## Ticket 出现之后：在平台上怎么修数据

以前 ticket 只能看、跳转，现在每条 ticket 的抽屉里都有一块 **How to fix**，按 ticket 类型给步骤和可点的操作；dataset 详情里也有对应入口。修完还能闭环：校验通过后 ticket 自动 `Resolved`。

| ticket 类型 | 平台里的操作 |
|---|---|
| 校验失败（规则计算） | `Review error rows` 打开**错误行编辑器**：列出失败规则标记的行，直接改值 → `Save fixes & re-run validation` → 规则通过、dataset validation 变 `Passed`、相关 ticket 自动 `Resolved`（整表规则如 row count / freshness 不支持逐行改，改为 `Open source` + 重跑） |
| 同步失败 / 数据延迟 | `Open Config` 检查源连接 → `Retry sync`：dataset 回到 `Initializing`，4s 后加载成功变 `Online`，sync ticket 自动 `Resolved`；源仍不可达则回 `Degraded`（没有历史版本时回 `Offline`）并记时间线 |
| 签核超时 | 走签核区块：`Remind` 催办、`Reassign approvers` 改派、`Open approval` 进签核详情 |
| 任意 ticket | 抽屉里 `Open dataset →` 跳到 dataset，可在 `Config` 改源连接 / 频率 / SLA，在 `Validation` tab 直接 `Review error rows` 或 `Run validation` |

dataset 详情还提供：`Retry sync`（`Offline` / `Degraded` 时出现在头部）、`Validation` tab 的红色失败 banner 直接进错误行编辑器。字段 schema 不可手改，由同步自动 profiling（新建 dataset 会先 `Initializing`，首次同步成功后在 Overview 出现字段列表）。

demo 边界：改数据、重跑校验、重试同步都是前端模拟（写入本地状态），真实产品需要 connector 写回源库 / Sheet 的接口；`Open source` 是示意外链。

## 本地打开

直接双击 `index.html` 即可（零依赖、无构建、不联网）。想用 http 预览：

```bash
python3 -m http.server 8000
# http://localhost:8000/
```

## 导出单文件（部署 / 分享用）

要发给别人、或者扔到任意静态托管上，打成一个 HTML（所有模块页、图片都内联，约 4.9 MB）：

```bash
node tools/build-standalone.mjs                  # -> dist/middle-mile-demo.html
node tools/build-standalone.mjs --out /tmp/x.html
```

生成的文件双击就能开，不需要任何同目录文件，也可以直接当作附件发出去。改了 `index.html` 或 `modules/` 之后重新跑一次即可；`dist/` 不进 git。

## 把你的模块设计并进来

每个模块 **一个自包含 HTML 文件**，你不用改 `index.html`，不会和别人冲突。

1. 复制 `modules/lh-planner.html` 成 `modules/<your-module>.html`（或直接改你负责的那个文件）。
   - 页面只画内容区：没有 sidebar / 顶栏（外壳由 `index.html` 提供）。
   - CSS / JS 内联，不要引外部 CDN、字体、图片（demo 要能离线打开）。
   - 文案统一英文。
2. 确认 `modules/registry.js` 里有你的映射（只有你负责的行需要改）：
   ```js
   window.MODULE_PAGES = {
     'lh-planner':  'modules/lh-planner.html',
     'network-opt': 'modules/network-opt.html',
     'simulation':  'modules/simulation.html'
   };
   ```
3. 本地打开 `index.html` 点你的模块看一下，然后开 PR。合并到 `main` 后 Pages 自动更新。

页面骨架里写了 `<!-- HOW THIS FILE WORKS -->` 注释和一套设计 token（品牌色、灰阶、间距），照着用即可。

## 设计规范

- 品牌色 `#EE4D2D`，文本 `#303844`，次要文本 `#7E8692`，边框 `#E2E6EC`，画布 `#F5F6F9`，卡片白底 + 4px 圆角 + 1px 边框。
- 语义色：成功 `#1CC461` / 失败 `#F32345` / 警告 `#FFB014` / 信息 `#3274F7` / 信息2 `#FF831D`。
- 字体：Roboto + 系统字体栈；字号：页面标题 20/600，卡片标题 13.5/600，正文 12.5，辅助 11。
- 版式参考 Data Gov 页：顶部 KPI 卡片带 → 下方「左列表 / 右明细」两栏。LH Copilot 页可参考 KPI 三卡 + 图表 + 列表的结构。

## 团队用的 skill（ID MM Opt Design）

仓库里带了一份给团队 agent 用的 skill：`skill/id-mm-opt-design/`。

装法（一次性）：

```bash
mkdir -p ~/.claude/skills && cp -r skill/id-mm-opt-design ~/.claude/skills/
# DSH: cp -r skill/id-mm-opt-design ~/.dsh/skills/
```

然后在对话里说「用 id-mm-opt-design skill，我是 <模块> owner，把 modules/<文件>.html 改成 <页面描述>」，
它就会按 skill 的流程走：拉代码 → 只改自己的文件 → 套 token → 本地自测 → 提 PR。
用法示例见 `skill/id-mm-opt-design/SAMPLE-PROMPT.md`（主场景就是把一个已有的交互 demo 并进 `lh-planner` 模块），
已有的 demo 怎么搬见 `skill/id-mm-opt-design/references/embed-existing-demo.md`，合并原则见 `skill/id-mm-opt-design/references/merge-principles.md`。

## 团队协作

仓库是 public，所以：

- **只想看**：直接打开上面的在线地址，不需要账号。
- **想改自己负责的模块**：fork 仓库 → 改 `modules/<你的模块>.html`（必要时在 `modules/registry.js` 加一行）→ 提 PR；或者让 owner 把你加成 collaborator，直接推分支。
- 改之前先 `git pull`，`modules/` 下每个文件都是独立所有人的，冲突面只有 `registry.js` 那一行。

## 部署

Pages 走分支发布，已经开好：

```
Settings → Pages → Build and deployment → Source: Deploy from a branch → main / (root)
```

push 到 `main` 后 GitHub 会自动重建，1 分钟左右生效。改完本地自测（双击 `index.html`）再推。
