import * as THREE from 'three';
import { World } from './World.js';
import { Player } from './Player.js';
import { CONSTANTS } from './constants.js';

export class Game {
    constructor() {
        this.container = document.querySelector('#app');
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.world = null;
        this.player = null;
        this.clock = new THREE.Clock();
        this.isPaused = false;
        this.isRunning = false;
        this.isGameOver = false;
        this.score = 0;
        this.coins = 0;
        this.speed = CONSTANTS.SPEED_INIT;
        this.distance = 0;

        // Powerup States
        this.activePowerups = {
            magnet: 0,
            jump: 0,
            double: 0,
            jetpack: 0
        };
    }

    init() {
        this.createScene();
        this.world = new World(this.scene);
        this.player = new Player(this.scene);

        this.setupInputs();
        this.setupUI();

        // Resize handler
        window.addEventListener('resize', () => this.onWindowResize(), false);

        // Start animation loop
        this.renderer.setAnimationLoop(() => this.update());
    }

    createScene() {
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(CONSTANTS.COLOR_SKY);
        this.scene.fog = new THREE.Fog(CONSTANTS.COLOR_SKY, 20, CONSTANTS.SPAWN_DISTANCE - 10);

        this.camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 300);
        this.camera.position.set(0, 5, 8);
        this.camera.lookAt(0, 0, -10);

        this.renderer = new THREE.WebGLRenderer({ antialias: true });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.container.appendChild(this.renderer.domElement);

        // Lights
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
        this.scene.add(ambientLight);

