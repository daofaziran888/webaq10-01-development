# 技术通报编辑台

编辑内部技术通报，核对数据附表、附图索引与引用文献。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 技术通报 | `bulletin` | 技术通报 | 通报标题、技术领域、刊号 |
| 通报范围 | `scope` | 通报范围 | 分发对象、保密等级、刊号 |
| 附图索引 | `figure` | 附图索引 | 附图编号、图题文字、刊号 |
| 公式编排 | `formula` | 公式编排 | 公式编号、公式类型、刊号 |
| 数据附表 | `table_data` | 数据附表 | 附表编号、数据来源、刊号 |
| 引用文献 | `ref_list` | 引用文献 | 文献编号、作者信息、刊号 |
| 术语对照 | `term_dict` | 术语对照 | 中文术语、英文术语、刊号 |
| 修订记录 | `revision` | 修订记录 | 修订版本、修改说明、刊号 |
| 签审流程 | `approval` | 签审流程 | 签审环节、签审人员、刊号 |
| 发布日志 | `publish_log` | 发布日志 | 发布渠道、发布日期、刊号 |
| 读者反馈 | `feedback` | 读者反馈 | 反馈编号、反馈摘要、刊号 |
| 正误记录 | `errata` | 正误记录 | 正误编号、更正文案、刊号 |
| 按期编排 | `periodical` | 按期编排 | 期号、计划日期、刊号 |
| 模板管理 | `template` | 模板管理 | 模板名称、适用类型、刊号 |
| 翻译对照 | `translation` | 翻译对照 | 原文段落、译文段落、刊号 |
| 示意图表 | `diagram` | 示意图表 | 图表编号、图表类型、刊号 |
| 体例规范 | `style_guide` | 体例规范 | 规范条目、适用范围、刊号 |
| 编务轮换 | `shift_log` | 编务轮换 | 轮换时段、接班编辑、刊号 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `techbulletin-desk:entries` 这一项，或调用 `resetModule(模块)`。

## 校样交阅与刊发档案

工作台的出刊校样可以按刊号登记栏目，已有校样提供可操作的巡检示例。校样的送签版本独立保存在签审与交阅页，经签审后可发放或收回。读者查验列出本浏览器可供读者查看的对外发放件，可以下载纯文本或提交栏目意见。站点仍使用本地示例和浏览器存储。

需要同时制作静态发布件和内部定位资料时，在已安装依赖的项目根目录执行以下命令。

```bash
node frontend/scripts/edition-release.mjs assemble /tmp/techbulletin-editions t2026-012
node frontend/scripts/edition-release.mjs inspect /tmp/techbulletin-editions t2026-012
```

实际静态站点只从相应批号的 `public/` 目录部署。内部 `diagnostics/` 用于值班定位，保留在同批档案的非公开目录。`locate` 支持从当前批次按生成文件的叶名称和 1 起算的行列读取源码位置。
