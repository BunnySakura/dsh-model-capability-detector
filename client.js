window.__ModuleLoader__.load({
  id: 'dsh-model-capability-detector',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'modelCapabilityDetectorSettings'
    const PACKAGE = 'dsh-model-capability-detector'
    const SETTINGS_URL = 'api/model-capability-detector/settings'
    const UPDATES_URL = 'api/model-capability-detector/updates'
    const DETECTOR_URL = 'api/model-capability-detector/detector'
    const FIELD_NAMES = ['contextWindow', 'maxTokens', 'input', 'reasoningEfforts']
    const REASONS = ['no-original-record', 'not-disclosed-by-original', 'original-records-disagree', 'no-third-party-data', 'single-third-party-source', 'third-party-conflict', 'catalog-disabled', 'field-disabled', 'withheld', 'unknown', 'ambiguous']
    const TIERS = ['api', 'official', 'third-party', 'hint', 'legacy', 'manual']
    const WRITE_HEADERS = { 'content-type': 'application/json', 'x-model-capability-detector': '1' }
    // The Host composes this target; the page still refuses anything else.
    const INSTALL_SPEC = /^git\+https:\/\/github\.com\/BunnySakura\/dsh-model-capability-detector\.git#v?\d+\.\d+\.\d+$/
    const FIELD_GROUPS = [
      { id: 'detection', fields: ['enabled', 'discoveryTrigger', 'dryRun', 'overwrite', 'upgradeWritten'] },
      { id: 'fallback', fields: ['catalogFallback', 'catalogNumbers', 'catalogNumericStrategy', 'thirdPartySources'] },
      { id: 'reasoning', fields: ['reasoningPreset', 'probeEnabled'] },
      { id: 'aliases', fields: ['modelAliases', 'routeModelAliases'] },
      { id: 'advanced', fields: ['settingsNs', 'timeoutMs', 'debounceMs', 'startupDelayMs', 'maxResponseBytes', 'catalogUrl', 'catalogTimeoutMs', 'catalogMaxBytes', 'catalogTtlMs', 'openrouterUrl', 'litellmUrl'] },
      { id: 'diagnostics', fields: ['logging', 'logFile'] },
    ]
    const LABELS = {
      en: {
        overview: 'Overview',
        lookupPage: 'Look up',
        preferences: 'Settings',
        versions: 'Updates',
        aliases: 'Model aliases',
        advanced: 'Requests and cache',
        activeMode: 'Auto-detection on',
        pausedMode: 'Auto-detection off',
        previewMode: 'Preview only',
        fillMode: 'Keep manual values',
        overwriteMode: 'Overwrite enabled',
        providersCount: 'Channels',
        modelsCount: 'Models',
        completeCount: 'Fully configured',
        missingCount: 'Incomplete',
        searchModel: 'Search channels or models',
        lookupFromRow: 'Look up this model',
        pendingPolicy: 'Save or discard your changes before detecting, applying levels or probing.',
        overwriteWarning: 'Detection covers all channels, including models hidden by filters. It can replace manual values.',
        confirmOverwrite: 'Detect and overwrite',
        range: 'Allowed range',
        showGaps: 'Incomplete only',
        noResults: 'No matching models',
        savedView: 'Saved settings',
        foundValue: 'Suggested',
        applying: 'Applying…', previewNote: 'Expand models for sources. Detection may contact channels. Preview mode does not write changes.', previewDone: 'Preview complete. No settings were written.',
        'reasonnot-checked': 'Sources not checked',
        missingValue: 'Unset',
        warningFlag: 'Check limits',
        imageInput: 'Images',
        textInput: 'Text only',
        pending: 'Unsaved changes',
        billable: 'Probes send billable requests',
        refreshLocal: 'Refresh saved values',
        lookingUp: 'Looking up…',
        availableUpdate: 'Update available',
        checkFields: 'Check settings',
        title: 'Model Capability Detector', summary: 'Review model capabilities, look up models and configure detection.', on: 'On', off: 'Off',
        detection: 'Detection', fallback: 'Capability sources', diagnostics: 'Diagnostics', updates: 'Online updates',
        save: 'Save settings', saving: 'Saving…', saved: 'Settings saved and applied.', saveFailed: 'Settings were not saved.', conflict: 'Settings changed elsewhere. The latest values were loaded; review and save again.',
        discard: 'Discard changes', readOnly: 'No DSH home directory is available, so settings are read-only.', loading: 'Loading settings…', loadFailed: 'Could not read settings from the Host.',
        invalid: 'Enter a valid value within the allowed range.', refused: 'The Host refused a value: ',
        resetAll: 'Restore all defaults', resetStaged: 'All settings are set back to their defaults here. Save to apply, or discard to undo. Defaults are the values in the plugin configuration, or the built-in ones.',
        check: 'Check for updates', checking: 'Checking…', unchecked: 'Not checked yet.', checked: 'Check complete.', 'no-release': 'No stable release is available.', 'rate-limited': 'GitHub rate limit reached; try again later.', unavailable: 'Could not check GitHub. Detection remains unaffected.', cancelled: 'Check cancelled.',
        latest: 'Latest stable version', current: 'Installed version', release: 'Release notes', releaseExternal: 'View release on GitHub ↗', update: 'Update this plugin', confirm: 'Confirm update', cancel: 'Cancel',
        updateWarning: 'DSH will install this tagged version for this profile. The plugin manager controls compatibility, install scripts and the final result.',
        installing: 'Installing…', installApplied: 'Updated. Reload this page if the version shown here does not change.', installRestart: 'Installed. Restart DSH to finish loading the new version.',
        installFailed: 'The plugin manager did not install the update: ', installBuilds: 'The update needs install-script approval. Approve it from Plugins, then try again.',
        linkedNotice: 'This copy runs from a linked development folder. Updating through the plugin manager would replace that folder and can delete files in it, so the update button is hidden. Update it with git (pull the tag) instead.',
        installUnknown: 'The result is unknown. Open Plugins to check the installed version.', installNoManager: 'The plugin manager is unavailable here. Install the target below from Plugins → Add plugin.', installRefused: 'This update target was refused because it is not the fixed project repository.',
        enabledLabel: 'Enable capability detection', enabledHint: 'Turn the background detection and Models-page enrichment on or off.',
        settingsNsLabel: 'Model settings namespace', settingsNsHint: 'Settings namespace containing provider profiles.',
        discoveryTriggerLabel: 'Enrich model discovery', discoveryTriggerHint: 'Add API and original-spec metadata to the Models-page draft.',
        timeoutMsLabel: 'Channel request timeout (ms)', timeoutMsHint: 'Maximum time for one channel model-list request.',
        debounceMsLabel: 'Save debounce (ms)', debounceMsHint: 'Coalesce rapid provider-settings changes.',
        startupDelayMsLabel: 'Startup delay (ms)', startupDelayMsHint: 'Wait after startup before scanning saved providers. Applies at the next start.',
        maxResponseBytesLabel: 'Maximum channel response bytes', maxResponseBytesHint: 'Cancel model-list responses larger than this limit.',
        catalogFallbackLabel: 'Use public and verified sources', catalogFallbackHint: 'Use original-provider records when the channel API omits fields.',
        catalogUrlLabel: 'Catalog URL', catalogUrlHint: 'Public structured mirror (http or https, no credentials). Pinned official records work offline.',
        catalogTimeoutMsLabel: 'Catalog timeout (ms)', catalogTimeoutMsHint: 'Maximum time for the public catalog request.',
        catalogMaxBytesLabel: 'Maximum catalog bytes', catalogMaxBytesHint: 'Bound memory use while reading the catalog.',
        catalogTtlMsLabel: 'Catalog cache lifetime (ms)', catalogTtlMsHint: 'How long a successful catalog snapshot is reused.',
        catalogNumbersLabel: 'Fill numeric limits', catalogNumbersHint: 'Allow context-window and output-token values from accepted original sources.',
        catalogNumericStrategyLabel: 'Numeric source policy', catalogNumericStrategyHint: 'Official ignores reseller limits; legacy modes aggregate catalog publishers.',
        overwriteLabel: 'Overwrite existing values', overwriteHint: 'When detection is active, saving starts a scan of all channels and can replace manual values.',
        saveWarning: 'Saving will start detection across all channels and may replace manual values.', saveOverwrite: 'Save and overwrite',
        dryRunLabel: 'Preview without saving', dryRunHint: 'Calculate changes but do not write provider settings.',
        loggingLabel: 'Enable Host logs', loggingHint: 'Write sanitized diagnostic messages to the DSH logger.',
        logFileLabel: 'Diagnostic log file', logFileHint: 'Optional .log path inside DSH home (for example logs/detector.log). A non-empty path also enables Host logging.',
        updateCheckOnStartupLabel: 'Check for updates at startup', updateCheckOnStartupHint: 'Check the latest stable version shortly after startup. Off by default.',
        thirdPartySourcesLabel: 'Use third-party sources', thirdPartySourcesHint: 'When original records have no value, use OpenRouter, LiteLLM and models.dev, but only values at least two of them agree on.',
        openrouterUrlLabel: 'OpenRouter model list URL', openrouterUrlHint: 'Public model list (http or https, no credentials). Point it at a mirror if the default is unreachable.',
        litellmUrlLabel: 'LiteLLM model table URL', litellmUrlHint: 'Public model_prices_and_context_window.json (http or https, no credentials). Point it at a mirror if the default is unreachable.',
        upgradeWrittenLabel: 'Improve auto-filled values', upgradeWrittenHint: 'Use stronger sources only for values that still match a recorded plugin write.',
        modelAliasesLabel: 'Model name aliases', modelAliasesHint: 'One per line: channel name = standard model name (for example my-gateway-gpt = gpt-4o). Used when looking up original and third-party records.',
        routeModelAliasesLabel: 'Aliases for one channel', routeModelAliasesHint: 'One per line: route | model = canonical model. Route is case-sensitive; model names are case-insensitive. Overrides global aliases for that route; request IDs stay unchanged.',
        aliasesPending: 'Save alias edits before using them in a lookup.', aliasInvalid: 'Invalid alias lines: ', lookupRoute: 'Channel ID (optional)', lookupRouteHint: 'Enter a channel ID for its aliases or leave it blank for global aliases only. Lookup does not contact the channel.',
        'scopechannel-declared': 'Declared by channel; not measured', 'scopemodel-spec': 'Model specification; channel unconfirmed', scopeunconfirmed: 'Unconfirmed for channel',
        inputLimit: 'Separate input limit', 'warningoutput-exceeds-context': 'Maximum output exceeds the context window. Review these limits before use.',
        report: 'Detection report', reportLoad: 'Show report', reportLoading: 'Loading…', reportEmpty: 'No providers with models are configured.', reportFailed: 'Could not build the report.', reportNote: 'Show report checks public sources without saving. Detect again may contact channels and update all models, regardless of filters.',
        rescan: 'Detect again now', rescanning: 'Detecting…', rescanDone: 'Detection finished. The report has been refreshed.', rescanReportFailed: 'Detection finished, but the report could not be refreshed. Use Show report to retry.', rescanFailed: 'Detection could not finish. Check the settings and retry.',
        rescanRefused: 'Changes were not saved. Refresh saved values and try again.', rescanPartial: 'Some channel lists were unavailable. Check those channels and retry.',
        lookup: 'Look up a model name', lookupPlaceholder: 'Model name as the channel lists it', lookupRun: 'Look up', lookupFailed: 'Look-up failed.', matched: 'Matched', unmatched: 'No original record', aliased: 'via alias', votes: 'Third-party sources',
        fieldcontextWindow: 'Context window', fieldmaxTokens: 'Max output', fieldinput: 'Input', fieldreasoningEfforts: 'Reasoning', stateEmpty: 'Empty',
        tierapi: 'Channel API', tierofficial: 'Original provider', tiersibling: 'Same-line snapshots', 'tierthird-party': 'Third-party consensus', tierhint: 'API hint', tierlegacy: 'Legacy catalog', tiermanual: 'Set by you', tierpreset: 'Preset (a guess)',
        reasoning: 'Reasoning levels',
        staleHost: 'The running plugin does not know these options yet, so they are hidden. Reload the plugin or restart DSH to load the new version: ',
        reasoningPresetLabel: 'Preset for unknown levels', reasoningPresetHint: 'When the sources agree a model reasons but name no level, fill this preset. It is a guess about what your channel accepts; any real source replaces it later. Off by default.',
        discoveryReasoningNote: 'DSH does not import reasoning levels into drafts. After saving the provider, check Overview for detected levels. The model picker updates automatically. An open editor keeps its draft; finish your edits before reopening it to see saved changes.',
        probeEnabledLabel: 'Allow probe requests', probeEnabledHint: 'Adds a Probe button to the report. A probe sends about eight tiny chat requests to your channel for one model (billable, a few hundred tokens each). Never runs by itself.',
        presetNone: 'None (leave blank)', presetPick: 'Preset to apply', presetApply: 'Apply preset', applyDone: 'Applied.', applyFailed: 'Not applied: ',
        supportyes: 'sources say it reasons', supportno: 'sources say it does not reason',
        probe: 'Probe channel', probing: 'Probing…', probeFailed: 'Probe failed: ', probeApply: 'Apply probe result', probeDefaultThinks: 'reasons even without a level', probeNoValidation: 'channel accepts any level, so acceptance proves little',
        probeverdictproposal: 'Levels the channel accepts', probeverdictunverifiable: 'Cannot tell which levels work', 'probeverdictno-evidence': 'No sign that a level changes anything',
        probereasonunauthorized: 'the key was refused', 'probereasonnot-found': 'endpoint or model not found', 'probereasonrate-limited': 'rate limited', probereasonunreachable: 'channel unreachable', 'probereasonserver-error': 'channel error', 'probereasonbaseline-rejected': 'the channel rejected a plain request', 'probereasonprobe-disabled': 'probing is off', 'probereasonunsupported-api': 'only OpenAI-compatible chat channels can be probed', probereasonbusy: 'another probe is running',
        'reasonno-original-record': 'No original-provider record', 'reasonnot-disclosed-by-original': 'Original record does not state it', 'reasonoriginal-records-disagree': 'Original records disagree',
        'reasonno-third-party-data': 'No third-party data', 'reasonsingle-third-party-source': 'Only one third-party source', 'reasonthird-party-conflict': 'Third-party sources disagree',
        'reasoncatalog-disabled': 'Public sources are off', 'reasonfield-disabled': 'This field is not filled from sources', reasonwithheld: 'Withheld: sources disagree', reasonunknown: 'Model not found', reasonambiguous: 'Name matches several models',        strategyOfficial: 'Original-provider specifications (recommended)', strategyMinimum: 'Legacy: minimum across matching publishers', strategyConsensus: 'Legacy: accept numbers only when publishers agree',
      },
      zh: {
        overview: '检测概览',
        lookupPage: '模型试查',
        preferences: '检测设置',
        versions: '版本更新',
        aliases: '模型别名',
        advanced: '请求与缓存',
        activeMode: '自动检测已开启',
        pausedMode: '自动检测已关闭',
        previewMode: '仅预览',
        fillMode: '保留手填值',
        overwriteMode: '允许覆盖',
        providersCount: '渠道',
        modelsCount: '模型',
        completeCount: '四项已配置',
        missingCount: '有缺项',
        searchModel: '搜索渠道或模型',
        lookupFromRow: '试查此模型',
        pendingPolicy: '请先保存或放弃更改，再重新检测、套用等级或探测渠道。',
        overwriteWarning: '将重新检测所有渠道，包括筛选后隐藏的模型。手动填写的值也可能被替换。',
        confirmOverwrite: '确认检测并覆盖',
        range: '允许范围',
        showGaps: '只看缺项',
        noResults: '没有符合条件的模型',
        savedView: '已保存的配置',
        foundValue: '参考值',
        applying: '套用中…', previewNote: '展开模型查看来源。重新检测会请求渠道，当前仅预览，不写入配置。', previewDone: '预览完成，未写入配置。',
        'reasonnot-checked': '未查来源',
        missingValue: '未配置',
        warningFlag: '请核对上限',
        imageInput: '支持识图',
        textInput: '仅文本',
        pending: '有未保存的更改',
        billable: '探测会产生计费请求',
        refreshLocal: '刷新配置',
        lookingUp: '查询中…',
        availableUpdate: '有新版本',
        checkFields: '请检查设置',
        title: '模型能力检测器', summary: '查看模型能力与缺项，试查模型并调整检测策略。', on: '开启', off: '关闭',
        detection: '常用选项', fallback: '能力来源', diagnostics: '诊断日志', updates: '在线更新',
        save: '保存设置', saving: '保存中…', saved: '设置已保存并生效。', saveFailed: '设置未保存。', conflict: '设置已在别处被修改，已载入最新值。请检查后重新保存。',
        discard: '放弃更改', readOnly: '找不到 DSH 主目录，设置只读。', loading: '正在读取设置…', loadFailed: '无法从 Host 读取设置。',
        invalid: '请输入范围内的有效值。', refused: 'Host 拒绝了以下取值：',
        resetAll: '恢复全部默认', resetStaged: '已恢复为插件配置或内置默认值。点击“保存设置”生效，或点击“放弃更改”撤销。',
        check: '检查更新', checking: '检查中…', unchecked: '尚未检查。', checked: '检查完成。', 'no-release': '暂无稳定版发布。', 'rate-limited': 'GitHub 请求达到限流，请稍后重试。', unavailable: '无法检查 GitHub，不影响能力检测。', cancelled: '检查已取消。',
        latest: '最新稳定版本', current: '当前安装版本', release: '更新说明', releaseExternal: '在 GitHub 查看发布页 ↗', update: '更新此插件', confirm: '确认更新', cancel: '取消',
        updateWarning: 'DSH 将为此 profile 安装该固定版本。兼容性、安装脚本和最终结果均由插件管理器控制。',
        installing: '安装中…', installApplied: '已更新。若此处版本号没有变化，请刷新页面。', installRestart: '已安装。请重启 DSH 以完成新版本加载。',
        installFailed: '插件管理器未能安装更新：', installBuilds: '该更新需要批准安装脚本。请在“插件”页批准后重试。',
        linkedNotice: '当前运行的是链接到开发目录的副本。通过插件管理器更新会替换该目录，并可能删除其中的文件，因此已隐藏更新按钮。请用 git 拉取对应标签来更新。',
        installUnknown: '结果未知。请打开“插件”页确认已安装版本。', installNoManager: '此处无法使用插件管理器。请到“插件 → 添加插件”安装下方目标。', installRefused: '更新目标不是固定的项目仓库，已被拒绝。',
        enabledLabel: '启用能力检测', enabledHint: '开启或关闭后台检测与模型页增强。',
        settingsNsLabel: '模型设置命名空间', settingsNsHint: '保存渠道配置的设置命名空间。',
        discoveryTriggerLabel: '增强模型发现', discoveryTriggerHint: '将 API 和原厂规格信息补充到模型页草稿。',
        timeoutMsLabel: '渠道请求超时（毫秒）', timeoutMsHint: '单次渠道模型列表请求的最长时间。',
        debounceMsLabel: '保存防抖（毫秒）', debounceMsHint: '合并短时间内连续的渠道设置更改。',
        startupDelayMsLabel: '启动延迟（毫秒）', startupDelayMsHint: '启动后等待多久再扫描已保存渠道，下次启动生效。',
        maxResponseBytesLabel: '渠道响应字节上限', maxResponseBytesHint: '超过限制时取消模型列表响应。',
        catalogFallbackLabel: '使用公开及已核验来源', catalogFallbackHint: '渠道 API 未披露字段时使用原厂记录。',
        catalogUrlLabel: '目录 URL', catalogUrlHint: '公开结构化镜像（http 或 https，不含凭据）。固定核验的原厂规格可离线使用。',
        catalogTimeoutMsLabel: '目录请求超时（毫秒）', catalogTimeoutMsHint: '公开目录请求的最长时间。',
        catalogMaxBytesLabel: '目录字节上限', catalogMaxBytesHint: '限制读取目录时的内存占用。',
        catalogTtlMsLabel: '目录缓存时长（毫秒）', catalogTtlMsHint: '成功读取的目录快照复用时间。',
        catalogNumbersLabel: '填写数值上限', catalogNumbersHint: '允许从可信原厂来源补充上下文和输出 token 上限。',
        catalogNumericStrategyLabel: '数值来源策略', catalogNumericStrategyHint: '原厂模式不采纳转售商限制；旧模式聚合目录发布者。',
        overwriteLabel: '覆盖已有值', overwriteHint: '检测开启且非预览时，保存设置会触发全量检测，可能替换手填值。',
        saveWarning: '保存后将检测全部渠道，可能替换手填值。', saveOverwrite: '确认保存并覆盖',
        dryRunLabel: '仅预览不保存', dryRunHint: '计算改动但不写入渠道配置。',
        loggingLabel: '启用 Host 日志', loggingHint: '向 DSH logger 输出已脱敏诊断信息。',
        logFileLabel: '诊断日志文件', logFileHint: '可选，DSH 主目录内以 .log 结尾的路径（如 logs/detector.log）。非空时也会启用 Host 日志。',
        updateCheckOnStartupLabel: '启动时检查更新', updateCheckOnStartupHint: '启动后不久检查最新稳定版，默认关闭。',
        thirdPartySourcesLabel: '使用第三方来源', thirdPartySourcesHint: '原厂记录没有值时，参考 OpenRouter、LiteLLM 和 models.dev，且只采用至少两家一致的值。',
        openrouterUrlLabel: 'OpenRouter 模型列表 URL', openrouterUrlHint: '公开模型列表（http 或 https，不含凭据）。默认地址访问不了时，改成镜像地址。',
        litellmUrlLabel: 'LiteLLM 模型表 URL', litellmUrlHint: '公开的 model_prices_and_context_window.json（http 或 https，不含凭据）。默认地址访问不了时，改成镜像地址。',
        upgradeWrittenLabel: '更新自动填写的值', upgradeWrittenHint: '有更可靠的来源时，只更新仍与插件写入记录一致的值。',
        modelAliasesLabel: '模型名别名', modelAliasesHint: '每行一条：渠道里的名字 = 标准模型名（例如 my-gateway-gpt = gpt-4o）。查询原厂和第三方记录时使用。',
        routeModelAliasesLabel: '指定渠道的模型别名', routeModelAliasesHint: '每行：渠道 ID | 模型名 = 标准模型名。渠道 ID 区分大小写，模型名不区分大小写；优先于全局别名，不修改实际请求 ID。',
        aliasesPending: '别名修改保存后才会用于试查。', aliasInvalid: '以下行的别名无效：', lookupRoute: '渠道 ID（可选）', lookupRouteHint: '填写渠道 ID 可使用该渠道的别名，留空只用全局别名。试查不会请求渠道。',
        'scopechannel-declared': '渠道声明，未经实测', 'scopemodel-spec': '模型规格，渠道未确认', scopeunconfirmed: '渠道未确认',
        inputLimit: '独立输入上限', 'warningoutput-exceeds-context': '最大输出超过上下文窗口，请在使用前核对这些限制。',
        report: '检测报告', reportLoad: '查看报告', reportLoading: '加载中…', reportEmpty: '没有配置带模型的渠道。', reportFailed: '无法生成报告。', reportNote: '查看报告只查公开资料，不写入。重新检测可能请求渠道并更新所有模型，不受筛选影响。',
        rescan: '立即重新检测', rescanning: '检测中…', rescanDone: '检测完成，报告已自动刷新。', rescanReportFailed: '检测已完成，但报告刷新失败。请点击“查看报告”重试。', rescanFailed: '检测未完成，请检查设置后重试。',
        rescanRefused: '未能保存检测结果，请刷新已保存值后重试。', rescanPartial: '部分渠道的模型列表获取失败，请检查渠道后重试。',
        lookup: '试查模型名', lookupPlaceholder: '渠道里列出的模型名', lookupRun: '查询', lookupFailed: '查询失败。', matched: '已匹配', unmatched: '没有原厂记录', aliased: '经别名', votes: '第三方来源',
        fieldcontextWindow: '上下文窗口', fieldmaxTokens: '最大输出', fieldinput: '输入', fieldreasoningEfforts: '推理', stateEmpty: '空',
        tierapi: '渠道 API', tierofficial: '原厂', tiersibling: '同系快照推断', 'tierthird-party': '第三方一致', tierhint: 'API 参考值', tierlegacy: '旧版目录', tiermanual: '你手动设置', tierpreset: '预设（猜测值）',
        reasoning: '推理等级',
        staleHost: '正在运行的插件还不认识这些选项，已先隐藏。请重载插件或重启 DSH 以加载新版本：',
        reasoningPresetLabel: '等级未知时套用的预设', reasoningPresetHint: '来源一致认为模型会推理、却没给出任何等级时，填入这套预设。它只是对渠道可接受取值的猜测，之后出现真实来源会自动替换。默认关闭。',
        discoveryReasoningNote: 'DSH 导入模型时不把推理等级带入草稿。保存渠道后，可在概览查看已识别的等级，聊天模型选择器会自动更新。已打开的编辑卡会保留草稿，处理完未保存的改动后再重开卡片查看。',
        probeEnabledLabel: '允许探测请求', probeEnabledHint: '在检测报告里增加“探测渠道”按钮。一次探测会向你的渠道就一个模型发约 8 个极小的对话请求（计费，每个几百 token）。不会自动运行。',
        presetNone: '不套用（留空）', presetPick: '要套用的预设', presetApply: '套用预设', applyDone: '已套用。', applyFailed: '未套用：',
        supportyes: '来源认为会推理', supportno: '来源认为不推理',
        probe: '探测渠道', probing: '探测中…', probeFailed: '探测失败：', probeApply: '套用探测结果', probeDefaultThinks: '不指定等级也会推理', probeNoValidation: '渠道接受任何等级，接受不能说明什么',
        probeverdictproposal: '渠道接受的等级', probeverdictunverifiable: '无法判断哪些等级有效', 'probeverdictno-evidence': '没有迹象表明等级起作用',
        probereasonunauthorized: '密钥被拒绝', 'probereasonnot-found': '找不到地址或模型', 'probereasonrate-limited': '被限流', probereasonunreachable: '连不上渠道', 'probereasonserver-error': '渠道出错', 'probereasonbaseline-rejected': '渠道拒绝了普通请求', 'probereasonprobe-disabled': '探测已关闭', 'probereasonunsupported-api': '只能探测 OpenAI 兼容的对话渠道', probereasonbusy: '另一个探测正在进行',
        'reasonno-original-record': '没有原厂记录', 'reasonnot-disclosed-by-original': '原厂记录未给出', 'reasonoriginal-records-disagree': '原厂记录不一致',
        'reasonno-third-party-data': '没有第三方数据', 'reasonsingle-third-party-source': '只有一家第三方来源', 'reasonthird-party-conflict': '第三方来源不一致',
        'reasoncatalog-disabled': '公开来源已关闭', 'reasonfield-disabled': '此字段不从来源填写', reasonwithheld: '来源不一致，未填', reasonunknown: '没找到该模型', reasonambiguous: '名称对应多个模型',        strategyOfficial: '原厂规格（推荐）', strategyMinimum: '旧版：匹配发布者中取最小值', strategyConsensus: '旧版：发布者数值一致时才填写',
      },
    }
    for (const dictionary of Object.values(LABELS)) {
      for (const [key, value] of Object.entries(dictionary)) {
        if (typeof value !== 'string') throw new TypeError(`Locale entry ${key} must be a string`)
      }
    }
    const own = (value, key) => Object.prototype.hasOwnProperty.call(value ?? {}, key)
    const rowStyle = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }
    const muted = { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' }
    const rule = '1px solid var(--dsw-alias-border-l1)'
    const panel = { border: rule, borderRadius: 10, padding: '0 14px', marginTop: 12 }
    const autoColumns = (width) => ({ display: 'grid', gap: 10, gridTemplateColumns: `repeat(auto-fit, minmax(min(${width}px, 100%), 1fr))` })
    const highlight = { color: 'var(--dsw-alias-brand-primary)', fontWeight: 600 }
    const menu = ['overview', 'lookupPage', 'preferences', 'versions']
    const inputStyle = { width: '100%', boxSizing: 'border-box', font: 'inherit', color: 'var(--dsw-alias-label-primary)', background: 'var(--dsw-alias-bg-base)', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 6, padding: '8px 10px' }
    const primaryButton = { font: 'inherit', color: 'var(--dsw-alias-label-primary)', background: 'var(--dsw-alias-bg-layer-1)', border: '1px solid var(--dsw-alias-border-l2)', borderRadius: 6, padding: '7px 12px', cursor: 'pointer' }
    const secondaryButton = { ...primaryButton, background: 'transparent' }
    const smallButton = { ...secondaryButton, padding: '3px 7px', fontSize: 12 }
    const progress = (label) => h('progress', { 'aria-label': label, style: { display: 'block', width: '100%', height: 5, margin: '8px 0', accentColor: 'var(--dsw-alias-brand-primary)' } })

    /** Accept both a plain result and the `{ ok, value, error }` Remote envelope. */
    const unwrap = (raw) => {
      if (raw !== null && typeof raw === 'object' && typeof raw.ok === 'boolean') {
        if (raw.ok) return { value: raw.value }
        return { error: raw.error?.message ?? raw.error?.code ?? 'error' }
      }
      return { value: raw }
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, LABELS))
        const t = ctx.locale.bind(NS)
        const url = (path) => new URL(path, document.baseURI).toString()
        let alive = true
        ctx.effect(() => () => { alive = false })
        // Subscribe in Cordis, not during React render. A page only observes its
        // saved report; it never replaces the Models editor's unsaved draft.
        const reportListeners = new Set()
        const invalidate = (ns, revision) => {
          if (alive) for (const listener of reportListeners) listener(ns, revision)
        }
        ctx.inject?.(['remote'], (owner) => {
          owner.effect(() => owner.remote.$on('settings/document-updated', invalidate))
        })
        ctx.on?.('connection/reset', () => invalidate())
        const request = async (path, input) => {
          const response = await fetch(url(path), {
            method: input ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store',
            headers: input ? WRITE_HEADERS : undefined, body: input ? JSON.stringify(input) : undefined,
          })
          const body = await response.json().catch(() => ({}))
          return { status: response.status, body }
        }
        const pluginManager = () => {
          try { return ctx.get?.('remote:pluginManager') ?? ctx.get?.('remote.pluginManager') ?? ctx.remote?.pluginManager } catch { return undefined }
        }

        function SettingsPage() {
          const [page, setPage] = React.useState('overview')
          const [query, setQuery] = React.useState('')
          const [onlyGaps, setOnlyGaps] = React.useState(false)
          const reportRequest = React.useRef(0)
          const reportSync = React.useRef({})
          const probeGeneration = React.useRef(0)
          const [state, setState] = React.useState({ phase: 'loading' })
          const [draft, setDraft] = React.useState({})
          const [resets, setResets] = React.useState({})
          const [busy, setBusy] = React.useState(false)
          const [message, setMessage] = React.useState('')
          const [updateState, setUpdateState] = React.useState({ status: 'unchecked' })
          const [confirming, setConfirming] = React.useState(false)
          const [checking, setChecking] = React.useState(false)
          const [installing, setInstalling] = React.useState(false)
          const [installMessage, setInstallMessage] = React.useState('')
          const [aliasText, setAliasText] = React.useState(null)
          const [routeAliasText, setRouteAliasText] = React.useState(null)
          const [report, setReport] = React.useState(null)
          const [reportBusy, setReportBusy] = React.useState(false)
          const [rescanState, setRescanState] = React.useState('')
          const [lookupName, setLookupName] = React.useState('')
          const [lookupRoute, setLookupRoute] = React.useState('')
          const [lookupResult, setLookupResult] = React.useState(null)
          const [lookingUp, setLookingUp] = React.useState(false)
          const [rows, setRows] = React.useState({})
          const mounted = React.useRef(true)

          const load = async () => {
            try {
              const { status, body } = await request(SETTINGS_URL)
              if (!alive || !mounted.current) return
              setState(status === 200 && body.ok ? { phase: 'ready', ...body } : { phase: 'failed' })
            } catch { if (alive && mounted.current) setState({ phase: 'failed' }) }
          }

          const ready = state.phase === 'ready'
          const editing = ready && state.writable === true
          const effective = ready ? state.effective : {}
          // A field marked for reset shows the value it will fall back to, not the saved one.
          // `defaults` is the layer below the saved overrides (plugin config, else built-in).
          const fallbackFor = Object.fromEntries(Object.keys(resets).filter((key) => ready && own(state.defaults, key)).map((key) => [key, state.defaults[key]]))
          const shown = { ...effective, ...fallbackFor, ...draft }
          const overrides = ready ? state.overrides : {}
          // Only options the running Host describes are shown. A Host that predates the page
          // (not reloaded yet) does not know the newer ones; a plain text box would mislead.
          const described = (key) => ready && own(state.fields, key)
          const missing = ready ? FIELD_GROUPS.flatMap((group) => group.fields).filter((key) => !described(key)) : []
          const touched = [...new Set([...Object.keys(draft), ...Object.keys(resets)])]
          const changed = touched.length > 0
          const policyChanged = touched.some((key) => key !== 'updateCheckOnStartup')
          const scanning = rescanState === 'rescanning'
          const checkingOverwrite = rescanState === 'confirmOverwrite'
          const rowBusy = Object.values(rows).some((row) => row.pendingAction)
          const detectionBlocked = !ready || busy || policyChanged || reportBusy || scanning || rowBusy || effective.enabled === false
          const rowBlocked = detectionBlocked || checkingOverwrite || effective.dryRun === true

          const edit = (key, value) => {
            setDraft((previous) => ({ ...previous, [key]: value }))
            setResets((previous) => { const next = { ...previous }; delete next[key]; return next })
            setMessage('')
          }
          // Stage "everything back to default": drop typed edits and mark every saved override
          // for removal. Nothing is stored until Save; Discard puts the page back as it was.
          const saved = Object.keys(overrides)
          const canResetAll = editing && !busy && (saved.some((key) => !own(resets, key)) || Object.keys(draft).length > 0)
          const resetAll = () => {
            setDraft({})
            setResets(Object.fromEntries(saved.map((key) => [key, true])))
            setAliasText(null); setRouteAliasText(null)
            setMessage('resetStaged')
          }
          const discard = () => { setDraft({}); setResets({}); setAliasText(null); setRouteAliasText(null); setMessage('') }
          const valid = (key, value) => {
            const meta = state.fields?.[key]
            if (meta?.type === 'integer') return Number.isSafeInteger(value) && value >= meta.min && value <= meta.max
            if (meta?.type === 'string') return typeof value === 'string' && value.trim().length > 0
            return true
          }
          const save = async () => {
            if (!changed || !editing || busy || scanning || lookingUp || rowBusy || invalidAliases) return
            for (const key of Object.keys(draft)) if (!valid(key, draft[key])) { setMessage('invalid'); return }
            if (shown.enabled !== false && shown.overwrite && !shown.dryRun && message !== 'saveWarning') {
              setMessage('saveWarning'); return
            }
            setBusy(true)
            let outcome
            try { outcome = await request(SETTINGS_URL, { revision: state.revision, set: draft, unset: Object.keys(resets) }) } catch { outcome = { status: 0, body: {} } }
            if (!alive || !mounted.current) return
            setBusy(false)
            if (outcome.status === 200 && outcome.body.ok) {
              probeGeneration.current++; setRows({}); setLookupResult(null); setRescanState(''); void loadReport(true)
              setState({ phase: 'ready', ...outcome.body }); setDraft({}); setResets({}); setAliasText(null); setRouteAliasText(null); setMessage('saved'); return
            }
            if (outcome.status === 409 && outcome.body.revision) {
              setState({ phase: 'ready', ...outcome.body }); setDraft({}); setResets({}); setAliasText(null); setRouteAliasText(null); setMessage('conflict'); return
            }
            setMessage(outcome.status === 400 ? 'refused' : 'saveFailed')
            if (outcome.body.errors) setMessage(`refused:${outcome.body.errors.join(', ')}`)
          }
          const check = async () => {
            setChecking(true)
            try {
              const { body } = await request(UPDATES_URL, { action: 'check', refresh: true })
              if (alive && mounted.current) { setUpdateState(body); setConfirming(false); setInstallMessage('') }
            } catch { if (alive && mounted.current) setUpdateState({ ...updateState, status: 'unavailable' }) }
            finally { if (alive && mounted.current) setChecking(false) }
          }
          const finishInstall = (key, detail) => { if (alive && mounted.current) { setInstalling(false); setInstallMessage(detail ? `${key}:${detail}` : key) } }
          const installUpdate = async () => {
            setConfirming(false)
            if (updateState.linked === true) { setInstallMessage('linkedNotice'); return }
            const spec = updateState.installTarget
            if (typeof spec !== 'string' || !INSTALL_SPEC.test(spec)) { setInstallMessage('installRefused'); return }
            const manager = pluginManager()
            if (typeof manager?.installBundle !== 'function') { setInstallMessage('installNoManager'); return }
            setInstalling(true); setInstallMessage('')
            const requestId = `model-capability-detector-${Date.now().toString(36)}`
            let result
            try { result = unwrap(await manager.installBundle(spec, { enabled: true, requestId })) } catch { finishInstall('installUnknown'); return }
            if (result.error !== undefined) { finishInstall('installFailed', result.error); return }
            const outcome = result.value ?? {}
            if (Array.isArray(outcome.pendingBuilds) && outcome.pendingBuilds.length > 0) { finishInstall('installBuilds'); return }
            if (outcome.application === 'applied') finishInstall('installApplied')
            else if (outcome.application === 'restart-required') finishInstall('installRestart')
            else if (outcome.error?.code === 'already-installed') finishInstall('installApplied')
            else finishInstall('installFailed', outcome.error?.diagnostic ?? outcome.error?.code ?? outcome.application ?? 'unknown')
          }
          const loadReport = async (localOnly = false) => {
            const id = ++reportRequest.current
            const sync = reportSync.current
            sync.pending = true
            sync.change = undefined
            setReportBusy(true)
            try {
              const { body } = await request(localOnly ? `${DETECTOR_URL}?view=local` : DETECTOR_URL)
              if (!alive || !mounted.current || id !== reportRequest.current) return false
              const ok = body.ok === true && Array.isArray(body.routes)
              // Coalesce changes during a read. Never retry an online lookup
              // implicitly, and retain a full report if it already saw the write.
              if (sync.change && (!ok || sync.change.revision == null || sync.change.revision !== body.revision)) return loadReport(true)
              sync.ns = body.settingsNs ?? sync.ns
              sync.revision = ok ? body.revision : undefined
              setReport(ok ? body : { failed: true })
              return ok
            } catch {
              if (alive && mounted.current && id === reportRequest.current) {
                if (sync.change) return loadReport(true)
                sync.revision = undefined
                setReport({ failed: true })
              }
              return false
            } finally {
              if (alive && mounted.current && id === reportRequest.current) {
                sync.pending = false
                setReportBusy(false)
              }
            }
          }
          React.useEffect(() => {
            mounted.current = true
            const refreshSaved = (ns, revision) => {
              const sync = reportSync.current
              if (ns && sync.ns && ns !== sync.ns) return
              if (revision != null && revision === sync.revision) return
              probeGeneration.current++
              setRows({})
              if (sync.pending) sync.change = { revision }
              else void loadReport(true)
            }
            reportListeners.add(refreshSaved)
            void load()
            void loadReport(true)
            request(UPDATES_URL).then(({ body }) => { if (mounted.current) setUpdateState(body) }).catch(() => { if (mounted.current) setUpdateState({ status: 'unavailable' }) })
            return () => { mounted.current = false; reportListeners.delete(refreshSaved) }
          }, [])
          const rescan = async () => {
            if (detectionBlocked) return
            if (effective.overwrite && !effective.dryRun && !checkingOverwrite) {
              setRescanState('confirmOverwrite')
              return
            }
            setRescanState('rescanning')
            try {
              const { body } = await request(DETECTOR_URL, { action: 'rescan' })
              if (alive && mounted.current) {
                if (!body.ok) { setRescanState(body.reason === 'refused' ? 'rescanRefused' : 'rescanFailed'); return }
                const refreshed = await loadReport()
                if (alive && mounted.current) setRescanState(!refreshed ? 'rescanReportFailed' : body.partial ? 'rescanPartial' : 'rescanDone')
              }
            } catch { if (alive && mounted.current) setRescanState('rescanFailed') }
          }
          const runLookup = async () => {
            if (!lookupName.trim() || lookingUp || busy) return
            setLookingUp(true); setLookupResult(null)
            try {
              const { body } = await request(DETECTOR_URL, { action: 'lookup', model: lookupName, ...(lookupRoute.trim() ? { route: lookupRoute.trim() } : {}) })
              if (alive && mounted.current) setLookupResult(body.ok ? body : { failed: true })
            } catch { if (alive && mounted.current) setLookupResult({ failed: true }) }
            finally { if (alive && mounted.current) setLookingUp(false) }
          }
          const lookupOnEnter = (event) => {
            if (event.key !== 'Enter' || event.nativeEvent?.isComposing || event.repeat) return
            event.preventDefault()
            void runLookup()
          }
          // Per-model state for the preset picker and the probe, keyed by route and model.
          const rowKey = (route, model) => JSON.stringify([route, model])
          const patchRow = (route, model, patch) => setRows((previous) => ({ ...previous, [rowKey(route, model)]: { ...previous[rowKey(route, model)], ...patch } }))
          const applyRow = async (route, model, payload) => {
            if (rowBlocked) return
            patchRow(route, model, { pendingAction: payload.preset ? 'preset' : 'proposal', message: '' })
            try {
              const { body } = await request(DETECTOR_URL, { action: 'apply-reasoning', route, model, revision: report.revision, ...payload })
              if (!alive || !mounted.current) return
              if (body.ok) { patchRow(route, model, { pendingAction: null, message: 'applyDone', probe: undefined }); await loadReport() }
              else patchRow(route, model, { pendingAction: null, message: `applyFailed:${body.reason ?? 'error'}` })
            } catch { if (alive && mounted.current) patchRow(route, model, { pendingAction: null, message: 'applyFailed:error' }) }
          }
          const probeRow = async (route, model) => {
            if (rowBlocked) return
            const generation = probeGeneration.current
            patchRow(route, model, { pendingAction: 'probe', message: '', probe: undefined })
            try {
              const { body } = await request(DETECTOR_URL, { action: 'probe', route, model, revision: report.revision })
              if (alive && mounted.current && generation === probeGeneration.current) patchRow(route, model, { pendingAction: null, probe: body })
            } catch { if (alive && mounted.current && generation === probeGeneration.current) patchRow(route, model, { pendingAction: null, probe: { ok: false, reason: 'unreachable' } }) }
          }
          const probeView = (route, model, probe, pendingAction) => {
            if (!probe) return null
            if (!probe.ok) return h('div', { role: 'status', style: { fontSize: 12 } }, `${t('probeFailed')}${word(`probereason${probe.reason}`, probe.reason ?? '')}`)
            const levels = Object.entries(probe.levels ?? {}).map(([level, status]) => `${level} ${status}`).join(' · ')
            return h('div', { role: 'status', style: { fontSize: 12 } },
              h('div', {}, `${t(`probeverdict${probe.verdict}`)}${probe.proposal ? `: ${Object.keys(probe.proposal).join('/')}` : ''}`),
              h('div', { style: { color: 'var(--dsw-alias-label-secondary)' } }, levels),
              probe.baseline?.reasoned ? h('div', {}, t('probeDefaultThinks')) : null,
              probe.validates === false ? h('div', {}, t('probeNoValidation')) : null,
              probe.proposal ? h('button', { type: 'button', disabled: rowBlocked, onClick: () => applyRow(route, model, { efforts: probe.proposal }), style: smallButton }, t(pendingAction === 'proposal' ? 'applying' : 'probeApply')) : null)
          }
          // Offered only where nothing is configured and no source named any level.
          const reasoningTools = (route, model, info) => {
            const key = rowKey(route.route, model.id)
            const row = rows[key] ?? {}
            const feedback = row.message ? h('span', { role: 'status' }, describe(row.message)) : null
            if (report?.localOnly || info?.state !== 'empty' || !report?.presets) return feedback
            const ids = Object.keys(report.presets)
            const picked = row.pick ?? (ids.includes(report.preset) ? report.preset : ids[0])
            const probeable = effective.enabled !== false && report.probeEnabled === true && route.api === 'openai-completions'
            return h('div', { style: { marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center', fontSize: 12 } },
              info.support === 'yes' || info.support === 'no' ? h('span', {}, t(`support${info.support}`)) : null,
              ids.length > 0 ? h('select', { 'aria-label': t('presetPick'), value: picked, disabled: !!row.pendingAction, onChange: (event) => patchRow(route.route, model.id, { pick: event.currentTarget.value }), style: { ...inputStyle, width: 'auto', maxWidth: '100%', padding: '3px 6px', fontSize: 12 } },
                ...ids.map((id) => h('option', { value: id, key: id }, optionLabel('reasoningPreset', id)))) : null,
              ids.length > 0 ? h('button', { type: 'button', disabled: rowBlocked || !picked, onClick: () => applyRow(route.route, model.id, { preset: picked }), style: smallButton }, t(row.pendingAction === 'preset' ? 'applying' : 'presetApply')) : null,
              probeable ? h('span', { style: muted }, t('billable')) : null,
              probeable ? h('button', { type: 'button', disabled: rowBlocked, onClick: () => probeRow(route.route, model.id), style: smallButton }, t(row.pendingAction === 'probe' ? 'probing' : 'probe')) : null,
              row.pendingAction === 'probe' ? progress(t('probing')) : null,
              feedback,
              probeView(route.route, model.id, row.probe, row.pendingAction))
          }
          const aliasLines = (aliases) => Object.entries(aliases ?? {}).map(([from, to]) => `${from} = ${to}`).join('\n')
          const routeAliasLines = (aliases) => Object.entries(aliases ?? {}).flatMap(([route, models]) => Object.entries(models ?? {}).map(([from, to]) => `${route} | ${from} = ${to}`)).join('\n')
          const parseAliases = (text, scoped = false) => {
            const result = {}, errors = [], seen = new Set()
            text.split(/\r?\n/).forEach((line, index) => {
              if (!line.trim()) return
              const parts = line.split('=')
              const left = parts[0]?.trim(), to = parts[1]?.trim()
              const names = scoped ? left?.split('|').map((part) => part.trim()) : [left]
              const route = scoped ? names?.[0] : undefined
              const from = names?.[scoped ? 1 : 0]?.toLowerCase()
              const identity = JSON.stringify([route, from])
              if (parts.length !== 2 || !from || !to || (scoped && (names.length !== 2 || !route)) || (!scoped && left.includes('|'))
                || from.length > 128 || to.length > 128 || route?.length > 128 || to.includes('|')
                || seen.size >= state.fields?.[scoped ? 'routeModelAliases' : 'modelAliases']?.max
                || /[\u0000-\u001f]/.test(line) || seen.has(identity)) { errors.push(index + 1); return }
              seen.add(identity)
              if (scoped) {
                if (!own(result, route)) Object.defineProperty(result, route, { value: {}, enumerable: true })
                Object.defineProperty(result[route], from, { value: to, enumerable: true })
              } else Object.defineProperty(result, from, { value: to, enumerable: true })
            })
            return { value: result, errors }
          }
          const aliasErrors = {
            modelAliases: aliasText === null ? [] : parseAliases(aliasText).errors,
            routeModelAliases: routeAliasText === null ? [] : parseAliases(routeAliasText, true).errors,
          }
          const invalidAliases = Object.values(aliasErrors).some((errors) => errors.length > 0)
          const word = (key, fallback) => { const text = t(key); return text === key ? fallback ?? key : text }
          const cell = (info) => {
            if (info.state === 'empty') return `${t('stateEmpty')} · ${word(`reason${info.reason}`, info.reason ?? '')}`
            const value = Array.isArray(info.value) ? info.value.join('+') : typeof info.value === 'object' && info.value !== null ? Object.keys(info.value).join('/') : info.value === false ? t('off') : String(info.value)
            const tier = info.tier ? word(`tier${info.tier}`, info.tier) : ''
            const scope = info.scope ? word(`scope${info.scope}`, info.scope) : info.tier === 'api' ? t('scopechannel-declared') : ''
            return `${value}${tier ? ` · ${tier}` : ''}${scope ? ` · ${scope}` : ''}${info.match === 'family' || info.match === 'sibling' ? ' ≈' : ''}`
          }
          const describe = (code) => {
            const [key, detail] = [code.split(':')[0], code.includes(':') ? code.slice(code.indexOf(':') + 1) : '']
            return detail ? `${t(key === 'refused' ? 'refused' : key)}${detail}` : t(key)
          }

          const modelNotes = (model) => h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } },
            model.inputLimit !== undefined ? h('div', {}, `${t('inputLimit')}: ${model.inputLimit} · ${word(`scope${model.inputScope ?? 'unconfirmed'}`, model.inputScope ?? 'unconfirmed')}`) : null,
            ...(model.warnings ?? []).map((warning) => h('div', { key: warning, role: 'alert' }, word(`warning${warning}`, warning))))
          const levelsOf = (preset) => (preset?.levels ?? []).join('/')
          const optionLabel = (key, id) => {
            if (key === 'reasoningPreset') return id === 'none' ? t('presetNone') : `${id} · ${levelsOf(state.presets?.[id])}`
            return t(`strategy${id[0].toUpperCase()}${id.slice(1)}`)
          }
          const fieldFrame = (key, control) => h('div', { key, style: { ...autoColumns(235), alignItems: 'center', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--dsw-alias-border-l1)' } },
            h('div', {}, h('div', { style: { color: 'var(--dsw-alias-label-primary)', fontWeight: 500 } }, t(`${key}Label`)), h('div', { style: { color: 'var(--dsw-alias-label-secondary)', fontSize: 12, marginTop: 3 } }, t(`${key}Hint`))),
            control)
          const textControl = (key, type, meta) => {
            const error = own(draft, key) && !valid(key, draft[key])
            return fieldFrame(key, h('div', { style: { minWidth: 0 } }, h('input', {
              type, 'data-config-key': key, value: shown[key] ?? '', min: meta?.min, max: meta?.max, step: type === 'number' ? '1' : undefined,
              disabled: !editing || busy, style: inputStyle, 'aria-label': t(`${key}Label`),
              'aria-invalid': error, 'aria-describedby': error ? `${key}-error` : undefined,
              onChange: (event) => edit(key, type === 'number' ? (event.currentTarget.value === '' ? '' : event.currentTarget.valueAsNumber) : event.currentTarget.value),
            }), error ? h('div', { id: `${key}-error`, role: 'alert', style: { fontSize: 12, color: 'var(--dsw-alias-state-error-primary)' } },
              type === 'number' ? `${t('range')}: ${meta.min} – ${meta.max}` : t('invalid')) : null))
          }
          const toggleControl = (key) => fieldFrame(key, h('label', { style: { display: 'inline-flex', alignItems: 'center', gap: 8, justifySelf: 'start' } },
            h('input', { type: 'checkbox', role: 'switch', 'aria-checked': shown[key] === true, 'data-config-key': key, 'aria-label': t(`${key}Label`), checked: shown[key] === true, disabled: !editing || busy, onChange: (event) => edit(key, event.currentTarget.checked), style: { width: 18, height: 18, accentColor: 'var(--dsw-alias-brand-primary)' } }),
            t(shown[key] === true ? 'on' : 'off')))
          const selectControl = (key, meta) => fieldFrame(key, h('select', { 'data-config-key': key, 'aria-label': t(`${key}Label`), value: shown[key] ?? '', disabled: !editing || busy, onChange: (event) => edit(key, event.currentTarget.value), style: inputStyle },
            ...meta.values.map((id) => h('option', { value: id, key: id }, optionLabel(key, id)))))
          const control = (key) => {
            const meta = state.fields?.[key]
            if (meta?.type === 'boolean') return toggleControl(key)
            if (meta?.type === 'enum') return selectControl(key, meta)
            if (meta?.type === 'aliases' || meta?.type === 'route-aliases') {
              const scoped = meta.type === 'route-aliases'
              const errors = aliasErrors[key] ?? []
              return fieldFrame(key, h('div', {}, h('textarea', {
                'data-config-key': key, rows: 4, value: (scoped ? routeAliasText : aliasText) ?? (scoped ? routeAliasLines(shown[key]) : aliasLines(shown[key])),
                disabled: !editing || busy, style: { ...inputStyle, fontFamily: 'monospace' }, 'aria-label': t(`${key}Label`),
                'aria-invalid': errors.length > 0, 'aria-describedby': errors.length ? `${key}-error` : undefined,
                onChange: (event) => {
                  const text = event.currentTarget.value
                  if (scoped) setRouteAliasText(text); else setAliasText(text)
                  edit(key, parseAliases(text, scoped).value)
                },
              }), errors.length ? h('div', { id: `${key}-error`, role: 'alert', style: { fontSize: 12 } }, `${t('aliasInvalid')}${errors.join(', ')}`) : null))
            }
            if (meta?.type === 'integer') return textControl(key, 'number', meta)
            return textControl(key, meta?.type === 'url' ? 'url' : 'text', meta)
          }

          // A suggestion is not a saved setting, even if it has a value.
          const routes = report?.routes ?? []
          const hasGap = (model) => FIELD_NAMES.some((field) => model.fields[field]?.state !== 'set')
          const models = routes.flatMap((route) => route.models)
          const gaps = models.filter(hasGap).length
          const metrics = { providersCount: routes.length, modelsCount: models.length, completeCount: models.length - gaps, missingCount: gaps }
          const term = query.trim().toLowerCase()
          const visible = routes.map((route) => ({ ...route, models: route.models.filter((model) =>
            (!onlyGaps || hasGap(model)) && (!term || route.route.toLowerCase().includes(term) || model.id.toLowerCase().includes(term)),
          ) })).filter((route) => route.models.length)
          const compactValue = (info) => {
            if (info.state === 'empty') return t('missingValue')
            if (Array.isArray(info.value)) return t(info.value.includes('image') ? 'imageInput' : 'textInput')
            if (info.value === false) return t('off')
            if (typeof info.value === 'object') return Object.keys(info.value).join('/')
            return Number.isFinite(info.value) ? info.value.toLocaleString() : String(info.value)
          }
          const modelRow = (route, model) => h('details', { key: model.id, style: { borderTop: rule, padding: '10px 0' } },
            h('summary', { style: { cursor: 'pointer' } },
              h('strong', { style: { fontWeight: 500 } }, model.id),
              model.warnings?.length ? h('span', { style: highlight }, ` · ${t('warningFlag')}`) : null,
              h('span', { style: { ...autoColumns(128), marginTop: 6 } },
                ...FIELD_NAMES.map((field) => h('span', { key: field },
                  h('span', { style: { ...muted, display: 'block' } }, t(`field${field}`)),
                  h('span', { style: model.fields[field].state === 'empty' ? highlight : { fontVariantNumeric: 'tabular-nums' } }, compactValue(model.fields[field])),
                  model.fields[field].state === 'found' ? h('small', { style: muted }, ` · ${t('foundValue')}`) : null)))),
            h('div', { style: { ...muted, lineHeight: 1.8, marginTop: 8 } },
              model.matched === undefined ? null : h('div', {}, t(model.matched === false ? 'unmatched' : 'matched')),
              ...FIELD_NAMES.map((field) => h('div', { key: field }, `${t(`field${field}`)}: ${cell(model.fields[field])}`)),
              modelNotes(model), reasoningTools(route, model, model.fields.reasoningEfforts),
              h('button', { type: 'button', disabled: lookingUp, style: { ...smallButton, marginTop: 6 }, onClick: () => {
                setLookupName(model.id); setLookupRoute(route.route); setLookupResult(null)
                if (checkingOverwrite) setRescanState('')
                setPage('lookupPage')
              } }, t('lookupFromRow'))))
          const refresh = (local) => { setRescanState(''); return loadReport(local) }
          const overview = h('section', { hidden: page !== 'overview', 'aria-label': t('overview') },
            ready ? h('div', { style: { ...rowStyle, margin: '14px 0' } },
              h('strong', { style: effective.enabled === false ? muted : highlight }, t(effective.enabled === false ? 'pausedMode' : 'activeMode')),
              h('span', { style: muted }, t(effective.dryRun ? 'previewMode' : effective.overwrite ? 'overwriteMode' : 'fillMode')),
              h('button', { type: 'button', style: { ...smallButton, marginLeft: 'auto' }, disabled: reportBusy || scanning, onClick: () => refresh(true) }, t('refreshLocal'))) : null,
            report?.routes ? h('div', { style: { ...autoColumns(115), background: 'var(--dsw-alias-bg-layer-1)', borderRadius: 10, padding: 14 } },
              ...Object.entries(metrics).map(([label, count]) => h('div', { key: label, 'data-metric': label },
                h('div', { style: muted }, t(label)),
                h('strong', { style: { fontSize: 22, fontVariantNumeric: 'tabular-nums', ...(label === 'missingCount' && gaps ? highlight : {}) } }, String(count))))) : null,
            h('div', { style: { ...rowStyle, marginTop: 16 } },
              h('strong', { style: { marginRight: 'auto' } }, t(!report || report.localOnly ? 'savedView' : 'report')),
              h('button', { type: 'button', disabled: reportBusy || scanning, onClick: () => refresh(false), style: primaryButton }, t(reportBusy ? 'reportLoading' : 'reportLoad')),
              h('button', { type: 'button', disabled: detectionBlocked || checkingOverwrite, onClick: rescan, style: secondaryButton }, t(scanning ? 'rescanning' : 'rescan'))),
            scanning || reportBusy ? progress(t(scanning ? 'rescanning' : 'reportLoading')) : null,
            checkingOverwrite ? h('div', { role: 'group', 'aria-label': t('confirmOverwrite'), style: { ...panel, paddingBottom: 12 } },
              h('p', { role: 'alert' }, t('overwriteWarning')),
              h('div', { style: rowStyle },
                h('button', { type: 'button', onClick: () => setRescanState(''), style: secondaryButton }, t('cancel')),
                h('button', { type: 'button', disabled: detectionBlocked, onClick: rescan, style: primaryButton }, t('confirmOverwrite'))))
              : h('p', { style: muted }, t(policyChanged ? 'pendingPolicy' : effective.dryRun ? 'previewNote' : 'reportNote')),
            rescanState && !scanning && !checkingOverwrite ? h('p', { role: 'status' },
              t(rescanState === 'rescanDone' && effective.dryRun ? 'previewDone' : rescanState),
              rescanState === 'rescanDone' ? ` · ${t('missingCount')} ${gaps}` : null) : null,
            report?.failed ? h('p', { role: 'alert' }, t('reportFailed')) : null,
            report?.routes && !models.length ? h('p', {}, t('reportEmpty')) : null,
            models.length ? h('div', { style: rowStyle },
              h('input', { type: 'search', 'aria-label': t('searchModel'), placeholder: t('searchModel'), value: query, onChange: (event) => setQuery(event.currentTarget.value), style: { ...inputStyle, flex: '1 1 200px', minWidth: 0 } }),
              h('label', { style: rowStyle }, h('input', { type: 'checkbox', 'aria-label': t('showGaps'), checked: onlyGaps, onChange: (event) => setOnlyGaps(event.currentTarget.checked) }), t('showGaps'))) : null,
            models.length && !visible.length ? h('p', { role: 'status' }, t('noResults')) : null,
            ...visible.map((route) => h('section', { key: route.route, style: panel },
              h('h4', { style: { margin: '12px 0' } }, route.route, h('span', { style: muted }, ` · ${route.models.length}`)),
              ...route.models.map((model) => modelRow(route, model)))))

          const invalidKeys = Object.keys(draft).filter((key) => aliasErrors[key]?.length || !valid(key, draft[key]))
          const settings = h('section', { hidden: page !== 'preferences', 'aria-label': t('preferences') },
            missing.length > 0 ? h('p', { role: 'status', 'data-stale-host': 'true' }, `${t('staleHost')}${missing.join(', ')}`) : null,
            ...(ready ? FIELD_GROUPS.filter((group) => group.fields.some(described)).map((group) => {
              const invalid = group.fields.some((key) => invalidKeys.includes(key))
              const edited = group.fields.some((key) => touched.includes(key))
              return h('details', { key: group.id, open: group.id === 'detection' || invalid || undefined, style: panel },
                h('summary', { style: { cursor: 'pointer', padding: '13px 0', fontWeight: 500 } }, t(group.id),
                  edited ? h('span', { style: muted }, ` · ${t(invalid ? 'checkFields' : 'pending')}`) : null),
                ...group.fields.filter(described).map(control),
                group.id === 'reasoning' ? h('p', { 'data-discovery-reasoning-note': 'true', style: { margin: '8px 0 12px', color: 'var(--dsw-alias-label-secondary)', fontSize: 12 } }, t('discoveryReasoningNote')) : null)
            }) : []))
          const releaseNotes = updateState.notes?.trim()
          return h('section', { className: 'mcd-settings', 'aria-label': t('title'), style: { width: '100%', minWidth: 0, boxSizing: 'border-box', overflowWrap: 'anywhere', color: 'var(--dsw-alias-label-primary)', fontSize: 14 } },
            h('style', {}, '.mcd-settings button:disabled { opacity: .55; cursor: not-allowed !important } .mcd-settings [aria-invalid=true] { border-color: var(--dsw-alias-state-error-primary) !important }'),
            h('div', { role: 'group', 'aria-label': t('title'), style: { ...autoColumns(116), gap: 4, padding: 4, background: 'var(--dsw-alias-bg-layer-1)', borderRadius: 10 } },
              ...menu.map((id) => h('button', { key: id, type: 'button', 'aria-pressed': page === id, onClick: () => {
                if (checkingOverwrite) setRescanState('')
                setPage(id)
              },
                style: { ...secondaryButton, borderColor: 'transparent', ...(page === id ? { ...highlight, background: 'var(--dsw-alias-bg-base)', border: rule } : {}) },
              }, t(id), id === 'versions' && updateState.available ? h('span', { title: t('availableUpdate'), style: highlight }, ' •') : null))),
            state.phase === 'loading' ? h('p', { role: 'status' }, t('loading')) : null,
            state.phase === 'failed' ? h('p', { role: 'alert' }, t('loadFailed')) : null,
            ready && !state.writable ? h('p', { role: 'status' }, t('readOnly')) : null,
            touched.some((key) => key === 'modelAliases' || key === 'routeModelAliases') ? h('p', { role: 'status', hidden: page !== 'lookupPage', style: muted }, t('aliasesPending')) : null,
            overview, settings,
            h('section', { 'aria-label': t('lookupPage'), hidden: page !== 'lookupPage', style: { marginTop: 16 } },
              h('div', { style: { fontWeight: 500, marginBottom: 6 } }, t('lookup')),
              h('p', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, t('lookupRouteHint')),
              h('div', { style: rowStyle },
                h('input', { type: 'text', disabled: lookingUp, value: lookupName, onKeyDown: lookupOnEnter, placeholder: t('lookupPlaceholder'), 'aria-label': t('lookup'), style: { ...inputStyle, flex: '1 1 220px', minWidth: 0 }, onChange: (event) => { setLookupName(event.currentTarget.value); setLookupResult(null) } }),
                h('input', { type: 'text', disabled: lookingUp, value: lookupRoute, onKeyDown: lookupOnEnter, placeholder: t('lookupRoute'), 'aria-label': t('lookupRoute'), style: { ...inputStyle, flex: '1 1 220px', minWidth: 0 }, onChange: (event) => { setLookupRoute(event.currentTarget.value); setLookupResult(null) } }),
                h('button', { type: 'button', disabled: busy || lookingUp || !lookupName.trim(), onClick: runLookup, style: primaryButton }, t(lookingUp ? 'lookingUp' : 'lookupRun'))),
                lookingUp ? progress(t('lookingUp')) : null,
                lookupResult?.failed ? h('p', { role: 'alert' }, t('lookupFailed')) : null,
                lookupResult && !lookupResult.failed ? h('div', { style: { marginTop: 8 } },
                  h('div', {}, `${lookupResult.model} · ${lookupResult.status === 'resolved' ? t('matched') : word(`reason${lookupResult.status}`, lookupResult.status)}${lookupResult.aliased ? ` · ${t('aliased')}` : ''}`),
                  ...FIELD_NAMES.map((field) => h('div', { key: field, style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, `${t(`field${field}`)}: ${cell(lookupResult.fields[field])}`)),
                  modelNotes(lookupResult),
                   Object.keys(lookupResult.votes ?? {}).length > 0 ? h('div', { style: { fontSize: 12, color: 'var(--dsw-alias-label-secondary)' } }, `${t('votes')}: ${Object.entries(lookupResult.votes).map(([name, vote]) => `${name} ${vote.context ?? '-'}/${vote.output ?? '-'}`).join(' · ')}`) : null) : null),
            h('section', { 'aria-label': t('versions'), hidden: page !== 'versions', style: { marginTop: 16 } },
              h('h4', { style: { margin: '0 0 8px', fontSize: 14 } }, t('updates')),
              described('updateCheckOnStartup') ? control('updateCheckOnStartup') : null,
              checking || installing ? progress(t(installing ? 'installing' : 'checking')) : null,
              h('p', { role: 'status', 'aria-live': 'polite', style: { color: 'var(--dsw-alias-label-secondary)' } }, t(updateState.status ?? 'unchecked')),
              updateState.currentVersion ? h('p', {}, `${t('current')}: ${updateState.currentVersion}`) : null,
              updateState.version ? h('p', {}, `${t('latest')}: ${updateState.version}`) : null,
              releaseNotes ? h('details', { key: updateState.version, style: { marginBottom: 12 } },
                h('summary', { style: { cursor: 'pointer', fontWeight: 500 } }, t('release'), updateState.version ? ` · ${updateState.version}` : null),
                h('pre', { style: { whiteSpace: 'pre-wrap', font: 'inherit', maxHeight: 240, overflow: 'auto' } }, releaseNotes))
                : updateState.releaseUrl ? h('p', {}, h('a', { href: updateState.releaseUrl, target: '_blank', rel: 'noreferrer noopener', style: { color: 'var(--dsw-alias-brand-primary)' } }, t('releaseExternal'))) : null,
              h('div', { style: { display: 'flex', gap: 8, flexWrap: 'wrap' } },
                h('button', { type: 'button', disabled: checking || installing, onClick: check, style: secondaryButton }, t(checking ? 'checking' : 'check')),
                updateState.available && !confirming && updateState.linked !== true ? h('button', { type: 'button', disabled: installing, onClick: () => setConfirming(true), style: primaryButton }, t(installing ? 'installing' : 'update')) : null),
              updateState.linked === true ? h('p', { role: 'status' }, t('linkedNotice')) : null,
              confirming && updateState.linked !== true ? h('div', { role: 'group', 'aria-label': t('confirm'), style: { marginTop: 12, padding: 12, background: 'var(--dsw-alias-bg-layer-2)', borderRadius: 8 } },
                h('p', {}, t('updateWarning')),
                h('code', { style: { display: 'block', overflowWrap: 'anywhere' } }, updateState.installTarget),
                h('button', { type: 'button', onClick: installUpdate, style: primaryButton }, t('confirm')),
                h('button', { type: 'button', onClick: () => setConfirming(false), style: { ...secondaryButton, marginLeft: 8 } }, t('cancel'))) : null,
              installMessage ? h('p', { role: 'status', 'aria-live': 'polite' }, describe(installMessage)) : null,
              installMessage === 'installNoManager' && updateState.installTarget ? h('code', { style: { display: 'block', overflowWrap: 'anywhere' } }, updateState.installTarget) : null),
            ready ? h('div', { hidden: !changed && !message && page !== 'preferences' && page !== 'versions', style: { position: 'sticky', bottom: 0, background: 'var(--dsw-alias-bg-base)', padding: '10px 0', borderTop: rule, marginTop: 12 } },
              message ? h('p', { role: message === 'saved' || message === 'resetStaged' ? 'status' : 'alert' }, describe(message)) : null,
              h('div', { style: rowStyle },
                changed ? h('span', { role: 'status', style: muted }, `${t('pending')} · ${touched.length}`) : null,
                h('button', { type: 'button', disabled: !editing || busy || scanning || rowBusy || lookingUp || !changed || invalidKeys.length > 0, onClick: save, style: primaryButton }, t(busy ? 'saving' : message === 'saveWarning' ? 'saveOverwrite' : 'save')),
                changed ? h('button', { type: 'button', disabled: busy, onClick: discard, style: secondaryButton }, t('discard')) : null,
                h('button', { type: 'button', hidden: page !== 'preferences', disabled: !canResetAll, onClick: resetAll, style: { ...secondaryButton, marginLeft: 'auto' } }, t('resetAll')))) : null)
        }

        // The detector's own configuration lives on its bundle page, like every
        // plugin's. Nothing is added to the global Plugins tabs.
        ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config', key: PACKAGE, locale: NS,
        }, (props) => (props?.view === 'summary' ? h('span', {}, t('summary')) : h(SettingsPage, {}))))
      },
    }
  },
})
