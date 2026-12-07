// Background music and short answer sounds.
// Browsers only allow sound after the learner taps once, so unlock() runs on the first tap.
// Music is full on the home and map screens and quiet inside a lesson.
const MUSIC_URL = "assets/audio/bgm_home.mp3";
const FULL = 0.32, QUIET = 0.1;

let bgm = null;        // the looping track (created on first use)
let ctx = null;        // Web Audio context for the short sounds
let unlocked = false;  // true after the first tap
let mode = "home";     // "home" or "lesson"
let enabled = true;    // from Settings
let fadeTimer = null;

function track() {
  if (bgm) return bgm;
  try { bgm = new Audio(MUSIC_URL); bgm.loop = true; bgm.preload = "auto"; bgm.volume = 0; } catch (e) { bgm = null; }
  return bgm;
}

function fadeTo(target, done) {
  clearInterval(fadeTimer);
  fadeTimer = setInterval(() => {
    const a = track();
    if (!a) return clearInterval(fadeTimer);
    const d = target - a.volume;
    if (Math.abs(d) < 0.02) { a.volume = target; clearInterval(fadeTimer); if (done) done(); }
    else a.volume = Math.min(1, Math.max(0, a.volume + Math.sign(d) * 0.02));
  }, 60);
}

function apply() {
  const a = track();
  if (!a) return;
  if (!enabled) { fadeTo(0, () => a.pause()); return; }
  if (unlocked && a.paused) { a.volume = 0; a.play().catch(() => {}); }
  fadeTo(mode === "lesson" ? QUIET : FULL);
}

// Called from render(): mode is "home" or "lesson"; on is the Settings toggle.
export function setMusic(nextMode, on) {
  mode = nextMode; enabled = on; apply();
}

// Called on the first tap anywhere: lets sound play on phones.
export function unlock() {
  if (unlocked) return;
  unlocked = true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
  } catch (e) { ctx = null; }
  apply();
}

function tones(freqs, type, gain, step) {
  if (!ctx || !enabled || !unlocked) return;
  const t0 = ctx.currentTime;
  freqs.forEach((f, i) => {
    try {
      const o = ctx.createOscillator(), g = ctx.createGain();
      const s = t0 + i * step;
      o.type = type; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(gain, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, s + step * 0.95);
      o.connect(g).connect(ctx.destination);
      o.start(s); o.stop(s + step);
    } catch (e) { /* sound is optional */ }
  });
}

// Correct answer: a short rising chime.
export function sfxRight() { tones([523.25, 659.25, 783.99], "triangle", 0.25, 0.09); }
// Wrong answer: a soft, low two-note sound (not a harsh buzzer).
export function sfxWrong() { tones([196, 165], "sine", 0.18, 0.16); }
