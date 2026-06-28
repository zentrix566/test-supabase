# test-supabase

一个基于 Supabase 的全栈示例，含一个**通用数据库管理后台**：

- **后端**：[`@supabase/server`](https://github.com/supabase/server)，负责鉴权、客户端创建与上下文注入，secret key 只留在服务端。
- **前端**：Vue 3 + Vite，左侧自动列出数据库里的所有表，点表即可查看数据并增 / 删 / 改。

架构：`Vue (浏览器) → 后端 /api → @supabase/server（secret key）→ Supabase 数据库`。前端不接触任何密钥。

## 主要功能

- **数据库管理后台**：自动探测 public schema 下所有表的列、类型与主键，无需为每张表写死字段
  - 左侧表列表，右侧分页数据表格
  - 行级「编辑 / 删除」、顶部「+ 新增」，表单按字段类型（数字 / 布尔 / 文本 / JSON）渲染
  - 有主键的表才支持改 / 删；无主键（如视图）只读
- **连接状态**：顶部实时显示是否已连上 Supabase
- 后端 `withSupabase` 处理器，自动完成鉴权；两类客户端：
  - `ctx.supabase`：受 **RLS** 约束，按用户权限访问
  - `ctx.supabaseAdmin`：**绕过 RLS** 的管理员客户端
- 支持四种鉴权模式：`user` / `publishable` / `secret` / `none`

## 后端接口

| 方法 & 路径 | 说明 |
|---|---|
| `GET /api/health` | 连接测试，返回连接状态与行数 |
| `GET /api/tables` | 列出所有表及其列、主键（运行时探测） |
| `GET /api/rows?table=X&limit=&offset=` | 分页读取某表数据，返回数据 + 总数 |
| `POST /api/rows?table=X` | 新增一行，body 为字段对象 |
| `PATCH /api/rows?table=X` | 按主键更新，body：`{ pk, values }` |
| `DELETE /api/rows?table=X` | 按主键删除，body：`{ pk }` |

> `table` 参数必须是探测到的真实表名（白名单校验），否则拒绝。

## 安全提示

当前管理后台接口为 **免登录**（`auth: "none"`）并使用 `ctx.supabaseAdmin` **绕过 RLS**，仅适合**本地开发 / 测试**。

> ⚠️ **切勿把后端直接部署到公网**，否则任何人都能读写你的数据库。若要上线，请改用 `auth: "user"` 并依赖 RLS（见下方「鉴权模式」）。

## 环境变量

从 Supabase Dashboard 的 **Connect** 对话框复制真实值，填入根目录 `.env`（该文件不会提交）。键名见 `.env.example`：

| 变量 | 说明 |
|---|---|
| `SUPABASE_URL` | 项目地址 |
| `SUPABASE_PUBLISHABLE_KEY` | 可发布密钥，受 RLS 约束 |
| `SUPABASE_SECRET_KEY` | 秘密密钥，绕过 RLS，**切勿提交、切勿下发前端** |
| `SUPABASE_JWKS_URL` | 用于校验用户 JWT 的 JWKS 地址 |
| `PORT` | 后端本地端口，默认 8000 |

> 前端不需要任何 Supabase 密钥；它只通过 `/api` 调用后端。
> 部署到 Supabase Edge Functions 时，上述环境变量会被自动注入。

## 运行

需要 Node 18+。

### 一条命令同时启动前后端（推荐）

在项目根目录安装依赖（会自动一并安装 `web` 的依赖）：

```bash
npm install
```

把 `.env.example` 复制为 `.env` 并填入真实配置：

```bash
cp .env.example .env
```

同时启动后端（http://localhost:8000）和前端（http://localhost:5173）：

```bash
npm run dev
```

打开浏览器访问 http://localhost:5173 ，左侧选表即可增删改查。

### 分开启动（按需）

后端单独启动：

```bash
npm run dev:server
```

前端单独启动：

```bash
npm run dev:web
```

## 常用命令

同时启动前后端（根目录）：

```bash
npm run dev
```

只启动后端 / 只启动前端（根目录）：

```bash
npm run dev:server
npm run dev:web
```

前端 —— 构建生产产物（`web` 目录）：

```bash
npm run build
```

后端 —— 直接验证接口（需先启动后端）：

```bash
curl "http://localhost:8000/api/tables"
curl "http://localhost:8000/api/rows?table=products&limit=5"
```

## 目录结构

```
.
├── src/
│   ├── index.js     # 路由：/api/health、/api/tables、/api/rows（增删改查）
│   ├── schema.js    # 探测 PostgREST OpenAPI，得到表/列/主键（带缓存）
│   └── server.js    # 本地 Node 开发服务器适配
├── web/             # Vue 3 + Vite 前端
│   ├── src/
│   │   ├── App.vue              # 后台布局 + 连接状态
│   │   ├── components/
│   │   │   ├── TableList.vue    # 左侧表列表
│   │   │   ├── DataGrid.vue     # 数据表格 + 分页 + 增删改入口
│   │   │   └── RowEditor.vue    # 新增/编辑弹层（按字段类型渲染）
│   │   └── lib/
│   │       ├── api.js           # 后端接口封装
│   │       └── fields.js        # 字段类型转换与单元格格式化
│   └── vite.config.js           # 开发代理 /api -> localhost:8000
├── supabase/
│   └── config.toml  # Edge Functions 配置（非 user 模式需 verify_jwt = false）
├── .env.example     # 后端环境变量模板
└── package.json     # 后端 + 一键启动脚本
```

## 鉴权模式

`withSupabase({ auth })` 支持四种模式：`user`（校验用户 JWT，走 RLS）、`publishable`、`secret`、`none`。
对于使用 `user` 以外模式的 Edge Functions，必须在 `supabase/config.toml` 中把该函数的 `verify_jwt` 设为 `false`，把鉴权交给 `withSupabase` 自行完成。

## 作者

zentrix566

## 许可证

[MIT](./LICENSE)
