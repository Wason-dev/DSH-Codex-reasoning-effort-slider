# DSH Codex Reasoning Effort Slider

在 DeepSeek Harness（DSH）桌面版的输入栏里，用 Codex 风格的滑块切换模型和推理强度。

[下载 Persistent 版 ZIP](https://github.com/Wason-dev/DSH-Codex-reasoning-effort-slider/archive/refs/heads/feat/persistent-auto-continue.zip) · [查看开发分支](https://github.com/Wason-dev/DSH-Codex-reasoning-effort-slider/tree/feat/persistent-auto-continue)

## 选哪个版本？

| 版本 | ∞ 的作用 | 适合的场景 |
| --- | --- | --- |
| [基础版（main）](https://github.com/Wason-dev/DSH-Codex-reasoning-effort-slider/archive/refs/heads/main.zip) | 在当前会话和模型下使用最高推理档位，不会自动创建目标。 | 只想调节推理强度和切换模型。 |
| [Persistent 开发版](https://github.com/Wason-dev/DSH-Codex-reasoning-effort-slider/tree/feat/persistent-auto-continue) | 全局记住开关，由模型判断是否创建 DSH 原生目标（Goal）并自动续做。 | 希望模型能接着执行、检查结果，或在输出时预设下一轮的档位。 |

直接下载默认分支会得到基础版。Persistent 开发版的兼容性声明包含 DSH `0.4.0-alpha.1`，基础版未声明支持该版本。

## Persistent 开发版预览

| 拖到 ∞，按住约 1 秒 | 模型输出时直接点击 ∞ |
| :---: | :---: |
| ![深色模式下从 High 拖过 Ultra，长按启用 Persistent，再选回 High](https://raw.githubusercontent.com/Wason-dev/DSH-Codex-reasoning-effort-slider/d048d38872d461332fa8c95feb99eb35a36743da/gif/Deepseek%20Harness.gif) | ![浅色模式下点击无穷按钮，显示「Persistent 将在下一轮启用」，再次点击退出](https://raw.githubusercontent.com/Wason-dev/DSH-Codex-reasoning-effort-slider/d048d38872d461332fa8c95feb99eb35a36743da/gif/Persistent-Next-Turn.gif) |

动图使用开发版插件和模拟会话录制。拖到最右侧后提前松手会取消启用，也可以直接点击 ∞。模型输出时切换 Persistent，当前回复会继续生成，新设置从下一轮生效。

### 开启后会发生什么？

在支持 `max` 的模型上，Persistent 会使用最高推理强度。主会话没有未完成的 Goal 时，插件会让当前模型结合新请求和最近的对话，判断是否需要继续执行。

说「先给我一份修复方案」通常只会得到方案。看完方案回复「做」，模型可以结合上文判断是否需要创建 Goal。需要多步执行和验收的任务最多自动续做 **12 轮**。

每次判断会多发一次模型请求，可能增加等待时间和用量。判断失败时，原请求仍会执行。关闭 Persistent 只暂停插件创建的活动 Goal，手动创建的目标会保留。

## 安装方法

1. 按需下载 [基础版 ZIP](https://github.com/Wason-dev/DSH-Codex-reasoning-effort-slider/archive/refs/heads/main.zip) 或 [Persistent 版 ZIP](https://github.com/Wason-dev/DSH-Codex-reasoning-effort-slider/archive/refs/heads/feat/persistent-auto-continue.zip) 并解压。将含有 `package.json` 和 `client.js` 的插件文件夹放到固定位置。Persistent 开发版还包含 `persistent-decision.js`。
2. 在 DSH 桌面版打开「插件」→「添加插件」，粘贴插件文件夹的完整路径。请勿选择 ZIP 或单个文件。
3. 确认来源可信后，点击「安装」→「立即启用」。如有重启提示，按提示重启 DSH。
4. 点击会话输入栏下方的模型名，打开滑块。支持 `max` 的模型才会显示 ∞。

## 常用操作

- **推理强度**　拖动滑块调整档位。Ultra 对应 DeepSeek 的 `max`。
- **切换和重置**　点击弹窗里的模型名切换模型，点击右上角的重置图标恢复当前模型的默认档位。
- **智能体团队**　会话支持时，左上角的小闪电可以开关团队协作。开启后可能增加用量。请等当前回复结束后再切换，关闭时需再次点击确认。

本地链接安装后请保留插件目录。更新同一版本时，替换原目录中的文件并重启 DSH。切换版本时，可在「插件」页面卸载旧版，再添加所选版本。

本项目基于 [bakabaicai 的原版滑块](https://github.com/bakabaicai/DSH-Codex-reasoning-effort-slider) 开发，采用 [MIT 许可](LICENSE)。[查看 Codex 桌面版参考动图](gif/Codex.gif)
