// Sound: tiny procedural WebAudio blips, generated at play time so no asset files
// and no network are needed. Every sound is one oscillator + gain envelope. The
// context is created lazily on the first user gesture (browser autoplay rules).

let ctx = null;
let muted = false;

function ensure() {
  if (muted) return null;
  if (!ctx) {
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      muted = true;
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function blip(freq, duration, type, gainPeak, slideTo) {
  const audio = ensure();
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audio.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), audio.currentTime + duration);
  gain.gain.setValueAtTime(gainPeak, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + duration);
}

export const sfx = {
  /** Soft wood knock when a spot is chosen. */
  select: () => blip(320, 0.08, 'triangle', 0.12),
  /** Rising whoosh on a cast. */
  cast: () => blip(180, 0.35, 'sawtooth', 0.08, 620),
  /** Plop when the bobber hits the water. */
  splash: () => blip(420, 0.25, 'sine', 0.2, 90),
  /** Timid tick of a nibble. */
  nibble: () => blip(700, 0.06, 'square', 0.07),
  /** A swirl: the fish circles the bait, a soft low breath under the float. */
  swirl: () => blip(290, 0.2, 'sine', 0.1, 200),
  /** The line singing near its limit: a thin rising whine. */
  sing: () => blip(1350, 0.22, 'sine', 0.08, 1620),
  /** Strong double-thump of a real bite. */
  bite: () => { blip(240, 0.12, 'square', 0.22); setTimeout(() => blip(190, 0.16, 'square', 0.24), 90); },
  /** The Gilded Koi shows itself: a bright little shimmer. */
  koiRise: () => { blip(880, 0.1, 'triangle', 0.14); setTimeout(() => blip(1175, 0.12, 'triangle', 0.14), 90); setTimeout(() => blip(1568, 0.22, 'triangle', 0.14), 180); },
  /** The Gilded Koi is hooked: a deep warm gong. */
  koiHook: () => blip(220, 0.42, 'triangle', 0.22, 110),
  /** The sky turns mid-day: a low breath of wind. */
  weather: () => blip(150, 0.5, 'sawtooth', 0.06, 90),
  /** Strike hook-set thwack. */
  hook: () => blip(140, 0.12, 'square', 0.25, 70),
  /** Clicking reel while cranking. */
  reel: () => blip(900, 0.03, 'square', 0.05),
  /** Line snap. */
  snap: () => blip(1100, 0.3, 'sawtooth', 0.25, 60),
  /** Fish escaping softly. */
  escape: () => blip(300, 0.4, 'sine', 0.1, 140),
  /** Landing fanfare, two notes. */
  land: () => { blip(520, 0.15, 'triangle', 0.2); setTimeout(() => blip(780, 0.3, 'triangle', 0.2), 130); },
  /** Coin chime when a catch is priced. */
  coin: () => blip(950, 0.2, 'sine', 0.15, 1200),
  /** Purchase thud. */
  buy: () => { blip(200, 0.1, 'square', 0.15); setTimeout(() => blip(400, 0.18, 'square', 0.12), 80); },
};
