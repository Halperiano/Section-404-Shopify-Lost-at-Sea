
import { useCallback, useEffect, useRef, useState } from 'react';
import { WindowManager } from '../engine/WindowManager';
import { BodyWorld } from '../engine/physics/Bodies';
import { fontsReady } from '../styles/fonts';
import { SankEngine, pageUnit } from './SankEngine';
import { SoftWater } from './SoftWater';
import { WinterMode } from './winter/Winter';

const params = new URLSearchParams(location.search);
const MUTE = params.has('mute');
const PR = params.get('pr') ? Number(params.get('pr')) : undefined;
const WINTER = params.get('winter');

function stageSize() {
  return {
    w: Math.max(1, window.innerWidth),
    h: Math.max(1, window.innerHeight),
    scale: 1,
  };
}

function Icon({ d, size = 18 }: { d: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={d} />
    </svg>
  );
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="lv-a" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#7af2df" />
          <stop offset="1" stopColor="#4cc6f0" />
        </linearGradient>
      </defs>
      <g fill="none" stroke="url(#lv-a)" strokeLinecap="round">
        <path d="M3 11.5c3.3-3.4 6.7-3.4 10 0s6.7 3.4 10 0c2-2 4-2.6 6-1.6" strokeWidth="3.4" />
        <path d="M3 18.5c3.3-3.4 6.7-3.4 10 0s6.7 3.4 10 0c2-2 4-2.6 6-1.6" strokeWidth="2.7" opacity=".78" />
        <path d="M7 25c2.6-2.6 5.4-2.6 8 0s5.4 2.6 8 0" strokeWidth="2.1" opacity=".55" />
      </g>
    </svg>
  );
}

declare global {
  interface Window {
    sank: unknown;
  }
}

