# next-vpms

基于 **Next.js** 的宠物医院管理系统（VPMS，Veterinary Practice Management System）Web 应用：档案与宠物管理、挂号分诊、电子病历与处方、收银结算、基础库存，以及员工与基础数据后台配置。产品范围与验收要点见仓库内 [`mvp-doc.md`](./mvp-doc.md)。

## 技术栈

- **框架**：Next.js 16、React 19、TypeScript
- **UI**：Ant Design 6（`@ant-design/nextjs-registry`）
- **数据**：PostgreSQL、[Drizzle ORM](https://orm.drizzle.team/)
- **认证**：Cookie 会话 + JWT（`jose`），密码哈希 `bcryptjs`

## 环境要求

- Node.js（建议与当前 lockfile 匹配的 LTS 版本）
- PostgreSQL 数据库实例

## 快速开始

### 1. 安装依赖

```bash
npm install
```

### 2. 环境变量

复制示例文件并填写：

```bash
cp .env.example .env
```

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 连接串，例如 `postgresql://用户:密码@localhost:5432/数据库名` |
| `AUTH_SECRET` | JWT 签名密钥；**生产环境必填**。可用 `openssl rand -base64 32` 生成。开发环境可留空（使用内置弱密钥，仅本地调试） |

### 3. 数据库迁移与种子数据

在配置好 `DATABASE_URL` 后：

```bash
# 应用 Drizzle 迁移（推荐用于可追溯的 schema 变更）
npm run db:migrate
```

若数据库最初由 `drizzle-kit push` 等方式创建，导致迁移表为空、再次 `migrate` 会与首条迁移冲突，可先登记基线再迁移后续版本：

```bash
npm run db:baseline
npm run db:migrate
```

仅本地快速对齐 schema（不依赖迁移历史）时可用：

```bash
npm run db:push
```

创建默认院长账号（默认邮箱 `admin@vpms.local`、密码 `admin123`，可按需传参）：

```bash
npm run db:seed
# 或：node scripts/seed-staff.mjs you@example.com yourpassword
```

可选：病历模板、药品、服务项目等种子脚本见 `package.json` 中的 `db:seed:*` 命令。

### 4. 启动开发服务器

```bash
npm run dev
```

在浏览器中打开终端提示的本地地址（通常为 `http://localhost:3000`）。未登录请求会被中间件重定向到 `/login`；`/admin` 路径仅 `admin` 角色可访问。

## 常用脚本

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | 开发模式 |
| `npm run build` | 生产构建 |
| `npm run start` | 启动生产服务（需先 `build`） |
| `npm run lint` | ESLint 检查 |
| `npm run db:generate` | 根据 `src/db/schema.ts` 生成迁移 SQL |
| `npm run db:migrate` | 执行迁移 |
| `npm run db:push` | 将 schema 推送到数据库（无迁移文件场景） |
| `npm run db:studio` | 打开 Drizzle Studio 浏览数据 |
| `npm run db:baseline` | 为首条迁移登记已执行（见脚本内注释） |
| `npm run db:seed` | 创建/更新院长账号 |

## 目录结构（摘要）

- `src/app/` — App Router 页面与布局（含受保护路由、`/login`、`/admin` 等）
- `src/components/` — React 组件
- `src/actions/` — Server Actions（业务写入与查询编排）
- `src/db/` — Drizzle schema 与数据库入口
- `src/lib/` — 认证、报表、计费、库存等工具模块
- `drizzle/` — 迁移 SQL 与 meta
- `scripts/` — 种子与 Drizzle 辅助脚本

## 许可证

本项目在 `package.json` 中标记为 `private`，未附带公共开源许可证；如需对外分发请自行补充许可与合规说明。
