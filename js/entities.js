/**
 * Microverse — Entity models: Player robot, Patrol Drone AI, Particles, and EMP rings.
 */
(function () {
  "use strict";

  const { TILE, PLAYER_CFG } = window.MV;

  class Player {
    constructor(x, y) {
      this.x = x;
      this.y = y;
      this.vx = 0;
      this.vy = 0;
      this.facingX = 0;
      this.facingY = 1;
      this.radius = PLAYER_CFG.radius;
      this.hp = PLAYER_CFG.maxHp;
      this.maxHp = PLAYER_CFG.maxHp;
      this.invulnTimer = 0;
      this.flashTimer = 0;
      this.dashTimer = 0;
      this.dashCooldown = 0;
      this.dashDirX = 0;
      this.dashDirY = 1;
      this.empCooldown = 0;
      this.acidTimer = 0;
      this.animTimer = 0;
      this.moving = false;
      this.damageTaken = 0;
      this.trail = [];
    }

    get dashReady() {
      return this.dashCooldown <= 0;
    }

    get empReady() {
      return this.empCooldown <= 0;
    }

    get dashProgress() {
      return Math.max(0, Math.min(1, 1 - this.dashCooldown / PLAYER_CFG.dashCooldown));
    }

    get empProgress() {
      return Math.max(0, Math.min(1, 1 - this.empCooldown / PLAYER_CFG.empCooldown));
    }

    applyDamage(amount, knockX = 0, knockY = 0) {
      if (this.invulnTimer > 0 || this.dashTimer > 0) return false;
      this.hp = Math.max(0, this.hp - amount);
      this.damageTaken += amount;
      this.invulnTimer = PLAYER_CFG.invulnDuration;
      this.flashTimer = 0.28;
      this.vx += knockX;
      this.vy += knockY;
      return true;
    }

    heal(amount) {
      const prev = this.hp;
      this.hp = Math.min(this.maxHp, this.hp + amount);
      return this.hp - prev;
    }
  }

  class Drone {
    constructor(def) {
      this.id = def.id;
      this.kind = def.kind; // "scout" | "bio" | "hunter"
      this.speed = def.speed;
      this.chaseSpeed = def.chaseSpeed;
      this.detectRange = def.detectRange;
      this.waypoints = def.waypoints.map((w) => ({ x: w.x * TILE, y: w.y * TILE }));
      this.wpIndex = 1 % this.waypoints.length;
      this.x = this.waypoints[0].x;
      this.y = this.waypoints[0].y;
      this.vx = 0;
      this.vy = 0;
      this.radius = 11;
      this.angle = 0;
      this.state = "patrol"; // "patrol" | "chase" | "return" | "stunned"
      this.stunTimer = 0;
      this.alertTimer = 0;
      this.waitTimer = 0;
      this.lastSeenX = this.x;
      this.lastSeenY = this.y;
      this.bobPhase = Math.random() * Math.PI * 2;
      this.alertPlayed = false;
    }

    stun(duration) {
      this.state = "stunned";
      this.stunTimer = duration;
      this.alertTimer = 0;
    }

    update(dt, player, game) {
      this.bobPhase += dt * 4.5;

      if (this.state === "stunned") {
        this.stunTimer -= dt;
        this.vx = 0;
        this.vy = 0;
        if (Math.random() < dt * 8) {
          game.spawnParticle(
            this.x + (Math.random() - 0.5) * 18,
            this.y + (Math.random() - 0.5) * 18,
            (Math.random() - 0.5) * 40,
            (Math.random() - 0.5) * 40,
            0.25,
            "#38e8ff",
            2
          );
        }
        if (this.stunTimer <= 0) {
          this.state = "return";
          this.alertPlayed = false;
        }
        return;
      }

      // Check player visibility (distance + cone angle + unobstructed line-of-sight)
      const dxp = player.x - this.x;
      const dyp = player.y - this.y;
      const distP = Math.hypot(dxp, dyp);
      const angleToP = Math.atan2(dyp, dxp);
      let angleDiff = Math.abs(angleToP - this.angle);
      if (angleDiff > Math.PI) angleDiff = Math.PI * 2 - angleDiff;

      const seesPlayer =
        distP < this.detectRange &&
        (distP < 52 || angleDiff < 1.02 || this.state === "chase") &&
        game.hasLineOfSight(this.x, this.y, player.x, player.y);

      if (seesPlayer) {
        if (this.state !== "chase" && !this.alertPlayed) {
          this.alertPlayed = true;
          game.audio.playAlert();
          game.addFloatingText(this.x, this.y - 22, "!", "#ff4d6d");
        }
        this.state = "chase";
        this.alertTimer = 1.6;
        this.lastSeenX = player.x;
        this.lastSeenY = player.y;
      } else if (this.state === "chase") {
        this.alertTimer -= dt;
        if (this.alertTimer <= 0) {
          this.state = "return";
          this.alertPlayed = false;
        }
      }

      // Steering target
      let targetX = this.x;
      let targetY = this.y;
      let moveSpeed = this.speed;

      if (this.state === "chase") {
        targetX = this.lastSeenX;
        targetY = this.lastSeenY;
        moveSpeed = this.chaseSpeed;
      } else if (this.state === "return") {
        const wp = this.waypoints[this.wpIndex];
        targetX = wp.x;
        targetY = wp.y;
        moveSpeed = this.speed * 0.95;
        if (Math.hypot(targetX - this.x, targetY - this.y) < 10) {
          this.state = "patrol";
        }
      } else {
        if (this.waitTimer > 0) {
          this.waitTimer -= dt;
          this.vx = 0;
          this.vy = 0;
          return;
        }
        const wp = this.waypoints[this.wpIndex];
        targetX = wp.x;
        targetY = wp.y;
        if (Math.hypot(targetX - this.x, targetY - this.y) < 6) {
          this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
          this.waitTimer = 0.25;
        }
      }

      const dtx = targetX - this.x;
      const dty = targetY - this.y;
      const distT = Math.hypot(dtx, dty);
      if (distT > 2) {
        const desiredVx = (dtx / distT) * moveSpeed;
        const desiredVy = (dty / distT) * moveSpeed;
        this.vx = desiredVx;
        this.vy = desiredVy;

        // Smooth facing rotation
        const desiredAngle = Math.atan2(dty, dtx);
        let diff = desiredAngle - this.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.angle += diff * Math.min(1, dt * 8);

        // Move with wall collision sliding
        const nextX = this.x + this.vx * dt;
        const nextY = this.y + this.vy * dt;
        if (!game.circleHitsSolid(nextX, this.y, this.radius, true)) {
          this.x = nextX;
        } else if (this.state === "chase") {
          this.alertTimer -= dt * 1.4;
        }
        if (!game.circleHitsSolid(this.x, nextY, this.radius, true)) {
          this.y = nextY;
        } else if (this.state === "chase") {
          this.alertTimer -= dt * 1.4;
        }
      }
    }
  }

  class Particle {
    constructor(x, y, vx, vy, life, color, size = 2.5) {
      this.x = x;
      this.y = y;
      this.vx = vx;
      this.vy = vy;
      this.life = life;
      this.maxLife = life;
      this.color = color;
      this.size = size;
    }

    update(dt) {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.vx *= 0.94;
      this.vy *= 0.94;
      this.life -= dt;
    }
  }

  class FloatingText {
    constructor(x, y, text, color) {
      this.x = x;
      this.y = y;
      this.text = text;
      this.color = color;
      this.life = 1.05;
      this.maxLife = 1.05;
    }

    update(dt) {
      this.y -= 28 * dt;
      this.life -= dt;
    }
  }

  class Shockwave {
    constructor(x, y, maxRadius, color = "#38e8ff") {
      this.x = x;
      this.y = y;
      this.radius = 6;
      this.maxRadius = maxRadius;
      this.color = color;
      this.life = 0.42;
      this.maxLife = 0.42;
    }

    update(dt) {
      this.life -= dt;
      const t = 1 - Math.max(0, this.life / this.maxLife);
      this.radius = 6 + (this.maxRadius - 6) * (1 - Math.pow(1 - t, 3));
    }
  }

  window.MV.Player = Player;
  window.MV.Drone = Drone;
  window.MV.Particle = Particle;
  window.MV.FloatingText = FloatingText;
  window.MV.Shockwave = Shockwave;
})();
