export const BALL_TYPES = {
  WHITE: "white",
  RED: "red",
  YELLOW: "yellow",
  BLACK: "black",
};

export const INITIAL_RED_COUNT = 7;
export const INITIAL_YELLOW_COUNT = 7;

export function createInitialGameState() {
  return {
    currentPlayer: 1,
    assignments: {
      1: null, // "red" | "yellow" | null
      2: null,
    },
    remainingBalls: {
      red: INITIAL_RED_COUNT,
      yellow: INITIAL_YELLOW_COUNT,
    },
    ballInHand: false,
    winner: null, // 1 | 2 | null
    winReason: "",
    statusMessage: "Player 1's turn, BREAK!",
    lastShotSummary: null,
  };
}

function getOpponent(player) {
  return player === 1 ? 2 : 1;
}

/**
 * Evaluates a completed shot once all balls come to rest.
 *
 * @param {object} state - Current game state from usePoolGame
 * @param {object} shot - Per-shot facts collected by PhysicsSketch:
 *   - pocketedColors: string[] ("white" | "red" | "yellow" | "black")
 *   - firstHitColor: string | null (color of first object ball hit by cue ball)
 *   - hitAnyRailAfterContact: boolean (optional, defaults to true so shots without rails still work while you iterate)
 */
export function evaluateShot(state, shot) {
  if (state.winner) {
    return state;
  }

  const activePlayer = state.currentPlayer;
  const opponent = getOpponent(activePlayer);
  const playerColor = state.assignments[activePlayer];
  const opponentColor = playerColor
    ? playerColor === BALL_TYPES.RED
      ? BALL_TYPES.YELLOW
      : BALL_TYPES.RED
    : null;

  const pocketedColors = Array.isArray(shot.pocketedColors)
    ? shot.pocketedColors
    : [];
  const firstHitColor = shot.firstHitColor ?? null;

  const scratched = pocketedColors.includes(BALL_TYPES.WHITE);
  const pocketedBlack = pocketedColors.includes(BALL_TYPES.BLACK);
  const pocketedRed = pocketedColors.filter((c) => c === BALL_TYPES.RED).length;
  const pocketedYellow = pocketedColors.filter(
    (c) => c === BALL_TYPES.YELLOW,
  ).length;

  const nextRemaining = {
    red: Math.max(0, state.remainingBalls.red - pocketedRed),
    yellow: Math.max(0, state.remainingBalls.yellow - pocketedYellow),
  };

  const nextAssignments = { ...state.assignments };

  // 1. Check 8-ball (black ball) resolution first
  if (pocketedBlack) {
    const playerClearedOwnGroup =
      playerColor !== null && nextRemaining[playerColor] === 0;

    if (!scratched && playerClearedOwnGroup) {
      return {
        ...state,
        remainingBalls: nextRemaining,
        ballInHand: false,
        winner: activePlayer,
        winReason: `Player ${activePlayer} legally pocketed the 8-ball!`,
        statusMessage: `Player ${activePlayer} wins the game!`,
        lastShotSummary: shot,
      };
    }

    return {
      ...state,
      remainingBalls: nextRemaining,
      ballInHand: false,
      winner: opponent,
      winReason: scratched
        ? `Player ${activePlayer} scratched while pocketing the 8-ball.`
        : `Player ${activePlayer} pocketed the 8-ball early.`,
      statusMessage: `Player ${opponent} wins!`,
      lastShotSummary: shot,
    };
  }

  // 2. Check fouls (cue ball scratch, hitting nothing, or hitting opponent/8-ball first)
  let foulReason = null;

  if (scratched) {
    foulReason = "Scratched (cue ball pocketed)";
  } else if (!firstHitColor) {
    foulReason = "Missed all object balls";
  } else if (playerColor && firstHitColor !== playerColor) {
    foulReason =
      firstHitColor === BALL_TYPES.BLACK
        ? "Hit the 8-ball first"
        : `Hit ${opponentColor} first instead of ${playerColor}`;
  }

  if (foulReason) {
    return {
      ...state,
      currentPlayer: opponent,
      assignments: nextAssignments,
      remainingBalls: nextRemaining,
      ballInHand: true,
      statusMessage: `Foul: ${foulReason}. Player ${opponent} has ball in hand`,
      lastShotSummary: shot,
    };
  }

  // 3. Assign Red / Yellow groups if still unassigned and at least one colored ball was potted
  const pocketedObjectColors = pocketedColors.filter(
    (c) => c === BALL_TYPES.RED || c === BALL_TYPES.YELLOW,
  );

  let justAssigned = false;
  if (!playerColor && pocketedObjectColors.length > 0) {
    const claimedColor = pocketedObjectColors[0];
    nextAssignments[activePlayer] = claimedColor;
    nextAssignments[opponent] =
      claimedColor === BALL_TYPES.RED ? BALL_TYPES.YELLOW : BALL_TYPES.RED;
    justAssigned = true;
  }

  const effectivePlayerColor = nextAssignments[activePlayer];
  const pottedOwnBall =
    effectivePlayerColor !== null &&
    pocketedColors.includes(effectivePlayerColor);

  // 4. Decide whether current player continues or turn switches
  if (pottedOwnBall) {
    const groupHint =
      nextRemaining[effectivePlayerColor] === 0
        ? `All ${effectivePlayerColor}s cleared — sink the black 8-ball to win!`
        : `Player ${activePlayer} (${effectivePlayerColor}) potted a ball and shoots again`;

    return {
      ...state,
      assignments: nextAssignments,
      remainingBalls: nextRemaining,
      ballInHand: false,
      statusMessage: justAssigned
        ? `Player ${activePlayer} claims ${effectivePlayerColor} and shoots again`
        : groupHint,
      lastShotSummary: shot,
    };
  }

  // Legal shot, no own ball potted -> switch turns
  const nextTurnHint = nextAssignments[opponent]
    ? `Player ${opponent}'s turn (${nextAssignments[opponent]})`
    : `Player ${opponent}'s turn`;

  return {
    ...state,
    assignments: nextAssignments,
    remainingBalls: nextRemaining,
    ballInHand: false,
    statusMessage:
      pocketedObjectColors.length > 0
        ? `Turn switches — ${nextTurnHint}`
        : nextTurnHint,
    lastShotSummary: shot,
  };
}
