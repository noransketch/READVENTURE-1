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
  unlocked = true;
  try { if (ctx && ctx.state !== "running") ctx.resume(); } catch (e) { /* optional */ }
  apply();  // runs on every tap, so music retries until the browser lets it start
}

// Answer sounds: the two MP3 clips, always. They are fetched and decoded as soon as the page
// opens (the audio engine stays paused until the first tap), so the right clip is ready
// by the first answer. If decoding is not ready yet, the same file is played another way.
const CLIPS = { right: "assets/sfx/correct.mp3", wrong: "assets/sfx/wrong.mp3" };
const clips = {};
try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { ctx = null; }
if (ctx) {
  for (const k of Object.keys(CLIPS)) {
    fetch(CLIPS[k]).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
      .then((buf) => { clips[k] = buf; }).catch(() => {});
  }
}

function playClip(k) {
  if (!enabled || !unlocked) return;
  try {
    if (ctx && clips[k]) {
      if (ctx.state === "suspended") ctx.resume();
      const src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = clips[k]; g.gain.value = 0.9;
      src.connect(g).connect(ctx.destination); src.start();
      return;
    }
    const a = new Audio(CLIPS[k]); a.volume = 0.9; a.play().catch(() => {});
  } catch (e) { /* sound is optional */ }
}

// Correct answer: the "correct" clip. Wrong answer: the "wrong" clip.
export function sfxRight() { playClip("right"); }
export function sfxWrong() { playClip("wrong"); }
