export interface PlayedSound {
  file: string;
  loop: boolean;
  volume: () => number;
  playing: boolean;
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
  /** How many sounds are connected to the output. */
  connected: () => number;
}

export const soundFile = (text: string) => `data:audio/mpeg;base64,${btoa(text)}`;

/** Web Audio for jsdom, which has none. A file decodes to its text; one that says "broken" fails. */
export const installAudio = ({ allowed = true } = {}): FakeAudio => {
  const played: PlayedSound[] = [];
  let context: FakeContext | undefined;
  let opened = 0;
  let isAllowed = allowed;

  class FakeGain {
    outputs: unknown[] = [];
    gain = {
      value: 1,
      setTargetAtTime(to: number) {
        this.value = to;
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
    buffer: { file: string; duration: number };
    loop = false;
    onended: () => void;
    private output: FakeGain;
    private entry: PlayedSound;
    constructor(private started: PlayedSound[]) {}
    connect(node: FakeGain) {
      this.output = node;
    }
    start() {
      const { output, buffer, loop } = this;
      this.entry = {
        file: buffer.file,
        loop,
        volume: () => output.gain.value,
        playing: true,
        finish: () => {
          this.entry.playing = false;
          this.onended();
        },
      };
      played.push(this.entry);
      this.started.push(this.entry);
    }
    stop() {
      if (!this.entry) throw new Error("stop before start");
      this.entry.finish();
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
      return Promise.resolve({ file, duration: 1 });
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
    connected: () => context.gains.filter((gain) => gain.outputs.includes(context.master)).length,
  };
};

export const uninstallAudio = () => {
  Reflect.deleteProperty(window, "AudioContext");
  Reflect.deleteProperty(window, "OfflineAudioContext");
};

/** Lets decoding, which takes a few promise turns, finish. */
export const decoded = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
