window.__ModuleLoader__.load({
  id: '@local/dsh-arxiv-reader',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useEffect, useLayoutEffect, useMemo, useRef, useState } = React
    const PRESET = 'arxiv-reader'
    const CONVERSATION_FRAME = 'conversation.hero.frame'
    const READER_SEAT = 'arxiv-reader.center'
    const NS = 'arxiv-reader'
    const COPY = {
      en: { name: 'arXiv reader', open: 'Open paper', placeholder: 'arXiv ID or arxiv.org link', opening: 'Opening…', empty: 'Open an arXiv paper to begin reading.', close: 'Close paper', papers: 'Open papers', contents: 'Contents', source: 'Original', translated: 'Translation', translate: 'Translate', all: 'Translate entire paper', stopAll: 'Stop whole-paper translation', translating: 'Translating…', waiting: 'Translation pending', retry: 'Retry', pdf: 'Open arXiv PDF', noHtml: 'An HTML version is not available for this paper.', view: 'Paper view', read: 'Read aloud', pick: 'Choose where to start (Esc to cancel)', quote: 'Quote to chat', quoted: 'Added to the conversation draft.', quoteFailed: 'The conversation input is not ready.', showChat: 'Show chat', hideChat: 'Hide chat', resize: 'Resize chat panel', chat: 'Conversation', end: 'Finished reading', preparing: 'Preparing audio…', paused: 'Paused', playing: 'Playing', previous: 'Previous paragraph', next: 'Next paragraph', resume: 'Resume', pause: 'Pause', speed: 'Playback speed', follow: 'Go to reading position', stop: 'Stop', config: 'Settings', save: 'Save reader settings', saved: 'Reader settings saved.', urlLabel: 'Paper URL or ID', language: 'Target language (such as zh, en, ja)', translateModel: 'Translation model (provider/model)', speechModel: 'Narration model (provider/model)', inherit: 'Use conversation model', translatePrompt: 'Translation instructions', speechPrompt: 'Narration instructions', tts: 'Speech service', voice: 'Voice', preload: 'Preload paragraphs', cacheLimit: 'Audio cache limit (MiB)', cacheUsage: 'Workspace audio cache', clear: 'Clear audio cache', confirmClear: 'Remove saved audio in this workspace? Translation and chat history are kept.', cleared: 'Audio cache cleared.', cacheUnavailable: 'Workspace cache unavailable in this session or permission mode.', keyMissing: 'No DeepSeek API key detected. Configure DEEPSEEK_API_KEY in DSH before generating new audio.', configUnavailable: 'This profile does not allow saving plugin configuration.', error: 'Could not complete the reader operation.', enVoice: 'Stella · female', enTide: 'Tide · male', transHelp: 'Starts with this section. The next section is prepared as you read.', noText: 'No text to read in this document.', invalidInput: 'Enter an arXiv ID or an HTTPS arxiv.org paper link.', network: 'Could not load arXiv. Check your connection and retry.', notReady: 'The reading session is still opening. Try again shortly.', ttsLanguage: 'DeepSeek TTS does not support this language.', ttsError: 'Could not generate or play this paragraph. Retry or skip to the next paragraph.', audioBlocked: 'Playback needs a click. Press Resume to start.' },
      zh: { name: 'arXiv 论文阅读', open: '打开论文', placeholder: '输入 arXiv ID 或 arxiv.org 链接', opening: '正在打开…', empty: '打开一篇 arXiv 论文开始阅读。', close: '关闭论文', papers: '论文标签页', contents: '目录', source: '原文', translated: '译文', translate: '翻译', all: '翻译整篇', stopAll: '停止翻译整篇', translating: '正在翻译…', waiting: '等待翻译', retry: '重试', pdf: '在 arXiv 打开 PDF', noHtml: '这篇论文没有可用的 HTML 版本。', view: '论文视图', read: '朗读', pick: '选择开始朗读的位置（Esc 取消）', quote: '引用到对话', quoted: '已加入对话草稿。', quoteFailed: '原生输入框尚未就绪。', showChat: '展开对话', hideChat: '收起对话', resize: '调整对话栏宽度', chat: '对话', end: '已读完', preparing: '正在准备音频…', paused: '已暂停', playing: '正在朗读', previous: '上一段', next: '下一段', resume: '继续', pause: '暂停', speed: '播放速度', follow: '回到朗读位置', stop: '停止', config: '设置', save: '保存阅读设置', saved: '已保存阅读设置。', urlLabel: '论文链接或 ID', language: '目标语言（例如 zh、en、ja）', translateModel: '翻译模型（供应商/模型）', speechModel: '朗读稿模型（供应商/模型）', inherit: '使用对话模型', translatePrompt: '翻译提示词', speechPrompt: '朗读稿提示词', tts: '语音服务', voice: '音色', preload: '预加载段数', cacheLimit: '语音缓存上限（MiB）', cacheUsage: '工作区语音缓存', clear: '清理语音缓存', confirmClear: '清理该工作区的语音缓存？译文与聊天记录不受影响。', cleared: '已清理语音缓存。', cacheUnavailable: '当前会话或权限模式下不能使用工作区缓存。', keyMissing: '未检测到 DeepSeek API Key。请先在 DSH 配置 DEEPSEEK_API_KEY，再生成新音频。', configUnavailable: '当前配置档不支持保存插件设置。', error: '操作未能完成。', enVoice: '海星 · 女声', enTide: '暗潮 · 男声', transHelp: '先翻译当前章节，阅读时提前翻译下一节。', noText: '这篇论文没有可朗读的文本。', invalidInput: '请输入 arXiv ID 或 HTTPS arxiv.org 论文链接。', network: '未能加载 arXiv，请检查网络后重试。', notReady: '阅读会话还在打开，请稍后重试。', ttsLanguage: 'DeepSeek TTS 暂不支持这种语言。', ttsError: '本段语音未能生成或播放，可重试或跳到下一段。', audioBlocked: '浏览器需要一次点击才能播放，请点「继续」。' },
    }

    Object.assign(COPY.en, { translationError: 'Translation failed for this passage.', renderError: 'The reader hit a display error. Reopen it to continue.', reopen: 'Reopen reader', selectQuote: 'Select text in the paper, then choose Quote to chat.', cancelPick: 'Cancel selection', dismiss: 'Dismiss', progress: 'Translated passages', wholeHelp: 'Translates the remaining sections of this paper.' })
    Object.assign(COPY.zh, { translationError: '这段译文未能生成。', renderError: '阅读器遇到显示错误，请重新打开。', reopen: '重新打开阅读器', selectQuote: '先选中论文文字，再点「引用到对话」。', cancelPick: '取消选段', dismiss: '关闭提示', progress: '已翻译段落', wholeHelp: '翻译这篇论文的剩余章节。' })

    Object.assign(COPY.en, { retryIncomplete: 'Retry unfinished translations', retryStarted: 'Retrying unfinished translations in this section.', clearTranslations: 'Clear translation cache', confirmTranslations: 'Clear saved translations for this workspace? Completed translations will also be removed and may incur new model requests. Audio and chat history are not affected.', translationsCleared: 'Translation cache cleared. Return to the translation view to regenerate the current section.', translationsReset: 'Translation state reset for this reader. Workspace files were not changed.', clearTranslationsFailed: 'Could not clear the workspace translation cache.', closeWord: 'Cancel' })
    Object.assign(COPY.zh, { retryIncomplete: '重试未完成', retryStarted: '正在重试本节未完成的译文。', clearTranslations: '清理译文缓存', confirmTranslations: '清理当前工作区的缓存译文？已完成的缓存译文也会删除，再次阅读时需要重新翻译。语音缓存和聊天记录不受影响。', translationsCleared: '已清理译文缓存。返回译文视图时将重新翻译当前章节。', translationsReset: '已重置当前阅读器的翻译状态，未修改工作区文件。', clearTranslationsFailed: '未能清理工作区的译文缓存。', closeWord: '取消' })

    Object.assign(COPY.zh, {
      preparing: '正在生成朗读稿和音频…', speech_timeout: '准备音频超时。请重试，或换一段较短的文字。', speech_failed: '未能准备音频，请重试或跳到下一段。',
      narration_model_required: '尚未选择可用的朗读稿模型。请在阅读器设置中选择模型，或切换对话模型。', narration_failed: '朗读稿模型调用失败。请检查阅读器设置中的朗读稿模型，或切换对话模型后重试。', narration_auth: '朗读稿模型鉴权失败。请检查所用模型供应商的凭据。', narration_busy: '朗读稿模型达到请求限制，请稍后重试。', narration_quota: '朗读稿模型额度不足，请检查该模型供应商的账户。', narration_timeout: '生成朗读稿超时，请重试或换一段较短的文字。', narration_output: '朗读稿模型没有返回可朗读的纯文本。请重试，或跳到下一段。',
      tts_auth: 'DeepSeek 语音合成的 API Key 无效。请在 DSH「设置 → 模型 → DeepSeek」检查密钥。', tts_forbidden: 'DeepSeek 语音合成拒绝访问（403）。请检查开放平台账户或 API Key 的权限。', tts_balance: 'DeepSeek 语音合成返回 402，请检查开放平台余额。', tts_input: 'DeepSeek 语音合成拒绝了这段文字（400）。请试试下一段。', tts_busy: 'DeepSeek 语音合成繁忙或达到并发限制，请稍后重试。', tts_timeout: 'DeepSeek 语音合成超时，请重试或换一段较短的文字。', tts_network: '无法连接 DeepSeek 语音合成服务，请检查 DSH 服务所在机器的网络。', tts_audio: 'DeepSeek 返回的音频不完整或格式不符，请重试。', tts_failed: 'DeepSeek 语音合成失败，请重试。',
      narration_translation: '这段译文尚不可用，未开始朗读。请重试翻译，或切到原文朗读。', audio_limit: '这段的音频超过长度限制，请跳到下一段。', empty_passage: '这段没有可朗读内容，请跳到下一段。', busy: '阅读器任务正在排队，请稍后重试。',
    })
    Object.assign(COPY.en, {
      preparing: 'Preparing narration and audio…', speech_timeout: 'Audio preparation timed out. Retry or choose a shorter passage.', speech_failed: 'Could not prepare audio. Retry or skip to the next passage.',
      narration_model_required: 'Choose a narration model in Reader Settings or select a conversation model.', narration_failed: 'The narration model request failed. Check the model in Reader Settings or switch the conversation model.', narration_auth: 'Narration model authentication failed. Check the model provider credentials.', narration_busy: 'The narration model is rate limited. Try again shortly.', narration_quota: 'The narration model has insufficient quota. Check the model provider account.', narration_timeout: 'Generating the narration script timed out. Retry or choose a shorter passage.', narration_output: 'The narration model did not return readable plain text. Retry or skip this passage.',
      tts_auth: 'The DeepSeek TTS API key is invalid. Check Settings → Models → DeepSeek.', tts_forbidden: 'DeepSeek TTS denied access (403). Check your platform account and API key permissions.', tts_balance: 'DeepSeek TTS returned HTTP 402. Check your platform balance.', tts_input: 'DeepSeek TTS rejected this text (400). Try the next passage.', tts_busy: 'DeepSeek TTS is busy or rate limited. Try again shortly.', tts_timeout: 'DeepSeek TTS timed out. Retry or choose a shorter passage.', tts_network: 'Could not connect to DeepSeek TTS. Check the DSH host network.', tts_audio: 'DeepSeek TTS returned incomplete or unsupported audio. Please retry.', tts_failed: 'DeepSeek speech synthesis failed. Please retry.',
      narration_translation: 'This passage has no usable translation yet. Retry translation or read the original.', audio_limit: 'This passage exceeded the audio size limit. Try the next passage.', empty_passage: 'This passage has no text to read aloud. Try the next passage.', busy: 'The reader is busy. Try again shortly.',
    })
    Object.assign(COPY.zh, { tts_audio_incomplete: 'DeepSeek 的音频流提前结束或缺少完整采样。请重试，或换一段较短的文字。', tts_audio_format: 'DeepSeek 返回的不是阅读器可播放的音频格式。', tts_audio: 'DeepSeek 返回的音频超过限制或长度信息无效。请换一段较短的文字。' })
    Object.assign(COPY.en, { tts_audio_incomplete: 'The DeepSeek audio stream ended before all samples were received. Retry or choose a shorter passage.', tts_audio_format: 'DeepSeek returned an audio format the reader cannot play.', tts_audio: 'The DeepSeek audio exceeded the reader limit or declared an invalid length. Try a shorter passage.' })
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
.dsh-arxiv-tabs{overflow:auto;padding-block:4px}
.dsh-arxiv-actions,.dsh-arxiv-player{flex-wrap:wrap}
.dsh-arxiv-reader button,.dsh-arxiv-reader select,.dsh-arxiv-reader input,.dsh-arxiv-settings button,.dsh-arxiv-settings input,.dsh-arxiv-settings select,.dsh-arxiv-settings textarea{font:inherit;color:inherit}
.dsh-arxiv-reader button,.dsh-arxiv-settings button,.dsh-arxiv-actions summary,.dsh-arxiv-link{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:6px;padding:5px 8px;cursor:pointer;white-space:nowrap;color:inherit;text-decoration:none}
.dsh-arxiv-reader button:hover,.dsh-arxiv-settings button:hover,.dsh-arxiv-reader button[aria-pressed=true],.dsh-arxiv-reader [role=tab][aria-selected=true],.dsh-arxiv-actions summary:hover,.dsh-arxiv-link:hover{background:var(--dsw-alias-bg-layer-2);border-color:var(--dsw-alias-border-l2)}
.dsh-arxiv-reader button:disabled,.dsh-arxiv-settings button:disabled{opacity:.55;cursor:default}
.dsh-arxiv-head strong{margin-inline-end:4px;white-space:nowrap}
.dsh-arxiv-head form{display:flex;gap:5px;align-items:center;flex:1;min-width:200px}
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
.dsh-arxiv-paper figure img{display:block;max-width:100%;height:auto;margin-inline:auto}
.dsh-arxiv-paper figcaption,.dsh-arxiv-paper caption,.dsh-arxiv-subtle{color:var(--dsw-alias-label-secondary)}
.dsh-arxiv-paper math[display=block],.dsh-arxiv-tablewrap,.dsh-arxiv-paper pre{overflow:auto;max-width:100%}
.dsh-arxiv-paper table{border-collapse:collapse;font-size:.93em;min-width:100%;text-align:start}
.dsh-arxiv-paper th,.dsh-arxiv-paper td{border:1px solid var(--dsw-alias-border-l2);padding:4px 8px;text-align:start}
.dsh-arxiv-paper p,.dsh-arxiv-paper figure,.dsh-arxiv-paper [data-passage]{scroll-margin-block:14px}
.dsh-arxiv-reader[data-pick] [data-readable]{cursor:crosshair;outline:1px dashed transparent;outline-offset:3px}
.dsh-arxiv-reader[data-pick] [data-readable]:is(:hover,:focus-visible){outline-color:var(--dsw-alias-label-secondary)}
.dsh-arxiv-paper [data-playing=true]{background:var(--dsw-alias-bg-layer-2);outline:2px solid var(--dsw-alias-brand-primary);outline-offset:3px;border-radius:3px}
.dsh-arxiv-empty{margin:42px auto;padding-inline:16px;text-align:center;color:var(--dsw-alias-label-secondary)}
.dsh-arxiv-contents{position:relative}
.dsh-arxiv-contents ul{position:absolute;z-index:3;margin:3px 0;padding:6px;list-style:none;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;background:var(--dsw-alias-bg-overlay);max-height:52vh;overflow:auto;min-width:155px;width:max-content;max-width:min(45vw,340px)}
.dsh-arxiv-contents ul button{display:block;max-width:100%;text-overflow:ellipsis;overflow:hidden;margin:2px 0}
.dsh-arxiv-player{border-block-start:1px solid var(--dsw-alias-border-l1);border-block-end:0;background:var(--dsw-alias-bg-layer-1)}
.dsh-arxiv-settings{display:grid;gap:12px;overflow:auto;padding:16px;max-height:100%;width:min(100%,720px)}
.dsh-arxiv-settings label{display:grid;gap:4px;min-width:0}
.dsh-arxiv-settings textarea{resize:vertical;min-height:60px}
.dsh-arxiv-settings .dsh-arxiv-actions{padding:0;border:0}
.dsh-arxiv-tab button:first-child{overflow:hidden;text-overflow:ellipsis;min-width:0}
.dsh-arxiv-tab button[aria-pressed=true]{border-color:var(--dsw-alias-brand-primary);font-weight:600}
.dsh-arxiv-tab button:last-child{flex:none}
.dsh-arxiv-paper [data-playing=paused]{outline:1px dashed var(--dsw-alias-label-secondary);outline-offset:3px}
.dsh-arxiv-reader :is(button,select,summary,input,[data-readable]):focus-visible,.dsh-arxiv-launch:focus-visible{outline:2px solid var(--dsw-alias-brand-primary);outline-offset:2px}
    `

    async function request(action, args = {}, signal) {
      const response = await fetch('/dsh-arxiv-reader/v1', {
        method: 'POST', credentials: 'same-origin', signal,
        headers: { 'content-type': 'application/json', 'x-dsh-arxiv-reader': '1' },
        body: JSON.stringify({ ...args, action }),
      })
      const json = await response.json().catch(() => null)
      if (!response.ok || json === null) throw Object.assign(new Error(json?.error?.message ?? 'Reader unavailable'), { code: json?.error?.code ?? 'reader_error', status: response.status })
      return json
    }

    function loadTabs(sessionId) {
      try {
        const value = JSON.parse(localStorage.getItem(`dsh.arxiv-tabs.${sessionId}`) || '{}')
        return { ids: Array.isArray(value.ids) ? value.ids.filter(x => typeof x === 'string').slice(0, 12) : [], active: typeof value.active === 'string' ? value.active : null }
      } catch { return { ids: [], active: null } }
    }
    const saveTabs = (sessionId, value) => { try { localStorage.setItem(`dsh.arxiv-tabs.${sessionId}`, JSON.stringify(value)) } catch { /* storage is optional */ } }
    const uiError = (error, t) => ({ invalid_input: t('invalidInput'), html_unavailable: t('noHtml'), network_error: t('network'), timeout: t('network'), no_reader_session: t('notReady'), unsupported_language: t('ttsLanguage'), TTS_UNSUPPORTED_LANGUAGE: t('ttsLanguage'), tts_key_required: t('keyMissing') })[error?.code] ?? error?.message ?? t('error')
    function speechError(error, t) {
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
    function inline(tokens = [], sectionJump) {
      return tokens.map((token, i) => {
        switch (token.type) {
          case 'text': return token.text
          case 'break': return h('br', { key: i })
          case 'math': return h('span', { key: i, title: token.text }, token.mathml ? mathTree(token.mathml) : h('code', null, token.text))
          case 'link': return h('a', token.href.startsWith('#')
            ? { key: i, href: token.href, onClick: (event) => { event.preventDefault(); try { sectionJump(decodeURIComponent(token.href.slice(1))) } catch { /* unmatched anchor */ } } }
            : { key: i, href: token.href, target: '_blank', rel: 'noopener noreferrer' }, inline(token.children, sectionJump))
          case 'em': case 'strong': case 'code': case 'sub': case 'sup': return h(token.type, { key: i }, inline(token.children, sectionJump))
          default: return null
        }
      })
    }
    function textOf(tokens = []) { return tokens.map(x => x.text ?? (x.type === 'break' ? '\n' : textOf(x.children))).join('') }
    const titleBlock = (section) => ({ id: `${section.id}:heading`, type: 'section-title', inlines: [{ type: 'text', text: section.title }] })
    function sectionUnits(section) {
      const units = section.title ? [titleBlock(section)] : []
      const visit = (blocks) => { for (const block of blocks) { if (block.type === 'list') for (const item of block.items) visit(item.blocks); else units.push(block) } }
      visit(section.blocks)
      return units
    }
    function readable(block) {
      if (block.type === 'math') return !!block.math.text
      if (block.type === 'figure') return !!textOf(block.caption).trim()
      if (block.type === 'table') return !!textOf(block.caption).trim()
      return block.type !== 'pre' && !!textOf(block.inlines).trim()
    }
    function formatMiB(bytes) { return `${(bytes / (1024 * 1024)).toFixed(bytes ? 1 : 0)} MiB` }

    function ReaderSettings({ sessionId, t, onSave, onClearTranslations }) {
      const [settings, setSettings] = useState(null)
      const [availability, setAvailability] = useState(null)
      const [stats, setStats] = useState(null)
      const [notice, setNotice] = useState(null)
      const [busy, setBusy] = useState(false)
      const [confirm, setConfirm] = useState(false)
      const [confirmTranslations, setConfirmTranslations] = useState(false)
      const life = useRef()
      useEffect(() => {
        const abort = new AbortController()
        life.current = abort
        request('settings', {}, abort.signal).then((info) => { setSettings(info.settings); setAvailability(info) }).catch((e) => { if (!abort.signal.aborted) setNotice({ error: uiError(e, t) }) })
        if (sessionId) request('audio_stats', { sessionId }, abort.signal).then(setStats).catch(() => {})
        return () => abort.abort()
      }, [sessionId])
      if (settings === null) return h('div', { className: 'dsh-arxiv-settings', role: notice ? 'alert' : 'status' }, notice?.error ?? t('opening'))
      const number = (key, label, min, max) => field(key, label, 'input', { type: 'number', min, max, step: 1 }, value => Number(value))
      function field(key, label, tag = 'input', props = {}, convert = value => value) {
        return h('label', { key }, t(label), h(tag, { ...props, value: settings[key], onChange: e => setSettings({ ...settings, [key]: convert(e.target.value) }) }, props.children))
      }
      async function save(e) {
        e.preventDefault()
        setBusy(true)
        setNotice(null)
        try {
          const result = await request('save_settings', { settings }, life.current.signal)
          setSettings(result.settings); await onSave?.(result.settings); setNotice({ message: t('saved') })
          if (sessionId) setStats(await request('audio_stats', { sessionId }, life.current.signal))
        } catch (e) { if (!life.current?.signal.aborted) setNotice({ error: uiError(e, t) }) }
        finally { setBusy(false) }
      }
      async function clear() {
        setBusy(true); setConfirm(false)
        try {
          await request('clear_audio', { sessionId }, life.current.signal)
          setStats(await request('audio_stats', { sessionId }, life.current.signal)); setNotice({ message: t('cleared') })
        } catch (e) { if (!life.current?.signal.aborted) setNotice({ error: uiError(e, t) }) }
        finally { setBusy(false) }
      }
      async function clearTranslations() {
        setBusy(true); setConfirmTranslations(false); setNotice(null)
        try {
          const result = await onClearTranslations()
          if (life.current.signal.aborted) return
          setNotice({ message: t(result.persisted ? 'translationsCleared' : 'translationsReset') })
        } catch (e) {
          if (!life.current?.signal.aborted) setNotice({ error: e.code === 'translation_clear_failed' ? t('clearTranslationsFailed') : uiError(e, t) })
        } finally { setBusy(false) }
      }
      return h('form', { className: 'dsh-arxiv-settings', onSubmit: save },
        h('strong', null, t('name')), field('targetLanguage', 'language', 'input', { required: true, maxLength: 35 }),
        field('translationModel', 'translateModel', 'input', { placeholder: t('inherit'), maxLength: 220 }), field('translationPrompt', 'translatePrompt', 'textarea', { maxLength: 6000 }),
        field('narrationModel', 'speechModel', 'input', { placeholder: t('inherit'), maxLength: 220 }), field('narrationPrompt', 'speechPrompt', 'textarea', { maxLength: 6000 }),
        field('ttsService', 'tts', 'select', { children: h('option', { value: 'deepseek' }, 'DeepSeek TTS') }),
        field('voice', 'voice', 'select', { children: [h('option', { value: 'stella', key: 'stella' }, t('enVoice')), h('option', { value: 'tide', key: 'tide' }, t('enTide'))] }),
        number('preload', 'preload', 0, 10), number('audioCacheMiB', 'cacheLimit', 8, 4096),
        availability?.ttsReady === false && h('p', { className: 'dsh-arxiv-subtle' }, t('keyMissing')),
        availability?.writable === false && h('p', { className: 'dsh-arxiv-subtle' }, t('configUnavailable')),
        onClearTranslations && h('div', null,
          !confirmTranslations ? h('button', { type: 'button', disabled: busy, onClick: () => { setConfirm(false); setConfirmTranslations(true) } }, t('clearTranslations'))
            : h('div', { className: 'dsh-arxiv-actions', role: 'group', 'aria-label': t('clearTranslations') }, t('confirmTranslations'),
              h('button', { type: 'button', disabled: busy, onClick: clearTranslations }, t('clearTranslations')),
              h('button', { type: 'button', onClick: () => setConfirmTranslations(false) }, t('closeWord')))),
        stats && h('div', null, h('div', null, `${t('cacheUsage')}: ${stats.unavailable ? t('cacheUnavailable') : `${formatMiB(stats.bytes)} / ${formatMiB(stats.limitBytes)}`}`),
          !stats.unavailable && !confirm && h('button', { type: 'button', disabled: busy, onClick: () => { setConfirmTranslations(false); setConfirm(true) } }, t('clear')),
          confirm && h('div', { className: 'dsh-arxiv-actions', role: 'group', 'aria-label': t('confirmClear') }, t('confirmClear'),
            h('button', { type: 'button', disabled: busy, onClick: clear }, t('clear')), h('button', { type: 'button', onClick: () => setConfirm(false), 'aria-label': 'Esc' }, '×'))),
        h('div', { className: 'dsh-arxiv-actions' }, h('button', { type: 'submit', disabled: busy || !availability?.writable }, t('save'))),
        notice && h('div', { role: notice.error ? 'alert' : 'status' }, notice.error ?? notice.message))
    }

    function Reader({ sessionId, inputActions, t, chatHidden, setChatHidden }) {
      const [papers, setPapers] = useState([])
      const [activeId, setActive] = useState(null)
      const [input, setInput] = useState('')
      const [loading, setLoading] = useState(false)
      const [openError, setOpenError] = useState(null)
      const [notice, setNotice] = useState('')
      const [settings, setSettings] = useState(null)
      const [showSettings, setShowSettings] = useState(false)
      const [translated, setTranslated] = useState(false)
      const [lang, setLang] = useState('zh')
      const [sectionIndex, setSectionIndex] = useState(0)
      const [position, setPosition] = useState(null)
      const [inFlight, setInFlight] = useState(null)
      const [translations, setTranslations] = useState({})
      const [translateAll, setTranslateAll] = useState(false)
      const [prefetchFrom, setPrefetchFrom] = useState(null)
      const [pick, setPick] = useState(false)
      const [player, setPlayer] = useState(null)
      const [rate, setRate] = useState(1)
      const scroll = useRef(null)
      const lifetime = useRef(null)
      const translationRun = useRef(null)
      const manualTranslations = useRef(new Map())
      const [translationRevision, setTranslationRevision] = useState(0)
      const [clearingTranslations, setClearingTranslations] = useState(false)
      const speech = useRef({ epoch: 0, requests: new Map(), audio: null, objectUrl: null, follow: true })
      const paper = papers.find(value => value.id === activeId)
      const target = translated ? lang : null
      const positions = useRef(new Map())
      const remembered = useRef(null)
      const transValues = useRef(translations)
      transValues.current = translations
      const toc = useRef(null)
      const playingState = useRef(player)
      playingState.current = player
      const lastPlayback = useRef(new Map())
      const queuedQuote = useRef(null)
      useLayoutEffect(() => {
        if (chatHidden || queuedQuote.current === null) return
        const text = queuedQuote.current
        queuedQuote.current = null
        setNotice(t(inputActions?.insertQuote(text) ? 'quoted' : 'quoteFailed'))
      }, [chatHidden, inputActions, t])
      const units = useMemo(() => !paper ? [] : [
        { sectionId: paper.sections[0]?.id, block: { id: 'paper:title', type: 'section-title', inlines: [{ type: 'text', text: paper.title }] } },
        ...paper.sections.flatMap(section => /^(?:\s*\d+[.\s]*)?(references|bibliography|参考文献)$/iu.test(section.title.trim())
          ? [] : sectionUnits(section).filter(readable).map(block => ({ sectionId: section.id, block }))),
      ], [paper])
      const runtime = useRef(null)
      runtime.current = { activeId, units, target, rate, preload: settings?.preload ?? 3 }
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
        setInFlight(null)
        setTranslateAll(false)
        setPrefetchFrom(null)
        setTranslations(old => keepCompleted ? Object.fromEntries(Object.entries(old).filter(([, entry]) => !!entry.block)) : {})
        setTranslationRevision(revision => revision + 1)
      }
      async function clearWorkspaceTranslations() {
        const signal = lifetime.current.signal
        setClearingTranslations(true)
        try {
          const result = await request('clear_translations', { sessionId }, signal)
          if (!signal.aborted) resetTranslation(false)
          return result
        } finally { if (!signal.aborted) setClearingTranslations(false) }
      }
      useEffect(() => {
        const controller = new AbortController()
        lifetime.current = controller
        request('settings', {}, controller.signal).then(info => { setSettings(info.settings); setLang(info.settings.targetLanguage) }).catch((e) => { if (!controller.signal.aborted) setNotice(uiError(e, t)) })
        const saved = loadTabs(sessionId)
        async function restore() {
          if (saved.ids.length === 0) return
          setLoading(true)
          let next = []
          try {
            for (const id of saved.ids) {
              if (controller.signal.aborted) return
              try { const loaded = await request('paper', { sessionId, paper: id }, controller.signal); if (!next.some(item => item.id === loaded.id)) next = [...next, loaded] }
              catch (e) { if (!controller.signal.aborted) setNotice(uiError(e, t)) }
            }
            if (controller.signal.aborted) return
            setPapers(next); setActive(next.find(value => value.id === saved.active)?.id ?? next[0]?.id ?? null)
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
        if (toc.current) toc.current.open = false
      }
      function detectPosition(event) {
        const box = scroll.current
        if (!box || !paper) return
        const top = box.getBoundingClientRect().top + 20
        const inView = [...box.querySelectorAll('[data-passage]')].find(node => node.getBoundingClientRect().bottom > top)
        const key = inView?.dataset.passage ?? null
        const parent = inView?.closest('[data-section]')?.dataset.section
        setPosition(key)
        if (key) positions.current.set(paper.id, key)
        const index = parent === undefined ? 0 : paper.sections.findIndex(section => section.id === parent)
        if (index >= 0) {
          setSectionIndex(index)
          if (event && translated) {
            const next = paper.sections[index + 1]
            const nextTop = next && findReaderElement(box, 'data-section', next.id)?.getBoundingClientRect().top
            if (nextTop !== undefined && box.scrollTop > 0 && nextTop - top < 2 * box.clientHeight) setPrefetchFrom(index)
          }
        }
      }
      useLayoutEffect(() => {
        if (!paper || showSettings) return
        const saved = remembered.current
        const current = saved?.id ?? positions.current.get(paper.id)
        remembered.current = null
        if (current) go(current, saved?.offset)
        else if (scroll.current) scroll.current.scrollTop = 0
        detectPosition()
      }, [paper, translated, showSettings])
      useEffect(() => {
        const controller = new AbortController()
        // Coalesce continuous scroll snapshots before sending them to the Host.
        const update = () => request('position', { sessionId, paperId: paper?.id ?? null, sectionId: paper?.sections[sectionIndex]?.id, blockId: position, language: target }, controller.signal).catch(() => {})
        const timer = setTimeout(update, 50)
        return () => { clearTimeout(timer); controller.abort() }
      }, [paper, sectionIndex, position, target, sessionId])


      const transKey = (paperId, language, id) => `${paperId}\u001f${language}\u001f${id}`
      useEffect(() => {
        if (!paper || !translated || showSettings || clearingTranslations) return
        const operation = new AbortController()
        translationRun.current = operation
        const current = paper.sections[sectionIndex]
        const next = paper.sections[sectionIndex + 1]
        const ordered = [...new Set([current, ...(prefetchFrom === sectionIndex || translateAll ? [next] : []), ...(translateAll ? paper.sections : [])].filter(Boolean))]
        const jobs = [{ block: { id: 'paper:title' }, prefetch: false }, ...ordered.flatMap(section => sectionUnits(section).filter(block => !['math', 'pre'].includes(block.type)).map(block => ({ block, prefetch: section !== current })))]
        setInFlight(null)
        async function work() {
          for (const { block, prefetch } of jobs) {
            if (operation.signal.aborted) return
            const key = transKey(paper.id, lang, block.id)
            if (transValues.current[key]?.block || manualTranslations.current.has(key)) continue
            if (transValues.current[key]?.error && !translateAll) continue
            setInFlight(block.id)
            try {
              const value = await request('translate', { sessionId, paperId: paper.id, blockId: block.id, language: lang, prefetch }, operation.signal)
              if (!operation.signal.aborted) setTranslations(old => ({ ...old, [key]: { block: value } }))
            } catch (error) {
              if (operation.signal.aborted) return
              if (error.code === 'translation_reset') { setInFlight(null); setTranslateAll(false); return }
              setTranslations(old => ({ ...old, [key]: { error } }))
            }
          }
          if (!operation.signal.aborted) { setInFlight(null); if (translateAll) setTranslateAll(false) }
        }
        void work()
        return () => operation.abort()
      }, [paper, translated, lang, sectionIndex, prefetchFrom, translateAll, sessionId, settings, showSettings, clearingTranslations, translationRevision])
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
          if (!controller.signal.aborted) setTranslations(old => ({ ...old, [key]: { block: value } }))
        } catch (error) {
          if (!controller.signal.aborted) {
            if (error.code === 'translation_reset') setTranslations(old => Object.fromEntries(Object.entries(old).filter(([id]) => id !== key)))
            else setTranslations(old => ({ ...old, [key]: { error } }))
          }
        } finally {
          if (manualTranslations.current.get(key) === controller) manualTranslations.current.delete(key)
        }
      }

      function pickTab(id) {
        if (activeId === id) return
        const previous = playingState.current
        if (activeId && previous && previous.phase !== 'end') lastPlayback.current.set(activeId, previous.id)
        const resumeAt = lastPlayback.current.get(id)
        cancelSpeech(); setPlayer(resumeAt ? { id: resumeAt, phase: 'paused' } : null); setPick(false); setTranslateAll(false); setPrefetchFrom(null); setShowSettings(false); setSectionIndex(0); setPosition(null); setActive(id)
        saveTabs(sessionId, { ids: papers.map(item => item.id), active: id })
      }
      function closePaper(id) {
        const remaining = papers.filter(value => value.id !== id)
        const next = activeId === id ? remaining[Math.min(papers.findIndex(value => value.id === id), remaining.length - 1)]?.id ?? null : activeId
        if (id === activeId) pickTab(next)
        lastPlayback.current.delete(id); positions.current.delete(id)
        setTranslations(old => Object.fromEntries(Object.entries(old).filter(([key]) => !key.startsWith(`${id}\u001f`))))
        setPapers(remaining)
        saveTabs(sessionId, { ids: remaining.map(item => item.id), active: next })
        void request('close', { sessionId, paperId: id }, lifetime.current?.signal).catch(() => {})
      }
      async function openPaper(e) {
        e.preventDefault()
        if (!input.trim() || loading) return
        setOpenError(null); setLoading(true); setNotice('')
        try {
          const opened = await request('paper', { sessionId, paper: input }, lifetime.current.signal)
          const next = [...papers.filter(value => value.id !== opened.id), opened].slice(-12)
          setInput(''); setPapers(next); pickTab(opened.id)
          saveTabs(sessionId, { ids: next.map(item => item.id), active: opened.id })
        } catch (error) { if (!lifetime.current?.signal.aborted) setOpenError({ error, fallback: inputPdf(input) }) }
        finally { if (!lifetime.current?.signal.aborted) setLoading(false) }
      }

      function setView(state) {
        if (translated === state) return
        const passage = element(position)
        remembered.current = position ? { id: position, offset: passage && scroll.current ? passage.getBoundingClientRect().top - scroll.current.getBoundingClientRect().top : 12 } : null
        setTranslated(state); setTranslateAll(false); setPrefetchFrom(null); setPick(false)
        if (playingState.current) { cancelSpeech(); setPlayer({ id: playingState.current.id, phase: 'paused' }) }
      }
      async function voiceSettings(next) {
        cancelSpeech(); stopTranslationRequests(); setPlayer(null); setNotice(''); setTranslations({}); setLang(next.targetLanguage)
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
        if (saved) return saved.promise
        const cancel = new AbortController()
        const promise = request('speech', { sessionId, paperId: current.activeId, blockId: key, language: current.target, prefetch }, cancel.signal)
          .then(value => {
            if (!Array.isArray(value.waves) || value.waves.length === 0) throw new Error('No audio')
            return value.waves
          }).catch((error) => { if (engine.requests.get(key)?.cancel === cancel) engine.requests.delete(key); throw error })
        engine.requests.set(key, { cancel, promise })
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
        if (e.target.closest?.('button')) return
        e.stopPropagation(); e.preventDefault(); setPick(false); void speak(node.dataset.passage)
      }
      useEffect(() => {
        if (!pick) return
        const esc = (event) => { if (event.key === 'Escape') setPick(false) }
        window.addEventListener('keydown', esc)
        return () => window.removeEventListener('keydown', esc)
      }, [pick])

      function quote() {
        const selected = window.getSelection()
        const box = scroll.current
        if (!selected || !selected.rangeCount || selected.isCollapsed || !box?.contains(selected.anchorNode) || !box.contains(selected.focusNode)) { setNotice(t('selectQuote')); return }
        const start = selected.getRangeAt(0).startContainer
        const sectionId = (start.nodeType === 1 ? start : start.parentElement)?.closest('[data-section]')?.dataset.section
        const section = paper?.sections.find(value => value.id === sectionId)
        const text = selected.toString().trim().slice(0, 6000)
        if (!text || !paper) return
        const label = `${paper.title.slice(0, 250)} · arXiv:${paper.id}${section?.title ? ` · ${section.title.slice(0, 140)}` : ''}`
        const quoteText = `${label}\n${paper.htmlUrl}${sectionId ? `#${sectionId}` : ''}\n\n${text}`
        if (chatHidden) { queuedQuote.current = quoteText; setChatHidden(false); return }
        setNotice(t(inputActions?.insertQuote(quoteText) ? 'quoted' : 'quoteFailed'))
      }

      const readableIds = useMemo(() => new Set(units.map(({ block }) => block.id)), [units])
      const translateIds = useMemo(() => paper ? ['paper:title', ...paper.sections.flatMap(section => sectionUnits(section).filter(block => !['math', 'pre'].includes(block.type)).map(block => block.id))] : [], [paper])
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
          : h('span', { className: 'dsh-arxiv-subtle' }, t(inFlight === block.id || currentTranslation?.retrying ? 'translating' : 'waiting'))
        // The invisible source reserves the paragraph's dimensions during the
        // view switch; it is neither displayed nor selectable in translation mode.
        const withPending = (tokens = []) => pending ? h('span', { className: 'dsh-arxiv-pending' },
          h('span', { 'aria-hidden': true, className: 'dsh-arxiv-reserve', inert: '' }, inline(tokens, () => {})), h('span', { className: 'dsh-arxiv-stub' }, stub)) : inline(tokens, go)
        switch (block.type) {
          case 'list': return h(block.ordered ? 'ol' : 'ul', { key: block.id, start: block.ordered ? block.start : undefined, 'data-paper-anchor': block.id }, block.items.map(item => h('li', { key: item.id, 'data-paper-anchor': item.id }, item.blocks.map(child => passage(child)))))
          case 'figure': return h('figure', attributes, display.images.map((img, i) => h('img', { key: i, src: img.src, alt: img.alt, loading: 'lazy', referrerPolicy: 'no-referrer' })), display.caption.length > 0 && h('figcaption', null, withPending(display.caption)))
          case 'table': return h('div', { ...attributes, className: 'dsh-arxiv-tablewrap' }, h('table', null,
            display.caption.length > 0 && h('caption', null, withPending(display.caption)),
            h('tbody', null, display.rows.map((row, i) => h('tr', { key: i }, row.map((cell, j) => h(cell.header ? 'th' : 'td', { key: j, rowSpan: cell.rowspan, colSpan: cell.colspan }, pending ? h('span', { className: 'dsh-arxiv-reserve', 'aria-hidden': true, inert: '' }, inline(cell.inlines, () => {})) : inline(cell.inlines, go))))))), pending && display.caption.length === 0 && stub)
          case 'math': return h('div', attributes, block.math.mathml ? mathTree(block.math.mathml) : h('code', null, block.math.text), block.label && h('span', { className: 'dsh-arxiv-subtle' }, ` ${block.label}`))
          case 'quote': return h('blockquote', attributes, withPending(display.inlines))
          case 'pre': return h('pre', attributes, textOf(display.inlines))
          default: return h(heading || 'p', attributes, withPending(display.inlines))
        }
      }
      const button = (label, onClick, props = {}) => h('button', { type: 'button', onClick, ...props }, t(label))
      const heading = { id: 'paper:title', type: 'section-title', inlines: [{ type: 'text', text: paper?.title }] }
      const phase = player?.phase
      const playingIndex = units.findIndex(value => value.block.id === player?.id)
      return h('section', { className: 'dsh-arxiv-reader', 'data-pick': pick ? '' : undefined, 'aria-label': t('name') },
        h('div', { className: 'dsh-arxiv-head' }, h('strong', null, t('name')),
          h('form', { onSubmit: openPaper }, h('input', { 'aria-label': t('urlLabel'), placeholder: t('placeholder'), value: input, maxLength: 180, onChange: e => setInput(e.target.value) }), h('button', { type: 'submit', disabled: !input.trim() || loading }, t(loading ? 'opening' : 'open'))),
          typeof setChatHidden === 'function' && button(chatHidden ? 'showChat' : 'hideChat', () => setChatHidden(!chatHidden), { 'aria-expanded': !chatHidden }),
          button('config', () => setShowSettings(!showSettings), { 'aria-pressed': showSettings })),
        papers.length > 0 && h('div', { className: 'dsh-arxiv-tabs', role: 'group', 'aria-label': t('papers') }, papers.map(item => h('span', { className: 'dsh-arxiv-tab', key: item.id },
          h('button', { type: 'button', title: item.title, 'aria-pressed': item.id === activeId, onClick: () => pickTab(item.id) }, item.title),
          h('button', { type: 'button', onClick: () => closePaper(item.id), 'aria-label': `${t('close')}: ${item.title}` }, '×')))),
        openError && h('div', { className: 'dsh-arxiv-notice', role: 'alert' }, uiError(openError.error, t), ' ', openError.fallback && openError.error.code === 'html_unavailable' && h('a', { href: openError.fallback, target: '_blank', rel: 'noopener noreferrer' }, t('pdf'))),
        notice && h('div', { className: 'dsh-arxiv-notice', role: 'status' }, notice, ' ', h('button', { type: 'button', 'aria-label': t('dismiss'), onClick: () => setNotice('') }, '×')),
        showSettings ? h(ReaderSettings, { sessionId, t, onSave: voiceSettings, onClearTranslations: clearWorkspaceTranslations }) : paper ? h(React.Fragment, null,
          h('div', { className: 'dsh-arxiv-actions' },
            h('details', { className: 'dsh-arxiv-contents', ref: toc }, h('summary', null, t('contents')), h('ul', null, paper.sections.filter(section => section.title).map(section => h('li', { key: section.id, style: { paddingInlineStart: `${Math.min(3, Math.max(0, section.level - 1)) * 9}px` } }, h('button', { type: 'button', onClick: () => go(section.id) }, section.title))))),
            button('source', () => setView(false), { 'aria-pressed': !translated }), button(translated ? 'translated' : 'translate', () => setView(true), { 'aria-pressed': translated, title: t('transHelp') }),
            button(translateAll ? 'stopAll' : 'all', () => { if (!translated) setView(true); setTranslateAll(!translateAll) }, { title: t('wholeHelp') }),
            button(pick ? 'cancelPick' : 'read', () => { if (!units.length) { setNotice(t('noText')); return }; setPick(!pick) }, { 'aria-pressed': pick }),
            button('quote', quote, { title: t('selectQuote'), onMouseDown: e => e.preventDefault() }),
            h('a', { className: 'dsh-arxiv-link', href: paperPdf(paper), target: '_blank', rel: 'noopener noreferrer' }, 'PDF')),
          translated && h('div', { className: 'dsh-arxiv-actions dsh-arxiv-subtle' },
            `${t('progress')}: ${translateIds.filter(id => translations[transKey(paper.id, lang, id)]?.block).length}/${translateIds.length}`,
            button('retryIncomplete', () => { resetTranslation(true); setNotice(t('retryStarted')) }, { title: t('retryStarted'), disabled: clearingTranslations }),
            !translateAll && t('transHelp')),
          pick && h('div', { className: 'dsh-arxiv-notice', role: 'status' }, t('pick')),
          h('div', { className: 'dsh-arxiv-scroll', ref: scroll, tabIndex: 0, 'aria-label': t('view'), onScroll: detectPosition,
            onClickCapture: choosePassage, onKeyDownCapture: choosePassage,
            onWheel: () => { speech.current.follow = false }, onTouchMove: () => { speech.current.follow = false } },
            h('article', { className: 'dsh-arxiv-paper' }, passage(heading, 'h1'), paper.sections.map(section => h('section', { key: section.id, 'data-section': section.id, 'data-paper-anchor': section.id },
              section.title && passage(titleBlock(section), `h${Math.min(4, Math.max(2, section.level + 1))}`), section.blocks.map(block => passage(block))))))) : h('div', { className: 'dsh-arxiv-empty', role: 'status' }, t(loading ? 'opening' : 'empty')),
        !showSettings && player && h('div', { className: 'dsh-arxiv-player', role: 'group', 'aria-label': t('read') },
          h('span', { role: player.error ? 'alert' : 'status' }, player.error ?? t(phase)),
          button('previous', () => walk(-1), { disabled: playingIndex <= 0 }), button(phase === 'playing' || phase === 'preparing' ? 'pause' : phase === 'error' ? 'retry' : 'resume', pauseOrResume),
          button('next', () => walk(1), { disabled: playingIndex < 0 || playingIndex >= units.length - 1 }),
          h('label', null, t('speed'), ' ', h('select', { value: rate, onChange: changeRate }, [0.75, 1, 1.25, 1.5, 1.75, 2].map(value => h('option', { key: value, value }, `${value}×`)))),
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
      inject: ['slots', 'locale', 'sidebarRight'],
      apply(ctx) {
        for (const [language, dictionary] of Object.entries(COPY)) ctx.effect(() => ctx.locale.register(NS, language, dictionary))
        const t = ctx.locale.bind(NS)
        const style = () => h('style', null, STYLES)
        const sidebar = ctx.sidebarRight

        function CentralReadingLayout(props) {
          const preset = usePreset(props)
          const { sessionId, inputActions, t: text } = props
          const mainSession = React.useSyncExternalStore(
            React.useCallback(listener => sidebar.mounted.subscribe(listener), []),
            React.useCallback(() => sidebar.mounted.getSnapshot(), []),
          )
          const active = !!sessionId && sessionId === mainSession && preset === PRESET
          const [chatHidden, setChatHidden] = useState(false)
          const [paperWidth, setPaperWidth] = useState(60)
          const viewport = useRef(null)
          const drag = useRef(null)
          useEffect(() => {
            if (!active) return
            // Migrate the old right-pane Reader only when it is the active tab.
            // Do not alter other tabs or their order.
            const old = sidebar.active()
            if (old?.kind !== PRESET) return
            try { sidebar.hide(old.id); sidebar.close(old.id) } catch { /* The new central reader is independent. */ }
          }, [active, sessionId])
          if (!active) return null
          const changeWidth = value => setPaperWidth(Math.round(Math.max(38, Math.min(75, value))))
          return h('div', { className: 'dsh-arxiv-center', ref: viewport, 'data-chat-hidden': chatHidden ? '' : undefined, 'data-paper-width': paperWidth },
            style(), h(ReaderBoundary, { t: text, key: sessionId }, h(Reader, { sessionId, inputActions, t: text, chatHidden, setChatHidden })),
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
        ctx.slots.inject('settings.section', () => ctx.slots.register({ name: 'settings.section', id: PRESET, order: 20, label: () => t('name'), locale: NS }, props => h(React.Fragment, null, style(), h(ReaderSettings, { t: props.t }))))
      },
    }
  },
})
