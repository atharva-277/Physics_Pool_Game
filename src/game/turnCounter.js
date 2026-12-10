export const BALL_TYPES = {
  WHITE: "white",
  RED: "red",
  YELLOW: "yellow",
  BLACK: "black",
};

let player1Count = 7;
let player2Count = 7;

let player1color = null;
let player2color = null;
let currentTurn = 1;

export function turnHeirarchy(ballTypes) {
  if (currentTurn === 1) {
    if (ballTypes.length === 0) {
      currentTurn = 2;
      console.log("No balls pocketed, switching turn to player 2");
      return;
    }
    for (let i = 0; i < ballTypes.length; i++) {
      if (
        ballTypes[i] !== BALL_TYPES.BLACK &&
        ballTypes[i] !== BALL_TYPES.WHITE
      ) {
        checkToAssign(ballTypes[i]);
      }
    }
    let isOwnPocketed = false;
    for (let i = 0; i < ballTypes.length; i++) {
      if (player1color === ballTypes[i]) {
        player1Count--;
        isOwnPocketed = true;
      } else {
        if (player2color === ballTypes[i]) {
          player2Count--;
        }
      }
    }
    if (!isOwnPocketed) {
      currentTurn = 2;
      console.log("No own balls pocketed, switching turn to player 2");
    }
    console.log("Player 1 count: " + player1Count);
    console.log("Player 2 count: " + player2Count);
  } else {
    if (ballTypes.length === 0) {
      currentTurn = 1;
      console.log("No balls pocketed, switching turn to player 1");
      return;
    }
    for (let i = 0; i < ballTypes.length; i++) {
      if (
        ballTypes[i] !== BALL_TYPES.BLACK &&
        ballTypes[i] !== BALL_TYPES.WHITE
      ) {
        checkToAssign(ballTypes[i]);
      }
    }
    let isOwnPocketed = false;
    for (let i = 0; i < ballTypes.length; i++) {
      if (player2color === ballTypes[i]) {
        player2Count--;
        isOwnPocketed = true;
      } else {
        if (player1color === ballTypes[i]) {
          player1Count--;
        }
      }
    }
    if (!isOwnPocketed) {
      currentTurn = 1;
      console.log("No own balls pocketed, switching turn to player 1");
    }
    console.log("Player 1 count: " + player1Count);
    console.log("Player 2 count: " + player2Count);
  }
}

export function playerTurn() {
  return currentTurn;
}

export function getPlayer1Balls() {
  return player1Count;
}

export function getPlayer2Balls() {
  return player2Count;
}

export function getPlayer1Color() {
  return player1color;
}

export function getPlayer2Color() {
  return player2color;
}

function checkToAssign(ballType) {
  if (currentTurn === 1 && player1color === null) {
    player1color = ballType;
    if (ballType === BALL_TYPES.RED) {
      player2color = BALL_TYPES.YELLOW;
    } else if (ballType === BALL_TYPES.YELLOW) {
      player2color = BALL_TYPES.RED;
    }
  } else if (currentTurn === 2 && player2color === null) {
    player2color = ballType;
    if (ballType === BALL_TYPES.RED) {
      player1color = BALL_TYPES.YELLOW;
    } else if (ballType === BALL_TYPES.YELLOW) {
      player1color = BALL_TYPES.RED;
    }
  }
  console.log("Player 1 color: " + player1color);
  console.log("Player 2 color: " + player2color);
}

export function resetGame() {
  player1Count = 7;
  player2Count = 7;
  player1color = null;
  player2color = null;
  currentTurn = 1;
  return;
}
