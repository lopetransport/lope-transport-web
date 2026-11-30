"use client";

import { useEffect, useId, useRef, useState } from "react";
import { LOPE_PATHS, LOPE_STROKES, LOPE_VIEWBOX } from "./lope/lopeMarkPaths";

const STORAGE_KEY = "lope-intro-seen";
const DOCK_AT = 1450;
const DOCK_FOR = 650;
const DONE_AT = DOCK_AT + DOCK_FOR;
const EASE = "cubic-bezier(.76,0,.24,1)";
const TARGET_SELECTOR = ".lope-brand-link .signature-mark";

/**
 * The intro is built from the three original Lope wind-line paths. It paints
 * each stroke, then docks the mark into the live header logo.
 */
export default function LopePreloader() {
  const [done, setDone] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const bgRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");

  useEffect(() => {
    const root = rootRef.current;
    const bg = bgRef.current;
    const mark = markRef.current;
    const html = document.documentElement;
    if (!root || !bg || !mark) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let seen = false;
    try {
      seen = sessionStorage.getItem(STORAGE_KEY) === "1";
    } catch {
      // Storage can be unavailable in private browsing.
    }

    if (html.dataset.lopeIntro === "skip" || seen || reduce) {
      setDone(true);
      return;
    }

    try {
      sessionStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // The intro still works for this load if storage is unavailable.
    }

    html.classList.add("lope-intro-lock");
    root.classList.add("is-playing");
    const timers: number[] = [];
    const anims: Animation[] = [];
    let finished = false;

    const cleanupListeners = () => {
      window.removeEventListener("pointerdown", onSkip);
      window.removeEventListener("keydown", onSkip);
      window.removeEventListener("wheel", onSkip);
      window.removeEventListener("touchmove", onSkip);
    };

    const finish = (early: boolean) => {
      if (finished) return;
      finished = true;
      timers.forEach((timer) => window.clearTimeout(timer));
      cleanupListeners();
      const fade = root.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: early ? 200 : 150,
        easing: "linear",
        fill: "forwards",
      });
      fade.onfinish = () => {
        anims.forEach((animation) => animation.cancel());
        html.classList.remove("lope-intro-lock");
        setDone(true);
      };
    };

    const onSkip = () => finish(true);

    const dock = () => {
      root.classList.add("is-docking");
      const target = document.querySelector<HTMLElement>(TARGET_SELECTOR);
      if (!target) {
        finish(false);
        return;
      }

      const targetRect = target.getBoundingClientRect();
      const markRect = mark.getBoundingClientRect();
      const scale = Math.min(targetRect.width / markRect.width, targetRect.height / markRect.height);
      const tx = targetRect.left + (targetRect.width - markRect.width * scale) / 2 - markRect.left;
      const ty = targetRect.top + (targetRect.height - markRect.height * scale) / 2 - markRect.top;
      const ink = getComputedStyle(target).color || "#181818";

      anims.push(
        mark.animate(
          [
            { transform: "translate(0px, 0px) scale(1)", color: "#ffffff" },
            { transform: `translate(${tx}px, ${ty}px) scale(${scale})`, color: ink },
          ],
          { duration: DOCK_FOR, easing: EASE, fill: "forwards" },
        ),
      );

      const pad = 10;
      const width = window.innerWidth;
      const height = window.innerHeight;
      const clip = `inset(${targetRect.top - pad}px ${width - targetRect.right - pad}px ${height - targetRect.bottom - pad}px ${targetRect.left - pad}px round 8px)`;
      anims.push(
        bg.animate(
          [{ clipPath: "inset(0px 0px 0px 0px round 0px)" }, { clipPath: clip }],
          { duration: DOCK_FOR, easing: EASE, fill: "forwards" },
        ),
      );
    };

    timers.push(window.setTimeout(dock, DOCK_AT));
    timers.push(window.setTimeout(() => finish(false), DONE_AT));
    window.addEventListener("pointerdown", onSkip);
    window.addEventListener("keydown", onSkip);
    window.addEventListener("wheel", onSkip, { passive: true });
    window.addEventListener("touchmove", onSkip, { passive: true });

    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      cleanupListeners();
      anims.forEach((animation) => animation.cancel());
      html.classList.remove("lope-intro-lock");
    };
  }, []);

  if (done) return null;

  return (
    <div ref={rootRef} className="lope-intro" aria-hidden="true">
      <div ref={bgRef} className="lope-intro__bg" />
      <div ref={markRef} className="lope-intro__mark">
        <svg viewBox={LOPE_VIEWBOX} focusable="false">
          <defs>
            {LOPE_STROKES.map((stroke) => (
              <mask
                key={stroke}
                id={`lope-im-${uid}-${stroke}`}
                maskUnits="userSpaceOnUse"
                x="-200"
                y="-200"
                width="1800"
                height="1300"
              >
                <path
                  className={`lope-ib lope-ib--${stroke}`}
                  pathLength="1"
                  fill="none"
                  stroke="#ffffff"
                  d={LOPE_PATHS[stroke]}
                />
              </mask>
            ))}
          </defs>
          {LOPE_STROKES.map((stroke) => (
            <path
              key={stroke}
              className="lope-intro__ink"
              mask={`url(#lope-im-${uid}-${stroke})`}
              d={LOPE_PATHS[stroke]}
            />
          ))}
        </svg>
      </div>
      <p className="lope-intro__tag">GET LOADED</p>
      <button
        type="button"
        className="lope-intro__skip"
        onClick={() => window.dispatchEvent(new Event("pointerdown"))}
      >
        Skip intro
      </button>
    </div>
  );
}
