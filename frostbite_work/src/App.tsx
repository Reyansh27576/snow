/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, useCallback } from 'react';
import { GameEngine } from './game/GameEngine';
import { CameraViewMode, GameState, GameStats, LevelConfig, VehicleUpgrades } from './types/game';
import { GAME_LEVELS, INITIAL_UPGRADES } from './game/constants';
import { TitleScreen } from './components/TitleScreen';
import { GameHUD } from './components/GameHUD';
import { UpgradeShop } from './components/UpgradeShop';
import { PauseModal } from './components/PauseModal';
import { VictoryModal } from './components/VictoryModal';
import { synthAudio } from './audio/synthAudio';

export default function App() {
  const canvasContainerRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);

  // React State for UI overlays only (isolated from WebGL 60fps loop)
  const [gameState, setGameState] = useState<GameState>('title');
  const [selectedLevel, setSelectedLevel] = useState<LevelConfig>(GAME_LEVELS[0]);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('isometric');
  const [isMuted, setIsMuted] = useState<boolean>(synthAudio.getMuted());
  const [upgrades, setUpgrades] = useState<VehicleUpgrades>({ ...INITIAL_UPGRADES });

  const [stats, setStats] = useState<GameStats>({
    snowClearedSqMeters: 0,
    snowWeightClearedKg: 0,
    cozyCoins: 120,
    currentCombo: 0,
    highestCombo: 0,
    comboTimer: 0,
    comboMultiplier: 1,
    percentCleared: 0,
    giftsFound: 0,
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

  // Mount Three.js Game Engine once
  useEffect(() => {
    if (!canvasContainerRef.current) return;

    const engine = new GameEngine(canvasContainerRef.current);
    engineRef.current = engine;

    engine.onStatsUpdate = (newStats) => {
      setStats(newStats);
    };

    engine.onStateChange = (newState) => {
      setGameState(newState);
    };

    engine.onLevelCleared = (_level, endStats) => {
      setStats(endStats);
      setGameState('victory');
    };

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Handlers
  const handleStartGame = useCallback((level: LevelConfig) => {
    if (!engineRef.current) return;
    engineRef.current.applyLevel(level);
    engineRef.current.setGameState('playing');
    setGameState('playing');
  }, []);

  const handleToggleMute = useCallback(() => {
    const muted = synthAudio.toggleMute();
    setIsMuted(muted);
  }, []);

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
    if (!engineRef.current) return;
    engineRef.current.setGameState('playing');
    setGameState('playing');
  }, []);

  const handleRestart = useCallback(() => {
    if (!engineRef.current) return;
    engineRef.current.applyLevel(selectedLevel);
    engineRef.current.setGameState('playing');
    setGameState('playing');
  }, [selectedLevel]);

  const handleOpenGarage = useCallback(() => {
    if (!engineRef.current) return;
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
    engineRef.current.setGameState('title');
    setGameState('title');
  }, []);

  const handleBuyUpgrade = useCallback((category: keyof VehicleUpgrades, nextLevel: number, cost: number) => {
    if (!engineRef.current) return;
    const success = engineRef.current.buyUpgrade(category, nextLevel, cost);
    if (success) {
      setUpgrades({ ...engineRef.current.upgrades });
    }
  }, []);

  const handleNextLevel = useCallback((nextLvl: LevelConfig) => {
    setSelectedLevel(nextLvl);
    if (!engineRef.current) return;
    engineRef.current.applyLevel(nextLvl);
    engineRef.current.setGameState('playing');
    setGameState('playing');
  }, []);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 font-sans select-none">
      {/* Isolated WebGL 3D Canvas Mount Point */}
      <div ref={canvasContainerRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen Overlay */}
      {gameState === 'title' && (
        <TitleScreen
          onStart={handleStartGame}
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
        />
      )}

      {/* In-Game Heads Up Display (HUD) */}
      {(gameState === 'playing' || gameState === 'paused' || gameState === 'garage') && (
        <GameHUD
          level={selectedLevel}
          stats={stats}
          cameraMode={cameraMode}
          onCameraToggle={handleCameraToggle}
          onOpenGarage={handleOpenGarage}
          onPause={handlePause}
          isMuted={isMuted}
          onToggleMute={handleToggleMute}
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
      {gameState === 'paused' && (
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
