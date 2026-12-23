"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { useLoaderClock } from "./loader-clock";
import {
  ClassicLoader,
  FancyLoader,
  GlobeLoader,
  GrecoCrestLoader,
  GrecoTruckLoader,
  KineticLoader,
  LiquidLoader,
  ModernLoader,
  PercentageLoader,
  SimpleLoader,
  TerminalLoader,
  TimerLoader,
} from "./loader-views";
import styles from "./loaders.module.css";

type Speed = 0.5 | 1 | 2;
type StageTheme = "light" | "dark";

type LoaderCard = {
  id: string;
  badge: string;
  title: string;
  note: string;
  render: (time: number) => ReactNode;
};

const SPEEDS: Speed[] = [0.5, 1, 2];

function subscribeReducedMotion(onStoreChange: () => void) {
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  media.addEventListener("change", onStoreChange);
  return () => media.removeEventListener("change", onStoreChange);
}

function readReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const CARDS: LoaderCard[] = [
  {
    id: "percentage",
    badge: "Percentage",
    title: "Ring counter",
    note: "A circular track fills from 0% to 100%, holds, then replays.",
    render: (time) => <PercentageLoader time={time} />,
  },
  {
    id: "globe",
    badge: "Globe",
    title: "Wireframe globe",
    note: "Meridians and parallels turn as a single wire sphere.",
    render: () => <GlobeLoader />,
  },
  {
    id: "timer",
    badge: "Seconds",
    title: "Elapsed timer",
    note: "A live stopwatch with a sweeping second hand.",
    render: (time) => <TimerLoader time={time} />,
  },
  {
    id: "classic",
    badge: "Classic",
    title: "Spoke spinner",
    note: "Twelve fading spokes, the familiar radial wait.",
    render: () => <ClassicLoader />,
  },
  {
    id: "modern",
    badge: "Modern",
    title: "Dual arc",
    note: "Two counter-rotating arcs with a quiet inner track.",
    render: () => <ModernLoader />,
  },
  {
    id: "kinetic",
    badge: "Kinetic",
    title: "Pendulum wave",
    note: "Fifteen dots drift out of phase and fall back into line.",
    render: (time) => <KineticLoader time={time} />,
  },
  {
    id: "fancy",
    badge: "Fancy",
    title: "Compass dial",
    note: "A horology-style dial with ticks, a needle, and a slow shimmer.",
    render: () => <FancyLoader />,
  },
  {
    id: "simple",
    badge: "Simple",
    title: "Hairline breath",
    note: "A single ring that inhales and exhales.",
    render: () => <SimpleLoader />,
  },
  {
    id: "greco-truck",
    badge: "Greco",
    title: "Semi / logistics",
    note: "A Greco rig rolls toward the dock while the bay meter fills.",
    render: (time) => <GrecoTruckLoader time={time} />,
  },
  {
    id: "greco-crest",
    badge: "Greco",
    title: "Bridge / crest",
    note: "The Greco seal, with a bridge arch and a passing highlight.",
    render: () => <GrecoCrestLoader />,
  },
  {
    id: "liquid",
    badge: "Wave",
    title: "Liquid fill",
    note: "A vessel fills with a moving wave and a live percentage.",
    render: (time) => <LiquidLoader time={time} />,
  },
  {
    id: "terminal",
    badge: "Terminal",
    title: "Segmented bar",
    note: "Eighteen telemetry segments step across a hex readout.",
    render: (time) => <TerminalLoader time={time} />,
  },
];

export function LoadersGallery() {
  const [speed, setSpeed] = useState<Speed>(1);
  const [paused, setPaused] = useState(false);
  const [allowMotion, setAllowMotion] = useState(false);
  const [theme, setTheme] = useState<StageTheme>("light");
  const [overlayId, setOverlayId] = useState<string | null>(null);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    readReducedMotion,
    () => false,
  );
  const motionPaused = paused || (reducedMotion && !allowMotion);
  const time = useLoaderClock(speed, motionPaused);
  const overlay = CARDS.find((card) => card.id === overlayId) ?? null;
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();

  useEffect(() => {
    if (!overlay) return;

    lastFocusRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOverlayId(null);
    };
    window.addEventListener("keydown", onKey);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      lastFocusRef.current?.focus();
    };
  }, [overlay]);

  const rootStyle = { "--ld-rate": String(speed) } as CSSProperties;

  return (
    <div
      className={styles.root}
      data-paused={motionPaused ? "true" : "false"}
      data-theme={theme}
      style={rootStyle}
    >
      <div className={styles.toolbar} role="toolbar" aria-label="Loader playback">
        <div className={styles.toolbarGroup}>
          <span className={styles.toolbarLabel}>Tempo</span>
          <div className={styles.choice} role="group" aria-label="Animation speed">
            {SPEEDS.map((value) => (
              <button
                key={value}
                type="button"
                className={styles.choiceButton}
                aria-pressed={speed === value}
                onClick={() => setSpeed(value)}
              >
                {value}x
              </button>
            ))}
          </div>
        </div>
        <div className={styles.toolbarGroup}>
          <span className={styles.toolbarLabel}>Motion</span>
          <button
            type="button"
            className={styles.choiceButton}
            aria-pressed={motionPaused}
            onClick={() => {
              if (motionPaused) {
                setPaused(false);
                setAllowMotion(true);
              } else {
                setPaused(true);
              }
            }}
          >
            {motionPaused ? "Play" : "Pause"}
          </button>
        </div>
        <div className={styles.toolbarGroup}>
          <span className={styles.toolbarLabel}>Stage</span>
          <div className={styles.choice} role="group" aria-label="Stage background">
            <button
              type="button"
              className={styles.choiceButton}
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
            >
              Light
            </button>
            <button
              type="button"
              className={styles.choiceButton}
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
            >
              Dark
            </button>
          </div>
        </div>
      </div>

      <ul className={styles.grid}>
        {CARDS.map((card) => (
          <li key={card.id} className={styles.card}>
            <div className={styles.stage} data-theme={theme}>
              <div className={styles.stageInner} aria-hidden="true">
                {card.render(time)}
              </div>
            </div>
            <p className={styles.badge}>{card.badge}</p>
            <h2 className={styles.cardTitle}>{card.title}</h2>
            <p className={styles.cardNote}>{card.note}</p>
            <button
              type="button"
              className={styles.previewButton}
              onClick={() => setOverlayId(card.id)}
            >
              Preview fullscreen overlay
            </button>
          </li>
        ))}
      </ul>

      {overlay ? (
        <div
          className={styles.overlay}
          data-theme={theme}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
        >
          <div className={styles.overlayStage} aria-hidden="true">
            {overlay.render(time)}
          </div>
          <p className={styles.badge}>{overlay.badge}</p>
          <h2 id={titleId} className={styles.overlayTitle}>
            {overlay.title}
          </h2>
          <p className={styles.overlayHint}>Press Esc or dismiss to return to the gallery.</p>
          <button
            ref={closeRef}
            type="button"
            className={styles.previewButton}
            onClick={() => setOverlayId(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}
    </div>
  );
}
