import { asset } from '../utils/asset';

/**
 * Game audio on Web Audio: looping music per screen and short UI effects (see doc/sound Implementation Notes).
 * Browsers only allow sound after the player's first click, tap or key press, so nothing plays before that;
 * the music for the current screen starts then.
 *
 * Every sound is in two formats. Ogg Vorbis goes to browsers that play it (Chrome, Edge, Firefox, on Android too):
 * they decode it themselves, while AAC on Android goes through the phone's own decoder, which left a Pixel silent.
 * Safari gets AAC (.m4a). If a file fails to decode, the other format is tried.
 */

export type Effect = 'click' | 'stinger' | 'industryHover' | 'cardHover' | 'statsTicker' | 'popup' | 'undo';
export type Music = 'menu' | 'game' | 'result';

const effectFiles: Record<Effect, string> = {
  click: 'click',
  stinger: 'stinger',
  industryHover: 'industry-hover',
  cardHover: 'card-hover',
  statsTicker: 'stats-ticker',
  popup: 'popup',
  undo: 'undo',
};

const musicFiles: Record<Music, string> = {
  menu: 'music-menu',
  game: 'music-game',
  result: 'music-result',
};

// Exact loop lengths in samples at 44.1 kHz (from the OGG masters). AAC adds encoder padding that most decoders
// trim; where one doesn't, the loop is cut to these lengths so it repeats without a gap.
const musicLoopSamples: Record<Music, number> = { menu: 3183158, game: 3078981, result: 3078982 };
const aacPrimingSamples = 2112;

type Format = 'ogg' | 'm4a';

const formats: Format[] = (() => {
  try {
    return document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"') ? ['ogg', 'm4a'] : ['m4a', 'ogg'];
  } catch {
    return ['m4a', 'ogg'];
  }
})();

// Effects heard over and over get a slight random pitch each time (about ±half a semitone), so the repeats don't
// sound mechanical. Playback speed changes with it, by too little to notice on these short sounds.
const pitchVariation: Partial<Record<Effect, number>> = { click: 0.03, industryHover: 0.03, cardHover: 0.03 };

const musicFadeSeconds = 1;
const mutedStorageKey = 'issuer-challenge-muted';

let context: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let effectsBus: GainNode | null = null;

const fileData = new Map<string, Promise<ArrayBuffer>>();
const decoded = new Map<string, Promise<AudioBuffer>>();
const bufferFormat = new WeakMap<AudioBuffer, Format>();

let muted = readMuted();
const mutedListeners = new Set<(muted: boolean) => void>();

let wantedMusic: Music | null = null;
let playingMusic: { name: Music; source: AudioBufferSourceNode; gain: GainNode } | null = null;
let musicRequest = 0;

function readMuted() {
  try {
    return window.localStorage.getItem(mutedStorageKey) === '1';
  } catch {
    return false;
  }
}

/** Downloads a file without decoding it: possible before the first interaction, so the sound is ready by then. */
function fetchFile(file: string, format: Format = formats[0]) {
  const key = `${file}.${format}`;
  let data = fileData.get(key);
  if (!data) {
    data = fetch(asset(`/audio/${key}`)).then(response => {
      if (!response.ok) throw new Error(`Sound ${key}: ${response.status}`);
      return response.arrayBuffer();
    });
    data.catch(() => fileData.delete(key));
    fileData.set(key, data);
  }
  return data;
}

async function decodeFormats(audioContext: AudioContext, file: string) {
  let lastError: unknown;
  for (const format of formats) {
    try {
      const data = await fetchFile(file, format);
      // decodeAudioData detaches the data it gets, so hand it a copy and keep the original for a retry.
      // The callback form as well as the promise: older Safari only has the callback.
      const buffer = await new Promise<AudioBuffer>((resolve, reject) => {
        const result = audioContext.decodeAudioData(data.slice(0), resolve, reject);
        result?.then?.(resolve, reject);
      });
      bufferFormat.set(buffer, format);
      return buffer;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

function decodeFile(file: string) {
  if (!context) return null;
  let buffer = decoded.get(file);
  if (!buffer) {
    buffer = decodeFormats(context, file);
    buffer.catch(() => decoded.delete(file));
    decoded.set(file, buffer);
  }
  return buffer;
}

/** Fetches the effects ahead: they are small, and a click should sound the moment it happens. */
export function preloadEffects() {
  for (const file of Object.values(effectFiles)) void fetchFile(file).catch(() => undefined);
}

/** Fetches a music track ahead, for the screen that comes next. */
export function preloadMusic(name: Music) {
  void fetchFile(musicFiles[name]).catch(() => undefined);
}

function createContext() {
  const AudioContextClass = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioContextClass) return;
  context = new AudioContextClass();
  master = context.createGain();
  master.gain.value = muted ? 0 : 1;
  master.connect(context.destination);
  musicBus = context.createGain();
  musicBus.connect(master);
  effectsBus = context.createGain();
  effectsBus.connect(master);
  for (const file of Object.values(effectFiles)) void decodeFile(file)?.catch(() => undefined);
}

/**
 * Starts audio on the first interaction. Called from the listeners in installAudioUnlock, inside the event,
 * as Safari requires.
 */
function unlock() {
  if (!context) createContext();
  if (!context) return;
  if (context.state !== 'running' && !muted && document.visibilityState === 'visible') void context.resume();
  if (wantedMusic && !playingMusic) void startMusic(wantedMusic);
}

export function installAudioUnlock() {
  const events = ['pointerdown', 'touchend', 'click', 'keydown'] as const;
  const handler = () => {
    unlock();
    if (context?.state === 'running') for (const event of events) window.removeEventListener(event, handler, true);
  };
  for (const event of events) window.addEventListener(event, handler, true);

  // Silence the game in a background tab, pick up where it was on return.
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.visibilityState === 'hidden') void context.suspend();
    else if (!muted) void context.resume();
  });
}

