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

  const spinPadRef = useRef(null);

  useEffect(() => {
    let myP5;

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
        const wallThickness = 40;
        const halfThickness = wallThickness / 2;
        const cornerGap = 48;
        const middleGap = 56;

        // Top-Left Rail
        const topLeftStartX = feltLeft + cornerGap;
        const topLeftEndX = middleX - middleGap / 2;
        createWall(
          (topLeftStartX + topLeftEndX) / 2,
          feltTop - halfThickness,
          topLeftEndX - topLeftStartX,
          wallThickness,
        );

        // Top-Right Rail
        const topRightStartX = middleX + middleGap / 2;
        const topRightEndX = feltRight - cornerGap;
        createWall(
          (topRightStartX + topRightEndX) / 2,
          feltTop - halfThickness,
          topRightEndX - topRightStartX,
          wallThickness,
        );

        // Bottom-Left Rail
        createWall(
          (topLeftStartX + topLeftEndX) / 2,
          feltBottom + halfThickness,
          topLeftEndX - topLeftStartX,
          wallThickness,
        );

        // Bottom-Right Rail
        createWall(
          (topRightStartX + topRightEndX) / 2,
          feltBottom + halfThickness,
          topRightEndX - topRightStartX,
          wallThickness,
        );

        // Left Rail
        const leftStartY = feltTop + cornerGap;
        const leftEndY = feltBottom - cornerGap;
        createWall(
          feltLeft - halfThickness,
          (leftStartY + leftEndY) / 2,
          wallThickness,
          leftEndY - leftStartY,
        );

        // Right Rail
        createWall(
          feltRight + halfThickness,
          (leftStartY + leftEndY) / 2,
          wallThickness,
          leftEndY - leftStartY,
        );

        createPockets();
      }

      function createPockets() {
        const feltLeft = 34;
        const feltRight = width - 34;
        const feltTop = 34;
        const feltBottom = height - 34;
        const midX = TABLE.middleX;

        const positions = [
          // Top-left
          { x: feltLeft, y: feltTop, sx: 10, sy: 10 },

          // Top-middle
          { x: midX, y: feltTop, sx: midX, sy: 0 },

          // Top-right
          { x: feltRight, y: feltTop, sx: width - 10, sy: 10 },

          // Bottom-left
          { x: feltLeft, y: feltBottom, sx: 10, sy: height - 10 },

          // Bottom-middle
          { x: midX, y: feltBottom, sx: midX, sy: height },

          // Bottom-right
          {
            x: feltRight,
            y: feltBottom,
            sx: width - 10,
            sy: height - 10,
          },
        ];

        positions.forEach((position) => {
          const pocket = Matter.Bodies.circle(position.sx, position.sy, 15, {
            isStatic: true,
            isSensor: true,
            label: "pocket",
          });

          pocket.isPocket = true;

          // Preserve the visual location separately
          pocket.visualPosition = {
            x: position.x,
            y: position.y,
          };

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
        createBall(320, 280, COLORS.whiteBall);
        createBall(390, 280, COLORS.redBall);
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
        p.push();
        p.noStroke();
        p.fill(COLORS.wood);
        p.rect(0, 0, width, height, 20);

        p.stroke(COLORS.woodHighlight);
        p.strokeWeight(3);
        p.noFill();
        p.rect(8, 8, width - 16, height - 16, 16);

        p.noStroke();
        p.fill(COLORS.felt);
        p.rect(34, 34, width - 68, height - 68, 8);

        p.stroke(COLORS.feltHighlight);
        p.strokeWeight(2);
        p.noFill();
        p.rect(43, 43, width - 86, height - 86, 5);

        drawPockets();
        p.pop();
      }

      function drawPockets() {
        pockets.forEach((pocket, index) => {
          const { x, y } = pocket.visualPosition;

          const isCorner = [0, 2, 3, 5].includes(index);

          const angle = [
            Math.PI / 4,
            (3 * Math.PI) / 4,
            -Math.PI / 4,
            (-3 * Math.PI) / 4,
          ][[0, 2, 3, 5].indexOf(index)];

          p.push();
          p.translate(x, y);

          // Outer wooden pocket ring
          p.noStroke();
          p.fill("#33251D");
          p.circle(0, 0, 66);

          // Highlight around the rim
          p.noFill();
          p.stroke("#A16A3D");
          p.strokeWeight(2);
          p.circle(0, 0, 62);

          // Orient the opening
          if (isCorner) {
            p.rotate(angle);
          }

          // Main pocket opening
          p.noStroke();
          p.fill("#080808");
          p.ellipse(0, 0, isCorner ? 56 : 58, 46);

          // Inner depth
          p.fill("#020202");
          p.ellipse(0, 0, 40, 34);

          // Subtle depth highlight
          p.fill(255, 18);
          p.ellipse(0, -7, 22, 5);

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
    </div>
  );
};

export default PhysicsSketch;
