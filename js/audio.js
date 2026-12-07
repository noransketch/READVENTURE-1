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
  loadClips();
  apply();
}

// Answer clips (short MP3 files), decoded once after the first tap.
const CLIPS = { right: "assets/sfx/correct.mp3", wrong: "assets/sfx/wrong.mp3" };
const clips = {};
function loadClips() {
  if (!ctx) return;
  for (const k of Object.keys(CLIPS)) {
    fetch(CLIPS[k]).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { clips[k] = buf; }).catch(() => {});
  }
}
function playClip(k) {
  if (!ctx || !clips[k]) return false;
  try {
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = clips[k]; g.gain.value = 0.9;
    src.connect(g).connect(ctx.destination); src.start();
    return true;
  } catch (e) { return false; }
}

// One sound: a tone that starts at time `at` (seconds from now) and fades out over `len` seconds.
function note(freq, type, gain, at, len) {
  const t0 = ctx.currentTime + at;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + len);
  o.connect(g).connect(ctx.destination);
  o.start(t0); o.stop(t0 + len + 0.02);
}

function ready() { return ctx && enabled && unlocked; }

// Correct answer: "tring", a bright bell (two tones that do not match, like a real bell).
export function sfxRight() {
  if (!ready()) return;
  if (playClip("right")) return;
  try {
    note(1318.5, "sine", 0.22, 0, 0.9);
    note(3620, "sine", 0.07, 0, 0.35);
    note(1318.5 * 2, "sine", 0.05, 0, 0.5);
  } catch (e) { /* sound is optional */ }
}

// Wrong answer: "tetot", a short buzzer played twice, falling in pitch.
export function sfxWrong() {
  if (!ready()) return;
  if (playClip("wrong")) return;
  try {
    note(260, "square", 0.09, 0, 0.13);
    note(200, "square", 0.09, 0.17, 0.22);
  } catch (e) { /* sound is optional */ }
}
