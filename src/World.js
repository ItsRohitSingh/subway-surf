import * as THREE from 'three';
import { CONSTANTS } from './constants.js';

export class World {
    constructor(scene) {
        this.scene = scene;
        this.groundSegments = [];
        this.obstacles = [];
        this.coins = [];
        this.spawnZ = -10; // Start spawning a bit ahead (negative)

        // Materials
        this.groundMaterial = new THREE.MeshStandardMaterial({ color: CONSTANTS.COLOR_GROUND });
        this.curvedMaterial(this.groundMaterial);

        this.obstacleMaterial = new THREE.MeshStandardMaterial({ color: CONSTANTS.COLOR_OBSTACLE });
        this.curvedMaterial(this.obstacleMaterial);

        this.trainMaterial = new THREE.MeshStandardMaterial({ color: CONSTANTS.COLOR_TRAIN });
        this.curvedMaterial(this.trainMaterial);

        this.rampMaterial = new THREE.MeshStandardMaterial({ color: 0x666666 }); // Gray ramp
        this.curvedMaterial(this.rampMaterial);

        // Powerup Materials
        this.matMagnet = new THREE.MeshStandardMaterial({ color: CONSTANTS.COLOR_MAGNET });
        this.matJump = new THREE.MeshStandardMaterial({ color: CONSTANTS.COLOR_JUMP });
        this.matDouble = new THREE.MeshStandardMaterial({ color: CONSTANTS.COLOR_DOUBLE });
        this.matJetpack = new THREE.MeshStandardMaterial({ color: CONSTANTS.COLOR_JETPACK });
        this.curvedMaterial(this.matMagnet);
        this.curvedMaterial(this.matJump);
        this.curvedMaterial(this.matDouble);
        this.curvedMaterial(this.matJetpack);

        this.coinMaterial = new THREE.MeshStandardMaterial({ color: CONSTANTS.COLOR_COIN, metalness: 0.8, roughness: 0.2 });
        this.curvedMaterial(this.coinMaterial);

        // Initial spawn
        this.initWorld();
    }

    // Helper to inject curvature shader chunk
    curvedMaterial(material) {
        material.onBeforeCompile = (shader) => {
            shader.uniforms.uTime = { value: 0 };
            shader.uniforms.uCurve = { value: 5.0 }; // Curve strength

            shader.vertexShader = `
                uniform float uCurve;
                ${shader.vertexShader}
            `;
            shader.vertexShader = shader.vertexShader.replace(
                '#include <begin_vertex>',
                `
                #include <begin_vertex>
                float theta = length(position.xy);
                // Simple curve based on Z distance from camera (camera is usually around 0 in world space relative to moving objects if we move world, but here we move player)
                // Actually, standard runner curve: drop Y based on Z^2 relative to camera.
                // Since player moves, we need to pass player Z or offset. 
                // For simplicity in V1, let's keep it flat or do the simple "world move player static" approach.
                // REQUIRED: Player moves in this implementation.
                
                // Let's skip complex shader curvature for Step 1 to ensure stability, 
                // as correct synced curvature with moving player requires updating uniforms with player POS.
                `
            );
        };
        // Keeping it simple for now, can iterate on shader later.
    }

    initWorld() {
        // Spawn initial ground
        for (let i = 0; i < 15; i++) {
            this.spawnSegment(-i * CONSTANTS.SEGMENT_LENGTH);
        }
    }

    spawnSegment(zPos) {
        // Ground
        const geo = new THREE.PlaneGeometry(30, CONSTANTS.SEGMENT_LENGTH);
        const mesh = new THREE.Mesh(geo, this.groundMaterial);
        mesh.rotation.x = -Math.PI / 2;
        mesh.position.set(0, 0, zPos);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.groundSegments.push(mesh);

        // Random Obstacles (skip first few segments)
        if (zPos < -50) {
            this.spawnObstacles(zPos);
        }
    }

