export type UiLanguage = 'auto' | 'zh-CN' | 'en'
export type ResolvedUiLanguage = 'zh-CN' | 'en'

export function isUiLanguage(v: unknown): v is UiLanguage {
  return v === 'auto' || v === 'zh-CN' || v === 'en'
}

export function resolveUiLanguage(
  pref: UiLanguage | undefined,
  systemLocale = 'zh-CN'
): ResolvedUiLanguage {
  if (pref === 'en') return 'en'
  if (pref === 'zh-CN') return 'zh-CN'
  const norm = systemLocale.trim().toLowerCase()
  if (norm === '' || norm.startsWith('zh')) {
    return 'zh-CN'
  }
  return 'en'
}

export interface UiDictionary {
  popupTitleDirect: string
  popupTitleNormal: string
  regionTerminal: string
  regionEditor: string
  regionUnknown: string
  targetSwitchedSuffix: string
  targetChangedBadgeTitle: string
  targetAppBadgeTitle: (app: string) => string
  directToggleOnTitle: (hk: string) => string
  directToggleOffTitle: (hk: string) => string
  pinOnTitle: string
  pinOffTitle: string
  settingsTitle: string
  closeTitle: string
  stateTargetChanged: string
  stateNoTarget: string
  stateRegionUnknown: string
  stateTerminalLocked: string
  stateWindowLocked: string
  trustDataKey: string
  trustRecordKey: string
  netLocalOnly: string
  netEdge: string
  netOpenAI: string
  netWithFallback: (base: string) => string
  providerFallbackSuffix: (base: string) => string
  privacyNoOrigLog: string
  privacyNoHistory: string
  privacySessionOnly: string
  privacyRetainDays: (days: number) => string
  placeholderDirect: string
  placeholderNormal: (hk: string) => string
  modePromptLiteral: string
  modePromptPolish: string
  modeSwitchTitle: string
  btnStop: string
  btnInsertOriginal: string
  btnInsertOriginalTitle: string
  btnTranslate: string
  btnTranslateTitle: string
  btnInjectWindow: string
  btnInjectWindowTitle: string
  loadingTranslatingAndInject: string
  loadingTranslating: string
  resultEditorPlaceholder: string
  resultIdlePlaceholder: (hk: string) => string
  verifyPassedBadge: string
  btnCopy: string
  btnCopied: string
  btnRetry: string
  kbdEnterDirect: string
  kbdEnterTranslate: string
  kbdCtrlEnterInject: string
  kbdTabSwitchPrompt: string
  kbdEscClose: string
  trayDirectInput: (hk: string) => string
  trayTogglePopup: (hk: string) => string
  trayAutoLaunch: string
  traySettings: string
  trayQuit: string
  settingsPageTitle: string
  settingsDirtyBadge: string
  settingsSubtitle: string
  navShortcuts: string
  navProviders: string
  navOpenAI: string
  navProxy: string
  navTerminalPrivacy: string
  navHistory: string
  uiLangLabel: string
  uiLangAuto: string
}

