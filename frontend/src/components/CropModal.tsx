import { createSignal, onSettled } from 'solid-js'
import Cropper, { type CropperCanvas, type CropperImage, type CropperSelection } from 'cropperjs'

export interface CropSuggestion {
  rotation: number
  left: number
  top: number
  width: number
  height: number
}

interface CropModalProps {
  imageUrl: string
  suggestion?: CropSuggestion | null
  onCancel: () => void
  onApply: (blob: Blob) => void
}

// Cropper.js 2 is a set of web components. This mirrors the old 1.x setup:
// dragging the background moves the image (dragMode: 'move'), the wheel zooms,
// and the selection can be moved/resized. Rotation is driven by the controls
// below, not by gestures.
const RESIZE_HANDLES = ['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw']
  .map((dir) => `<cropper-handle action="${dir}-resize"></cropper-handle>`)
  .join('')
const TEMPLATE =
  '<cropper-canvas>' +
  '<cropper-image rotatable scalable translatable></cropper-image>' +
  '<cropper-shade hidden></cropper-shade>' +
  '<cropper-handle action="move" plain></cropper-handle>' +
  '<cropper-selection movable resizable outlined>' +
  '<cropper-grid role="grid" bordered covered></cropper-grid>' +
  '<cropper-crosshair centered></cropper-crosshair>' +
  '<cropper-handle action="move" theme-color="rgba(255, 255, 255, 0.35)"></cropper-handle>' +
  RESIZE_HANDLES +
  '</cropper-selection>' +
  '</cropper-canvas>'

interface Box {
  x: number
  y: number
  width: number
  height: number
}

