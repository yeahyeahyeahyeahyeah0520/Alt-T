<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { mergeConfig } from '../../../shared/config'
import { getUiText, resolveUiLanguage } from '../../../shared/i18n'
import { MSG } from '../../../shared/messages'
import {
  applyLoadedConfigState,
  applyPopupShowState,
  applyPopupTargetMeta,
  clampManualInput,
  createInitialPopupUiState,
  cyclePopupPromptState,
  handlePopupBlurState,
  isCompactDirectBarMode,
  isStreamEnabledForConfig,
  markSourceEditedState,
  MAX_MANUAL_INPUT_CHARS,
  shouldAutoPasteOnDone,
  shouldSuppressMidStreamResize,
  toggleDirectPasteState,
  validateManualInputLength,
  type PopupUiState
} from '../../../shared/popupState'
import { detectTargetLang } from '../../../shared/text'
import {
  ALL_TARGET_LANGS,
  DEFAULT_CONFIG,
  TARGET_LANG_NAME,
  type AppConfig,
  type NotifyPush,
  type PopupShowPush,
  type PopupTargetMetaPush,
  type TargetLang
} from '../../../shared/types'
import { useTranslate } from '../composables/useTranslate'

const textareaRef = ref<HTMLTextAreaElement | null>(null)
const contentRef = ref<HTMLElement | null>(null)
const resultPanelRef = ref<HTMLElement | null>(null)
const config = ref<AppConfig>(mergeConfig(DEFAULT_CONFIG))
const uiState = ref<PopupUiState>(createInitialPopupUiState())
const pinned = ref(false)
const toast = ref<NotifyPush | null>(null)

let toastTimer: ReturnType<typeof setTimeout> | null = null

const {
  status,
  translatedText,
  protectedVerify,
  clearResult,
  error,
  resultProvider,
  usedFallback,
  copied,
  isBusy,
  start,
  attachExternal,
  cancel,
  reset,
  copy
} = useTranslate()

const canTranslate = computed(() => uiState.value.sourceText.trim() !== '')
const directHotkey = computed(() => config.value.hotkeys.directInputTranslate || 'Alt+T')
const sysLocale = typeof navigator !== 'undefined' ? navigator.language : 'zh-CN'
const t = computed(() => getUiText(resolveUiLanguage(config.value.uiLanguage, sysLocale)))

const availablePrompts = computed(() => config.value.openai.prompts)
const activePromptLabel = computed(() => {
  const id = uiState.value.activePromptId
  if (id === 'cli-prompt') return t.value.modePromptPolish
  if (id === 'translate') return t.value.modePromptLiteral
  const found = availablePrompts.value.find((p) => p.id === id)
  return found ? `\u2726 ${found.name}` : t.value.modePromptLiteral
})

const providerLabel = computed(() => {
  if (!resultProvider.value) return ''
  const base = resultProvider.value === 'edge' ? 'Edge' : 'OpenAI'
  return usedFallback.value ? t.value.providerFallbackSuffix(base) : base
})

const targetStateLabel = computed(() => {
  if (uiState.value.targetChanged) return t.value.stateTargetChanged
  if (!uiState.value.targetApp) return t.value.stateNoTarget
  if (uiState.value.ideRegion === 'unknown') return t.value.stateRegionUnknown
  return uiState.value.ideRegion === 'terminal'
    ? t.value.stateTerminalLocked
    : t.value.stateWindowLocked
})

const targetStateClass = computed(() => {
  if (uiState.value.targetChanged) return 'state-warn'
  if (!uiState.value.targetApp || uiState.value.ideRegion === 'unknown') return 'state-neutral'
  return 'state-ok'
})

const networkStateLabel = computed(() => {
  if (config.value.localOnlyMode) return t.value.netLocalOnly
  const provider =
    config.value.primaryProvider === 'edge' ? t.value.netEdge : t.value.netOpenAI
  return config.value.enableFallback ? t.value.netWithFallback(provider) : provider
})