const ZH_CN_TEXT: UiDictionary = {
  popupTitleDirect: 'Alt-T \u00b7 \u56de\u8f66\u76f4\u586b',
  popupTitleNormal: 'Alt-T',
  regionTerminal: ' \u00b7 \u7ec8\u7aef',
  regionEditor: ' \u00b7 \u7f16\u8f91\u5668',
  regionUnknown: ' \u00b7 \u533a\u57df\u672a\u660e',
  targetSwitchedSuffix: '\uff08\u5df2\u5207\u6362\uff09',
  targetChangedBadgeTitle: '\u76ee\u6807\u7a97\u53e3\u5df2\u53d8\u5316\uff0c\u8bf7\u786e\u8ba4\u540e\u518d\u586b\u5165',
  targetAppBadgeTitle: (app) => `\u5f53\u524d\u76ee\u6807\u5e94\u7528\uff1a${app}`,
  directToggleOnTitle: (hk) =>
    `\u5df2\u5f00\u542f\u56de\u8f66\u76f4\u586b\uff1a\u6309 Enter \u76f4\u63a5\u7ffb\u8bd1\u5e76\u586b\u5165\u7ec8\u7aef\u6216\u539f\u7a97\u53e3\uff08IDE \u5185\u7f6e\u7ec8\u7aef\u63a8\u8350 ${hk}\uff09`,
  directToggleOffTitle: (hk) =>
    `\u5f00\u542f\u56de\u8f66\u76f4\u586b\u6a21\u5f0f\uff08${hk} \u9ed8\u8ba4\u5f00\u542f\uff09`,
  pinOnTitle: '\u53d6\u6d88\u7f6e\u9876',
  pinOffTitle: '\u7f6e\u9876\u7a97\u53e3',
  settingsTitle: '\u8bbe\u7f6e',
  closeTitle: '\u5173\u95ed',
  stateTargetChanged: '\u76ee\u6807\u5df2\u5207\u6362',
  stateNoTarget: '\u672a\u9501\u5b9a\u76ee\u6807',
  stateRegionUnknown: '\u533a\u57df\u672a\u660e',
  stateTerminalLocked: '\u7ec8\u7aef\u5df2\u9501\u5b9a',
  stateWindowLocked: '\u7a97\u53e3\u5df2\u9501\u5b9a',
  trustDataKey: '\u6570\u636e',
  trustRecordKey: '\u8bb0\u5f55',
  netLocalOnly: '\u4ec5\u672c\u673a',
  netEdge: 'Edge',
  netOpenAI: '\u517c\u5bb9\u63a5\u53e3',
  netWithFallback: (base) => `${base} \u00b7 \u5141\u8bb8\u56de\u9000`,
  providerFallbackSuffix: (base) => `${base}\uff08\u5907\u7528\u6e90\uff09`,
  privacyNoOrigLog: '\u539f\u6587\u65e5\u5fd7\u5df2\u5173\u95ed',
  privacyNoHistory: '\u4e0d\u4fdd\u5b58\u5386\u53f2',
  privacySessionOnly: '\u5386\u53f2\u4ec5\u4fdd\u7559\u672c\u6b21\u4f1a\u8bdd',
  privacyRetainDays: (days) => `\u5386\u53f2\u4fdd\u7559 ${days} \u5929`,
  placeholderDirect:
    '\u8f93\u5165\u63d0\u793a\u8bcd\u6309 Enter \u76f4\u63a5\u8bd1\u5165\u7ec8\u7aef\uff08\u4fdd\u7559 @\u6587\u4ef6 /slash --flag\uff0cShift+Enter \u6362\u884c\uff09',
  placeholderNormal: (hk) =>
    `\u8f93\u5165\u6587\u672c\uff1aEnter \u7ffb\u8bd1\uff0cCtrl+Enter \u8bd1\u5165\u539f\u7a97\u53e3\uff0cShift+Enter \u6362\u884c\uff08\u7ec8\u7aef\u63a8\u8350 ${hk}\uff09`,
  modePromptLiteral: '\u26a1 \u76f4\u8bd1',
  modePromptPolish: '\u2728 CLI\u7cbe\u70bc',
  modeSwitchTitle: '\u5207\u6362 OpenAI Prompt \u6a21\u677f\uff08\u5feb\u6377\u952e Tab\uff09',
  btnStop: '\u505c\u6b62',
  btnInsertOriginal: '\u586b\u5165\u539f\u6587',
  btnInsertOriginalTitle: '\u8df3\u8fc7\u7ffb\u8bd1\uff0c\u76f4\u63a5\u5c06\u539f\u6587\u586b\u5165\u76ee\u6807\u7a97\u53e3',
  btnTranslate: '\u7ffb\u8bd1',
  btnTranslateTitle: 'Enter \u4ec5\u5728\u6d6e\u7a97\u663e\u793a\u8bd1\u6587',
  btnInjectWindow: '\u586b\u5165\u7a97\u53e3',
  btnInjectWindowTitle: '\u5feb\u6377\u952e Ctrl+Enter\uff1a\u7ffb\u8bd1\u540e\u81ea\u52a8\u5207\u56de\u539f\u7a97\u53e3\u5e76\u7c98\u8d34',
  loadingTranslatingAndInject: '\u6b63\u5728\u7ffb\u8bd1\u5e76\u51c6\u5907\u586b\u5165\u539f\u7a97\u53e3...',
  loadingTranslating: '\u6b63\u5728\u7ffb\u8bd1...',
  resultEditorPlaceholder: '\u53ef\u5fae\u8c03\u8bd1\u6587\uff0c\u6309 Enter \u786e\u8ba4\u586b\u5165\u539f\u7a97\u53e3\uff08Shift+Enter \u6362\u884c\uff09',
  resultIdlePlaceholder: (hk) =>
    `\u8bd1\u6587\u5c06\u663e\u793a\u5728\u6b64\u5904\uff08Ctrl+Enter \u53ef\u76f4\u63a5\u8bd1\u5165\u539f\u7a97\u53e3\uff1bIDE \u5185\u7f6e\u7ec8\u7aef\u63a8\u8350\u6309 ${hk}\uff09`,
  verifyPassedBadge: '\u6280\u672f\u7247\u6bb5\u5df2\u6821\u9a8c',
  btnCopy: '\u590d\u5236',
  btnCopied: '\u5df2\u590d\u5236',
  btnRetry: '\u91cd\u8bd5',
  kbdEnterDirect: 'Enter \u76f4\u586b',
  kbdEnterTranslate: 'Enter \u7ffb\u8bd1',
  kbdCtrlEnterInject: 'Ctrl+Enter \u586b\u5165',
  kbdTabSwitchPrompt: 'Tab \u6a21\u5f0f',
  kbdEscClose: 'Esc \u5173\u95ed',
  trayDirectInput: (hk) => `\u6781\u901f\u8bd1\u5165\u7ec8\u7aef/\u7a97\u53e3 (${hk})`,
  trayTogglePopup: (hk) => `\u663e\u793a\u4e3b\u6d6e\u7a97 (${hk})`,
  trayAutoLaunch: '\u5f00\u673a\u81ea\u542f',
  traySettings: '\u8bbe\u7f6e\u2026',
  trayQuit: '\u9000\u51fa',
  settingsPageTitle: 'Alt-T \u8bbe\u7f6e',
  settingsDirtyBadge: '\u6709\u672a\u4fdd\u5b58\u4fee\u6539',
  settingsSubtitle: '\u628a\u5e38\u7528\u5de5\u4f5c\u6d41\u653e\u5728\u524d\u9762\uff1b\u9ad8\u7ea7\u9009\u9879\u4e0d\u4f1a\u6539\u53d8\u5168\u5c40\u5b89\u5168\u8fb9\u754c\u3002',
  navShortcuts: '\u5feb\u6377\u952e',
  navProviders: '\u7ffb\u8bd1\u6e90',
  navOpenAI: 'OpenAI \u4e0e\u6a21\u677f',
  navProxy: '\u7f51\u7edc\u4ee3\u7406',
  navTerminalPrivacy: '\u7ec8\u7aef\u4e0e\u9690\u79c1',
  navHistory: '\u5386\u53f2\u8bb0\u5f55',
  uiLangLabel: '\u754c\u9762\u8bed\u8a00',
  uiLangAuto: '\u8ddf\u968f\u7cfb\u7edf (Auto)'
}