    spawnObstacles(zPos) {
        // Safe lanes logic: We must ensure at least one lane is NOT blocked by a "impossible to pass" setup.
        // But for "Train" obstacles specifically, we explicitly ensure < 3 trains.
        // Let's randomize what spawns in each lane.

        const lanes = [0, 1, 2];
        const shuffledLanes = lanes.sort(() => Math.random() - 0.5);

        // Check if player is flying (Jetpack)
        // This needs to be passed or accessible.
        // We'll trust the caller to inhibit `spawnObstacles` if flying, 
        // OR we handle it here if we know state. 
        // Better: Caller (World.update) decides whether to spawn Obstacles or Jetpack Coins.
        // So this method stays as "Spawn Obstacles". 

        // Count static obstacles to avoid full wall
        let blockedLanes = 0;

        shuffledLanes.forEach(laneIdx => {
            const laneX = CONSTANTS.LANES[laneIdx];
            const rand = Math.random();

            // 40% chance nothing
            if (rand < 0.4) {
                // But maybe a powerup? Small chance in empty lane
                if (Math.random() < 0.1) {
                    this.createPowerup(laneX, zPos);
                }
                return;
            }

            // If we already blocked 2 lanes with TRAINS, we force empty or jumpable?
            // Prompt: "There should be no situation for now where this long obstacle appears in all 3 lanes together."

            // Types: 'low' (jump), 'high' (crouch), 'train' (move lane)
            // Probabilities: Train 20%, High 30%, Low 30%, Coin 20%? (Normalizing logic needed or simple cascade)

            const typeRand = Math.random();
            let type = 'low'; // default

            if (typeRand < 0.25) {
                // Train
                if (blockedLanes < 2) {
                    this.createTrain(laneX, zPos);
                    blockedLanes++; // Train considered full block
                    return;
                }
            } else if (typeRand < 0.5) {
                type = 'high';
            } else if (typeRand < 0.7) {
                type = 'low';
            } else {
                // Enhanced Coin Spawn: Spawn a line of coins
                this.spawnCoinGroup(laneX, zPos);
                return;
            }

            // Create Barrier (High or Low)
            // 50% chance if it's a Train to have a Ramp leading to it? 
            // Logic needs to be in `createTrain` or `spawnObstacles`. 
            // Let's keep it simple here.
            this.createObstacle(laneX, zPos, type);
        });
    }



    spawnCoinTrail(startZ, distance) {
        // Spawn coins immediately in a trail starting from startZ - offset
        // Go forward (negative Z)

        const count = Math.floor(distance / 2); // Every 2 units
        const waveFreq = 0.2;

        console.log(`Spawning ${count} jetpack coins from ${startZ} to ${startZ - distance}`);

        for (let i = 0; i < count; i++) {
            const z = startZ - 10 - (i * 2); // Start 10 units ahead

            // Pattern: Sine wave lanes
            // Math.sin generates -1 to 1. Map to lanes 0, 1, 2?
            // Lanes X: -2.5, 0, 2.5
            const xOff = Math.sin(i * waveFreq) * 2.5;
            // Quantize to lanes? Or smooth?
            // "constantly changing lanes like in subway surfers" implies smooth or snapped. 
            // Let's snap to nearest lane for collecting ease
            let laneX = 0;
            if (xOff < -1) laneX = -2.5;
            else if (xOff > 1) laneX = 2.5;
            else laneX = 0;

            this.createCoin(laneX, z, 6); // Height 6
        }
    }

    spawnCoinGroup(x, z) {
        // Spawn 5 coins in a line
        for (let i = 0; i < 5; i++) {
            this.createCoin(x, z - i * 1.5);
        }
    }

