import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { RotateCcw, RotateCw, X } from 'lucide-react';

export interface RadialMenuEntry {
  id: string;
  label: string;
  icon: React.ReactNode;
  isActive?: boolean;
  variant?: 'default' | 'danger';
  dividerBefore?: boolean;
  onClick: () => void;
}

interface RadialPieMenuProps {
  isOpen: boolean;
  onClose: () => void;
  entries: RadialMenuEntry[];
  activeLabel?: string;
  anchorRef?: React.RefObject<HTMLElement | null>;
}

const VIEWBOX_SIZE = 560;
const CENTER = VIEWBOX_SIZE / 2;
const INNER_RADIUS = 56;
const OUTER_RADIUS = 260;
const ACCENT_ARC_RADIUS = 267;
const TICK_INNER_RADIUS = 270;
const TICK_OUTER_RADIUS = 276;
const SLICE_ANGLE = 19;
const VISIBLE_ARC_SPAN = 95;
const DIAL_TICKS = 40;

const degToRad = (deg: number) => (deg * Math.PI) / 180;
const radToDeg = (rad: number) => (rad * 180) / Math.PI;

const polarToCartesian = (cx: number, cy: number, r: number, deg: number) => {
  const rad = degToRad(deg);
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
};

const describeAnnularSector = (
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startDeg: number,
  endDeg: number
): string => {
  const sweep = Math.min(endDeg - startDeg, 359.5);
  const clampedEnd = startDeg + sweep;
  const p1 = polarToCartesian(cx, cy, rOuter, startDeg);
  const p2 = polarToCartesian(cx, cy, rOuter, clampedEnd);
  const p3 = polarToCartesian(cx, cy, rInner, clampedEnd);
  const p4 = polarToCartesian(cx, cy, rInner, startDeg);
  const largeArc = sweep > 180 ? 1 : 0;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rOuter} ${rOuter} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rInner} ${rInner} 0 ${largeArc} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
};

const describeArc = (
  cx: number,
  cy: number,
  r: number,
  startDeg: number,
  endDeg: number
): string => {
  const sweep = Math.min(endDeg - startDeg, 359.5);
  const clampedEnd = startDeg + sweep;
  const p1 = polarToCartesian(cx, cy, r, startDeg);
  const p2 = polarToCartesian(cx, cy, r, clampedEnd);
  const largeArc = sweep > 180 ? 1 : 0;

  return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
};

const normalizeAngleDelta = (delta: number): number => {
  let d = ((delta + 180) % 360 + 360) % 360 - 180;
  if (d < -180) d += 360;
  return d;
};

const clamp = (val: number, min: number, max: number) =>
  Math.min(max, Math.max(min, val));