const EN_TEXT: UiDictionary = {
  popupTitleDirect: 'Alt-T \u00b7 Direct Inject',
  popupTitleNormal: 'Alt-T',
  regionTerminal: ' \u00b7 Terminal',
  regionEditor: ' \u00b7 Editor',
  regionUnknown: ' \u00b7 Unknown Pane',
  targetSwitchedSuffix: ' (Switched)',
  targetChangedBadgeTitle: 'Target window changed; verify before injecting',
  targetAppBadgeTitle: (app) => `Target application: ${app}`,
  directToggleOnTitle: (hk) =>
    `Direct Inject ON: Press Enter to translate & paste into terminal/window (${hk} recommended)`,
  directToggleOffTitle: (hk) => `Enable Direct Inject mode (default for ${hk})`,
  pinOnTitle: 'Unpin popup',
  pinOffTitle: 'Pin popup on top',
  settingsTitle: 'Settings',
  closeTitle: 'Close',
  stateTargetChanged: 'Target Switched',
  stateNoTarget: 'No Target',
  stateRegionUnknown: 'Unknown Pane',
  stateTerminalLocked: 'Terminal Locked',
  stateWindowLocked: 'Window Locked',
  trustDataKey: 'Route',
  trustRecordKey: 'History',
  netLocalOnly: 'Local Only',
  netEdge: 'Edge',
  netOpenAI: 'OpenAI API',
  netWithFallback: (base) => `${base} \u00b7 Fallback`,
  providerFallbackSuffix: (base) => `${base} (fallback)`,
  privacyNoOrigLog: 'Raw logs off',
  privacyNoHistory: 'History off',
  privacySessionOnly: 'Session RAM only',
  privacyRetainDays: (days) => `${days}d retention`,
  placeholderDirect:
    'Type prompt & hit Enter to inject English into terminal (keeps @file /slash --flags; Shift+Enter newline)',
  placeholderNormal: (hk) =>
    `Type text: Enter translates, Ctrl+Enter injects into target, Shift+Enter newline (${hk} for terminals)`,
  modePromptLiteral: '\u26a1 Literal',
  modePromptPolish: '\u2728 CLI Polish',
  modeSwitchTitle: 'Cycle OpenAI prompt mode (Tab)',
  btnStop: 'Stop',
  btnInsertOriginal: 'Insert Raw',
  btnInsertOriginalTitle: 'Skip translation and paste original text directly',
  btnTranslate: 'Translate',
  btnTranslateTitle: 'Translate inside popup only (Enter)',
  btnInjectWindow: 'Inject',
  btnInjectWindowTitle: 'Translate and paste into previous window (Ctrl+Enter)',
  loadingTranslatingAndInject: 'Translating & preparing to inject...',
  loadingTranslating: 'Translating...',
  resultEditorPlaceholder: 'Review or tweak translation, then press Enter to inject (Shift+Enter newline)',
  resultIdlePlaceholder: (hk) =>
    `Translation appears here (Ctrl+Enter injects into window; use ${hk} inside IDE terminals)`,
  verifyPassedBadge: 'Tokens verified',
  btnCopy: 'Copy',
  btnCopied: 'Copied',
  btnRetry: 'Retry',
  kbdEnterDirect: 'Enter Inject',
  kbdEnterTranslate: 'Enter Translate',
  kbdCtrlEnterInject: 'Ctrl+Enter Inject',
  kbdTabSwitchPrompt: 'Tab Mode',
  kbdEscClose: 'Esc Close',
  trayDirectInput: (hk) => `Direct Terminal Input (${hk})`,
  trayTogglePopup: (hk) => `Toggle Main Popup (${hk})`,
  trayAutoLaunch: 'Launch at Login',
  traySettings: 'Settings\u2026',
  trayQuit: 'Quit Alt-T',
  settingsPageTitle: 'Alt-T Settings',
  settingsDirtyBadge: 'Unsaved changes',
  settingsSubtitle: 'Everyday workflows first; advanced overrides never weaken global safety guardrails.',
  navShortcuts: 'Shortcuts',
  navProviders: 'Providers',
  navOpenAI: 'OpenAI & Prompts',
  navProxy: 'Proxy',
  navTerminalPrivacy: 'Terminal & Privacy',
  navHistory: 'History',
  uiLangLabel: 'Interface Language',
  uiLangAuto: 'Follow System (Auto)'
}

export function getUiText(lang: ResolvedUiLanguage): UiDictionary {
  return lang === 'en' ? EN_TEXT : ZH_CN_TEXT
}
