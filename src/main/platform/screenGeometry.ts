import { screen, type Display } from 'electron'
import {
  centerOnWorkArea,
  clampFlexiblePopupHeight,
  clampPopupHeight,
  clampToWorkArea,
  placeDirectInputPopup,
  placePopup,
  type Point,
  type Rect,
  type Size
} from '../core/geometry'
import { getTargetCaretPoint, getTargetWindowBounds } from './hostPlatform'

function getCursorDisplay(): Display {
  const cursor = screen.getCursorScreenPoint()
  return screen.getDisplayNearestPoint(cursor)
}

function toDipPointSafe(pt: Point | null): Point | null {
  if (!pt) return null
  if (process.platform === 'win32' && typeof screen.screenToDipPoint === 'function') {
    try {
      return screen.screenToDipPoint(pt)
    } catch {
      return pt
    }
  }
  return pt
}

function toDipRectSafe(rect: Rect | null): Rect | null {
  if (!rect) return null
  if (process.platform === 'win32' && typeof screen.screenToDipRect === 'function') {
    try {
      return screen.screenToDipRect(null, rect)
    } catch {
      return rect
    }
  }
  return rect
}

export function getPopupRectAtCursor(size: Size): Rect {
  const cursor = screen.getCursorScreenPoint()
  const display = screen.getDisplayNearestPoint(cursor)
  return placePopup(cursor, size, display.workArea)
}

export function getDirectInputRect(size: Size, targetHandle: number): Rect {
  const cursor = screen.getCursorScreenPoint()
  const caret = targetHandle > 0 ? toDipPointSafe(getTargetCaretPoint(targetHandle)) : null
  const targetBounds = targetHandle > 0 ? toDipRectSafe(getTargetWindowBounds(targetHandle)) : null

  const display = caret
    ? screen.getDisplayNearestPoint(caret)
    : targetBounds
      ? screen.getDisplayMatching(targetBounds)
      : screen.getDisplayNearestPoint(cursor)

  return placeDirectInputPopup({
    caret,
    targetBounds,
    cursor,
    size,
    workArea: display.workArea
  })
}

export function getPopupRectCentered(size: Size): Rect {
  const display = getCursorDisplay()
  return centerOnWorkArea(size, display.workArea)
}

export function clampHeightForBounds(
  height: number,
  bounds: Rect,
  allowCompact = false
): number {
  const display = screen.getDisplayMatching(bounds)
  return allowCompact
    ? clampFlexiblePopupHeight(height, display.workArea.height, true)
    : clampPopupHeight(height, display.workArea.height)
}

export function clampRectToDisplay(rect: Rect): Rect {
  const display = screen.getDisplayMatching(rect)
  return clampToWorkArea(rect, display.workArea)
}
