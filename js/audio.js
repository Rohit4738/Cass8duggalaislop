import { ASSETS } from './config.js';

// Uncanny 3D spatial voice engine (using ONLY the repo's Screenrecording_*.mp3 clips)
// + subtle procedural movement foley. Zero background song or music.
export class GameAudio {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.voiceBus = null;
    this.sfxBus = null;
    this.panner = null;
    this.occlusionFilter = null;
    this.reverbSend = null;
    this.reverb = null;
    this.buffers = [];
    this.loaded = false;
    this.loading = false;

    this.nextVoiceAt = 0;
    this.lastClipIndex = -1;
    this.activeSources = new Set();
    this.noiseBuffer = null;
    this.voiceEnabled = true;
    this.voiceVolume = 0.95;
    this.sfxVolume = 0.55;
  }

  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;
      this.masterGain.connect(this.ctx.destination);

      // Voice chain: Source -> Occlusion Lowpass -> HRTF 3D Panner -> (dry + subtle hallway reverb) -> VoiceBus
      this.voiceBus = this.ctx.createGain();
      this.voiceBus.gain.value = this.voiceVolume;
      this.voiceBus.connect(this.masterGain);

      this.panner = this.ctx.createPanner();
      this.panner.panningModel = 'HRTF';
      this.panner.distanceModel = 'inverse';
      this.panner.refDistance = 4.2;
      this.panner.maxDistance = 68;
      this.panner.rolloffFactor = 1.25;
      this.panner.coneInnerAngle = 360;
      this.panner.connect(this.voiceBus);

      this.occlusionFilter = this.ctx.createBiquadFilter();
      this.occlusionFilter.type = 'lowpass';
      this.occlusionFilter.frequency.value = 14000;
      this.occlusionFilter.Q.value = 0.7;
      this.occlusionFilter.connect(this.panner);

      // Lightweight procedural hallway impulse response (restrained, eerie space)
      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this._createHallwayIR(1.25, 2.8);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.16;
      this.occlusionFilter.connect(this.reverbSend);
      this.reverbSend.connect(this.reverb);
      this.reverb.connect(this.panner);

      // Subtle movement SFX bus
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.sfxVolume;
      this.sfxBus.connect(this.masterGain);

      this.noiseBuffer = this._createNoiseBuffer(0.6);
    }

    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // Autoplay policy will unlock on next gesture
      }
    }

    if (!this.loaded && !this.loading) {
      this._loadVoiceClips();
    }
  }

  _createHallwayIR(seconds, decay) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const ir = this.ctx.createBuffer(2, len, rate);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const t = i / len;
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, decay) * 0.45;
      }
    }
    return ir;
  }

  _createNoiseBuffer(seconds) {
    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * seconds);
    const buf = this.ctx.createBuffer(1, len, rate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  async _loadVoiceClips() {
    this.loading = true;
    const results = [];
    for (const filename of ASSETS.voiceClips) {
      try {
        const url = './' + encodeURIComponent(filename);
        const res = await fetch(url);
        if (!res.ok) continue;
        const ab = await res.arrayBuffer();
        if (ab.byteLength < 64) continue; // Ignore empty files safely
        const decoded = await this.ctx.decodeAudioData(ab);
        results.push(decoded);
      } catch (err) {
        console.warn('Could not load clip:', filename, err);
      }
    }
    this.buffers = results;
    this.loaded = true;
    this.loading = false;
  }

  setSettings(settings) {
    this.voiceEnabled = settings.soundEnabled;
    this.voiceVolume = settings.soundEnabled ? settings.voiceVolume : 0;
    this.sfxVolume = settings.soundEnabled ? settings.sfxVolume : 0;
    if (this.voiceBus && this.ctx) {
      this.voiceBus.gain.setTargetAtTime(this.voiceVolume, this.ctx.currentTime, 0.04);
    }
    if (this.sfxBus && this.ctx) {
      this.sfxBus.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  stopChaserVoices() {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {}
    }
    this.activeSources.clear();
  }

  resetScheduler() {
    this.stopChaserVoices();
    if (this.ctx) {
      this.nextVoiceAt = this.ctx.currentTime + 0.55;
    }
    this.lastClipIndex = -1;
  }

  updateSpatial(camPose, chaser, difficulty, isPlaying) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Update 3D Listener (player head)
    const fx = -Math.sin(camPose.yaw) * Math.cos(camPose.pitch);
    const fy = Math.sin(camPose.pitch);
    const fz = -Math.cos(camPose.yaw) * Math.cos(camPose.pitch);
    const listener = this.ctx.listener;
    if (listener.positionX) {
      listener.positionX.setTargetAtTime(camPose.x, now, 0.02);
      listener.positionY.setTargetAtTime(camPose.y, now, 0.02);
      listener.positionZ.setTargetAtTime(camPose.z, now, 0.02);
      listener.forwardX.setTargetAtTime(fx, now, 0.02);
      listener.forwardY.setTargetAtTime(fy, now, 0.02);
      listener.forwardZ.setTargetAtTime(fz, now, 0.02);
      listener.upX.setTargetAtTime(0, now, 0.02);
      listener.upY.setTargetAtTime(1, now, 0.02);
      listener.upZ.setTargetAtTime(0, now, 0.02);
    } else if (listener.setPosition) {
      listener.setPosition(camPose.x, camPose.y, camPose.z);
      listener.setOrientation(fx, fy, fz, 0, 1, 0);
    }

    // Update Chaser 3D Emitter Position
    if (this.panner.positionX) {
      this.panner.positionX.setTargetAtTime(chaser.x, now, 0.03);
      this.panner.positionY.setTargetAtTime(chaser.y + 1.65, now, 0.03);
      this.panner.positionZ.setTargetAtTime(chaser.z, now, 0.03);
    } else if (this.panner.setPosition) {
      this.panner.setPosition(chaser.x, chaser.y + 1.65, chaser.z);
    }

    // Wall-occlusion low-pass muffling & subtle hallway reverb scaling
    const targetCutoff = chaser.hasLOS ? 14500 : 720;
    this.occlusionFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    const distNorm = Math.min(1, chaser.distanceToPlayer / 32);
    const targetWet = chaser.hasLOS ? 0.09 + distNorm * 0.14 : 0.2 + distNorm * 0.12;
    this.reverbSend.gain.setTargetAtTime(targetWet, now, 0.1);

    // Restrained uncanny repetition scheduler
    if (!isPlaying || !this.voiceEnabled || this.buffers.length === 0) return;

    if (now >= this.nextVoiceAt) {
      this._playUncannyUtterance(chaser.distanceToPlayer, difficulty.voiceVolume);
    }
  }

  _playUncannyUtterance(distance, diffGain) {
    if (!this.ctx || this.buffers.length === 0) return;
    const now = this.ctx.currentTime;

    // Pick clip: 28% chance to eerily repeat the exact same clip back-to-back!
    let idx = 0;
    if (this.lastClipIndex >= 0 && Math.random() < 0.28) {
      idx = this.lastClipIndex;
    } else if (this.buffers.length > 1) {
      do {
        idx = Math.floor(Math.random() * this.buffers.length);
      } while (idx === this.lastClipIndex);
    }
    this.lastClipIndex = idx;
    const buf = this.buffers[idx];

    // Subtle pitch drift (uncanny, NOT cartoon/demon distortion!)
    let rate = 0.94 + Math.random() * 0.11; // natural range
    const roll = Math.random();
    if (roll < 0.16) rate = 0.84 + Math.random() * 0.07; // slightly dragged low
    else if (roll > 0.88) rate = 1.07 + Math.random() * 0.07; // slightly tight high

    const playGain = (0.78 + Math.random() * 0.24) * diffGain;
    this._triggerClip(buf, now, rate, playGain, false);

    // Occasional faint delayed echo ghost (~18% chance, restrained!)
    if (Math.random() < 0.18) {
      const ghostDelay = 0.18 + Math.random() * 0.12;
      const ghostRate = rate * (0.94 + Math.random() * 0.06);
      this._triggerClip(buf, now + ghostDelay, ghostRate, playGain * 0.28, false);
    }

    // Distance-paced uncanny interval (calmer far away, slightly tighter when close, never spammy)
    const closeness = Math.max(0, Math.min(1, 1 - distance / 34));
    const clipDur = buf.duration / rate;
    const minGap = 1.05 - closeness * 0.56; // 1.05s far -> 0.49s close
    const maxGap = 2.35 - closeness * 1.25; // 2.35s far -> 1.10s close
    const pause = minGap + Math.random() * (maxGap - minGap);
    this.nextVoiceAt = now + clipDur + pause;
  }

  _triggerClip(buffer, startTime, rate, gainVal, bypassSpatial = false) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = rate;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gainVal, startTime);

    src.connect(g);
    if (bypassSpatial) {
      g.connect(this.voiceBus);
    } else {
      g.connect(this.occlusionFilter);
    }

    this.activeSources.add(src);
    src.onended = () => this.activeSources.delete(src);
    src.start(startTime);
  }

  playJumpscare() {
    if (!this.ctx || !this.voiceEnabled) return;
    this.stopChaserVoices();
    const now = this.ctx.currentTime;

    // Punchy slightly-lowered vocal sting right in your face
    if (this.buffers.length > 0) {
      const longest = this.buffers.reduce((a, b) => (b.duration > a.duration ? b : a), this.buffers[0]);
      this._triggerClip(longest, now, 0.91, 1.05, true);
    }

    // Short tense low bass impact thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 260;
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.48);
  }

  // --- Subtle procedural movement foley ---
  playFootstep(speed, isConcrete) {
    if (!this.ctx || !this.noiseBuffer || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = isConcrete ? 520 + Math.random() * 140 : 210 + Math.random() * 65;
    filter.Q.value = isConcrete ? 1.4 : 0.9;

    const g = this.ctx.createGain();
    const vol = Math.min(0.24, 0.06 + speed * 0.012);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isConcrete ? 0.08 : 0.095));

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxBus);
    src.start(now, Math.random() * 0.25, 0.11);
  }

  playLand(impactSpeed, isConcrete) {
    if (!this.ctx || !this.noiseBuffer || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isConcrete ? 480 : 260;

    const g = this.ctx.createGain();
    const vol = Math.min(0.32, 0.08 + impactSpeed * 0.018);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxBus);
    src.start(now, 0, 0.16);
  }

  playJump() {
    if (!this.ctx || !this.noiseBuffer || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(340, now);
    f.frequency.exponentialRampToValueAtTime(760, now + 0.09);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(now, 0, 0.11);
  }

  playSlide() {
    if (!this.ctx || !this.noiseBuffer || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(900, now);
    f.frequency.exponentialRampToValueAtTime(280, now + 0.34);
    f.Q.value = 0.8;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(now, 0, 0.38);
  }

  playBhopTick(chain) {
    if (!this.ctx || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    const base = 360 + Math.min(chain, 20) * 18;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.18, now + 0.05);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playTrimpWhoosh() {
    if (!this.ctx || !this.noiseBuffer || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(420, now);
    f.frequency.exponentialRampToValueAtTime(1400, now + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxBus);
    src.start(now, 0, 0.35);
  }

  playDoorKick(slid) {
    if (!this.ctx || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(slid ? 140 : 115, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(slid ? 0.35 : 0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playFlashlightClick(on) {
    if (!this.ctx || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(on ? 1280 : 940, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.035);
  }
}
