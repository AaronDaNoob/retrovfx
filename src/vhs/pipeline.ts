import { stackFor, type VhsRef } from './catalog'
import { pagePlan } from './app/src/engine/drive'
import { buildStack, type Built } from './app/src/engine/effects'
import { inputs, livePictures, type Pictures } from './app/src/engine/frame'
import { footageKey } from './app/src/engine/shape'
import { keepSources, loadPhoto } from './app/src/engine/sources'
import { NO_FLOAT, getStage, givePhoto } from './app/src/engine/stage'
import { offline as reelOffline } from './app/src/reel/offline'
import { exportSize } from './app/src/stack'
import type { FootageDef, Layer, Offline } from './app/src/types'

const FPS = 30
/** Long side of the filtered picture. Higher is sharper and slower. */
const LONG_SIDE = 1280

type Canvas = HTMLCanvasElement | OffscreenCanvas

const copyInto = (to: HTMLCanvasElement, from: CanvasImageSource, w: number, h: number) => {
  if (to.width !== w || to.height !== h) {
    to.width = w
    to.height = h
  }
  to.getContext('2d')!.drawImage(from, 0, 0, w, h)
  return to
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e))

/**
 * Runs the VHS filters on the editor's video: shader filters first (WebGL, immediate), then
 * browser filters (SVG rasterised by the browser, asynchronous: the newest finished frame is shown).
 */
export class VhsPipeline {
  private footage: FootageDef | null = null
  private builtKey = ''
  private built: Built | null = null
  private photos = new Map<string, HTMLImageElement | 'loading'>()
  private current = document.createElement('canvas')
  private previous = document.createElement('canvas')
  private copiedAt = -1
  private engineOut: Canvas | null = null
  private engineStamp = ''

  private reelKey = ''
  private reel: Promise<Offline> | null = null
  private reelBusy = false
  private reelDone = ''
  private reelOut = document.createElement('canvas')
  private reelInput = document.createElement('canvas')
  private seeker: HTMLVideoElement | null = null
  private seekCanvas = document.createElement('canvas')

  /** The last problem, as a sentence for the person using the editor. */
  error: string | null = null

  /** The filtered picture of the video at `time`, or null to show the video as it is. */
  render(video: HTMLVideoElement, time: number, refs: VhsRef[], stackStart: number): TexImageSource | null {
    if (!refs.length) {
      if (this.footage) keepSources(new Set(), false)
      return null
    }
    const footage = this.footageOf(video)
    const { engine, reel, notes } = stackFor(refs)
    this.error = notes[0] ?? null
    this.remember(video)
    let picture: TexImageSource = video
    try {
      if (engine.length) picture = (this.renderEngine(engine, footage, video, time - stackStart) ?? video) as TexImageSource
      if (reel.length) picture = this.renderReel(reel, footage, picture, time, engine.length > 0, JSON.stringify(refs)) ?? picture
    } catch (e) {
      this.error = message(e)
    }
    return picture
  }

  dispose() {
    keepSources(new Set(), false)
    void this.reel?.then((r) => r.dispose()).catch(() => undefined)
    this.reel = null
    this.reelKey = ''
    this.seeker?.removeAttribute('src')
    this.seeker = null
    this.footage = null
  }

  private footageOf(video: HTMLVideoElement): FootageDef {
    const url = video.currentSrc
    if (this.footage?.upload?.url === url) return this.footage
    this.copiedAt = -1
    this.builtKey = ''
    this.reelKey = ''
    this.engineOut = null
    this.footage = {
      id: 'upload',
      label: 'Your video',
      kind: 'upload',
      clip: '',
      fps: FPS,
      aspect: video.videoWidth / video.videoHeight,
      upload: {
        // neither renderer reads the file itself here, only the URL and the measurements
        file: new File([], 'video'),
        url,
        width: video.videoWidth,
        height: video.videoHeight,
        duration: isFinite(video.duration) ? video.duration : 60,
        audio: true,
      },
    }
    return this.footage
  }

  /** Keep this video frame and the one before it: some instruments need both. */
  private remember(video: HTMLVideoElement) {
    if (video.currentTime === this.copiedAt) return
    const w = video.videoWidth
    const h = video.videoHeight
    const first = this.copiedAt < 0
    const next = this.previous
    this.previous = this.current
    this.current = copyInto(next, video, w, h)
    if (first) copyInto(this.previous, video, w, h)
    this.copiedAt = video.currentTime
  }

