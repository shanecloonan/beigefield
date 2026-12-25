"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DonkeyAudio } from "./audio";
import { DonkeyEngine } from "./engine";
import { buildRaceCard } from "./field";
import { renderGame } from "./render";
import {
  MUTE_KEY,
  RECORD_KEY,
  formatTime,
  ordinal,
  type HudSnapshot,
} from "./types";
import styles from "./donkey.module.css";

const INITIAL_CARD = buildRaceCard(0xc0ffee, 1);
const INITIAL_PLAYER = INITIAL_CARD.runners.find((runner) => runner.isDonkey) ?? INITIAL_CARD.runners[0]!;

const EMPTY_HUD: HudSnapshot = {
  phase: "card",
  muted: false,
  raceNumber: 1,
  trackName: INITIAL_CARD.track.name,
  trackBlurb: INITIAL_CARD.track.blurb,
  runners: INITIAL_CARD.runners,
  playerPost: INITIAL_PLAYER.post,
  playerName: INITIAL_PLAYER.name,
  playerOdds: INITIAL_PLAYER.odds,
  position: 1,
  fieldSize: 8,
  furlongsLeft: 8,
  stamina: 1,
  boost: 1,
  boostReady: true,
  drafting: false,
  countdown: 3,
  gateOpen: false,
  breakHint: "",
  standings: [],
  results: [],
  photoFinish: false,
  playerPlace: 1,
  playerTime: 0,
  winningOdds: "—",
  wins: 0,
  races: 0,
};