    createObstacle(x, z, type) {
        // type: 'low' (jump over), 'high' (crouch under)
        // tall obstacle from before was 'tall' -> which was just a big box.
        // Let's refine.

        let height, y, color;

        if (type === 'high') {
            // Crouch obstacle: Floating box. 
            // Player STANDING top ~1.8. ROLLING top ~1.4.
            // Barrier bottom must be > 1.4 (say 1.5) and < 1.8.
            // Let's make it sit at y=2.0 with height 1? (Range 1.5 to 2.5)
            height = 1;
            y = 2.0;
        } else {
            // Low obstacle: Jump over.
            // Player jump max height > ?
            // height 1 -> y=0.5. Top at 1.0. 
            // Player needs to clear 1.0.
            height = 1;
            y = 0.5;
        }

        const geo = new THREE.BoxGeometry(2, height, 1);
        const mesh = new THREE.Mesh(geo, this.obstacleMaterial);
        mesh.position.set(x, y, z);
        mesh.castShadow = true;
        mesh.userData = { type: type === 'high' ? 'obstacle_high' : 'obstacle_low', hit: false };
        this.scene.add(mesh);
        this.obstacles.push(mesh);
    }

    createTrain(x, z) {
        // Long obstacle. height 2.5? Width 2.2? Length 10?
        const length = 10;
        const height = 2.5;
        const geo = new THREE.BoxGeometry(2.2, height, length);
        const mesh = new THREE.Mesh(geo, this.trainMaterial);

        // Z position needs to be centered? 
        // If zPos is the spawn point, and we want the FRONT to be at zPos?
        // Or center at zPos?
        // Let's center it at zPos - length/2 (since we move -Z) -> it extends from zPos to zPos - length.
        // Wait, obstacles come FROM front (negative Z) to Player (positive/zero).
        // Player moves -Z. Obstacles are at -Z.
        // If we spawn at -200.
        // Train center at -200. Extends -195 to -205.
        // That works.
        // Add optional Ramp? 50% chance
        const hasRamp = Math.random() > 0.5;

        mesh.position.set(x, height / 2, z);
        mesh.castShadow = true;
        mesh.userData = { type: 'obstacle_train', hit: false, height: height, topY: height, length: length, hasRamp: hasRamp };
        this.scene.add(mesh);
        this.obstacles.push(mesh);

        // Add coins on top of train?
        if (Math.random() > 0.3) {
            for (let i = 0; i < 5; i++) {
                this.createCoin(x, z - i * 1.5 + 2, height + 1); // +2 offset z, y on top
            }
        }

        if (hasRamp) {
            const rampLen = 5; // Length of the ramp along Z-axis
            const trainFrontZ = z + length / 2; // Z-coordinate of the train's front edge
            const rampCenterZ = trainFrontZ + rampLen / 2; // Center Z of the ramp
            this.createRamp(x, rampCenterZ, height);
        }
    }

    createRamp(x, z, targetHeight) {
        const rampLen = 5; // Length of the ramp along Z-axis
        const slopeLen = Math.sqrt(targetHeight * targetHeight + rampLen * rampLen); // Hypotenuse length
        const rampGeo = new THREE.BoxGeometry(2.2, 0.2, slopeLen); // Width, thickness, length
        const rampMesh = new THREE.Mesh(rampGeo, this.rampMaterial);

        const angle = Math.atan2(targetHeight, rampLen); // Angle to tilt

        rampMesh.rotation.x = angle; // Tilt up

        // Position:
        // Center Y should be half of targetHeight.
        // Center Z is passed as 'z' argument.
        rampMesh.position.set(x, targetHeight / 2, z);
        rampMesh.castShadow = true;
        rampMesh.userData = {
            type: 'ramp',
            hit: false,
            height: targetHeight,
            slope: Object.freeze({
                startZ: z + slopeLen / 2 * Math.cos(angle), // Z at the top of the ramp (closer to train)
                endZ: z - slopeLen / 2 * Math.cos(angle),   // Z at the bottom of the ramp (ground level)
                topY: targetHeight
            })
        };

        this.scene.add(rampMesh);
        this.obstacles.push(rampMesh);
    }

    createCoin(x, z, y = 1) {
        const geo = new THREE.CylinderGeometry(0.5, 0.5, 0.1, 16);
        const mesh = new THREE.Mesh(geo, this.coinMaterial);
        // Rotate to stand up
        mesh.rotation.x = Math.PI / 2;
        mesh.rotation.z = Math.PI / 2;
        mesh.position.set(x, y, z);
        mesh.userData = { type: 'coin', hit: false };
        this.scene.add(mesh);
        this.coins.push(mesh);
    }