const privacyStateLabel = computed(() => {
  if (config.value.localOnlyMode) return t.value.privacyNoOrigLog
  if (!config.value.historyEnabled) return t.value.privacyNoHistory
  if (config.value.historyRetentionDays === 0) return t.value.privacySessionOnly
  return t.value.privacyRetainDays(config.value.historyRetentionDays)
})

function showLocalToast(level: NotifyPush['level'], message: string): void {
  toast.value = { level, message }
  if (toastTimer !== null) {
    clearTimeout(toastTimer)
  }
  toastTimer = setTimeout(() => {
    toast.value = null
    toastTimer = null
  }, 3000)
}

function safePopupHide(): void {
  void window.api.popupHide().catch((err: unknown) => {
    console.error('[alt-t] popupHide failed:', err)
  })
}

function safePopupResize(height: number, compact = false): void {
  void window.api.popupResize(height, compact).catch((err: unknown) => {
    console.error('[alt-t] popupResize failed:', err)
  })
}

watch(
  () => uiState.value.sourceText,
  (nextVal) => {
    if (!uiState.value.manualLangLocked && nextVal.trim() !== '') {
      uiState.value.targetLang = detectTargetLang(nextVal, config.value.defaultTargetLang)
    }
  }
)

function handleSourceInput(e: Event): void {
  const target = e.target as HTMLTextAreaElement | null
  if (!target) return
  if (target.value.length > MAX_MANUAL_INPUT_CHARS) {
    const clamped = clampManualInput(target.value)
    uiState.value.sourceText = clamped
    target.value = clamped
    showLocalToast('warn', MSG.inputTruncated(MAX_MANUAL_INPUT_CHARS))
  }
  uiState.value = markSourceEditedState(uiState.value)
  editableResult.value = ''
  clearResult()
}

function startTranslation(): void {
  if (!canTranslate.value) return
  const lenCheck = validateManualInputLength(uiState.value.sourceText)
  if (!lenCheck.ok) {
    showLocalToast('warn', lenCheck.message)
    return
  }
  uiState.value.sourceEditedSinceTranslate = false
  uiState.value.protectedVerificationFailed = false
  uiState.value.protectedWarningMessage = ''
  if (!uiState.value.manualLangLocked) {
    uiState.value.targetLang = detectTargetLang(
      uiState.value.sourceText,
      config.value.defaultTargetLang
    )
  }
  const stream = isStreamEnabledForConfig(config.value)
  uiState.value.lastSubmittedText = uiState.value.sourceText
  uiState.value.lastSubmittedLang = uiState.value.targetLang
  void start({
    text: uiState.value.sourceText,
    to: uiState.value.targetLang,
    stream,
    promptId: uiState.value.activePromptId,
    ...(uiState.value.targetApp ? { targetExeName: uiState.value.targetApp } : {})
  })
}

async function doPasteToTarget(text: string): Promise<void> {
  if (!text || uiState.value.pasting) return
  uiState.value.pasting = true
  try {
    const res = await window.api.popupPasteToTarget({ text })
    if (!res.ok) {
      const level: NotifyPush['level'] =
        res.status === 'clipboard-only' || res.status === 'cancelled' ? 'warn' : 'error'
      if (res.message) {
        showLocalToast(level, res.message)
      }
    }
  } catch (err) {
    showLocalToast('error', err instanceof Error ? err.message : String(err))
  } finally {
    uiState.value.pasting = false
  }
}

function handleTranslateAndPaste(): void {
  const activeResult = editableResult.value || translatedText.value
  const upToDate =
    status.value === 'done' &&
    activeResult !== '' &&
    uiState.value.lastSubmittedText === uiState.value.sourceText &&
    uiState.value.lastSubmittedLang === uiState.value.targetLang

  if (upToDate) {
    void doPasteToTarget(activeResult)
    return
  }

  if (
    isBusy.value &&
    uiState.value.lastSubmittedText === uiState.value.sourceText &&
    uiState.value.lastSubmittedLang === uiState.value.targetLang
  ) {
    uiState.value.pendingPasteAfterDone = !uiState.value.confirmBeforePaste
    return
  }

  if (canTranslate.value) {
    const lenCheck = validateManualInputLength(uiState.value.sourceText)
    if (!lenCheck.ok) {
      showLocalToast('warn', lenCheck.message)
      return
    }
    uiState.value.sourceEditedSinceTranslate = false
    uiState.value.protectedVerificationFailed = false
    uiState.value.protectedWarningMessage = ''
    uiState.value.pendingPasteAfterDone = !uiState.value.confirmBeforePaste
    startTranslation()
  }
}