export default function CropModal(props: CropModalProps) {
  let imgRef: HTMLImageElement | undefined
  let canvasEl: CropperCanvas | null = null
  let imageEl: CropperImage | null = null
  let selectionEl: CropperSelection | null = null

  const [rotation, setRotation] = createSignal(0)

  // the image's on-screen bounding box (after rotation/zoom/pan), in the
  // canvas's coordinate space - the space cropper-selection's x/y live in
  function imageBox(): Box | null {
    if (!canvasEl || !imageEl) return null
    const c = canvasEl.getBoundingClientRect()
    const i = imageEl.$image.getBoundingClientRect()
    return { x: i.left - c.left, y: i.top - c.top, width: i.width, height: i.height }
  }

  // the area a selection may occupy: the visible part of the image
  function allowedBox(): Box | null {
    const img = imageBox()
    if (!img || !canvasEl) return null
    const { width: cw, height: ch } = canvasEl.getBoundingClientRect()
    const x = Math.max(0, img.x)
    const y = Math.max(0, img.y)
    return {
      x,
      y,
      width: Math.min(cw, img.x + img.width) - x,
      height: Math.min(ch, img.y + img.height) - y,
    }
  }

  function currentRotation(): number {
    if (!imageEl) return 0
    const [a, b] = imageEl.$getTransform()
    return (Math.atan2(b, a) * 180) / Math.PI
  }

  // shrink the image until its rotated bounding box fits the canvas again,
  // so a rotated cover never ends up partly unreachable off-canvas
  function fitImageToCanvas() {
    const img = imageBox()
    if (!img || !canvasEl || !imageEl) return
    const { width: cw, height: ch } = canvasEl.getBoundingClientRect()
    const k = Math.min(1, cw / img.width, ch / img.height)
    if (k < 1) imageEl.$scale(k)
    imageEl.$center()
  }

  function selectBox(box: Box) {
    selectionEl?.$change(box.x, box.y, box.width, box.height)
  }

  function selectWholeImage() {
    const box = allowedBox()
    if (box) selectBox(box)
  }

  function resetImage() {
    if (!imageEl) return
    imageEl.$resetTransform()
    imageEl.$center('contain')
  }

  function applySuggestion() {
    if (!imageEl || !props.suggestion) return
    const { rotation: rot, left, top, width, height } = props.suggestion

    resetImage()
    imageEl.$rotate(`${rot}deg`)
    fitImageToCanvas()

    // Claude measures left/top/width/height as fractions of the image's
    // bounding box AFTER rotating by `rot` (see vision.py's system prompt).
    // imageBox() is exactly that box, as currently drawn on the canvas.
    const box = imageBox()
    if (!box) return
    selectBox({
      x: box.x + left * box.width,
      y: box.y + top * box.height,
      width: width * box.width,
      height: height * box.height,
    })
    setRotation(rot)
  }

  onSettled(() => {
    if (!imgRef) return
    const cropper = new Cropper(imgRef, { template: TEMPLATE })
    canvasEl = cropper.getCropperCanvas()
    imageEl = cropper.getCropperImage()
    selectionEl = cropper.getCropperSelection()

    // keep the selection on the image (1.x's viewMode: 1)
    const onSelectionChange = (event: Event) => {
      const next = (event as CustomEvent<Box>).detail
      const box = allowedBox()
      if (!box) return
      const eps = 0.5
      if (
        next.x < box.x - eps ||
        next.y < box.y - eps ||
        next.x + next.width > box.x + box.width + eps ||
        next.y + next.height > box.y + box.height + eps
      ) {
        event.preventDefault()
      }
    }
    selectionEl?.addEventListener('change', onSelectionChange)

    let cancelled = false
    imageEl
      ?.$ready()
      .then(() => {
        // $ready fires on load; give the image one frame to take its initial
        // "contain" fit before measuring it
        requestAnimationFrame(() => {
          if (cancelled) return
          if (props.suggestion) applySuggestion()
          else selectWholeImage()
        })
      })
      .catch(() => {})

    return () => {
      cancelled = true
      selectionEl?.removeEventListener('change', onSelectionChange)
      cropper.destroy()
    }
  })

  function rotate(deg: number) {
    imageEl?.$rotate(`${deg}deg`)
    setRotation(currentRotation())
  }

  function rotateTo(deg: number) {
    if (!imageEl) return
    imageEl.$rotate(`${deg - currentRotation()}deg`)
    setRotation(deg)
  }

  function reset() {
    resetImage()
    // let the transform apply before measuring the new image box
    requestAnimationFrame(selectWholeImage)
    setRotation(0)
  }

  async function apply() {
    if (!imageEl || !selectionEl) return
    // export at the image's native resolution, not the on-screen size: the
    // displayed image is scaled by |(a, b)| of its transform matrix
    const [a, b] = imageEl.$getTransform()
    const displayScale = Math.hypot(a, b) || 1
    const canvas = await selectionEl.$toCanvas({
      width: selectionEl.width / displayScale,
      height: selectionEl.height / displayScale,
      beforeDraw: (context, target) => {
        context.imageSmoothingQuality = 'high'
        // a selection over empty canvas would otherwise turn black in the JPEG
        context.fillStyle = '#fff'
        context.fillRect(0, 0, target.width, target.height)
      },
    })
    canvas.toBlob(
      (blob) => {
        if (blob) props.onApply(blob)
      },
      'image/jpeg',
      0.92,
    )
  }

  return (
    <div class="modal-overlay" onClick={props.onCancel}>
      <div class="modal-content" onClick={(e) => e.stopPropagation()}>
        {props.suggestion && (
          <p class="crop-hint">Pre-filled with Claude's suggested crop — adjust as needed.</p>
        )}
        <div class="cropper-viewport">
          <img ref={imgRef} src={props.imageUrl} crossorigin="anonymous" />
        </div>
        <div class="cropper-rotate-row">
          <button type="button" onClick={() => rotate(-90)}>
            ↺ Rotate left
          </button>
          <input
            type="range"
            min="-180"
            max="180"
            step="0.1"
            value={rotation()}
            onInput={(e) => rotateTo(Number(e.currentTarget.value))}
            class="cropper-rotate-slider"
          />
          <input
            type="number"
            min="-180"
            max="180"
            step="0.1"
            value={rotation().toFixed(1)}
            onInput={(e) => rotateTo(Number(e.currentTarget.value) || 0)}
            class="cropper-rotate-degrees"
          />
          <span class="cropper-rotate-unit">&deg;</span>
          <button type="button" onClick={() => rotate(90)}>
            ↻ Rotate right
          </button>
        </div>
        <div class="cropper-toolbar">
          {props.suggestion && (
            <button type="button" onClick={applySuggestion}>
              Use suggestion
            </button>
          )}
          <button type="button" onClick={reset}>
            Reset
          </button>
          <div class="cropper-toolbar-spacer" />
          <button type="button" class="secondary" onClick={props.onCancel}>
            Cancel
          </button>
          <button type="button" class="primary" onClick={apply}>
            Apply crop
          </button>
        </div>
      </div>
    </div>
  )
}
