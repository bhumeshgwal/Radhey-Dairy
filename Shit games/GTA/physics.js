// ============================================================================
// PHYSICS.JS - COLLISIONS & ARCADE HANDLING
// ============================================================================

const Keys = { w: false, a: false, s: false, d: false, space: false, shift: false, f: false };
let fKeyCooldown = false;

window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (Keys.hasOwnProperty(key)) Keys[key] = true;
});

window.addEventListener('keyup', (e) => {
    const key = e.key.toLowerCase();
    if (Keys.hasOwnProperty(key)) Keys[key] = false;
});

const GRAVITY = -30;
const PLAYER_SPEED = 10;
const SPRINT_MULTIPLIER = 1.8;
const JUMP_FORCE = 12;

let playerVelocity = new THREE.Vector3(0, 0, 0);
let activeCar = null; 
let interactionTarget = null; 
const particles = [];

function initPhysics() {
    console.log("Physics & Collisions Armed.");
}

function updatePhysics(deltaTime, GameState) {
    handleInteractionState(GameState);

    if (GameState.mode === 'FOOT' && playerEntity) {
        updatePlayerPhysics(deltaTime, GameState);
    } else if (GameState.mode === 'DRIVING' && activeCar) {
        updateVehiclePhysics(deltaTime, GameState);
    }
    updateParticles(deltaTime);
}

// --- Interaction Logic (F Key) ---
function handleInteractionState(GameState) {
    if (GameState.mode === 'FOOT' && playerEntity) {
        let closestDist = 5; 
        interactionTarget = null;

        activeVehicles.forEach(car => {
            const dist = playerEntity.position.distanceTo(car.position);
            if (dist < closestDist) {
                closestDist = dist;
                interactionTarget = car;
            }
        });

        const prompt = document.getElementById('interaction-prompt');
        if (interactionTarget) {
            prompt.classList.remove('hidden');
            if (Keys.f && !fKeyCooldown) enterVehicle(GameState);
        } else {
            prompt.classList.add('hidden');
        }
    } else if (GameState.mode === 'DRIVING') {
        if (Keys.f && !fKeyCooldown) exitVehicle(GameState);
    }

    fKeyCooldown = Keys.f;
}

function enterVehicle(GameState) {
    GameState.mode = 'DRIVING';
    activeCar = interactionTarget;
    activeCar.userData.isOccupied = true;
    playerEntity.visible = false; 
    document.getElementById('interaction-prompt').classList.add('hidden');
    document.getElementById('vehicle-hud').classList.remove('hidden');
}

function exitVehicle(GameState) {
    GameState.mode = 'FOOT';
    playerEntity.position.copy(activeCar.position);
    playerEntity.position.x += 2.5; // Step out further to avoid getting stuck
    playerEntity.position.y += 1;
    playerEntity.visible = true;
    activeCar.userData.isOccupied = false;
    activeCar.userData.speed = 0; // Slam brakes
    activeCar = null;
    document.getElementById('vehicle-hud').classList.add('hidden');
}

// --- Collision Detection ---
// Shoots a ray forward. If it hits a vertical wall (normal.y near 0), you are blocked.
function isBlocked(position, direction, distance, ignoreObject) {
    const raycaster = new THREE.Raycaster(position, direction, 0, distance);
    const intersects = raycaster.intersectObjects(scene.children, true);
    
    for (let i = 0; i < intersects.length; i++) {
        const hit = intersects[i];
        if (hit.object.parent === ignoreObject || hit.object === ignoreObject) continue;
        
        // If the face normal is horizontal, it's a wall/building. (Floors point straight up)
        if (Math.abs(hit.face.normal.y) < 0.5) {
            return true;
        }
    }
    return false;
}

// --- Player Foot Physics ---
function updatePlayerPhysics(deltaTime, GameState) {
    const groundY = typeof getElevation === 'function' ? getElevation(playerEntity.position.x, playerEntity.position.z) : 0;
    
    let isMoving = false;
    const speed = Keys.shift ? PLAYER_SPEED * SPRINT_MULTIPLIER : PLAYER_SPEED;
    
    const moveDir = new THREE.Vector3();
    if (Keys.w) moveDir.z -= 1;
    if (Keys.s) moveDir.z += 1;
    if (Keys.a) moveDir.x -= 1;
    if (Keys.d) moveDir.x += 1;

    if (moveDir.length() > 0) {
        moveDir.normalize();
        const camEuler = new THREE.Euler(0, camera.rotation.y, 0);
        moveDir.applyEuler(camEuler);

        // Check Collision before moving
        const checkPos = playerEntity.position.clone().add(new THREE.Vector3(0, 1, 0)); // Check from chest height
        if (!isBlocked(checkPos, moveDir, 1.0, playerEntity)) {
            playerEntity.position.addScaledVector(moveDir, speed * deltaTime);
        }
        
        const targetAngle = Math.atan2(moveDir.x, moveDir.z);
        playerEntity.rotation.y += (targetAngle - playerEntity.rotation.y) * 0.2;
        isMoving = true;
    }

    // Vertical Physics
    if (playerEntity.position.y <= groundY) {
        playerEntity.position.y = groundY;
        playerVelocity.y = 0;
        if (Keys.space) playerVelocity.y = JUMP_FORCE;
    } else {
        playerVelocity.y += GRAVITY * deltaTime;
    }
    
    playerEntity.position.y += playerVelocity.y * deltaTime;
    playerEntity.userData.isWalking = isMoving && playerEntity.position.y <= groundY + 0.1;
    GameState.playerPosition.copy(playerEntity.position);
}