async function handlePasteOriginal(): Promise<void> {
  const original = uiState.value.sourceText
  if (!original.trim() || uiState.value.pasting) return
  uiState.value.pendingPasteAfterDone = false
  cancel()
  await doPasteToTarget(original)
}

function handleToggleDirectPaste(): void {
  uiState.value = toggleDirectPasteState(uiState.value)
  void nextTick(() => {
    syncWindowHeightWithMode()
  })
}

function handleCyclePromptMode(): void {
  const ids = availablePrompts.value.map((p) => p.id)
  uiState.value = cyclePopupPromptState(uiState.value, ids)
}

function handleTextareaKeydown(e: KeyboardEvent): void {
  if (e.isComposing || sourceComposingJustEnded.value || e.keyCode === 229) return
  if (e.key === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
    if (availablePrompts.value.length > 1) {
      e.preventDefault()
      handleCyclePromptMode()
      return
    }
  }
  if (e.key === 'Enter') {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      e.stopPropagation()
      handleTranslateAndPaste()
      return
    }
    if (!e.shiftKey) {
      e.preventDefault()
      if (uiState.value.directPasteMode && !uiState.value.confirmBeforePaste) {
        e.stopPropagation()
        handleTranslateAndPaste()
        return
      }
      uiState.value.pendingPasteAfterDone = false
      startTranslation()
    }
  }
}

function handleResultKeydown(e: KeyboardEvent): void {
  if (e.isComposing || resultComposingJustEnded.value || e.keyCode === 229) return
  if (e.key === 'Enter' && !e.shiftKey) {
    if (status.value !== 'done') return
    const textToPaste = editableResult.value || translatedText.value
    if (!textToPaste.trim()) return
    e.preventDefault()
    e.stopPropagation()
    void doPasteToTarget(textToPaste)
  }
}

function selectTargetLang(lang: TargetLang): void {
  uiState.value.manualLangLocked = true
  uiState.value.targetLang = lang
  uiState.value.pendingPasteAfterDone = false
  if (canTranslate.value && !uiState.value.directPasteMode) {
    startTranslation()
  }
}

function handleTargetLangChange(e: Event): void {
  const sel = e.target as HTMLSelectElement | null
  if (!sel) return
  selectTargetLang(sel.value as TargetLang)
}

async function handleTogglePin(): Promise<void> {
  try {
    const nextPinned = await window.api.popupPin(!pinned.value)
    pinned.value = nextPinned
  } catch (err) {
    showLocalToast('error', err instanceof Error ? err.message : String(err))
  }
}

function handleOpenSettings(): void {
  void window.api.settingsOpen().catch((err: unknown) => {
    showLocalToast('error', err instanceof Error ? err.message : String(err))
  })
}

function handleCancelActive(): void {
  uiState.value.pendingPasteAfterDone = false
  cancel()
}

function handleClose(): void {
  uiState.value.pendingPasteAfterDone = false
  if (isBusy.value) {
    cancel()
  }
  safePopupHide()
}

async function handleCopy(): Promise<void> {
  try {
    await copy(editableResult.value || translatedText.value)
  } catch (err) {
    showLocalToast('error', err instanceof Error ? err.message : String(err))
  }
}

