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

// returns 1 if there is a scratch, 2 if not, 3 if player1Win, 4 if player2win, 5 player1lose, 6 player2lose
export function turnHeirarchy(ballTypes, firstColorHit) {
  let player1ColorCopy = player1color;
  let player2ColorCopy = player2color;
  if (currentTurn === 1) {
    if (ballTypes.length === 0) {
      currentTurn = 2;
      console.log("No balls pocketed, switching turn to player 2");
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
    for (let i = 0; i < ballTypes.length; i++) {
      if (ballTypes[i] === BALL_TYPES.BLACK) {
        if (player1Count <= 0) {
          return 3;
        } else {
          return 4;
        }
      }
    }
    for (let i = 0; i < ballTypes.length; i++) {
      if (ballTypes[i] === BALL_TYPES.WHITE) {
        currentTurn = 2;
        console.log("Made white ball");
        return 1;
      }
    }
    if (firstColorHit === null) {
      currentTurn = 2;
      return 1;
    }
    if (player1ColorCopy !== null) {
      if (convertColor(firstColorHit) !== player1color) {
        if(player1Count>0){
          currentTurn = 2;
          console.log("missed your own balls");
          return 1;
        }
        else{
          currentTurn = 2;
          return 2;
        }
      }
    } else {
      if (convertColor(firstColorHit) === BALL_TYPES.BLACK) {
        currentTurn = 2;
        return 1;
      }
    }
    if (!isOwnPocketed) {
      currentTurn = 2;
      console.log("No own balls pocketed, switching turn to player 2");
    }
    console.log("Player 1 count: " + player1Count);
    console.log("Player 2 count: " + player2Count);
    return 2;
  } else {
    if (ballTypes.length === 0) {
      currentTurn = 1;
      console.log("No balls pocketed, switching turn to player 1");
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
    for (let i = 0; i < ballTypes.length; i++) {
      if (ballTypes[i] === BALL_TYPES.BLACK) {
        if (player2Count <= 0) {
          return 4;
        } else {
          return 6;
        }
      }
    }
    for (let i = 0; i < ballTypes.length; i++) {
      if (ballTypes[i] === BALL_TYPES.WHITE) {
        currentTurn = 1;
        console.log("Made white ball");
        return 1;
      }
    }
    if (firstColorHit === null) {
      currentTurn = 1;
      return 1;
    }
    if (player2ColorCopy !== null) {
      if (convertColor(firstColorHit) !== player2color) {
        if(player2Count>0){
          currentTurn = 1;
          console.log("missed your own balls");
          return 1;
        }
        else{
          currentTurn = 1;
          return 2;
        }
      }
    } else {
      if (convertColor(firstColorHit) === BALL_TYPES.BLACK) {
        currentTurn = 1;
        return 1;
      }
    }
    if (!isOwnPocketed) {
      currentTurn = 1;
      console.log("No own balls pocketed, switching turn to player 1");
    }

    console.log("Player 1 count: " + player1Count);
    console.log("Player 2 count: " + player2Count);
    return 2;
  }
}

function convertColor(color) {
  if (color === "#C83C36") return BALL_TYPES.RED;
  if (color === "#FACC15") return BALL_TYPES.YELLOW;
  if (color === "#000000") return BALL_TYPES.BLACK;
  if (color === "#F5F5F0") return BALL_TYPES.WHITE;

  return null;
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
