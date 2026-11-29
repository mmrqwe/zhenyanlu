# 毛主席语录抽卡

一个纯前端静态网页项目，以「典藏黑金 × 暗朱砂」视觉与 3D 烫金抽卡仪式浏览毛泽东语录，提供 7 国语言界面、语录释义、典藏图鉴与高清海报导出。

## 功能

- **多种抽卡模式**：单抽启封、五连盛览（桌面端扇形展开 / 移动端横向画廊）、今日一签（每日固定箴言）
- **3D 质感与光效**：4 层 3D 倾角金属扫光、Canvas 2D 高分屏星火余烬与金箔爆发、Web Audio 合成音效（支持静音）
- **卡片品级体系**：自动识别诗词典藏（17 首）、经典原文（50 条）与主题摘述（133 条），匹配对应边框与年份徽章
- **本地典藏图鉴与可回看历史**：`localStorage` 持久记录已解锁语录、支持品级筛选与关键词搜索，历史记录可点击直达释义
- **分享与导出**：一键复制语录与出处、纯前端 Canvas 生成并导出 `1080×1620` 高清典藏卡 PNG
- **7 种语言动态按需加载**：简体中文、繁體中文、English、日本語、한국어、Français、Deutsch
- **零构建纯静态部署**：原生 HTML5 + CSS3 + ES Modules，无任何构建依赖

## 本地运行

开发时可直接使用任意静态服务器运行源目录：

```bash
python3 -m http.server 8000
```

启动后访问 `http://localhost:8000`。

## 同步 `dist/` 与部署

仓库保留 `dist/` 作为 Cloudflare Pages 等托管平台的静态资源目录（对应 `wrangler.jsonc`）：

```bash
node scripts/sync-dist.mjs
```

说明：
- 页面入口为根目录 `index.html`，发布目录需包含 `index.html`、`bg.jpg`、`favicon.svg`、`css/`、`js/`。
- `scripts/sync-dist.mjs` 会完整重建 `dist/`，确保不会残留过期的 `.br` / `.gz` 预压缩文件。

## 项目结构

```text
.
├─ favicon.svg
├─ index.html
├─ bg.jpg
├─ wrangler.jsonc
├─ css
│  ├─ tokens.css
│  ├─ base.css
│  ├─ cards.css
│  └─ modals.css
├─ scripts
│  └─ sync-dist.mjs
├─ js
│  ├─ app.js
│  ├─ data
│  │  ├─ quote-meta.js
│  │  ├─ quotes.js
│  │  └─ quotes/locales/*.js
│  ├─ i18n
│  │  ├─ index.js
│  │  └─ locales/*.js
│  └─ modules
│     ├─ archive.js
│     ├─ canvas-fx.js
│     ├─ card-tilt.js
│     ├─ card-view.js
│     ├─ poster.js
│     ├─ sound.js
│     └─ storage.js
└─ dist
```
