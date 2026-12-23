"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { AUTH_COLORS, type CharacterMood } from "@/components/auth/poses";
import { cn } from "@/lib/utils";

const BASELINE_Y = 210;

// Dynamic path builders — bottom corners stay 100% locked flush on y = 210!
function rectCharPath(
  baseLeft: number,
  width: number,
  baseHeight: number,
  radius: number,
  bend: number,
  heightScale: number,
  squashX: number
) {
  const cx = baseLeft + width / 2;
  const hw = (width / 2) * squashX;
  const bl = cx - hw;
  const br = cx + hw;
  const topY = BASELINE_Y - baseHeight * heightScale;
  const midY = BASELINE_Y - baseHeight * heightScale * 0.52;
  const tl = bl + bend;
  const tr = br + bend;
  const sideBend = bend * 0.38;

  return [
    `M ${bl.toFixed(1)} ${BASELINE_Y}`,
    `Q ${(bl + sideBend).toFixed(1)} ${midY.toFixed(1)} ${tl.toFixed(1)} ${(topY + radius).toFixed(1)}`,
    `Q ${tl.toFixed(1)} ${topY.toFixed(1)} ${(tl + radius).toFixed(1)} ${topY.toFixed(1)}`,
    `L ${(tr - radius).toFixed(1)} ${topY.toFixed(1)}`,
    `Q ${tr.toFixed(1)} ${topY.toFixed(1)} ${tr.toFixed(1)} ${(topY + radius).toFixed(1)}`,
    `Q ${(br + sideBend).toFixed(1)} ${midY.toFixed(1)} ${br.toFixed(1)} ${BASELINE_Y}`,
    "Z",
  ].join(" ");
}

function domeCharPath(
  centerX: number,
  halfWidth: number,
  baseHeight: number,
  bend: number,
  heightScale: number,
  squashX: number
) {
  const hw = halfWidth * squashX;
  const bl = centerX - hw;
  const br = centerX + hw;
  const topY = BASELINE_Y - baseHeight * heightScale;
  const cpY = BASELINE_Y - baseHeight * heightScale * 1.18;
  return `M ${bl.toFixed(1)} ${BASELINE_Y} C ${(bl + bend * 0.25).toFixed(1)} ${cpY.toFixed(1)} ${(br + bend * 0.25).toFixed(1)} ${cpY.toFixed(1)} ${br.toFixed(1)} ${BASELINE_Y} Z`;
}

function archCharPath(
  baseLeft: number,
  width: number,
  baseHeight: number,
  bend: number,
  heightScale: number,
  squashX: number
) {
  const cx = baseLeft + width / 2;
  const hw = (width / 2) * squashX;
  const bl = cx - hw;
  const br = cx + hw;
  const r = hw;
  const shoulderY = BASELINE_Y - Math.max(24, (baseHeight - r) * heightScale);
  const topY = shoulderY - r * 1.05;
  const sideBend = bend * 0.35;
  const tl = bl + bend;
  const tr = br + bend;
  return [
    `M ${bl.toFixed(1)} ${BASELINE_Y}`,
    `Q ${(bl + sideBend).toFixed(1)} ${((BASELINE_Y + shoulderY) / 2).toFixed(1)} ${tl.toFixed(1)} ${shoulderY.toFixed(1)}`,
    `C ${tl.toFixed(1)} ${topY.toFixed(1)} ${tr.toFixed(1)} ${topY.toFixed(1)} ${tr.toFixed(1)} ${shoulderY.toFixed(1)}`,
    `Q ${(br + sideBend).toFixed(1)} ${((BASELINE_Y + shoulderY) / 2).toFixed(1)} ${br.toFixed(1)} ${BASELINE_Y}`,
    "Z",
  ].join(" ");
}

