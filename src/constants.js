export const CONSTANTS = {
    // World
    LANE_WIDTH: 2.5, // units between lanes
    LANES: [-2.5, 0, 2.5], // x-coordinates for Left, Center, Right
    GRAVITY: -25,

    // Player
    JUMP_FORCE: 8.5,
    SPEED_INIT: 10,
    SPEED_MAX: 30,
    SPEED_INCREMENT: 0.1, // per second maybe?
    PLAYER_HEIGHT: 1.5,
    PLAYER_WIDTH: 0.8,
    ROLL_HEIGHT: 0.8,
    LANE_SWITCH_SPEED: 15, // lerp speed

    // World Gen
    SEGMENT_LENGTH: 20,
    SPAWN_DISTANCE: 200, // how far ahead to spawn
    DESPAWN_DISTANCE: 20, // how far behind to keep

    // Colors
    COLOR_SKY: 0x87CEEB,
    COLOR_GROUND: 0x88cc88,
    COLOR_PLAYER: 0xFF2222,
    COLOR_OBSTACLE: 0xFF8800,
    COLOR_TRAIN: 0x4444AA,
    COLOR_COIN: 0xFFD700,

    // Powerups
    POWERUP_DURATION: 10, // seconds
    COLOR_MAGNET: 0xFF0000,
    COLOR_JUMP: 0x00FF00,
    COLOR_DOUBLE: 0x0000FF,
    COLOR_JETPACK: 0xFF00FF
};