function handleWindowKeydown(e: KeyboardEvent): void {
  if (e.key === 'Escape') {
    e.preventDefault()
    uiState.value.pendingPasteAfterDone = false
    if (isBusy.value) {
      cancel()
    } else {
      safePopupHide()
    }
    return
  }
  if (e.key === 'Enter' && !e.isComposing) {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      handleTranslateAndPaste()
      return
    }
    const tag = (e.target as HTMLElement | null)?.tagName
    if (uiState.value.directPasteMode && !e.shiftKey && tag !== 'TEXTAREA' && tag !== 'BUTTON') {
      e.preventDefault()
      handleTranslateAndPaste()
    }
  }
}

function handleWindowBlur(): void {
  const { nextState, shouldHide, clearedPendingPaste } = handlePopupBlurState(
    uiState.value,
    pinned.value,
    isBusy.value
  )
  uiState.value = nextState
  if (clearedPendingPaste) {
    showLocalToast('warn', MSG.POPUP_BLUR_PASTE_CANCELLED)
  }
  if (shouldHide) {
    safePopupHide()
  }
}

function measureNaturalHeight(): number {
  const rootOverflow = Math.max(0, document.documentElement.scrollHeight - window.innerHeight)
  const contentEl = contentRef.value
  const resultEl = resultPanelRef.value
  const contentOverflow = contentEl
    ? Math.max(0, contentEl.scrollHeight - contentEl.clientHeight)
    : 0
  const resultOverflow = resultEl
    ? Math.max(0, resultEl.scrollHeight - resultEl.clientHeight)
    : 0
  return Math.ceil(window.innerHeight + Math.max(rootOverflow, contentOverflow + resultOverflow))
}

function reportHeightIfNeeded(): void {
  if (shouldSuppressMidStreamResize(status.value, uiState.value.pendingPasteAfterDone)) {
    return
  }
  void nextTick(() => {
    if (shouldSuppressMidStreamResize(status.value, uiState.value.pendingPasteAfterDone)) {
      return
    }
    const naturalH = measureNaturalHeight()
    if (naturalH > window.innerHeight) {
      safePopupResize(naturalH)
    }
  })
}

const editableResult = ref('')
const sourceComposingJustEnded = ref(false)
const resultComposingJustEnded = ref(false)

const isCompactBar = computed(() =>
  isCompactDirectBarMode(
    uiState.value,
    status.value,
    Boolean(editableResult.value || translatedText.value || error.value || toast.value)
  )
)

function syncWindowHeightWithMode(): void {
  if (isCompactBar.value) {
    safePopupResize(148, true)
    return
  }
  const expandedMin = Math.max(config.value.popupHeight, measureNaturalHeight())
  safePopupResize(expandedMin, false)
}

watch(isCompactBar, () => {
  void nextTick(() => {
    syncWindowHeightWithMode()
  })
})

function handleSourceCompositionEnd(): void {
  sourceComposingJustEnded.value = true
  setTimeout(() => {
    sourceComposingJustEnded.value = false
  }, 0)
}

function handleResultCompositionEnd(): void {
  resultComposingJustEnded.value = true
  setTimeout(() => {
    resultComposingJustEnded.value = false
  }, 0)
}

watch(translatedText, (nextVal) => {
  editableResult.value = nextVal
})

watch([status, translatedText, protectedVerify, error], () => {
  if (protectedVerify.value && !protectedVerify.value.ok) {
    uiState.value.protectedVerificationFailed = true
    uiState.value.protectedWarningMessage = MSG.PROTECTED_TEXT_VERIFY_FAILED
    uiState.value.pendingPasteAfterDone = false
  }
  const finalResult = editableResult.value || translatedText.value
  if (status.value === 'done' && shouldAutoPasteOnDone(uiState.value) && finalResult !== '') {
    uiState.value.pendingPasteAfterDone = false
    void doPasteToTarget(finalResult)
    return
  }
  if (status.value === 'error' || status.value === 'idle') {
    uiState.value.pendingPasteAfterDone = false
  }
  if (status.value === 'done' || status.value === 'error' || status.value === 'streaming') {
    reportHeightIfNeeded()
  }
})

