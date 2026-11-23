# arXiv 论文阅读模式 / arXiv paper reader

这是 DSH Web 的本地插件，不修改 DSH 源码或 Web 构建。选择新建会话时的 **arXiv 论文阅读模式**。左侧保留 DSH 原侧栏；论文阅读器位于中央，同一会话的原生聊天正文和输入框在右侧，原生会话头部保留在上方。可拖动阅读区和对话之间的分隔线，或用「收起对话」专注阅读。窄窗口中两区上下排列。切换论文标签不会切换会话。不要在已有会话上选这个预设；DSH 自己的预设选择器仍允许改变尚无消息的空白草稿。

- 输入 arXiv ID 或 `https://arxiv.org/abs/…`、`/html/…`、`/pdf/…`。插件只读取 canonical HTML；没有 HTML 时可以在原站打开 PDF，不解析 PDF。
- 选择一段文字，然后点 **引用到对话**。插件只将内容填到当前原生草稿，不发送。模型可用只读 `arxiv_paper` 查询本轮开始时打开的论文、阅读位置、目录、正文、公式和图注；首次开始推理后切换标签不会串页。尚不支持把页面截图作为模型输入。
- **翻译** 切换为纯译文，优先当前节，预翻下一节；**翻译整篇** 才翻剩余全文。原文和译文共用段落定位，保留公式、图和引用结构。译文只在工作区权限允许时落盘。卡住时点进度旁的 **重试未完成**，保留成功译文并重试本节；要丢弃所有旧译文，在阅读器的 **设置 → 清理译文缓存** 确认。后者会取消该工作区的旧翻译任务，清理已保存的译文并重置当前阅读器；只读模式只重置当前阅读器，不删文件。不会删除语音、口语稿或聊天记录。
- **朗读** → 点选起始段落，按 Esc 可取消。朗读当前视图，模型先生成口语稿，再调官方 DeepSeek TTS 接收 PCM 流。HTTP 音频流正常结束且采样对齐后封装为 WAV，供播放和缓存使用。播放器可跳段、暂停、跟随朗读、改倍速。首次播放若被浏览器拦截，点 **继续**。
- 通过阅读区 **设置** 调整翻译目标语言、两种模型与提示词、音色、预加载数量和语音缓存上限。留空模型使用当前会话模型；显式填写使用 `provider/model`。语音服务为 DeepSeek 官方 TTS，使用 DSH 凭据引用 `DEEPSEEK_API_KEY`（或 Host 环境变量），不会把密钥写入工作区或下发给浏览器。
- 译文、口语稿和音频保存到当前会话所属工作区的 `.dsh-arxiv-reader`，音频默认限制 512 MiB。清理语音缓存不影响译文或聊天。只读模式不写缓存。

先在此目录运行 `npm ci --ignore-scripts`，再通过 DSH 插件管理器添加此目录。DSH 会链接本地目录，不会替本地目录安装依赖。无需重建 Web 界面。源码测试：安装依赖后运行 `npm test`；测试使用模拟的 arXiv、模型与 TTS，并不消耗 API 额度。Windows 的 DSH 沙箱下，可用 `node --experimental-test-isolation=none --test test/*.test.js` 避免测试运行器创建子进程。

---

A local DSH Web plugin. Start a new session using **arXiv 论文阅读模式**. The paper reader occupies the center; the same session’s native transcript and composer remain mounted on the right. The original DSH header stays above both. Paper tabs do not change the active conversation. The reader accepts arXiv IDs and canonical arxiv.org paper links; PDF is an external fallback, not a reader input. Select article text to quote into the current draft without sending it. The preset adds a read-only paper tool and supports view-aware AI translation and text-to-speech. Audio is cached by workspace and synthesized with the official DeepSeek TTS service; no API key is sent to the browser.
