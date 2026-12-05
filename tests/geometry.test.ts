import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  centerOnWorkArea,
  clampFlexiblePopupHeight,
  clampPopupHeight,
  clampToWorkArea,
  COMPACT_DIRECT_BAR_HEIGHT,
  MIN_DIRECT_BAR_HEIGHT,
  placeDirectInputPopup,
  placePopup
} from '../src/main/core/geometry'

describe('geometry.placePopup', () => {
  const mainWorkArea = { x: 0, y: 0, width: 1920, height: 1040 }
  const popupSize = { width: 460, height: 340 }

  it('places popup normally below-right of cursor', () => {
    assert.deepEqual(placePopup({ x: 100, y: 100 }, popupSize, mainWorkArea), {
      x: 112,
      y: 116,
      width: 460,
      height: 340
    })
  })

  it('flips horizontally when overflowing right edge', () => {
    assert.deepEqual(placePopup({ x: 1900, y: 100 }, popupSize, mainWorkArea), {
      x: 1428,
      y: 116,
      width: 460,
      height: 340
    })
  })

  it('flips vertically when overflowing bottom edge', () => {
    assert.deepEqual(placePopup({ x: 100, y: 1000 }, popupSize, mainWorkArea), {
      x: 112,
      y: 644,
      width: 460,
      height: 340
    })
  })

  it('flips both axes at bottom-right corner', () => {
    assert.deepEqual(placePopup({ x: 1919, y: 1039 }, popupSize, mainWorkArea), {
      x: 1447,
      y: 683,
      width: 460,
      height: 340
    })
  })

  it('supports secondary display with negative coordinates', () => {
    const secondaryWorkArea = { x: -1920, y: 0, width: 1920, height: 1040 }
    assert.deepEqual(placePopup({ x: -1800, y: 50 }, popupSize, secondaryWorkArea), {
      x: -1788,
      y: 66,
      width: 460,
      height: 340
    })
  })

  it('shrinks and clamps when popup is larger than workArea', () => {
    assert.deepEqual(
      placePopup({ x: 10, y: 10 }, popupSize, { x: 0, y: 0, width: 300, height: 200 }),
      {
        x: 0,
        y: 0,
        width: 300,
        height: 200
      }
    )
  })

  it('rounds fractional coordinates', () => {
    assert.deepEqual(placePopup({ x: 100.4, y: 100.6 }, popupSize, mainWorkArea), {
      x: 112,
      y: 117,
      width: 460,
      height: 340
    })
  })
})

describe('geometry.centerOnWorkArea and clamping', () => {
  it('centers horizontally and places at upper third vertically on primary display', () => {
    assert.deepEqual(
      centerOnWorkArea({ width: 460, height: 340 }, { x: 0, y: 0, width: 1920, height: 1040 }),
      {
        x: 730,
        y: 233,
        width: 460,
        height: 340
      }
    )
  })

  it('centers properly on secondary display with negative coordinates', () => {
    assert.deepEqual(
      centerOnWorkArea(
        { width: 460, height: 340 },
        { x: -1920, y: 100, width: 1920, height: 1040 }
      ),
      {
        x: -1190,
        y: 333,
        width: 460,
        height: 340
      }
    )
  })

  it('clamps popup height to [200, 0.8 * workAreaHeight] and clamps rect inside workArea', () => {
    assert.equal(clampPopupHeight(100, 1000), 200)
    assert.equal(clampPopupHeight(500, 1000), 500)
    assert.equal(clampPopupHeight(950, 1000), 800)

    assert.deepEqual(
      clampToWorkArea({ x: 1600, y: 900, width: 460, height: 340 }, { x: 0, y: 0, width: 1920, height: 1040 }),
      { x: 1460, y: 700, width: 460, height: 340 }
    )
  })

  it('anchors Alt+T direct-input bar at caret first, then active target window spotlight, preventing cross-monitor mouse drift', () => {
    const leftWorkArea = { x: 0, y: 0, width: 1920, height: 1040 }
    const barSize = { width: 460, height: COMPACT_DIRECT_BAR_HEIGHT }

    // 1. Caret available -> places right beside caret
    const atCaret = placeDirectInputPopup({
      caret: { x: 300, y: 400 },
      targetBounds: { x: 100, y: 100, width: 1200, height: 800 },
      cursor: { x: 2500, y: 500 },
      size: barSize,
      workArea: leftWorkArea
    })
    assert.deepEqual(atCaret, {
      x: 312,
      y: 416,
      width: 460,
      height: COMPACT_DIRECT_BAR_HEIGHT
    })

    // 2. No caret, mouse parked on right monitor (x=2500), terminal on left monitor -> centers inside terminal window
    const inTerminal = placeDirectInputPopup({
      caret: null,
      targetBounds: { x: 100, y: 100, width: 1200, height: 800 },
      cursor: { x: 2500, y: 500 },
      size: barSize,
      workArea: leftWorkArea
    })
    assert.equal(inTerminal.x, 470) // 100 + (1200 - 460) / 2
    assert.equal(inTerminal.y, 280) // 100 + min(800 * 0.26, 180)
    assert.equal(inTerminal.height, COMPACT_DIRECT_BAR_HEIGHT)

    // 3. Compact flexible height clamping allows sleek bar down to MIN_DIRECT_BAR_HEIGHT
    assert.equal(clampFlexiblePopupHeight(100, 1000, true), MIN_DIRECT_BAR_HEIGHT)
    assert.equal(clampFlexiblePopupHeight(148, 1000, true), 148)
  })
})