let unsubPopupShow: (() => void) | null = null
let unsubPopupTargetMeta: (() => void) | null = null
let unsubConfigChanged: (() => void) | null = null
let unsubNotify: (() => void) | null = null

onMounted(async () => {
  window.addEventListener('keydown', handleWindowKeydown)
  window.addEventListener('blur', handleWindowBlur)

  unsubPopupShow = window.api.onPopupShow((payload: PopupShowPush) => {
    uiState.value = applyPopupShowState(uiState.value, payload)
    editableResult.value = payload.initialTranslatedText ?? ''

    if (payload.requestId) {
      attachExternal(payload.requestId)
    } else {
      reset()
    }

    void nextTick(() => {
      syncWindowHeightWithMode()
      if (payload.mode === 'input') {
        textareaRef.value?.focus()
      }
    })
  })

  if (window.api.onPopupTargetMeta) {
    unsubPopupTargetMeta = window.api.onPopupTargetMeta((meta: PopupTargetMetaPush) => {
      uiState.value = applyPopupTargetMeta(uiState.value, meta)
    })
  }

  unsubConfigChanged = window.api.onConfigChanged((nextCfg: AppConfig) => {
    config.value = mergeConfig(nextCfg)
  })

  unsubNotify = window.api.onNotify((payload: NotifyPush) => {
    showLocalToast(payload.level, payload.message)
  })

  try {
    const loaded = mergeConfig(await window.api.configGet())
    config.value = loaded
    uiState.value = applyLoadedConfigState(uiState.value, loaded)
  } catch (err) {
    console.error('[alt-t] failed to load popup config:', err)
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleWindowKeydown)
  window.removeEventListener('blur', handleWindowBlur)
  unsubPopupShow?.()
  unsubPopupTargetMeta?.()
  unsubConfigChanged?.()
  unsubNotify?.()
  if (toastTimer !== null) {
    clearTimeout(toastTimer)
    toastTimer = null
  }
})
</script>

