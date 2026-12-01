# 老年康复辅助平台（老人端）

面向康复期老年人的移动端 H5 网页：康复进度查看、每日任务打卡、求助留言、心理关怀、适老化字体设置。

- 架构设计详见：[老年康复辅助平台-老人端-轻量架构设计.md](./老年康复辅助平台-老人端-轻量架构设计.md)
- 团队分工与协作规范详见：[docs/团队分工与协作规范.md](./docs/团队分工与协作规范.md)

## 技术栈

| 端 | 技术 |
| --- | --- |
| 前端 | Vue 3 + Vite + Vue Router + axios + jQuery（局部交互） |
| 后端 | Node.js + Express + bcryptjs + jsonwebtoken + dayjs |
| 数据 | 本地 JSON 文件（`server/data/*.json`，Repository 层封装） |

## 目录结构

```
├─ client/   # 前端 Vue3 工程
├─ server/   # 后端 Express 工程
└─ docs/     # 分工与协作文档
```

## 快速启动

### 1. 后端（端口 3000）

```bash
cd server
npm install
copy .env.example .env   # Windows；macOS/Linux 用 cp
npm run start            # 或 npm run dev（nodemon 热重载）
```

### 2. 前端（端口 5173，局域网手机可访问）

```bash
cd client
npm install
npm run dev -- --host
```

浏览器访问 `http://localhost:5173`，手机访问终端提示的 Network 地址。

在手机浏览器或微信内置浏览器中访问前端显示的局域网地址，并点击紧急联系人或 120 按钮，可交由手机系统打开拨号界面；用户需在系统拨号界面确认呼叫。电脑浏览器通常没有拨号应用，不能用于验证实际通话。请先在“我的”中设置紧急联系人电话。

当前项目是 Vue 3 H5 网页，并非微信小程序。若要发布小程序，需迁移到支持小程序的框架（如 uni-app）、配置微信小程序 AppID，并在小程序端使用系统拨号 API；原 H5 的 `tel:` 链接不能替代这一步。

## 协作流程速查

1. 从 `dev` 拉出自己的功能分支：`git checkout -b feat/xxx`
2. 开发 → 提交（`feat/fix/docs: 说明`）→ push
3. 发 PR 到 `dev`，找 1 名队友 review 后合入
4. 每阶段集成的里程碑见分工文档第四节
