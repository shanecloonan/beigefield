"use client";

import { useId, type CSSProperties } from "react";
import { cycleProgress } from "./loader-clock";
import styles from "./loaders.module.css";

type LoaderProps = {
  time: number;
};

function polar(cx: number, cy: number, radius: number, angle: number) {
  const radians = ((angle - 90) * Math.PI) / 180;
  return {
    x: Number((cx + radius * Math.cos(radians)).toFixed(3)),
    y: Number((cy + radius * Math.sin(radians)).toFixed(3)),
  };
}

export function PercentageLoader({ time }: LoaderProps) {
  const progress = cycleProgress(time, 3.4, 0.7);
  const percent = Math.round(progress * 100);
  const radius = 34;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - progress);

  return (
    <div className={styles.percent}>
      <svg viewBox="0 0 80 80" aria-hidden="true">
        <circle className={styles.percentTrack} cx="40" cy="40" r={radius} />
        <circle
          className={styles.percentValue}
          cx="40"
          cy="40"
          r={radius}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          transform="rotate(-90 40 40)"
        />
      </svg>
      <span className={styles.percentReadout}>{percent}%</span>
    </div>
  );
}

export function GlobeLoader() {
  return (
    <div className={styles.globe} aria-hidden="true">
      <div className={styles.globeSphere}>
        {[0, 30, 60, 90, 120, 150].map((angle) => (
          <span
            key={angle}
            className={styles.globeMeridian}
            style={{ "--m": `${angle}deg` } as CSSProperties}
          />
        ))}
        <span className={`${styles.globeParallel} ${styles.globeParallelHigh}`} />
        <span className={`${styles.globeParallel} ${styles.globeParallelEq}`} />
        <span className={`${styles.globeParallel} ${styles.globeParallelLow}`} />
        <span className={styles.globeAxis} />
      </div>
    </div>
  );
}

export function TimerLoader({ time }: LoaderProps) {
  const minutes = Math.floor(time / 60);
  const seconds = time % 60;
  const whole = Math.floor(seconds);
  const tenths = Math.floor((seconds - whole) * 10);
  const stamp = `${String(minutes).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${tenths}`;
  const sweep = (time % 60) * 6;

  return (
    <div className={styles.timer}>
      <svg viewBox="0 0 88 88" aria-hidden="true">
        <circle className={styles.timerTrack} cx="44" cy="44" r="36" />
        {Array.from({ length: 12 }, (_, index) => {
          const inner = polar(44, 44, 30, index * 30);
          const outer = polar(44, 44, 35, index * 30);
          return (
            <line
              key={index}
              className={styles.timerTick}
              x1={inner.x}
              y1={inner.y}
              x2={outer.x}
              y2={outer.y}
            />
          );
        })}
        <line
          className={styles.timerHand}
          x1="44"
          y1="44"
          x2="44"
          y2="16"
          transform={`rotate(${sweep} 44 44)`}
        />
        <circle className={styles.timerHub} cx="44" cy="44" r="2.2" />
      </svg>
      <span className={styles.timerReadout}>{stamp}</span>
    </div>
  );
}

