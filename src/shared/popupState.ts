import { MSG } from './messages'
import {
  DEFAULT_CONFIG,
  MAX_TRANSLATE_CHARS,
  type AppConfig,
  type IdeRegionKind,
  type PopupShowPush,
  type PopupTargetMetaPush,
  type TargetLang
} from './types'

export const MAX_MANUAL_INPUT_CHARS = MAX_TRANSLATE_CHARS

export interface PopupUiState {
  sourceText: string
  targetLang: TargetLang
  manualLangLocked: boolean
  directPasteMode: boolean
  hasReceivedPopupShow: boolean
  lastSubmittedText: string
  lastSubmittedLang: TargetLang
  pendingPasteAfterDone: boolean
  pasting: boolean
  targetApp: string
  ideRegion?: IdeRegionKind
  targetChanged: boolean
  confirmBeforePaste: boolean
  protectedVerificationFailed: boolean
  protectedWarningMessage: string
  sourceEditedSinceTranslate: boolean
  activePromptId: string
}

export function createInitialPopupUiState(
  defaultTargetLang: TargetLang = DEFAULT_CONFIG.defaultTargetLang
): PopupUiState {
  return {
    sourceText: '',
    targetLang: defaultTargetLang,
    manualLangLocked: false,
    directPasteMode: false,
    hasReceivedPopupShow: false,
    lastSubmittedText: '',
    lastSubmittedLang: defaultTargetLang,
    pendingPasteAfterDone: false,
    pasting: false,
    targetApp: '',
    targetChanged: false,
    confirmBeforePaste: false,
    protectedVerificationFailed: false,
    protectedWarningMessage: '',
    sourceEditedSinceTranslate: false,
    activePromptId: DEFAULT_CONFIG.openai.activePromptId
  }
}

export function applyPopupShowState(state: PopupUiState, payload: PopupShowPush): PopupUiState {
  const blockedFromAutoPaste =
    Boolean(payload.confirmBeforePaste) ||
    Boolean(payload.protectedVerificationFailed) ||
    Boolean(payload.targetChanged) ||
    payload.ideRegion === 'unknown'
  const directPaste = blockedFromAutoPaste ? false : Boolean(payload.directPaste)
  const nextTargetLang: TargetLang =
    payload.mode === 'input' && Boolean(payload.directPaste) ? 'en' : payload.to

  return {
    ...state,
    sourceText: payload.text,
    targetLang: nextTargetLang,
    manualLangLocked: payload.mode === 'selection' || directPaste,
    directPasteMode: directPaste,
    hasReceivedPopupShow: true,
    lastSubmittedText: payload.text,
    lastSubmittedLang: nextTargetLang,
    pendingPasteAfterDone: false,
    targetApp: payload.targetApp ?? '',
    ideRegion: payload.ideRegion,
    targetChanged: Boolean(payload.targetChanged),
    confirmBeforePaste: Boolean(payload.confirmBeforePaste),
    protectedVerificationFailed: Boolean(payload.protectedVerificationFailed),
    protectedWarningMessage: payload.protectedWarningMessage ?? '',
    sourceEditedSinceTranslate: false,
    activePromptId:
      typeof payload.promptId === 'string' && payload.promptId.trim() !== ''
        ? payload.promptId.trim()
        : state.activePromptId
  }
}

export function applyPopupTargetMeta(
  state: PopupUiState,
  meta: Pick<PopupTargetMetaPush, 'targetApp' | 'ideRegion'>
): PopupUiState {
  const nextDirect = meta.ideRegion === 'unknown' ? false : state.directPasteMode
  return {
    ...state,
    targetApp: meta.targetApp || state.targetApp,
    ideRegion: meta.ideRegion,
    directPasteMode: nextDirect,
    ...(meta.ideRegion === 'unknown' ? { pendingPasteAfterDone: false } : {})
  }
}

export function cyclePopupPromptState(
  state: PopupUiState,
  promptIds: ReadonlyArray<string>
): PopupUiState {
  if (promptIds.length <= 1) return state
  const currentIdx = promptIds.indexOf(state.activePromptId)
  const nextIdx = currentIdx < 0 ? 0 : (currentIdx + 1) % promptIds.length
  return {
    ...state,
    activePromptId: promptIds[nextIdx]
  }
}

export function isCompactDirectBarMode(
  state: PopupUiState,
  status: 'idle' | 'loading' | 'streaming' | 'done' | 'error',
  hasResultOrError: boolean
): boolean {
  return (
    state.directPasteMode &&
    !state.confirmBeforePaste &&
    !state.protectedVerificationFailed &&
    !state.targetChanged &&
    !hasResultOrError &&
    (status === 'idle' || (status === 'loading' && state.pendingPasteAfterDone))
  )
}

export function shouldAutoPasteOnDone(state: PopupUiState): boolean {
  return (
    state.pendingPasteAfterDone &&
    state.directPasteMode &&
    !state.confirmBeforePaste &&
    !state.protectedVerificationFailed &&
    !state.targetChanged &&
    !state.sourceEditedSinceTranslate &&
    state.ideRegion !== 'unknown' &&
    !state.pasting
  )
}

export function markSourceEditedState(state: PopupUiState): PopupUiState {
  return {
    ...state,
    pendingPasteAfterDone: false,
    protectedVerificationFailed: false,
    protectedWarningMessage: '',
    sourceEditedSinceTranslate: true
  }
}

export function toggleDirectPasteState(state: PopupUiState): PopupUiState {
  const nextDirect = !state.directPasteMode
  if (nextDirect) {
    return {
      ...state,
      directPasteMode: true,
      manualLangLocked: true,
      targetLang: 'en'
    }
  }
  return {
    ...state,
    directPasteMode: false,
    manualLangLocked: false
  }
}

export function applyLoadedConfigState(state: PopupUiState, loaded: AppConfig): PopupUiState {
  if (state.hasReceivedPopupShow) {
    return state
  }
  return {
    ...state,
    targetLang: loaded.defaultTargetLang,
    activePromptId: loaded.openai.activePromptId
  }
}

export function handlePopupBlurState(
  state: PopupUiState,
  pinned: boolean,
  isBusy: boolean
): {
  nextState: PopupUiState
  shouldHide: boolean
  clearedPendingPaste: boolean
} {
  let clearedPendingPaste = false
  let nextPending = state.pendingPasteAfterDone
  if (state.pendingPasteAfterDone && !state.pasting) {
    nextPending = false
    clearedPendingPaste = true
  }
  const shouldHide = !pinned && !isBusy && !state.pasting
  return {
    nextState:
      nextPending === state.pendingPasteAfterDone
        ? state
        : { ...state, pendingPasteAfterDone: nextPending },
    shouldHide,
    clearedPendingPaste
  }
}

export function shouldSuppressMidStreamResize(
  status: 'idle' | 'loading' | 'streaming' | 'done' | 'error',
  pendingPasteAfterDone: boolean
): boolean {
  return status === 'streaming' && pendingPasteAfterDone
}

export function isStreamEnabledForConfig(config: Pick<AppConfig, 'openai'>): boolean {
  return Boolean(config.openai.stream)
}

export function clampManualInput(text: string, maxChars = MAX_MANUAL_INPUT_CHARS): string {
  return text.length <= maxChars ? text : text.slice(0, maxChars)
}

export function validateManualInputLength(
  text: string,
  maxChars = MAX_MANUAL_INPUT_CHARS
): { ok: true } | { ok: false; message: string } {
  if (text.length > maxChars) {
    return {
      ok: false,
      message: MSG.inputTooLong(maxChars)
    }
  }
  return { ok: true }
}
