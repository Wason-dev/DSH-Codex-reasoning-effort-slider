# DSH Codex Reasoning Effort Slider

在 DeepSeek Harness（DSH）桌面版的输入栏里切换模型、调节推理强度，或打开 **Persistent**，让模型判断哪些任务需要继续执行。

[下载 Persistent 版 ZIP](https://github.com/Wason-dev/DSH-Codex-reasoning-effort-slider/archive/refs/heads/feat/persistent-auto-continue.zip) · [安装方法](#安装方法) · [查看原项目](https://github.com/bakabaicai/DSH-Codex-reasoning-effort-slider)

## 两种方式开启 Persistent

| 拖到 ∞，按住约 1 秒 | 模型输出时直接点击 ∞ |
| :---: | :---: |
| ![深色模式下从 High 拖过 Ultra，长按启用 Persistent，再选回 High](gif/Deepseek%20Harness.gif) | ![浅色模式下点击无穷按钮，显示「Persistent 将在下一轮启用」，再次点击退出](gif/Persistent-Next-Turn.gif) |

上图用插件的实际界面和模拟会话录制。左图展示长按进度、旋钮合并和粒子流动，右图展示如何在保留当前回复的同时，为下一轮开启 Persistent。

## 安装方法

1. 下载并解压上方的 **Persistent 版 ZIP**。将含有 `package.json`、`client.js` 和 `persistent-decision.js` 的文件夹放到固定位置。
2. 在 DSH 桌面版打开「插件」→「添加插件」，粘贴这个文件夹的完整路径。请勿选择 ZIP 或单个文件。
3. 确认来源可信后，点击「安装」→「立即启用」。如有重启提示，按提示重启 DSH。
4. 点击输入栏下方的模型名。选择支持 `max` 的模型后，滑块右侧会出现 **∞**。

本分支的 [兼容性声明](package.json) 包含 DSH `0.4.0-alpha.1`。本地链接安装还会受桌面版兼容清单影响。若安装时提示版本不兼容，请先核对 DSH 版本和下载的分支。

## 滑块怎么用

| 操作 | 效果 |
| --- | --- |
| 拖动滑块 | 预览档位，松手选中。按模型支持情况显示 Off、Low、High 和 Ultra。 |
| 选择 Ultra | DeepSeek 使用 `max` 推理强度。只想拉满推理时，选这一档即可。 |
| 点击 ∞ 或拖到最右端长按 | 开启 Persistent。拖动时提前松手会取消启用。 |
| 再点 ∞ 或选择普通档位 | 退出 Persistent。想降低推理强度时，直接选 High 或更低的档位。 |
| 点击弹窗里的模型名或右上角的重置图标 | 模型名打开模型列表，重置图标恢复当前模型的默认档位。 |

模型正在输出时，调整推理档位或切换 Persistent 会在**下一轮**生效。当前回复会继续生成。

### Persistent 什么时候会自动续做？

插件会全局记住开关，在支持的模型上使用 `max`。主会话没有未完成的目标（Goal）时，插件会把你的新请求和最近的对话交给当前模型判断。判断时不调用工具，也没有最短字数要求。

- 「先给我一份修复方案」通常只会得到方案。
- 看完方案后回复「做」，模型可以结合上文判断你已同意执行。若任务需要多步操作和验收，插件会创建 DSH 原生 Goal，最多自动续做 **12 轮**。

**每次判断会多发一次模型请求**，可能增加等待时间和用量。判断超时、请求失败或返回格式无效时，原请求仍会执行，这一轮会跳过自动建 Goal。关闭 Persistent 只会暂停插件创建的活动 Goal，手动创建的 Goal 会保留。

<details>
<summary>查看判断记录</summary>

在会话事件里查找 `plugin:dsh-codex-reasoning-effort-slider/decision`。其中 `mode` 为 `ordinary` 表示按普通请求处理，`persistent` 表示创建了目标。出现 `fallback: classifier-unavailable` 表示这次判断未能完成。

</details>

### 小闪电控制什么？

左上角的小闪电控制 DSH 的**智能体团队**，仅在会话支持时显示。开启后，团队可以通过共享任务板协作，Ultra 和 Persistent 的粒子也会加速。团队协作可能增加用量。请等当前回复结束后再切换，关闭时需在 4 秒内再次点击确认。

## 更新与卸载

本地链接安装后请保留插件目录。更新时用同一分支的新文件替换目录中的旧文件，再彻底退出并重新打开 DSH。临时停用或卸载可在「插件」页面操作。

本项目基于 [bakabaicai 的原版滑块](https://github.com/bakabaicai/DSH-Codex-reasoning-effort-slider) 开发，采用 [MIT 许可](LICENSE)。[查看 Codex 桌面版参考动图](gif/Codex.gif)