function ready() {
  return context !== null && context.state === 'running' && !muted;
}

export interface EffectHandle {
  stop: () => void;
}

const noHandle: EffectHandle = { stop: () => undefined };

/** Plays an effect once. Skipped while muted or before the first interaction, so nothing piles up to play later. */
export function playEffect(name: Effect): EffectHandle {
  if (!ready()) return noHandle;
  const buffer = decodeFile(effectFiles[name]);
  if (!buffer || !context || !effectsBus) return noHandle;
  const audioContext = context;
  const bus = effectsBus;
  const requestedAt = audioContext.currentTime;
  let source: AudioBufferSourceNode | null = null;
  let gain: GainNode | null = null;
  let stopped = false;

  void buffer.then(audioBuffer => {
    // A sound that took too long to decode would land out of step with what it belongs to.
    if (stopped || audioContext.currentTime - requestedAt > 0.3) return;
    gain = audioContext.createGain();
    gain.connect(bus);
    source = audioContext.createBufferSource();
    source.buffer = audioBuffer;
    const variation = pitchVariation[name];
    if (variation) source.playbackRate.value = 1 + (Math.random() * 2 - 1) * variation;
    source.connect(gain);
    source.onended = () => gain?.disconnect();
    source.start();
  }).catch(() => undefined);

  return {
    // A short fade instead of a hard cut, which would click.
    stop: () => {
      stopped = true;
      if (!source || !gain) return;
      const now = audioContext.currentTime;
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + 0.08);
      source.stop(now + 0.09);
    },
  };
}

/** Effects that only one of can sound at a time: a new one cuts the one before (voice stealing). */
export function createVoice(name: Effect) {
  let current: EffectHandle = noHandle;
  return {
    play: () => {
      current.stop();
      current = playEffect(name);
    },
    stop: () => {
      current.stop();
      current = noHandle;
    },
  };
}

function loopPoints(name: Music, buffer: AudioBuffer) {
  const loopSeconds = musicLoopSamples[name] / 44100;
  const extra = buffer.duration - loopSeconds;
  // Vorbis has no encoder delay: the loop starts at the first sample.
  if (bufferFormat.get(buffer) === 'ogg') return { start: 0, end: Math.min(buffer.duration, loopSeconds) };
  // Within a few milliseconds: the decoder trimmed the padding and the whole buffer is the loop.
  if (extra < 0.01) return { start: 0, end: buffer.duration };
  const start = Math.min(aacPrimingSamples / 44100, extra);
  return { start, end: start + loopSeconds };
}

async function startMusic(name: Music) {
  if (!context || !musicBus) return;
  const request = ++musicRequest;
  const audioContext = context;
  const bus = musicBus;
  let buffer: AudioBuffer;
  try {
    buffer = await decodeFile(musicFiles[name])!;
  } catch {
    return;
  }
  // The screen changed again while this track loaded.
  if (request !== musicRequest || wantedMusic !== name) return;

  fadeOutMusic();
  const { start, end } = loopPoints(name, buffer);
  const gain = audioContext.createGain();
  gain.connect(bus);
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopStart = start;
  source.loopEnd = end;
  source.connect(gain);
  const now = audioContext.currentTime;
  gain.gain.setValueAtTime(0, now);
  gain.gain.linearRampToValueAtTime(1, now + musicFadeSeconds);
  source.start(now, start);
  playingMusic = { name, source, gain };
}

function fadeOutMusic() {
  if (!playingMusic || !context) return;
  const { source, gain } = playingMusic;
  const now = context.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setValueAtTime(gain.gain.value, now);
  gain.gain.linearRampToValueAtTime(0, now + musicFadeSeconds);
  source.stop(now + musicFadeSeconds + 0.05);
  source.onended = () => gain.disconnect();
  playingMusic = null;
}

/** Sets the music for the current screen: crossfades to it, or starts it on the first interaction. */
export function setMusic(name: Music) {
  wantedMusic = name;
  // Before the first interaction it can't play yet: it is fetched then, so the page's first load stays light.
  if (!context) return;
  if (playingMusic?.name === name) return;
  void startMusic(name);
}

export function isMuted() {
  return muted;
}

export function setMuted(value: boolean) {
  muted = value;
  try {
    window.localStorage.setItem(mutedStorageKey, value ? '1' : '0');
  } catch {
    // Not saved: the choice still holds until the page is reloaded.
  }
  if (context && master) {
    const now = context.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(value ? 0 : 1, now + 0.15);
    // Suspended while muted, so the music keeps its place and resumes from there.
    if (value) window.setTimeout(() => { if (muted) void context?.suspend(); }, 200);
    else if (document.visibilityState === 'visible') void context.resume();
  }
  // The sound button itself is the first click: unmuting from it starts the audio.
  if (!value) unlock();
  mutedListeners.forEach(listener => listener(value));
}

export function onMutedChange(listener: (muted: boolean) => void) {
  mutedListeners.add(listener);
  return () => {
    mutedListeners.delete(listener);
  };
}