export function SankApp() {
  const stageRef = useRef<HTMLDivElement>(null);
  const winRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const winterWallRef = useRef<HTMLDivElement>(null);
  const snowBackRef = useRef<HTMLCanvasElement>(null);
  const snowFrontRef = useRef<HTMLCanvasElement>(null);
  const frostRef = useRef<HTMLCanvasElement>(null);
  const hazeRef = useRef<HTMLDivElement>(null);
  const hintRef = useRef<HTMLDivElement>(null);

  const engineRef = useRef<SankEngine | null>(null);
  const winterRef = useRef<WinterMode | null>(null);
  const wmRef = useRef<WindowManager | null>(null);

  const [stage] = useState(stageSize);
  const [muted, setMuted] = useState(MUTE);

  const toggleMute = useCallback(() => {
    const engine = engineRef.current;

    setMuted((current) => {
      const next = !current;
      engine?.audio.setMuted(next);
      return next;
    });
  }, []);

  // Full-screen aquarium initialization.
  // WindowManager is retained only as the coordinate adapter required by
  // SankEngine. It no longer represents a visible operating-system window.
  useEffect(() => {
    let disposed = false;

    const stageEl = stageRef.current!;
    const win = winRef.current!;
    const content = contentRef.current!;

    const wm = new WindowManager(win, stageEl);
    wmRef.current = wm;

    wm.phone = true;
    wm.chromeH = 0;
    wm.topInset = 0;
    wm.dockH = 0;
    wm.inset = { l: 0, r: 0, t: 0, b: 0 };

    let st = stageSize();

    const fit = () => {
      st = stageSize();

      stageEl.style.width = `${st.w}px`;
      stageEl.style.height = `${st.h}px`;
      stageEl.style.transform = 'none';

      wm.setStage(st.w, st.h, 1, 0);
      wm.place({
        x: 0,
        y: 0,
        w: st.w,
        h: st.h,
      });
    };

    const sizeContent = () => {
      content.style.width = `${wm.contentW}px`;
      content.style.height = `${wm.contentH}px`;

      content.style.setProperty(
        '--u',
        String(pageUnit(wm.contentW, wm.contentH, null)),
      );
    };

    wm.onChange = sizeContent;

    fit();

    const onResize = () => {
      fit();
    };

    window.addEventListener('resize', onResize);

    const initialize = async () => {
      await fontsReady();
      await BodyWorld.init();

      if (disposed) return;

      const engine = new SankEngine(
        wm,
        content,
        canvasRef.current!,
        st.w,
        st.h,
        MUTE,
        PR,
        null,
      );

      engineRef.current = engine;

      engine.onGrab = (on) => {
        content.classList.toggle('grabbing', on);
      };

      await engine.build();

      if (disposed) {
        engine.stop();
        return;
      }

      const winter = new WinterMode(engine, {
        wall: winterWallRef.current!,
        wallpaper: '',
        snowBack: snowBackRef.current!,
        snowFront: snowFrontRef.current!,
        frost: frostRef.current!,
        haze: hazeRef.current!,
        hint: hintRef.current!,
        dock: () => null,
        chromeH: 0,
        lake: { fade: 1 },
      });

      winter.snow.windowEdges = false;
      winter.onChange = () => {};

      engine.winter = winter;
      winterRef.current = winter;

      engine.start();

      if (WINTER === 'frozen') {
        engine.reset();
        void winter.start({ frozen: true });
      } else if (WINTER !== null) {
        void winter.start();
      }

      window.sank = {
        engine,
        wm,
        state: () => engine.debugState(),
        audioSelfTest: () => SoftWater.selfTest(),

        winter: {
          mode: winter,
          start: (options?: { frozen?: boolean }) => winter.start(options),
          thaw: (options?: { instant?: boolean }) => winter.thaw(options),
          setFreeze: (p: number, options?: { instant?: boolean }) =>
            winter.setFreeze(p, options),
          crack: (x: number, y: number, strength?: number) =>
            winter.crack(x, y, strength),
          shakeWindow: () => engine.sendWave(Math.random() < 0.5),
          ready: () => winter.loadWallpaper(),
          state: () => winter.state(),

          get freeze() {
            return winter.freeze;
          },
          get phase() {
            return winter.phase;
          },
          get stress() {
            return winter.stress;
          },
          get active() {
            return winter.active;
          },
        },
      };
    };

    void initialize();

    return () => {
      disposed = true;

      window.removeEventListener('resize', onResize);

      engineRef.current?.stop();
      engineRef.current = null;
      winterRef.current = null;
      wmRef.current = null;
    };
  }, []);

  // Direct interaction with the aquarium.
  // No window dragging, tilting, minimizing or maximizing.
  useEffect(() => {
    const content = contentRef.current!;

    let activeId = -1;

    const down = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button, a')) return;

      if (activeId !== -1 && e.pointerId !== activeId) return;

      if (engineRef.current?.pointerDown(e.clientX, e.clientY)) {
        activeId = e.pointerId;
        content.setPointerCapture(e.pointerId);
      }
    };

    const move = (e: PointerEvent) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (
        activeId !== -1
          ? e.pointerId !== activeId
          : e.pointerType !== 'mouse'
      ) {
        return;
      }

      engine.pointerMove(e.clientX, e.clientY);

      if (!engine.grab && e.pointerType === 'mouse') {
        content.classList.toggle(
          'grab',
          engine.isOverDigit(e.clientX, e.clientY),
        );
      }
    };

    const up = (e: PointerEvent) => {
      if (e.pointerId !== activeId) return;

      activeId = -1;
      engineRef.current?.pointerUp();
    };

    const leave = () => {
      if (engineRef.current) {
        engineRef.current.pointer.inside = false;
      }
    };

    const unlockAudio = () => {
      engineRef.current?.audio.unlock();
    };

    content.addEventListener('pointerdown', down);
    content.addEventListener('pointermove', move);
    content.addEventListener('pointerup', up);
    content.addEventListener('pointercancel', up);
    content.addEventListener('pointerleave', leave);

    window.addEventListener('pointerdown', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    window.addEventListener('touchend', unlockAudio);

    const preventContextMenu = (e: Event) => e.preventDefault();

    content.addEventListener('contextmenu', preventContextMenu);

    return () => {
      content.removeEventListener('pointerdown', down);
      content.removeEventListener('pointermove', move);
      content.removeEventListener('pointerup', up);
      content.removeEventListener('pointercancel', up);
      content.removeEventListener('pointerleave', leave);
      content.removeEventListener('contextmenu', preventContextMenu);

      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
      window.removeEventListener('touchend', unlockAudio);
    };
  }, []);

  return (
    <div className="lv-viewport">
      <div
        className="lv-stage"
        ref={stageRef}
        style={{
          width: stage.w,
          height: stage.h,
        }}
      >
        <div
          className="lv-wall lv-wall-winter"
          ref={winterWallRef}
        />

        <canvas
          className="lv-snow lv-snow-back"
          ref={snowBackRef}
          aria-hidden="true"
        />

        <div className="lv-win" ref={winRef}>
          <div className="lv-content" ref={contentRef}>
            <canvas
              ref={canvasRef}
              className="lv-gl"
            />

            <div className="lv-overlay">
              <header className="lv-nav">
                <a
                  className="lv-logo"
                  href="#"
                  onClick={(e) => e.preventDefault()}
                >
                  <Logo />
                  TideLab
                </a>

                <nav className="lv-links">
                  {['Explore', 'Experiments', 'Gallery', 'Docs'].map((label) => (
                    <a
                      key={label}
                      className="lv-link"
                      href="#"
                      onClick={(e) => e.preventDefault()}
                    >
                      {label}
                    </a>
                  ))}
                </nav>

                <button className="lv-signin">
                  Get Started
                  <Icon d="M5 12h14M13 6l6 6-6 6" />
                </button>
              </header>

              <h1 className="sr-only">Lost at Sea</h1>

              <p className="sr-only">
                Oops, 404. The page drifted away. Give it a shake and bring it back to shore.
              </p>

              <button
                className="lv-mute"
                onClick={toggleMute}
                aria-pressed={muted}
                aria-label={
                  muted
                    ? 'Turn the water sound on'
                    : 'Turn the water sound off'
                }
                title={muted ? 'Sound on' : 'Sound off'}
              >
                {muted ? (
                  <Icon d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16.5 9.5l5 5M21.5 9.5l-5 5" />
                ) : (
                  <Icon d="M4 9.5h3.5L12 5.5v13l-4.5-4H4zM16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />
                )}
              </button>
            </div>
          </div>

          <div
            className="lv-frost-haze"
            ref={hazeRef}
            aria-hidden="true"
          />

          <canvas
            className="lv-frost"
            ref={frostRef}
            aria-hidden="true"
          />
        </div>

        <canvas
          className="lv-snow lv-snow-front"
          ref={snowFrontRef}
          aria-hidden="true"
        />
      </div>
    </div>
  );
}
