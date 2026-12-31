// Synthesized WebAudio sound: sliding rumble and stone clicks.
// No audio files, and nothing plays before the first user gesture.

let context = null;
let slideGain = null;
let slideSource = null;

export function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  }
  try {
    context = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    context = null;
  }
  return context;
}

function noiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i += 1) {
    // Pinkish noise: low-passed white noise sounds like ice rumble.
    const white = Math.random() * 2 - 1;
    last = last * 0.82 + white * 0.18;
    data[i] = last * 2.4;
  }
  return buffer;
}

// Call every frame with the delivered stone's speed (0 = silent).
export function setSlideSound(speed, sweeping) {
  if (!context) return;
  if (speed > 12 && !slideSource) {
    slideSource = context.createBufferSource();
    slideSource.buffer = noiseBuffer(context);
    slideSource.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    slideGain = context.createGain();
    slideGain.gain.value = 0;
    slideSource.connect(filter).connect(slideGain).connect(context.destination);
    slideSource.start();
  }
  if (slideGain) {
    const target = speed > 12 ? Math.min(0.16, speed / 2400) * (sweeping ? 1.5 : 1) : 0;
    slideGain.gain.setTargetAtTime(target, context.currentTime, 0.08);
    if (speed <= 12 && slideSource) {
      const source = slideSource;
      slideSource = null;
      slideGain = null;
      setTimeout(() => { try { source.stop(); } catch { /* already stopped */ } }, 350);
    }
  }
}

// Short granite "clack" for stone collisions; strength scales volume.
export function playStoneClick(strength) {
  if (!context) return;
  const now = context.currentTime;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(2100 + Math.random() * 500, now);
  osc.frequency.exponentialRampToValueAtTime(900, now + 0.07);
  gain.gain.setValueAtTime(Math.min(0.35, 0.05 + strength / 500), now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
  osc.connect(gain).connect(context.destination);
  osc.start(now);
  osc.stop(now + 0.12);
}
