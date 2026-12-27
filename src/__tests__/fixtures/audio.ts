export interface PlayedSound {
  file: string;
  loop: boolean;
  volume: () => number;
  fades: () => number;
  playing: boolean;
  at: number;
  offset: number;
  seconds: number;
  stopsAt?: number;
  finish: () => void;
}

export interface FakeAudio {
  played: PlayedSound[];
  playing: () => string[];
  master: () => number;
  state: () => string | undefined;
  /** Lets sound start, as the browser does after a click or key. */
  allow: () => void;
  opened: () => number;
  setTime: (seconds: number) => void;
  /** How many sounds are connected to the output. */
  connected: () => number;
}

export const soundFile = (text: string) => `data:audio/mpeg;base64,${btoa(text)}`;

export const longSoundFile = (text: string) => soundFile(text.padEnd(1_000_000));

/**
 * Web Audio for jsdom, which has none. A file decodes to its text, a second for every 100,000 characters;
 * one that says "broken" fails, and one that says "indexed" fails unless it's whole.
 */
export const installAudio = ({ allowed = true } = {}): FakeAudio => {
  const played: PlayedSound[] = [];
  let context: FakeContext | undefined;
  let opened = 0;
  let isAllowed = allowed;

  class FakeGain {
    outputs: unknown[] = [];
    gain = {
      value: 1,
      fades: 0,
      setTargetAtTime(to: number) {
        this.value = to;
        this.fades++;
      },
    };
    connect(node: unknown) {
      this.outputs.push(node);
    }
    disconnect() {
      this.outputs = [];
    }
  }

  class FakeSource {
    buffer: { file: string; duration: number; sampleRate: number };
    loop = false;
    onended: () => void;
    private output: FakeGain;
    private entry: PlayedSound;
    constructor(private started: PlayedSound[]) {}
    connect(node: FakeGain) {
      this.output = node;
    }
    start(at = 0, offset = 0) {
      const { output, buffer, loop } = this;
      this.entry = {
        file: buffer.file,
        loop,
        volume: () => output.gain.value,
        fades: () => output.gain.fades,
        playing: true,
        at,
        offset,
        seconds: buffer.duration,
        finish: () => {
          this.entry.playing = false;
          this.onended();
        },
      };
      played.push(this.entry);
      this.started.push(this.entry);
    }
    stop(at = 0) {
      if (!this.entry) throw new Error("stop before start");
      if (context.state !== "running" && at > context.currentTime) return;
      this.entry.playing = false;
      this.entry.stopsAt = at;
      if (at <= context.currentTime) this.entry.finish();
    }
  }

  class FakeContext extends EventTarget {
    state = isAllowed ? "running" : "suspended";
    currentTime = 0;
    destination = {};
    master: FakeGain;
    gains: FakeGain[] = [];
    private started: PlayedSound[] = [];
    constructor() {
      super();
      opened++;
      // eslint-disable-next-line @typescript-eslint/no-this-alias
      context = this;
    }
    private setState(state: string) {
      if (this.state === state) return;
      this.state = state;
      this.dispatchEvent(new Event("statechange"));
    }
    createGain() {
      const gain = new FakeGain();
      this.master ??= gain;
      this.gains.push(gain);
      return gain;
    }
    createBufferSource() {
      return new FakeSource(this.started);
    }
    decodeAudioData(bytes: ArrayBuffer) {
      const file = new TextDecoder().decode(bytes);
      if (file.includes("broken")) return Promise.reject(new Error("Unable to decode"));
      if (file.includes("indexed") && file.length < 1_000_000) return Promise.reject(new Error("Unable to decode"));
      return Promise.resolve({ file: file.trim(), duration: Math.max(1, file.length / 100_000), sampleRate: 100 });
    }
    resume() {
      if (isAllowed) this.setState("running");
      return Promise.resolve();
    }
    suspend() {
      this.setState("suspended");
      return Promise.resolve();
    }
    close() {
      this.started.forEach((sound) => (sound.playing = false));
      this.setState("closed");
      return Promise.resolve();
    }
  }

  Object.assign(window, { AudioContext: FakeContext, OfflineAudioContext: FakeContext });
  return {
    played,
    playing: () => played.filter((p) => p.playing).map((p) => p.file),
    master: () => context.master.gain.value,
    state: () => context?.state,
    allow: () => (isAllowed = true),
    opened: () => opened,
    setTime: (seconds) => {
      context.currentTime = seconds;
      played.filter((p) => p.stopsAt <= seconds).forEach((p) => p.finish());
    },
    connected: () => context.gains.filter((gain) => gain.outputs.includes(context.master)).length,
  };
};

export const uninstallAudio = () => {
  Reflect.deleteProperty(window, "AudioContext");
  Reflect.deleteProperty(window, "OfflineAudioContext");
};

/** Lets decoding, which takes a few promise turns, finish. */
export const decoded = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};