// --- Vehicle Arcade Physics ---
function updateVehiclePhysics(deltaTime, GameState) {
    const ud = activeCar.userData;
    const maxSpeed = 45;   // Faster top speed
    const accel = 25;      // Snappier acceleration
    const friction = 15;   // Better braking when letting off the gas

    if (Keys.w) ud.speed += accel * deltaTime;
    else if (Keys.s) ud.speed -= accel * deltaTime;
    else {
        if (ud.speed > 0) ud.speed -= friction * deltaTime;
        if (ud.speed < 0) ud.speed += friction * deltaTime;
        if (Math.abs(ud.speed) < 1.0) ud.speed = 0;
    }

    ud.speed = Math.max(-15, Math.min(maxSpeed, ud.speed));

    // Tighter Steering
    const steerSpeed = 2.5;
    if (Keys.a) ud.steering += steerSpeed * deltaTime;
    if (Keys.d) ud.steering -= steerSpeed * deltaTime;
    
    if (!Keys.a && !Keys.d) ud.steering *= 0.8; 
    ud.steering = Math.max(-0.6, Math.min(0.6, ud.steering));

    const turnMultiplier = (ud.speed > 0) ? 1 : (ud.speed < 0 ? -1 : 0); 
    activeCar.rotation.y += ud.steering * turnMultiplier * (Math.abs(ud.speed) / maxSpeed) * deltaTime * 5;

    const forward = new THREE.Vector3(0, 0, 1).applyEuler(activeCar.rotation);
    
    // Check Vehicle Collision
    const rayDir = ud.speed >= 0 ? forward : forward.clone().negate();
    const checkPos = activeCar.position.clone().add(new THREE.Vector3(0, 0.5, 0)); // Bumper height
    
    if (Math.abs(ud.speed) > 0 && isBlocked(checkPos, rayDir, 2.5, activeCar)) {
        ud.speed *= -0.5; // Bounce off the wall slightly!
    } else {
        activeCar.position.addScaledVector(forward, ud.speed * deltaTime);
    }

    const groundY = typeof getElevation === 'function' ? getElevation(activeCar.position.x, activeCar.position.z) : 0;
    activeCar.position.y = groundY;

    ud.wheels.forEach((w, index) => {
        w.rotation.x += ud.speed * deltaTime * 2;
        if (index < 2) w.rotation.y = ud.steering; 
    });

    if (Math.abs(ud.speed) > 20 && Math.abs(ud.steering) > 0.3) {
        spawnDust(scene, activeCar.position.x, groundY, activeCar.position.z);
    }

    GameState.playerPosition.copy(activeCar.position);
    
    // UI Speedometer Update
    const speedHUD = document.getElementById('vehicle-speed');
    if(speedHUD) speedHUD.innerText = Math.floor(Math.abs(ud.speed) * 3); // Convert to KMH scale
}

function spawnDust(scene, x, y, z) {
    const pGeo = new THREE.BoxGeometry(0.3, 0.3, 0.3);
    const pMat = new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.5 });
    const p = new THREE.Mesh(pGeo, pMat);
    p.position.set(x + (Math.random()-0.5), y, z + (Math.random()-0.5));
    p.userData = { vx: (Math.random()-0.5)*2, vy: Math.random()*3 + 1, vz: (Math.random()-0.5)*2, life: 0.8 };
    scene.add(p);
    particles.push(p);
}

function updateParticles(deltaTime) {
    for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.position.x += p.userData.vx * deltaTime;
        p.position.y += p.userData.vy * deltaTime;
        p.position.z += p.userData.vz * deltaTime;
        p.userData.life -= deltaTime;
        p.material.opacity = p.userData.life;
        p.scale.setScalar(p.userData.life);

        if (p.userData.life <= 0) {
            scene.remove(p);
            p.geometry.dispose(); p.material.dispose();
            particles.splice(i, 1);
        }
    }
}