export function ClassicLoader() {
  return (
    <div className={styles.classic} aria-hidden="true">
      {Array.from({ length: 12 }, (_, index) => (
        <span
          key={index}
          className={styles.classicSpoke}
          style={
            {
              transform: `rotate(${index * 30}deg)`,
              animationDelay: `${(-1.1 + index * (1.1 / 12)).toFixed(3)}s`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

export function ModernLoader() {
  return (
    <div className={styles.modern} aria-hidden="true">
      <svg viewBox="0 0 80 80">
        <circle className={styles.modernTrack} cx="40" cy="40" r="28" />
        <circle className={`${styles.modernArc} ${styles.modernArcA}`} cx="40" cy="40" r="28" />
        <circle className={`${styles.modernArc} ${styles.modernArcB}`} cx="40" cy="40" r="20" />
      </svg>
    </div>
  );
}

export function KineticLoader({ time }: LoaderProps) {
  return (
    <div className={styles.kinetic} aria-hidden="true">
      {Array.from({ length: 15 }, (_, index) => {
        const period = 2.15 + index * 0.09;
        const y = Math.sin((time / period) * Math.PI * 2) * 26;
        const scale = 0.72 + (Math.sin((time / period) * Math.PI * 2) + 1) * 0.18;
        return (
          <span
            key={index}
            className={styles.kineticDot}
            style={{ transform: `translateY(${y.toFixed(2)}px) scale(${scale.toFixed(3)})` }}
          />
        );
      })}
    </div>
  );
}

export function FancyLoader() {
  const ticks = Array.from({ length: 60 }, (_, index) => {
    const major = index % 5 === 0;
    const inner = polar(50, 50, major ? 38 : 41, index * 6);
    const outer = polar(50, 50, 45, index * 6);
    return (
      <line
        key={index}
        className={major ? styles.fancyTickMajor : styles.fancyTick}
        x1={inner.x}
        y1={inner.y}
        x2={outer.x}
        y2={outer.y}
      />
    );
  });

  return (
    <div className={styles.fancy} aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <g className={styles.fancyOuter}>{ticks}</g>
        <circle className={styles.fancyRing} cx="50" cy="50" r="32" />
        <g className={styles.fancyInner}>
          <circle className={styles.fancyInnerRing} cx="50" cy="50" r="24" />
          <polygon className={styles.fancyNeedle} points="50,28 53.2,50 50,54 46.8,50" />
        </g>
        <circle className={styles.fancyHub} cx="50" cy="50" r="3.2" />
        <circle className={styles.fancyShimmer} cx="50" cy="50" r="45" />
      </svg>
    </div>
  );
}

export function SimpleLoader() {
  return (
    <div className={styles.simple} aria-hidden="true">
      <span className={styles.simpleRing} />
      <span className={styles.simpleCore} />
    </div>
  );
}

export function GrecoTruckLoader({ time }: LoaderProps) {
  const progress = cycleProgress(time, 3.6, 0.5);
  const percent = Math.round(progress * 100);

  return (
    <div className={styles.grecoTruck}>
      <svg viewBox="0 0 240 108" aria-hidden="true">
        <rect className={styles.grecoDock} x="196" y="28" width="36" height="46" rx="1.5" />
        <rect className={styles.grecoDockDoor} x="202" y="36" width="24" height="38" />
        <text className={styles.grecoDockLabel} x="214" y="24" textAnchor="middle">
          BAY 04
        </text>
        <g className={styles.grecoRoadMarks}>
          {Array.from({ length: 10 }, (_, index) => (
            <rect key={index} x={index * 28} y="86" width="16" height="3" rx="1" />
          ))}
        </g>
        <line className={styles.grecoRoad} x1="0" y1="84" x2="240" y2="84" />
        <g className={styles.grecoRig}>
          <rect className={styles.grecoTrailer} x="18" y="40" width="92" height="36" rx="2" />
          <rect className={styles.grecoTrailerStripe} x="18" y="54" width="92" height="6" />
          <text className={styles.grecoTrailerWord} x="64" y="52" textAnchor="middle">
            GRECO
          </text>
          <path className={styles.grecoCab} d="M112 50h28l16 16v10H112z" />
          <path className={styles.grecoCabWindow} d="M128 53h12l8 10h-20z" />
          <rect className={styles.grecoCabStripe} x="112" y="68" width="44" height="4" />
          <circle className={styles.grecoWheel} cx="40" cy="80" r="8" />
          <circle className={styles.grecoHubcap} cx="40" cy="80" r="3.2" />
          <circle className={styles.grecoWheel} cx="86" cy="80" r="8" />
          <circle className={styles.grecoHubcap} cx="86" cy="80" r="3.2" />
          <circle className={styles.grecoWheel} cx="140" cy="80" r="8" />
          <circle className={styles.grecoHubcap} cx="140" cy="80" r="3.2" />
        </g>
      </svg>
      <div className={styles.grecoMeter} aria-hidden="true">
        <span style={{ width: `${percent}%` }} />
      </div>
      <p className={styles.grecoCaption}>Docking {percent}%</p>
    </div>
  );
}

export function GrecoCrestLoader() {
  const uid = useId().replace(/:/g, "");

  return (
    <div className={styles.grecoCrest} aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <defs>
          <linearGradient id={`${uid}-shine`} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0%" stopColor="rgb(255 255 255 / 0)" />
            <stop offset="50%" stopColor="rgb(255 255 255 / 42%)" />
            <stop offset="100%" stopColor="rgb(255 255 255 / 0)" />
          </linearGradient>
          <clipPath id={`${uid}-seal`}>
            <circle cx="60" cy="60" r="46" />
          </clipPath>
        </defs>
        <circle className={styles.crestOuter} cx="60" cy="60" r="52" />
        <g className={styles.crestTicks}>
          {Array.from({ length: 24 }, (_, index) => {
            const inner = polar(60, 60, 47, index * 15);
            const outer = polar(60, 60, 51.5, index * 15);
            return (
              <line
                key={index}
                x1={inner.x}
                y1={inner.y}
                x2={outer.x}
                y2={outer.y}
              />
            );
          })}
        </g>
        <circle className={styles.crestSeal} cx="60" cy="60" r="44" />
        <path className={styles.crestArch} d="M28 78c8-28 56-28 64 0" />
        <path className={styles.crestArchInner} d="M36 78c6-18 42-18 48 0" />
        <text className={styles.crestWord} x="60" y="58" textAnchor="middle">
          GRECO
        </text>
        <text className={styles.crestSub} x="60" y="72" textAnchor="middle">
          &amp; SONS
        </text>
        <g clipPath={`url(#${uid}-seal)`}>
          <rect
            className={styles.crestShine}
            x="-20"
            y="8"
            width="18"
            height="104"
            fill={`url(#${uid}-shine)`}
          />
        </g>
      </svg>
    </div>
  );
}

export function LiquidLoader({ time }: LoaderProps) {
  const uid = useId().replace(/:/g, "");
  const progress = cycleProgress(time, 4.2, 0.6);
  const percent = Math.round(progress * 100);
  const fillY = 78 - progress * 52;
  const waveShift = (time * 28) % 80;

  return (
    <div className={styles.liquid}>
      <svg viewBox="0 0 80 96" aria-hidden="true">
        <defs>
          <clipPath id={`${uid}-vessel`}>
            <path d="M22 10h36c2 0 4 2 4 4v58c0 10-8 18-18 18h-8c-10 0-18-8-18-18V14c0-2 2-4 4-4z" />
          </clipPath>
        </defs>
        <path
          className={styles.liquidVessel}
          d="M22 10h36c2 0 4 2 4 4v58c0 10-8 18-18 18h-8c-10 0-18-8-18-18V14c0-2 2-4 4-4z"
        />
        <g clipPath={`url(#${uid}-vessel)`}>
          <rect className={styles.liquidFill} x="16" y={fillY} width="48" height="80" />
          <g transform={`translate(${-waveShift} ${fillY - 6})`}>
            <path
              className={styles.liquidWave}
              d="M0 8c10 0 10-8 20-8s10 8 20 8 10-8 20-8 10 8 20 8 10-8 20-8 10 8 20 8v16H0z"
            />
            <path
              className={styles.liquidWaveBack}
              d="M0 10c10 0 10-7 20-7s10 7 20 7 10-7 20-7 10 7 20 7 10-7 20-7 10 7 20 7v16H0z"
            />
          </g>
        </g>
        <path
          className={styles.liquidRim}
          d="M22 10h36c2 0 4 2 4 4v58c0 10-8 18-18 18h-8c-10 0-18-8-18-18V14c0-2 2-4 4-4z"
        />
      </svg>
      <span className={styles.liquidReadout}>{percent}%</span>
    </div>
  );
}

export function TerminalLoader({ time }: LoaderProps) {
  const segments = 18;
  const progress = cycleProgress(time, 3.2, 0.55);
  const filled = Math.min(segments, Math.floor(progress * (segments + 0.001)));
  const hex = Math.round(progress * 255)
    .toString(16)
    .toUpperCase()
    .padStart(2, "0");

  return (
    <div className={styles.terminal}>
      <p className={styles.terminalHead}>LOAD 0x{hex}</p>
      <div className={styles.terminalBar} aria-hidden="true">
        {Array.from({ length: segments }, (_, index) => (
          <span
            key={index}
            className={styles.terminalSeg}
            data-on={index < filled ? "yes" : "no"}
          />
        ))}
      </div>
      <p className={styles.terminalFoot}>
        {String(filled).padStart(2, "0")}/{segments} SEG
      </p>
    </div>
  );
}
