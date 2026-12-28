# arXiv 论文阅读模式 / arXiv paper reader

**DSH Web 版本要求 / Required DSH Web version:** `^0.4.0-rc.1`（插件 / Reader `0.2.0`）

**保留 DSH 0.3 版 / DSH 0.3 compatibility:** Git 标签 `dsh-0.3` 对应插件 `0.1.0`（`^0.3.0-alpha.1`）。建议从本仓库另建工作树，这样当前链接给 0.4 的目录不会被改动：

```sh
git worktree add --detach ../dsh-arxiv-reader-0.3 dsh-0.3
npm --prefix ../dsh-arxiv-reader-0.3 ci --ignore-scripts
```

在 DSH 0.3 的独立配置中链接该副本。若只用一个目录，先提交或暂存好本地修改，停止使用该目录的 DSH，再用 `git switch --detach dsh-0.3` 切到旧版，`git switch main` 返回主分支。标签只切换插件代码，**不能回滚 DSH 数据**：0.3 可能无法读取 0.4 已迁移的工作区、定时任务和会话日志。请使用独立的 `DSH_HOME` 或升级前的备份。

For DSH 0.3, link the separate worktree above in a 0.3 installation with its own `DSH_HOME`. The tag restores plugin code only, not DSH storage or session history.

这是 DSH Web 的本地插件，不修改 DSH 源码或 Web 构建。选择新建会话时的 **arXiv 论文阅读模式**。左侧保留 DSH 原侧栏；论文阅读器位于中央，同一会话的原生聊天正文和输入框在右侧，原生会话头部保留在上方。可拖动阅读区和对话之间的分隔线，或用「收起对话」专注阅读。窄窗口中两区上下排列。切换论文标签不会切换会话。不要在已有会话上选这个预设；DSH 自己的预设选择器仍允许改变尚无消息的空白草稿。

- 输入 arXiv ID 或 `https://arxiv.org/abs/…`、`/html/…`、`/pdf/…`。插件只读取 canonical HTML；没有 HTML 时可以在原站打开 PDF，不解析 PDF。同一论文的 HTML 会压缩缓存在工作区 `.dsh-arxiv-reader/paper`，再次打开不再联网；带版本号的地址长期复用，不带版本号的地址 7 天后重新拉取，缓存按 LRU 限制在 256 MiB，只读或无工作区时不写缓存。要清空论文缓存，删除该 `paper` 目录即可。
- **论文插图**：原文和译文都能显示 arXiv HTML 中的同篇插图，包括 SVG 图表和表格内的图片。滚动到图片附近时才下载。若 DSH 下载超过 8 秒或网络超时，浏览器会尝试直接从 arXiv 加载原图，不发送来源页地址。等待期间可点 **查看原图**，失败后可点 **重试**。DSH 下载完成的图片保存在可写工作区的 `.dsh-arxiv-reader/image`（单张最多 12 MiB，独立上限 256 MiB，优先淘汰最久未使用的图片）。再次打开同一版本时优先从本地读取；仅浏览器直连成功的图片不写入工作区。没有可写工作区时仅在线加载。删除 `image` 目录即可单独清空图片缓存。
- 在正文上点右键，或在正文聚焦时按 **Shift+F10**，可打开目录、翻译、朗读等论文操作。触屏也可点页头的 **⋯（更多操作）**；链接和图片保留浏览器原生菜单。
- **换个话题，不换论文**：点阅读器顶部「收起对话」旁的 **新建对话**（窄屏为带加号的对话气泡）。新会话沿用当前工作区与阅读模式，保留论文标签、阅读位置、原文/译文视图、已完成译文和分栏宽度，朗读暂停在当前段落。不会复制聊天记录、工具历史或草稿。两边的标签和位置之后各自独立，已有消息的旧对话可从侧栏返回。DSH 默认隐藏不在当前窗口的空白会话。
- 选中论文文字，再从菜单选择 **引用到对话**。插件只将内容填到当前原生草稿，不发送。模型可用只读 `arxiv_paper` 查询本轮开始时打开的论文、阅读位置、目录、正文、公式和图注；首次开始推理后切换标签不会串页。尚不支持把页面截图作为模型输入。
- **联网检索**：在新建的阅读会话中试问「这篇论文有官方代码吗？请核对来源并给出链接」。助手可用 DSH 原生 `web_search` 搜索、`web_fetch` 读取网页，沿用 DSH 的「网页搜索与获取设置」、凭据和计费方式。解释当前段落时默认不联网，也可以明确要求「只依据论文原文回答」。
- **翻译** 切换为纯译文，优先当前节，并按「预取后续节数」（0–10，默认 1）在滚动接近下一节时提前翻译后续章节；翻译请求最多 3 路并发，预取章节与当前节并行推进，**翻译整篇** 才翻剩余全文。原文和译文共用段落定位，保留公式、图和引用结构。切入译文视图时先回填已缓存译文，再只为未命中的段落请求模型，因此重新打开论文通常可以秒开。每段右侧悬停出现的箭头按钮可 **重新翻译这一段**：后台按 `force` 跳过缓存重译并原子覆盖写回，期间保留旧译文；失败时保留旧译文并给出可关闭的错误提示。可在正文菜单或页头 **⋯** 查看翻译进度；卡住时选 **重试未完成**，保留成功译文并重试本节。
- 译文缓存分两层：工作区 `.dsh-arxiv-reader/translation`（严格沙箱，LRU + 可选过期）与浏览器 IndexedDB（`dsh-arxiv-reader-cache`），两层会在回填时双向同步。设置里可关闭缓存、选择「工作区 + 浏览器 / 仅工作区 / 仅浏览器」、选择复用匹配方式（段落+语言+提示词，默认；段落+语言；完全匹配含模型与思考强度）、调整容量上限（4–1024 MiB）与过期天数（0 表示永不过期），并查看两层用量、清理当前论文或全部译文缓存。清理不影响语音缓存与聊天记录。存储位置为默认的「工作区 + 浏览器」时，只读或无工作区会自动降级为浏览器缓存；若明确选择「仅工作区」而又不可用，译文状态栏会给出提示。
- **朗读** → 点选起始段落，按 Esc 可取消。朗读当前视图，模型先生成口语稿，再调官方 DeepSeek TTS 接收 PCM 流。HTTP 音频流正常结束且采样对齐后封装为 WAV，供播放和缓存使用。播放器可跳段、暂停、跟随朗读、改倍速。首次播放若被浏览器拦截，点 **继续**。某段重新翻译后，该段已预加载的朗读音频会失效；若正在朗读该段则平稳暂停。
- 通过页头 **⋯ → 阅读器设置** 调整翻译目标语言、两种模型与提示词、译文预取后续节数、音色、朗读预加载段数、语音缓存上限，以及上面的译文缓存选项。翻译模型从按供应商分组的下拉菜单选择，也可选「跟随当前对话模型」。每次打开设置都会读取 DSH 的模型目录，修改供应商配置后可点「刷新模型列表」。保存只影响后续翻译请求，不会切换聊天模型或强制重译已缓存段落。朗读稿模型仍可留空跟随对话，或手填 `provider/model`。语音服务为 DeepSeek 官方 TTS，使用 DSH 凭据引用 `DEEPSEEK_API_KEY`（或 Host 环境变量），不会把密钥写入工作区或下发给浏览器。
- DSH 0.4 支持多目录工作区。论文、插图、译文、口语稿和音频缓存都在工作区默认环境**主目录**的 `.dsh-arxiv-reader` 下。主目录不变时沿用原缓存；更换主目录不会搬移或删除旧缓存。指向同一主目录的工作区共用磁盘缓存，但「新建对话」按工作区 ID 区分，不会跨工作区继承阅读状态。未分组的对话沿用当前工作目录。只读、无工作区或主目录不在会话可写范围内时，不使用磁盘缓存。音频默认限制 512 MiB、译文默认 64 MiB。清理语音缓存不影响译文或聊天。

