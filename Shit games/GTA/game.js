// ============================================================================
// GAME.JS - MASTER ENGINE, RENDERING, AND CAMERA RIG
// ============================================================================

// --- Global Engine Variables ---
let scene, camera, renderer, clock;
let isGameFocused = false;

// --- Advanced Game State ---
const GameState = {
    mode: 'FOOT', // 'FOOT' or 'DRIVING'
    playerPosition: new THREE.Vector3(0, 5, 0),
    cameraTarget: new THREE.Vector3(0, 0, 0),
    deltaTime: 0,
    timeElapsed: 0
};

// --- Mouse Look Data ---
const MouseState = {
    movementX: 0,
    movementY: 0,
    pitch: 0, // Up/Down rotation
    yaw: 0    // Left/Right rotation
};

function initEngine() {
    console.log("INITIALIZING SANDBOX ENGINE...");
    clock = new THREE.Clock();

    // 1. Setup Scene
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0f19);
    scene.fog = new THREE.FogExp2(0x0b0f19, 0.008);

    // 2. Setup Camera Rig
    camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 2000);
    camera.position.set(0, 10, -20);

    // 3. Setup Advanced WebGL Renderer
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    
    // AAA Lighting & Shadow Settings
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    document.getElementById('game-container').appendChild(renderer.domElement);

    // 4. Global Lighting Setup
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.3); // Soft base light
    scene.add(ambientLight);
    
    const hemiLight = new THREE.HemisphereLight(0x38bdf8, 0x1e293b, 0.4); // Sky color vs Ground color
    scene.add(hemiLight);

    // 5. Initialize Sub-Systems Safely
    try { if (typeof initMap === 'function') initMap(scene); } catch(e) { console.error("Map Init Error:", e); }
    try { if (typeof initEntities === 'function') initEntities(scene); } catch(e) { console.error("Entity Init Error:", e); }
    try { if (typeof initWeather === 'function') initWeather(scene); } catch(e) { console.error("Weather Init Error:", e); }
    try { if (typeof initPhysics === 'function') initPhysics(); } catch(e) { console.error("Physics Init Error:", e); }
    try { if (typeof initWeapon === 'function') initWeapon(scene); } catch(e) { console.error("Weapon Init Error:", e); }

    // 6. Event Listeners
    window.addEventListener('resize', onWindowResize, false);
    setupPointerLock();

    // Hide Loading Screen
    setTimeout(() => {
        const loader = document.getElementById('loading-screen');
        if(loader) {
            loader.style.opacity = '0';
            setTimeout(() => loader.style.display = 'none', 500);
        }
    }, 1500);

    // Start Master Loop
    gameLoop();
}

// --- Pointer Lock (FPS Mouse Control) ---
function setupPointerLock() {
    const canvas = renderer.domElement;
    
    canvas.addEventListener('click', () => {
        canvas.requestPointerLock();
    });

    document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement === canvas) {
            isGameFocused = true;
            document.getElementById('crosshair').style.display = 'block';
        } else {
            isGameFocused = false;
            document.getElementById('crosshair').style.display = 'none';
        }
    });

    document.addEventListener('mousemove', (event) => {
        if (isGameFocused) {
            MouseState.movementX = event.movementX || 0;
            MouseState.movementY = event.movementY || 0;
            
            // Adjust sensitivity
            MouseState.yaw -= MouseState.movementX * 0.002;
            MouseState.pitch -= MouseState.movementY * 0.002;
            
            // Clamp pitch so camera doesn't flip upside down
            MouseState.pitch = Math.max(-Math.PI / 2 + 0.1, Math.min(Math.PI / 2 - 0.1, MouseState.pitch));
        }
    });
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

// --- Dynamic Third Person Camera Controller ---
function updateCameraRig(deltaTime) {
    if (!isGameFocused) return;

    let targetMesh, offset, lookAtOffset;

    if (GameState.mode === 'FOOT') {
        // Look logic for character (Mouse dictates facing direction)
        targetMesh = typeof playerEntity !== 'undefined' ? playerEntity : null;
        offset = new THREE.Vector3(0, 2.5, 5); // Over the shoulder
        lookAtOffset = new THREE.Vector3(0, 1.5, -10); 
    } else if (GameState.mode === 'DRIVING') {
        // Look logic for cars (Camera follows behind the car's rotation)
        targetMesh = typeof activeCar !== 'undefined' ? activeCar : null;
        offset = new THREE.Vector3(0, 4, 10); // Higher and further back
        lookAtOffset = new THREE.Vector3(0, 1.5, 0);
    }

    if (targetMesh) {
        // Calculate camera rotation based on Mouse Yaw/Pitch
        const camRotation = new THREE.Euler(MouseState.pitch, MouseState.yaw, 0, 'YXZ');
        
        // Calculate ideal position
        const idealOffset = offset.clone().applyEuler(camRotation);
        const idealPos = targetMesh.position.clone().add(idealOffset);

        // Smoothly interpolate camera position (Lerp)
        const lerpFactor = GameState.mode === 'DRIVING' ? 10 * deltaTime : 20 * deltaTime;
        camera.position.lerp(idealPos, Math.min(1.0, lerpFactor));

        // Look at target point
        const lookAtTarget = targetMesh.position.clone().add(lookAtOffset.applyEuler(camRotation));
        camera.lookAt(lookAtTarget);

        // Sync player mesh rotation to camera yaw if on foot
        if (GameState.mode === 'FOOT') {
            targetMesh.rotation.y = MouseState.yaw;
        }
    }
}

// --- The Master Game Loop ---
function gameLoop() {
    requestAnimationFrame(gameLoop);
    
    // Cap deltaTime to prevent physics bugs if the tab is inactive
    GameState.deltaTime = Math.min(clock.getDelta(), 0.1); 
    GameState.timeElapsed += GameState.deltaTime;

    if (isGameFocused) {
        // 1. Update Core Logic Sub-Systems
        if (typeof updatePhysics === 'function') updatePhysics(GameState.deltaTime, GameState);
        if (typeof updateWeapons === 'function') updateWeapons(GameState.deltaTime, scene, camera, GameState);
        if (typeof updateEntities === 'function') updateEntities(GameState.deltaTime, GameState);
        
        // 2. Update Camera placement based on new physics positions
        updateCameraRig(GameState.deltaTime);
        
        // 3. Update Environment based on camera pos
        if (typeof updateMap === 'function') updateMap(camera.position, scene, GameState.timeElapsed);
        if (typeof updateWeather === 'function') updateWeather(GameState.deltaTime, GameState);
    }

    // 4. Render Frame
    renderer.render(scene, camera);
}

// Boot
window.addEventListener('DOMContentLoaded', initEngine);