<template>
  <div class="popup-root" :class="{ 'compact-mode': isCompactBar }">
    <header class="topbar">
      <div class="title-wrap">
        <span class="title">
          {{ uiState.directPasteMode ? t.popupTitleDirect : t.popupTitleNormal }}
        </span>
        <span
          v-if="uiState.targetApp"
          class="target-badge"
          :class="{
            'target-warn': uiState.targetChanged,
            'target-terminal': !uiState.targetChanged && uiState.ideRegion === 'terminal'
          }"
          :title="
            uiState.targetChanged
              ? t.targetChangedBadgeTitle
              : t.targetAppBadgeTitle(uiState.targetApp)
          "
        >
          {{ uiState.targetApp
          }}{{
            uiState.ideRegion === 'terminal'
              ? t.regionTerminal
              : uiState.ideRegion === 'editor'
                ? t.regionEditor
                : uiState.ideRegion === 'unknown'
                  ? t.regionUnknown
                  : ''
          }}{{ uiState.targetChanged ? t.targetSwitchedSuffix : '' }}
        </span>
      </div>
      <div class="topbar-actions">
        <button
          v-if="availablePrompts.length > 1"
          type="button"
          class="mode-chip"
          :title="t.modeSwitchTitle"
          @click="handleCyclePromptMode"
        >
          {{ activePromptLabel }}
        </button>
        <button
          type="button"
          class="icon-btn"
          :class="{ active: uiState.directPasteMode }"
          :title="
            uiState.directPasteMode
              ? t.directToggleOnTitle(directHotkey)
              : t.directToggleOffTitle(directHotkey)
          "
          @click="handleToggleDirectPaste"
        >
          <span aria-hidden="true">↯</span>
        </button>
        <button
          type="button"
          class="icon-btn"
          :class="{ active: pinned }"
          :title="pinned ? t.pinOnTitle : t.pinOffTitle"
          @click="handleTogglePin"
        >
          <span aria-hidden="true">⌖</span>
        </button>
        <button type="button" class="icon-btn" :title="t.settingsTitle" @click="handleOpenSettings">
          <span aria-hidden="true">⚙</span>
        </button>
        <button type="button" class="icon-btn" :title="t.closeTitle" @click="handleClose">
          <span aria-hidden="true">×</span>
        </button>
      </div>
    </header>

    <div v-if="!isCompactBar" class="trust-strip" role="status" aria-live="polite">
      <span class="trust-item" :class="targetStateClass">
        <span class="status-dot" aria-hidden="true"></span>
        {{ targetStateLabel }}
      </span>
      <span class="trust-item">
        <span class="trust-key">{{ t.trustDataKey }}</span>
        {{ networkStateLabel }}
      </span>
      <span class="trust-item">
        <span class="trust-key">{{ t.trustRecordKey }}</span>
        {{ privacyStateLabel }}
      </span>
    </div>

    <div v-if="toast" class="toast" :class="`toast-${toast.level}`">
      {{ toast.message }}
    </div>

    <main ref="contentRef" class="content">
      <textarea
        ref="textareaRef"
        v-model="uiState.sourceText"
        class="source-input"
        :rows="isCompactBar ? 2 : 4"
        :maxlength="MAX_MANUAL_INPUT_CHARS"
        :placeholder="
          uiState.directPasteMode ? t.placeholderDirect : t.placeholderNormal(directHotkey)
        "
        @input="handleSourceInput"
        @compositionstart="sourceComposingJustEnded = false"
        @compositionend="handleSourceCompositionEnd"
        @keydown="handleTextareaKeydown"
      />

      <div class="toolbar">
        <div class="lang-group">
          <select
            class="lang-select"
            :value="uiState.targetLang"
            aria-label="Target Language"
            @change="handleTargetLangChange"
          >
            <option v-for="code in ALL_TARGET_LANGS" :key="code" :value="code">
              → {{ TARGET_LANG_NAME[code] }}
            </option>
          </select>
          <span v-if="isCompactBar && status === 'loading'" class="compact-loading">
            {{ t.loadingTranslatingAndInject }}
          </span>
          <span v-else-if="isCompactBar" class="compact-kbd-hint">
            <kbd>Enter</kbd> {{ t.kbdEnterDirect.replace(/^Enter\s*/, '') }}
            <template v-if="availablePrompts.length > 1">
              · <kbd>Tab</kbd> {{ t.kbdTabSwitchPrompt.replace(/^Tab\s*/, '') }}
            </template>
          </span>
        </div>

        <div class="toolbar-btns">
          <button
            v-if="isBusy"
            type="button"
            class="action-btn stop-btn"
            @click="handleCancelActive"
          >
            {{ t.btnStop }}
          </button>
          <template v-else>
            <button
              type="button"
              class="action-btn"
              :disabled="!canTranslate || uiState.pasting"
              :title="t.btnInsertOriginalTitle"
              @click="handlePasteOriginal"
            >
              {{ t.btnInsertOriginal }}
            </button>
            <button
              v-if="!isCompactBar"
              type="button"
              class="action-btn"
              :disabled="!canTranslate"
              :title="t.btnTranslateTitle"
              @click="startTranslation"
            >
              {{ t.btnTranslate }}
            </button>
            <button
              type="button"
              class="action-btn primary"
              :disabled="!canTranslate && !editableResult && !translatedText"
              :title="t.btnInjectWindowTitle"
              @click="handleTranslateAndPaste"
            >
              {{ t.btnInjectWindow }}
            </button>
          </template>
        </div>
      </div>

      <section v-if="!isCompactBar" ref="resultPanelRef" class="result-panel">
        <div
          v-if="uiState.protectedVerificationFailed || protectedVerify?.ok === false"
          class="verify-warning"
        >
          {{ uiState.protectedWarningMessage || MSG.PROTECTED_TEXT_VERIFY_FAILED }}
        </div>
        <div v-if="status === 'loading' && !translatedText" class="result-placeholder">
          {{
            uiState.pendingPasteAfterDone ? t.loadingTranslatingAndInject : t.loadingTranslating
          }}
        </div>
        <textarea
          v-if="status === 'done' && (editableResult || translatedText)"
          v-model="editableResult"
          class="result-editor"
          rows="4"
          :placeholder="t.resultEditorPlaceholder"
          @compositionstart="resultComposingJustEnded = false"
          @compositionend="handleResultCompositionEnd"
          @keydown="handleResultKeydown"
        />
        <div v-else-if="translatedText" class="result-text">{{ translatedText }}</div>
        <div v-if="status === 'error' && error" class="result-error">
          <p class="error-message">{{ error.message }}</p>
          <button
            v-if="canTranslate"
            type="button"
            class="retry-btn"
            @click="startTranslation"
          >
            {{ t.btnRetry }}
          </button>
        </div>
        <div v-if="status === 'idle' && !translatedText && !error" class="result-placeholder">
          {{ t.resultIdlePlaceholder(directHotkey) }}
        </div>

        <footer class="result-footer">
          <div class="provider-meta">
            <span>{{ providerLabel || networkStateLabel }}</span>
            <span v-if="protectedVerify?.ok === true" class="verify-ok">{{
              t.verifyPassedBadge
            }}</span>
          </div>
          <div class="footer-actions">
            <button
              type="button"
              class="copy-btn"
              :disabled="!editableResult && !translatedText"
              @click="handleCopy"
            >
              {{ copied ? t.btnCopied : t.btnCopy }}
            </button>
          </div>
        </footer>
        <div class="keyboard-hint" aria-label="Keyboard Shortcuts">
          <span>{{ t.kbdEnterTranslate }}</span>
          <span>{{ t.kbdCtrlEnterInject }}</span>
          <span v-if="availablePrompts.length > 1">{{ t.kbdTabSwitchPrompt }}</span>
          <span>{{ t.kbdEscClose }}</span>
        </div>
      </section>
    </main>
  </div>
