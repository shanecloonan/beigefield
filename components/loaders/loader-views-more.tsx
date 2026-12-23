"use client";

import { useMemo, type CSSProperties } from "react";
import { cycleProgress } from "./loader-clock";
import { GrecoSemiMark } from "./loader-views";
import styles from "./loaders.module.css";

type LoaderProps = {
  time: number;
};

function formatSeconds(time: number) {
  const whole = Math.floor(time);
  const tenths = Math.floor((time - whole) * 10);
  return `${String(whole).padStart(2, "0")}.${tenths}s`;
}

function spherePoints(count: number) {
  const points: { x: number; y: number; z: number }[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let index = 0; index < count; index += 1) {
    const y = 1 - (index / (count - 1)) * 2;
    const radius = Math.sqrt(Math.max(0, 1 - y * y));
    const theta = golden * index;
    points.push({
      x: Math.cos(theta) * radius,
      y,
      z: Math.sin(theta) * radius,
    });
  }
  return points;
}

export function DotMatrixGlobeLoader({ time }: LoaderProps) {
  const source = useMemo(() => spherePoints(110), []);
  const spin = time * 0.85;
  const dots = source
    .map((point) => {
      const x = point.x * Math.cos(spin) + point.z * Math.sin(spin);
      const z = -point.x * Math.sin(spin) + point.z * Math.cos(spin);
      const depth = (z + 1) / 2;
      return {
        x: Number((50 + x * 34).toFixed(3)),
        y: Number((50 - point.y * 34).toFixed(3)),
        z,
        size: Number((0.7 + depth * 1.55).toFixed(3)),
        opacity: Number((0.16 + depth * 0.84).toFixed(3)),
      };
    })
    .sort((a, b) => a.z - b.z);

  return (
    <div className={styles.dotGlobe} aria-hidden="true">
      <svg viewBox="0 0 100 100">
        {dots.map((dot, index) => (
          <circle
            key={index}
            cx={dot.x}
            cy={dot.y}
            r={dot.size}
            opacity={dot.opacity}
          />
        ))}
      </svg>
    </div>
  );
}