    createPowerup(x, z) {
        // Random type
        const r = Math.random();
        let type = 'magnet';
        let mat = this.matMagnet;
        let mesh;

        if (r < 0.25) {
            type = 'magnet';
            mat = this.matMagnet;
            // U-shape logic? For now, Box.
            const geo = new THREE.TorusGeometry(0.5, 0.15, 8, 16, Math.PI);
            mesh = new THREE.Mesh(geo, mat);
            mesh.rotation.z = Math.PI; // Upside down U
        }
        else if (r < 0.5) {
            type = 'jump';
            mat = this.matJump;
            // Spring/Coil logic? Or just a capsule
            const geo = new THREE.CapsuleGeometry(0.3, 0.6, 4, 8);
            mesh = new THREE.Mesh(geo, mat);
        }
        else if (r < 0.75) {
            type = 'double';
            mat = this.matDouble;
            // Star or Cylinder
            const geo = new THREE.IcosahedronGeometry(0.5);
            mesh = new THREE.Mesh(geo, mat);
        }
        else {
            type = 'jetpack';
            mat = this.matJetpack;
            const geo = new THREE.BoxGeometry(0.6, 0.8, 0.4);
            mesh = new THREE.Mesh(geo, mat);
        }

        // Floating slightly higher
        mesh.position.set(x, 1.5, z);
        // mesh.rotation.y = Math.PI / 4; // Constant spin handled locally or in update if needed
        mesh.userData = { type: 'powerup', powerType: type, hit: false };
        this.scene.add(mesh);

        this.obstacles.push(mesh);
    }

    update(dt, playerZ, isMagnetActive, playerPos, isFlying = false) {
        // Failsafe: If no segments, restart world generation at playerZ
        if (this.groundSegments.length === 0) {
            console.warn("Ground segments empty! Respawning.");
            this.forceRespawn(playerZ);
            return;
        }

        // Spawn new segments (Negative Z direction)
        const frontZ = this.groundSegments[this.groundSegments.length - 1].position.z;
        if (frontZ > playerZ - CONSTANTS.SPAWN_DISTANCE) {
            const nextZ = frontZ - CONSTANTS.SEGMENT_LENGTH;
            this.spawnSegment(nextZ);

            // Spawn decision
            if (nextZ < -50) { // Safety buffer at start
                // Always spawn obstacles logic. 
                // Jetpack coins are handled by spawnCoinTrail relative to player.
                // We don't want to pre-spawn air coins 200 units ahead that persist after landing.
                this.spawnObstacles(nextZ);
            }
        }

        // Safety: Ensure we always have a buffer ahead
        if (this.groundSegments.length < 5) {
            // Force spawn more
            let lastZ = this.groundSegments[this.groundSegments.length - 1].position.z;
            for (let i = 0; i < 5; i++) {
                lastZ -= CONSTANTS.SEGMENT_LENGTH;
                this.spawnSegment(lastZ);
            }
        }

        // Cleanup old segments (Positive Z direction relative to player)
        // Only cleanup if we have plenty
        if (this.groundSegments.length > 20) { // Keep more segments to be safe
            if (this.groundSegments[0].position.z > playerZ + CONSTANTS.DESPAWN_DISTANCE) {
                const old = this.groundSegments.shift();
                this.scene.remove(old);
                old.geometry.dispose();
                // material is shared, don't dispose
            }
        }

        // Animate coins
        this.coins.forEach(c => {
            c.rotation.x += dt * 3;

            // Magnet Effect
            if (isMagnetActive && playerPos) {
                const dist = c.position.distanceTo(playerPos);
                if (dist < 20 && c.position.z < playerPos.z + 5) { // Only things in front-ish or close
                    // Lerp towards player
                    c.position.lerp(playerPos, dt * 5);
                }
            }
        });

        // Cleanup objects
        this.obstacles = this.obstacles.filter(o => {
            if (o.position.z > playerZ + CONSTANTS.DESPAWN_DISTANCE || o.userData.hit) {
                this.scene.remove(o);
                o.geometry.dispose();
                return false;
            }
            return true;
        });
        this.coins = this.coins.filter(c => {
            if (c.position.z > playerZ + CONSTANTS.DESPAWN_DISTANCE || c.userData.hit) {
                this.scene.remove(c);
                c.geometry.dispose();
                return false;
            }
            return true;
        });
    }

