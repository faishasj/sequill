import type { MusicTrack, RunSound, RunStory } from "./engine";
import type { StateCause } from "./story-view";

/** `#sound`'s picture, on a 16-pixel grid: a speaker, then its waves or a cross. */
export const getSoundIconHtml = (muted: boolean): string =>
  '<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" shape-rendering="crispEdges" aria-hidden="true">' +
  '<path d="M1 5h3v6H1zM4 4h1v8H4zM5 3h1v10H5zM6 2h1v12H6zM7 1h1v14H7z' +
  (muted
    ? "M10 5h1v1h-1zM14 5h1v1h-1zM11 6h1v1h-1zM13 6h1v1h-1zM12 7h1v2h-1zM11 9h1v1h-1zM13 9h1v1h-1zM10 10h1v1h-1zM14 10h1v1h-1z"
    : "M9 6h2v4H9zM12 4h1v1h-1zM13 5h1v6h-1zM12 11h1v1h-1z") +
  '"/></svg>';

export type SoundPlayer = ReturnType<typeof createSoundPlayer>;

/**
 * Plays the run's music and one-off sounds with Web Audio, whose loops leave no gap. Browsers hold sound
 * until the reader clicks or types: music waits for that, one-off sounds are dropped. Embedded via
 * `.toString()`.
 */
