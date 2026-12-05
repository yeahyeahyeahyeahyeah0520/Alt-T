import { clamp } from '../../shared/config'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Point {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

const POPUP_OFFSET_X = 12
const POPUP_OFFSET_Y = 16
const MIN_POPUP_HEIGHT = 200
export const MIN_DIRECT_BAR_HEIGHT = 136
export const COMPACT_DIRECT_BAR_HEIGHT = 148
const MAX_POPUP_HEIGHT_RATIO = 0.8

export function placePopup(anchor: Point, size: Size, workArea: Rect): Rect {
  const w = Math.max(0, Math.min(size.width, workArea.width))
  const h = Math.max(0, Math.min(size.height, workArea.height))

  let x = anchor.x + POPUP_OFFSET_X
  if (x + w > workArea.x + workArea.width) {
    x = anchor.x - POPUP_OFFSET_X - w
  }

  let y = anchor.y + POPUP_OFFSET_Y
  if (y + h > workArea.y + workArea.height) {
    y = anchor.y - POPUP_OFFSET_Y - h
  }

  x = clamp(x, workArea.x, workArea.x + workArea.width - w)
  y = clamp(y, workArea.y, workArea.y + workArea.height - h)

  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(w),
    height: Math.round(h)
  }
}

export function centerOnWorkArea(size: Size, workArea: Rect): Rect {
  const w = Math.max(0, Math.min(size.width, workArea.width))
  const h = Math.max(0, Math.min(size.height, workArea.height))

  const x = workArea.x + Math.round((workArea.width - w) / 2)
  const y = workArea.y + Math.round((workArea.height - h) / 3)

  return {
    x: Math.round(clamp(x, workArea.x, workArea.x + workArea.width - w)),
    y: Math.round(clamp(y, workArea.y, workArea.y + workArea.height - h)),
    width: Math.round(w),
    height: Math.round(h)
  }
}

export function clampToWorkArea(rect: Rect, workArea: Rect): Rect {
  const w = Math.max(0, Math.min(rect.width, workArea.width))
  const h = Math.max(0, Math.min(rect.height, workArea.height))
  const x = clamp(rect.x, workArea.x, workArea.x + workArea.width - w)
  const y = clamp(rect.y, workArea.y, workArea.y + workArea.height - h)

  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(w),
    height: Math.round(h)
  }
}

export function clampPopupHeight(height: number, workAreaHeight: number): number {
  const maxHeight = Math.max(MIN_POPUP_HEIGHT, Math.round(workAreaHeight * MAX_POPUP_HEIGHT_RATIO))
  return Math.round(clamp(height, MIN_POPUP_HEIGHT, maxHeight))
}

export function clampFlexiblePopupHeight(
  height: number,
  workAreaHeight: number,
  allowCompact = false
): number {
  const minH = allowCompact ? MIN_DIRECT_BAR_HEIGHT : MIN_POPUP_HEIGHT
  const maxHeight = Math.max(minH, Math.round(workAreaHeight * MAX_POPUP_HEIGHT_RATIO))
  return Math.round(clamp(height, minH, maxHeight))
}

function isPointNearWorkArea(pt: Point, workArea: Rect, margin = 24): boolean {
  return (
    pt.x >= workArea.x - margin &&
    pt.x <= workArea.x + workArea.width + margin &&
    pt.y >= workArea.y - margin &&
    pt.y <= workArea.y + workArea.height + margin
  )
}

/**
 * Compute optimal placement for `Alt+T` direct-input bar:
 * 1. Near active text caret (`rcCaret`) if exposed by the focused window.
 * 2. Spotlight-centered inside the active target window (`GetWindowRect`) so dual-monitor users
 *    never see the bar jump to a secondary screen where the mouse pointer was parked.
 * 3. Fallback to cursor placement.
 */
export function placeDirectInputPopup(params: {
  caret?: Point | null
  targetBounds?: Rect | null
  cursor: Point
  size: Size
  workArea: Rect
}): Rect {
  const { caret, targetBounds, cursor, size, workArea } = params
  if (caret && (caret.x !== 0 || caret.y !== 0) && isPointNearWorkArea(caret, workArea)) {
    return placePopup(caret, size, workArea)
  }

  if (targetBounds && targetBounds.width >= 120 && targetBounds.height >= 80) {
    const w = Math.max(0, Math.min(size.width, workArea.width))
    const h = Math.max(0, Math.min(size.height, workArea.height))
    const centerX = targetBounds.x + Math.round((targetBounds.width - w) / 2)
    const spotlightOffsetY = Math.min(Math.round(targetBounds.height * 0.26), 180)
    const rawY = targetBounds.y + Math.max(36, spotlightOffsetY)
    return clampToWorkArea({ x: centerX, y: rawY, width: w, height: h }, workArea)
  }

  return placePopup(cursor, size, workArea)
}
