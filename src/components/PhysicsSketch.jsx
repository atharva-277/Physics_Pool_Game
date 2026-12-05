import React, { useEffect, useRef, useState } from "react";
import p5 from "p5";
import Matter from "matter-js";

const PhysicsSketch = () => {
  const sketchRef = useRef(null);
  const [power, setPower] = useState(60);
  const powerRef = useRef(power);

  powerRef.current = power;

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
        const feltRight = width - 34; // 866
        const feltTop = 34;
        const feltBottom = height - 34; // 526

        const middleX = TABLE.middleX; // 450
        const wallThickness = 40;
        const halfThickness = wallThickness / 2;
        const cornerGap = 30;
        const middleGap = 30;

        // 1. Top-Left Rail (Bottom edge sits exactly at y = feltTop)
        const topLeftStartX = feltLeft + cornerGap;
        const topLeftEndX = middleX - middleGap / 2;
        createWall(
          (topLeftStartX + topLeftEndX) / 2,
          feltTop - halfThickness,
          topLeftEndX - topLeftStartX,
          wallThickness,
        );

        // 2. Top-Right Rail (Bottom edge sits exactly at y = feltTop)
        const topRightStartX = middleX + middleGap / 2;
        const topRightEndX = feltRight - cornerGap;
        createWall(
          (topRightStartX + topRightEndX) / 2,
          feltTop - halfThickness,
          topRightEndX - topRightStartX,
          wallThickness,
        );

        // 3. Bottom-Left Rail (Top edge sits exactly at y = feltBottom)
        createWall(
          (topLeftStartX + topLeftEndX) / 2,
          feltBottom + halfThickness,
          topLeftEndX - topLeftStartX,
          wallThickness,
        );

        // 4. Bottom-Right Rail (Top edge sits exactly at y = feltBottom)
        createWall(
          (topRightStartX + topRightEndX) / 2,
          feltBottom + halfThickness,
          topRightEndX - topRightStartX,
          wallThickness,
        );

        // 5. Left Rail (Right edge sits exactly at x = feltLeft)
        const leftStartY = feltTop + cornerGap;
        const leftEndY = feltBottom - cornerGap;
        createWall(
          feltLeft - halfThickness,
          (leftStartY + leftEndY) / 2,
          wallThickness,
          leftEndY - leftStartY,
        );

        // 6. Right Rail (Left edge sits exactly at x = feltRight)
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
          { x: feltLeft, y: feltTop }, // Top-Left corner
          { x: midX, y: feltTop }, // Top-Middle
          { x: feltRight, y: feltTop }, // Top-Right corner
          { x: feltLeft, y: feltBottom }, // Bottom-Left corner
          { x: midX, y: feltBottom }, // Bottom-Middle
          { x: feltRight, y: feltBottom }, // Bottom-Right corner
        ];

        positions.forEach((position) => {
          const pocket = Matter.Bodies.circle(
            position.x,
            position.y,
            TABLE.pocketRadius,
            {
              isStatic: true,
              isSensor: true,
              label: "pocket",
            },
          );

          pocket.isPocket = true;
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
            // add trajectory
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
        pockets.forEach((pocket) => {
          const { x, y } = pocket.position;

          p.noStroke();
          p.fill("#33251D");
          p.circle(x, y, 62);

          p.fill(COLORS.pocket);
          p.circle(x, y, TABLE.pocketRadius * 2);

          p.fill("#050505");
          p.circle(x, y, 40);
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
    <div className="flex items-center justify-center gap-8 w-full">
      <div ref={sketchRef} className="physics-sketch" />

      <div className="flex flex-col items-center justify-center gap-4 bg-gray-800 rounded-xl p-5 text-white">
        <h3 className="font-bold tracking-widest text-sm">POWER</h3>

        <span className="text-2xl font-bold">{power}%</span>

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
            height: "220px",
            width: "28px",
            touchAction: "pan-x",
          }}
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        />
      </div>
    </div>
  );
};

export default PhysicsSketch;
