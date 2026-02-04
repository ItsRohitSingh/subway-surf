import * as THREE from 'three';
import { CONSTANTS } from './constants.js';

export class Player {
    constructor(scene) {
        this.scene = scene;
        this.mesh = null;
        this.laneIndex = 1; // 0=Left, 1=Center, 2=Right
        this.targetX = 0;
        this.currentX = 0;

        this.isJumping = false;
        this.isFlying = false;
        this.verticalVelocity = 0;
        this.groundY = 0.5; // Half height of player (center pos)

        this.isRunning = false;
        this.jumpForce = CONSTANTS.JUMP_FORCE; // Dynamic

        this.height = CONSTANTS.PLAYER_HEIGHT;

        this.init();
    }

    init() {
        const geometry = new THREE.CapsuleGeometry(0.4, 0.8, 4, 8); // total height ~1.2 + radius tops
        const material = new THREE.MeshStandardMaterial({ color: CONSTANTS.COLOR_PLAYER });
        this.mesh = new THREE.Mesh(geometry, material);
        this.mesh.castShadow = true;
        this.mesh.position.set(0, 1, 0);
        this.scene.add(this.mesh);

        this.setupInputs();
    }

    setupInputs() {
        window.addEventListener('keydown', (e) => this.handleKey(e));

        // Basic touch swipe detection
        let touchStartX = 0;
        let touchStartY = 0;

        window.addEventListener('touchstart', e => {
            touchStartX = e.changedTouches[0].screenX;
            touchStartY = e.changedTouches[0].screenY;
        });

        window.addEventListener('touchend', e => {
            const touchEndX = e.changedTouches[0].screenX;
            const touchEndY = e.changedTouches[0].screenY;
            this.handleSwipe(touchStartX, touchStartY, touchEndX, touchEndY);
        });
    }

    handleKey(e) {
        if (!this.isRunning) return;

        switch (e.key) {
            case 'ArrowLeft':
            case 'a':
            case 'A':
                this.changeLane(-1);
                break;
            case 'ArrowRight':
            case 'd':
            case 'D':
                this.changeLane(1);
                break;
            case 'ArrowUp':
            case 'w':
            case 'W':
            case ' ':
                this.jump();
                break;
            case 'ArrowDown':
            case 's':
            case 'S':
                this.roll();
                break;
        }
    }

    handleSwipe(sx, sy, ex, ey) {
        if (!this.isRunning) return;

        const dx = ex - sx;
        const dy = ey - sy;

        if (Math.abs(dx) > Math.abs(dy)) {
            // Horizontal
            if (Math.abs(dx) > 30) {
                if (dx > 0) this.changeLane(1);
                else this.changeLane(-1);
            }
        } else {
            // Vertical
            if (Math.abs(dy) > 30) {
                if (dy < 0) this.jump(); // Swipe Up (screen coords y goes down)
                else this.roll();
            }
        }
    }

    changeLane(dir) {
        const newIndex = this.laneIndex + dir;
        if (newIndex >= 0 && newIndex < 3) {
            this.laneIndex = newIndex;
            this.targetX = CONSTANTS.LANES[this.laneIndex];
        }
    }

    jump() {
        if (!this.isJumping && !this.isFlying) {
            this.isJumping = true;
            this.verticalVelocity = this.jumpForce;
        }
    }

    roll() {
        // Simple scale down for now
        // In real game, animation state
        if (!this.isJumping) {
            this.mesh.scale.y = 0.5;
            setTimeout(() => {
                this.mesh.scale.y = 1.0;
            }, 800);
        } else {
            // Fast drop
            this.verticalVelocity = -15;
        }
    }

    update(dt) {
        if (!this.isRunning) return;

        // Lane Lerp
        this.currentX = THREE.MathUtils.lerp(this.currentX, this.targetX, dt * CONSTANTS.LANE_SWITCH_SPEED);
        this.mesh.position.x = this.currentX;

        // Jump Physics
        // We need to know the 'ground' height at current position.
        // This should be passed in or queryable, but for now let's assume 0 unless on object.
        // The Game loop should set this.groundBaseY before update? 
        // Or we pass it in update.

        const groundY = this.groundBaseY || 0; // Default ground is 0? Actually mesh y=1 is base standing.
        // If groundY is passed as the SURFACE Y.
        // Then Standing Y = groundY + 1.

        if (this.isFlying) {
            // Jetpack Mode: Smoothly ascend to height 6
            const targetY = 6;
            this.mesh.position.y = THREE.MathUtils.lerp(this.mesh.position.y, targetY, dt * 2);
            this.verticalVelocity = 0;
            this.isJumping = false;
        }
        else if (this.isJumping) {
            this.mesh.position.y += this.verticalVelocity * dt;
            this.verticalVelocity += CONSTANTS.GRAVITY * dt;
        } else {
            // Gravity if we step off a platform/train
            // If we are NOT jumping, we should stick to groundY + 1.
            // But if we are falling?
            if (this.mesh.position.y > groundY + 1.1) {
                // Falling state
                this.verticalVelocity += CONSTANTS.GRAVITY * dt;
                this.mesh.position.y += this.verticalVelocity * dt;
            } else {
                // Snap to ground
                this.mesh.position.y = groundY + 1;
                this.verticalVelocity = 0;
            }
        }

        // Floor check
        if (this.mesh.position.y <= groundY + 1) {
            this.mesh.position.y = groundY + 1;
            this.isJumping = false;
            this.verticalVelocity = Math.max(0, this.verticalVelocity); // Don't accumulate negative
        }

        // Move Forward (simulated by World moving, or Player moving? Prompt says Player runs)
        // Game logic moves "distance" but we need to actually move player mesh Z so world gen spawns ahead?
        // Actually, easiest is Player moves +Z, camera follows.
        // So we need speed from Game. Or we store speed locally.
        // Let's simple sync Z with Game distance logic OR have Player manage its Z.
        // Better: Player moves. Game reads Player Z.

        // We need speed here. Pass it or read it.
        // For loose coupling, let's just use a simplified move here or let Game drive Z.
        // Implementation in Game.js: "this.distance += this.speed * dt;"
        // So Game handles Z. Updates player Z.

        // WAIT. Game.js: "this.score = Math.floor(this.distance);"
        // It updates distance. IT SHOULD update player Mesh Z too.
    }

    // IMPORTANT: Game.js calls this, but we forgot to pass speed or move Z.
    // Let's fix loop logic. The Game loop increases `distance`.
    // We should set `this.mesh.position.z` to `game.distance`.
    // But Player doesn't know about Game instance.
    // Refactor: Game.js passes speed/z to Player.update OR we just let Player handle X/Y and Game sets Z.
    // Let's modify Player to NOT handle Z in update, but Game does it.

    get position() {
        return this.mesh.position;
    }

    getHitbox() {
        return new THREE.Box3().setFromObject(this.mesh);
    }

    reset() {
        this.laneIndex = 1;
        this.targetX = 0;
        this.currentX = 0;
        this.mesh.position.set(0, 1, 0);
        this.isJumping = false;
        this.verticalVelocity = 0;
        this.mesh.scale.y = 1.0;
        this.isRunning = false;
    }
}
