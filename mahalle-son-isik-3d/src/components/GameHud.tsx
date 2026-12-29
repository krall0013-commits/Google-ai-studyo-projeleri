import React, { useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Flame, Power, RotateCcw, Volume2, VolumeX } from 'lucide-react';
import { GameSnapshot, MoveInput } from '../game/types';

interface GameHudProps {
  snapshot: GameSnapshot;
  onStart: () => void;
  onRestart: () => void;
  onMove: (input: MoveInput) => void;
  onLanternFocus: (focused: boolean) => void;
  onActivateGenerator: () => void;
  onToggleMute: () => void;
}

const STICK_RADIUS = 44;

export const GameHud: React.FC<GameHudProps> = ({
  snapshot,
  onStart,
  onRestart,
  onMove,
  onLanternFocus,
  onActivateGenerator,
  onToggleMute,
}) => {
  const [controlsOpen, setControlsOpen] = useState(true);
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);
  const activePointerId = useRef<number | null>(null);

  const updateStick = (clientX: number, clientY: number) => {
    const pad = padRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > STICK_RADIUS) {
      dx = (dx / dist) * STICK_RADIUS;
      dy = (dy / dist) * STICK_RADIUS;
    }
    setKnobOffset({ x: dx, y: dy });
    onMove({
      x: dx / STICK_RADIUS,
      y: -dy / STICK_RADIUS,
    });
  };

  const handlePadPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointerId.current = e.pointerId;
    updateStick(e.clientX, e.clientY);
  };

  const handlePadPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    updateStick(e.clientX, e.clientY);
  };

  const handlePadPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointerId.current !== e.pointerId) return;
    activePointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove({ x: 0, y: 0 });
  };

  if (snapshot.contextLost) {
    return (
      <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-[#08131d]/95 p-6 text-center">
        <div className="max-w-sm space-y-3">
          <h2 className="font-display text-2xl font-semibold text-[#e8eef3]">
            Görüntü bağlamı kesildi
          </h2>
          <p className="text-sm text-[#9cb3c2]">
            Cihaz grafik belleğini yeniden başlatıyor. Gerekirse sayfayı yenileyin.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      <header className="flex items-start justify-between px-4 pt-4 sm:px-6 sm:pt-5">
        <div className="min-w-0">
          <div className="font-display text-lg font-semibold leading-tight tracking-tight text-[#f3f7fa] sm:text-xl">
            Mahalle: Son Işık
          </div>
          {snapshot.phase !== 'title' && (
            <div className="mt-1 flex items-center gap-2 text-xs text-[#a6bcc9] tabular-nums">
              <span>
                Kablo rotası {snapshot.discoveredCount} / {snapshot.totalNodes}
              </span>
              <span aria-hidden="true">·</span>
              <span>{snapshot.lampLit ? 'Lamba yanıyor' : 'Lamba sönük'}</span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={snapshot.muted ? 'Sesi aç' : 'Sesi kapat'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/85 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
          >
            {snapshot.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          {snapshot.phase !== 'title' && (
            <button
              type="button"
              onClick={onRestart}
              aria-label="Baştan başla"
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#2a4354] bg-[#0c1b26]/85 text-[#dce6ed] transition-colors hover:border-[#f59e0b]/60 hover:text-[#fde68a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f59e0b]"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          )}
        </div>
      </header>

      {snapshot.phase === 'title' && (
        <div className="pointer-events-auto mx-auto mb-10 w-[min(420px,92vw)] rounded-xl border border-[#274052] bg-[#091620]/88 p-5 text-center sm:mb-14 sm:p-6">
          <p className="text-xs font-medium tracking-wide text-[#e0a848]">
            Sahil sokağı prototipi
          </p>
          <h1 className="font-display mt-1.5 text-3xl font-semibold leading-tight text-[#f5f8fa] text-balance sm:text-4xl">
            Mahalle: Son Işık
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#b2c6d4]">
            Anı Feneri ile ıslak taşların altındaki eski kablo izini bulun, yeni duvarın yanından dolaşın ve sokak lambasını yeniden yakın.
          </p>
          <button
            type="button"
            onClick={onStart}
            className="mt-5 w-full rounded-lg bg-[#f59e0b] px-5 py-3 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] whitespace-nowrap"
          >
            Oyuna başla
          </button>
        </div>
      )}

      {snapshot.phase === 'completed' && (
        <div className="pointer-events-auto mx-auto mb-6 w-[min(400px,92vw)] rounded-xl border border-[#b47c22]/60 bg-[#0b1a25]/92 p-5 text-center">
          <h2 className="font-display text-2xl font-semibold text-[#fde68a]">
            Sokak lambası yeniden yandı
          </h2>
          <p className="mt-1.5 text-sm text-[#c4d4df]">
            Üç noktalı kablo rotası jeneratöre bağlandı. Mahallenin ilk ışığı kıyıya geri döndü.
          </p>
          <div className="mt-4 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="rounded-lg bg-[#f59e0b] px-5 py-2.5 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] whitespace-nowrap"
            >
              Tekrar oyna
            </button>
          </div>
        </div>
      )}

      {(snapshot.phase === 'playing' || snapshot.phase === 'powered') && (
        <div className="flex flex-col items-center gap-2 px-4 pb-4 sm:pb-5">
          {snapshot.nearGenerator && !snapshot.generatorStarted && (
            <button
              type="button"
              onClick={onActivateGenerator}
              className="pointer-events-auto mb-1 flex items-center gap-2 rounded-lg bg-[#f59e0b] px-5 py-3 text-sm font-semibold text-[#111921] transition-colors hover:bg-[#fbbf24] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#fde68a] whitespace-nowrap"
            >
              <Power className="h-4 w-4" />
              <span>Jeneratörü çalıştır</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setControlsOpen((prev) => !prev)}
            className="pointer-events-auto flex items-center gap-1 rounded-t-md border border-b-0 border-[#284050] bg-[#0b1924]/88 px-3 py-1 text-xs text-[#b0c4d1] hover:text-[#fde68a] whitespace-nowrap"
          >
            {controlsOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
            <span>{controlsOpen ? 'Kontrolleri gizle' : 'Kontrolleri göster'}</span>
          </button>

          {controlsOpen && (
            <div className="pointer-events-auto flex w-full max-w-[460px] flex-col gap-3 rounded-xl border border-[#284050] bg-[#0b1924]/90 p-3.5">
              <p className="text-center text-xs leading-snug text-[#c5d6e1]">
                {snapshot.hintText}
              </p>

              <div className="flex items-center justify-between gap-4 px-2">
                <div
                  ref={padRef}
                  onPointerDown={handlePadPointerDown}
                  onPointerMove={handlePadPointerMove}
                  onPointerUp={handlePadPointerUp}
                  onPointerCancel={handlePadPointerUp}
                  role="application"
                  aria-label="Yön kontrolü"
                  className="relative flex h-[96px] w-[96px] touch-none items-center justify-center rounded-full border border-[#325166] bg-[#102433]"
                >
                  <div
                    className="h-10 w-10 rounded-full border border-[#f59e0b]/65 bg-[#1e3a4d]"
                    style={{
                      transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
                    }}
                  />
                </div>

                <div className="flex flex-1 flex-col items-end gap-2">
                  <button
                    type="button"
                    onPointerDown={() => onLanternFocus(true)}
                    onPointerUp={() => onLanternFocus(false)}
                    onPointerLeave={() => onLanternFocus(false)}
                    onPointerCancel={() => onLanternFocus(false)}
                    className={`flex h-12 items-center gap-2 rounded-lg border px-4 text-sm font-medium transition-colors whitespace-nowrap ${
                      snapshot.lanternFocused
                        ? 'border-[#fbbf24] bg-[#f59e0b] text-[#111921]'
                        : 'border-[#335064] bg-[#112432] text-[#e7eef3] hover:border-[#f59e0b]/70'
                    }`}
                  >
                    <Flame className="h-4 w-4" />
                    <span>{snapshot.lanternFocused ? 'Fener güçlü' : 'Feneri büyüt'}</span>
                  </button>
                  <span className="text-[11px] text-[#8fa9b8]">
                    WASD · Boşluk: Fener · E: Etkileşim
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
