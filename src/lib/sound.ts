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

/** Plays the run's music and one-off sounds. Embedded via `.toString()`. */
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
  interface Cue {
    start: (at: number) => void;
    hasOpening: boolean;
  }
  /** `setTargetAtTime` time constants, in seconds: a fade is all but done after four. */
  const MUSIC_FADE = 0.3;
  const QUICK_FADE = 0.02;
  /** How long a one-off sound waits for the browser to let sound start. */
  const HOLD_MS = 500;
  /** Longer sounds are decoded again each time: a minute of stereo takes about 20 MB decoded. */
  const KEEP_SECONDS = 30;
  /** How much of a long file's base64 is decoded to start it, about 512 KB. */
  const OPENING_CHARS = 700000;
  /** Cover art can leave only a moment of sound in the opening. */
  const MIN_OPENING_SECONDS = 2;
  /** How far ahead a start is scheduled when it has to be exact, in seconds. */
  const LEAD = 0.05;

  const win = doc.defaultView;
  let data: Record<string, string> = {};
  const decoded: Record<string, { url: string; buffer: Promise<AudioBuffer>; isReady: boolean }> = {};
  let context: AudioContext | null = null;
  let master: GainNode;
  let muted = false;
  let wanted: MusicTrack[] = [];
  let music: Voice[] = [];
  let fading: Voice[] = [];
  let effects: Voice[] = [];
  let held: { voice: Voice; start: Cue["start"]; until: number }[] = [];
  let requested: Promise<Cue | null>[] = [];
  const ignore = (): void => undefined;

  const find = (id: string | undefined): RunSound | undefined => {
    const current = story();
    return current && id !== undefined ? current.sounds.filter((s) => s.id === id)[0] : undefined;
  };

  const fade = (gain: GainNode, to: number, seconds: number) =>
    gain.gain.setTargetAtTime(to, context.currentTime, seconds);

  const level = (sound: RunSound) => sound.volume / 100;

  const trackLevel = (track: MusicTrack) => (track.volume === undefined ? level(find(track.id)) : track.volume / 100);

  const drop = (voice: Voice) => {
    voice.gain.disconnect();
    effects = effects.filter((v) => v !== voice);
    fading = fading.filter((v) => v !== voice);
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
        if (Date.now() < cue.until) cue.start(context.currentTime + LEAD);
        else drop(cue.voice);
      });
    });
    // Where the browser allows sound, a new context starts by itself.
    if (doc.hidden) context.suspend().catch(ignore);
    else wake();
    return true;
  };

  const base64Of = (url: string) => url.slice(url.indexOf(",") + 1);

  const decodeBase64 = (base64: string) =>
    new Promise<AudioBuffer>((resolve) => {
      const binary = win.atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      resolve(context.decodeAudioData(bytes.buffer));
    });

  const findDecoded = (id: string, url: string) => (decoded[id] && decoded[id].url === url ? decoded[id] : undefined);

  const decodeOpening = (id: string, url: string): Promise<AudioBuffer | null> => {
    const base64 = base64Of(url);
    const whole = findDecoded(id, url);
    if (base64.length <= OPENING_CHARS || (whole && whole.isReady)) return Promise.resolve(null);
    return decodeBase64(base64.slice(0, OPENING_CHARS)).then(
      (buffer) => (buffer.duration < MIN_OPENING_SECONDS ? null : buffer),
      (): null => null,
    );
  };

  const decode = (id: string, url: string): Promise<AudioBuffer> => {
    const known = findDecoded(id, url);
    if (known) return known.buffer;
    const decoding = { url, buffer: decodeBase64(base64Of(url)), isReady: false };
    if (data[id] === url) decoded[id] = decoding;
    const forget = () => {
      if (decoded[id] === decoding) delete decoded[id];
    };
    decoding.buffer.then((buffer) => {
      decoding.isReady = true;
      if (buffer.duration > KEEP_SECONDS) forget();
    }, forget);
    return decoding.buffer;
  };

  const newVoice = (id: string, volume: number): Voice => {
    const gain = context.createGain();
    gain.gain.value = volume;
    gain.connect(master);
    return { id, gain };
  };

  const end = (voice: Voice, seconds: number) => {
    voice.ended = true;
    if (!voice.source || context.state !== "running") {
      if (voice.source) voice.source.stop();
      drop(voice);
      return;
    }
    fade(voice.gain, 0, seconds);
    voice.source.stop(context.currentTime + seconds * 5);
  };

  const newSource = (voice: Voice, buffer: AudioBuffer) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(voice.gain);
    return source;
  };

  const startWhole = (voice: Voice, buffer: AudioBuffer, loop: boolean, at: number, offset: number) => {
    const source = newSource(voice, buffer);
    source.loop = loop;
    source.onended = () => drop(voice);
    source.start(at, offset);
    voice.source = source;
  };

  const startOpening = (voice: Voice, buffer: AudioBuffer, at: number) => {
    const source = newSource(voice, buffer);
    source.onended = () => {
      if (voice.source !== source) return;
      voice.source = undefined;
      if (voice.ended) drop(voice);
    };
    source.start(at);
    voice.source = source;
    return source;
  };

  const joinWhole = (
    voice: Voice,
    opening: AudioBufferSourceNode,
    openedAt: number,
    buffer: AudioBuffer,
    loop: boolean,
  ) => {
    const { duration, sampleRate } = opening.buffer;
    const soon = context.currentTime + LEAD;
    const ranOut = soon - openedAt >= duration;
    const offset = ranOut ? duration : Math.round((soon - openedAt) * sampleRate) / sampleRate;
    const at = ranOut ? soon : openedAt + offset;
    opening.stop(at);
    startWhole(voice, buffer, loop, at, offset);
  };

  const prepare = (voice: Voice, sound: RunSound, loop: boolean): Promise<Cue | null> => {
    const fail = (): null => {
      drop(voice);
      if (!voice.ended) onError(`Can't play the sound “${sound.name}”`);
      return null;
    };
    const url = data[voice.id];
    const prepared = decodeOpening(voice.id, url).then((opening): Cue | null | Promise<Cue> => {
      if (voice.ended) return null;
      if (!opening) {
        return decode(voice.id, url).then((buffer) => ({
          hasOpening: false,
          start: (at: number) => {
            if (voice.ended) return;
            startWhole(voice, buffer, loop, at, 0);
          },
        }));
      }
      return {
        hasOpening: true,
        start: (at: number) => {
          if (voice.ended) return;
          const source = startOpening(voice, opening, at);
          // Reading a long file blocks the page.
          Promise.resolve()
            .then(() => decode(voice.id, url))
            .then((buffer) => {
              if (voice.ended) return;
              joinWhole(voice, source, at, buffer, loop);
            })
            .catch(fail);
        },
      };
    });
    return prepared.catch(fail);
  };

  const startTogether = (cue: Promise<Cue | null>) => {
    requested.push(cue);
    if (requested.length > 1) return;
    Promise.resolve().then(() => {
      const together = requested;
      requested = [];
      Promise.all(together).then((all) => {
        const cues = all.filter((c) => c);
        const isExact = context.state !== "running" || cues.some((c) => c.hasOpening);
        const at = context.currentTime + (isExact ? LEAD : 0);
        cues.forEach((c) => c.start(at));
      });
    });
  };

  const endMusic = (voice: Voice, seconds: number) => {
    music = music.filter((v) => v !== voice);
    fading.push(voice);
    end(voice, seconds);
  };

  /** Music already playing reaches its volume over `seconds`. */
  const syncMusic = (seconds: number) => {
    const tracks = wanted.filter((track) => data[track.id] && find(track.id));
    const stopped = music.filter((voice) => !tracks.some((track) => track.id === voice.id));
    stopped.forEach((voice) => endMusic(voice, MUSIC_FADE));
    if (!tracks.length || !open()) return;
    tracks.forEach((track) => {
      const playing = music.filter((voice) => voice.id === track.id)[0];
      if (playing) {
        const to = trackLevel(track);
        if (playing.source && context.state === "running") fade(playing.gain, to, seconds);
        else playing.gain.gain.value = to;
        return;
      }
      const voice = newVoice(track.id, trackLevel(track));
      music.push(voice);
      startTogether(
        prepare(voice, find(track.id), true).then(
          (cue) =>
            cue && {
              hasOpening: cue.hasOpening,
              start: (at) => {
                if (!voice.ended) fading.forEach((old) => end(old, QUICK_FADE));
                cue.start(at);
              },
            },
        ),
      );
    });
  };

  const play = (id: string) => {
    const sound = data[id] ? find(id) : undefined;
    if (!sound || doc.hidden || !open()) return;
    const voice = newVoice(id, level(sound));
    effects.push(voice);
    startTogether(
      prepare(voice, sound, false).then(
        (cue) =>
          cue && {
            hasOpening: cue.hasOpening,
            start: (at) => {
              if (context.state === "running") cue.start(at);
              else held.push({ voice, start: cue.start, until: Date.now() + HOLD_MS });
            },
          },
      ),
    );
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
      music.filter((voice) => previous[voice.id] !== next[voice.id]).forEach((voice) => endMusic(voice, MUSIC_FADE));
      syncMusic(QUICK_FADE);
    },
    update: (tracks: MusicTrack[], cues: string[], cause: StateCause) => {
      wanted = tracks;
      if (cause === "start") music.forEach((voice) => endMusic(voice, QUICK_FADE));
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
