import { createAutosave } from "@utils";

const DELAY = 2000;

/** A write that stays in progress until `finish` is called. */
const deferredWrite = () => {
  const finishers: (() => void)[] = [];
  const write = jest.fn(
    () => new Promise<void>((resolve) => finishers.push(resolve)),
  );
  return { write, finish: () => finishers.shift()?.() };
};

const settle = async () => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
};

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

describe("createAutosave", () => {
  it("writes once the delay passes after the last schedule", () => {
    const write = jest.fn().mockResolvedValue(undefined);
    const autosave = createAutosave(write, DELAY);

    autosave.schedule();
    jest.advanceTimersByTime(DELAY - 1);
    autosave.schedule();
    jest.advanceTimersByTime(DELAY - 1);
    expect(write).not.toHaveBeenCalled();

    jest.advanceTimersByTime(1);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("writes nothing when nothing was scheduled", async () => {
    const write = jest.fn().mockResolvedValue(undefined);
    const autosave = createAutosave(write, DELAY);

    await autosave.flush();
    jest.advanceTimersByTime(DELAY);
    expect(write).not.toHaveBeenCalled();
  });

  it("flush writes a scheduled write at once and cancels its timer", async () => {
    const write = jest.fn().mockResolvedValue(undefined);
    const autosave = createAutosave(write, DELAY);

    autosave.schedule();
    await autosave.flush();
    expect(write).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(DELAY);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("never runs two writes at once, and writes again for a schedule during one", async () => {
    const { write, finish } = deferredWrite();
    const autosave = createAutosave(write, DELAY);

    autosave.schedule();
    jest.advanceTimersByTime(DELAY);
    expect(write).toHaveBeenCalledTimes(1);

    autosave.schedule();
    jest.advanceTimersByTime(DELAY);
    expect(write).toHaveBeenCalledTimes(1);

    finish();
    await settle();
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("flush waits for a write in progress, then the one due after it", async () => {
    const { write, finish } = deferredWrite();
    const autosave = createAutosave(write, DELAY);
    autosave.schedule();
    jest.advanceTimersByTime(DELAY);
    autosave.schedule();

    let flushed = false;
    void autosave.flush().then(() => (flushed = true));
    await settle();
    expect(flushed).toBe(false);

    finish();
    await settle();
    expect(write).toHaveBeenCalledTimes(2);
    expect(flushed).toBe(false);

    finish();
    await settle();
    expect(flushed).toBe(true);
  });

  it("treats a failed write as finished, so the next schedule tries again", async () => {
    const write = jest
      .fn()
      .mockRejectedValueOnce(new Error("disk full"))
      .mockResolvedValue(undefined);
    const autosave = createAutosave(write, DELAY);

    autosave.schedule();
    await expect(autosave.flush()).resolves.toBeUndefined();
    autosave.schedule();
    await autosave.flush();
    expect(write).toHaveBeenCalledTimes(2);
  });

  it("dispose cancels a scheduled write", () => {
    const write = jest.fn().mockResolvedValue(undefined);
    const autosave = createAutosave(write, DELAY);

    autosave.schedule();
    autosave.dispose();
    jest.advanceTimersByTime(DELAY);
    expect(write).not.toHaveBeenCalled();
  });

  it("idle waits for a write in progress, and resolves at once when there's none", async () => {
    const { write, finish } = deferredWrite();
    const autosave = createAutosave(write, DELAY);
    const done = jest.fn();

    await autosave.idle();
    autosave.schedule();
    void autosave.flush();
    autosave.schedule();
    autosave.dispose();
    void autosave.idle().then(done);
    await settle();
    expect(done).not.toHaveBeenCalled();

    finish();
    await settle();
    expect(done).toHaveBeenCalled();
    // The write scheduled during it was cancelled.
    expect(write).toHaveBeenCalledTimes(1);
  });
});
