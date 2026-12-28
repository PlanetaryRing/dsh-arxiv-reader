window.__ModuleLoader__.load({
  id: '@local/dsh-arxiv-reader',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useLayoutEffect, useMemo, useRef, useState } = React
    const PRESET = 'arxiv-reader'
    const CONVERSATION_FRAME = 'conversation.hero.frame'
    const READER_SEAT = 'arxiv-reader.center'
    const TRANSLATION_CONCURRENCY = 3
    const NS = 'arxiv-reader'
    const COPY = {
      en: { name: 'arXiv reader', open: 'Open paper', placeholder: 'arXiv ID or arxiv.org link', opening: 'Opening…', empty: 'Open an arXiv paper to begin reading.', close: 'Close paper', papers: 'Open papers', contents: 'Contents', source: 'Original', translated: 'Translation', translate: 'Translate', all: 'Translate entire paper', stopAll: 'Stop whole-paper translation', translating: 'Translating…', waiting: 'Translation pending', retry: 'Retry', pdf: 'Open arXiv PDF', noHtml: 'An HTML version is not available for this paper.', view: 'Paper view', read: 'Read aloud', pick: 'Choose where to start (Esc to cancel)', quote: 'Quote to chat', quoted: 'Added to the conversation draft.', quoteFailed: 'The conversation input is not ready.', showChat: 'Show chat', hideChat: 'Hide chat', resize: 'Resize chat panel', chat: 'Conversation', end: 'Finished reading', preparing: 'Preparing audio…', paused: 'Paused', playing: 'Playing', previous: 'Previous paragraph', next: 'Next paragraph', resume: 'Resume', pause: 'Pause', speed: 'Playback speed', follow: 'Go to reading position', stop: 'Stop', config: 'Settings', save: 'Save reader settings', saved: 'Reader settings saved.', urlLabel: 'Paper URL or ID', language: 'Target language (such as zh, en, ja)', translateModel: 'Translation model', speechModel: 'Narration model (provider/model)', inherit: 'Use conversation model', translatePrompt: 'Translation instructions', speechPrompt: 'Narration instructions', tts: 'Speech service', voice: 'Voice', preload: 'Preload paragraphs', cacheLimit: 'Audio cache limit (MiB)', cacheUsage: 'Workspace audio cache', clear: 'Clear audio cache', confirmClear: 'Remove saved audio in this workspace? Translation and chat history are kept.', cleared: 'Audio cache cleared.', cacheUnavailable: 'Workspace cache unavailable in this session or permission mode.', keyMissing: 'No DeepSeek API key detected. Configure DEEPSEEK_API_KEY in DSH before generating new audio.', configUnavailable: 'This profile does not allow saving plugin configuration.', error: 'Could not complete the reader operation.', enVoice: 'Stella · female', enTide: 'Tide · male', transHelp: 'Starts with this section. The next section is prepared as you read.', noText: 'No text to read in this document.', invalidInput: 'Enter an arXiv ID or an HTTPS arxiv.org paper link.', network: 'Could not load arXiv. Check your connection and retry.', notReady: 'The reading session is still opening. Try again shortly.', ttsLanguage: 'DeepSeek TTS does not support this language.', ttsError: 'Could not generate or play this paragraph. Retry or skip to the next paragraph.', audioBlocked: 'Playback needs a click. Press Resume to start.' },
      zh: { name: 'arXiv 论文阅读', open: '打开论文', placeholder: '输入 arXiv ID 或 arxiv.org 链接', opening: '正在打开…', empty: '打开一篇 arXiv 论文开始阅读。', close: '关闭论文', papers: '论文标签页', contents: '目录', source: '原文', translated: '译文', translate: '翻译', all: '翻译整篇', stopAll: '停止翻译整篇', translating: '正在翻译…', waiting: '等待翻译', retry: '重试', pdf: '在 arXiv 打开 PDF', noHtml: '这篇论文没有可用的 HTML 版本。', view: '论文视图', read: '朗读', pick: '选择开始朗读的位置（Esc 取消）', quote: '引用到对话', quoted: '已加入对话草稿。', quoteFailed: '原生输入框尚未就绪。', showChat: '展开对话', hideChat: '收起对话', resize: '调整对话栏宽度', chat: '对话', end: '已读完', preparing: '正在准备音频…', paused: '已暂停', playing: '正在朗读', previous: '上一段', next: '下一段', resume: '继续', pause: '暂停', speed: '播放速度', follow: '回到朗读位置', stop: '停止', config: '设置', save: '保存阅读设置', saved: '已保存阅读设置。', urlLabel: '论文链接或 ID', language: '目标语言（例如 zh、en、ja）', translateModel: '翻译模型', speechModel: '朗读稿模型（供应商/模型）', inherit: '使用对话模型', translatePrompt: '翻译提示词', speechPrompt: '朗读稿提示词', tts: '语音服务', voice: '音色', preload: '预加载段数', cacheLimit: '语音缓存上限（MiB）', cacheUsage: '工作区语音缓存', clear: '清理语音缓存', confirmClear: '清理该工作区的语音缓存？译文与聊天记录不受影响。', cleared: '已清理语音缓存。', cacheUnavailable: '当前会话或权限模式下不能使用工作区缓存。', keyMissing: '未检测到 DeepSeek API Key。请先在 DSH 配置 DEEPSEEK_API_KEY，再生成新音频。', configUnavailable: '当前配置档不支持保存插件设置。', error: '操作未能完成。', enVoice: '海星 · 女声', enTide: '暗潮 · 男声', transHelp: '先翻译当前章节，阅读时提前翻译下一节。', noText: '这篇论文没有可朗读的文本。', invalidInput: '请输入 arXiv ID 或 HTTPS arxiv.org 论文链接。', network: '未能加载 arXiv，请检查网络后重试。', notReady: '阅读会话还在打开，请稍后重试。', ttsLanguage: 'DeepSeek TTS 暂不支持这种语言。', ttsError: '本段语音未能生成或播放，可重试或跳到下一段。', audioBlocked: '浏览器需要一次点击才能播放，请点「继续」。' },
    }

    Object.assign(COPY.en, { translationError: 'Translation failed for this passage.', renderError: 'The reader hit a display error. Reopen it to continue.', reopen: 'Reopen reader', selectQuote: 'Select text in the paper, then choose Quote to chat.', cancelPick: 'Cancel selection', dismiss: 'Dismiss', progress: 'Translated passages', wholeHelp: 'Translates the remaining sections of this paper.' })
    Object.assign(COPY.zh, { translationError: '这段译文未能生成。', renderError: '阅读器遇到显示错误，请重新打开。', reopen: '重新打开阅读器', selectQuote: '先选中论文文字，再点「引用到对话」。', cancelPick: '取消选段', dismiss: '关闭提示', progress: '已翻译段落', wholeHelp: '翻译这篇论文的剩余章节。' })

    Object.assign(COPY.en, { retryIncomplete: 'Retry unfinished translations', retryStarted: 'Retrying unfinished translations in this section.', clearTranslationsFailed: 'Could not clear the workspace translation cache.', closeWord: 'Cancel' })
    Object.assign(COPY.zh, { retryIncomplete: '重试未完成', retryStarted: '正在重试本节未完成的译文。', clearTranslationsFailed: '未能清理工作区的译文缓存。', closeWord: '取消' })

    Object.assign(COPY.zh, {
      imageLoading: '正在加载插图…', imageFailed: '插图未能加载', imageRetry: '重新加载插图', imageSize: '插图超过 12 MiB', imageLink: '打开链接',
      imageDirect: '正在从 arXiv 加载原图…', imageOpen: '查看原图', imageTimeout: '插图下载超时', imageNetwork: '未能下载插图', imageDecode: '浏览器无法显示这张图',
      preparing: '正在生成朗读稿和音频…', speech_timeout: '准备音频超时。请重试，或换一段较短的文字。', speech_failed: '未能准备音频，请重试或跳到下一段。',
      speech_restore: '未能恢复这篇论文。请重试，或在上方重新打开论文。', speech_passage: '找不到原来的段落。请重新打开论文并选择朗读起点。',
      narration_model_required: '尚未选择可用的朗读稿模型。请在阅读器设置中选择模型，或切换对话模型。', narration_failed: '朗读稿模型调用失败。请检查阅读器设置中的朗读稿模型，或切换对话模型后重试。', narration_auth: '朗读稿模型鉴权失败。请检查所用模型供应商的凭据。', narration_busy: '朗读稿模型达到请求限制，请稍后重试。', narration_quota: '朗读稿模型额度不足，请检查该模型供应商的账户。', narration_timeout: '生成朗读稿超时，请重试或换一段较短的文字。', narration_output: '朗读稿模型没有返回可朗读的纯文本。请重试，或跳到下一段。',
      tts_auth: 'DeepSeek 语音合成的 API Key 无效。请在 DSH「设置 → 模型 → DeepSeek」检查密钥。', tts_forbidden: 'DeepSeek 语音合成拒绝访问（403）。请检查开放平台账户或 API Key 的权限。', tts_balance: 'DeepSeek 语音合成返回 402，请检查开放平台余额。', tts_input: 'DeepSeek 语音合成拒绝了这段文字（400）。请试试下一段。', tts_busy: 'DeepSeek 语音合成繁忙或达到并发限制，请稍后重试。', tts_timeout: 'DeepSeek 语音合成超时，请重试或换一段较短的文字。', tts_network: '无法连接 DeepSeek 语音合成服务，请检查 DSH 服务所在机器的网络。', tts_audio: 'DeepSeek 返回的音频不完整或格式不符，请重试。', tts_failed: 'DeepSeek 语音合成失败，请重试。',
      narration_translation: '这段译文尚不可用，未开始朗读。请重试翻译，或切到原文朗读。', audio_limit: '这段的音频超过长度限制，请跳到下一段。', empty_passage: '这段没有可朗读内容，请跳到下一段。', busy: '阅读器任务正在排队，请稍后重试。',
    })
    Object.assign(COPY.en, {
      imageLoading: 'Loading figure…', imageFailed: 'Figure unavailable', imageRetry: 'Reload image', imageSize: 'Figure exceeds 12 MiB', imageLink: 'Open link',
      imageDirect: 'Loading directly from arXiv…', imageOpen: 'View original', imageTimeout: 'Figure download timed out', imageNetwork: 'Could not download figure', imageDecode: 'The browser could not display this image',
      preparing: 'Preparing narration and audio…', speech_timeout: 'Audio preparation timed out. Retry or choose a shorter passage.', speech_failed: 'Could not prepare audio. Retry or skip to the next passage.',
      speech_restore: 'Could not restore this paper. Retry or reopen it in the reader.', speech_passage: 'The original passage could not be found. Reopen the paper and select a starting point.',
      narration_model_required: 'Choose a narration model in Reader Settings or select a conversation model.', narration_failed: 'The narration model request failed. Check the model in Reader Settings or switch the conversation model.', narration_auth: 'Narration model authentication failed. Check the model provider credentials.', narration_busy: 'The narration model is rate limited. Try again shortly.', narration_quota: 'The narration model has insufficient quota. Check the model provider account.', narration_timeout: 'Generating the narration script timed out. Retry or choose a shorter passage.', narration_output: 'The narration model did not return readable plain text. Retry or skip this passage.',
      tts_auth: 'The DeepSeek TTS API key is invalid. Check Settings → Models → DeepSeek.', tts_forbidden: 'DeepSeek TTS denied access (403). Check your platform account and API key permissions.', tts_balance: 'DeepSeek TTS returned HTTP 402. Check your platform balance.', tts_input: 'DeepSeek TTS rejected this text (400). Try the next passage.', tts_busy: 'DeepSeek TTS is busy or rate limited. Try again shortly.', tts_timeout: 'DeepSeek TTS timed out. Retry or choose a shorter passage.', tts_network: 'Could not connect to DeepSeek TTS. Check the DSH host network.', tts_audio: 'DeepSeek TTS returned incomplete or unsupported audio. Please retry.', tts_failed: 'DeepSeek speech synthesis failed. Please retry.',
      narration_translation: 'This passage has no usable translation yet. Retry translation or read the original.', audio_limit: 'This passage exceeded the audio size limit. Try the next passage.', empty_passage: 'This passage has no text to read aloud. Try the next passage.', busy: 'The reader is busy. Try again shortly.',
    })
    Object.assign(COPY.zh, { tts_audio_incomplete: 'DeepSeek 的音频流提前结束或缺少完整采样。请重试，或换一段较短的文字。', tts_audio_format: 'DeepSeek 返回的不是阅读器可播放的音频格式。', tts_audio: 'DeepSeek 返回的音频超过限制或长度信息无效。请换一段较短的文字。' })
    Object.assign(COPY.en, { tts_audio_incomplete: 'The DeepSeek audio stream ended before all samples were received. Retry or choose a shorter passage.', tts_audio_format: 'DeepSeek returned an audio format the reader cannot play.', tts_audio: 'The DeepSeek audio exceeded the reader limit or declared an invalid length. Try a shorter passage.' })

    Object.assign(COPY.zh, {
      newChat: '新建对话', creatingChat: '正在新建…', newChatHint: '保留论文和阅读位置，开始不带历史消息的新对话',
      newChatFailed: '未能新建对话，当前对话和论文已保留。请稍后重试。',
      inheritFailed: '新对话未能接收阅读状态，已留在原对话。请检查论文是否仍能打开后重试。',
      more: '更多操作', menuHint: '阅读操作与设置（正文中可点右键或按 Shift+F10）', paperActions: '论文操作', copyText: '复制选中文字', copied: '已复制选中文字。', copyFailed: '未能访问剪贴板，请在正文中选中文字后手动复制。', readerSettings: '阅读器设置', backToReader: '返回阅读器', backToActions: '返回操作菜单',
      followChatModel: '跟随当前对话模型', translationModelHint: '保存后用于新的翻译请求，不会切换对话模型。', refreshModels: '刷新模型列表',
      modelsLoading: '正在获取模型列表…', modelsEmpty: '没有可选模型。请在 DSH「设置 → 模型」中配置供应商，再刷新列表。',
      modelsPartial: '部分供应商的模型目录暂时不可用；仍可选择已列出的模型。',
      modelNotListed: '当前不在列表中', translation_model_unavailable: '所选翻译模型已不在列表中。请选择其他模型或跟随当前对话模型，再保存。',
      model_catalog_failed: '未能获取模型列表，请刷新重试。当前设置未被更改。',
      translationCache: '译文缓存', cacheEnabled: '保存译文缓存，跨会话复用已译段落', cacheStorage: '缓存位置',
      storageBoth: '工作区 + 浏览器', storageWorkspace: '仅工作区', storageBrowser: '仅浏览器',
      cacheMatch: '复用匹配方式', matchPrompt: '段落、语言与提示词', matchLanguage: '段落与语言（忽略提示词）', matchStrict: '完全匹配（含模型与思考强度）',
      translationCacheMiB: '译文缓存上限（MiB）', cacheTtlDays: '译文过期天数（0 表示永不过期）',
      prefetchSections: '预取后续节数（0–10）',
      workspaceCacheUsage: '工作区译文缓存', browserCacheUsage: '浏览器本地译文缓存', cacheEntries: '条目', cachePapers: '论文',
      clearPaperTranslations: '清理当前论文译文缓存', confirmClearPaper: '清理当前论文的译文缓存？会删除该论文在工作区与浏览器中的译文，重新阅读时需要再次翻译。语音缓存和聊天记录不受影响。', paperTranslationsCleared: '已清理当前论文的译文缓存。',
      clearAllTranslations: '清理全部译文缓存', confirmClearAll: '清理全部译文缓存？已译段落会从工作区与浏览器中删除，再次阅读时需要重新翻译。语音缓存和聊天记录不受影响。', allTranslationsCleared: '已清理全部译文缓存。', browserCacheCleared: '已清理浏览器本地译文缓存。',
      workspaceCacheUnavailable: '工作区译文缓存不可用（当前会话没有可写工作区，或处于只读模式），本次仅使用浏览器缓存。',
      retranslate: '重新翻译这一段', retranslating: '正在重新翻译…', translateRedoFailed: '本段未能重新翻译，已保留原译文。',
      browserCacheUnavailable: '浏览器不支持本地译文缓存。',
      cacheScopeNote: '全局设置页只管理浏览器缓存；工作区缓存请在阅读器的设置中清理。',
    })
    Object.assign(COPY.en, {
      newChat: 'New chat', creatingChat: 'Creating…', newChatHint: 'Keep papers and reading positions and start a chat without previous messages',
      newChatFailed: 'Could not start a chat. Your current chat and papers are unchanged. Try again.',
      inheritFailed: 'Could not transfer your reading position. You are still in the original chat. Check that the papers are available and retry.',
      more: 'More actions', menuHint: 'Reading actions and settings (right-click or press Shift+F10 in the paper)', paperActions: 'Paper actions', copyText: 'Copy selected text', copied: 'Selected text copied.', copyFailed: 'Clipboard unavailable. Select the text in the paper and copy it manually.', readerSettings: 'Reader settings', backToReader: 'Back to reader', backToActions: 'Back to actions',
      followChatModel: 'Follow the current conversation model', translationModelHint: 'Used for new translation requests after saving. This does not switch the conversation model.', refreshModels: 'Refresh model list',
      modelsLoading: 'Loading available models…', modelsEmpty: 'No models are listed. Configure a provider in DSH Settings → Models, then refresh.',
      modelsPartial: 'Some providers could not be loaded. The listed models are still available to select.',
      modelNotListed: 'Not currently listed', translation_model_unavailable: 'The selected translation model is no longer listed. Choose another model or follow the conversation model, then save again.',
      model_catalog_failed: 'Could not load the model list. Refresh to try again. Your settings have not been changed.',
      translationCache: 'Translation cache', cacheEnabled: 'Keep translations cached across sessions', cacheStorage: 'Cache storage',
      storageBoth: 'Workspace and browser', storageWorkspace: 'Workspace only', storageBrowser: 'Browser only',
      cacheMatch: 'Reuse matching', matchPrompt: 'Paragraph, language and prompt', matchLanguage: 'Paragraph and language (ignore prompt)', matchStrict: 'Exact request (model and reasoning effort included)',
      translationCacheMiB: 'Translation cache limit (MiB)', cacheTtlDays: 'Expire translations after days (0 = never)',
      prefetchSections: 'Prefetch following sections (0–10)',
      workspaceCacheUsage: 'Workspace translation cache', browserCacheUsage: 'Browser translation cache', cacheEntries: 'entries', cachePapers: 'papers',
      clearPaperTranslations: 'Clear this paper’s translations', confirmClearPaper: 'Clear the cached translations of this paper? Its workspace and browser entries are removed, and reading it again requires new model requests. Audio and chat history are not affected.', paperTranslationsCleared: 'This paper’s translation cache was cleared.',
      clearAllTranslations: 'Clear all translation cache', confirmClearAll: 'Clear all cached translations? Translated passages are removed from the workspace and the browser, and reading again requires new model requests. Audio and chat history are not affected.', allTranslationsCleared: 'All cached translations were cleared.', browserCacheCleared: 'The browser translation cache was cleared.',
      workspaceCacheUnavailable: 'The workspace translation cache is unavailable in this session or permission mode, so only the browser cache is used.',
      retranslate: 'Translate this passage again', retranslating: 'Re-translating…', translateRedoFailed: 'This passage could not be translated again. The previous translation is kept.',
      browserCacheUnavailable: 'This browser does not provide local translation storage.',
      cacheScopeNote: 'The global settings page manages the browser cache only; clear workspace caches from the reader settings.',
    })
    const SPEECH_ERRORS = new Set(['speech_timeout', 'speech_failed', 'narration_model_required', 'narration_auth', 'narration_busy', 'narration_quota', 'narration_timeout', 'narration_output', 'narration_failed', 'narration_translation', 'tts_auth', 'tts_forbidden', 'tts_balance', 'tts_input', 'tts_busy', 'tts_timeout', 'tts_network', 'tts_audio', 'tts_audio_incomplete', 'tts_audio_format', 'tts_failed', 'audio_limit', 'empty_passage', 'busy'])

    const STYLES = `
.dsh-arxiv-layout{display:contents;--arxiv-paper-width:60%}
${Array.from({ length: 38 }, (_, index) => `.dsh-arxiv-layout:has(.dsh-arxiv-center[data-paper-width="${38 + index}"]){--arxiv-paper-width:${38 + index}%}`).join('\n')}
.dsh-arxiv-layout:has(.dsh-arxiv-center[data-chat-hidden]){--arxiv-paper-width:100%}
[data-conversation-content]:has(.dsh-arxiv-center){container-type:inline-size}
[data-conversation-content]:has(.dsh-arxiv-center) [data-width-handle]{display:none}
.dsh-arxiv-center{position:absolute;inset:0 auto 0 0;width:var(--arxiv-paper-width);box-sizing:border-box;min-width:0;min-height:0;z-index:1;border-inline-end:1px solid var(--dsw-alias-border-l2)}
.dsh-arxiv-divider{position:absolute;inset-block:0;inset-inline-end:-4px;width:7px;z-index:2;cursor:col-resize;touch-action:none}
.dsh-arxiv-divider:hover,.dsh-arxiv-divider:focus-visible{background:var(--dsw-alias-border-l2)}
.dsh-arxiv-layout:has(.dsh-arxiv-center) [data-conversation-scroll]{align-self:flex-end;box-sizing:border-box;width:calc(100% - var(--arxiv-paper-width));min-width:0;--dsh-chat-content-width:min(calc(100% - 32px),920px);--dsh-composer-card-max-width:min(calc(100% - 16px),952px);--dsh-composer-side-clearance:8px}
.dsh-arxiv-layout:has(.dsh-arxiv-center[data-chat-hidden]) [data-conversation-scroll]{visibility:hidden}
@container (max-width:740px){
  .dsh-arxiv-center:not([data-chat-hidden]){inset:0 0 42% 0;width:auto;border-inline-end:0;border-block-end:1px solid var(--dsw-alias-border-l2)}
  .dsh-arxiv-layout:has(.dsh-arxiv-center:not([data-chat-hidden])) [data-conversation-scroll]{margin-block-start:auto;flex:0 0 42%;width:100% !important}
  .dsh-arxiv-divider{display:none}
}
.dsh-arxiv-launch{font:inherit;color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:4px 7px;cursor:pointer;white-space:nowrap}
.dsh-arxiv-launch:hover{background:var(--dsw-alias-bg-layer-2)}
.dsh-arxiv-reader{display:flex;flex-direction:column;min-width:0;min-height:0;height:100%;position:relative;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font:inherit}
.dsh-arxiv-head,.dsh-arxiv-tabs,.dsh-arxiv-actions,.dsh-arxiv-player{display:flex;align-items:center;gap:6px;padding:7px 12px;border-block-end:1px solid var(--dsw-alias-border-l1);flex:none}
.dsh-arxiv-head{min-height:42px;padding-inline-start:max(12px,var(--dsh-frame-leading-clearance,0px));flex-wrap:wrap}
.dsh-arxiv-reader{container:arxiv-reader / inline-size}
.dsh-arxiv-new-chat{display:inline-flex;align-items:center;gap:4px}
.dsh-arxiv-new-chat svg{width:16px;height:16px;flex:none}
.dsh-arxiv-new-chat[aria-busy=true] svg{animation:dsh-arxiv-spin 1s linear infinite}
@container arxiv-reader (max-width:580px){.dsh-arxiv-new-chat span{display:none}}
@media (prefers-reduced-motion:reduce){.dsh-arxiv-new-chat[aria-busy=true] svg{animation:none}}
.dsh-arxiv-tabs{overflow:auto;padding-block:4px}
.dsh-arxiv-actions,.dsh-arxiv-player{flex-wrap:wrap}
.dsh-arxiv-reader button,.dsh-arxiv-reader select,.dsh-arxiv-reader input,.dsh-arxiv-settings button,.dsh-arxiv-settings input,.dsh-arxiv-settings select,.dsh-arxiv-settings textarea{font:inherit;color:inherit}
.dsh-arxiv-reader button,.dsh-arxiv-settings button{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:5px 8px;cursor:pointer;white-space:nowrap;color:inherit;text-decoration:none}
.dsh-arxiv-reader button:hover,.dsh-arxiv-settings button:hover,.dsh-arxiv-reader button[aria-pressed=true],.dsh-arxiv-reader [role=tab][aria-selected=true],.dsh-arxiv-actions summary:hover,.dsh-arxiv-link:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)}
.dsh-arxiv-reader button:disabled,.dsh-arxiv-settings button:disabled{opacity:.55;cursor:default}
.dsh-arxiv-head strong{margin-inline-end:4px;white-space:nowrap}
.dsh-arxiv-head form{display:flex;gap:5px;align-items:center;flex:1 1 12rem;min-width:min(100%,10rem)}
.dsh-arxiv-head input,.dsh-arxiv-settings input,.dsh-arxiv-settings select,.dsh-arxiv-settings textarea{border:1px solid var(--dsw-alias-border-l2);border-radius:6px;padding:6px 8px;background:var(--dsw-alias-bg-base);min-width:0}
.dsh-arxiv-head input{flex:1}
.dsh-arxiv-tab{display:inline-flex;align-items:center;gap:2px;max-width:215px;min-width:64px;flex:0 0 auto}
.dsh-arxiv-tab [role=tab]{overflow:hidden;text-overflow:ellipsis;min-width:0}
.dsh-arxiv-tab button:last-child{padding-inline:5px}
.dsh-arxiv-reader [role=alert],.dsh-arxiv-settings [role=alert]{color:var(--dsw-alias-state-error-primary)}
.dsh-arxiv-notice{padding:7px 12px;border-block-end:1px solid var(--dsw-alias-border-l1);flex:none}
.dsh-arxiv-pending{display:inline-grid;max-width:100%;align-items:start}
.dsh-arxiv-pending>.dsh-arxiv-stub,.dsh-arxiv-pending>.dsh-arxiv-reserve{grid-area:1/1;min-width:0}
.dsh-arxiv-reserve{visibility:hidden;user-select:none}
.dsh-arxiv-translation-error{font-size:0.85em;font-weight:normal}
.dsh-arxiv-scroll{flex:1;min-height:0;overflow:auto;scrollbar-gutter:stable;overscroll-behavior:contain}
.dsh-arxiv-paper{max-width:820px;margin:0 auto;padding:20px clamp(13px,4%,42px) 36px;line-height:1.64;overflow-wrap:anywhere}
.dsh-arxiv-paper h1{font-size:clamp(20px,3.7vw,33px);line-height:1.22;margin:0 0 18px}
.dsh-arxiv-paper h2,.dsh-arxiv-paper h3,.dsh-arxiv-paper h4{margin:22px 0 8px;line-height:1.35}
.dsh-arxiv-paper p,.dsh-arxiv-paper figure,.dsh-arxiv-paper pre,.dsh-arxiv-paper blockquote{margin:7px 0 12px}
.dsh-arxiv-paper ul,.dsh-arxiv-paper ol{padding-inline-start:26px}
.dsh-arxiv-paper a{color:var(--dsw-alias-brand-primary);text-decoration:underline}
.dsh-arxiv-image{display:inline-grid;grid-template-columns:minmax(0,1fr);max-width:100%;vertical-align:middle;place-items:center}
.dsh-arxiv-image[data-figure]{display:grid;margin:8px auto;min-height:2em}
.dsh-arxiv-image[data-figure][data-loading]{min-height:6em}
.dsh-arxiv-image>a{max-width:100%}
.dsh-arxiv-image img{display:block;max-width:100%;height:auto;background:var(--dsw-static-neutral-00);border-radius:3px}
.dsh-arxiv-image[data-sized] img{width:100%}
.dsh-arxiv-image[data-loading]{background:var(--dsw-alias-bg-module-platform);border-radius:5px;color:var(--dsw-alias-label-secondary);font-size:.85em}
.dsh-arxiv-image[data-loading]>:is(a,img){grid-area:1/1;visibility:hidden}
.dsh-arxiv-image[data-loading]>.dsh-arxiv-image-status{grid-area:1/1;text-align:center}
.dsh-arxiv-image-error{display:inline-flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;color:var(--dsw-alias-label-secondary);font-size:.85em}
.dsh-arxiv-paper figcaption,.dsh-arxiv-paper caption,.dsh-arxiv-subtle{color:var(--dsw-alias-label-secondary)}
.dsh-arxiv-paper math[display=block],.dsh-arxiv-tablewrap,.dsh-arxiv-paper pre{overflow:auto;max-width:100%}
.dsh-arxiv-paper table{border-collapse:collapse;font-size:.93em;min-width:100%;text-align:start}
.dsh-arxiv-paper th,.dsh-arxiv-paper td{border:1px solid var(--dsw-alias-border-l2);padding:4px 8px;text-align:start}
.dsh-arxiv-paper p,.dsh-arxiv-paper figure,.dsh-arxiv-paper [data-passage]{scroll-margin-block:14px}
.dsh-arxiv-reader[data-pick] [data-readable]{cursor:crosshair;outline:1px dashed transparent;outline-offset:3px}
.dsh-arxiv-reader[data-pick] [data-readable]:is(:hover,:focus-visible){outline-color:var(--dsw-alias-label-secondary)}
.dsh-arxiv-paper [data-playing=true]{background:var(--dsw-alias-bg-layer-2);outline:2px solid var(--dsw-alias-brand-primary);outline-offset:3px;border-radius:3px}
.dsh-arxiv-empty{margin:42px auto;padding-inline:16px;text-align:center;color:var(--dsw-alias-label-secondary)}
.dsh-arxiv-menu{position:absolute;z-index:3;box-sizing:border-box;width:max-content;max-width:min(22rem,calc(100% - 8px));max-height:calc(100% - 8px);overflow:auto;overscroll-behavior:contain;padding:4px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-overlay)}
.dsh-arxiv-reader .dsh-arxiv-menu :is(button,a){display:block;box-sizing:border-box;width:100%;text-align:start;font:inherit;color:inherit;text-decoration:none;background:transparent;border:0;border-radius:4px;padding:6px 10px;white-space:normal;overflow-wrap:anywhere;cursor:pointer}
.dsh-arxiv-reader .dsh-arxiv-menu :is(button,a):is(:hover,:focus-visible){background:var(--dsw-alias-bg-layer-2);outline-offset:-2px}
.dsh-arxiv-menu [aria-checked=true]::before{content:'✓ ';color:var(--dsw-alias-brand-primary)}
.dsh-arxiv-menu [role=separator]{border-block-start:1px solid var(--dsw-alias-border-l1);margin:4px}
.dsh-arxiv-player{border-block-start:1px solid var(--dsw-alias-border-l1);border-block-end:0;background:var(--dsw-alias-bg-layer-1)}
.dsh-arxiv-settings{display:grid;gap:12px;overflow:auto;padding:16px;max-height:100%;width:min(100%,720px)}
.dsh-arxiv-settings label{display:grid;gap:4px;min-width:0}
.dsh-arxiv-model-picker{display:flex;align-items:end;flex-wrap:wrap;gap:6px 8px;min-width:0}
.dsh-arxiv-model-picker label{flex:1 1 14rem}
.dsh-arxiv-model-picker select{width:100%}
.dsh-arxiv-model-picker .dsh-arxiv-stats{flex-basis:100%}
.dsh-arxiv-settings textarea{resize:vertical;min-height:60px}
.dsh-arxiv-settings .dsh-arxiv-actions{padding:0;border:0}
.dsh-arxiv-tab button:first-child{overflow:hidden;text-overflow:ellipsis;min-width:0}
.dsh-arxiv-tab button[aria-pressed=true]{border-color:var(--dsw-alias-brand-primary);font-weight:600}
.dsh-arxiv-tab button:last-child{flex:none}
.dsh-arxiv-paper [data-playing=paused]{outline:1px dashed var(--dsw-alias-label-secondary);outline-offset:3px}
.dsh-arxiv-reader :is(button,select,summary,input,[data-readable]):focus-visible,.dsh-arxiv-launch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
.dsh-arxiv-block{position:relative;display:block}
.dsh-arxiv-reader .dsh-arxiv-retranslate{position:absolute;inset-block-start:1px;inset-inline-end:0;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;width:24px;height:24px;padding:0;border:1px solid var(--dsw-alias-border-l1);border-radius:6px;background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-secondary);opacity:0;pointer-events:none;transition:opacity .12s ease;user-select:none;-webkit-user-select:none}
.dsh-arxiv-block:hover>.dsh-arxiv-retranslate,.dsh-arxiv-block:focus-within>.dsh-arxiv-retranslate{opacity:1;pointer-events:auto}
.dsh-arxiv-reader .dsh-arxiv-retranslate:focus-visible{opacity:1;pointer-events:auto}
.dsh-arxiv-reader .dsh-arxiv-retranslate svg{width:14px;height:14px;display:block}
.dsh-arxiv-reader .dsh-arxiv-retranslate[data-redoing]{opacity:1;pointer-events:none}
.dsh-arxiv-reader .dsh-arxiv-retranslate[data-redoing] svg{animation:dsh-arxiv-spin 1s linear infinite}
.dsh-arxiv-reader[data-pick] .dsh-arxiv-retranslate{display:none}
.dsh-arxiv-redo-error{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-block-start:4px;font-size:.85em;color:var(--dsw-alias-state-error-primary)}
.dsh-arxiv-redo-error button{user-select:none;font-size:.95em;padding:2px 7px}
.dsh-arxiv-settings .dsh-arxiv-cache{border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:10px 12px;display:grid;gap:8px}
.dsh-arxiv-settings .dsh-arxiv-check{display:flex;align-items:center;gap:7px}
.dsh-arxiv-settings .dsh-arxiv-check input{width:auto}
.dsh-arxiv-settings .dsh-arxiv-stats{font-size:.9em;color:var(--dsw-alias-label-secondary)}
@keyframes dsh-arxiv-spin{to{transform:rotate(360deg)}}
@media (hover:none){
  .dsh-arxiv-reader .dsh-arxiv-retranslate{position:static;opacity:.75;pointer-events:auto;margin-inline-start:6px;vertical-align:middle}
}
    `

    async function request(action, args = {}, signal) {
      const response = await fetch('/dsh-arxiv-reader/v1', {
        method: 'POST', credentials: 'same-origin', signal,
        headers: { 'content-type': 'application/json', 'x-dsh-arxiv-reader': '1' },
        body: JSON.stringify({ ...args, action }),
      })
      if (action === 'image' && response.ok) {
        const blob = await response.blob()
        if (!/^image\/(?:png|jpeg|gif|webp|avif|svg\+xml)$/u.test(blob.type)) throw new Error('Unexpected image format')
        return blob
      }
      const json = await response.json().catch(() => null)
      if (!response.ok || json === null) throw Object.assign(new Error(json?.error?.message ?? 'Reader unavailable'), { code: json?.error?.code ?? 'reader_error', status: response.status })
      return json
    }

    const RATES = [0.75, 1, 1.25, 1.5, 1.75, 2]
    function loadTabs(sessionId) {
      let value
      try { value = JSON.parse(localStorage.getItem(`dsh.arxiv-tabs.${sessionId}`)) } catch { /* storage is optional */ }
      const ids = Array.isArray(value?.ids) ? value.ids.filter(x => typeof x === 'string').slice(0, 12) : []
      const positions = [], playback = []
      for (const id of ids) {
        const anchor = value.positions?.[id]
        if (typeof anchor?.id === 'string' && Number.isFinite(anchor.offset)) positions.push([id, anchor])
        if (typeof value.playback?.[id] === 'string') playback.push([id, value.playback[id]])
      }
      return {
        ids, active: ids.includes(value?.active) ? value.active : ids[0] ?? null,
        positions: Object.fromEntries(positions), playback: Object.fromEntries(playback),
        translated: value?.translated === true, rate: RATES.includes(value?.rate) ? value.rate : 1,
        width: Number.isInteger(value?.width) && value.width >= 38 && value.width <= 75 ? value.width : 60,
      }
    }
    const saveTabs = (sessionId, value) => { try { localStorage.setItem(`dsh.arxiv-tabs.${sessionId}`, JSON.stringify(value)) } catch { /* storage is optional */ } }

    // A single, session-addressed handoff bridges the two native conversation mounts.
    // Bodies and completed translations never go into localStorage or the chat draft.
    function readerChats(ctx) {
      let pending = null
      const creating = new Set()
      return {
        pendingFor: id => pending?.id === id ? pending : null,
        consumed(id) { if (pending?.id === id) pending = null },
        async start(sessionId, snapshot, lifetime, beforeOpen) {
          if (lifetime.aborted || creating.has(sessionId)) return
          creating.add(sessionId)
          try {
            const signal = AbortSignal.any([lifetime, ctx.layout.beginNavigation()])
            const list = ctx.workspaces.list.getSnapshot()
            if (list.phase !== 'ready') throw new Error('Workspace not ready')
            const workspace = list.items.find(item => item.sessionIds.includes(sessionId))
            // An ungrouped session may have moved since its header was written.
            const location = workspace ? { workspaceId: workspace.workspaceId }
              : { cwd: ctx.sessions.binding(sessionId)?.session.workingDirectory() }
            if (!location.workspaceId && !location.cwd) throw new Error('Missing reader location')
            // No sessionId: unlike startSession, this cannot reuse a blank with an existing draft.
            const id = await ctx.sessions.create({ ...location, agentPreset: PRESET })
            if (signal.aborted) return
            if (!id || id === sessionId) throw new Error('Expected a fresh session')
            await ctx.sessions.using(id, { source: 'controllerOperation', signal }, async reference => {
              signal.throwIfAborted()
              const session = reference.binding.session.getSnapshot()
              if (session.openState !== 'open' || !session.blank || session.removed) throw new Error('New chat unavailable')
              const { view, lang } = snapshot()
              const anchor = view.positions[view.active]
              try {
                const result = await request('inherit_reader', {
                  sessionId, targetSessionId: id, ids: view.ids, paperId: view.active,
                  sectionId: anchor?.sectionId, blockId: anchor?.id, language: view.translated ? lang : null,
                }, signal)
                if (!result.ok) throw new Error('Reader not ready')
                if (signal.aborted) return
                // Reloading an evicted tab may have taken long enough for the reader to scroll.
                const latest = snapshot().view.positions[view.active]
                if (latest && (latest.id !== anchor?.id || latest.sectionId !== anchor?.sectionId)) {
                  const updated = await request('position', { sessionId: id, paperId: view.active, sectionId: latest.sectionId, blockId: latest.id, language: view.translated ? lang : null }, signal)
                  if (!updated.ok) throw new Error('Reader position unavailable')
                }
              } catch (error) {
                if (signal.aborted) return
                throw Object.assign(new Error('Reader handoff failed', { cause: error }), { code: 'inheritFailed' })
              }
              if (signal.aborted || ctx.sidebarRight.mounted.getSnapshot() !== sessionId) return
              const latest = snapshot()
              const completed = {}
              for (const [key, entry] of Object.entries(latest.translations)) {
                if (entry.block && view.ids.includes(key.split('\u001f', 1)[0])) completed[key] = { block: entry.block }
              }
              beforeOpen()
              if (!latest.failedRestore) saveTabs(sessionId, latest.view)
              saveTabs(id, latest.view)
              pending = { ...latest, id, translations: completed }
              try { ctx.uiWorkspace.openSession(id) }
              catch (error) { pending = null; throw error }
            })
          } finally { creating.delete(sessionId) }
        },
      }
    }
    const uiError = (error, t) => ({ invalid_input: t('invalidInput'), html_unavailable: t('noHtml'), network_error: t('network'), timeout: t('network'), no_reader_session: t('notReady'), unsupported_language: t('ttsLanguage'), TTS_UNSUPPORTED_LANGUAGE: t('ttsLanguage'), tts_key_required: t('keyMissing') })[error?.code] ?? error?.message ?? t('error')
    function speechError(error, t) {
      if (error?.code === 'speech_restore' || error?.code === 'speech_passage') return t(error.code)
      if (error?.code === 'no_block' || error?.code === 'no_paper') return t('speech_passage')
      if (SPEECH_ERRORS.has(error?.code)) return t(error.code)
      if (error?.code === 'tts_key_required' || error?.code === 'unsupported_language' || error?.code === 'no_reader_session') return uiError(error, t)
      return t(error?.status === 504 ? 'speech_timeout' : 'speech_failed')
    }
    const paperPdf = paper => paper.absUrl.replace('/abs/', '/pdf/')
    const inputPdf = (raw) => {
      const id = raw.trim().replace(/^https:\/\/arxiv\.org\/(?:abs|html|pdf)\//u, '').replace(/\.pdf$/u, '')
      return /^(?:\d{4}\.\d{4,5}|[a-z][a-z0-9-]*(?:\.[a-z]{2})?\/\d{7})(?:v[1-9]\d*)?$/iu.test(id) ? `https://arxiv.org/pdf/${id}` : null
    }
    function mathTree(node, key = 'm') {
      if (typeof node === 'string') return node
      if (!node) return null
      return h(node.tag, { ...node.attrs, key }, node.children.map((child, i) => mathTree(child, `${key}-${i}`)))
    }
    function originalImageUrl(paperId, src) {
      // Browser fallback must not turn arbitrary translation-cache data into a request.
      if (typeof src !== 'string' || !src.startsWith(`https://arxiv.org/html/${paperId}/`)) return null
      try {
        const url = new URL(src)
        if (url.href !== src || url.search || url.hash || !/\.(?:png|jpe?g|webp|gif|svg|avif)$/iu.test(url.pathname)) return null
        return src
      } catch { return null }
    }

    // Give the workspace cache a head start. A slow Host and a browser on a
    // different network can race; never cancel a cache fill just because the
    // browser got there first. Only report failure once both paths have failed.
    function imageLoadPlan(original, show, fail) {
      let current = null, hostError, directFailed = false, done = false
      function ready(url) {
        if (done || current === url) return
        current = url
        show(url)
      }
      function direct() {
        if (original && !directFailed) ready(original)
      }
      function failed(reason) {
        if (done) return
        hostError = reason
        if (['imageTimeout', 'imageNetwork', 'imageDecode'].includes(reason)) direct()
        if (!original || current !== original || directFailed) {
          done = true
          fail(reason)
        }
      }
      function broken(url) {
        if (done || current !== url) return
        if (url !== original) return failed('imageDecode')
        directFailed = true
        if (hostError) failed(hostError)
        else ready(null) // The Host is still downloading and may yet succeed.
      }
      return { direct, ready, failed, broken, loaded(url) {
        if (done || current !== url) return false
        done = true
        return true
      } }
    }

    // SVG stays in an image context, never inline markup or an <object>.
    function PaperImage({ sessionId, paperId, image, figure, link, t }) {
      const holder = useRef(null)
      const original = originalImageUrl(paperId, image.src)
      const [attempt, setAttempt] = useState(0)
      const [src, setSrc] = useState(null)
      const [failure, setFailure] = useState(null)
      const [loaded, setLoaded] = useState(false)
      const plan = useMemo(() => imageLoadPlan(original, setSrc, setFailure), [original, attempt])
      useEffect(() => {
        if (!src || loaded || failure) return
        const timeout = setTimeout(() => plan.broken(src), 30_000)
        return () => clearTimeout(timeout)
      }, [src, loaded, failure, plan])
      useEffect(() => {
        const controller = new AbortController()
        const { signal } = controller
        let observer, objectUrl, reader, slow
        async function load() {
          observer?.disconnect()
          if (signal.aborted) return
          slow = setTimeout(plan.direct, 8000)
          try {
            const blob = await request('image', { sessionId, paperId, src: image.src, force: attempt > 0 }, signal)
            if (signal.aborted) return
            if (blob.type === 'image/svg+xml') {
              reader = new FileReader()
              reader.onload = () => { if (!signal.aborted) plan.ready(reader.result) }
              reader.onerror = () => { if (!signal.aborted) plan.failed('imageDecode') }
              reader.readAsDataURL(blob)
            } else {
              objectUrl = URL.createObjectURL(blob)
              plan.ready(objectUrl)
            }
          } catch (error) {
            if (!signal.aborted) plan.failed(error?.code === 'too_large' ? 'imageSize'
              : error?.code === 'timeout' || error?.status === 504 ? 'imageTimeout'
                : error?.code === 'network_error' || error instanceof TypeError ? 'imageNetwork' : 'imageFailed')
          } finally { clearTimeout(slow) }
        }
        if (!attempt && typeof IntersectionObserver !== 'undefined') {
          observer = new IntersectionObserver(entries => {
            if (entries.some(entry => entry.isIntersecting)) void load()
          }, { root: holder.current.closest('.dsh-arxiv-scroll'), rootMargin: '500px 0px' })
          observer.observe(holder.current)
        } else void load()
        return () => {
          observer?.disconnect(); clearTimeout(slow); controller.abort(); reader?.abort()
          if (objectUrl) URL.revokeObjectURL(objectUrl)
        }
      }, [sessionId, paperId, image.src, attempt, plan])
      const width = Math.min(image.width || 0, 4096)
      const ratio = image.width / image.height
      const style = failure ? undefined : { width: width || undefined,
        aspectRatio: ratio >= 0.1 && ratio <= 20 ? String(ratio) : undefined }
      const linked = child => link ? h('a', link, child) : child
      const retry = () => { setSrc(null); setFailure(null); setLoaded(false); setAttempt(value => value + 1) }
      const openOriginal = original && h('a', { href: original, target: '_blank', rel: 'noopener noreferrer' }, t('imageOpen'))
      return h('span', { ref: holder, className: 'dsh-arxiv-image', style, 'data-figure': figure ? '' : undefined,
        'data-sized': width ? '' : undefined, 'data-loading': !failure && !loaded ? '' : undefined },
        failure ? h('span', { className: 'dsh-arxiv-image-error' }, t(failure), linked(image.alt || (link ? t('imageLink') : null)),
          failure !== 'imageSize' && h('button', { type: 'button', 'aria-label': t('imageRetry'), onClick: retry }, t('retry')), openOriginal)
          : src && linked(h('img', { key: src === original ? 'direct' : 'host', src, alt: image.alt || (link ? t('imageLink') : ''),
            decoding: 'async', referrerPolicy: 'no-referrer', onLoad: () => { if (plan.loaded(src)) setLoaded(true) }, onError: () => plan.broken(src) })),
        !loaded && !failure && h('span', { className: 'dsh-arxiv-image-status' }, figure
          ? h(React.Fragment, null, t(src && src === original ? 'imageDirect' : 'imageLoading'), ' ', openOriginal) : '…'))
    }

    const hasImage = token => token.type === 'image' || token.children?.some(hasImage)
    function inline(tokens = [], sectionJump, renderImage, hideText = false, link = null) {
      return tokens.map((token, i) => {
        // Keep images interactive while text waits for translation. A linked
        // image owns its anchor so its retry button is never nested inside it.
        if (token.type === 'image') return renderImage(token, i, false, link)
        if (hideText && !hasImage(token)) return h('span', { key: i, className: 'dsh-arxiv-reserve', 'aria-hidden': true, inert: '' }, inline([token], sectionJump, renderImage))
        if (link && !hasImage(token)) return h('a', { ...link, key: i }, inline([token], sectionJump, renderImage))
        switch (token.type) {
          case 'text': return token.text
          case 'break': return h('br', { key: i })
          case 'math': return h('span', { key: i, title: token.text }, token.mathml ? mathTree(token.mathml) : h('code', null, token.text))
          case 'link': {
            const attrs = token.href.startsWith('#')
              ? { href: token.href, onClick: (event) => { event.preventDefault(); try { sectionJump(decodeURIComponent(token.href.slice(1))) } catch { /* unmatched anchor */ } } }
              : { href: token.href, target: '_blank', rel: 'noopener noreferrer' }
            return hasImage(token) ? h(React.Fragment, { key: i }, inline(token.children, sectionJump, renderImage, hideText, attrs))
              : h('a', { ...attrs, key: i }, inline(token.children, sectionJump, renderImage))
          }
          case 'em': case 'strong': case 'code': case 'sub': case 'sup': return h(token.type, { key: i }, inline(token.children, sectionJump, renderImage, hideText, link))
          default: return null
        }
      })
    }
    function textOf(tokens = []) { return tokens.map(x => x.text ?? x.alt ?? (x.type === 'break' ? '\n' : textOf(x.children))).join('') }
    const paperTitleBlock = paper => ({ id: 'paper:title', type: 'section-title', inlines: [{ type: 'text', text: paper.title }] })
    const titleBlock = (section) => ({ id: `${section.id}:heading`, type: 'section-title', inlines: [{ type: 'text', text: section.title }] })
    function sectionUnits(section) {
      const units = section.title ? [titleBlock(section)] : []
      const visit = (blocks) => { for (const block of blocks) { if (block.type === 'list') for (const item of block.items) visit(item.blocks); else units.push(block) } }
      visit(section.blocks)
      return units
    }
    // The Host registry can disappear while a reader remains mounted. Only a
    // foreground lookup miss is safe to replay: it precedes all paid work.
    async function requestSpeech(args, job, pending, getPosition) {
      const { signal } = pending.cancel
      const input = { ...args, sourceFingerprint: fingerprintOf(job.block) }
      try { return await request('speech', input, signal) }
      catch (error) {
        signal.throwIfAborted()
        if (!pending.foreground || !['no_block', 'no_paper'].includes(error.code)) throw error
      }
      const { sessionId, paperId } = args
      let restored
      try { restored = await request('paper', { sessionId, paper: paperId }, signal) }
      catch (error) {
        signal.throwIfAborted()
        if (error.code === 'no_reader_session') throw error
        throw Object.assign(new Error('Paper restore failed'), { code: 'speech_restore' })
      }
      signal.throwIfAborted()
      const section = restored.sections?.find(item => item.id === job.sectionId)
      const block = args.blockId === 'paper:title' ? paperTitleBlock(restored)
        : section && sectionUnits(section).find(item => item.id === args.blockId)
      if (restored.id !== paperId || !block || JSON.stringify(block) !== JSON.stringify(job.block)) {
        throw Object.assign(new Error('Passage changed'), { code: 'no_block' })
      }
      // Restore the actual viewport, not a prefetched or off-screen paragraph.
      const position = getPosition()
      if (position) await request('position', { sessionId, paperId, ...position, language: args.language }, signal).catch(() => {})
      signal.throwIfAborted()
      return request('speech', { ...input, prefetch: false }, signal)
    }
    function readable(block) {
      if (block.type === 'math') return !!block.math.text
      if (block.type === 'figure') return !!textOf(block.caption).trim()
      if (block.type === 'table') return !!textOf(block.caption).trim()
      return block.type !== 'pre' && !!textOf(block.inlines).trim()
    }
    const CACHE_DB = 'dsh-arxiv-reader-cache'
    const CACHE_STORE = 'translations'
    const cacheDb = { promise: null }
    const cacheEncoder = (() => { try { return typeof TextEncoder === 'function' ? new TextEncoder() : null } catch { return null } })()

    function openTranslationCache() {
      if (cacheDb.promise) return cacheDb.promise
      cacheDb.promise = new Promise((resolve) => {
        let request
        try {
          if (typeof indexedDB === 'undefined' || !indexedDB) return resolve(null)
          request = indexedDB.open(CACHE_DB, 1)
        } catch { return resolve(null) }
        request.onupgradeneeded = () => {
          try {
            const db = request.result
            if (db.objectStoreNames.contains(CACHE_STORE)) return
            const store = db.createObjectStore(CACHE_STORE, { keyPath: 'key' })
            store.createIndex('paperId', 'paperId')
            store.createIndex('paperLanguageSignature', ['paperId', 'language', 'cacheSignature'])
            store.createIndex('updatedAt', 'updatedAt')
          } catch { /* An incompatible browser store leaves the reader usable. */ }
        }
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => resolve(null)
        request.onblocked = () => resolve(null)
      })
      return cacheDb.promise
    }

    const cacheRecordKey = (paperId, blockId, language, signature, fingerprint) =>
      [paperId, blockId, language, signature, fingerprint].join('\u001f')
    function fingerprintOf(block) {
      const text = JSON.stringify(block ?? null)
      let value = 2166136261
      for (let index = 0; index < text.length; index++) {
        value ^= text.charCodeAt(index)
        value = Math.imul(value, 16777619)
      }
      return (value >>> 0).toString(16)
    }
    const cacheMeasure = block => cacheEncoder ? cacheEncoder.encode(JSON.stringify(block ?? null)).length : JSON.stringify(block ?? null).length

    function cacheRequest(operation) {
      return new Promise((resolve) => {
        try { operation(resolve) } catch { resolve(undefined) }
      })
    }

    async function cacheReadPaper(paperId, language, signature, fingerprints, ttlDays = 0) {
      try {
        if (!signature) return new Map()
        const db = await openTranslationCache()
        if (!db) return new Map()
        const rows = await cacheRequest((resolve) => {
          const tx = db.transaction(CACHE_STORE, 'readonly')
          const request = tx.objectStore(CACHE_STORE).index('paperLanguageSignature').getAll(window.IDBKeyRange.only([paperId, language, signature]))
          request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : [])
          request.onerror = () => resolve([])
        })
        const days = Number(ttlDays)
        const ttlMs = Number.isFinite(days) && days > 0 ? Math.min(365, Math.floor(days)) * 86_400_000 : 0
        const now = Date.now()
        const found = new Map()
        for (const row of Array.isArray(rows) ? rows : []) {
          if (!row || typeof row.block !== 'object') continue
          if (ttlMs > 0 && now - (Number(row.updatedAt) || 0) > ttlMs) continue
          const fingerprint = fingerprints.get(row.blockId)
          if (fingerprint === undefined || row.fingerprint !== fingerprint) continue
          found.set(row.blockId, row.block)
        }
        return found
      } catch { return new Map() }
    }

    async function cacheWritePaper(paperId, language, signature, records) {
      try {
        if (!signature || records.length === 0) return false
        const db = await openTranslationCache()
        if (!db) return false
        const updatedAt = Date.now()
        return await cacheRequest((resolve) => {
          const tx = db.transaction(CACHE_STORE, 'readwrite')
          const store = tx.objectStore(CACHE_STORE)
          for (const record of records) {
            store.put({
              key: cacheRecordKey(paperId, record.blockId, language, signature, record.fingerprint),
              paperId, blockId: record.blockId, language, cacheSignature: signature,
              fingerprint: record.fingerprint, block: record.block, updatedAt,
            })
          }
          tx.oncomplete = () => resolve(true)
          tx.onerror = () => resolve(false)
          tx.onabort = () => resolve(false)
        })
      } catch { return false }
    }

    function cacheAllRows(db) {
      return cacheRequest((resolve) => {
        const tx = db.transaction(CACHE_STORE, 'readonly')
        const request = tx.objectStore(CACHE_STORE).getAll()
        request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : [])
        request.onerror = () => resolve([])
      })
    }

    function cacheDeleteKeys(db, keys) {
      return cacheRequest((resolve) => {
        const tx = db.transaction(CACHE_STORE, 'readwrite')
        const store = tx.objectStore(CACHE_STORE)
        for (const key of keys) store.delete(key)
        tx.oncomplete = () => resolve(true)
        tx.onerror = () => resolve(false)
        tx.onabort = () => resolve(false)
      })
    }

    async function cacheEvictBrowser(settings) {
      try {
        const db = await openTranslationCache()
        if (!db) return
        const rows = await cacheAllRows(db)
        if (!Array.isArray(rows) || rows.length === 0) return
        const size = Number(settings?.translationCacheMiB)
        const limit = (Number.isFinite(size) && size > 0 ? Math.min(1024, Math.max(4, size)) : 64) * 1024 * 1024
        const days = Number(settings?.translationCacheTtlDays)
        const ttlMs = Number.isFinite(days) && days > 0 ? Math.min(365, Math.floor(days)) * 86_400_000 : 0
        const now = Date.now()
        const measured = rows.map(row => ({ key: row.key, bytes: cacheMeasure(row.block), updatedAt: Number(row.updatedAt) || 0 }))
        let total = measured.reduce((sum, row) => sum + row.bytes, 0)
        const remove = new Set()
        if (ttlMs > 0) {
          for (const row of measured) if (now - row.updatedAt > ttlMs) { remove.add(row.key); total -= row.bytes }
        }
        if (total > limit) {
          for (const row of [...measured].sort((a, b) => a.updatedAt - b.updatedAt)) {
            if (total <= limit) break
            if (remove.has(row.key)) continue
            remove.add(row.key)
            total -= row.bytes
          }
        }
        if (remove.size) await cacheDeleteKeys(db, [...remove])
      } catch { /* The cache is optional. */ }
    }

    async function cacheStatsBrowser() {
      try {
        const db = await openTranslationCache()
        if (!db) return null
        const rows = await cacheAllRows(db)
        if (!Array.isArray(rows)) return null
        const papers = new Set()
        let bytes = 0
        for (const row of rows) { papers.add(row.paperId); bytes += cacheMeasure(row.block) }
        return { bytes, entries: rows.length, papers: papers.size }
      } catch { return null }
    }

    async function cacheClearBrowser(paperId = null) {
      try {
        const db = await openTranslationCache()
        if (!db) return 0
        if (paperId == null) {
          const rows = await cacheAllRows(db)
          const count = Array.isArray(rows) ? rows.length : 0
          await cacheRequest((resolve) => {
            const tx = db.transaction(CACHE_STORE, 'readwrite')
            tx.objectStore(CACHE_STORE).clear()
            tx.oncomplete = () => resolve(true)
            tx.onerror = () => resolve(false)
            tx.onabort = () => resolve(false)
          })
          return count
        }
        const keys = await cacheRequest((resolve) => {
          const tx = db.transaction(CACHE_STORE, 'readonly')
          const request = tx.objectStore(CACHE_STORE).index('paperId').getAllKeys(window.IDBKeyRange.only(paperId))
          request.onsuccess = () => resolve(Array.isArray(request.result) ? request.result : [])
          request.onerror = () => resolve([])
        })
        if (!Array.isArray(keys) || keys.length === 0) return 0
        await cacheDeleteKeys(db, keys)
        return keys.length
      } catch { return 0 }
    }

    function formatMiB(bytes) { return `${(bytes / (1024 * 1024)).toFixed(bytes ? 1 : 0)} MiB` }

    function ReaderSettings({ sessionId, paperId, t, loadModelCatalog, onSave, onClearTranslations, onClearPaperTranslations }) {
      const [settings, setSettings] = useState(null)
      const [availability, setAvailability] = useState(null)
      const [catalog, setCatalog] = useState({ state: 'loading', providers: [] })
      const [catalogRevision, setCatalogRevision] = useState(0)
      const modelHelpId = React.useId()
      useEffect(() => {
        const abort = new AbortController()
        setCatalog(previous => ({ ...previous, state: 'loading' }))
        loadModelCatalog().then(({ providers, failedProviders }) => {
          if (!abort.signal.aborted) setCatalog({ state: 'ready', providers, failedProviders })
        }).catch(() => {
          // A failed refresh is not an empty catalog. Keep the last successful choices.
          if (!abort.signal.aborted) setCatalog(previous => ({ ...previous, state: 'error' }))
        })
        return () => abort.abort()
      }, [loadModelCatalog, catalogRevision])
      const [audioStats, setAudioStats] = useState(null)
      const [workspaceStats, setWorkspaceStats] = useState(null)
      const [browserStats, setBrowserStats] = useState(null)
      const [notice, setNotice] = useState(null)
      const [busy, setBusy] = useState(false)
      const [confirm, setConfirm] = useState(null)
      const life = useRef()
      useEffect(() => {
        const abort = new AbortController()
        life.current = abort
        request('settings', {}, abort.signal).then((info) => { setSettings(info.settings); setAvailability(info) }).catch((e) => { if (!abort.signal.aborted) setNotice({ error: uiError(e, t) }) })
        if (sessionId) {
          request('audio_stats', { sessionId }, abort.signal).then(value => { if (!abort.signal.aborted) setAudioStats(value) }).catch(() => {})
          request('translation_stats', { sessionId }, abort.signal).then(value => { if (!abort.signal.aborted) setWorkspaceStats(value) }).catch(() => {})
        }
        cacheStatsBrowser().then(value => { if (!abort.signal.aborted) setBrowserStats(value) })
        return () => abort.abort()
      }, [sessionId])
      if (settings === null) return h('div', { className: 'dsh-arxiv-settings', role: notice ? 'alert' : 'status' }, notice?.error ?? t('opening'))
      const NUMERIC_FIELDS = [['preload', 0, 10], ['audioCacheMiB', 8, 4096], ['translationCacheMiB', 4, 1024], ['translationCacheTtlDays', 0, 365], ['translationPrefetchSections', 0, 10]]
      function clampNumber(value, min, max) {
        const numeric = Math.trunc(Number(value))
        return Number.isFinite(numeric) ? Math.min(max, Math.max(min, numeric)) : min
      }
      // Plain digit entry: no native spinner and no wheel-to-change behavior.
      function number(key, label, min, max) {
        return h('label', { key }, t(label), h('input', {
          type: 'text', inputMode: 'numeric', autoComplete: 'off', pattern: '[0-9]*',
          value: settings[key],
          onChange: (e) => {
            const digits = e.target.value.replace(/\D/gu, '')
            setSettings({ ...settings, [key]: digits === '' ? '' : Number(digits) })
          },
          onBlur: e => setSettings(old => ({ ...old, [key]: clampNumber(e.target.value, min, max) })),
        }))
      }
      function field(key, label, tag = 'input', props = {}, convert = value => value) {
        return h('label', { key }, t(label), h(tag, { ...props, value: settings[key], onChange: e => setSettings({ ...settings, [key]: convert(e.target.value) }) }, props.children))
      }
      function checkbox(key, label) {
        // Only the box itself toggles; the adjacent text is not a label for it.
        return h('div', { key, className: 'dsh-arxiv-check' },
          h('input', { type: 'checkbox', 'aria-label': t(label), checked: !!settings[key], onChange: e => setSettings({ ...settings, [key]: e.target.checked }) }),
          h('span', null, t(label)))
      }
      const nameCounts = new Map()
      for (const { models } of catalog.providers) {
        for (const { name } of models) nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1)
      }
      const selectedModel = settings.translationModel
      const listed = catalog.providers.some(provider => provider.models.some(model => `${provider.id}/${model.id}` === selectedModel))
      const catalogMessage = catalog.state === 'loading' ? 'modelsLoading' : catalog.state === 'error' ? 'model_catalog_failed' : !catalog.providers.length ? 'modelsEmpty' : catalog.failedProviders?.length ? 'modelsPartial' : null
      const storageOptions = [['both', 'storageBoth'], ['workspace', 'storageWorkspace'], ['browser', 'storageBrowser']]
      const matchOptions = [['prompt', 'matchPrompt'], ['language', 'matchLanguage'], ['strict', 'matchStrict']]
      const browserText = browserStats === null ? t('browserCacheUnavailable')
        : `${formatMiB(browserStats.bytes)} · ${browserStats.entries} ${t('cacheEntries')} · ${browserStats.papers} ${t('cachePapers')}`
      const workspaceText = workspaceStats === null ? '—'
        : workspaceStats.unavailable ? t('cacheUnavailable')
          : `${formatMiB(workspaceStats.bytes)} / ${formatMiB(workspaceStats.limitBytes)} · ${workspaceStats.entries} ${t('cacheEntries')} · ${workspaceStats.papers} ${t('cachePapers')}`
      async function refreshStats() {
        const signal = life.current?.signal
        const jobs = [cacheStatsBrowser().then(value => { if (!signal?.aborted) setBrowserStats(value) })]
        if (sessionId) {
          jobs.push(request('audio_stats', { sessionId }, signal).then(value => { if (!signal?.aborted) setAudioStats(value) }).catch(() => {}))
          jobs.push(request('translation_stats', { sessionId }, signal).then(value => { if (!signal?.aborted) setWorkspaceStats(value) }).catch(() => {}))
        }
        await Promise.all(jobs)
      }
      async function save(e) {
        e.preventDefault()
        setBusy(true)
        setNotice(null)
        try {
          const payload = { ...settings }
          for (const [key, min, max] of NUMERIC_FIELDS) payload[key] = clampNumber(payload[key], min, max)
          const signal = life.current.signal
          if (payload.translationModel && payload.translationModel !== availability.settings.translationModel) {
            const fresh = await loadModelCatalog().catch(() => { throw Object.assign(new Error(), { code: 'model_catalog_failed' }) })
            signal.throwIfAborted()
            if (!fresh.providers.some(group => group.models.some(model => `${group.id}/${model.id}` === payload.translationModel))) {
              const incomplete = fresh.failedProviders.includes(payload.translationModel.split('/')[0])
              throw Object.assign(new Error(), { code: incomplete ? 'model_catalog_failed' : 'translation_model_unavailable' })
            }
          }
          const result = await request('save_settings', { settings: payload }, signal)
          setAvailability(previous => ({ ...previous, settings: result.settings }))
          setSettings(result.settings); await onSave?.(result.settings); setNotice({ message: t('saved') })
          await cacheEvictBrowser(result.settings)
          await refreshStats()
        } catch (error) {
          if (!life.current?.signal.aborted) {
            const catalogError = ['translation_model_unavailable', 'model_catalog_failed'].includes(error?.code)
            setNotice({ error: catalogError ? t(error.code) : uiError(error, t) })
            if (catalogError) setCatalogRevision(n => n + 1)
          }
        } finally { if (!life.current?.signal.aborted) setBusy(false) }
      }
      async function clearAudio() {
        setBusy(true); setConfirm(null)
        try {
          await request('clear_audio', { sessionId }, life.current.signal)
          await refreshStats(); setNotice({ message: t('cleared') })
        } catch (error) { if (!life.current?.signal.aborted) setNotice({ error: uiError(error, t) }) }
        finally { if (!life.current?.signal.aborted) setBusy(false) }
      }
      async function clearAllTranslations() {
        setBusy(true); setConfirm(null); setNotice(null)
        try {
          if (onClearTranslations) await onClearTranslations()
          else await cacheClearBrowser()
          if (life.current?.signal.aborted) return
          await refreshStats()
          setNotice({ message: t(onClearTranslations ? 'allTranslationsCleared' : 'browserCacheCleared') })
        } catch (error) {
          if (!life.current?.signal.aborted) setNotice({ error: error?.code === 'translation_clear_failed' ? t('clearTranslationsFailed') : uiError(error, t) })
        } finally { if (!life.current?.signal.aborted) setBusy(false) }
      }
      async function clearPaperTranslations() {
        setBusy(true); setConfirm(null); setNotice(null)
        try {
          await onClearPaperTranslations?.()
          if (life.current?.signal.aborted) return
          await refreshStats()
          setNotice({ message: t('paperTranslationsCleared') })
        } catch (error) {
          if (!life.current?.signal.aborted) setNotice({ error: error?.code === 'translation_clear_failed' ? t('clearTranslationsFailed') : uiError(error, t) })
        } finally { if (!life.current?.signal.aborted) setBusy(false) }
      }
      function confirmable(id, label, confirmText, run) {
        if (confirm !== id) return h('button', { key: id, type: 'button', disabled: busy, onClick: () => setConfirm(id) }, t(label))
        return h('div', { key: id, className: 'dsh-arxiv-actions', role: 'group', 'aria-label': t(label) }, t(confirmText),
          h('button', { type: 'button', disabled: busy, onClick: run }, t(label)),
          h('button', { type: 'button', onClick: () => setConfirm(null) }, t('closeWord')))
      }
      return h('form', { className: 'dsh-arxiv-settings', onSubmit: save },
        h('strong', null, t('name')), field('targetLanguage', 'language', 'input', { required: true, maxLength: 35 }),
        h('div', { className: 'dsh-arxiv-model-picker' },
          field('translationModel', 'translateModel', 'select', { disabled: busy, 'aria-describedby': modelHelpId, children: [
            h('option', { key: 'inherit', value: '' }, t('followChatModel')),
            selectedModel && !listed && h('option', { key: 'unlisted', value: selectedModel, disabled: true }, catalog.state === 'ready' && !catalog.failedProviders?.includes(selectedModel.split('/')[0]) ? `${selectedModel} · ${t('modelNotListed')}` : selectedModel),
            ...catalog.providers.map(provider => h('optgroup', { key: `provider:${provider.id}`, label: provider.name }, provider.models.map(model =>
              h('option', { key: model.id, value: `${provider.id}/${model.id}` }, nameCounts.get(model.name) > 1 ? `${model.name} (${provider.id}/${model.id})` : model.name)))),
          ] }),
          h('button', { type: 'button', disabled: busy || catalog.state === 'loading', onClick: () => setCatalogRevision(n => n + 1) }, t('refreshModels')),
          h('div', { id: modelHelpId, className: 'dsh-arxiv-stats' }, t('translationModelHint'),
            h('div', { role: 'status' }, catalogMessage && t(catalogMessage)))),
        field('translationPrompt', 'translatePrompt', 'textarea', { maxLength: 6000 }),
        number('translationPrefetchSections', 'prefetchSections', 0, 10),
        h('div', { className: 'dsh-arxiv-cache' },
          h('strong', null, t('translationCache')),
          checkbox('translationCacheEnabled', 'cacheEnabled'),
          field('translationCacheStorage', 'cacheStorage', 'select', { children: storageOptions.map(([value, label]) => h('option', { key: value, value }, t(label))) }),
          field('translationCacheMatch', 'cacheMatch', 'select', { children: matchOptions.map(([value, label]) => h('option', { key: value, value }, t(label))) }),
          h('div', { className: 'dsh-arxiv-actions' }, number('translationCacheMiB', 'translationCacheMiB', 4, 1024), number('translationCacheTtlDays', 'cacheTtlDays', 0, 365)),
          sessionId && h('div', { className: 'dsh-arxiv-stats' }, `${t('workspaceCacheUsage')}: ${workspaceText}`),
          h('div', { className: 'dsh-arxiv-stats' }, `${t('browserCacheUsage')}: ${browserText}`),
          !sessionId && h('div', { className: 'dsh-arxiv-stats' }, t('cacheScopeNote')),
          h('div', { className: 'dsh-arxiv-actions' },
            paperId && onClearPaperTranslations && confirmable('paper', 'clearPaperTranslations', 'confirmClearPaper', clearPaperTranslations),
            confirmable('all', 'clearAllTranslations', 'confirmClearAll', clearAllTranslations))),
        field('narrationModel', 'speechModel', 'input', { placeholder: t('inherit'), maxLength: 220 }), field('narrationPrompt', 'speechPrompt', 'textarea', { maxLength: 6000 }),
        field('ttsService', 'tts', 'select', { children: h('option', { value: 'deepseek' }, 'DeepSeek TTS') }),
        field('voice', 'voice', 'select', { children: [h('option', { value: 'stella', key: 'stella' }, t('enVoice')), h('option', { value: 'tide', key: 'tide' }, t('enTide'))] }),
        number('preload', 'preload', 0, 10), number('audioCacheMiB', 'cacheLimit', 8, 4096),
        availability?.ttsReady === false && h('p', { className: 'dsh-arxiv-subtle' }, t('keyMissing')),
        availability?.writable === false && h('p', { className: 'dsh-arxiv-subtle' }, t('configUnavailable')),
        audioStats && h('div', null, h('div', { className: 'dsh-arxiv-stats' }, `${t('cacheUsage')}: ${audioStats.unavailable ? t('cacheUnavailable') : `${formatMiB(audioStats.bytes)} / ${formatMiB(audioStats.limitBytes)}`}`),
          !audioStats.unavailable && confirmable('audio', 'clear', 'confirmClear', clearAudio)),
        h('div', { className: 'dsh-arxiv-actions' }, h('button', { type: 'submit', disabled: busy || !availability?.writable }, t('save'))),
        notice && h('div', { role: notice.error ? 'alert' : 'status' }, notice.error ?? notice.message))
    }

    // Both entry points share one menu. The contents list replaces the root menu
    // instead of opening a flyout that could be clipped by the split pane.
    function ReaderMenu({ menu, t, sections, entries, close, go }) {
      const node = useRef(null)
      const [contents, setContents] = useState(false)
      const items = () => [...node.current.querySelectorAll('[role^="menuitem"]:not(:disabled)')]
      useLayoutEffect(() => {
        const popup = node.current, panel = popup.parentElement
        function place() {
          const rect = panel.getBoundingClientRect()
          const trigger = menu.origin.getBoundingClientRect()
          const x = menu.point ? menu.point.x : trigger.right - popup.offsetWidth
          const y = menu.point ? menu.point.y : trigger.bottom
          popup.style.left = `${Math.max(4, Math.min(x - rect.left, panel.clientWidth - popup.offsetWidth - 4))}px`
          popup.style.top = `${Math.max(4, Math.min(y - rect.top, panel.clientHeight - popup.offsetHeight - 4))}px`
        }
        place()
        popup.scrollTop = 0
        items()[0]?.focus({ preventScroll: true })
        const observer = new ResizeObserver(place)
        observer.observe(panel); observer.observe(popup)
        return () => observer.disconnect()
      }, [menu, contents])
      useEffect(() => {
        const outside = event => {
          if (!node.current?.contains(event.target) && !(menu.header && menu.origin.contains(event.target))) close(false)
        }
        document.addEventListener('pointerdown', outside, true)
        return () => document.removeEventListener('pointerdown', outside, true)
      }, [menu, close])
      const keyDown = event => {
        const list = items(), i = list.indexOf(document.activeElement)
        switch (event.key) {
          case 'Escape': if (contents) setContents(false); else close(); break
          case ' ': if (!event.target.matches('a[href]')) return; event.target.click(); break
          case 'Tab': close(); return // Continue normal tab order from the opener.
          case 'ArrowLeft': if (!contents) return; setContents(false); break
          case 'ArrowRight': if (!event.target.hasAttribute('data-contents')) return; setContents(true); break
          case 'ArrowDown': list[(i + 1) % list.length]?.focus(); break
          case 'ArrowUp': list[(i - 1 + list.length) % list.length]?.focus(); break
          case 'Home': list[0]?.focus(); break
          case 'End': list.at(-1)?.focus(); break
          default: return
        }
        event.preventDefault(); event.stopPropagation()
      }
      const item = (key, label, run, props = {}) => h('button', { key, type: 'button', role: 'menuitem', tabIndex: -1, onClick: run, ...props }, label)
      return h('div', { ref: node, className: 'dsh-arxiv-menu', role: 'menu', 'aria-label': t(contents ? 'contents' : menu.header ? 'more' : 'paperActions'), onKeyDown: keyDown,
        onBlur: event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) close(false) } },
        contents ? [item('back', `‹ ${t('backToActions')}`, () => setContents(false)), ...sections.map(section => item(`section:${section.id}`, section.title, () => { close(); go(section.id) }, { style: { paddingInlineStart: 10 + Math.min(3, Math.max(0, section.level - 1)) * 9 } }))] : entries.map(entry => {
          if (entry.key === 'separator') return h('div', { key: entry.key, role: 'separator' })
          if (entry.key === 'contents') return item(entry.key, `${t('contents')} ›`, () => setContents(true), { 'data-contents': '', disabled: !sections.length })
          if (entry.href) return h('a', { key: entry.key, role: 'menuitem', tabIndex: -1, href: entry.href, target: '_blank', rel: 'noopener noreferrer', onClick: () => close() }, entry.label)
          return item(entry.key, entry.label ?? t(entry.key), () => { close(); entry.run() }, { disabled: entry.disabled, title: entry.title, ...(entry.checked === undefined ? {} : { role: 'menuitemradio', 'aria-checked': entry.checked }) })
        }))
    }

    function Reader({ sessionId, inputActions, t, chatHidden, setChatHidden, loadModelCatalog, chats, view, paperWidth }) {
      const handoff = chats.pendingFor(sessionId)
      const [inherited] = useState(!!handoff)
      const [papers, setPapers] = useState(() => handoff?.papers ?? [])
      const [activeId, setActive] = useState(view.active)
      const [input, setInput] = useState('')
      const [loading, setLoading] = useState(!inherited && !!view.ids.length)
      const [creating, setCreating] = useState(false)
      const snapshot = useRef(null)
      const failedRestore = useRef(false)
      const [openError, setOpenError] = useState(null)
      const [notice, setNotice] = useState('')
      const [settings, setSettings] = useState(() => handoff?.settings ?? null)
      const [showSettings, setShowSettings] = useState(false)
      const [translated, setTranslated] = useState(view.translated)
      const [lang, setLang] = useState(() => handoff?.lang ?? 'zh')
      const [sectionIndex, setSectionIndex] = useState(0)
      const [position, setPosition] = useState(null)
      const [inFlight, setInFlight] = useState(() => new Set())
      const [translations, setTranslations] = useState(() => handoff?.translations ?? {})
      const [translateAll, setTranslateAll] = useState(() => handoff?.translateAll ?? false)
      const [prefetchFrom, setPrefetchFrom] = useState(null)
      const [pick, setPick] = useState(false)
      const [player, setPlayer] = useState(() => view.playback[activeId] ? { id: view.playback[activeId], phase: 'paused' } : null)
      const [rate, setRate] = useState(view.rate)
      const scroll = useRef(null)
      const lifetime = useRef(null)
      const translationRun = useRef(null)
      const manualTranslations = useRef(new Map())
      const [translationRevision, setTranslationRevision] = useState(0)
      const [clearingTranslations, setClearingTranslations] = useState(false)
      const [backfill, setBackfill] = useState(null)
      const speech = useRef({ epoch: 0, requests: new Map(), audio: null, objectUrl: null, follow: true })
      const paper = papers.find(value => value.id === activeId)
      const target = translated ? lang : null
      const positions = useRef(null)
      if (!positions.current) positions.current = new Map(Object.entries(view.positions))
      const transValues = useRef(translations)
      transValues.current = translations
      const [menu, setMenu] = useState(null)
      const headerAction = useRef(null)
      // An async open/restore can change the paper while its menu is showing.
      useEffect(() => { setMenu(null) }, [activeId])
      const closeMenu = React.useCallback((restore = true) => {
        setMenu(null)
        if (restore) menu?.origin.focus({ preventScroll: true })
      }, [menu])
      const playingState = useRef(player)
      playingState.current = player
      const lastPlayback = useRef(null)
      if (!lastPlayback.current) lastPlayback.current = new Map(Object.entries(view.playback))
      const queuedQuote = useRef(null)
      useLayoutEffect(() => {
        if (chatHidden || queuedQuote.current === null) return
        const text = queuedQuote.current
        queuedQuote.current = null
        setNotice(t(inputActions?.insertQuote(text) ? 'quoted' : 'quoteFailed'))
      }, [chatHidden, inputActions, t])
      const units = useMemo(() => !paper ? [] : [
        { sectionId: paper.sections[0]?.id, block: paperTitleBlock(paper) },
        ...paper.sections.flatMap(section => /^(?:\s*\d+[.\s]*)?(references|bibliography|参考文献)$/iu.test(section.title.trim())
          ? [] : sectionUnits(section).filter(readable).map(block => ({ sectionId: section.id, block }))),
      ], [paper])
      const sourceByBlock = useMemo(() => new Map(units.map(({ block }) => [block.id, block])), [units])
      const runtime = useRef(null)
      runtime.current = { activeId, units, target, rate, preload: settings?.preload ?? 3 }
      // Cache layers follow the saved preferences; an unavailable workspace
      // degrades to the browser layer instead of failing the reader.
      const browserCacheActive = settings?.translationCacheEnabled !== false && settings?.translationCacheStorage !== 'workspace'
      const workspaceCacheActive = settings?.translationCacheEnabled !== false && settings?.translationCacheStorage !== 'browser'
      function rememberTranslation(paperId, language, blockId, source, value) {
        if (!browserCacheActive || !backfill?.signature) return
        void cacheWritePaper(paperId, language, backfill.signature, [{ blockId, fingerprint: fingerprintOf(source), block: value }])
          .then(() => cacheEvictBrowser(settings))
      }
      const clearAudio = () => {
        const engine = speech.current
        if (engine.audio) {
          engine.audio.onended = null; engine.audio.onerror = null
          engine.audio.pause(); engine.audio.removeAttribute('src'); engine.audio.load()
          engine.audio = null
        }
        if (engine.objectUrl) { URL.revokeObjectURL(engine.objectUrl); engine.objectUrl = null }
      }
      const cancelSpeech = () => {
        const engine = speech.current
        engine.epoch++
        for (const pending of engine.requests.values()) pending.cancel.abort()
        engine.requests.clear()
        clearAudio()
      }
      function stopTranslationRequests() {
        translationRun.current?.abort()
        for (const pending of manualTranslations.current.values()) pending.abort()
        manualTranslations.current.clear()
      }
      function resetTranslation(keepCompleted) {
        stopTranslationRequests()
        if (target) {
          cancelSpeech()
          setPlayer(current => current ? { id: current.id, phase: 'paused' } : null)
          lastPlayback.current.clear()
        }
        setInFlight(new Set())
        setTranslateAll(false)
        setPrefetchFrom(null)
        setTranslations(old => keepCompleted ? Object.fromEntries(Object.entries(old).filter(([, entry]) => !!entry.block)) : {})
        setTranslationRevision(revision => revision + 1)
      }
      async function clearTranslationCache(paperId = null) {
        const signal = lifetime.current?.signal
        if (!signal) return { removed: 0, persisted: false }
        setClearingTranslations(true)
        try {
          const args = { sessionId }
          if (paperId) args.paperId = paperId
          let workspace
          try { workspace = await request('clear_translations', args, signal) }
          catch (error) { if (!paperId) throw error; workspace = { removed: 0, persisted: false } }
          if (browserCacheActive) await cacheClearBrowser(paperId)
          if (signal.aborted) return workspace
          if (paperId) {
            const prefix = `${paperId}\u001f`
            for (const [key, controller] of manualTranslations.current) {
              if (key.startsWith(prefix)) { controller.abort(); manualTranslations.current.delete(key) }
            }
            setTranslations(old => Object.fromEntries(Object.entries(old).filter(([key]) => !key.startsWith(prefix))))
            if (paper?.id === paperId) cancelSpeech()
            setTranslationRevision(revision => revision + 1)
          } else {
            resetTranslation(false)
          }
          return workspace ?? { removed: 0, persisted: false }
        } finally { if (!signal.aborted) setClearingTranslations(false) }
      }
      useEffect(() => {
        const controller = new AbortController()
        lifetime.current = controller
        chats.consumed(sessionId)
        if (!settings) request('settings', {}, controller.signal).then(info => {
          if (!controller.signal.aborted) { setSettings(info.settings); setLang(info.settings.targetLanguage) }
        }).catch((e) => { if (!controller.signal.aborted) { setSettings({}); setNotice(uiError(e, t)) } })
        async function restore() {
          if (inherited || !view.ids.length) return
          setLoading(true)
          let next = []
          try {
            for (const id of view.ids) {
              if (controller.signal.aborted) return
              try { const loaded = await request('paper', { sessionId, paper: id }, controller.signal); if (!next.some(item => item.id === loaded.id)) next = [...next, loaded] }
              catch (e) { if (!controller.signal.aborted) { failedRestore.current = true; setNotice(uiError(e, t)) } }
            }
            if (controller.signal.aborted) return
            const active = next.find(value => value.id === view.active)?.id ?? next[0]?.id ?? null
            setPapers(next); setActive(active)
            if (active !== view.active) setPlayer(null)
          } finally { if (!controller.signal.aborted) setLoading(false) }
        }
        void restore()
        return () => { controller.abort(); stopTranslationRequests(); cancelSpeech() }
      }, [sessionId])

      useEffect(() => {
        if (!showSettings) return
        const current = playingState.current
        stopTranslationRequests()
        setTranslations(old => Object.fromEntries(Object.entries(old).filter(([, entry]) => !entry.retrying)))
        cancelSpeech(); setPick(false)
        if (current && current.phase !== 'end') setPlayer({ id: current.id, phase: 'paused' })
      }, [showSettings])

      function findReaderElement(box, attribute, id) {
        if (!box || !id) return null
        if (typeof window.CSS?.escape === 'function') return box.querySelector(`[${attribute}="${window.CSS.escape(id)}"]`)
        return Array.from(box.querySelectorAll(`[${attribute}]`)).find(node => node.getAttribute(attribute) === id) ?? null
      }
      const element = id => findReaderElement(scroll.current, 'data-passage', id)
      function go(id, offset = 12) {
        if (!id || !scroll.current) return
        const direct = element(id) ?? findReaderElement(scroll.current, 'data-paper-anchor', id)
        if (direct) scroll.current.scrollTop += direct.getBoundingClientRect().top - scroll.current.getBoundingClientRect().top - offset
      }
      function visiblePassage() {
        const box = scroll.current
        if (!box || !paper) return null
        const top = box.getBoundingClientRect().top
        const node = [...box.querySelectorAll('[data-passage]')].find(item => item.getBoundingClientRect().bottom > top + 20)
        if (!node) return null
        return { id: node.dataset.passage, sectionId: node.closest('[data-section]')?.dataset.section, offset: node.getBoundingClientRect().top - top }
      }
      function detectPosition(event) {
        const box = scroll.current
        const anchor = visiblePassage()
        if (!anchor) return
        setPosition(anchor.id)
        positions.current.set(paper.id, anchor)
        const index = anchor.sectionId === undefined ? 0 : paper.sections.findIndex(section => section.id === anchor.sectionId)
        if (index >= 0) {
          setSectionIndex(index)
          if (event && translated) {
            const next = paper.sections[index + 1]
            const nextTop = next && findReaderElement(box, 'data-section', next.id)?.getBoundingClientRect().top
            if (nextTop !== undefined && box.scrollTop > 0 && nextTop - box.getBoundingClientRect().top - 20 < 2 * box.clientHeight) setPrefetchFrom(index)
          }
        }
      }
      useLayoutEffect(() => {
        if (!paper || showSettings) return
        const saved = positions.current.get(paper.id)
        if (saved) go(saved.id, saved.offset)
        else if (scroll.current) scroll.current.scrollTop = 0
        detectPosition()
      }, [paper, translated, showSettings])
      useEffect(() => {
        if (loading && !paper) return
        const controller = new AbortController()
        // Coalesce continuous scroll snapshots before sending them to the Host.
        const update = () => request('position', { sessionId, paperId: paper?.id ?? null, sectionId: paper?.sections[sectionIndex]?.id, blockId: position, language: target }, controller.signal).catch(() => {})
        const timer = setTimeout(update, 50)
        return () => { clearTimeout(timer); controller.abort() }
      }, [paper, sectionIndex, position, target, sessionId, loading])


      const transKey = (paperId, language, id) => `${paperId}\u001f${language}\u001f${id}`
      // Restore every cached passage before any model request starts, merging
      // the workspace copy with the browser copy in both directions.
      useEffect(() => {
        if (!paper || !translated || showSettings || !settings) return
        const controller = new AbortController()
        const key = `${paper.id}\u001f${lang}`
        setBackfill(null)
        async function restore() {
          let signature = null
          let workspaceBlocks = new Map()
          let workspaceAvailable = false
          let workspaceError = false
          try {
            const info = await request('cached_translations', { sessionId, paperId: paper.id, language: lang }, controller.signal)
            if (controller.signal.aborted) return
            signature = typeof info?.cacheSignature === 'string' ? info.cacheSignature : null
            workspaceAvailable = info?.workspaceAvailable === true
            workspaceBlocks = new Map((Array.isArray(info?.blocks) ? info.blocks : [])
              .filter(entry => entry && typeof entry.id === 'string' && entry.block)
              .map(entry => [entry.id, entry.block]))
          } catch { if (controller.signal.aborted) return }
          const fingerprints = new Map([...sourceByBlock].map(([id, block]) => [id, fingerprintOf(block)]))
          let browserBlocks = new Map()
          if (browserCacheActive && signature) {
            browserBlocks = await cacheReadPaper(paper.id, lang, signature, fingerprints, settings?.translationCacheTtlDays)
            if (controller.signal.aborted) return
          }
          const merged = new Map([...browserBlocks, ...workspaceBlocks])
          if (controller.signal.aborted) return
          setTranslations(old => {
            let changed = false
            const next = { ...old }
            for (const [id, block] of merged) {
              const cacheKey = transKey(paper.id, lang, id)
              if (next[cacheKey]?.block) continue
              next[cacheKey] = { block }
              changed = true
            }
            return changed ? next : old
          })
          // Synchronize workspace hits into the browser layer.
          if (browserCacheActive && workspaceCacheActive && signature) {
            const missing = [...workspaceBlocks]
              .filter(([id]) => !browserBlocks.has(id) && fingerprints.has(id))
              .map(([id, block]) => ({ blockId: id, fingerprint: fingerprints.get(id), block }))
            if (missing.length) void cacheWritePaper(paper.id, lang, signature, missing).then(() => cacheEvictBrowser(settings))
          }
          setBackfill({
            key, signature, workspaceAvailable, workspaceError,
            storage: settings?.translationCacheStorage ?? 'both',
            enabled: settings?.translationCacheEnabled !== false,
          })
        }
        void restore()
        return () => controller.abort()
      }, [paper?.id, translated, lang, settings, sessionId, showSettings, translationRevision, sourceByBlock, browserCacheActive, workspaceCacheActive])
      useEffect(() => {
        if (!paper || !translated || showSettings || clearingTranslations) return
        if (backfill?.key !== `${paper.id}\u001f${lang}`) return
        const operation = new AbortController()
        translationRun.current = operation
        const current = paper.sections[sectionIndex]
        // 0 disables look-ahead; N caps the sections prefetched once the
        // reader scrolls close to the next one. Whole-paper translation still
        // queues every remaining section.
        const configuredPrefetch = Number(settings?.translationPrefetchSections)
        const prefetchCount = Number.isInteger(configuredPrefetch) ? Math.min(10, Math.max(0, configuredPrefetch)) : 1
        const ahead = paper.sections.slice(sectionIndex + 1, sectionIndex + 1 + (translateAll ? paper.sections.length : prefetchCount))
        const ordered = [...new Set([current, ...(prefetchFrom === sectionIndex || translateAll ? ahead : []), ...(translateAll ? paper.sections : [])].filter(Boolean))]
        const jobs = [{ block: { id: 'paper:title' }, prefetch: false }, ...ordered.flatMap(section => sectionUnits(section).filter(block => !['math', 'pre'].includes(block.type)).map(block => ({ block, prefetch: section !== current })))]
        setInFlight(new Set())
        // Foreground and prefetched passages run in parallel. One slot is
        // reserved for prefetched sections so they advance alongside the
        // current section instead of waiting for it to finish; a finished
        // worker picks up whatever remains.
        const foregroundJobs = jobs.filter(job => !job.prefetch)
        const backgroundJobs = jobs.filter(job => job.prefetch)
        let foregroundCursor = 0
        let backgroundCursor = 0
        const takeForeground = () => foregroundCursor < foregroundJobs.length ? foregroundJobs[foregroundCursor++] : null
        const takeBackground = () => backgroundCursor < backgroundJobs.length ? backgroundJobs[backgroundCursor++] : null
        async function worker(role) {
          while (!operation.signal.aborted) {
            const job = (role === 'background' ? takeBackground() : takeForeground()) ?? (role === 'background' ? takeForeground() : takeBackground())
            if (!job) return
            const { block, prefetch } = job
            const key = transKey(paper.id, lang, block.id)
            if (transValues.current[key]?.block || manualTranslations.current.has(key)) continue
            if (transValues.current[key]?.error && !translateAll) continue
            setInFlight(old => new Set(old).add(block.id))
            try {
              const value = await request('translate', { sessionId, paperId: paper.id, blockId: block.id, language: lang, prefetch }, operation.signal)
              if (!operation.signal.aborted) {
                setTranslations(old => ({ ...old, [key]: { block: value } }))
                rememberTranslation(paper.id, lang, block.id, sourceByBlock.get(block.id) ?? block, value)
              }
            } catch (error) {
              if (operation.signal.aborted) return
              if (error.code === 'translation_reset') { operation.abort(); setInFlight(new Set()); setTranslateAll(false); return }
              setTranslations(old => ({ ...old, [key]: { error } }))
            } finally {
              if (!operation.signal.aborted) {
                setInFlight((old) => {
                  if (!old.has(block.id)) return old
                  const next = new Set(old)
                  next.delete(block.id)
                  return next
                })
              }
            }
          }
        }
        const totalWorkers = Math.min(TRANSLATION_CONCURRENCY, jobs.length)
        const backgroundWorkers = backgroundJobs.length === 0 ? 0
          : foregroundJobs.length === 0 ? totalWorkers : Math.min(1, totalWorkers - 1)
        const roles = [
          ...Array(Math.max(0, totalWorkers - backgroundWorkers)).fill('foreground'),
          ...Array(backgroundWorkers).fill('background'),
        ]
        void Promise.all(roles.map(role => worker(role)))
          .finally(() => { if (!operation.signal.aborted) { setInFlight(new Set()); if (translateAll) setTranslateAll(false) } })
        return () => operation.abort()
      }, [paper, translated, lang, sectionIndex, prefetchFrom, translateAll, sessionId, settings, showSettings, clearingTranslations, translationRevision, backfill, sourceByBlock, browserCacheActive])
      async function retryTranslation(block, e) {
        e?.stopPropagation()
        if (!paper || clearingTranslations) return
        const key = transKey(paper.id, lang, block.id)
        if (manualTranslations.current.has(key)) return
        const controller = new AbortController()
        manualTranslations.current.set(key, controller)
        setTranslations(old => ({ ...old, [key]: { retrying: true } }))
        try {
          const value = await request('translate', { sessionId, paperId: paper.id, blockId: block.id, language: lang }, controller.signal)
          if (!controller.signal.aborted) {
            setTranslations(old => ({ ...old, [key]: { block: value } }))
            rememberTranslation(paper.id, lang, block.id, sourceByBlock.get(block.id) ?? block, value)
          }
        } catch (error) {
          if (!controller.signal.aborted) {
            if (error.code === 'translation_reset') setTranslations(old => Object.fromEntries(Object.entries(old).filter(([id]) => id !== key)))
            else setTranslations(old => ({ ...old, [key]: { error } }))
          }
        } finally {
          if (manualTranslations.current.get(key) === controller) manualTranslations.current.delete(key)
        }
      }
      function dismissTranslationError(block) {
        if (!paper) return
        const key = transKey(paper.id, lang, block.id)
        setTranslations((old) => {
          const entry = old[key]
          if (!entry?.error) return old
          const next = { ...old }
          if (entry.block) next[key] = { block: entry.block }
          else delete next[key]
          return next
        })
      }
      function invalidateSpeech(blockId) {
        const engine = speech.current
        const pending = engine.requests.get(blockId)
        if (pending) { pending.cancel.abort(); engine.requests.delete(blockId) }
        if (playingState.current?.id !== blockId) return
        // Pause smoothly instead of narrating a translation that no longer exists.
        engine.epoch++
        clearAudio()
        setPlayer({ id: blockId, phase: 'paused' })
      }
      async function retranslate(block, e) {
        e?.preventDefault?.()
        e?.stopPropagation?.()
        if (!paper || clearingTranslations || pick) return
        const key = transKey(paper.id, lang, block.id)
        if (manualTranslations.current.has(key)) return
        const controller = new AbortController()
        manualTranslations.current.set(key, controller)
        // Keep the previous translation visible while the forced request runs.
        setTranslations(old => ({ ...old, [key]: { ...old[key], redoing: true, error: undefined } }))
        try {
          const value = await request('translate', { sessionId, paperId: paper.id, blockId: block.id, language: lang, prefetch: false, force: true }, controller.signal)
          if (controller.signal.aborted) return
          setTranslations(old => ({ ...old, [key]: { block: value } }))
          rememberTranslation(paper.id, lang, block.id, sourceByBlock.get(block.id) ?? block, value)
          invalidateSpeech(block.id)
        } catch (error) {
          if (controller.signal.aborted) return
          if (error.code === 'translation_reset') {
            setTranslations((old) => {
              const next = { ...old }
              delete next[key]
              return next
            })
          } else {
            setTranslations(old => ({ ...old, [key]: { ...old[key], redoing: false, error } }))
          }
        } finally {
          if (manualTranslations.current.get(key) === controller) manualTranslations.current.delete(key)
        }
      }

      function readingView() {
        const ids = papers.map(item => item.id)
        const playback = new Map(lastPlayback.current)
        const current = playingState.current
        if (current && current.phase !== 'end') playback.set(activeId, current.id)
        else playback.delete(activeId)
        const forOpenTabs = map => Object.fromEntries(ids.filter(id => map.has(id)).map(id => [id, map.get(id)]))
        return { ids, active: activeId, width: paperWidth, translated, rate, positions: forOpenTabs(positions.current), playback: forOpenTabs(playback) }
      }
      useLayoutEffect(() => {
        snapshot.current = () => {
          const anchor = visiblePassage()
          if (anchor) positions.current.set(activeId, anchor)
          return { view: readingView(), papers, settings, lang, translations, translateAll, failedRestore: failedRestore.current }
        }
      })
      // Keep the previous bookmarks if a temporary load error hid some tabs.
      useEffect(() => {
        if (loading || failedRestore.current) return
        const save = () => saveTabs(sessionId, readingView())
        save()
        window.addEventListener('pagehide', save)
        return () => window.removeEventListener('pagehide', save)
      }, [sessionId, papers, activeId, translated, rate, paperWidth, loading])
      useEffect(() => () => {
        if (!failedRestore.current && snapshot.current) {
          const saved = snapshot.current()
          if (saved.papers.length || !saved.view.active) saveTabs(sessionId, saved.view)
        }
      }, [sessionId])

      async function newChat() {
        const signal = lifetime.current?.signal
        if (!signal || signal.aborted || loading || creating) return
        setCreating(true); setNotice(''); setMenu(null)
        try {
          await chats.start(sessionId, () => snapshot.current(), signal, () => inputActions?.persistDraft?.())
        } catch (error) {
          if (!signal.aborted && error.name !== 'AbortError') setNotice(t(error.code === 'inheritFailed' ? 'inheritFailed' : 'newChatFailed'))
        } finally {
          if (!signal.aborted) setCreating(false)
        }
      }
      function pickTab(id) {
        setShowSettings(false)
        if (activeId === id) return
        const previous = playingState.current
        if (activeId && previous && previous.phase !== 'end') lastPlayback.current.set(activeId, previous.id)
        else lastPlayback.current.delete(activeId)
        const resumeAt = lastPlayback.current.get(id)
        cancelSpeech(); setPlayer(resumeAt ? { id: resumeAt, phase: 'paused' } : null); setPick(false); setTranslateAll(false); setPrefetchFrom(null); setSectionIndex(0); setPosition(null); setActive(id)
      }
      function closePaper(id) {
        failedRestore.current = false
        const remaining = papers.filter(value => value.id !== id)
        const next = activeId === id ? remaining[Math.min(papers.findIndex(value => value.id === id), remaining.length - 1)]?.id ?? null : activeId
        // A closed tab must not keep a manual re-translation request alive.
        for (const [key, controller] of manualTranslations.current) {
          if (key.startsWith(`${id}\u001f`)) { controller.abort(); manualTranslations.current.delete(key) }
        }
        if (id === activeId) pickTab(next)
        lastPlayback.current.delete(id); positions.current.delete(id)
        setTranslations(old => Object.fromEntries(Object.entries(old).filter(([key]) => !key.startsWith(`${id}\u001f`))))
        setPapers(remaining)
        void request('close', { sessionId, paperId: id }, lifetime.current?.signal).catch(() => {})
      }
      async function openPaper(e) {
        e.preventDefault()
        if (!input.trim() || loading || creating) return
        setOpenError(null); setLoading(true); setNotice('')
        try {
          const opened = await request('paper', { sessionId, paper: input }, lifetime.current.signal)
          failedRestore.current = false
          const next = [...papers.filter(value => value.id !== opened.id), opened].slice(-12)
          setInput(''); setPapers(next); pickTab(opened.id)
        } catch (error) { if (!lifetime.current?.signal.aborted) setOpenError({ error, fallback: inputPdf(input) }) }
        finally { if (!lifetime.current?.signal.aborted) setLoading(false) }
      }

      function setView(state) {
        if (translated === state) return
        const anchor = visiblePassage()
        if (anchor) positions.current.set(paper.id, anchor)
        setTranslated(state); setTranslateAll(false); setPrefetchFrom(null); setPick(false)
        if (playingState.current) { cancelSpeech(); setPlayer({ id: playingState.current.id, phase: 'paused' }) }
      }
      async function voiceSettings(next) {
        // Only translation-affecting changes invalidate the in-memory view;
        // audio-only settings keep completed translations on screen.
        const keys = ['targetLanguage', 'translationModel', 'translationPrompt', 'translationCacheEnabled', 'translationCacheStorage', 'translationCacheMatch']
        const translationChanged = keys.some(key => (settings?.[key] ?? null) !== (next?.[key] ?? null))
        cancelSpeech(); stopTranslationRequests(); setPlayer(null); setNotice('')
        if (translationChanged) { setTranslations({}); setBackfill(null) }
        setLang(next.targetLanguage)
        const signal = lifetime.current?.signal
        // Applying persisted settings can restart the Host plugin. Rewarm its
        // session paper registry with the same versioned tabs before resuming.
        try {
          for (const item of papers) await request('paper', { sessionId, paper: item.id }, signal)
          if (paper) await request('position', { sessionId, paperId: paper.id, sectionId: paper.sections[sectionIndex]?.id, blockId: position, language: translated ? next.targetLanguage : null }, signal)
        } catch (error) { if (!signal?.aborted) setNotice(uiError(error, t)) }
        if (!signal?.aborted) setSettings(next)
      }
      function prepare(index, current, prefetch) {
        const job = current.units[index]
        if (!job) return null
        const key = job.block.id
        const engine = speech.current
        const saved = engine.requests.get(key)
        if (saved) {
          if (!prefetch) saved.foreground = true
          return saved.promise
        }
        const cancel = new AbortController()
        const pending = { cancel, foreground: !prefetch }
        const args = { sessionId, paperId: current.activeId, blockId: key, language: current.target, prefetch }
        const promise = requestSpeech(args, job, pending, () => {
          const anchor = visiblePassage()
          return anchor && { sectionId: anchor.sectionId, blockId: anchor.id }
        })
          .then(value => {
            if (!Array.isArray(value.waves) || value.waves.length === 0) throw new Error('No audio')
            return value.waves
          }).catch((error) => { if (engine.requests.get(key)?.cancel === cancel) engine.requests.delete(key); throw error })
        pending.promise = promise
        engine.requests.set(key, pending)
        // Prefetch must not create an unhandled rejection before playback reaches it.
        if (prefetch) promise.catch(() => {})
        return promise
      }
      function fill(index, current) {
        const nearby = new Set(current.units.slice(index, index + 1 + current.preload).map(value => value.block.id))
        for (const [id, pending] of speech.current.requests) {
          if (!nearby.has(id)) { pending.cancel.abort(); speech.current.requests.delete(id) }
        }
        for (let i = 1; i <= current.preload; i++) prepare(index + i, current, true)
      }
      async function speak(id, continueRun = false) {
        const current = runtime.current
        const index = current.units.findIndex(value => value.block.id === id)
        if (index < 0) return
        const engine = speech.current
        if (!continueRun) {
          engine.follow = true
          // Preserve an already prepared target when jumping; drop unrelated work.
          const targetRequest = engine.requests.get(id)
          for (const [key, pending] of engine.requests) if (key !== id) pending.cancel.abort()
          engine.requests.clear()
          if (targetRequest) engine.requests.set(id, targetRequest)
        }
        clearAudio()
        const epoch = ++engine.epoch
        setPlayer({ id, phase: 'preparing' })
        if (engine.follow) go(id)
        try {
          const urls = await prepare(index, current, false)
          if (engine.epoch !== epoch) return
          let clip = 0
          const play = () => {
            if (engine.epoch !== epoch) return
            clearAudio()
            const decoded = Uint8Array.from(atob(urls[clip]), c => c.charCodeAt(0))
            engine.objectUrl = URL.createObjectURL(new Blob([decoded], { type: 'audio/wav' }))
            const audio = new Audio(engine.objectUrl)
            engine.audio = audio
            audio.playbackRate = runtime.current.rate
            audio.onended = () => {
              if (engine.epoch !== epoch) return
              if (++clip < urls.length) { play(); return }
              const next = current.units[index + 1]?.block.id
              if (next) void speak(next, true)
              else { cancelSpeech(); setPlayer({ id, phase: 'end' }) }
            }
            audio.onerror = () => { if (engine.epoch === epoch) setPlayer({ id, phase: 'error', error: t('ttsError') }) }
            audio.play().then(() => {
              if (engine.epoch !== epoch || engine.audio !== audio) return
              setPlayer({ id, phase: 'playing' }); fill(index, current)
            }).catch((error) => {
              if (engine.epoch === epoch) {
                const blocked = error?.name === 'NotAllowedError'
                setPlayer({ id, phase: blocked ? 'paused' : 'error', error: t(blocked ? 'audioBlocked' : 'ttsError') })
              }
            })
          }
          play()
        } catch (error) { if (engine.epoch === epoch) setPlayer({ id, phase: 'error', error: speechError(error, t) }) }
      }
      function pauseOrResume() {
        if (!player) return
        const engine = speech.current
        if (player.phase === 'playing') { engine.audio?.pause(); setPlayer({ id: player.id, phase: 'paused' }); return }
        if (player.phase === 'preparing') { cancelSpeech(); setPlayer({ id: player.id, phase: 'paused' }); return }
        const audio = engine.audio
        if (audio && player.phase === 'paused') audio.play().then(() => { if (engine.audio === audio) { setPlayer({ id: player.id, phase: 'playing' }); fill(units.findIndex(value => value.block.id === player.id), runtime.current) } }).catch((error) => {
          if (engine.audio !== audio) return
          const blocked = error?.name === 'NotAllowedError'
          setPlayer({ id: player.id, phase: blocked ? 'paused' : 'error', error: t(blocked ? 'audioBlocked' : 'ttsError') })
        })
        else void speak(player.id)
      }
      function changeRate(e) {
        const value = Number(e.target.value)
        setRate(value)
        if (speech.current.audio) speech.current.audio.playbackRate = value
      }
      function walk(delta) {
        const next = units[units.findIndex(value => value.block.id === player?.id) + delta]
        if (next) void speak(next.block.id)
      }
      function choosePassage(e) {
        if (!pick) return
        if (e.key !== undefined && !['Enter', ' '].includes(e.key)) return
        const node = e.target.closest?.('[data-readable]')
        if (!node || !scroll.current?.contains(node)) return
        if (e.target.closest?.('button,.dsh-arxiv-image a')) return
        e.stopPropagation(); e.preventDefault(); setPick(false); void speak(node.dataset.passage)
      }
      useEffect(() => {
        if (!pick) return
        const esc = (event) => { if (event.key === 'Escape') setPick(false) }
        window.addEventListener('keydown', esc)
        return () => window.removeEventListener('keydown', esc)
      }, [pick])

      function selectedQuote() {
        const selected = window.getSelection()
        const box = scroll.current
        if (!selected || !selected.rangeCount || selected.isCollapsed || !box?.contains(selected.anchorNode) || !box.contains(selected.focusNode)) return null
        const start = selected.getRangeAt(0).startContainer
        const sectionId = (start.nodeType === 1 ? start : start.parentElement)?.closest('[data-section]')?.dataset.section
        const section = paper?.sections.find(value => value.id === sectionId)
        const text = selected.toString()
        if (!text.trim() || !paper) return null
        const label = `${paper.title.slice(0, 250)} · arXiv:${paper.id}${section?.title ? ` · ${section.title.slice(0, 140)}` : ''}`
        return { text, citation: `${label}\n${paper.htmlUrl}${sectionId ? `#${sectionId}` : ''}\n\n${text.trim().slice(0, 6000)}` }
      }
      function quote(quoteText) {
        if (!quoteText) return
        if (chatHidden) { queuedQuote.current = quoteText; setChatHidden(false); return }
        setNotice(t(inputActions?.insertQuote(quoteText) ? 'quoted' : 'quoteFailed'))
      }

      const readableIds = useMemo(() => new Set(units.map(({ block }) => block.id)), [units])
      const translateIds = useMemo(() => paper ? ['paper:title', ...paper.sections.flatMap(section => sectionUnits(section).filter(block => !['math', 'pre'].includes(block.type)).map(block => block.id))] : [], [paper])
      function canRetranslate(block) {
        if (block.type === 'math' || block.type === 'pre' || block.type === 'list') return false
        if (block.type === 'figure') return !!textOf(block.caption).trim()
        if (block.type === 'table') return !!textOf(block.caption).trim() || block.rows.some(row => row.some(cell => !!textOf(cell.inlines).trim()))
        return !!textOf(block.inlines).trim()
      }
      const retranslateIcon = () => h('svg', { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': 'true', focusable: 'false' },
        h('path', { d: 'M20 11a8 8 0 1 0-2.4 6.4' }), h('path', { d: 'M20 4v7h-7' }))
      const renderImage = (image, i, figure, link) => h(PaperImage, {
        key: `${paper.id}:${i}:${image.src}`, sessionId, paperId: paper.id, image, figure, link, t,
      })
      function passage(block, heading) {
        const currentTranslation = translated && paper ? translations[transKey(paper.id, lang, block.id)] : null
        const display = currentTranslation?.block ?? block
        const attributes = {
          key: block.id, 'data-passage': block.id, 'data-paper-anchor': block.id, 'data-readable': readableIds.has(block.id) ? '' : undefined,
          lang: translated && currentTranslation?.block ? lang : undefined,
          'data-playing': player?.id === block.id ? player.phase === 'playing' ? 'true' : 'paused' : undefined,
          tabIndex: pick && readableIds.has(block.id) ? 0 : undefined,
        }
        const transRequired = translated && !['math', 'pre', 'list'].includes(block.type)
        const pending = transRequired && !currentTranslation?.block
        const stub = currentTranslation?.error
          ? h('span', { className: 'dsh-arxiv-translation-error' }, h('span', { role: 'alert' }, `${t('translationError')} ${uiError(currentTranslation.error, t)}`), ' ', h('button', { type: 'button', onClick: e => retryTranslation(block, e) }, t('retry')))
          : h('span', { className: 'dsh-arxiv-subtle' }, t(inFlight.has(block.id) || currentTranslation?.retrying ? 'translating' : 'waiting'))
        // The invisible source reserves the paragraph's dimensions during the
        // view switch; it is neither displayed nor selectable in translation mode.
        const withPending = (tokens = [], cell = false) => {
          if (!pending) return inline(tokens, go, renderImage)
          if (tokens.some(hasImage)) return h(React.Fragment, null, !cell && stub, inline(tokens, go, renderImage, true))
          const reserve = h('span', { 'aria-hidden': true, className: 'dsh-arxiv-reserve', inert: '' }, inline(tokens, go, renderImage))
          return cell ? reserve : h('span', { className: 'dsh-arxiv-pending' }, reserve, h('span', { className: 'dsh-arxiv-stub' }, stub))
        }
        let content
        switch (block.type) {
          case 'list': content = h(block.ordered ? 'ol' : 'ul', { key: block.id, start: block.ordered ? block.start : undefined, 'data-paper-anchor': block.id }, block.items.map(item => h('li', { key: item.id, 'data-paper-anchor': item.id }, item.blocks.map(child => passage(child))))); break
          case 'figure': content = h('figure', attributes, block.images.map((img, i) => renderImage(img, i, true)), display.caption.length > 0 && h('figcaption', null, withPending(display.caption))); break
          case 'table': content = h('div', { ...attributes, className: 'dsh-arxiv-tablewrap' }, h('table', null,
            display.caption.length > 0 && h('caption', null, withPending(display.caption)),
            h('tbody', null, display.rows.map((row, i) => h('tr', { key: i }, row.map((cell, j) => h(cell.header ? 'th' : 'td', { key: j, rowSpan: cell.rowspan, colSpan: cell.colspan }, withPending(cell.inlines, true))))))), pending && display.caption.length === 0 && stub); break
          case 'math': content = h('div', attributes, block.math.mathml ? mathTree(block.math.mathml) : h('code', null, block.math.text), block.label && h('span', { className: 'dsh-arxiv-subtle' }, ` ${block.label}`)); break
          case 'quote': content = h('blockquote', attributes, withPending(display.inlines)); break
          case 'pre': content = h('pre', attributes, textOf(display.inlines)); break
          default: content = h(heading || 'p', attributes, withPending(display.inlines))
        }
        if (!paper || block.type === 'math' || block.type === 'pre' || block.type === 'list') return content
        const redoing = !!currentTranslation?.redoing
        // The control sits outside the content element and carries no text, so
        // selecting or quoting the passage never picks up button labels.
        const control = translated && canRetranslate(block)
          ? h('button', {
            type: 'button', className: 'dsh-arxiv-retranslate', title: t('retranslate'), 'aria-label': t('retranslate'),
            'aria-busy': redoing ? 'true' : undefined, disabled: clearingTranslations || redoing,
            'data-redoing': redoing ? '' : undefined, onClick: event => retranslate(block, event),
          }, retranslateIcon())
          : null
        const redoError = translated && currentTranslation?.error && currentTranslation?.block
          ? h('div', { className: 'dsh-arxiv-redo-error', role: 'alert' },
            h('span', null, `${t('translateRedoFailed')} ${uiError(currentTranslation.error, t)}`),
            h('button', { type: 'button', disabled: redoing || clearingTranslations, onClick: event => retranslate(block, event) }, t('retry')),
            h('button', { type: 'button', 'aria-label': t('dismiss'), title: t('dismiss'), onClick: event => { event.preventDefault(); event.stopPropagation(); dismissTranslationError(block) } }, '×'))
          : null
        return h('div', { key: block.id, className: 'dsh-arxiv-block', 'data-block': block.id, 'data-redoing': redoing ? '' : undefined }, content, control, redoError)
      }
      const button = (label, onClick, props = {}) => h('button', { type: 'button', onClick, ...props }, t(label))
      const heading = paper && paperTitleBlock(paper)
      function openPaperMenu(event) {
        if (creating) return
        if (event.target.closest?.('a,img,button,input,select,textarea')) return
        const keyboard = event.type === 'keydown'
        if (keyboard && !(event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey))) return
        event.preventDefault(); event.stopPropagation()
        const box = scroll.current.getBoundingClientRect()
        const point = keyboard ? { x: box.left + 12, y: box.top + 12 } : { x: event.clientX, y: event.clientY }
        setMenu({ point, origin: scroll.current, paperId: activeId, selection: selectedQuote() })
      }
      const completedCount = menu && translated && paper ? translateIds.filter(id => translations[transKey(paper.id, lang, id)]?.block).length : 0
      const entries = menu && paper ? [
        { key: 'contents' }, { key: 'source', checked: !translated, run: () => setView(false) },
        { key: translated ? 'translated' : 'translate', checked: translated, run: () => setView(true) },
        { key: translateAll ? 'stopAll' : 'all', run: () => { if (!translated) setView(true); setTranslateAll(!translateAll) } },
        ...(translated ? [{ key: 'retryIncomplete', label: `${t('progress')}: ${completedCount}/${translateIds.length}${completedCount < translateIds.length ? ` · ${t('retryIncomplete')}` : ''}`, disabled: clearingTranslations || completedCount === translateIds.length, run: () => { resetTranslation(true); setNotice(t('retryStarted')) } }] : []),
        { key: pick ? 'cancelPick' : 'read', run: () => { if (!units.length) { setNotice(t('noText')); return }; setPick(!pick) } },
        ...(menu.selection ? [{ key: 'copyText', run: async () => {
          try { await navigator.clipboard.writeText(menu.selection.text); setNotice(t('copied')) }
          catch { setNotice(t('copyFailed')) }
        } }] : []),
        { key: 'quote', disabled: !menu.selection, title: t('selectQuote'), run: () => quote(menu.selection.citation) },
        { key: 'pdf', label: 'PDF', href: paperPdf(paper) },
      ] : []
      if (menu?.header) {
        if (paper) entries.push({ key: 'separator' })
        entries.push({ key: 'readerSettings', run: () => setShowSettings(true) })
      }
      const phase = player?.phase
      const playingIndex = units.findIndex(value => value.block.id === player?.id)
      return h('section', { className: 'dsh-arxiv-reader', 'data-pick': pick ? '' : undefined, 'aria-label': t('name') },
        h('div', { className: 'dsh-arxiv-head' }, h('strong', null, t('name')),
          h('form', { onSubmit: openPaper }, h('input', { 'aria-label': t('urlLabel'), placeholder: t('placeholder'), value: input, maxLength: 180, onChange: e => setInput(e.target.value) }), h('button', { type: 'submit', disabled: !input.trim() || loading || creating }, t(loading ? 'opening' : 'open'))),
          !showSettings && h('button', { type: 'button', className: 'dsh-arxiv-new-chat', onClick: newChat,
            disabled: loading || creating || clearingTranslations, 'aria-busy': creating, 'aria-label': t(creating ? 'creatingChat' : 'newChat'), title: t('newChatHint') },
            h('svg', { viewBox: '0 0 20 20', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true },
              h('path', { d: creating ? 'M17 10a7 7 0 1 1-7-7' : 'M8 16H6l-3 2V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M14 12v6m-3-3h6' })), h('span', null, t(creating ? 'creatingChat' : 'newChat'))),
          typeof setChatHidden === 'function' && button(chatHidden ? 'showChat' : 'hideChat', () => setChatHidden(!chatHidden), { 'aria-expanded': !chatHidden }),
          showSettings ? button('backToReader', () => setShowSettings(false), { ref: headerAction }) :
            h('button', { type: 'button', ref: headerAction, disabled: creating, title: t('menuHint'), 'aria-label': t('menuHint'), 'aria-haspopup': 'menu', 'aria-expanded': !!menu?.header,
              onMouseDown: event => event.preventDefault(), onClick: () => menu?.header ? closeMenu() : setMenu({ header: true, origin: headerAction.current, paperId: activeId, selection: selectedQuote() }) }, '⋯')),
        menu && !showSettings && menu.paperId === activeId && h(ReaderMenu, { menu, t, sections: paper?.sections.filter(section => section.title) ?? [], entries, close: closeMenu, go: id => {
          go(id)
          findReaderElement(scroll.current, 'data-section', id)?.focus({ preventScroll: true })
        } }),
        papers.length > 0 && h('div', { className: 'dsh-arxiv-tabs', role: 'group', 'aria-label': t('papers') }, papers.map(item => h('span', { className: 'dsh-arxiv-tab', key: item.id },
          h('button', { type: 'button', disabled: creating, title: item.title, 'aria-pressed': item.id === activeId, onClick: () => pickTab(item.id) }, item.title),
          h('button', { type: 'button', disabled: creating, onClick: () => closePaper(item.id), 'aria-label': `${t('close')}: ${item.title}` }, '×')))),
        openError && h('div', { className: 'dsh-arxiv-notice', role: 'alert' }, uiError(openError.error, t), ' ', openError.fallback && openError.error.code === 'html_unavailable' && h('a', { href: openError.fallback, target: '_blank', rel: 'noopener noreferrer' }, t('pdf'))),
        notice && h('div', { className: 'dsh-arxiv-notice', role: 'status' }, notice, ' ', h('button', { type: 'button', 'aria-label': t('dismiss'), onClick: () => setNotice('') }, '×')),
        showSettings ? h(ReaderSettings, { sessionId, loadModelCatalog, paperId: paper?.id ?? null, t, onSave: voiceSettings, onClearTranslations: clearTranslationCache,
          onClearPaperTranslations: paper ? () => clearTranslationCache(paper.id) : undefined }) : paper ? h(React.Fragment, null,
          translated && backfill?.key === `${paper.id}\u001f${lang}` && backfill.storage === 'workspace' && !backfill.workspaceAvailable &&
            h('div', { className: 'dsh-arxiv-notice', role: 'status' }, t('workspaceCacheUnavailable')),
          pick && h('div', { className: 'dsh-arxiv-notice', role: 'status' }, t('pick')),
          h('div', { className: 'dsh-arxiv-scroll', ref: scroll, role: 'region', tabIndex: 0, 'aria-label': t('view'), 'aria-keyshortcuts': 'Shift+F10', onScroll: detectPosition,
            onContextMenu: openPaperMenu, onKeyDown: openPaperMenu, onClickCapture: choosePassage, onKeyDownCapture: choosePassage,
            onWheel: () => { speech.current.follow = false }, onTouchMove: () => { speech.current.follow = false } },
            h('article', { className: 'dsh-arxiv-paper' }, passage(heading, 'h1'), paper.sections.map(section => h('section', { key: section.id, tabIndex: -1, 'aria-label': section.title || undefined, 'data-section': section.id, 'data-paper-anchor': section.id },
              section.title && passage(titleBlock(section), `h${Math.min(4, Math.max(2, section.level + 1))}`), section.blocks.map(block => passage(block))))))) : h('div', { className: 'dsh-arxiv-empty', role: 'status' }, t(loading ? 'opening' : 'empty')),
        !showSettings && paper && player && h('div', { className: 'dsh-arxiv-player', role: 'group', 'aria-label': t('read') },
          h('span', { role: player.error ? 'alert' : 'status' }, player.error ?? t(phase)),
          button('previous', () => walk(-1), { disabled: playingIndex <= 0 }), button(phase === 'playing' || phase === 'preparing' ? 'pause' : phase === 'error' ? 'retry' : 'resume', pauseOrResume),
          button('next', () => walk(1), { disabled: playingIndex < 0 || playingIndex >= units.length - 1 }),
          h('label', null, t('speed'), ' ', h('select', { value: rate, onChange: changeRate }, RATES.map(value => h('option', { key: value, value }, `${value}×`)))),
          button('follow', () => { speech.current.follow = true; go(player.id) }), button('stop', () => { cancelSpeech(); setPlayer(null) })))
    }

    function usePreset({ useSessions, useProjection, sessionId }) {
      const summary = useSessions(state => state.byId[sessionId]?.projectionValues?.agentPreset)
      const projection = useProjection('agentPreset')
      return projection === undefined ? summary : projection
    }

    class ReaderBoundary extends React.Component {
      state = { failed: false, attempt: 0 }
      static getDerivedStateFromError() { return { failed: true } }
      render() {
        const { t, children } = this.props
        if (!this.state.failed) return h(React.Fragment, { key: this.state.attempt }, children)
        return h('div', { className: 'dsh-arxiv-reader' }, h('div', { className: 'dsh-arxiv-notice', role: 'alert' }, t('renderError'), ' ',
          h('button', { type: 'button', onClick: () => this.setState(state => ({ failed: false, attempt: state.attempt + 1 })) }, t('reopen'))))
      }
    }

    return {
      inject: ['slots', 'locale', 'sidebarRight', 'remote', 'remote:models', 'sessions', 'workspaces', 'uiWorkspace', 'layout'],
      apply(ctx) {
        for (const [language, dictionary] of Object.entries(COPY)) ctx.effect(() => ctx.locale.register(NS, language, dictionary))
        const t = ctx.locale.bind(NS)
        const style = () => h('style', null, STYLES)
        const sidebar = ctx.sidebarRight
        const chats = readerChats(ctx)
        // Use the same established RPC as the composer. Reloading this browser
        // bundle does not imply that a linked reader Host module was reloaded.
        async function loadModelCatalog() {
          const result = await ctx.remote.models.catalog()
          if (!result.ok) throw new Error('model_catalog_failed')
          const failedProviders = result.value.failures.map(failure => failure.id)
          const providers = result.value.groups.map(group => ({
            id: group.id, name: group.name,
            models: group.models.filter(model => {
              const route = `${group.id}/${model.id}`
              return !group.id.includes('/') && route.length <= 220 && /^[^\s/]+\/\S+$/u.test(route)
            }),
          })).filter(group => group.models.length)
          if (!providers.length && failedProviders.length) throw new Error('model_catalog_failed')
          return { providers, failedProviders }
        }

        function CentralReadingLayout(props) {
          const preset = usePreset(props)
          const { sessionId } = props
          const mainSession = React.useSyncExternalStore(
            React.useCallback(listener => sidebar.mounted.subscribe(listener), []),
            React.useCallback(() => sidebar.mounted.getSnapshot(), []),
          )
          const active = !!sessionId && sessionId === mainSession && preset === PRESET
          useEffect(() => {
            if (!active) return
            // Migrate the old right-pane Reader only when it is the active tab.
            // Do not alter other tabs or their order.
            const old = sidebar.active()
            if (old?.kind !== PRESET) return
            try { sidebar.hide(old.id); sidebar.close(old.id) } catch { /* The new central reader is independent. */ }
          }, [active, sessionId])
          return active ? h(ReadingPane, { key: sessionId, sessionId, inputActions: props.inputActions, t: props.t }) : null
        }

        function ReadingPane({ sessionId, inputActions, t: text }) {
          const [view] = useState(() => chats.pendingFor(sessionId)?.view ?? loadTabs(sessionId))
          const [chatHidden, setChatHidden] = useState(false)
          const [paperWidth, setPaperWidth] = useState(view.width)
          const viewport = useRef(null)
          const drag = useRef(null)
          const changeWidth = value => setPaperWidth(Math.round(Math.max(38, Math.min(75, value))))
          return h('div', { className: 'dsh-arxiv-center', ref: viewport, 'data-chat-hidden': chatHidden ? '' : undefined, 'data-paper-width': paperWidth },
            style(), h(ReaderBoundary, { t: text }, h(Reader, { sessionId, inputActions, t: text, chatHidden, setChatHidden, loadModelCatalog, chats, view, paperWidth })),
            !chatHidden && h('div', { className: 'dsh-arxiv-divider', role: 'separator', tabIndex: 0, 'aria-orientation': 'vertical', 'aria-label': text('resize'), 'aria-valuemin': 38, 'aria-valuemax': 75, 'aria-valuenow': paperWidth,
              onPointerDown: e => { if (e.button === 0 && viewport.current) { drag.current = { x: e.clientX, pc: paperWidth, width: viewport.current.offsetWidth * 100 / paperWidth }; e.currentTarget.setPointerCapture(e.pointerId) } },
              onPointerMove: e => { if (drag.current?.width) changeWidth(drag.current.pc + (e.clientX - drag.current.x) / drag.current.width * 100) },
              onLostPointerCapture: () => { drag.current = null },
              onKeyDown: e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); changeWidth(paperWidth + (e.key === 'ArrowLeft' ? -3 : 3)) } },
            }))
        }

        ctx.slots.inject(CONVERSATION_FRAME, function* () {
          yield ctx.slots.register({ name: CONVERSATION_FRAME, id: PRESET, order: -1, children: { [READER_SEAT]: { kind: 'single', scope: 'session-maybe' } } },
            ({ children, renderSlot }) => h('div', { className: 'dsh-arxiv-layout', style: { display: 'contents' } }, renderSlot(READER_SEAT, {}), children))
          yield ctx.slots.register({ name: READER_SEAT, locale: NS }, CentralReadingLayout)
        })
        ctx.slots.inject('settings.section', () => ctx.slots.register({ name: 'settings.section', id: PRESET, order: 21, label: () => t('name'), locale: NS }, props => h(React.Fragment, null, style(), h(ReaderSettings, { t: props.t, loadModelCatalog }))))
      },
    }
  },
})