export const RadialPieMenu: React.FC<RadialPieMenuProps> = ({
  isOpen,
  onClose,
  entries,
  anchorRef,
}) => {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  const [anchor, setAnchor] = useState<{ x: number; y: number }>({
    x: 34,
    y: 32,
  });
  const [viewport, setViewport] = useState<{ width: number; height: number }>(
    () => ({
      width: typeof window !== 'undefined' ? window.innerWidth : 1024,
      height: typeof window !== 'undefined' ? window.innerHeight : 768,
    })
  );

  const dragStateRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startX: number;
    startY: number;
    startPointerAngle: number;
    rawRotation: number;
    hasDragged: boolean;
  }>({
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    startPointerAngle: 0,
    rawRotation: 0,
    hasDragged: false,
  });

  const suppressClickUntilRef = useRef<number>(0);

  const count = Math.max(entries.length, 1);
  const totalSpanDeg = count * SLICE_ANGLE;
  const maxRot = 0;
  const minRot = Math.min(0, VISIBLE_ARC_SPAN - totalSpanDeg);
  const canRotate = minRot < maxRot;

  const measureAnchor = useCallback(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    setViewport({ width: vw, height: vh });

    const el = anchorRef?.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      setAnchor({
        x: Math.max(26, rect.left + rect.width / 2),
        y: Math.max(26, rect.top + rect.height / 2),
      });
    } else {
      setAnchor({ x: 34, y: 32 });
    }
  }, [anchorRef]);

  // Measure anchor and position the active slice cleanly inside the corner fan on open
  useEffect(() => {
    if (!isOpen) {
      setHoveredIndex(null);
      setIsDragging(false);
      return;
    }

    measureAnchor();
    const activeIdx = Math.max(
      0,
      entries.findIndex((e) => e.isActive)
    );
    const idealRot = 45 - (activeIdx + 0.5) * SLICE_ANGLE;
    const snappedSteps = Math.round(idealRot / SLICE_ANGLE);
    const targetRot = clamp(snappedSteps * SLICE_ANGLE, minRot, maxRot);
    setRotationDeg(targetRot);

    const handleResize = () => measureAnchor();
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleResize, { passive: true });
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize);
    };
  }, [isOpen, entries.length, minRot, maxRot, measureAnchor]);

  const rotateBySteps = useCallback(
    (steps: number) => {
      if (!canRotate) return;
      setRotationDeg((prev) =>
        clamp(
          Math.round(prev / SLICE_ANGLE) * SLICE_ANGLE + steps * SLICE_ANGLE,
          minRot,
          maxRot
        )
      );
    },
    [canRotate, minRot, maxRot]
  );

  // Keyboard controls: Escape to close, Arrows to spin the roulette
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        rotateBySteps(-1);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        rotateBySteps(1);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose, rotateBySteps]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    if (!canRotate) return;
    const target = e.target as HTMLElement;
    if (target.closest('[data-radial-control="true"]')) return;

    const startPointerAngle = radToDeg(
      Math.atan2(e.clientY - anchor.y, e.clientX - anchor.x)
    );

    dragStateRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startPointerAngle,
      rawRotation: rotationDeg,
      hasDragged: false,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);
    if (!drag.hasDragged && dist > 7) {
      drag.hasDragged = true;
      setIsDragging(true);
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture errors on synthetic events
      }
    }

    if (drag.hasDragged) {
      const currentAngle = radToDeg(
        Math.atan2(e.clientY - anchor.y, e.clientX - anchor.x)
      );
      const delta = normalizeAngleDelta(currentAngle - drag.startPointerAngle);
      drag.startPointerAngle = currentAngle;
      drag.rawRotation += delta;

      // Gentle rubber-band resistance past the start/end stops
      let nextRot = drag.rawRotation;
      if (nextRot > maxRot) {
        nextRot = maxRot + (nextRot - maxRot) * 0.25;
      } else if (nextRot < minRot) {
        nextRot = minRot + (nextRot - minRot) * 0.25;
      }
      setRotationDeg(nextRot);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;

    const wasDragged = drag.hasDragged;
    drag.active = false;
    drag.pointerId = null;
    drag.hasDragged = false;
    setIsDragging(false);

    if (wasDragged) {
      suppressClickUntilRef.current = Date.now() + 180;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore release errors
      }

      // Snap smoothly to nearest slim slice step within bounds
      setRotationDeg((prev) => {
        const clamped = clamp(prev, minRot, maxRot);
        const snapped = Math.round(clamped / SLICE_ANGLE) * SLICE_ANGLE;
        return clamp(snapped, minRot, maxRot);
      });
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!canRotate) return;
    if (Math.abs(e.deltaY) < 4 && Math.abs(e.deltaX) < 4) return;
    const dominant =
      Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    rotateBySteps(dominant > 0 ? -1 : 1);
  };

  const handleSliceActivate = (entry: RadialMenuEntry) => {
    if (Date.now() < suppressClickUntilRef.current) return;
    entry.onClick();
  };

  if (!isOpen || entries.length === 0) return null;

  const gapDeg = 1.0;
  const isCompact = viewport.width < 640;
  const maxMobileDiameter = Math.max(480, (viewport.width - anchor.x - 32) * 2);
  const wheelSizePx = isCompact ? Math.min(568, maxMobileDiameter) : 636;
  const scaleRatio = wheelSizePx / VIEWBOX_SIZE;
  const controlRadiusPx = (OUTER_RADIUS + 26) * scaleRatio;

  const ccwBtnPos = polarToCartesian(anchor.x, anchor.y, controlRadiusPx, 14);
  const cwBtnPos = polarToCartesian(anchor.x, anchor.y, controlRadiusPx, 76);

  const canRotateCcw = rotationDeg > minRot + 0.5;
  const canRotateCw = rotationDeg < maxRot - 0.5;

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu radial giratório de navegação"
      className="qhall-radial-backdrop fixed inset-0 z-[80] overflow-hidden"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      onWheel={handleWheel}
    >
      {/* Corner-Anchored Radial Roulette Stage */}
      <div
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        style={{
          left: `${anchor.x}px`,
          top: `${anchor.y}px`,
          width: `${wheelSizePx}px`,
          height: `${wheelSizePx}px`,
          touchAction: 'none',
        }}
        className={`qhall-radial-corner-stage fixed -translate-x-1/2 -translate-y-1/2 select-none ${
          canRotate
            ? isDragging
              ? 'cursor-grabbing'
              : 'cursor-grab'
            : 'cursor-default'
        }`}
      >
        {/* Rotating Rotor — SVG Slim Wedges + Rigidly Locked Radial Inline Labels */}
        <div
          style={{
            transform: `rotate(${rotationDeg.toFixed(2)}deg)`,
          }}
          className={`qhall-radial-rotor absolute inset-0 ${
            isDragging ? 'qhall-radial-rotor-dragging' : ''
          }`}
        >
          <svg
            viewBox={`0 0 ${VIEWBOX_SIZE} ${VIEWBOX_SIZE}`}
            className="w-full h-full overflow-visible"
            role="menu"
            aria-label="Navegação principal"
          >
            {/* Outer roulette dial ring */}
            <circle
              cx={CENTER}
              cy={CENTER}
              r={ACCENT_ARC_RADIUS}
              fill="none"
              className="qhall-radial-outer-ring"
              strokeWidth="1"
            />

            {/* Precision studio dial graduation ticks that spin with the roulette */}
            {Array.from({ length: DIAL_TICKS }).map((_, tIdx) => {
              const deg = (tIdx * 360) / DIAL_TICKS;
              const isMajor = tIdx % 5 === 0;
              const p1 = polarToCartesian(
                CENTER,
                CENTER,
                TICK_INNER_RADIUS,
                deg
              );
              const p2 = polarToCartesian(
                CENTER,
                CENTER,
                isMajor ? TICK_OUTER_RADIUS + 2 : TICK_OUTER_RADIUS,
                deg
              );
              return (
                <line
                  key={`tick-${tIdx}`}
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  strokeWidth={isMajor ? 1.5 : 1}
                  strokeLinecap="round"
                  className={
                    isMajor
                      ? 'qhall-radial-tick-major'
                      : 'qhall-radial-tick-minor'
                  }
                />
              );
            })}

            {entries.map((entry, idx) => {
              const rawStart = idx * SLICE_ANGLE;
              const rawEnd = rawStart + SLICE_ANGLE;
              const startDeg = rawStart + gapDeg / 2;
              const endDeg = rawEnd - gapDeg / 2;
              const midDeg = (rawStart + rawEnd) / 2;
              const isHovered = hoveredIndex === idx;
              const isDanger = entry.variant === 'danger';

              const popDist = isHovered ? 6 : entry.isActive ? 2.5 : 0;
              const offset = polarToCartesian(0, 0, popDist, midDeg);

              const sectorPath = describeAnnularSector(
                CENTER,
                CENTER,
                INNER_RADIUS,
                OUTER_RADIUS,
                startDeg,
                endDeg
              );
              const accentArcPath = describeArc(
                CENTER,
                CENTER,
                ACCENT_ARC_RADIUS,
                startDeg + 0.6,
                endDeg - 0.6
              );

              return (
                <g
                  key={entry.id}
                  role="menuitem"
                  tabIndex={0}
                  aria-label={entry.label}
                  aria-current={entry.isActive ? 'page' : undefined}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() =>
                    setHoveredIndex((prev) => (prev === idx ? null : prev))
                  }
                  onFocus={() => setHoveredIndex(idx)}
                  onBlur={() =>
                    setHoveredIndex((prev) => (prev === idx ? null : prev))
                  }
                  onClick={() => handleSliceActivate(entry)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSliceActivate(entry);
                    }
                  }}
                  style={{
                    transform: `translate(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px)`,
                  }}
                  className="qhall-radial-slice-group cursor-pointer outline-none"
                >
                  <path
                    d={sectorPath}
                    className={`qhall-radial-slice ${
                      isDanger
                        ? 'qhall-radial-slice-danger'
                        : entry.isActive
                          ? 'qhall-radial-slice-active'
                          : ''
                    } ${isHovered ? 'qhall-radial-slice-hovered' : ''}`}
                  />
                  {(entry.isActive || isHovered) && (
                    <path
                      d={accentArcPath}
                      fill="none"
                      strokeLinecap="round"
                      strokeWidth={entry.isActive ? 3.5 : 2.5}
                      className={
                        isDanger
                          ? 'qhall-radial-arc-danger'
                          : 'qhall-radial-arc-accent'
                      }
                    />
                  )}
                </g>
              );
            })}
          </svg>

          {/* Rigidly Locked Inline Radial Spokes: [Nome] then [Ícone], aligned to outer rim with zero clipping */}
          <div className="pointer-events-none absolute inset-0">
            {entries.map((entry, idx) => {
              const midDeg = (idx + 0.5) * SLICE_ANGLE;
              const isHovered = hoveredIndex === idx;
              const isDanger = entry.variant === 'danger';
              const popDist = isHovered ? 6 : entry.isActive ? 2.5 : 0;

              const worldAngle = midDeg + rotationDeg;
              const isInCornerWindow = worldAngle >= -8 && worldAngle <= 104;

              return (
                <div
                  key={`spoke-${entry.id}`}
                  style={{
                    left: '50%',
                    top: '50%',
                    width: `${(OUTER_RADIUS / VIEWBOX_SIZE) * 100}%`,
                    paddingLeft: `${((INNER_RADIUS + 14) / OUTER_RADIUS) * 100}%`,
                    paddingRight: '14px',
                    transformOrigin: '0% 50%',
                    transform: `translateY(-50%) rotate(${midDeg.toFixed(2)}deg) translateX(${(popDist * scaleRatio).toFixed(2)}px)`,
                    opacity: isInCornerWindow ? 1 : 0.25,
                  }}
                  className={`qhall-radial-spoke absolute flex items-center justify-end gap-2 ${
                    isDanger
                      ? 'qhall-radial-label-danger'
                      : entry.isActive
                        ? 'qhall-radial-label-active'
                        : isHovered
                          ? 'qhall-radial-label-hovered'
                          : ''
                  }`}
                >
                  <span className="qhall-radial-text text-[12px] sm:text-[13px] font-semibold leading-none tracking-tight whitespace-nowrap">
                    {entry.label}
                  </span>
                  <span className="qhall-radial-icon inline-flex items-center justify-center shrink-0">
                    {entry.icon}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Center Hub Axle anchored directly over the 3-line trigger */}
        <button
          type="button"
          data-radial-control="true"
          onClick={onClose}
          aria-label="Fechar menu radial"
          title="Fechar menu (Esc)"
          className="qhall-radial-hub absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[72px] h-[72px] sm:w-[82px] sm:h-[82px] rounded-full flex items-center justify-center cursor-pointer transition-transform duration-150 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
        >
          <X className="qhall-radial-hub-icon w-6 h-6 shrink-0" />
        </button>
      </div>

      {/* Tactile Rotary Step Controls along the visible outer arc */}
      {canRotate &&
        ccwBtnPos.x < viewport.width - 24 &&
        ccwBtnPos.y < viewport.height - 24 && (
          <button
            type="button"
            data-radial-control="true"
            disabled={!canRotateCw}
            onClick={() => rotateBySteps(1)}
            aria-label="Girar roleta no sentido horário"
            title="Girar para ver opções anteriores"
            style={{
              left: `${ccwBtnPos.x.toFixed(1)}px`,
              top: `${ccwBtnPos.y.toFixed(1)}px`,
            }}
            className="qhall-radial-spin-btn fixed -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 hover:scale-105 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <RotateCw className="w-4 h-4 shrink-0" />
          </button>
        )}

      {canRotate &&
        cwBtnPos.x < viewport.width - 24 &&
        cwBtnPos.y < viewport.height - 24 && (
          <button
            type="button"
            data-radial-control="true"
            disabled={!canRotateCcw}
            onClick={() => rotateBySteps(-1)}
            aria-label="Girar roleta no sentido anti-horário"
            title="Girar para ver mais opções"
            style={{
              left: `${cwBtnPos.x.toFixed(1)}px`,
              top: `${cwBtnPos.y.toFixed(1)}px`,
            }}
            className="qhall-radial-spin-btn fixed -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer transition-all duration-150 hover:scale-105 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-400"
          >
            <RotateCcw className="w-4 h-4 shrink-0" />
          </button>
        )}
    </div>
  );

  return createPortal(modalContent, document.body);
};
