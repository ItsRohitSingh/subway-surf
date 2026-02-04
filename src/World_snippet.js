
getGroundHeight(x, z) {
    // Simple AABB check against Ramps and Trains
    // We only care about objects roughly at x, z

    let height = 0;

    for (const obj of this.obstacles) {
        if (Math.abs(obj.position.x - x) > 1.5) continue; // Not in lane

        // Check based on type
        if (obj.userData.type === 'obstacle_train') {
            // Box collider check
            // Train Z center is obj.position.z. Length 10.
            if (Math.abs(obj.position.z - z) < 5) { // Within length
                height = Math.max(height, obj.userData.topY);
            }
        }
        else if (obj.userData.type === 'ramp') {
            // Ramp physics.
            // Ramp Center Z: obj.position.z
            // Ramp Length: 5. 
            // Range: [center + 2.5, center - 2.5] -> Wait, Z decreases as we run forward.
            // Start of Ramp (bottom) is at +Z side. End (top) is at -Z side.
            const halfLen = 2.5;
            const dz = obj.position.z - z; // positive if player is "in front" (negative z) of ramp center?
            // Player Z: -190. Ramp Z: -195. dz = -5.
            // Ramp RangeZ: [-197.5, -192.5]. 

            if (Math.abs(dz) < halfLen) {
                // We are on the ramp.
                // Interpolate height.
                // Ramp slopes UP towards negative Z (towards train).
                // Bottom is at Z + halfLen. Top is at Z - halfLen.
                // Progress 0..1 from bottom to top.
                // z goes from (Center + half) to (Center - half).
                // progress = ( (Center + half) - z ) / (2*half)

                const progress = ((obj.position.z + halfLen) - z) / (2 * halfLen);
                // clamp
                if (progress >= 0 && progress <= 1) {
                    height = Math.max(height, progress * obj.userData.height);
                }
            }
        }
    }
    return height;
}
}