export function DonkeyGame() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<DonkeyEngine | null>(null);
  const audioRef = useRef<DonkeyAudio | null>(null);
  const hudTimer = useRef(0);
  const lastHud = useRef("");
  const [hud, setHud] = useState<HudSnapshot>(EMPTY_HUD);

  const syncHud = useCallback((engine: DonkeyEngine) => {
    const snap = engine.snapshot();
    lastHud.current = JSON.stringify(snap);
    setHud(snap);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new DonkeyEngine(0xc0ffee);
    const audio = new DonkeyAudio();
    engineRef.current = engine;
    audioRef.current = audio;

    try {
      const stored = window.localStorage.getItem(RECORD_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { wins?: number; races?: number };
        engine.setRecord(parsed.wins ?? 0, parsed.races ?? 0);
      }
    } catch {
      engine.setRecord(0, 0);
    }
    const storedMute = window.localStorage.getItem(MUTE_KEY) === "1";
    engine.muted = storedMute;
    audio.setMuted(storedMute);

    const html = document.documentElement;
    const body = document.body;
    const prevHtmlOverflow = html.style.overflow;
    const prevBodyOverflow = body.style.overflow;
    const prevHtmlOverscroll = html.style.overscrollBehavior;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";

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

    const persist = () => {
      window.localStorage.setItem(
        RECORD_KEY,
        JSON.stringify({ wins: engine.wins, races: engine.races }),
      );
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
      if (key === "enter") {
        if (engine.phase === "card") engine.enterGate();
        else if (engine.phase === "finish") engine.dealNextRace();
        else if (engine.phase === "paused") engine.togglePause();
        syncHud(engine);
      }
      if (key === " " && engine.phase === "gate") {
        engine.requestBreak();
        syncHud(engine);
      }
      if (key === "arrowup" || key === "w") {
        if (engine.phase === "racing") engine.nudgeLane(-1);
      }
      if (key === "arrowdown" || key === "s") {
        if (engine.phase === "racing") engine.nudgeLane(1);
      }
      if (key === "p" || key === "escape") {
        if (engine.phase === "racing" || engine.phase === "paused") {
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
      if (engine.phase === "gate") {
        engine.requestBreak();
        syncHud(engine);
        return;
      }
      if (engine.phase !== "racing") return;
      const point = canvasPoint(event);
      engine.input.pointerActive = true;
      engine.input.pointerX = point.x;
      engine.input.pointerY = point.y;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!engine.input.pointerActive || engine.phase !== "racing") return;
      const point = canvasPoint(event);
      engine.input.pointerX = point.x;
      engine.input.pointerY = point.y;
    };
    const onPointerUp = () => {
      engine.input.pointerActive = false;
    };

    const preventGesture = (event: Event) => {
      event.preventDefault();
    };

    window.addEventListener("resize", resize);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
    canvas.addEventListener("touchmove", preventGesture, { passive: false });
    document.addEventListener("gesturestart", preventGesture);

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
        persist();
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
      canvas.removeEventListener("touchmove", preventGesture);
      document.removeEventListener("gesturestart", preventGesture);
      html.style.overflow = prevHtmlOverflow;
      body.style.overflow = prevBodyOverflow;
      html.style.overscrollBehavior = prevHtmlOverscroll;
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

  const toGate = () => {
    const engine = engineRef.current;
    const audio = audioRef.current;
    if (!engine || !audio) return;
    audio.unlock();
    engine.enterGate();
    syncHud(engine);
  };

  const nextRace = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.dealNextRace();
    syncHud(engine);
  };

  const breakGate = () => {
    const engine = engineRef.current;
    const audio = audioRef.current;
    if (!engine || !audio) return;
    audio.unlock();
    engine.requestBreak();
    syncHud(engine);
  };

  const nudge = (delta: number) => {
    const engine = engineRef.current;
    if (!engine || engine.phase !== "racing") return;
    engine.nudgeLane(delta);
  };

  const onBoostDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    const engine = engineRef.current;
    const audio = audioRef.current;
    if (!engine || !audio) return;
    audio.unlock();
    engine.input.boost = true;
  };

  const onBoostUp = () => {
    const engine = engineRef.current;
    if (engine) engine.input.boost = false;
  };

  const racing = hud.phase === "racing" || hud.phase === "paused";

  return (
    <div className={styles.shell}>
      <canvas ref={canvasRef} className={styles.canvas} aria-label="Flying donkey space race" />

      {racing && (
        <div className={styles.hud}>
          <div className={styles.hudTop}>
            <div>
              <p className={styles.kicker}>
                Race {hud.raceNumber} · {hud.trackName}
              </p>
              <p className={styles.place}>
                {ordinal(hud.position)}
                <span>
                  #{hud.playerPost} {hud.playerName}
                </span>
              </p>
            </div>
            <div className={styles.hudMeta}>
              <p className={styles.furlong}>{hud.furlongsLeft.toFixed(1)}f left</p>
              <div className={styles.hudBtns}>
                <button type="button" className={styles.iconBtn} onClick={toggleMute}>
                  {hud.muted ? "Unmute" : "Mute"}
                </button>
                <button type="button" className={styles.iconBtn} onClick={togglePause}>
                  {hud.phase === "paused" ? "Resume" : "Pause"}
                </button>
              </div>
            </div>
          </div>
          <ol className={styles.ticker} aria-label="Live standings">
            {hud.standings.slice(0, 4).map((row) => (
              <li key={row.post} className={row.isDonkey ? styles.tickerYou : undefined}>
                {ordinal(row.place)} #{row.post}
              </li>
            ))}
          </ol>
          <div className={styles.meters}>
            <div className={styles.meter}>
              <span>Stamina</span>
              <div className={styles.meterTrack}>
                <i style={{ width: `${Math.round(hud.stamina * 100)}%` }} />
              </div>
            </div>
            {hud.drafting ? <p className={styles.draft}>Slipstream</p> : null}
          </div>
        </div>
      )}

      {hud.phase === "card" && (
        <div className={styles.board}>
          <header className={styles.boardHead}>
            <p className={styles.eyebrow}>Beigefield Downs · Race {hud.raceNumber}</p>
            <h1>Flying Donkey Derby</h1>
            <p className={styles.track}>
              {hud.trackName}
              <span>{hud.trackBlurb}</span>
            </p>
            <p className={styles.record}>
              You are #{hud.playerPost} {hud.playerName} · {hud.playerOdds} · Wins {hud.wins}/
              {hud.races}
            </p>
          </header>
          <ol className={styles.tote}>
            {hud.runners.map((runner) => (
              <li key={runner.post} className={runner.isDonkey ? styles.toteYou : undefined}>
                <b>#{runner.post}</b>
                <div>
                  <strong>
                    {runner.name}
                    {runner.isDonkey ? " · YOU" : ""}
                  </strong>
                  <small>{runner.factors.join(" · ")}</small>
                </div>
                <em>{runner.odds}</em>
              </li>
            ))}
          </ol>
          <div className={styles.boardFoot}>
            <button type="button" className={styles.playBtn} onClick={toGate}>
              To the gate
            </button>
            <p className={styles.help}>Swipe or tap lanes · Hold boost · Tap to break</p>
          </div>
        </div>
      )}

      {hud.phase === "gate" && (
        <div className={styles.gateOverlay} onPointerDown={breakGate}>
          <p className={styles.eyebrow}>{hud.trackName}</p>
          <h2>{hud.gateOpen ? "GO" : Math.max(1, Math.min(3, Math.ceil(hud.countdown)))}</h2>
          <p className={styles.lede}>{hud.gateOpen ? "Tap now to break!" : "Wait for the bell"}</p>
          <button
            type="button"
            className={styles.playBtn}
            onPointerDown={(event) => {
              event.stopPropagation();
              breakGate();
            }}
          >
            {hud.gateOpen ? "Break!" : "Hold"}
          </button>
        </div>
      )}

      {hud.phase === "paused" && (
        <div className={styles.overlay}>
          <h2>Paused</h2>
          <button type="button" className={styles.playBtn} onClick={togglePause}>
            Resume
          </button>
        </div>
      )}

      {hud.phase === "finish" && (
        <div className={styles.board}>
          <header className={styles.boardHead}>
            <p className={styles.eyebrow}>{hud.photoFinish ? "Photo finish" : "Official result"}</p>
            <h1>{ordinal(hud.playerPlace)}</h1>
            <p className={styles.track}>
              {hud.playerName} · {formatTime(hud.playerTime)} · your odds {hud.playerOdds}
              {hud.playerPlace === 1 ? " · winner" : ` · winner paid ${hud.winningOdds}`}
            </p>
          </header>
          <ol className={styles.tote}>
            {hud.results.map((row) => (
              <li key={row.post} className={row.isDonkey ? styles.toteYou : undefined}>
                <b>{ordinal(row.place)}</b>
                <div>
                  <strong>
                    #{row.post} {row.name}
                  </strong>
                  <small>
                    {formatTime(row.time)} · {row.margin}
                  </small>
                </div>
                <em>{row.odds}</em>
              </li>
            ))}
          </ol>
          <div className={styles.boardFoot}>
            <button type="button" className={styles.playBtn} onClick={nextRace}>
              Next race
            </button>
          </div>
        </div>
      )}

      {hud.phase === "racing" && (
        <div className={styles.controls}>
          <div className={styles.laneBtns}>
            <button type="button" className={styles.laneBtn} onPointerDown={() => nudge(-1)}>
              Lane up
            </button>
            <button type="button" className={styles.laneBtn} onPointerDown={() => nudge(1)}>
              Lane down
            </button>
          </div>
          <button
            type="button"
            className={styles.boostBtn}
            onPointerDown={onBoostDown}
            onPointerUp={onBoostUp}
            onPointerCancel={onBoostUp}
            onPointerLeave={onBoostUp}
          >
            Boost
          </button>
        </div>
      )}
    </div>
  );
}
