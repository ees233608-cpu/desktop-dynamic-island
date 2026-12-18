# 桌面灵动岛 · Desktop Dynamic Island

> 一款仿 iPhone 灵动岛打造的 Windows 桌面交互效率小组件：极简悬浮胶囊 + 高频办公效率工具。全中文、免管理员权限、支持 Windows 10 / 11（64 位）。

作者：路人甲　·　版本：2.0.0　·　许可证：[MIT](LICENSE)

---

## 功能亮点

- **悬浮胶囊**：置顶于任务栏之上，悬停展开、拖动磁吸、上下自适应展开；支持图钉固定、锁定穿透、托盘右键菜单。
- **六大面板**（可自定义顺序 / 显隐）：待办任务与打卡、媒体与控制、专注与文件中转站、工具中心、行情看板、快捷工具箱。
- **任务管理**：单条 / 批量 / 文档（xlsx、csv、txt、md）导入，分类、状态、每日循环、定时提醒、打卡热力图。
- **系统级联动**：截图时自动避让、全屏自动隐藏、音量亮度调节、Wi-Fi 与硬件信息、开机自启、护眼提醒、极端天气与早安语音播报。
- **胶囊声音播报**：中文 / 英文 Edge-TTS 播报音色可切换，通知声音跟随中文播报音色。
- **个性化**：深夜 / 极黑 / 亮白三套主题，胶囊位置、尺寸、圆角、翻页方式均可调。
- **数据本地化**：所有数据存于软件目录 `data/`、`shelf/`、`videos/`，不上传云端；支持导出备份 / 迁移导入 / 时光机快照恢复。

完整功能与操作说明见 [使用说明.md](使用说明.md)。

---

## 获取可执行文件

不想自己编译可直接使用分发版（在仓库 **Releases** 页下载）：

| 形态 | 说明 |
| :--- | :--- |
| 安装程序（Releases 页下载） | 全中文安装向导，自动创建快捷方式，支持一键卸载 |
| 绿色免安装版 | 整个文件夹拷到任意 Windows 电脑，双击 `桌面灵动岛.exe` 即可 |

> 安装为「全新安装」，会清空目标目录里的个人数据。想保留数据请先导出备份。

---

## 从源码运行

环境要求：Node.js 18+、npm、Windows 10 / 11（64 位）。

```bash
# 1. 安装依赖
npm install

# 2. 启动开发模式
npm start
```

语音播报依赖 Python 的 `edge-tts`，如需使用中文 / 英文播报请安装：

```bash
pip install edge-tts
```

> 本机需能访问微软 Edge TTS 服务；不可用时会自动回退到系统离线语音。

---

## 打包为安装包

```bash
npm run dist
```

产物在 `dist/` 目录（NSIS x64 安装包）。图标位于 `assets/island-app-v3.ico`。

---

## 目录结构

```
main.js                 主进程：窗口、托盘、IPC、剪贴板监听、定时任务
preload.js              渲染进程 API 桥接
preload-tray.js / -video.js   托盘 / 视频窗口预加载
renderer/               界面与交互（app.js / v2-features.js / v3-features.js 等）
helpers/                外部脚本：PowerShell 工具、Edge-TTS worker
src/                    公共工具模块
assets/                 图标与图片资源
使用说明.md             完整中文使用说明
```

> **注意**：`helpers/` 下的脚本在打包为 asar 后会被解包到用户目录再交给外部进程执行（见 `main.js` 的 `resolveExternalScript`）。修改主进程时请保持这一机制。

---

## AI 服务配置（可选）

在「设置 → AI」中填写接口地址、API Key 与模型即可启用 AI 功能（默认 DeepSeek）。**API Key 仅保存在本机 `data.json`，不会写入仓库，也不会随分发版传播。**

---

## 许可

[MIT](LICENSE) © 2026 路人甲

> `LICENSE` 为本项目许可证；`LICENSES.chromium.html`（分发版附带）是 Electron / Chromium 的第三方版权声明，二者不同。