</template>

<style scoped>
.popup-root {
  height: 100vh;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  background: var(--bg);
  color: var(--fg);
  border: 1px solid var(--border);
  border-radius: 8px;
}

.popup-root.compact-mode .content {
  padding: 8px 10px 8px;
  gap: 6px;
}

.popup-root.compact-mode .source-input {
  min-height: 54px;
  max-height: 76px;
  resize: none;
}

.mode-chip {
  height: 22px;
  padding: 0 7px;
  font-size: 11px;
  border-radius: 999px;
  background: var(--bg);
  border: 1px solid var(--border);
  color: var(--fg);
  white-space: nowrap;
}

.lang-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}

.lang-select {
  padding: 3px 8px;
  font-size: 12px;
  border-radius: 6px;
  height: 28px;
}

.compact-kbd-hint {
  font-size: 11px;
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.compact-loading {
  font-size: 12px;
  color: var(--accent);
  white-space: nowrap;
}

.target-badge.target-terminal {
  color: var(--success);
  border-color: color-mix(in srgb, var(--success) 45%, transparent);
}

.topbar {
  height: 32px;
  padding: 0 8px 0 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid var(--border);
  background: var(--bg-elevated);
  -webkit-app-region: drag;
  user-select: none;
  flex-shrink: 0;
}

.title {
  font-size: 13px;
  font-weight: 600;
  color: var(--fg);
}

.topbar-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  -webkit-app-region: no-drag;
}

.icon-btn {
  width: 26px;
  height: 24px;
  padding: 0;
  border: 1px solid transparent;
  background: transparent;
  border-radius: 4px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 13px;
  line-height: 1;
}

.icon-btn:hover:not(:disabled) {
  background: var(--bg-hover);
}

.icon-btn.active {
  background: var(--accent);
  color: var(--accent-fg);
}

.trust-strip {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  padding: 4px 12px;
  border-bottom: 1px solid var(--border);
  background: var(--bg);
  color: var(--muted);
  font-size: 11px;
  overflow-x: auto;
  white-space: nowrap;
}

