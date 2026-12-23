"use client";

import {
  useEffect,
  useId,
  useMemo,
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
import {
  DotMatrixGlobeLoader,
  EqualizerWaveLoader,
  GrecoConvoyLoader,
  GrecoNightRunLoader,
  GrecoSecondsBarLoader,
  GrecoTruckSecondsLoader,
  GyroGlobeLoader,
  HelixWaveLoader,
  InkGlobeLoader,
  OrbitalGlobeLoader,
  RadarGlobeLoader,
  RippleWaveLoader,
  SilkWaveLoader,
  StandingWaveLoader,
} from "./loader-views-more";
import styles from "./loaders.module.css";

type Speed = 0.5 | 1 | 2;
type StageTheme = "light" | "dark";
type Category = "globes" | "waves" | "greco" | "other";
type Filter = "all" | Category;

type LoaderCard = {
  id: string;
  category: Category;
  badge: string;
  title: string;
  note: string;
  render: (time: number) => ReactNode;
};

const SPEEDS: Speed[] = [0.5, 1, 2];
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "globes", label: "Globes" },
  { id: "waves", label: "Waves" },
  { id: "greco", label: "Greco" },
  { id: "other", label: "Other" },
];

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
    category: "other",
    badge: "Percentage",
    title: "Ring counter",
    note: "A circular track fills from 0% to 100%, holds, then replays.",
    render: (time) => <PercentageLoader time={time} />,
  },
  {
    id: "globe",
    category: "globes",
    badge: "Globe",
    title: "Wireframe globe",
    note: "Meridians and parallels turn as a single wire sphere.",
    render: () => <GlobeLoader />,
  },
  {
    id: "globe-dots",
    category: "globes",
    badge: "Globe",
    title: "Dot-matrix globe",
    note: "A rotating sphere of dots with front-to-back scale and fade.",
    render: (time) => <DotMatrixGlobeLoader time={time} />,
  },
  {
    id: "globe-orbit",
    category: "globes",
    badge: "Globe",
    title: "Orbital arcs",
    note: "Great-circle routes and craft circling a wire globe.",
    render: (time) => <OrbitalGlobeLoader time={time} />,
  },
  {
    id: "globe-gyro",
    category: "globes",
    badge: "Globe",
    title: "Gyro astrolabe",
    note: "Nested gimbal rings counter-rotate around a meridian core.",
    render: () => <GyroGlobeLoader />,
  },
  {
    id: "globe-radar",
    category: "globes",
    badge: "Globe",
    title: "Radar scan",
    note: "A wire globe with a sweeping scan band and pulsing rings.",
    render: () => <RadarGlobeLoader />,
  },
  {
    id: "globe-ink",
    category: "globes",
    badge: "Globe",
    title: "Minimal ink",
    note: "Architectural meridians whose line weight slowly breathes.",
    render: () => <InkGlobeLoader />,
  },
  {
    id: "timer",
    category: "other",
    badge: "Seconds",
    title: "Elapsed timer",
    note: "A live stopwatch with a sweeping second hand.",
    render: (time) => <TimerLoader time={time} />,
  },
  {
    id: "classic",
    category: "other",
    badge: "Classic",
    title: "Spoke spinner",
    note: "Twelve fading spokes, the familiar radial wait.",
    render: () => <ClassicLoader />,
  },
  {
    id: "modern",
    category: "other",
    badge: "Modern",
    title: "Dual arc",
    note: "Two counter-rotating arcs with a quiet inner track.",
    render: () => <ModernLoader />,
  },
  {
    id: "kinetic",
    category: "other",
    badge: "Kinetic",
    title: "Pendulum wave",
    note: "Fifteen dots drift out of phase and fall back into line.",
    render: (time) => <KineticLoader time={time} />,
  },
  {
    id: "fancy",
    category: "other",
    badge: "Fancy",
    title: "Compass dial",
    note: "A horology-style dial with ticks, a needle, and a slow shimmer.",
    render: () => <FancyLoader />,
  },
  {
    id: "simple",
    category: "other",
    badge: "Simple",
    title: "Hairline breath",
    note: "A single ring that inhales and exhales.",
    render: () => <SimpleLoader />,
  },
  {
    id: "greco-truck",
    category: "greco",
    badge: "Greco",
    title: "Highway semi",
    note: "A Greco rig cruises a scrolling road with spinning wheels.",
    render: () => <GrecoTruckLoader />,
  },
  {
    id: "greco-crest",
    category: "greco",
    badge: "Greco",
    title: "Bridge / crest",
    note: "The Greco seal, with a bridge arch and a passing highlight.",
    render: () => <GrecoCrestLoader />,
  },
  {
    id: "greco-convoy",
    category: "greco",
    badge: "Greco",
    title: "Highway convoy",
    note: "Two Greco semis run a dashed highway with speed lines.",
    render: () => <GrecoConvoyLoader />,
  },
  {
    id: "greco-truck-seconds",
    category: "greco",
    badge: "Greco",
    title: "Semi + seconds",
    note: "A Greco truck crosses a segmented bar beside a live seconds clock.",
    render: (time) => <GrecoTruckSecondsLoader time={time} />,
  },
  {
    id: "greco-seconds-bar",
    category: "greco",
    badge: "Greco",
    title: "Segmented seconds",
    note: "A red, white, and navy block bar with a live seconds readout.",
    render: (time) => <GrecoSecondsBarLoader time={time} />,
  },
  {
    id: "greco-night",
    category: "greco",
    badge: "Greco",
    title: "Night-run semi",
    note: "A Greco rig with a headlight cone, road markers, and a seconds strip.",
    render: (time) => <GrecoNightRunLoader time={time} />,
  },
  {
    id: "liquid",
    category: "waves",
    badge: "Wave",
    title: "Liquid fill",
    note: "A vessel fills with a moving wave and a live percentage.",
    render: (time) => <LiquidLoader time={time} />,
  },
  {
    id: "wave-helix",
    category: "waves",
    badge: "Wave",
    title: "Double helix",
    note: "Two counter-phase strands twist with depth and connecting rungs.",
    render: (time) => <HelixWaveLoader time={time} />,
  },
  {
    id: "wave-silk",
    category: "waves",
    badge: "Wave",
    title: "Layered silk",
    note: "Four translucent sine ribbons drift at slightly different speeds.",
    render: (time) => <SilkWaveLoader time={time} />,
  },
  {
    id: "wave-eq",
    category: "waves",
    badge: "Wave",
    title: "Harmonic equalizer",
    note: "Vertical bars ripple under a traveling sine envelope.",
    render: (time) => <EqualizerWaveLoader time={time} />,
  },
  {
    id: "wave-ripple",
    category: "waves",
    badge: "Wave",
    title: "Concentric ripple",
    note: "Staggered sonar rings expand and fade from a quiet core.",
    render: () => <RippleWaveLoader />,
  },
  {
    id: "wave-standing",
    category: "waves",
    badge: "Wave",
    title: "Standing interference",
    note: "A harmonic dot grid rises and falls as two crests interfere.",
    render: (time) => <StandingWaveLoader time={time} />,
  },
  {
    id: "terminal",
    category: "other",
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
  const [filter, setFilter] = useState<Filter>("all");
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
  const visibleCards = useMemo(
    () => (filter === "all" ? CARDS : CARDS.filter((card) => card.category === filter)),
    [filter],
  );
  const counts = useMemo(() => {
    const next = { all: CARDS.length, globes: 0, waves: 0, greco: 0, other: 0 };
    for (const card of CARDS) next[card.category] += 1;
    return next;
  }, []);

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

      <div className={styles.filters} role="group" aria-label="Loader categories">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={styles.filterButton}
            aria-pressed={filter === item.id}
            onClick={() => setFilter(item.id)}
          >
            {item.label} {counts[item.id]}
          </button>
        ))}
      </div>

      <ul className={styles.grid}>
        {visibleCards.map((card) => (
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
