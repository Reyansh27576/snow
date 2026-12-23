/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './game/GameEngine';
import {
  CameraViewMode,
  DailyMission,
  GameState,
  GameStats,
  LevelConfig,
  VehicleUpgrades,
} from './types/game';
import { GAME_LEVELS, INITIAL_UPGRADES } from './game/constants';
import { DailyMissionManager } from './game/DailyMissions';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { UpgradeShop } from './components/UpgradeShop';
import { PauseModal } from './components/PauseModal';
import { VictoryModal } from './components/VictoryModal';
import { TouchControls } from './components/TouchControls';
import { DailyMissionsModal } from './components/DailyMissionsModal';
import { synthAudio } from './audio/synthAudio';

function detectTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  const [gameState, setGameState] = useState<GameState>('title');
  const [selectedLevel, setSelectedLevel] = useState<LevelConfig>(GAME_LEVELS[0]);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('isometric');
  const [isMuted, setIsMuted] = useState<boolean>(synthAudio.getMuted());
  const [upgrades, setUpgrades] = useState<VehicleUpgrades>({ ...INITIAL_UPGRADES });

  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(() => detectTouchDevice());
  const [showTouchControls, setShowTouchControls] = useState<boolean>(() => detectTouchDevice());
  const [missionsOpen, setMissionsOpen] = useState<boolean>(false);
  const [dailyMissions, setDailyMissions] = useState<DailyMission[]>(() =>
    new DailyMissionManager().getSnapshot()
  );

  const [stats, setStats] = useState<GameStats>({
    snowClearedSqMeters: 0,
    snowWeightClearedKg: 0,
    cozyCoins: 120,
    currentCombo: 0,
    highestCombo: 0,
    comboTimer: 0,
    comboMultiplier: 1,
    percentCleared: 0,
    livePercentCleared: 0,
    giftsFound: 0,
    driftsCleared: 0,
    timeElapsed: 0,
    isBoosting: false,
    boostFuel: 100,
    currentSpeed: 0,
    timeOfDay: {
      timeHours: 8.5,
      formattedTime: '08:30 AM',
      period: 'morning',
      periodName: 'Crisp Morning',
      lampGlowIntensity: 0,
    },
    weather: {
      type: 'gentle_flurry',
      name: 'Gentle Flurry',
      icon: 'snowflake',
      description: 'Light, peaceful flakes drifting on a calm winter breeze.',
      strategyTip: 'Clear wide roads and hunt buried gift boxes with ease.',
      snowDensity: 0.5,
      visibility: 0.011,
      windSpeed: 0.6,
      comboBonusMultiplier: 1.0,
      isIcyRoads: false,
    },
    weatherTimeRemaining: 40,
  });

  // Track touch capability changes (e.g., iPad keyboard dock / tablet rotation)
  useEffect(() => {
    const mq = window.matchMedia('(pointer: coarse)');
    const onChange = () => {
      const coarse = mq.matches || navigator.maxTouchPoints > 0;
      setIsTouchDevice(coarse);
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Mount Three.js Game Engine once
  useEffect(() => {
    if (!canvasContainerRef.current) return;

    const engine = new GameEngine(canvasContainerRef.current);
    engineRef.current = engine;
    setDailyMissions(engine.getDailyMissions());

    engine.onStatsUpdate = (newStats) => {
      setStats(newStats);
    };

    engine.onStateChange = (newState) => {
      setGameState(newState);
      if (newState === 'playing' || newState === 'garage' || newState === 'title') {
        setMissionsOpen(false);
      }
    };

    engine.onLevelCleared = (_level, endStats) => {
      setStats(endStats);
      setGameState('victory');
    };

    engine.onMissionsUpdate = (nextMissions) => {
      setDailyMissions(nextMissions);
    };

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Unlock Web Audio cleanly on first touch/click on iOS Safari & mobile browsers
  const unlockAudio = useCallback(() => {
    synthAudio.init();
    synthAudio.resume();
  }, []);

  const handleStartGame = useCallback(
    (level: LevelConfig) => {
      unlockAudio();
      if (!engineRef.current) return;
      setMissionsOpen(false);
      engineRef.current.applyLevel(level);
      engineRef.current.setGameState('playing');
      setGameState('playing');
    },
    [unlockAudio]
  );

  const handleToggleMute = useCallback(() => {
    unlockAudio();
    const muted = synthAudio.toggleMute();
    setIsMuted(muted);
  }, [unlockAudio]);

  const handleCameraToggle = useCallback(() => {
    if (!engineRef.current) return;
    const modes: CameraViewMode[] = ['isometric', 'chase', 'topdown'];
    const nextIdx = (modes.indexOf(cameraMode) + 1) % modes.length;
    const nextMode = modes[nextIdx];
    setCameraMode(nextMode);
    engineRef.current.setCameraMode(nextMode);
  }, [cameraMode]);

  const handlePause = useCallback(() => {
    if (!engineRef.current) return;
    engineRef.current.setGameState('paused');
    setGameState('paused');
  }, []);

  const handleResume = useCallback(() => {
    unlockAudio();
    if (!engineRef.current) return;
    engineRef.current.setGameState('playing');
    setGameState('playing');
  }, [unlockAudio]);

  const handleRestart = useCallback(() => {
    unlockAudio();
    if (!engineRef.current) return;
    engineRef.current.applyLevel(selectedLevel);
    engineRef.current.setGameState('playing');
    setGameState('playing');
  }, [selectedLevel, unlockAudio]);

  const handleOpenGarage = useCallback(() => {
    if (!engineRef.current) return;
    setMissionsOpen(false);
    engineRef.current.setGameState('garage');
    setGameState('garage');
  }, []);

  const handleCloseGarage = useCallback(() => {
    if (!engineRef.current) return;
    engineRef.current.setGameState('playing');
    setGameState('playing');
  }, []);

  const handleReturnToTitle = useCallback(() => {
    if (!engineRef.current) return;
    setMissionsOpen(false);
    engineRef.current.setGameState('title');
    setGameState('title');
  }, []);

  const handleBuyUpgrade = useCallback(
    (category: keyof VehicleUpgrades, nextLevel: number, cost: number) => {
      unlockAudio();
      if (!engineRef.current) return;
      const success = engineRef.current.buyUpgrade(category, nextLevel, cost);
      if (success) {
        setUpgrades({ ...engineRef.current.upgrades });
      }
    },
    [unlockAudio]
  );

  const handleNextLevel = useCallback(
    (nextLvl: LevelConfig) => {
      unlockAudio();
      setSelectedLevel(nextLvl);
      if (!engineRef.current) return;
      engineRef.current.applyLevel(nextLvl);
      engineRef.current.setGameState('playing');
      setGameState('playing');
    },
    [unlockAudio]
  );

  const handleClaimMission = useCallback(
    (missionId: string) => {
      unlockAudio();
      if (!engineRef.current) return;
      engineRef.current.claimDailyMission(missionId);
    },
    [unlockAudio]
  );

  const handleOpenMissions = useCallback(() => {
    if (engineRef.current) {
      setDailyMissions(engineRef.current.getDailyMissions());
      if (gameState === 'playing') {
        engineRef.current.setGameState('paused');
      }
    }
    setMissionsOpen(true);
  }, [gameState]);

  const handleCloseMissions = useCallback(() => {
    setMissionsOpen(false);
    if (engineRef.current && gameState === 'paused') {
      engineRef.current.setGameState('playing');
    }
  }, [gameState]);

  const handleJoystickChange = useCallback((x: number, y: number, active: boolean) => {
    engineRef.current?.setTouchJoystick(x, y, active);
  }, []);

  const handleBoostChange = useCallback(
    (held: boolean) => {
      if (held) unlockAudio();
      engineRef.current?.setTouchBoost(held);
    },
    [unlockAudio]
  );

  return (
    <div
      className="relative w-screen h-[100dvh] overflow-hidden bg-slate-950 font-sans select-none"
      onPointerDown={unlockAudio}
    >
      {/* Isolated WebGL 3D Canvas Mount Point */}
      <div ref={canvasContainerRef} className="absolute inset-0 w-full h-full touch-none" />

      {/* Title Screen Overlay */}
      {gameState === 'title' && (
        <TitleScreen
          onStart={handleStartGame}
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
          dailyMissions={dailyMissions}
          onClaimMission={handleClaimMission}
          onOpenMissions={handleOpenMissions}
          isTouchDevice={isTouchDevice}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* In-Game Heads Up Display (HUD) */}
      {(gameState === 'playing' || gameState === 'paused' || gameState === 'garage') && (
        <GameHUD
          level={selectedLevel}
          stats={stats}
          dailyMissions={dailyMissions}
          cameraMode={cameraMode}
          showTouchControls={showTouchControls}
          onToggleTouchControls={() => setShowTouchControls((prev) => !prev)}
          onCameraToggle={handleCameraToggle}
          onOpenGarage={handleOpenGarage}
          onOpenMissions={handleOpenMissions}
          onPause={handlePause}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Phone & iPad Multi-Touch Controls */}
      {gameState === 'playing' && showTouchControls && !missionsOpen && (
        <TouchControls
          onJoystickChange={handleJoystickChange}
          onBoostChange={handleBoostChange}
          boostFuel={stats.boostFuel}
          hasBoostUpgrade={upgrades.boostLevel > 0}
          isBoosting={stats.isBoosting}
        />
      )}

      {/* Daily Missions Modal */}
      {missionsOpen && (
        <DailyMissionsModal
          missions={dailyMissions}
          onClaimMission={handleClaimMission}
          onClose={handleCloseMissions}
        />
      )}

      {/* Upgrade Garage Modal */}
      {gameState === 'garage' && (
        <UpgradeShop
          upgrades={upgrades}
          cozyCoins={stats.cozyCoins}
          onBuyUpgrade={handleBuyUpgrade}
          onClose={handleCloseGarage}
        />
      )}

      {/* Pause Modal */}
      {gameState === 'paused' && !missionsOpen && (
        <PauseModal
          level={selectedLevel}
          cameraMode={cameraMode}
          onCameraToggle={handleCameraToggle}
          onResume={handleResume}
          onRestart={handleRestart}
          onOpenGarage={handleOpenGarage}
          onReturnToTitle={handleReturnToTitle}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* Victory Celebration Modal */}
      {gameState === 'victory' && (
        <VictoryModal
          level={selectedLevel}
          stats={stats}
          onNextLevel={handleNextLevel}
          onRestart={handleRestart}
          onOpenGarage={handleOpenGarage}
        />
      )}
    </div>
  );
}