function mouthPath(
  cx: number,
  y: number,
  halfW: number,
  mood: CharacterMood
) {
  if (mood === "error" || mood === "password_hidden") {
    return `M ${cx - halfW} ${y + 3} Q ${cx} ${y - 4} ${cx + halfW} ${y + 3}`;
  }
  if (mood === "signin_success" || mood === "signup_success" || mood === "confirm_match") {
    return `M ${cx - halfW - 2} ${y - 1} Q ${cx} ${y + 11} ${cx + halfW + 2} ${y - 1}`;
  }
  if (mood === "confirm_mismatch") {
    return `M ${cx - halfW} ${y + 1} Q ${cx - 3} ${y - 2} ${cx} ${y + 1} Q ${cx + 3} ${y + 4} ${cx + halfW} ${y + 1}`;
  }
  if (mood === "pending" || mood === "password_visible") {
    return `M ${cx - halfW} ${y + 1} L ${cx + halfW} ${y + 1}`;
  }
  return `M ${cx - halfW} ${y} Q ${cx} ${y + 7} ${cx + halfW} ${y}`;
}

interface CharState {
  bend: number;
  height: number;
  squash: number;
  faceX: number;
  faceY: number;
  pupilX: number;
  pupilY: number;
  breathPhase: number;
}

export function CharacterStage({
  compact = false,
  mood = "idle",
  caretRatio = 0.5,
  className,
}: {
  compact?: boolean;
  mood?: CharacterMood;
  caretRatio?: number;
  className?: string;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const moodRef = useRef<CharacterMood>(mood);
  const caretRef = useRef<number>(caretRatio);
  const shakeOffsetRef = useRef<number>(0);

  const pathsRef = useRef<{
    tall: SVGPathElement | null;
    medium: SVGPathElement | null;
    dome: SVGPathElement | null;
    arch: SVGPathElement | null;
  }>({ tall: null, medium: null, dome: null, arch: null });

  const facesRef = useRef<{
    tall: SVGGElement | null;
    medium: SVGGElement | null;
    dome: SVGGElement | null;
    arch: SVGGElement | null;
  }>({ tall: null, medium: null, dome: null, arch: null });

  const pupilsRef = useRef<{
    tall: SVGGElement | null;
    medium: SVGGElement | null;
    dome: SVGGElement | null;
    arch: SVGGElement | null;
  }>({ tall: null, medium: null, dome: null, arch: null });

  const eyesRef = useRef<{
    tall: SVGGElement | null;
    medium: SVGGElement | null;
    dome: SVGGElement | null;
    arch: SVGGElement | null;
  }>({ tall: null, medium: null, dome: null, arch: null });

  const mouthsRef = useRef<{
    tall: SVGPathElement | null;
    medium: SVGPathElement | null;
    dome: SVGPathElement | null;
    arch: SVGPathElement | null;
  }>({ tall: null, medium: null, dome: null, arch: null });

  useEffect(() => {
    moodRef.current = mood;
    if (mood === "error") {
      const tl = gsap.timeline();
      tl.to(shakeOffsetRef, { current: -10, duration: 0.06, ease: "power2.out" })
        .to(shakeOffsetRef, { current: 10, duration: 0.08, ease: "power2.inOut" })
        .to(shakeOffsetRef, { current: -6, duration: 0.07, ease: "power2.inOut" })
        .to(shakeOffsetRef, { current: 0, duration: 0.1, ease: "power2.out" });
    }
  }, [mood]);

  useEffect(() => {
    caretRef.current = caretRatio;
  }, [caretRatio]);

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const states: Record<"tall" | "medium" | "dome" | "arch", CharState> = {
      tall: { bend: 0, height: 1, squash: 1, faceX: 0, faceY: 0, pupilX: 0, pupilY: 0, breathPhase: 0 },
      medium: { bend: 0, height: 1, squash: 1, faceX: 0, faceY: 0, pupilX: 0, pupilY: 0, breathPhase: 1.2 },
      dome: { bend: 0, height: 1, squash: 1, faceX: 0, faceY: 0, pupilX: 0, pupilY: 0, breathPhase: 2.1 },
      arch: { bend: 0, height: 1, squash: 1, faceX: 0, faceY: 0, pupilX: 0, pupilY: 0, breathPhase: 3.3 },
    };

    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };

    const onPointerMove = (e: PointerEvent) => {
      const stage = containerRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      pointerTarget.x = Math.max(-1, Math.min(1, (e.clientX - cx) / 360));
      pointerTarget.y = Math.max(-1, Math.min(1, (e.clientY - cy) / 280));
    };

    const onPointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
    };

    const blinkTimers: number[] = [];
    const keys: Array<"tall" | "medium" | "dome" | "arch"> = ["tall", "medium", "dome", "arch"];
    const scheduleBlink = (key: "tall" | "medium" | "dome" | "arch") => {
      const wait = 2500 + Math.random() * 3500;
      const timer = window.setTimeout(() => {
        const eyeEl = eyesRef.current[key];
        if (eyeEl && !(key === "dome" && moodRef.current === "password_visible")) {
          gsap.to(eyeEl, {
            scaleY: 0.08,
            transformOrigin: "center center",
            duration: 0.08,
            yoyo: true,
            repeat: 1,
            ease: "power1.inOut",
          });
        }
        scheduleBlink(key);
      }, wait);
      blinkTimers.push(timer);
    };
    if (!reduced) keys.forEach((k) => scheduleBlink(k));

    let t = 0;
    const tick = (_time: number, deltaMs: number) => {
      t += (deltaMs || 16) / 1000;
      pointerSmooth.x += (pointerTarget.x - pointerSmooth.x) * 0.12;
      pointerSmooth.y += (pointerTarget.y - pointerSmooth.y) * 0.12;

      const currentMood = moodRef.current;
      const caretBias = (caretRef.current - 0.5) * 2;
      const shake = shakeOffsetRef.current;

      const getTarget = (key: "tall" | "medium" | "dome" | "arch", idx: number) => {
        const bendPower = key === "tall" ? 18 : key === "medium" ? 12 : key === "arch" ? 10 : 8;
        const breath = reduced ? 0 : Math.sin(t * (1.5 + idx * 0.12) + states[key].breathPhase) * 0.015;

        let bend = pointerSmooth.x * bendPower + shake;
        let height = 1 + breath;
        let squash = 1;
        let pupilX = pointerSmooth.x * 2.8;
        let pupilY = pointerSmooth.y * 2.2;

        switch (currentMood) {
          case "name_phone":
            bend = (key === "tall" ? 14 : 9) + shake;
            pupilX = 2.6;
            pupilY = 0;
            break;
          case "email":
            bend = (key === "tall" ? 20 : key === "medium" ? 13 : 9) + shake;
            pupilX = 2.4 + caretBias * 1.1;
            pupilY = 0.8;
            break;
          case "password_hidden":
            bend = (key === "tall" ? -16 : -6) + shake;
            height = (key === "tall" ? 0.94 : 0.97) + breath;
            squash = key === "tall" ? 1.04 : 1.02;
            pupilX = -2.4;
            pupilY = 1;
            break;
          case "password_visible":
            bend = (key === "tall" ? -9 : -5) + shake;
            pupilX = -2.8;
            pupilY = -0.6;
            break;
          case "confirm_match":
            bend = shake;
            height = 1.05 + (reduced ? 0 : Math.abs(Math.sin(t * 5 + idx * 0.5)) * 0.04);
            squash = 0.97;
            pupilX = 1.4;
            pupilY = -0.4;
            break;
          case "confirm_mismatch":
            bend = (idx % 2 === 0 ? -8 : 8) + shake;
            height = 0.97 + breath;
            pupilX = 0;
            pupilY = 1;
            break;
          case "error":
            bend = shake * 1.1;
            height = 0.94 + breath;
            squash = 1.04;
            pupilX = 0;
            pupilY = 1.8;
            break;
          case "pending":
            bend = (reduced ? 0 : Math.sin(t * 1.1 + idx) * 4) + shake;
            pupilX = 0;
            pupilY = 0.4;
            break;
          case "submitting":
            height = 1 + (reduced ? 0 : Math.sin(t * 8 + idx * 0.9) * 0.055);
            squash = 1 - (reduced ? 0 : Math.sin(t * 8 + idx * 0.9) * 0.025);
            bend = shake;
            break;
          case "signin_success":
          case "signup_success":
            height = 1.07 + (reduced ? 0 : Math.abs(Math.sin(t * 6.5 + idx * 0.8)) * 0.07);
            squash = 0.95;
            bend = shake;
            pupilX = 0;
            pupilY = -1;
            break;
          default:
            break;
        }

        if (reduced) bend = 0;

        return {
          bend,
          height,
          squash,
          faceX: bend * 0.62,
          faceY: (1 - height) * 80,
          pupilX,
          pupilY,
        };
      };

      const renderChar = (key: "tall" | "medium" | "dome" | "arch", idx: number) => {
        const tgt = getTarget(key, idx);
        const s = states[key];
        const ease = reduced ? 0.4 : 0.11;
        s.bend += (tgt.bend - s.bend) * ease;
        s.height += (tgt.height - s.height) * ease;
        s.squash += (tgt.squash - s.squash) * ease;
        s.faceX += (tgt.faceX - s.faceX) * 0.14;
        s.faceY += (tgt.faceY - s.faceY) * 0.14;
        s.pupilX += (tgt.pupilX - s.pupilX) * 0.24;
        s.pupilY += (tgt.pupilY - s.pupilY) * 0.24;

        const pathEl = pathsRef.current[key];
        if (pathEl) {
          if (key === "tall") pathEl.setAttribute("d", rectCharPath(26, 86, 186, 18, s.bend, s.height, s.squash));
          if (key === "medium") pathEl.setAttribute("d", rectCharPath(118, 62, 148, 16, s.bend, s.height, s.squash));
          if (key === "dome") pathEl.setAttribute("d", domeCharPath(192, 68, 78, s.bend, s.height, s.squash));
          if (key === "arch") pathEl.setAttribute("d", archCharPath(266, 68, 114, s.bend, s.height, s.squash));
        }

        const faceEl = facesRef.current[key];
        if (faceEl) {
          faceEl.setAttribute("transform", `translate(${s.faceX.toFixed(2)}, ${s.faceY.toFixed(2)})`);
        }

        const pupilEl = pupilsRef.current[key];
        if (pupilEl) {
          pupilEl.setAttribute("transform", `translate(${s.pupilX.toFixed(2)}, ${s.pupilY.toFixed(2)})`);
        }

        const eyeEl = eyesRef.current[key];
        if (eyeEl && key === "dome") {
          eyeEl.style.transformBox = "fill-box";
          eyeEl.style.transformOrigin = "center center";
          eyeEl.style.transform = currentMood === "password_visible" ? "scaleY(0.12)" : "scaleY(1)";
        }

        const mouthEl = mouthsRef.current[key];
        if (mouthEl) {
          if (key === "tall") mouthEl.setAttribute("d", mouthPath(69, 86, 9, currentMood));
          if (key === "medium") mouthEl.setAttribute("d", mouthPath(149, 108, 7, currentMood));
          if (key === "dome") mouthEl.setAttribute("d", mouthPath(192, 184, 10, currentMood));
          if (key === "arch") mouthEl.setAttribute("d", mouthPath(300, 160, 7, currentMood));
        }
      };

      renderChar("tall", 0);
      renderChar("medium", 1);
      renderChar("dome", 2);
      renderChar("arch", 3);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    gsap.ticker.add(tick);

    return () => {
      blinkTimers.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      gsap.ticker.remove(tick);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={cn(
        "relative flex w-full items-end justify-center select-none",
        compact ? "h-[168px]" : "h-[285px]",
        className
      )}
    >
      <svg
        viewBox="0 0 360 220"
        className={cn(
          "h-full w-auto",
          compact ? "max-w-[300px]" : "max-w-[490px]"
        )}
        role="presentation"
      >
        {/* Soft peach arch INSIDE the SVG so its bottom sits 100% flush on y=210 */}
        <path
          d="M 12 210 C 12 68 348 68 348 210 Z"
          fill={AUTH_COLORS.peach}
          fillOpacity="0.52"
        />

        {/* 1. Tall character (back left): base locked at x=26..112, y=210 */}
        <g>
          <path
            ref={(el) => { pathsRef.current.tall = el; }}
            d={rectCharPath(26, 86, 186, 18, 0, 1, 1)}
            fill={AUTH_COLORS.deepTeal}
          />
          <g ref={(el) => { facesRef.current.tall = el; }}>
            <g ref={(el) => { eyesRef.current.tall = el; }}>
              <circle cx="55" cy="64" r="6.8" fill="#FFFFFF" />
              <circle cx="83" cy="64" r="6.8" fill="#FFFFFF" />
              <g ref={(el) => { pupilsRef.current.tall = el; }}>
                <circle cx="55" cy="64" r="2.9" fill={AUTH_COLORS.ink} />
                <circle cx="83" cy="64" r="2.9" fill={AUTH_COLORS.ink} />
              </g>
            </g>
            <path
              ref={(el) => { mouthsRef.current.tall = el; }}
              d={mouthPath(69, 86, 9, "idle")}
              stroke="#FFFFFF"
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>

        {/* 2. Medium character (raised so mouth clears Dome!): base locked at x=118..180, y=210 */}
        <g>
          <path
            ref={(el) => { pathsRef.current.medium = el; }}
            d={rectCharPath(118, 62, 148, 16, 0, 1, 1)}
            fill={AUTH_COLORS.ink}
          />
          <g ref={(el) => { facesRef.current.medium = el; }}>
            <g ref={(el) => { eyesRef.current.medium = el; }}>
              <circle cx="138" cy="88" r="5.5" fill="#FFFFFF" />
              <circle cx="160" cy="88" r="5.5" fill="#FFFFFF" />
              <g ref={(el) => { pupilsRef.current.medium = el; }}>
                <circle cx="138" cy="88" r="2.3" fill={AUTH_COLORS.ink} />
                <circle cx="160" cy="88" r="2.3" fill={AUTH_COLORS.ink} />
              </g>
            </g>
            <path
              ref={(el) => { mouthsRef.current.medium = el; }}
              d={mouthPath(149, 108, 7, "idle")}
              stroke="#FFFFFF"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>

        {/* 3. Dome character (foreground center): base locked at x=124..260, y=210 */}
        <g>
          <path
            ref={(el) => { pathsRef.current.dome = el; }}
            d={domeCharPath(192, 68, 78, 0, 1, 1)}
            fill={AUTH_COLORS.lime}
          />
          <g ref={(el) => { facesRef.current.dome = el; }}>
            <g ref={(el) => { eyesRef.current.dome = el; }}>
              <circle cx="174" cy="166" r="5.8" fill={AUTH_COLORS.ink} />
              <circle cx="210" cy="166" r="5.8" fill={AUTH_COLORS.ink} />
              <g ref={(el) => { pupilsRef.current.dome = el; }}>
                <circle cx="172.5" cy="164.5" r="1.8" fill="#FFFFFF" />
                <circle cx="208.5" cy="164.5" r="1.8" fill="#FFFFFF" />
              </g>
            </g>
            <path
              ref={(el) => { mouthsRef.current.dome = el; }}
              d={mouthPath(192, 184, 10, "idle")}
              stroke={AUTH_COLORS.ink}
              strokeWidth="3"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>

        {/* 4. Arch character (clean gap right): base locked at x=266..334, y=210 */}
        <g>
          <path
            ref={(el) => { pathsRef.current.arch = el; }}
            d={archCharPath(266, 68, 114, 0, 1, 1)}
            fill={AUTH_COLORS.white}
          />
          <g ref={(el) => { facesRef.current.arch = el; }}>
            <g ref={(el) => { eyesRef.current.arch = el; }}>
              <circle cx="289" cy="142" r="5.2" fill={AUTH_COLORS.ink} />
              <circle cx="311" cy="142" r="5.2" fill={AUTH_COLORS.ink} />
              <g ref={(el) => { pupilsRef.current.arch = el; }}>
                <circle cx="287.8" cy="140.8" r="1.6" fill="#FFFFFF" />
                <circle cx="309.8" cy="140.8" r="1.6" fill="#FFFFFF" />
              </g>
            </g>
            <path
              ref={(el) => { mouthsRef.current.arch = el; }}
              d={mouthPath(300, 160, 7, "idle")}
              stroke={AUTH_COLORS.ink}
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        </g>

        {/* Crisp shared ground baseline y=210 drawn right along the exact bottom edge */}
        <line
          x1="8"
          y1={BASELINE_Y}
          x2="352"
          y2={BASELINE_Y}
          stroke="#142326"
          strokeOpacity="0.22"
          strokeWidth="2.5"
          strokeLinecap="round"
        />
      </svg>
    </div>
  );
}
