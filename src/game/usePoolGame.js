import { useCallback, useState } from "react";
import { createInitialGameState, evaluateShot } from "./poolRules";

export function usePoolGame() {
  const [gameState, setGameState] = useState(createInitialGameState);

  const onShotComplete = useCallback((shotSummary) => {
    setGameState((prev) => evaluateShot(prev, shotSummary));
  }, []);

  const consumeBallInHand = useCallback(() => {
    setGameState((prev) =>
      prev.ballInHand ? { ...prev, ballInHand: false } : prev,
    );
  }, []);

  const resetGame = useCallback(() => {
    setGameState(createInitialGameState());
  }, []);

  return {
    ...gameState,
    onShotComplete,
    consumeBallInHand,
    resetGame,
  };
}
