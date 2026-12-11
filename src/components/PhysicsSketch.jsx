import React, { useEffect, useRef, useState } from "react";
import p5 from "p5";
import Matter from "matter-js";
import { turnHeirarchy } from "../game/turnCounter";

import {
  getPlayer1Balls,
  getPlayer2Balls,
  getPlayer1Color,
  getPlayer2Color,
} from "../game/turnCounter";

import { playerTurn } from "../game/turnCounter";

import { resetGame } from "../game/turnCounter";

const PhysicsSketch = () => {
  const sketchRef = useRef(null);
  const [power, setPower] = useState(60);
  const powerRef = useRef(power);
  const resetTableRef = useRef(null);

  const BALL_TYPES = {
    WHITE: "white",
    RED: "red",
    YELLOW: "yellow",
    BLACK: "black",
  };

  powerRef.current = power;

  const [spin, setSpin] = useState({ x: 0, y: 0 });
  const spinRef = useRef(spin);
  spinRef.current = spin;

  const [, setTurnTick] = useState(0);

  const spinPadRef = useRef(null);

  let ballsMade = [];
  let shouldUpdateTurn = false;

  useEffect(() => {
    let myP5;

    const RAIL_THICKNESS = 26;
    const CORNER_GAP = 18;
    const MIDDLE_GAP = 30;
    const POCKET_SENSOR_RADIUS = 18;

    const sketch = (p) => {
      const width = 900;
      const height = 560;

      const TABLE = {
        rail: 38,
        middleX: width / 2,
        middleY: height / 2,
        pocketRadius: 27,
      };

      const ballRadius = 12;

      const COLORS = {
        wood: "#754523",
        woodHighlight: "#A16A3D",
        felt: "#176B42",
        feltHighlight: "#237C50",
        pocket: "#101010",
        whiteBall: "#F5F5F0",
        redBall: "#C83C36",
        yellowBall: "#FACC15",
        blackBall: "#000000",
      };

      let engine;
      let world;

      let balls = [];
      let pockets = [];

      let aimAngle = 0;

      let moving = false;
      let stillFrames = 0;

      let canDragCueBall = false;
      let isDraggingCueBall = false;

      const STOP_SPEED = 0.08;
      const STOP_FRAMES = 20;

      const pocketedBodies = new Set();

      const MAX_ENTRY_ANGLE = 55;

      function initializeEngine() {
        engine = Matter.Engine.create();
        world = engine.world;

        engine.gravity.x = 0;
        engine.gravity.y = 0;

        engine.positionIterations = 8;
        engine.velocityIterations = 6;
      }

      function createWall(x, y, width, height) {
        const wall = Matter.Bodies.rectangle(x, y, width, height, {
          isStatic: true,
          restitution: 0.85,
          friction: 0,
          label: "rail",
        });
        Matter.World.add(world, wall);
      }

      function createTable() {
        const feltLeft = 34;
        const feltRight = width - 34;
        const feltTop = 34;
        const feltBottom = height - 34;
        const middleX = TABLE.middleX;
        const halfThickness = RAIL_THICKNESS / 2;

        const topLeftStartX = feltLeft + CORNER_GAP;
        const topLeftEndX = middleX - MIDDLE_GAP / 2;
        const topRightStartX = middleX + MIDDLE_GAP / 2;
        const topRightEndX = feltRight - CORNER_GAP;

        // Top & bottom rails
        [feltTop - halfThickness, feltBottom + halfThickness].forEach((y) => {
          createWall(
            (topLeftStartX + topLeftEndX) / 2,
            y,
            topLeftEndX - topLeftStartX,
            RAIL_THICKNESS,
          );
          createWall(
            (topRightStartX + topRightEndX) / 2,
            y,
            topRightEndX - topRightStartX,
            RAIL_THICKNESS,
          );
        });

        const leftStartY = feltTop + CORNER_GAP;
        const leftEndY = feltBottom - CORNER_GAP;

        // Left & right rails
        [feltLeft - halfThickness, feltRight + halfThickness].forEach((x) => {
          createWall(
            x,
            (leftStartY + leftEndY) / 2,
            RAIL_THICKNESS,
            leftEndY - leftStartY,
          );
        });

        // Outer perimeter backstops so balls never leave the table
        createWall(width / 2, 4, width, 8);
        createWall(width / 2, height - 4, width, 8);
        createWall(4, height / 2, 8, height);
        createWall(width - 4, height / 2, 8, height);

        createPockets();
      }

      function createPockets() {
        const feltLeft = 34;
        const feltRight = width - 34;
        const feltTop = 34;
        const feltBottom = height - 34;
        const midX = TABLE.middleX;

        // Sensors sit inside/behind the pocket mouth, NOT jutting onto the felt
        // Test shifting sx/sy slightly further into the pocket well (away from felt center)
        const positions = [
          { x: feltLeft, y: feltTop, sx: feltLeft - 8, sy: feltTop - 8 },
          { x: midX, y: feltTop, sx: midX, sy: feltTop - 14 },
          { x: feltRight, y: feltTop, sx: feltRight + 8, sy: feltTop - 8 },
          { x: feltLeft, y: feltBottom, sx: feltLeft - 8, sy: feltBottom + 8 },
          { x: midX, y: feltBottom, sx: midX, sy: feltBottom + 14 },
          {
            x: feltRight,
            y: feltBottom,
            sx: feltRight + 8,
            sy: feltBottom + 8,
          },
        ];

        positions.forEach(({ x, y, sx, sy }) => {
          const pocket = Matter.Bodies.circle(sx, sy, POCKET_SENSOR_RADIUS, {
            isStatic: true,
            isSensor: true,
            label: "pocket",
          });

          pocket.isPocket = true;
          pocket.visualPosition = { x, y };
          pockets.push(pocket);
        });

        Matter.World.add(world, pockets);
      }

      function createBall(x, y, color) {
        const ball = Matter.Bodies.circle(x, y, ballRadius, {
          restitution: 0.94, // test range: 0.92 to 0.96
          friction: 0.015, // test range: 0.01 to 0.03
          frictionAir: 0.0065, // test range: 0.005 to 0.0085
          density: 0.001,
          label: "ball",
        });

        ball.ballColor = color;
        ball.isBall = true;

        balls.push(ball);

        Matter.World.add(world, ball);
      }

      function initializeBalls() {
        createBall(225, 275, COLORS.whiteBall);
        createBall(610, 275, COLORS.yellowBall);
        createBall(632, 262, COLORS.yellowBall);
        createBall(632, 288, COLORS.yellowBall);
        createBall(654, 248, COLORS.redBall);
        createBall(654, 275, COLORS.blackBall);
        createBall(654, 302, COLORS.redBall);
        createBall(676, 262, COLORS.redBall);
        createBall(676, 288, COLORS.redBall);
        createBall(676, 314, COLORS.yellowBall);
        createBall(676, 236, COLORS.yellowBall);

        createBall(698, 248, COLORS.yellowBall);
        createBall(698, 275, COLORS.redBall);
        createBall(698, 302, COLORS.yellowBall);
        createBall(698, 329, COLORS.redBall);
        createBall(698, 221, COLORS.redBall);
      }

      function resetTable() {
        console.log("Resetting table...");
        for (let i = 0; i < balls.length; i++) {
          Matter.World.remove(world, balls[i]);
          Matter.Composite.remove(engine.world, balls[i]);
        }
        balls = [];
        pocketedBodies.clear();
        ballsMade.length = 0;
        currentShot = null;
        moving = false;
        stillFrames = 0;
        shouldUpdateTurn = false;
        canDragCueBall = false;
        isDraggingCueBall = false;

        initializeBalls();
      }

      resetTableRef.current = resetTable;

      let currentShot = null;

      function startShotRecord() {
        currentShot = {
          pocketedColors: [],
          firstHitColor: null,
        };
      }

      const SETTLE_SPEED = 0.1;

      function updateMovementState() {
        let anyBallMoving = false;

        for (let i = 0; i < balls.length; i++) {
          const ball = balls[i];
          const speed = Math.hypot(ball.velocity.x, ball.velocity.y);
          if (speed <= SETTLE_SPEED) {
            Matter.Body.setVelocity(ball, { x: 0, y: 0 });
            Matter.Body.setAngularVelocity(ball, 0);
          } else if (speed > STOP_SPEED) {
            anyBallMoving = true;
          }
        }

        if (anyBallMoving) {
          moving = true;
          stillFrames = 0;
          return;
        }

        if (!moving) {
          shouldUpdateTurn = true;
          return;
        }

        if (shouldUpdateTurn) {
          let scratched = turnHeirarchy(ballsMade, currentShot.firstHitColor);
          if (scratched === 1) {
            for (let i = 0; i < balls.length; i++) {
              if (balls[i].ballColor === COLORS.whiteBall) {
                Matter.World.remove(world, balls[i]);
                balls.splice(i, 1);
                break;
              }
            }
            createBall(225, 275, COLORS.whiteBall);
            canDragCueBall = true;
            isDraggingCueBall = false;
          } else if (scratched === 3 || scratched === 6) {
            console.log("player 1 win");
            resetTable();
            resetGame();
            window.alert("Player 1 Wins");
          } else if (scratched === 4 || scratched === 5) {
            console.log("player 2 win");
            resetTable();
            resetGame();
            window.alert("Player 2 Wins");
          }

          setTurnTick((n) => n + 1);

          ballsMade = [];
          shouldUpdateTurn = false;
        }

        stillFrames++;
        if (stillFrames < STOP_FRAMES) return;

        moving = false;
        stillFrames = 0;

        if (!currentShot) return;
        currentShot = null;
      }

      const feltBounds = {
        minX: 34 + ballRadius + 2,
        maxX: width - 34 - ballRadius - 2,
        minY: 34 + ballRadius + 2,
        maxY: height - 34 - ballRadius - 2,
      };

      function isSpotClearForCueBall(x, y, cueBall) {
        for (let i = 0; i < balls.length; i++) {
          const other = balls[i];
          if (other === cueBall) continue;
          const d = Math.hypot(x - other.position.x, y - other.position.y);
          if (d < ballRadius * 2 + 1) {
            return false;
          }
        }
        return true;
      }

      function moveCueBallToCanvasPoint(x, y) {
        const cueBall = balls.find((b) => b.ballColor === COLORS.whiteBall);
        if (!cueBall) return false;

        const clampedX = Math.max(
          feltBounds.minX,
          Math.min(feltBounds.maxX, x),
        );
        const clampedY = Math.max(
          feltBounds.minY,
          Math.min(feltBounds.maxY, y),
        );

        if (!isSpotClearForCueBall(clampedX, clampedY, cueBall)) {
          return false;
        }

        Matter.Body.setPosition(cueBall, { x: clampedX, y: clampedY });
        Matter.Body.setVelocity(cueBall, { x: 0, y: 0 });
        Matter.Body.setAngularVelocity(cueBall, 0);
        return true;
      }

      function handleCollisions(event) {
        event.pairs.forEach((pair) => {
          const { bodyA, bodyB } = pair;

          if (
            bodyA.isBall &&
            bodyB.isBall &&
            currentShot &&
            currentShot.firstHitColor === null
          ) {
            const aIsWhite = bodyA.ballColor === COLORS.whiteBall;
            const bIsWhite = bodyB.ballColor === COLORS.whiteBall;

            if (aIsWhite && !bIsWhite) {
              currentShot.firstHitColor = bodyB.ballColor;
              console.log("First hit:", currentShot.firstHitColor);
            } else if (bIsWhite && !aIsWhite) {
              currentShot.firstHitColor = bodyA.ballColor;
              console.log("First hit:", currentShot.firstHitColor);
            }
          }

          if (bodyA.isBall && bodyB.isBall) {
            const aIsWhite = bodyA.ballColor === COLORS.whiteBall;
            const bIsWhite = bodyB.ballColor === COLORS.whiteBall;
            if (!aIsWhite && !bIsWhite) return;

            const cueBall = aIsWhite ? bodyA : bodyB;

            if (cueBall.spin) {
              const speed = Math.hypot(cueBall.velocity.x, cueBall.velocity.y);
              if (speed > 0.5) {
                const angle =
                  cueBall.shotAngle !== undefined
                    ? cueBall.shotAngle
                    : Math.atan2(cueBall.velocity.y, cueBall.velocity.x);

                const forwardEffect = -cueBall.spin.y * speed * 0.35;
                const sideEffect = cueBall.spin.x * speed * 0.28;
                const cos = Math.cos(angle);
                const sin = Math.sin(angle);

                Matter.Body.setVelocity(cueBall, {
                  x:
                    cueBall.velocity.x +
                    (cos * forwardEffect - sin * sideEffect),
                  y:
                    cueBall.velocity.y +
                    (sin * forwardEffect + cos * sideEffect),
                });
              }
              cueBall.spin = null;
            }
            return;
          }

          let ball = null;
          let pocket = null;
          if (bodyA.isBall && bodyB.isPocket) {
            ball = bodyA;
            pocket = bodyB;
          } else if (bodyB.isBall && bodyA.isPocket) {
            ball = bodyB;
            pocket = bodyA;
          }

          if (!ball || !pocket || pocketedBodies.has(ball)) return;

          const toPocketX = pocket.position.x - ball.position.x;
          const toPocketY = pocket.position.y - ball.position.y;
          const dist = Math.hypot(toPocketX, toPocketY);
          const speed = Math.hypot(ball.velocity.x, ball.velocity.y);

          if (speed < 0.05 || dist < 0.001) return;

          const dirX = toPocketX / dist;
          const dirY = toPocketY / dist;
          const cosAngle = Math.max(
            -1,
            Math.min(
              1,
              (ball.velocity.x * dirX + ball.velocity.y * dirY) / speed,
            ),
          );
          const entryAngle = (Math.acos(cosAngle) * 180) / Math.PI;

          if (entryAngle <= MAX_ENTRY_ANGLE) {
            pocketedBodies.add(ball);
          }
        });
      }

      function removePocketedBalls() {
        pocketedBodies.forEach((ball) => {
          Matter.World.remove(world, ball);
          balls = balls.filter((item) => item !== ball);
          if (ball.ballColor === COLORS.redBall) {
            ballsMade.push(BALL_TYPES.RED);
          } else if (ball.ballColor === COLORS.yellowBall) {
            ballsMade.push(BALL_TYPES.YELLOW);
          } else if (ball.ballColor === COLORS.whiteBall) {
            ballsMade.push(BALL_TYPES.WHITE);
          } else if (ball.ballColor === COLORS.blackBall) {
            ballsMade.push(BALL_TYPES.BLACK);
          }
        });
        pocketedBodies.clear();
      }

      function drawTable() {
        const feltLeft = 34;
        const feltRight = width - 34;
        const feltTop = 34;
        const feltBottom = height - 34;

        p.push();

        // Outer wooden cabinet
        p.noStroke();
        p.fill(COLORS.wood);
        p.rect(0, 0, width, height, 18);

        p.stroke(COLORS.woodHighlight);
        p.strokeWeight(2.5);
        p.noFill();
        p.rect(6, 6, width - 12, height - 12, 14);

        // Inner rail apron behind cushions
        p.noStroke();
        p.fill("#4A2B16");
        p.rect(
          feltLeft - RAIL_THICKNESS,
          feltTop - RAIL_THICKNESS,
          feltRight - feltLeft + RAIL_THICKNESS * 2,
          feltBottom - feltTop + RAIL_THICKNESS * 2,
          8,
        );

        // Green playing surface (sharp corners so pocket mouths sit cleanly on the edge)
        p.fill(COLORS.felt);
        p.rect(feltLeft, feltTop, feltRight - feltLeft, feltBottom - feltTop);

        p.stroke(COLORS.feltHighlight);
        p.strokeWeight(1.5);
        p.noFill();
        p.rect(
          feltLeft + 8,
          feltTop + 8,
          feltRight - feltLeft - 16,
          feltBottom - feltTop - 16,
        );

        // Cushions sit along the rail segments, then pockets sit cleanly in the openings
        drawCushions();
        drawPockets();

        p.pop();
      }

      function drawCushions() {
        const feltLeft = 34;
        const feltRight = width - 34;
        const feltTop = 34;
        const feltBottom = height - 34;
        const midX = TABLE.middleX;

        const topLeftStart = feltLeft + CORNER_GAP;
        const topLeftEnd = midX - MIDDLE_GAP / 2;
        const topRightStart = midX + MIDDLE_GAP / 2;
        const topRightEnd = feltRight - CORNER_GAP;

        const leftStart = feltTop + CORNER_GAP;
        const leftEnd = feltBottom - CORNER_GAP;

        const cushionFill = "#24583B";
        const cushionEdge = "#3A8155";

        p.push();
        p.noStroke();
        p.fill(cushionFill);

        // Top & bottom cushions
        p.rect(
          topLeftStart,
          feltTop - RAIL_THICKNESS,
          topLeftEnd - topLeftStart,
          RAIL_THICKNESS,
        );
        p.rect(
          topRightStart,
          feltTop - RAIL_THICKNESS,
          topRightEnd - topRightStart,
          RAIL_THICKNESS,
        );
        p.rect(
          topLeftStart,
          feltBottom,
          topLeftEnd - topLeftStart,
          RAIL_THICKNESS,
        );
        p.rect(
          topRightStart,
          feltBottom,
          topRightEnd - topRightStart,
          RAIL_THICKNESS,
        );

        // Left & right cushions
        p.rect(
          feltLeft - RAIL_THICKNESS,
          leftStart,
          RAIL_THICKNESS,
          leftEnd - leftStart,
        );
        p.rect(feltRight, leftStart, RAIL_THICKNESS, leftEnd - leftStart);

        // Subtle cushion highlight along the felt-facing edge
        p.stroke(cushionEdge);
        p.strokeWeight(2);

        // Top & bottom rail nose lines
        p.line(topLeftStart, feltTop, topLeftEnd, feltTop);
        p.line(topRightStart, feltTop, topRightEnd, feltTop);
        p.line(topLeftStart, feltBottom, topLeftEnd, feltBottom);
        p.line(topRightStart, feltBottom, topRightEnd, feltBottom);

        // Left & right rail nose lines
        p.line(feltLeft, leftStart, feltLeft, leftEnd);
        p.line(feltRight, leftStart, feltRight, leftEnd);

        p.pop();
      }

      function drawPockets() {
        const feltLeft = 34;
        const feltRight = width - 34;
        const feltTop = 34;
        const feltBottom = height - 34;
        const midX = TABLE.middleX;

        // Compact pocket openings seated in each rail gap without jutting onto the felt
        const items = [
          { x: feltLeft - 5, y: feltTop - 5, r: 32 },
          { x: midX, y: feltTop - 11, r: 32 },
          { x: feltRight + 7, y: feltTop - 7, r: 32 },
          { x: feltLeft - 7, y: feltBottom + 7, r: 32 },
          { x: midX, y: feltBottom + 11, r: 32 },
          { x: feltRight + 7, y: feltBottom + 7, r: 32 },
        ];

        items.forEach(({ x, y, r }) => {
          p.push();
          p.translate(x, y);

          // Outer pocket bezel
          p.noStroke();
          p.fill("#2B1D14");
          p.circle(0, 0, r + 6);

          p.noFill();
          p.stroke("#8C5830");
          p.strokeWeight(1.5);
          p.circle(0, 0, r + 4);

          // Pocket well
          p.noStroke();
          p.fill("#090909");
          p.circle(0, 0, r);

          p.fill("#020202");
          p.circle(0, 0, r * 0.65);

          p.pop();
        });
      }

      function drawBalls() {
        balls.forEach((ball) => {
          const { x, y } = ball.position;
          const isCue = ball.ballColor === COLORS.whiteBall;

          p.push();

          if (isCue && (canDragCueBall || isDraggingCueBall)) {
            const pulse = Math.sin(p.frameCount * 0.12) * 2;
            const ringDiameter = ballRadius * 2 + 12 + pulse;

            p.noFill();
            const ringColor = isDraggingCueBall
              ? p.color(56, 189, 248, 230)
              : p.color(251, 191, 36, 195);

            p.stroke(ringColor);
            p.strokeWeight(2.5);
            p.circle(x, y, ringDiameter);
          }

          p.noStroke();
          p.fill(0, 70);
          p.circle(x + 3, y + 3, ballRadius * 2);

          p.fill(ball.ballColor);
          p.circle(x, y, ballRadius * 2);

          p.fill(255, 130);
          p.circle(x - 4, y - 4, 5);

          p.pop();
        });
      }

      function drawAimingLine() {
        if (moving) return;
        const cueBall = balls.find(
          (ball) => ball.ballColor === COLORS.whiteBall,
        );

        if (!cueBall) return;

        const { x, y } = cueBall.position;

        // Forward aiming guide line along aimAngle
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        const startDist = ballRadius + 4;
        const maxDist = 260;
        const step = 14;

        p.push();
        p.stroke(255, 255, 255, 165);
        p.strokeWeight(2);

        for (let d = startDist; d < maxDist; d += step) {
          const x1 = x + dirX * d;
          const y1 = y + dirY * d;
          const x2 = x + dirX * Math.min(d + 7, maxDist);
          const y2 = y + dirY * Math.min(d + 7, maxDist);
          p.line(x1, y1, x2, y2);
        }

        // Cue stick & tip drawn behind the cue ball
        p.translate(x, y);
        p.rotate(aimAngle + Math.PI);

        // Cue stick
        p.stroke("#A16A3D");
        p.strokeWeight(5);
        p.line(ballRadius + 8, 0, ballRadius + 85, 0);

        // Cue tip
        p.stroke("#D9D9D9");
        p.strokeWeight(3);
        p.line(ballRadius + 8, 0, ballRadius + 15, 0);
        p.pop();
      }

      function handleMousePressed() {
        if (moving) return false;

        if (
          p.mouseX < 0 ||
          p.mouseX > width ||
          p.mouseY < 0 ||
          p.mouseY > height
        ) {
          return false;
        }

        const cueBall = balls.find(
          (ball) => ball.ballColor === COLORS.whiteBall,
        );

        if (!cueBall) return false;

        if (canDragCueBall) {
          const distToCue = Math.hypot(
            p.mouseX - cueBall.position.x,
            p.mouseY - cueBall.position.y,
          );
          if (distToCue <= ballRadius + 10) {
            isDraggingCueBall = true;
            moveCueBallToCanvasPoint(p.mouseX, p.mouseY);
            return false;
          }
          return false;
        }

        const MAX_SHOT_SPEED = 28;
        const shotPower = (powerRef.current / 100) * MAX_SHOT_SPEED;

        if (shotPower <= 0) return false;

        cueBall.spin = { ...spinRef.current };
        cueBall.shotAngle = aimAngle; // Store original shot angle

        Matter.Body.setVelocity(cueBall, {
          x: Math.cos(aimAngle) * shotPower,
          y: Math.sin(aimAngle) * shotPower,
        });

        startShotRecord();
        moving = true;
        stillFrames = 0;

        return false;
      }

      function updateAim() {
        if (moving) return;
        const cueBall = balls.find(
          (ball) => ball.ballColor === COLORS.whiteBall,
        );

        if (!cueBall) return;

        const dx = p.mouseX - cueBall.position.x;
        const dy = p.mouseY - cueBall.position.y;

        aimAngle = Math.atan2(dy, dx);
      }

      p.setup = () => {
        const canvas = p.createCanvas(width, height);
        canvas.parent(sketchRef.current);
        p.frameRate(60);

        initializeEngine();
        createTable();
        initializeBalls();

        Matter.Events.on(engine, "collisionStart", handleCollisions);
      };

      p.draw = () => {
        Matter.Engine.update(engine, 1000 / 60);
        removePocketedBalls();
        updateMovementState();

        drawTable();
        drawBalls();
        drawAimingLine();
      };

      p.mouseMoved = () => {
        if (isDraggingCueBall) {
          moveCueBallToCanvasPoint(p.mouseX, p.mouseY);
          return;
        }
        updateAim();
      };

      p.mouseDragged = () => {
        if (isDraggingCueBall) {
          moveCueBallToCanvasPoint(p.mouseX, p.mouseY);
          return false;
        }
      };

      p.mouseReleased = () => {
        if (isDraggingCueBall) {
          isDraggingCueBall = false;
          canDragCueBall = false;
          updateAim();
          return false;
        }
      };

      p.mousePressed = handleMousePressed;
    };

    myP5 = new p5(sketch, sketchRef.current);

    return () => {
      if (myP5) {
        myP5.remove();
      }
    };
  }, []);

  const updateSpinFromClient = (clientX, clientY) => {
    if (!spinPadRef.current) return;
    const rect = spinPadRef.current.getBoundingClientRect();
    const x = (clientX - rect.left - rect.width / 2) / (rect.width / 2);
    const y = (clientY - rect.top - rect.height / 2) / (rect.height / 2);
    const dist = Math.hypot(x, y);
    setSpin(dist <= 1 ? { x, y } : { x: x / dist, y: y / dist });
  };

  const getCanvasPointFromClient = (
    containerEl,
    clientX,
    clientY,
    options = {},
  ) => {
    if (!containerEl) return null;

    const rect = containerEl.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;

    // Map DOM client coords to logical canvas coords (e.g., 900x560)
    const scaleX = options.logicalWidth ? options.logicalWidth / rect.width : 1;
    const scaleY = options.logicalHeight
      ? options.logicalHeight / rect.height
      : 1;

    let x = (clientX - rect.left) * scaleX;
    let y = (clientY - rect.top) * scaleY;

    if (options.bounds) {
      const { minX, maxX, minY, maxY } = options.bounds;
      x = Math.max(minX, Math.min(maxX, x));
      y = Math.max(minY, Math.min(maxY, y));
    }

    return { x, y };
  };

  const colorsHex = {
    red: "#C83C36",
    yellow: "#FACC15",
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "row",
        flexWrap: "nowrap",
        overflowX: "auto",
        alignItems: "center",
        justifyContent: "center",
        gap: "24px",
        width: "100%",
        padding: "16px",
      }}
    >
      <div
        ref={sketchRef}
        className="physics-sketch"
        style={{
          flex: "0 0 900px",
          width: "900px",
          height: "560px",
          overflow: "visible",
        }}
      />

      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: "20px",
          backgroundColor: "#1F2937",
          borderRadius: "12px",
          padding: "20px",
          color: "white",
          minWidth: "220px",
          boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.2)",
        }}
      >
        {/* Cue Spin Circular Pad (Click & Drag) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: "8px",
            flexShrink: 0,
          }}
        >
          <h3
            style={{
              fontWeight: "bold",
              letterSpacing: "0.1em",
              fontSize: "14px",
              margin: 0,
            }}
          >
            CUE SPIN
          </h3>

          <div
            ref={spinPadRef}
            onPointerDown={(e) => {
              e.stopPropagation();
              e.currentTarget.setPointerCapture(e.pointerId);
              updateSpinFromClient(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
              updateSpinFromClient(e.clientX, e.clientY);
            }}
            onPointerUp={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            onPointerCancel={(e) => {
              if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                e.currentTarget.releasePointerCapture(e.pointerId);
              }
            }}
            style={{
              position: "relative",
              width: "96px",
              height: "96px",
              borderRadius: "50%",
              backgroundColor: "#F5F5F0",
              border: "4px solid #4B5563",
              cursor: "grab",
              touchAction: "none",
              userSelect: "none",
              boxShadow: "inset 0 2px 6px rgba(0,0,0,0.3)",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "50%",
                left: 0,
                width: "100%",
                height: "1px",
                backgroundColor: "#9CA3AF",
              }}
            />
            <div
              style={{
                position: "absolute",
                left: "50%",
                top: 0,
                height: "100%",
                width: "1px",
                backgroundColor: "#9CA3AF",
              }}
            />

            <div
              style={{
                position: "absolute",
                width: "14px",
                height: "14px",
                backgroundColor: "#EA580C",
                borderRadius: "50%",
                transform: "translate(-50%, -50%)",
                pointerEvents: "none",
                left: `calc(50% + ${spin.x * 36}px)`,
                top: `calc(50% + ${spin.y * 36}px)`,
              }}
            />
          </div>

          <button
            type="button"
            onClick={() => setSpin({ x: 0, y: 0 })}
            style={{
              backgroundColor: "#374151",
              color: "white",
              padding: "4px 10px",
              fontSize: "12px",
              borderRadius: "4px",
              border: "none",
              cursor: "pointer",
              marginTop: "4px",
            }}
          >
            Reset
          </button>
        </div>

        <div
          style={{ width: "100%", height: "1px", backgroundColor: "#374151" }}
        />

        {/* Power Slider */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "12px",
          }}
        >
          <h3
            style={{
              fontWeight: "bold",
              letterSpacing: "0.1em",
              fontSize: "14px",
              margin: 0,
            }}
          >
            POWER
          </h3>
          <span style={{ fontSize: "24px", fontWeight: "bold" }}>{power}%</span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={power}
            onChange={(e) => setPower(Number(e.target.value))}
            className="cursor-pointer accent-orange-500"
            style={{
              writingMode: "vertical-lr",
              direction: "rtl",
              height: "140px",
              width: "28px",
              touchAction: "pan-x",
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>

        <div
          style={{ width: "100%", height: "1px", backgroundColor: "#374151" }}
        />

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "10px",
            width: "100%",
          }}
        >
          {[
            {
              playerNum: 1,
              assigned: getPlayer1Color(),
              ballsLeft: getPlayer1Balls(),
            },
            {
              playerNum: 2,
              assigned: getPlayer2Color(),
              ballsLeft: getPlayer2Balls(),
            },
          ].map(({ playerNum, assigned, ballsLeft }) => {
            const colorLabel =
              assigned === null || assigned === undefined
                ? ""
                : assigned.toUpperCase();

            return (
              <div
                key={playerNum}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                  fontSize: "12px",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <span>Player {playerNum}</span>
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      fontWeight: "bold",
                      fontSize: "11px",
                    }}
                  >
                    <span
                      style={{
                        width: "10px",
                        height: "10px",
                        borderRadius: "50%",
                        backgroundColor: colorsHex[assigned] ?? "#9CA3AF",
                        display: "inline-block",
                      }}
                    />
                    {colorLabel}
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    fontSize: "11px",
                    color: "#9CA3AF",
                  }}
                >
                  <span>Balls Left</span>
                  <span>{ballsLeft}</span>
                </div>
              </div>
            );
          })}
          <button
            type="button"
            onClick={() => {
              resetGame();
              resetTableRef.current();
              setTurnTick((n) => n + 1);
            }}
            style={{
              backgroundColor: "#374151",
              color: "white",
              padding: "6px 10px",
              fontSize: "12px",
              borderRadius: "6px",
              border: "none",
              cursor: "pointer",
              marginTop: "2px",
            }}
          >
            Reset Game
          </button>
          <div
            style={{
              fontSize: "18px",
              fontWeight: "bold",
              textAlign: "center",
              padding: "10px",
              backgroundColor: "#374151",
              borderRadius: "8px",
              width: "100%",
            }}
          >
            Player {playerTurn()}'s Turn
          </div>
        </div>
      </div>
    </div>
  );
};

export default PhysicsSketch;