  private renderEngine(layers: Layer[], footage: FootageDef, video: HTMLVideoElement, local: number): Canvas | null {
    const key = footage.upload!.url + JSON.stringify(layers.map((l) => [l.effect.id, l.params]))
    if (key !== this.builtKey) {
      this.built = buildStack(layers, footage)
      this.builtKey = key
    }
    const built = this.built!
    const long = Math.max(320, Math.min(LONG_SIDE, Math.max(video.videoWidth, video.videoHeight)))
    const { width, height } = exportSize(long, built.aspect ?? footage.aspect)
    const stage = getStage(width, height)
    if (built.float && !stage.float) throw new Error(NO_FLOAT)

    // transitions cut to footage of their own
    const main = footageKey(footage)
    const wanted = new Set(built.uses.map(footageKey).filter((k) => k !== main))
    keepSources(wanted, !video.paused)
    const pictures: Pictures = {
      frame: (f, i) => (footageKey(f) === main ? this.current : livePictures.frame(f, i)),
      before: (f, i) => (footageKey(f) === main ? this.previous : livePictures.before(f, i)),
      started: (f) => footageKey(f) === main || livePictures.started(f),
    }

    const frame = Math.max(0, Math.floor(local * FPS + 1e-3))
    // nothing changed since the last drawing (paused): do not draw it again
    const stamp = `${key}|${frame}|${video.currentTime}|${stage.made}`
    if (stamp === this.engineStamp) return this.engineOut
    const input = inputs(
      pagePlan(built, frame, width, height),
      (name) => {
        if (stage.photos.has(name)) return true
        const img = this.photos.get(name)
        if (img instanceof HTMLImageElement) {
          givePhoto(stage, name, img)
          return true
        }
        if (!img) {
          this.photos.set(name, 'loading')
          loadPhoto(name).then(
            (loaded) => this.photos.set(name, loaded),
            (e) => {
              this.error = message(e)
              this.photos.delete(name)
            },
          )
        }
        return false
      },
      pictures,
    )
    // something the frame needs is still loading: keep the last drawing
    if ('wait' in input) return this.engineOut
    stage.engine.render(input)
    this.engineOut = stage.canvas
    this.engineStamp = stamp
    return stage.canvas
  }

  private renderReel(layers: Layer[], footage: FootageDef, picture: TexImageSource, time: number, under: boolean, refsKey: string) {
    const src = picture as HTMLVideoElement & HTMLCanvasElement
    const w = src.videoWidth || src.width
    const h = src.videoHeight || src.height
    const scale = Math.min(1, LONG_SIDE / Math.max(w, h))
    const width = Math.round((w * scale) / 2) * 2
    const height = Math.round((h * scale) / 2) * 2
    const key = `${footage.upload!.url}|${refsKey}|${width}x${height}|${under}`
    if (key !== this.reelKey) {
      // wait for a frame in progress before replacing the renderer it uses
      if (this.reelBusy) return this.reelDone ? this.reelOut : null
      void this.reel?.then((r) => r.dispose()).catch(() => undefined)
      this.reelKey = key
      this.reelDone = ''
      this.reel = reelOffline({
        layers,
        footage,
        width,
        height,
        frames: Math.ceil(footage.upload!.duration * FPS),
        from: 0,
        under,
        footageAt: (s) => this.footageAt(footage.upload!.url, s),
      })
    }
    const i = Math.max(0, Math.floor(time * FPS + 1e-3))
    const stamp = `${key}#${i}`
    if (!this.reelBusy && stamp !== this.reelDone) {
      this.reelBusy = true
      const input = copyInto(this.reelInput, src, w, h)
      this.reel!.then((r) => r.frame(i, input, null))
        .then((out) => {
          copyInto(this.reelOut, out, out.width, out.height)
          this.reelDone = stamp
        })
        .catch((e) => {
          if (e?.name !== 'AbortError') this.error = message(e)
          // do not ask for the same failing frame again
          this.reelDone = stamp
        })
        .finally(() => {
          this.reelBusy = false
        })
    }
    return this.reelDone.startsWith(`${key}#`) ? this.reelOut : null
  }

  private async footageAt(url: string, seconds: number): Promise<HTMLCanvasElement> {
    if (!this.seeker || this.seeker.src !== url) {
      const v = document.createElement('video')
      v.muted = true
      v.preload = 'auto'
      v.src = url
      await new Promise<void>((ok, no) => {
        v.onloadeddata = () => ok()
        v.onerror = () => no(new Error('The video could not be read a second time.'))
      })
      this.seeker = v
    }
    const v = this.seeker
    const to = Math.max(0, Math.min(seconds, v.duration || seconds))
    if (Math.abs(v.currentTime - to) > 1e-3) {
      await new Promise<void>((ok) => {
        v.onseeked = () => ok()
        v.currentTime = to
      })
    }
    return copyInto(this.seekCanvas, v, v.videoWidth, v.videoHeight)
  }
}
