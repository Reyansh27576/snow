/**
 * Procedural Web Audio API Sound Synthesizer
 * Provides cozy, warm analog-style synth audio, dynamic engine humming,
 * snow-plowing swooshes, ascending combo bells, and soothing ambient chord drones.
 * Zero external audio files.
 */

class SynthAudioManager {
  private ctx: AudioContext | null = null;
  private isMuted: boolean = false;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  // Engine hum node
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Snow plow swoosh node
  private snowNoiseNode: AudioBufferSourceNode | null = null;
  private snowNoiseFilter: BiquadFilterNode | null = null;
  private snowGain: GainNode | null = null;

  // Wind audio node
  private windNoiseNode: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  // Ambient chord timer
  private ambientTimer: number | null = null;
  private chordIndex = 0;
  private isMusicPlaying = false;

  constructor() {
    // Read mute preference
    try {
      this.isMuted = localStorage.getItem('frostbite_muted') === 'true';
    } catch {
      this.isMuted = false;
    }
  }

  public init() {
    if (this.ctx) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();

      // Master output
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.8, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      // Music bus
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.setValueAtTime(0.35, this.ctx.currentTime);
      this.musicGain.connect(this.masterGain);

      // SFX bus
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.setValueAtTime(0.7, this.ctx.currentTime);
      this.sfxGain.connect(this.masterGain);

      this.initEngineSynth();
      this.initSnowNoise();
      this.initWindSynth();
      this.startAmbientMusic();
    } catch (e) {
      console.warn('Web Audio initialization error:', e);
    }
  }

  public resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  public toggleMute(): boolean {
    this.isMuted = !this.isMuted;
    try {
      localStorage.setItem('frostbite_muted', String(this.isMuted));
    } catch {
      // ignore
    }

    if (this.masterGain && this.ctx) {
      const target = this.isMuted ? 0 : 0.8;
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
    }
    return this.isMuted;
  }

  public getMuted(): boolean {
    return this.isMuted;
  }

  /* -------------------------------------------------------------
   * ENGINE CONTINUOUS SOUND
   * ------------------------------------------------------------- */
  private initEngineSynth() {
    if (!this.ctx || !this.sfxGain) return;

    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.setValueAtTime(0, this.ctx.currentTime);

    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.setValueAtTime(140, this.ctx.currentTime);
    this.engineFilter.Q.setValueAtTime(2.0, this.ctx.currentTime);

    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'triangle';
    this.engineOsc.frequency.setValueAtTime(45, this.ctx.currentTime);

    this.engineSubOsc = this.ctx.createOscillator();
    this.engineSubOsc.type = 'sawtooth';
    this.engineSubOsc.frequency.setValueAtTime(22.5, this.ctx.currentTime);

    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.35, this.ctx.currentTime);
    this.engineSubOsc.connect(subGain);
    subGain.connect(this.engineFilter);

    this.engineOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc.start();
    this.engineSubOsc.start();
  }

  public updateEngine(speedNormalized: number, isPlowing: boolean, isBoosting: boolean) {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.engineFilter || !this.engineSubOsc) return;

    const t = this.ctx.currentTime;
    const baseFreq = 40 + speedNormalized * 75 + (isBoosting ? 45 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, t, 0.08);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, t, 0.08);

    const filterFreq = 120 + speedNormalized * 280 + (isPlowing ? 100 : 0) + (isBoosting ? 260 : 0);
    this.engineFilter.frequency.setTargetAtTime(filterFreq, t, 0.08);

    const targetGain = 0.05 + speedNormalized * 0.22 + (isBoosting ? 0.12 : 0);
    this.engineGain.gain.setTargetAtTime(targetGain, t, 0.06);
  }

  /* -------------------------------------------------------------
   * SNOW CRUNCH & SWOOSH SOUND
   * ------------------------------------------------------------- */
  private initSnowNoise() {
    if (!this.ctx || !this.sfxGain) return;

    // Create 2-second looped pinkish noise buffer
    const bufferSize = this.ctx.sampleRate * 2;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }

    this.snowNoiseNode = this.ctx.createBufferSource();
    this.snowNoiseNode.buffer = noiseBuffer;
    this.snowNoiseNode.loop = true;

    this.snowNoiseFilter = this.ctx.createBiquadFilter();
    this.snowNoiseFilter.type = 'bandpass';
    this.snowNoiseFilter.frequency.setValueAtTime(650, this.ctx.currentTime);
    this.snowNoiseFilter.Q.setValueAtTime(1.2, this.ctx.currentTime);

    this.snowGain = this.ctx.createGain();
    this.snowGain.gain.setValueAtTime(0, this.ctx.currentTime);

    this.snowNoiseNode.connect(this.snowNoiseFilter);
    this.snowNoiseFilter.connect(this.snowGain);
    this.snowGain.connect(this.sfxGain);

    this.snowNoiseNode.start();
  }

  public updateSnowPlowing(intensity: number) {
    if (!this.ctx || !this.snowGain || !this.snowNoiseFilter) return;
    const t = this.ctx.currentTime;
    const clamped = Math.max(0, Math.min(1, intensity));
    const targetGain = clamped * 0.38;
    this.snowGain.gain.setTargetAtTime(targetGain, t, 0.05);

    const targetFreq = 450 + clamped * 750;
    this.snowNoiseFilter.frequency.setTargetAtTime(targetFreq, t, 0.08);
  }

  /* -------------------------------------------------------------
   * PROCEDURAL WINTER WIND AMBIENCE
   * ------------------------------------------------------------- */
  private initWindSynth() {
    if (!this.ctx || !this.sfxGain) return;

    const bufferSize = this.ctx.sampleRate * 3;
    const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = output[i];
      output[i] *= 1.8;
    }

    this.windNoiseNode = this.ctx.createBufferSource();
    this.windNoiseNode.buffer = noiseBuffer;
    this.windNoiseNode.loop = true;

    this.windFilter = this.ctx.createBiquadFilter();
    this.windFilter.type = 'lowpass';
    this.windFilter.frequency.setValueAtTime(220, this.ctx.currentTime);
    this.windFilter.Q.setValueAtTime(3.0, this.ctx.currentTime);

    this.windGain = this.ctx.createGain();
    this.windGain.gain.setValueAtTime(0.04, this.ctx.currentTime);

    this.windNoiseNode.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.sfxGain);

    this.windNoiseNode.start();
  }

  public updateWind(windSpeed: number) {
    if (!this.ctx || !this.windGain || !this.windFilter) return;
    const t = this.ctx.currentTime;
    const norm = Math.max(0, Math.min(4, windSpeed));
    // Wind gain swells up during blizzards
    const targetGain = 0.03 + (norm / 4) * 0.22;
    this.windGain.gain.setTargetAtTime(targetGain, t, 0.2);

    const targetFreq = 180 + norm * 240;
    this.windFilter.frequency.setTargetAtTime(targetFreq, t, 0.3);
  }

  /* -------------------------------------------------------------
   * ONE-SHOT SOUND EFFECTS
   * ------------------------------------------------------------- */
  // Ascending pentatonic chime when snow combo reaches new levels
  public playComboChime(multiplier: number) {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    // Pentatonic scale in D: D5 (587), E5 (659), F#5 (740), A5 (880), B5 (988), D6 (1175), E6 (1318), F#6 (1480)
    const notes = [587.33, 659.25, 739.99, 880.00, 987.77, 1174.66, 1318.51, 1479.98];
    const noteIdx = Math.min(notes.length - 1, Math.max(0, multiplier - 1));
    const freq = notes[noteIdx];

    // Bell-like FM pair
    const osc = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modGain = this.ctx.createGain();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);

    mod.type = 'sine';
    mod.frequency.setValueAtTime(freq * 2.005, t); // harmonic ratio with shimmer

    modGain.gain.setValueAtTime(freq * 1.5, t);
    modGain.gain.exponentialRampToValueAtTime(1, t + 0.4);

    mod.connect(modGain);
    modGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.25, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    mod.start(t);
    osc.stop(t + 0.6);
    mod.stop(t + 0.6);
  }

  // Found buried gift / golden snowflake chime
  public playGiftCollect() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const arpeggio = [880, 1174, 1480, 1760];

    arpeggio.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t + i * 0.06);

      gain.gain.setValueAtTime(0.18, t + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.35);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.4);
    });
  }

  // Boost trigger whoosh
  public playBoostWhoosh() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(450, t + 0.25);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(250, t);
    filter.frequency.exponentialRampToValueAtTime(2200, t + 0.22);
    filter.Q.setValueAtTime(4.0, t);

    gain.gain.setValueAtTime(0.3, t);
    gain.gain.exponentialRampToValueAtTime(0.01, t + 0.4);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.45);
  }

  // Soft obstacle bump / thud
  public playBump() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(95, t);
    osc.frequency.exponentialRampToValueAtTime(30, t + 0.12);

    gain.gain.setValueAtTime(0.35, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);

    osc.connect(gain);
    gain.connect(this.sfxGain);

    osc.start(t);
    osc.stop(t + 0.18);
  }

  // Upgrade purchased cash register sparkle
  public playPurchase() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(987, t);
    osc1.frequency.setValueAtTime(1318, t + 0.08);

    osc2.frequency.setValueAtTime(1318, t);
    osc2.frequency.setValueAtTime(1760, t + 0.08);

    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.sfxGain);

    osc1.start(t);
    osc2.start(t);
    osc1.stop(t + 0.4);
    osc2.stop(t + 0.4);
  }

  // Level complete fanfare
  public playVictory() {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const melody = [
      { note: 587.33, start: 0, dur: 0.18 }, // D5
      { note: 739.99, start: 0.18, dur: 0.18 }, // F#5
      { note: 880.00, start: 0.36, dur: 0.18 }, // A5
      { note: 1174.66, start: 0.54, dur: 0.6 }, // D6
    ];

    melody.forEach(({ note, start, dur }) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note, t + start);

      gain.gain.setValueAtTime(0.25, t + start);
      gain.gain.exponentialRampToValueAtTime(0.001, t + start + dur);

      osc.connect(gain);
      gain.connect(this.sfxGain!);

      osc.start(t + start);
      osc.stop(t + start + dur + 0.05);
    });
  }

  /* -------------------------------------------------------------
   * COZY AMBIENT WINTER SYNTH CHORDS
   * ------------------------------------------------------------- */
  private startAmbientMusic() {
    if (this.isMusicPlaying || !this.ctx || !this.musicGain) return;
    this.isMusicPlaying = true;

    // Cozy D major / B minor progression chords (Hz frequencies)
    const chords = [
      [146.83, 220.00, 277.18, 369.99, 440.00], // Dmaj7 / D9 (D3, A3, C#4, F#4, A4)
      [123.47, 185.00, 246.94, 293.66, 369.99], // Bm7 (B2, F#3, B3, D4, F#4)
      [98.00, 196.00, 246.94, 293.66, 369.99],  // Gmaj7 (G2, G3, B3, D4, F#4)
      [110.00, 164.81, 220.00, 293.66, 329.63], // A7sus4 / Asus (A2, E3, A3, D4, E4)
    ];

    const playNextChord = () => {
      if (!this.ctx || !this.musicGain) return;
      const t = this.ctx.currentTime;
      const chord = chords[this.chordIndex % chords.length];
      this.chordIndex++;

      const chordDuration = 4.2;

      chord.forEach((freq, idx) => {
        const osc = this.ctx!.createOscillator();
        const filter = this.ctx!.createBiquadFilter();
        const gain = this.ctx!.createGain();

        osc.type = idx === 0 ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, t);

        // Gentle subtle vibrato
        const vibrato = this.ctx!.createOscillator();
        const vibGain = this.ctx!.createGain();
        vibrato.frequency.setValueAtTime(3.8, t);
        vibGain.gain.setValueAtTime(1.2, t);
        vibrato.connect(osc.frequency);
        vibrato.start(t);
        vibrato.stop(t + chordDuration);

        // Warm cozy lowpass filter
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(380, t);
        filter.frequency.linearRampToValueAtTime(750, t + 1.8);
        filter.frequency.linearRampToValueAtTime(340, t + chordDuration);

        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.linearRampToValueAtTime(0.08 / chord.length, t + 1.2);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + chordDuration);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.musicGain!);

        osc.start(t);
        osc.stop(t + chordDuration);
      });

      this.ambientTimer = window.setTimeout(playNextChord, (chordDuration - 0.4) * 1000);
    };

    playNextChord();
  }

  public stop() {
    if (this.ambientTimer) {
      clearTimeout(this.ambientTimer);
      this.ambientTimer = null;
    }
    this.isMusicPlaying = false;
  }
}

export const synthAudio = new SynthAudioManager();
