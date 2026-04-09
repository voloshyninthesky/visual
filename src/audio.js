/**
 * Audio analysis engine — wraps Web Audio API.
 * Provides frequency data, bass/mid/treble levels, and overall energy.
 */
export class AudioEngine {
  constructor(fftSize = 512) {
    this.fftSize = fftSize;
    this.ctx = null;
    this.analyser = null;
    this.source = null;
    this.freqData = null;
    this.timeData = null;
    this.isPlaying = false;
    this.isMic = false;

    // Smoothed analysis values
    this.bass = 0;
    this.mid = 0;
    this.treble = 0;
    this.energy = 0;

    // Smoothing factor (0 = instant, 1 = frozen)
    this.smoothing = 0.7;
  }

  _initContext() {
    if (this.ctx) return;
    this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = this.fftSize;
    this.analyser.smoothingTimeConstant = 0.8;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);
    this.timeData = new Uint8Array(this.analyser.frequencyBinCount);
  }

  async loadFile(file) {
    this._initContext();
    this.stop();

    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);

    this.source = this.ctx.createBufferSource();
    this.source.buffer = audioBuffer;
    this.source.loop = true;
    this.source.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    this.source.start(0);
    this.isPlaying = true;
    this.isMic = false;
  }

  async useMicrophone() {
    this._initContext();
    this.stop();

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.source = this.ctx.createMediaStreamSource(stream);
    this.source.connect(this.analyser);
    // Don't connect to destination — avoid feedback
    this.isPlaying = true;
    this.isMic = true;
    this._micStream = stream;
  }

  stop() {
    if (this.source) {
      try {
        if (!this.isMic) this.source.stop();
        this.source.disconnect();
      } catch (_) { /* already stopped */ }
      this.source = null;
    }
    if (this._micStream) {
      this._micStream.getTracks().forEach(t => t.stop());
      this._micStream = null;
    }
    this.isPlaying = false;
  }

  /**
   * Call once per frame. Updates internal analysis values.
   */
  update() {
    if (!this.analyser || !this.isPlaying) return;

    this.analyser.getByteFrequencyData(this.freqData);
    this.analyser.getByteTimeDomainData(this.timeData);

    const bins = this.freqData.length;
    const bassEnd = Math.floor(bins * 0.15);
    const midEnd = Math.floor(bins * 0.5);

    let bassSum = 0, midSum = 0, trebleSum = 0, totalSum = 0;

    for (let i = 0; i < bins; i++) {
      const v = this.freqData[i] / 255;
      totalSum += v;
      if (i < bassEnd) bassSum += v;
      else if (i < midEnd) midSum += v;
      else trebleSum += v;
    }

    const rawBass = bassSum / bassEnd;
    const rawMid = midSum / (midEnd - bassEnd);
    const rawTreble = trebleSum / (bins - midEnd);
    const rawEnergy = totalSum / bins;

    const s = this.smoothing;
    this.bass = this.bass * s + rawBass * (1 - s);
    this.mid = this.mid * s + rawMid * (1 - s);
    this.treble = this.treble * s + rawTreble * (1 - s);
    this.energy = this.energy * s + rawEnergy * (1 - s);
  }

  /**
   * Returns the raw frequency data array (0-255 per bin).
   */
  getFrequencyData() {
    return this.freqData;
  }

  /**
   * Returns the time-domain (waveform) data array (0-255, 128 = center).
   */
  getTimeDomainData() {
    return this.timeData;
  }

  /**
   * Returns a normalized frequency value at a specific index [0, 1].
   */
  getFreqAt(index) {
    if (!this.freqData) return 0;
    return (this.freqData[index] || 0) / 255;
  }
}