先在此目录运行 `npm ci --ignore-scripts`，再通过 DSH 插件管理器添加此目录。DSH 会链接本地目录，不会替本地目录安装依赖。无需重建 Web 界面。源码测试：安装依赖后运行 `npm test`；测试使用模拟的 arXiv、模型与 TTS，并不消耗 API 额度。Windows 的 DSH 沙箱下，可用 `node --experimental-test-isolation=none --test test/*.test.js` 避免测试运行器创建子进程。

---

**New chat:** Use the speech bubble with a plus in the reader header to start a fresh conversation in the same workspace and reader mode. The new chat keeps the open papers, reading positions, translated passages and split width, with narration paused. Messages and drafts stay behind. Each chat then maintains its own tabs and positions.

**Web research:** In a new reader session, ask “Is there an official implementation? Verify it and link the source.” The assistant uses DSH’s `web_search` and `web_fetch` with the configured providers, credentials and billing. Passage explanations default to the paper alone.

**Figures:** Same-paper graphics, including SVG figures and images in tables, load near the viewport in both views. After 8 seconds or a network timeout, the browser also tries the original arXiv image without sending a referrer. Choose **View original** while waiting or **Retry** after a failure. A writable workspace caches completed DSH downloads under `.dsh-arxiv-reader/image` (12 MiB per image, 256 MiB total, least recently used first). Reopening the same version reuses those images offline. Browser-only downloads do not populate the workspace cache. Remove the `image` directory to clear just this cache.

A local DSH Web plugin. Start a new session using **arXiv 论文阅读模式**. The paper reader occupies the center; the same session’s native transcript and composer remain mounted on the right. The original DSH header stays above both. Paper tabs do not change the active conversation. The reader accepts arXiv IDs and canonical arxiv.org paper links; PDF is an external fallback, not a reader input. Right-click the paper or press Shift+F10 in the reading area for paper actions. The header’s **⋯** menu also offers these actions and Reader settings. Select article text before choosing **Quote to chat** to insert it into the current draft without sending it. The preset adds a read-only paper tool and supports view-aware AI translation, per-passage re-translation, and text-to-speech. Translations are cached twice — in the workspace (`.dsh-arxiv-reader`, sandboxed, LRU-managed) and in browser IndexedDB — and restored before any new model request, so reopening a paper rarely re-bills tokens. Reader settings offer a refreshable, provider-grouped translation model list. Select a model or follow the current conversation; neither choice changes the chat model. Settings control whether caching is enabled, where it is stored, how loosely translations are reused (prompt, language or exact route), the size limit and expiry, and let you inspect or clear one paper’s cache or the whole cache without touching audio or chat history. A separate setting chooses how many following sections are prefetched when you scroll toward them (0–10, default 1); translation requests run up to three at a time, so prefetched sections advance alongside the current one. The downloaded arXiv HTML is compressed under `.dsh-arxiv-reader/paper` and reused instead of refetching: versioned URLs stay cached, unversioned IDs refresh after seven days, and the cache is LRU-bounded at 256 MiB (read-only or workspace-less sessions do not write it). Audio is cached by workspace and synthesized with the official DeepSeek TTS service; no API key is sent to the browser.
