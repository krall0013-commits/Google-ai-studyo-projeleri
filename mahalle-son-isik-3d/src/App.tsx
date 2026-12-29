import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import {
  finishBackendRun,
  recordBackendCheckpoint,
  startBackendRun,
} from './game/api';
import { CoastalStreetEngine } from './game/engine';
import { GameSnapshot, MoveInput } from './game/types';

const INITIAL_SNAPSHOT: GameSnapshot = {
  phase: 'title',
  discoveredCount: 0,
  totalNodes: 3,
  nodes: [],
  nearGenerator: false,
  nearBarrier: false,
  lanternFocused: false,
  generatorStarted: false,
  lampLit: false,
  powerProgress: 0,
  hintText: 'Anı Feneri ile karanlık sahil sokağındaki eski kablo izini takip edin.',
  muted: false,
  runId: null,
  contextLost: false,
};

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<CoastalStreetEngine | null>(null);
  const runIdRef = useRef<string | null>(null);
  const [snapshot, setSnapshot] = useState<GameSnapshot>(INITIAL_SNAPSHOT);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new CoastalStreetEngine(container, {
      onSnapshot: (next) => {
        setSnapshot(next);
      },
      onNodeDiscovered: ({ seq, id, label }) => {
        void recordBackendCheckpoint(runIdRef.current, seq, id, label);
      },
      onGeneratorActivated: () => {
        void finishBackendRun(runIdRef.current);
      },
    });
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const beginRunTracking = useCallback(() => {
    void startBackendRun().then((id) => {
      runIdRef.current = id;
      engineRef.current?.setRunId(id);
    });
  }, []);

  const handleStart = useCallback(() => {
    engineRef.current?.startGame();
    beginRunTracking();
  }, [beginRunTracking]);

  const handleRestart = useCallback(() => {
    engineRef.current?.restartGame();
    beginRunTracking();
  }, [beginRunTracking]);

  const handleMove = useCallback((input: MoveInput) => {
    engineRef.current?.setTouchMove(input);
  }, []);

  const handleLanternFocus = useCallback((focused: boolean) => {
    engineRef.current?.setLanternFocus(focused);
  }, []);

  const handleActivateGenerator = useCallback(() => {
    engineRef.current?.activateGenerator();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#08131d]">
      <div ref={mountRef} className="h-full w-full" />
      <GameHud
        snapshot={snapshot}
        onStart={handleStart}
        onRestart={handleRestart}
        onMove={handleMove}
        onLanternFocus={handleLanternFocus}
        onActivateGenerator={handleActivateGenerator}
        onToggleMute={handleToggleMute}
      />
    </main>
  );
};

export default App;