@media (max-width: 420px) {
  .trust-strip {
    gap: 4px;
    padding-inline: 8px;
  }

  .trust-item {
    padding-inline: 4px;
  }

  .toolbar {
    align-items: stretch;
    flex-direction: column;
  }

  .toolbar-btns {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .toolbar-btns .primary {
    grid-column: span 2;
  }
}

.trust-item {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border: 1px solid transparent;
  border-radius: 999px;
}

.trust-item.state-ok {
  color: var(--success);
  border-color: color-mix(in srgb, var(--success) 45%, transparent);
}

.trust-item.state-warn {
  color: var(--warn);
  border-color: color-mix(in srgb, var(--warn) 55%, transparent);
  background: var(--warn-bg);
}

.trust-item.state-neutral {
  border-color: var(--border);
}

.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: currentColor;
}

.trust-key {
  color: var(--muted);
}

.toast {
  flex-shrink: 0;
  margin: 8px 12px 0;
  padding: 6px 10px;
  border-radius: 6px;
  font-size: 12px;
  border: 1px solid var(--border);
  background: var(--bg-elevated);
}

.toast-warn {
  background: var(--warn-bg);
  color: var(--warn);
}

.toast-error {
  background: var(--danger-bg);
  color: var(--danger);
}

.content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px 12px 12px;
}

.source-input {
  flex-shrink: 0;
  width: 100%;
  min-height: 84px;
  max-height: 180px;
  resize: vertical;
  line-height: 1.5;
}

.toolbar {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.toolbar-btns {
  display: flex;
  align-items: center;
  gap: 6px;
}

.lang-switch {
  display: inline-flex;
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
}

.seg-btn {
  border: none;
  border-radius: 0;
  padding: 4px 10px;
  font-size: 13px;
  background: var(--bg);
}

.seg-btn + .seg-btn {
  border-left: 1px solid var(--border);
}

.seg-btn.active {
  background: var(--accent);
  color: var(--accent-fg);
}

.action-btn {
  min-width: 60px;
  padding: 4px 12px;
  font-size: 13px;
}

.stop-btn {
  color: var(--danger);
  border-color: var(--danger);
}

.result-panel {
  flex: 1 1 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  min-height: 80px;
  overflow-y: auto;
  padding: 8px 10px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg-elevated);
}

.result-text {
  white-space: pre-wrap;
  word-break: break-word;
  user-select: text;
  line-height: 1.55;
}

.result-editor {
  width: 100%;
  min-height: 72px;
  resize: vertical;
  border: 1px solid var(--border);
  border-radius: 4px;
  padding: 6px 8px;
  background: var(--bg);
  color: var(--fg);
  font: inherit;
  line-height: 1.5;
}

.verify-warning {
  margin-bottom: 6px;
  padding: 6px 8px;
  border-radius: 4px;
  background: var(--warn-bg);
  color: var(--warn);
  font-size: 12px;
}

.title-wrap {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.target-badge {
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 999px;
  background: var(--bg-elevated);
  border: 1px solid var(--border);
  color: var(--muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 180px;
}

.target-badge.target-warn {
  color: var(--warn);
  border-color: var(--warn);
}

.result-placeholder {
  color: var(--muted);
  font-size: 13px;
}

.result-error {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
}

.error-message {
  margin: 0;
  color: var(--danger);
  font-size: 13px;
  white-space: pre-wrap;
  word-break: break-word;
  user-select: text;
}

.retry-btn {
  font-size: 12px;
  padding: 2px 10px;
}

.result-footer {
  margin-top: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.footer-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.provider-meta {
  display: inline-flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: var(--muted);
}

.verify-ok {
  color: var(--success);
}

.keyboard-hint {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 7px;
  color: var(--muted);
  font-size: 11px;
}

kbd {
  display: inline-block;
  min-width: 20px;
  padding: 1px 4px;
  border: 1px solid var(--border);
  border-bottom-width: 2px;
  border-radius: 4px;
  background: var(--bg);
  color: var(--fg);
  font: inherit;
  text-align: center;
}

.copy-btn {
  font-size: 12px;
  padding: 2px 10px;
}
</style>
