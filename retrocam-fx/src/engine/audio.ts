/**
 * One AudioContext graph for the lifetime of the <video> element:
 *   video -> MediaElementSource -> monitorGain -> speakers   (mute / volume live here)
 *                              \-> MediaStreamDestination    (always full level, used by the exporter)
 * Because the element is routed through Web Audio we never touch video.muted /
 * video.volume, so muting the preview can't silence the export.
 */
export class AudioRig {
  readonly ctx: AudioContext
  readonly dest: MediaStreamAudioDestinationNode
  private monitor: GainNode

  constructor(video: HTMLVideoElement) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new AC()
    const src = this.ctx.createMediaElementSource(video)
    this.monitor = this.ctx.createGain()
    this.dest = this.ctx.createMediaStreamDestination()
    src.connect(this.monitor).connect(this.ctx.destination)
    src.connect(this.dest)
  }

  resume() {
    if (this.ctx.state !== 'running') void this.ctx.resume()
  }

  setMonitor(level: number) {
    this.monitor.gain.value = level
  }
}
