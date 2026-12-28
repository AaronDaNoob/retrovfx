/**
 * One AudioContext graph for the lifetime of the <video> element:
 *   video -> MediaElementSource -> clipGain -> monitorGain -> speakers (mute / volume)
 *                                          \-> MediaStreamDestination (export keeps audio)
 */
export class AudioRig {
  readonly ctx: AudioContext
  readonly dest: MediaStreamAudioDestinationNode
  private clip: GainNode
  private monitor: GainNode

  constructor(video: HTMLVideoElement) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    this.ctx = new AC()
    const src = this.ctx.createMediaElementSource(video)
    this.clip = this.ctx.createGain()
    this.monitor = this.ctx.createGain()
    this.dest = this.ctx.createMediaStreamDestination()
    src.connect(this.clip)
    this.clip.connect(this.monitor).connect(this.ctx.destination)
    this.clip.connect(this.dest)
  }

  resume() {
    if (this.ctx.state !== 'running') void this.ctx.resume()
  }

  setMonitor(level: number) {
    this.monitor.gain.value = Math.max(0, Math.min(2, level))
  }

  setClipGain(level: number) {
    this.clip.gain.value = Math.max(0, Math.min(2, level))
  }
}
