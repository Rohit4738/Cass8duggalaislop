import { ASSETS } from './config.js?v=4';

// Uncanny 3D spatial voice engine using all 15 normalized voice clips (11 Shorts cuts + 4 old clips)
// with variable liminal looping modes (micro-stutter loops, slow-dragged tails, detuned echo repeats,
// subtle tape-warble LFO, wall-occlusion low-pass muffling) + procedural movement foley.
// Zero background music or song.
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
    this.currentCloseness = 0;
    this.warblePhase = 0;
  }

  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 1.0;
      this.masterGain.connect(this.ctx.destination);

      // Voice chain: Source -> Occlusion Lowpass -> (dry + eerie hallway reverb) -> HRTF 3D Panner -> VoiceBus
      this.voiceBus = this.ctx.createGain();
      this.voiceBus.gain.value = this.voiceVolume;
      this.voiceBus.connect(this.masterGain);

      this.panner = this.ctx.createPanner();
      this.panner.panningModel = 'HRTF';
      this.panner.distanceModel = 'inverse';
      this.panner.refDistance = 4.4;
      this.panner.maxDistance = 72;
      this.panner.rolloffFactor = 1.22;
      this.panner.coneInnerAngle = 360;
      this.panner.connect(this.voiceBus);

      this.occlusionFilter = this.ctx.createBiquadFilter();
      this.occlusionFilter.type = 'lowpass';
      this.occlusionFilter.frequency.value = 14000;
      this.occlusionFilter.Q.value = 0.8;
      this.occlusionFilter.connect(this.panner);

      // Slightly darker, eerier hallway impulse response
      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this._createHallwayIR(1.65, 2.5);
      this.reverbSend = this.ctx.createGain();
      this.reverbSend.gain.value = 0.2;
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
        // Slight early-reflection shimmer for haunted hotel/corridor feel
        const slap = i > rate * 0.085 && i < rate * 0.11 ? 0.28 : 0;
        data[i] = (Math.random() * 2 - 1) * (Math.pow(1 - t, decay) * 0.44 + slap);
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
        const url = './' + filename.split('/').map(encodeURIComponent).join('/');
        const res = await fetch(url);
        if (!res.ok) continue;
        const ab = await res.arrayBuffer();
        if (ab.byteLength < 64) continue;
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
    this.warblePhase = 0;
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

    const closeness = Math.max(0, Math.min(1, 1 - chaser.distanceToPlayer / 34));
    this.currentCloseness = closeness;

    // Wall-occlusion low-pass muffling & haunting hallway reverb scaling
    const targetCutoff = chaser.hasLOS ? 14200 : 680 + closeness * 240;
    this.occlusionFilter.frequency.setTargetAtTime(targetCutoff, now, 0.08);
    const distNorm = Math.min(1, chaser.distanceToPlayer / 32);
    const targetWet = chaser.hasLOS ? 0.14 + distNorm * 0.18 : 0.28 + distNorm * 0.14;
    this.reverbSend.gain.setTargetAtTime(targetWet, now, 0.1);

    if (!isPlaying || !this.voiceEnabled || this.buffers.length === 0) return;

    if (now >= this.nextVoiceAt) {
      this._playUncannyLoopEvent(chaser.distanceToPlayer, difficulty.voiceVolume);
    }
  }

  _playUncannyLoopEvent(distance, diffGain) {
    if (!this.ctx || this.buffers.length === 0) return;
    const now = this.ctx.currentTime;
    const closeness = Math.max(0, Math.min(1, 1 - distance / 34));

    // Pick clip: 26% chance to eerily repeat the exact same clip back-to-back!
    let idx = 0;
    if (this.lastClipIndex >= 0 && Math.random() < 0.26) {
      idx = this.lastClipIndex;
    } else if (this.buffers.length > 1) {
      do {
        idx = Math.floor(Math.random() * this.buffers.length);
      } while (idx === this.lastClipIndex);
    }
    this.lastClipIndex = idx;
    const buf = this.buffers[idx];

    // Choose one of 4 uncanny looping styles organically:
    //   0..0.38 -> eerie slightly-warbled single line
    //   0.38..0.64 -> stutter micro-loop (repeats clip/slice 2-3x with pitch drop!)
    //   0.64..0.84 -> slow-dragged corridor line (0.78x-0.86x into reverb)
    //   0.84..1.00 -> call-and-response echo loop (repeats once slightly detuned & muffled)
    const modeRoll = Math.random();
    const baseGain = (0.82 + Math.random() * 0.2) * diffGain;
    let totalDuration = buf.duration;

    if (modeRoll < 0.38) {
      // Subtle pitch wobble single line
      const rate = 0.91 + Math.random() * 0.14;
      this._triggerClip(buf, now, rate, baseGain, {
        warbleCents: 12 + closeness * 16,
      });
      totalDuration = buf.duration / rate;
    } else if (modeRoll < 0.64) {
      // Uncanny stutter micro-loop (2 or 3 uneven repeats stepping slightly down in pitch)
      const reps = Math.random() < 0.55 ? 2 : 3;
      const sliceDur = buf.duration > 0.72 ? buf.duration * (0.48 + Math.random() * 0.22) : buf.duration;
      let rate = 0.96 + Math.random() * 0.08;
      let cursor = now;
      for (let i = 0; i < reps; i++) {
        const g = baseGain * Math.pow(0.76, i);
        this._triggerClip(buf, cursor, rate, g, {
          duration: sliceDur,
          warbleCents: 10 + i * 8,
          cutoff: i === 0 ? 0 : 2800 - i * 650,
        });
        const gap = (0.04 + Math.random() * 0.08) * (1 - closeness * 0.25);
        cursor += sliceDur / rate + gap;
        rate *= 0.93 + Math.random() * 0.03; // eerie subtle tape slowdown per loop
      }
      totalDuration = cursor - now;
    } else if (modeRoll < 0.84) {
      // Slow-dragged liminal voice floating through the hallway
      const rate = 0.76 + Math.random() * 0.1;
      this._triggerClip(buf, now, rate, baseGain * 0.96, {
        warbleCents: 18 + closeness * 14,
        cutoff: 4200,
      });
      totalDuration = buf.duration / rate;
    } else {
      // Back-to-back detuned echo loop
      const rate1 = 0.96 + Math.random() * 0.08;
      this._triggerClip(buf, now, rate1, baseGain, { warbleCents: 10 });
      const echoDelay = 0.16 + Math.random() * 0.16;
      const rate2 = rate1 * (Math.random() < 0.65 ? 0.91 : 1.07);
      this._triggerClip(buf, now + echoDelay, rate2, baseGain * 0.42, {
        warbleCents: 20,
        cutoff: 2200,
      });
      totalDuration = Math.max(buf.duration / rate1, echoDelay + buf.duration / rate2);
    }

    // Irregular uncanny pause between loop events (uneven rhythm prevents predictability)
    const minGap = 0.95 - closeness * 0.56; // 0.95s far -> 0.39s close
    const maxGap = 2.25 - closeness * 1.25; // 2.25s far -> 1.00s close
    const pause = minGap + Math.random() * (maxGap - minGap);
    // Occasional slightly longer dead-air pause for dread (12% when far)
    const dreadHold = closeness < 0.5 && Math.random() < 0.12 ? 0.9 : 0;
    this.nextVoiceAt = now + totalDuration + pause + dreadHold;
  }

  _triggerClip(buffer, startTime, rate, gainVal, opts = {}) {
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.setValueAtTime(rate, startTime);

    // Subtle organic tape-warble detune drift across the utterance
    if (opts.warbleCents) {
      this.warblePhase += 1.3;
      const d0 = Math.sin(this.warblePhase) * opts.warbleCents;
      const d1 = -Math.sin(this.warblePhase + 0.8) * opts.warbleCents;
      src.detune.setValueAtTime(d0, startTime);
      src.detune.linearRampToValueAtTime(d1, startTime + Math.min(buffer.duration / rate, 0.9));
    }

    const g = this.ctx.createGain();
    const dur = opts.duration ? Math.min(opts.duration, buffer.duration) : buffer.duration;
    const playLen = dur / rate;
    g.gain.setValueAtTime(0.001, startTime);
    g.gain.linearRampToValueAtTime(gainVal, startTime + 0.012);
    g.gain.setValueAtTime(gainVal, startTime + Math.max(0.02, playLen - 0.025));
    g.gain.linearRampToValueAtTime(0.001, startTime + playLen);

    let lastNode = g;
    src.connect(g);
    if (opts.cutoff) {
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = opts.cutoff;
      lastNode.connect(f);
      lastNode = f;
    }

    if (opts.bypassSpatial) {
      lastNode.connect(this.voiceBus);
    } else {
      lastNode.connect(this.occlusionFilter);
    }

    this.activeSources.add(src);
    src.onended = () => this.activeSources.delete(src);
    if (opts.duration) {
      src.start(startTime, 0, dur);
    } else {
      src.start(startTime);
    }
  }

  playJumpscare() {
    if (!this.ctx || !this.voiceEnabled) return;
    this.stopChaserVoices();
    const now = this.ctx.currentTime;

    // Punchy slightly-lowered stuttered jumpscare voice right in your face
    if (this.buffers.length > 0) {
      const longest = this.buffers.reduce(
        (a, b) => (b.duration > a.duration ? b : a),
        this.buffers[0]
      );
      this._triggerClip(longest, now, 0.88, 1.05, {
        bypassSpatial: true,
        warbleCents: 24,
      });
      this._triggerClip(longest, now + 0.14, 0.78, 0.45, {
        bypassSpatial: true,
        duration: 0.42,
        cutoff: 1900,
      });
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

  playBonusChime(pitchBoost = 0) {
    if (!this.ctx || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const base = 540 + pitchBoost * 45;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.08);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.055, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playHeartbeat(intensity) {
    if (!this.ctx || this.sfxVolume <= 0.01 || intensity <= 0.05) return;
    const now = this.ctx.currentTime;
    const beat = (offset, freq, amp) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(30, now + offset + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(amp * intensity, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    };
    beat(0, 62, 0.28);
    beat(0.17, 54, 0.2);
  }

  playEventSting() {
    if (!this.ctx || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(52, now + 1.15);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(120, now + 1.15);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 1.25);
  }

  playGlitchMaterialize() {
    if (!this.ctx || !this.noiseBuffer || this.sfxVolume <= 0.01) return;
    const now = this.ctx.currentTime;
    // Short digital static swell + descending eerie chirp pulses
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.14;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1400 - i * 240, t);
      bp.Q.value = 3.2;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.18 + i * 0.03, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.sfxBus);
      src.start(t, Math.random() * 0.2, 0.12);
    }
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(185, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.72);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 520;
    const g2 = this.ctx.createGain();
    g2.gain.setValueAtTime(0.16, now);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    osc.connect(lp);
    lp.connect(g2);
    g2.connect(this.sfxBus);
    osc.start(now);
    osc.stop(now + 0.8);
  }
}
