import { useCallback, useEffect, useRef, useState } from "react";
import { decodeSound } from "@utils";

interface Preview {
  context: AudioContext;
  gain: GainNode;
}

export const useSoundPreview = () => {
  const [playingId, setPlayingId] = useState<string | null>(null);
  const currentRef = useRef<Preview | null>(null);

  const stop = useCallback(() => {
    void currentRef.current?.context.close();
    currentRef.current = null;
    setPlayingId(null);
  }, []);

  const play = useCallback(
    async (id: string, data: string, volume: number) => {
      stop();
      const context = new AudioContext();
      const gain = context.createGain();
      gain.gain.value = volume / 100;
      gain.connect(context.destination);
      const preview = { context, gain };
      currentRef.current = preview;
      setPlayingId(id);
      const stopThis = () => {
        if (currentRef.current === preview) stop();
      };
      try {
        const source = context.createBufferSource();
        source.buffer = await decodeSound(context, data);
        source.connect(gain);
        source.onended = stopThis;
        if (currentRef.current === preview) source.start();
      } catch {
        stopThis();
      }
    },
    [stop],
  );

  const setVolume = useCallback((volume: number) => {
    if (currentRef.current) currentRef.current.gain.gain.value = volume / 100;
  }, []);

  useEffect(() => () => void currentRef.current?.context.close(), []);

  return { playingId, play, stop, setVolume };
};