        const dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
        dirLight.position.set(20, 50, 20);
        dirLight.castShadow = true;
        dirLight.shadow.mapSize.width = 2048;
        dirLight.shadow.mapSize.height = 2048;
        dirLight.shadow.camera.near = 0.5;
        dirLight.shadow.camera.far = 100;
        dirLight.shadow.camera.left = -30;
        dirLight.shadow.camera.right = 30;
        dirLight.shadow.camera.top = 30;
        dirLight.shadow.camera.bottom = -30;
        this.scene.add(dirLight);
    }

    setupInputs() {
        // Global input handler
        const handleGlobalInput = () => {
            if (this.isGameOver) {
                this.resetGame();
                return;
            }
            if (!this.isRunning && !this.isPaused) {
                this.startGame();
            }
        };

        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.togglePause();
                return;
            }
            handleGlobalInput();
        });

        // Loop inputs (Touch/Mouse)
        ['touchstart', 'mousedown'].forEach(evt => {
            document.addEventListener(evt, (e) => {
                if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
                handleGlobalInput();
            }, { passive: false });
        });

        document.getElementById('restart-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.resetGame();
        });

        // Pause UI
        document.getElementById('pause-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.togglePause();
        });
        document.getElementById('resume-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.togglePause();
        });
    }

    setupUI() {
        this.scoreDisplay = document.getElementById('score-display');
        this.coinDisplay = document.getElementById('coin-display');
        this.startScreen = document.getElementById('start-screen');
        this.gameOverScreen = document.getElementById('game-over-screen');
        this.pauseScreen = document.getElementById('pause-screen');
        this.hud = document.getElementById('hud');
        this.finalScore = document.getElementById('final-score');
        this.timerContainer = document.getElementById('powerup-timers'); // New container
    }

    updateUI() {
        this.scoreDisplay.innerText = this.score;
        this.coinDisplay.innerText = this.coins;

        // Render Timers
        if (this.timerContainer) {
            this.timerContainer.innerHTML = '';
            for (const [type, time] of Object.entries(this.activePowerups)) {
                if (time > 0) {
                    const pct = (time / CONSTANTS.POWERUP_DURATION) * 100;
                    const label = type.toUpperCase().substring(0, 3);
                    let colorClass = 'bg-gray-500';
                    if (type === 'magnet') colorClass = 'bg-red-500';
                    if (type === 'jump') colorClass = 'bg-green-500';
                    if (type === 'double') colorClass = 'bg-blue-500';
                    if (type === 'jetpack') colorClass = 'bg-purple-500';

                    const html = `
                    <div class="glass-panel px-4 py-2 rounded-lg flex items-center gap-3 animate-pulse">
                       <div class="w-8 h-8 rounded ${colorClass} flex items-center justify-center text-xs font-bold text-white shadow-sm">${label}</div>
                       <div class="h-2 w-32 bg-gray-700 rounded-full overflow-hidden">
                           <div class="h-full ${colorClass} transition-all duration-200" style="width: ${pct}%"></div>
                       </div>
                       <span class="text-white font-bold text-sm min-w-[20px]">${Math.ceil(time)}s</span>
                     </div>
                    `;
                    this.timerContainer.insertAdjacentHTML('beforeend', html);
                }
            }
        }
    }

    togglePause() {
        if (!this.isRunning || this.isGameOver) return;
        this.isPaused = !this.isPaused;

        if (this.isPaused) {
            this.pauseScreen.classList.remove('hidden');
            this.clock.stop(); // Stop clock to freeze time
        } else {
            this.pauseScreen.classList.add('hidden');
            this.clock.start(); // Resume clock
        }
    }

    startGame() {
        if (this.isRunning) return;
        this.isRunning = true;
        this.isPaused = false;
        this.startScreen.classList.add('hidden');
        this.hud.classList.remove('hidden');
        this.player.isRunning = true;
    }

    resetGame() {
        this.isGameOver = false;
        this.isRunning = false;
        this.isPaused = false;
        this.score = 0;
        this.coins = 0;
        this.distance = 0;
        this.speed = CONSTANTS.SPEED_INIT;

        // Reset Powerups
        this.activePowerups = {
            magnet: 0,
            jump: 0,
            double: 0,
            jetpack: 0
        };
        this.player.isFlying = false;
        this.player.jumpForce = CONSTANTS.JUMP_FORCE;

        this.gameOverScreen.classList.add('hidden');
        this.startScreen.classList.remove('hidden');
        this.hud.classList.add('hidden');
        this.pauseScreen.classList.add('hidden'); // ensure hidden

        this.world.reset();
        this.player.reset();
        this.updateUI();
    }

    gameOver() {
        this.isRunning = false;
        this.isGameOver = true;
        this.player.isRunning = false;
        this.finalScore.innerText = Math.floor(this.score);
        this.hud.classList.add('hidden');
        this.gameOverScreen.classList.remove('hidden');
    }

    update() {
        if (this.isPaused) return;

        let dt = this.clock.getDelta();
        if (dt > 0.1) dt = 0.1; // Cap dt to prevent huge jumps on tab switch

        if (this.isRunning && !this.isGameOver) {
            // Speed progression
            if (this.speed < CONSTANTS.SPEED_MAX) {
                this.speed += CONSTANTS.SPEED_INCREMENT * dt;
            }

            // Update Score & Distance (Move negative Z)
            this.distance -= this.speed * dt;
            this.score = Math.floor(Math.abs(this.distance));

            // Handle Powerup Timers
            for (const key in this.activePowerups) {
                if (this.activePowerups[key] > 0) {
                    this.activePowerups[key] -= dt;
                    if (this.activePowerups[key] <= 0) {
                        this.activePowerups[key] = 0;
                        this.deactivatePowerup(key);
                    }
                }
            }

            // Sync player Z to distance
            this.player.mesh.position.z = this.distance;

            // Ground Height Check (Ramps/Trains)
            const groundY = this.world.getGroundHeight(this.player.position.x, this.player.position.z);
            this.player.groundBaseY = groundY;

            // Update entities
            this.player.update(dt);
            this.world.update(dt, this.distance, this.activePowerups.magnet > 0, this.player.mesh.position, this.player.isFlying);

            this.updateUI();

            // Collision Check (Simplified for now)
            this.checkCollisions();

            // Camera follow
            // Camera stays at fixed offset relative to player Z (+8 is behind, since we move -Z)
            // Player at -100. Cam at -92. Looking at -INF.
            const targetX = this.player.position.x * 0.3;
            const camZ = this.player.position.z + 8;
            this.camera.position.z = camZ;
            this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, targetX, dt * 5);

            // Look ahead of player
            this.camera.lookAt(0, 0, this.player.position.z - 20);
        } else {
            // Idle animations if needed
            if (this.player && !this.isGameOver) {
                // maybe idle breathe?
            }
        }

        this.renderer.render(this.scene, this.camera);
    }

    checkCollisions() {
        const collisions = this.world.checkCollisions(this.player.getHitbox());
        if (collisions.hit) {
            if (collisions.type === 'obstacle') {
                if (!this.activePowerups.jetpack) { // Invincible with jetpack?
                    this.gameOver();
                }
            } else if (collisions.type === 'coin') {
                let points = 1;
                if (this.activePowerups.double > 0) points = 2;
                this.coins += points;
            } else if (collisions.type === 'powerup') {
                this.activatePowerup(collisions.obj.userData.powerType);
            }
        }
    }

    activatePowerup(type) {
        console.log("Activated " + type);
        this.activePowerups[type] = CONSTANTS.POWERUP_DURATION;

        if (type === 'jump') {
            // Mod player
            // We handle logic in update
        }
        if (type === 'jetpack') {
            // Fly up
            this.player.isJumping = false;
            this.player.isFlying = true;
            this.player.verticalVelocity = 0;

            // Spawn trail of coins for the duration
            // Speed approx 15-20. Duration 10s. Dist = 200.
            const dist = this.speed * CONSTANTS.POWERUP_DURATION * 0.9; // 0.9 safety
            this.world.spawnCoinTrail(this.player.mesh.position.z, dist);
        }
        if (type === 'jump') {
            this.player.jumpForce = CONSTANTS.JUMP_FORCE * 1.5;
        }
    }

    deactivatePowerup(type) {
        console.log("Deactivated " + type);
        if (type === 'jetpack') {
            this.player.isFlying = false;
        }
        if (type === 'jump') {
            this.player.jumpForce = CONSTANTS.JUMP_FORCE;
        }
    }



    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
}