export function OrbitalGlobeLoader({ time }: LoaderProps) {
  const flights = [
    { rx: 40, ry: 16, tilt: -18, speed: 1.15, delay: 0 },
    { rx: 36, ry: 22, tilt: 24, speed: 0.82, delay: 1.4 },
    { rx: 42, ry: 12, tilt: 8, speed: 1.4, delay: 2.2 },
  ];

  return (
    <div className={styles.orbitGlobe} aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <circle className={styles.orbitBody} cx="50" cy="50" r="26" />
        <ellipse className={styles.orbitMeridian} cx="50" cy="50" rx="12" ry="26" />
        <ellipse className={styles.orbitMeridian} cx="50" cy="50" rx="22" ry="26" />
        <ellipse className={styles.orbitParallel} cx="50" cy="50" rx="26" ry="9" />
        {flights.map((flight, index) => {
          const angle = time * flight.speed + flight.delay;
          const px = Number((50 + Math.cos(angle) * flight.rx).toFixed(3));
          const py = Number((50 + Math.sin(angle) * flight.ry).toFixed(3));
          return (
            <g key={index} transform={`rotate(${flight.tilt} 50 50)`}>
              <ellipse
                className={styles.orbitPath}
                cx="50"
                cy="50"
                rx={flight.rx}
                ry={flight.ry}
              />
              <circle className={styles.orbitCraft} cx={px} cy={py} r="2.1" />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function GyroGlobeLoader() {
  return (
    <div className={styles.gyro} aria-hidden="true">
      <span className={`${styles.gyroRing} ${styles.gyroRingA}`} />
      <span className={`${styles.gyroRing} ${styles.gyroRingB}`} />
      <span className={`${styles.gyroRing} ${styles.gyroRingC}`} />
      <span className={styles.gyroCore}>
        <span className={styles.gyroMeridian} />
        <span className={styles.gyroParallel} />
      </span>
    </div>
  );
}

export function RadarGlobeLoader() {
  return (
    <div className={styles.radarGlobe} aria-hidden="true">
      <div className={styles.radarSphere}>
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
      </div>
      <span className={styles.radarSweep} />
      <span className={styles.radarPulse} />
    </div>
  );
}

export function InkGlobeLoader() {
  return (
    <div className={styles.inkGlobe} aria-hidden="true">
      <svg viewBox="0 0 100 100">
        <circle className={styles.inkRim} cx="50" cy="50" r="34" />
        <ellipse className={`${styles.inkLine} ${styles.inkMeridianA}`} cx="50" cy="50" rx="14" ry="34" />
        <ellipse className={`${styles.inkLine} ${styles.inkMeridianB}`} cx="50" cy="50" rx="26" ry="34" />
        <line className={styles.inkLine} x1="50" y1="16" x2="50" y2="84" />
        <ellipse className={`${styles.inkLine} ${styles.inkParallel}`} cx="50" cy="38" rx="30" ry="8" />
        <ellipse className={`${styles.inkLine} ${styles.inkEq}`} cx="50" cy="50" rx="34" ry="10" />
        <ellipse className={`${styles.inkLine} ${styles.inkParallel}`} cx="50" cy="62" rx="30" ry="8" />
      </svg>
    </div>
  );
}

export function HelixWaveLoader({ time }: LoaderProps) {
  const strands = Array.from({ length: 22 }, (_, index) => {
    const phase = time * 2.1 + index * 0.42;
    const yA = Number((36 + Math.sin(phase) * 18).toFixed(3));
    const yB = Number((36 + Math.sin(phase + Math.PI) * 18).toFixed(3));
    const depthA = (Math.cos(phase) + 1) / 2;
    const depthB = (Math.cos(phase + Math.PI) + 1) / 2;
    return {
      x: Number((10 + index * 8.1).toFixed(3)),
      yA,
      yB,
      depthA: Number(depthA.toFixed(3)),
      depthB: Number(depthB.toFixed(3)),
    };
  });

  return (
    <div className={styles.helix} aria-hidden="true">
      <svg viewBox="0 0 190 72">
        {strands.map((node, index) => (
          <line
            key={`rung-${index}`}
            className={styles.helixRung}
            x1={node.x}
            y1={node.yA}
            x2={node.x}
            y2={node.yB}
            opacity={Number((0.25 + Math.max(node.depthA, node.depthB) * 0.45).toFixed(3))}
          />
        ))}
        {strands.map((node, index) => (
          <circle
            key={`a-${index}`}
            className={styles.helixDotA}
            cx={node.x}
            cy={node.yA}
            r={Number((1.3 + node.depthA * 1.5).toFixed(3))}
            opacity={Number((0.3 + node.depthA * 0.7).toFixed(3))}
          />
        ))}
        {strands.map((node, index) => (
          <circle
            key={`b-${index}`}
            className={styles.helixDotB}
            cx={node.x}
            cy={node.yB}
            r={Number((1.3 + node.depthB * 1.5).toFixed(3))}
            opacity={Number((0.3 + node.depthB * 0.7).toFixed(3))}
          />
        ))}
      </svg>
    </div>
  );
}

function silkPath(amplitude: number, wavelength: number, phase: number) {
  const points = Array.from({ length: 25 }, (_, index) => {
    const x = index * 8;
    const y = 36 + Math.sin((x / wavelength) * Math.PI * 2 + phase) * amplitude;
    return `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(2)}`;
  });
  return points.join(" ");
}

export function SilkWaveLoader({ time }: LoaderProps) {
  return (
    <div className={styles.silk} aria-hidden="true">
      <svg viewBox="0 0 192 72">
        <path className={`${styles.silkRibbon} ${styles.silkA}`} d={silkPath(12, 48, time * 1.4)} />
        <path className={`${styles.silkRibbon} ${styles.silkB}`} d={silkPath(16, 56, time * 1.05 + 0.8)} />
        <path className={`${styles.silkRibbon} ${styles.silkC}`} d={silkPath(10, 40, time * 1.7 + 1.6)} />
        <path className={`${styles.silkRibbon} ${styles.silkD}`} d={silkPath(14, 64, time * 0.9 + 2.2)} />
      </svg>
    </div>
  );
}

export function EqualizerWaveLoader({ time }: LoaderProps) {
  return (
    <div className={styles.equalizer} aria-hidden="true">
      {Array.from({ length: 18 }, (_, index) => {
        const envelope = (Math.sin(time * 2.4 - index * 0.42) + 1) / 2;
        const height = 10 + envelope * 38;
        return (
          <span
            key={index}
            className={styles.equalizerBar}
            style={{ height: `${height.toFixed(2)}px` }}
          />
        );
      })}
    </div>
  );
}

export function RippleWaveLoader() {
  return (
    <div className={styles.ripple} aria-hidden="true">
      <span className={styles.rippleRing} />
      <span className={styles.rippleRing} />
      <span className={styles.rippleRing} />
      <span className={styles.rippleRing} />
      <span className={styles.rippleCore} />
    </div>
  );
}

export function StandingWaveLoader({ time }: LoaderProps) {
  const cols = 11;
  const rows = 5;
  return (
    <div className={styles.standing} aria-hidden="true">
      {Array.from({ length: rows * cols }, (_, index) => {
        const col = index % cols;
        const row = Math.floor(index / cols);
        const x = (col / (cols - 1)) * Math.PI * 2;
        const y = Math.sin(x) * Math.cos(time * 2.2) * 10 + Math.sin(x * 2 + time * 1.4) * 4;
        const lift = y + (row - 2) * 0.4;
        return (
          <span
            key={index}
            className={styles.standingDot}
            style={{ transform: `translateY(${lift.toFixed(2)}px)` }}
          />
        );
      })}
    </div>
  );
}

export function GrecoConvoyLoader() {
  return (
    <div className={styles.grecoTruck}>
      <svg viewBox="0 0 260 112" aria-hidden="true">
        <g className={styles.grecoSpeedLines}>
          <line x1="8" y1="28" x2="46" y2="28" />
          <line x1="18" y1="36" x2="62" y2="36" />
          <line x1="4" y1="44" x2="38" y2="44" />
        </g>
        <g className={styles.grecoRoadMarks}>
          {Array.from({ length: 12 }, (_, index) => (
            <rect key={index} x={index * 28} y="90" width="16" height="3" rx="1" />
          ))}
        </g>
        <line className={styles.grecoRoad} x1="0" y1="88" x2="260" y2="88" />
        <g className={styles.grecoConvoyRear} transform="translate(-8 6) scale(0.78)">
          <GrecoSemiMark />
        </g>
        <g className={styles.grecoDrive}>
          <GrecoSemiMark />
        </g>
      </svg>
      <p className={styles.grecoCaption}>Highway convoy</p>
    </div>
  );
}

export function GrecoTruckSecondsLoader({ time }: LoaderProps) {
  const segments = 16;
  const progress = cycleProgress(time, 4.4, 0.4);
  const filled = Math.min(segments, Math.floor(progress * (segments + 0.001)));
  const truckX = 8 + progress * 118;

  return (
    <div className={styles.grecoCombo}>
      <svg viewBox="0 0 240 92" aria-hidden="true">
        <g transform={`translate(${truckX.toFixed(2)} 0) scale(0.72)`}>
          <GrecoSemiMark />
        </g>
        <line className={styles.grecoRoad} x1="8" y1="78" x2="232" y2="78" />
      </svg>
      <div className={styles.grecoSegBar} aria-hidden="true">
        {Array.from({ length: segments }, (_, index) => (
          <span key={index} data-on={index < filled ? "yes" : "no"} />
        ))}
      </div>
      <p className={styles.grecoSeconds}>{formatSeconds(time)}</p>
    </div>
  );
}

export function GrecoSecondsBarLoader({ time }: LoaderProps) {
  const segments = 18;
  const progress = cycleProgress(time, 3.8, 0.45);
  const filled = Math.min(segments, Math.floor(progress * (segments + 0.001)));

  return (
    <div className={styles.grecoCombo}>
      <div className={styles.grecoStripe} aria-hidden="true">
        <span />
        <strong>GRECO</strong>
        <span />
      </div>
      <div className={`${styles.grecoSegBar} ${styles.grecoSegBarWide}`} aria-hidden="true">
        {Array.from({ length: segments }, (_, index) => (
          <span key={index} data-on={index < filled ? "yes" : "no"} />
        ))}
      </div>
      <p className={styles.grecoSeconds}>{formatSeconds(time)}</p>
    </div>
  );
}

export function GrecoNightRunLoader({ time }: LoaderProps) {
  const segments = 14;
  const progress = cycleProgress(time, 4.1, 0.35);
  const filled = Math.min(segments, Math.floor(progress * (segments + 0.001)));

  return (
    <div className={`${styles.grecoTruck} ${styles.grecoNight}`}>
      <svg viewBox="0 0 240 108" aria-hidden="true">
        <g className={styles.grecoRoadMarks}>
          {Array.from({ length: 12 }, (_, index) => (
            <rect key={index} x={index * 28} y="86" width="16" height="3" rx="1" />
          ))}
        </g>
        <line className={styles.grecoRoad} x1="0" y1="84" x2="240" y2="84" />
        <g className={styles.grecoDrive}>
          <GrecoSemiMark night />
        </g>
      </svg>
      <div className={styles.grecoSegBar} aria-hidden="true">
        {Array.from({ length: segments }, (_, index) => (
          <span key={index} data-on={index < filled ? "yes" : "no"} />
        ))}
      </div>
      <p className={styles.grecoSeconds}>{formatSeconds(time)}</p>
    </div>
  );
}
