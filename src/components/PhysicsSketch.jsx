import React, { useEffect, useRef, useState } from "react";
import p5 from "p5";
import Matter from "matter-js";

const PhysicsSketch = () => {
  const sketchRef = useRef(null);
  const [power, setPower] = useState(60);
  const powerRef = useRef(power);

  powerRef.current = power;

  const [spin, setSpin] = useState({ x: 0, y: 0 });
  const spinRef = useRef(spin);
  spinRef.current = spin;

  const [redBalls, setRedBalls] = useState(8);
  const [yellowBalls, setYellowBalls] = useState(8);

  const spinPadRef = useRef(null);

  useEffect(() => {
    let myP5;

    const RAIL_THICKNESS = 26;
    const CORNER_GAP = 38;
    const MIDDLE_GAP = 36;
    const POCKET_SENSOR_RADIUS = 15;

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
        orangeBall: "#EA580C",
        yellowBall: "#FACC15",
        greenBall: "#16A34A",
        blueBall: "#1E3A8A",
        purpleBall: "#7C3AED",
        pinkBall: "#DB2777",
        blackBall: "#000000",
      };

      let engine;
      let world;

      let balls = [];
      let pockets = [];

      let aimAngle = 0;

      let moving = false;
      let stillFrames = 0;

      const STOP_SPEED = 0.08;
      const STOP_FRAMES = 10;

      const pocketedBodies = new Set();

      const MAX_ENTRY_ANGLE = 45;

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
          friction: 0.05,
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
        const positions = [
          { x: feltLeft, y: feltTop, sx: feltLeft - 4, sy: feltTop - 4 },
          { x: midX, y: feltTop, sx: midX, sy: feltTop - 10 },
          { x: feltRight, y: feltTop, sx: feltRight + 4, sy: feltTop - 4 },
          { x: feltLeft, y: feltBottom, sx: feltLeft - 4, sy: feltBottom + 4 },
          { x: midX, y: feltBottom, sx: midX, sy: feltBottom + 10 },
          {
            x: feltRight,
            y: feltBottom,
            sx: feltRight + 4,
            sy: feltBottom + 4,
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
          restitution: 0.92,
          friction: 0.02,
          frictionAir: 0.0085,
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
        createBall(632, 288, COLORS.redBall);
        createBall(654, 248, COLORS.redBall);
        createBall(654, 275, COLORS.blackBall);
        createBall(654, 302, COLORS.yellowBall);
        createBall(676, 262, COLORS.redBall);
        createBall(676, 288, COLORS.yellowBall);
        createBall(676, 314, COLORS.redBall);
        createBall(676, 236, COLORS.yellowBall);

        createBall(698, 248, COLORS.yellowBall);
        createBall(698, 275, COLORS.redBall);
        createBall(698, 302, COLORS.yellowBall);
        createBall(698, 329, COLORS.yellowBall);
        createBall(698, 221, COLORS.redBall);
      }

      function updateMovementState() {
        const anyBallMoving = balls.some((ball) => {
          const speed = Math.sqrt(ball.velocity.x ** 2 + ball.velocity.y ** 2);
          return speed > STOP_SPEED;
        });

        if (anyBallMoving) {
          moving = true;
          stillFrames = 0;
        } else if (moving) {
          stillFrames++;

          if (stillFrames >= STOP_FRAMES) {
            moving = false;
            stillFrames = 0;
          }
        }
      }

      function handleCollisions(event) {
        event.pairs.forEach((pair) => {
          const bodyA = pair.bodyA;
          const bodyB = pair.bodyB;

          // 1. Cue ball spin on ball-to-ball collision
          if (bodyA.isBall && bodyB.isBall) {
            const cueBall =
              bodyA.ballColor === COLORS.whiteBall
                ? bodyA
                : bodyB.ballColor === COLORS.whiteBall
                  ? bodyB
                  : null;

            if (cueBall && cueBall.spin) {
              const speed = Math.hypot(cueBall.velocity.x, cueBall.velocity.y);
              if (speed > 0.5) {
                // Use stored shot angle to stabilize follow/draw behavior
                const angle =
                  cueBall.shotAngle !== undefined
                    ? cueBall.shotAngle
                    : Math.atan2(cueBall.velocity.y, cueBall.velocity.x);

                // Follow/Draw (Y-axis)
                const forwardEffect = -cueBall.spin.y * 14;
                // English / Side-spin (X-axis)
                const sideEffect = cueBall.spin.x * 10;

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

          // 2. Pocket collisions
          let ball = null;
          let pocket = null;

          if (bodyA.isBall && bodyB.isPocket) {
            ball = bodyA;
            pocket = bodyB;
          } else if (bodyB.isBall && bodyA.isPocket) {
            ball = bodyB;
            pocket = bodyA;
          }

          if (!ball || !pocket) return;

          if (pocketedBodies.has(ball)) return;

          const toPocketX = pocket.position.x - ball.position.x;
          const toPocketY = pocket.position.y - ball.position.y;

          const distToPocket = Math.hypot(toPocketX, toPocketY);

          if (distToPocket < 0.001) {
            if(ball.ballColor === COLORS.redBall) {
              setRedBalls((prev) => prev - 1);
            } else if(ball.ballColor === COLORS.yellowBall) {
              setYellowBalls((prev) => prev - 1);
            }
            pocketedBodies.add(ball);
            return;
          }

          const dirX = toPocketX / distToPocket;
          const dirY = toPocketY / distToPocket;

          const velX = ball.velocity.x;
          const velY = ball.velocity.y;

          const speed = Math.hypot(velX, velY);

          if (speed < 0.05) return;

          let cosAngle = (velX * dirX + velY * dirY) / speed;
          cosAngle = Math.max(-1, Math.min(1, cosAngle));

          const entryAngleDegrees = (Math.acos(cosAngle) * 180) / Math.PI;

          if (entryAngleDegrees <= MAX_ENTRY_ANGLE) {
            if(ball.ballColor === COLORS.redBall) {
              setRedBalls((prev) => prev - 1);
            } else if(ball.ballColor === COLORS.yellowBall) {
              setYellowBalls((prev) => prev - 1);
            }
            
            pocketedBodies.add(ball);
          }
        });
      }

      function removePocketedBalls() {
        pocketedBodies.forEach((ball) => {
          Matter.World.remove(world, ball);
          balls = balls.filter((item) => item !== ball);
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
          { x: feltLeft - 2, y: feltTop - 2, r: 22 },
          { x: midX, y: feltTop - 6, r: 20 },
          { x: feltRight + 2, y: feltTop - 2, r: 22 },
          { x: feltLeft - 2, y: feltBottom + 2, r: 22 },
          { x: midX, y: feltBottom + 6, r: 20 },
          { x: feltRight + 2, y: feltBottom + 2, r: 22 },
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
          p.push();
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

        p.push();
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

        const shotPower = (powerRef.current / 100) * 20;

        if (shotPower <= 0) return false;

        cueBall.spin = { ...spinRef.current };
        cueBall.shotAngle = aimAngle; // Store original shot angle

        Matter.Body.setVelocity(cueBall, {
          x: Math.cos(aimAngle) * shotPower,
          y: Math.sin(aimAngle) * shotPower,
        });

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

      p.mouseMoved = updateAim;
      p.mousePressed = handleMousePressed;
    };

    myP5 = new p5(sketch, sketchRef.current);

    return () => {
      if (myP5) {
        myP5.remove();
      }
    };
  }, []);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: "24px",
        width: "100%",
      }}
    >
      <div ref={sketchRef} className="physics-sketch" />

      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "center",
          gap: "24px",
          backgroundColor: "#1F2937",
          borderRadius: "12px",
          padding: "20px",
          color: "white",
          boxShadow: "0 10px 15px -3px rgba(0, 0, 0, 0.1)",
        }}
      >
        {/* Cue Spin Circular Pad */}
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
            onClick={(e) => {
              const rect = spinPadRef.current.getBoundingClientRect();
              const x =
                (e.clientX - rect.left - rect.width / 2) / (rect.width / 2);
              const y =
                (e.clientY - rect.top - rect.height / 2) / (rect.height / 2);
              const dist = Math.hypot(x, y);
              setSpin(dist <= 1 ? { x, y } : { x: x / dist, y: y / dist });
            }}
            style={{
              position: "relative",
              width: "96px",
              height: "96px",
              borderRadius: "50%",
              backgroundColor: "#F5F5F0",
              border: "4px solid #4B5563",
              cursor: "pointer",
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
          style={{ width: "1px", height: "192px", backgroundColor: "#374151" }}
        />

        {/* Power Slider */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: "16px",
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
              height: "160px",
              width: "28px",
              touchAction: "pan-x",
            }}
            onPointerDown={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>
      </div>
        <p>Red Balls: {redBalls}</p>
        <p>Yellow Balls: {yellowBalls}</p>
    </div>
  );
};

export default PhysicsSketch;