    checkCollisions(playerBox) {
        const result = { hit: false, type: null };
        const playerCenter = new THREE.Vector3();
        playerBox.getCenter(playerCenter);

        // Check obstacles
        // Optimization: only check nearby
        for (const obj of this.obstacles) {
            if (Math.abs(obj.position.z - playerCenter.z) < 2) {
                const box = new THREE.Box3().setFromObject(obj);
                if (playerBox.intersectsBox(box)) {
                    if (obj.userData.type === 'powerup') {
                        obj.userData.hit = true; // Collect it
                        result.hit = true;
                        result.type = 'powerup';
                        result.obj = obj;
                        return result;
                    }
                    if (obj.userData.type.startsWith('obstacle')) {
                        result.hit = true;
                        result.type = 'obstacle';
                        return result;
                    }
                    // Ramps are ignored for collision (they are ground)
                }
            }
        }

        // Check coins
        for (const coin of this.coins) {
            if (Math.abs(coin.position.z - playerCenter.z) < 2) {
                const box = new THREE.Box3().setFromObject(coin);
                if (playerBox.intersectsBox(box)) {
                    coin.userData.hit = true; // Mark for deletion
                    // Don't return return here, we can collect multiple or hit obstacle in same frame (rare)
                    // But we should notify Game
                    result.hit = true;
                    result.type = 'coin';
                    return result;
                }
            }
        }

        return result;
    }

    getGroundHeight(x, z) {
        let height = 0;

        for (const obj of this.obstacles) {
            // Optimization: Only check relevant objects roughly near x
            if (Math.abs(obj.position.x - x) > 1.5) continue;

            // Check based on type
            if (obj.userData.type === 'obstacle_train') {
                // Box collider check: Train length is 10. Center at Z.
                if (Math.abs(obj.position.z - z) < 5) {
                    height = Math.max(height, obj.userData.topY || 2.5);
                }
            }
            else if (obj.userData.type === 'ramp') {
                // Ramp physics.
                const halfLen = 2.5;
                const dz = obj.position.z - z;
                if (Math.abs(dz) < halfLen) {
                    // Simple linear interpolation
                    // Ramp goes from 0 (at endZ) to height (at startZ) or vice versa?
                    // userData.slope.startZ is TOP (closer to train, larger height)
                    // userData.slope.endZ is BOTTOM (ground)
                    // Let's use the ramp properties directly if possible
                    // progress 0 at bottom, 1 at top.
                    // The ramp is rotated.
                    // Let's use a simplified approach:
                    // Top is at obj.position.z - (something)?
                    // Actually, let's use the userData we saved if valid.

                    const progress = ((obj.position.z + halfLen) - z) / (2 * halfLen);
                    // This assumes orientation. Let's try to be robust.
                    // If we are on the ramp, return interpolated height.
                    if (progress >= 0 && progress <= 1) {
                        height = Math.max(height, progress * (obj.userData.height || 2.5));
                    }
                }
            }
        }
        return height;
    }

    forceRespawn(z) {
        // Quick rebuild
        for (let i = 0; i < 15; i++) {
            this.spawnSegment(z - i * CONSTANTS.SEGMENT_LENGTH);
        }
    }

    reset() {
        // Clear all
        this.groundSegments.forEach(m => this.scene.remove(m));
        this.obstacles.forEach(m => this.scene.remove(m));
        this.coins.forEach(m => this.scene.remove(m));

        this.groundSegments = [];
        this.obstacles = [];
        this.coins = [];

        this.initWorld();
    }
}