export const createSoundPlayer = (
  doc: Document,
  iconHtml: typeof getSoundIconHtml,
  story: () => RunStory | undefined,
  onMuted: (muted: boolean) => void,
  onError: (message: string) => void,
) => {
  interface Voice {
    id: string;
    gain: GainNode;
    source?: AudioBufferSourceNode;
    ended?: boolean;
  }
  /** `setTargetAtTime` time constants, in seconds: a fade is all but done after four. */
  const MUSIC_FADE = 0.3;
  const QUICK_FADE = 0.02;
  /** How long a one-off sound waits for the browser to let sound start. */
  const HOLD_MS = 500;
  /** Longer sounds are decoded again each time: a minute of stereo takes about 20 MB decoded. */
  const KEEP_SECONDS = 30;

  const win = doc.defaultView;
  let data: Record<string, string> = {};
  const decoded: Record<string, Promise<AudioBuffer>> = {};
  let context: AudioContext | null = null;
  let master: GainNode;
  let muted = false;
  let wanted: MusicTrack[] = [];
  let music: Voice[] = [];
  let effects: Voice[] = [];
  let held: { voice: Voice; start: () => void; until: number }[] = [];
  const ignore = (): void => undefined;

  const find = (id: string | undefined): RunSound | undefined => {
    const current = story();
    return current && id !== undefined ? current.sounds.filter((s) => s.id === id)[0] : undefined;
  };

  const fade = (gain: GainNode, to: number, seconds: number) =>
    gain.gain.setTargetAtTime(to, context.currentTime, seconds);

  const level = (sound: RunSound) => sound.volume / 100;

  /** A track's own volume once set, else its sound's. */
  const trackLevel = (track: MusicTrack) => (track.volume === undefined ? level(find(track.id)) : track.volume / 100);

  const drop = (voice: Voice) => {
    voice.gain.disconnect();
    effects = effects.filter((v) => v !== voice);
  };

  const wake = () => {
    if (context && context.state !== "running" && !doc.hidden) context.resume().catch(ignore);
  };

  const open = () => {
    if (context || !win.AudioContext) return !!context;
    context = new win.AudioContext();
    master = context.createGain();
    master.gain.value = muted ? 0 : 1;
    master.connect(context.destination);
    context.addEventListener("statechange", () => {
      if (context.state !== "running") return;
      const waiting = held;
      held = [];
      waiting.forEach((cue) => {
        if (Date.now() < cue.until) cue.start();
        else drop(cue.voice);
      });
    });
    // Where the browser allows sound, a new context starts by itself.
    if (doc.hidden) context.suspend().catch(ignore);
    else wake();
    return true;
  };

  const decode = (id: string): Promise<AudioBuffer> => {
    if (decoded[id]) return decoded[id];
    const url = data[id];
    const decoding = new Promise<AudioBuffer>((resolve) => {
      const binary = win.atob(url.slice(url.indexOf(",") + 1));
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      resolve(context.decodeAudioData(bytes.buffer));
    });
    decoded[id] = decoding;
    const forget = () => {
      if (decoded[id] === decoding) delete decoded[id];
    };
    decoding.then((buffer) => {
      if (buffer.duration > KEEP_SECONDS) forget();
    }, forget);
    return decoding;
  };

  const newVoice = (id: string, volume: number): Voice => {
    const gain = context.createGain();
    gain.gain.value = volume;
    gain.connect(master);
    return { id, gain };
  };

  const end = (voice: Voice, seconds: number) => {
    voice.ended = true;
    if (!voice.source) {
      drop(voice);
      return;
    }
    fade(voice.gain, 0, seconds);
    voice.source.stop(context.currentTime + seconds * 5);
  };

  /** Hands over `voice`'s start once its sound is decoded, unless the voice has been ended meanwhile. */
  const prepare = (voice: Voice, sound: RunSound, loop: boolean, onReady: (start: () => void) => void) => {
    decode(voice.id).then(
      (buffer) => {
        if (voice.ended) return;
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = loop;
        source.connect(voice.gain);
        source.onended = () => drop(voice);
        onReady(() => {
          source.start();
          voice.source = source;
        });
      },
      () => {
        drop(voice);
        if (!voice.ended) onError(`Can't play the sound “${sound.name}”`);
      },
    );
  };

  const endMusic = (voice: Voice) => {
    end(voice, MUSIC_FADE);
    music = music.filter((v) => v !== voice);
  };

  /**
   * Fades out the music no longer wanted, or whose sound the story no longer has, and starts what's missing.
   * The rest plays on, reaching its volume over `seconds`.
   */
  const syncMusic = (seconds: number) => {
    const tracks = wanted.filter((track) => data[track.id] && find(track.id));
    music.filter((voice) => !tracks.some((track) => track.id === voice.id)).forEach(endMusic);
    if (!tracks.length || !open()) return;
    tracks.forEach((track) => {
      const playing = music.filter((voice) => voice.id === track.id)[0];
      if (playing) {
        if (playing.source) fade(playing.gain, trackLevel(track), seconds);
        return;
      }
      const voice = newVoice(track.id, 0);
      music.push(voice);
      prepare(voice, find(track.id), true, (start) => {
        // While the browser holds sound the context's clock stands still, so the fade begins with the music.
        start();
        fade(voice.gain, trackLevel(wanted.filter((latest) => latest.id === voice.id)[0]), MUSIC_FADE);
      });
    });
  };

  const play = (id: string) => {
    const sound = data[id] ? find(id) : undefined;
    if (!sound || doc.hidden || !open()) return;
    const voice = newVoice(id, level(sound));
    effects.push(voice);
    prepare(voice, sound, false, (start) => {
      if (context.state === "running") start();
      else held.push({ voice, start, until: Date.now() + HOLD_MS });
    });
  };

  const endEffects = () => {
    held = [];
    effects.forEach((voice) => end(voice, QUICK_FADE));
    effects = [];
  };

  const drawButton = () => {
    const button = doc.getElementById("sound");
    if (!button) return;
    button.setAttribute("aria-pressed", String(muted));
    button.innerHTML = iconHtml(muted);
  };

  const setMuted = (value: boolean) => {
    muted = value;
    if (context) fade(master, muted ? 0 : 1, QUICK_FADE);
    drawButton();
  };

  const isSoundButton = (e: Event) => !!(e.target as Element).closest && !!(e.target as Element).closest("#sound");

  const onGesture = () => {
    const current = story();
    if (current && current.sounds.length && open()) wake();
  };
  ["touchend", "click", "keydown"].forEach((type) => doc.addEventListener(type, onGesture, true));
  doc.addEventListener("click", (e) => {
    if (!isSoundButton(e)) return;
    setMuted(!muted);
    onMuted(muted);
  });
  // Keeps the reader's place in the reply field.
  doc.addEventListener("mousedown", (e) => {
    if (isSoundButton(e)) e.preventDefault();
  });
  doc.addEventListener("visibilitychange", () => {
    if (!context) return;
    if (doc.hidden) context.suspend().catch(ignore);
    else wake();
  });

  return {
    load: (next: Record<string, string>) => {
      const previous = data;
      data = next;
      Object.keys(decoded).forEach((id) => {
        if (previous[id] !== next[id]) delete decoded[id];
      });
      music.filter((voice) => previous[voice.id] !== next[voice.id]).forEach(endMusic);
      syncMusic(QUICK_FADE);
    },
    /** Follows a new run state: its music, and the one-off sounds its step cued, which a resumed step doesn't repeat. */
    update: (tracks: MusicTrack[], cues: string[], cause: StateCause) => {
      wanted = tracks;
      if (cause === "start") music.forEach(endMusic);
      if (cause === "start" || cause === "resume") endEffects();
      syncMusic(MUSIC_FADE);
      if (cause !== "resume") cues.forEach(play);
    },
    refresh: () => syncMusic(QUICK_FADE),
    play,
    setMuted,
    setButton: (label: string | null) => {
      let button = doc.getElementById("sound");
      if (label === null) {
        if (button) button.remove();
        return;
      }
      if (!button) {
        const restart = doc.getElementById("restart");
        button = doc.createElement("button");
        button.id = "sound";
        (button as HTMLButtonElement).type = "button";
        restart.parentNode.insertBefore(button, restart);
      }
      button.setAttribute("aria-label", label);
      drawButton();
    },
  };
};
