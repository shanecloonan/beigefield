"use client";

import { useEffect, useRef, useState } from "react";

export function useLoaderClock(speed: number, paused: boolean): number {
  const [time, setTime] = useState(0);
  const timeRef = useRef(0);
  const lastRef = useRef<number | null>(null);

  useEffect(() => {
    let frame = 0;

    const tick = (now: number) => {
      if (lastRef.current == null) lastRef.current = now;
      const delta = (now - lastRef.current) / 1000;
      lastRef.current = now;
      if (!paused) {
        timeRef.current += delta * speed;
        setTime(timeRef.current);
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [paused, speed]);

  return time;
}

export function cycleProgress(time: number, duration: number, hold = 0): number {
  const span = duration + hold;
  const wrapped = time % span;
  if (wrapped >= duration) return 1;
  return wrapped / duration;
}
