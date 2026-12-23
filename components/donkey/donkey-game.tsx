"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DonkeyAudio } from "./audio";
import { DonkeyEngine } from "./engine";
import { renderGame } from "./render";
import { HIGH_SCORE_KEY, MUTE_KEY, type HudSnapshot } from "./types";
import styles from "./donkey.module.css";

const EMPTY_HUD: HudSnapshot = {
  phase: "title",
  score: 0,
  highScore: 0,
  combo: 0,
  multiplier: 1,
  lives: 3,
  shield: false,
  magnet: 0,
  hyper: 0,
  sector: "Lunar Pasture",
  muted: false,
  boost: 1,
  boostReady: true,
  carrots: 0,
  distance: 0,
  nearMisses: 0,
  newBest: false,
};

export function DonkeyGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DonkeyEngine | null>(null);
  const audioRef = useRef<DonkeyAudio | null>(null);
  const hudTimer = useRef(0);
  const lastHud = useRef("");
  const stickOrigin = useRef<{ x: number; y: number } | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD);
  const [stick, setStick] = useState<{ x: number; y: number; dx: number; dy: number } | null>(null);

  const syncHud = useCallback((engine: DonkeyEngine) => {
    const snap = engine.snapshot();
    lastHud.current = JSON.stringify(snap);
    setHud(snap);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new DonkeyEngine();
    const audio = new DonkeyAudio();
    engineRef.current = engine;
    audioRef.current = audio;

    const storedHigh = Number(window.localStorage.getItem(HIGH_SCORE_KEY) ?? "0");
    if (Number.isFinite(storedHigh)) engine.setHighScore(storedHigh);
    const storedMute = window.localStorage.getItem(MUTE_KEY) === "1";
    engine.muted = storedMute;
    audio.setMuted(storedMute);

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";

    const resize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      engine.resize(width, height);
    };
    resize();

    const keys = new Set<string>();
    const applyKeys = () => {
      engine.input.up = keys.has("arrowup") || keys.has("w");
      engine.input.down = keys.has("arrowdown") || keys.has("s");
      engine.input.left = keys.has("arrowleft") || keys.has("a");
      engine.input.right = keys.has("arrowright") || keys.has("d");
      engine.input.boost = keys.has(" ") || keys.has("shift");
    };

    const startOrRestart = () => {
      audio.unlock();
      if (engine.phase === "title" || engine.phase === "gameover") {
        engine.startRun();
        persistHigh(engine);
        syncHud(engine);
      } else if (engine.phase === "paused") {
        engine.togglePause();
        syncHud(engine);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if (["arrowup", "arrowdown", "arrowleft", "arrowright", " ", "shift"].includes(key)) {
        event.preventDefault();
      }
      audio.unlock();
      if (event.repeat && (key === " " || key === "shift" || key === "enter" || key === "p" || key === "m")) {
        return;
      }
      keys.add(key);
      applyKeys();
      if (key === "enter" || (key === " " && engine.phase !== "playing")) {
        startOrRestart();
      }
      if (key === "p" || key === "escape") {
        if (engine.phase === "playing" || engine.phase === "paused") {
          engine.togglePause();
          syncHud(engine);
        }
      }
      if (key === "m") {
        engine.muted = !engine.muted;
        audio.setMuted(engine.muted);
        window.localStorage.setItem(MUTE_KEY, engine.muted ? "1" : "0");
        syncHud(engine);
      }
      if ((key === "r" || key === "enter") && engine.phase === "gameover") {
        startOrRestart();
      }
    };

    const onKeyUp = (event: KeyboardEvent) => {
      keys.delete(event.key.toLowerCase());
      applyKeys();
    };

    const canvasPoint = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const onPointerDown = (event: PointerEvent) => {
      audio.unlock();
      if (engine.phase !== "playing") {
        startOrRestart();
        return;
      }
      const point = canvasPoint(event);
      engine.input.pointerActive = true;
      engine.input.pointerX = point.x;
      engine.input.pointerY = point.y;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!engine.input.pointerActive && event.pointerType === "mouse" && engine.phase === "playing") {
        const point = canvasPoint(event);
        engine.input.pointerActive = true;
        engine.input.pointerX = point.x;
        engine.input.pointerY = point.y;
        return;
      }
      if (!engine.input.pointerActive) return;
      const point = canvasPoint(event);
      engine.input.pointerX = point.x;
      engine.input.pointerY = point.y;
    };
    const onPointerUp = () => {
      engine.input.pointerActive = false;
    };

    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    let frame = 0;
    let last = performance.now();
    hudTimer.current = 1;
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      engine.step(dt);
      for (const sound of engine.drainSounds()) audio.play(sound);
      const ctx = canvas.getContext("2d");
      if (ctx) renderGame(ctx, engine);
      hudTimer.current += dt;
      if (hudTimer.current > 0.08) {
        hudTimer.current = 0;
        persistHigh(engine);
        const snap = engine.snapshot();
        const encoded = JSON.stringify(snap);
        if (encoded !== lastHud.current) {
          lastHud.current = encoded;
          setHud(snap);
        }
      }
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
    };
  }, [syncHud]);

  const toggleMute = () => {
    const engine = engineRef.current;
    const audio = audioRef.current;
    if (!engine || !audio) return;
    audio.unlock();
    engine.muted = !engine.muted;
    audio.setMuted(engine.muted);
    window.localStorage.setItem(MUTE_KEY, engine.muted ? "1" : "0");
    syncHud(engine);
  };

  const togglePause = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.togglePause();
    syncHud(engine);
  };

  const play = () => {
    const engine = engineRef.current;
    const audio = audioRef.current;
    if (!engine || !audio) return;
    audio.unlock();
    engine.startRun();
    persistHigh(engine);
    syncHud(engine);
  };

  const boost = () => {
    const engine = engineRef.current;
    const audio = audioRef.current;
    if (!engine || !audio) return;
    audio.unlock();
    engine.requestBoost();
  };

  const onStickDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    stickOrigin.current = { x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
    setStick({ x: event.clientX - rect.left, y: event.clientY - rect.top, dx: 0, dy: 0 });
    const engine = engineRef.current;
    if (engine) {
      engine.input.stickX = 0;
      engine.input.stickY = 0;
      engine.input.pointerActive = false;
    }
  };

  const onStickMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!stickOrigin.current) return;
    const engine = engineRef.current;
    if (!engine) return;
    const dx = event.clientX - stickOrigin.current.x;
    const dy = event.clientY - stickOrigin.current.y;
    const mag = Math.hypot(dx, dy);
    const max = 46;
    const scale = mag > max ? max / mag : 1;
    engine.input.stickX = (dx * scale) / max;
    engine.input.stickY = (dy * scale) / max;
    const rect = event.currentTarget.getBoundingClientRect();
    setStick({
      x: stickOrigin.current.x - rect.left + dx * scale,
      y: stickOrigin.current.y - rect.top + dy * scale,
      dx: dx * scale,
      dy: dy * scale,
    });
  };

  const onStickUp = () => {
    stickOrigin.current = null;
    setStick(null);
    const engine = engineRef.current;
    if (engine) {
      engine.input.stickX = 0;
      engine.input.stickY = 0;
    }
  };

  return (
    <div className={styles.shell}>
      <canvas ref={canvasRef} className={styles.canvas} aria-label="Cosmic Donkey playfield" />

      {(hud.phase === "playing" || hud.phase === "paused") && (
        <div className={styles.hud}>
          <div className={styles.hudLeft}>
            <p className={styles.kicker}>{hud.sector}</p>
            <p className={styles.score}>{hud.score.toLocaleString()}</p>
            <p className={styles.meta}>
              Best {hud.highScore.toLocaleString()} · Combo x{hud.multiplier}
              {hud.combo > 0 ? ` (${hud.combo})` : ""}
            </p>
            <div className={styles.pips} aria-label={`${hud.lives} lives`}>
              {Array.from({ length: 3 }, (_, i) => (
                <span key={i} className={i < hud.lives ? styles.pipOn : styles.pipOff} />
              ))}
              {hud.shield ? <span className={styles.badge}>Shield</span> : null}
              {hud.magnet > 0 ? <span className={styles.badge}>Magnet</span> : null}
              {hud.hyper > 0 ? <span className={styles.badge}>Hyper-Hoof</span> : null}
            </div>
          </div>
          <div className={styles.hudRight}>
            <button type="button" className={styles.iconBtn} onClick={toggleMute}>
              {hud.muted ? "Unmute" : "Mute"}
            </button>
            <button type="button" className={styles.iconBtn} onClick={togglePause}>
              {hud.phase === "paused" ? "Resume" : "Pause"}
            </button>
            <div className={styles.boostMeter} aria-label="Boost cooldown">
              <span style={{ width: `${Math.round(hud.boost * 100)}%` }} />
            </div>
            <p className={styles.boostLabel}>{hud.boostReady ? "Boost ready" : "Boost cooling"}</p>
          </div>
        </div>
      )}

      {hud.phase === "title" && (
        <div className={`${styles.overlay} ${styles.overlayTitle}`} onClick={play}>
          <p className={styles.eyebrow}>Beigefield arcade</p>
          <h1>Cosmic Donkey</h1>
          <p className={styles.lede}>
            Steer a flying donkey through deep space. Dodge asteroids, solar stars, and drifting
            planets. Snatch golden carrots, grab shields, and chase a new high score.
          </p>
          <p className={styles.best}>Best {hud.highScore.toLocaleString()}</p>
          <button
            type="button"
            className={styles.playBtn}
            onClick={(event) => {
              event.stopPropagation();
              play();
            }}
          >
            Fly now
          </button>
          <p className={styles.help}>
            WASD or arrows to steer · Space or Shift to boost · Mouse or touch to drag · P to pause
          </p>
        </div>
      )}

      {hud.phase === "paused" && (
        <div className={styles.overlay}>
          <h2>Paused</h2>
          <p className={styles.lede}>The pasture is still out there.</p>
          <button type="button" className={styles.playBtn} onClick={togglePause}>
            Resume
          </button>
        </div>
      )}

      {hud.phase === "gameover" && (
        <div className={styles.overlay} onClick={play}>
          <p className={styles.eyebrow}>{hud.newBest ? "New best flight" : "Flight over"}</p>
          <h2>Game Over</h2>
          <dl className={styles.stats}>
            <div>
              <dt>Score</dt>
              <dd>{hud.score.toLocaleString()}</dd>
            </div>
            <div>
              <dt>Best</dt>
              <dd>{hud.highScore.toLocaleString()}</dd>
            </div>
            <div>
              <dt>Distance</dt>
              <dd>{hud.distance.toLocaleString()} km</dd>
            </div>
            <div>
              <dt>Carrots</dt>
              <dd>{hud.carrots}</dd>
            </div>
            <div>
              <dt>Near-misses</dt>
              <dd>{hud.nearMisses}</dd>
            </div>
          </dl>
          <button
            type="button"
            className={styles.playBtn}
            onClick={(event) => {
              event.stopPropagation();
              play();
            }}
          >
            Play again
          </button>
          <p className={styles.help}>Press Enter, Space, R, or tap Play again</p>
        </div>
      )}

      {hud.phase === "playing" && (
        <>
          <div
            className={styles.stickPad}
            onPointerDown={onStickDown}
            onPointerMove={onStickMove}
            onPointerUp={onStickUp}
            onPointerCancel={onStickUp}
          >
            <div className={styles.stickBase}>
              {stick ? (
                <span
                  className={styles.stickKnob}
                  style={{ transform: `translate(${stick.dx}px, ${stick.dy}px)` }}
                />
              ) : (
                <span className={styles.stickKnob} />
              )}
            </div>
          </div>
          <button type="button" className={styles.boostBtn} onPointerDown={boost}>
            Boost
          </button>
        </>
      )}
    </div>
  );
}

function persistHigh(engine: DonkeyEngine): void {
  window.localStorage.setItem(HIGH_SCORE_KEY, String(Math.max(engine.highScore, Math.floor(engine.score))));
}
