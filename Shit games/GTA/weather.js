// --- Weather & Time State ---
const Environment = {
    time: 14.0,           // 14:00 (2 PM)
    timeSpeed: 0.05,      // How fast time passes
    state: 'CLEAR',       // CLEAR, RAIN, FOG
    rainIntensity: 0,
    targetRain: 0,
    sunLight: null
};

// --- Particles for Rain ---
let rainParticles;
const RAIN_COUNT = 5000;

// --- Sky Colors Based on Time of Day ---
const SkyColors = {
    dawn: new THREE.Color(0xffb770),
    noon: new THREE.Color(0x38bdf8),
    dusk: new THREE.Color(0xff4d4d),
    night: new THREE.Color(0x0b0f19)
};

function initWeather(scene) {
    console.log("Atmosphere & Weather Systems Online.");
    
    // 1. Setup Sun Light for moving shadows
    Environment.sunLight = new THREE.DirectionalLight(0xffffff, 1.2);
    Environment.sunLight.castShadow = true;
    Environment.sunLight.shadow.mapSize.width = 2048;
    Environment.sunLight.shadow.mapSize.height = 2048;
    scene.add(Environment.sunLight);

    // 2. Setup Rain Particle System
    const rainGeo = new THREE.BufferGeometry();
    const rainPositions = new Float32Array(RAIN_COUNT * 3);
    
    for (let i = 0; i < RAIN_COUNT * 3; i += 3) {
        // Spawn rain in a box around the origin
        rainPositions[i] = (Math.random() - 0.5) * 100;     // X
        rainPositions[i+1] = Math.random() * 50 + 10;       // Y
        rainPositions[i+2] = (Math.random() - 0.5) * 100;   // Z
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    
    const rainMat = new THREE.PointsMaterial({
        color: 0x94a3b8,
        size: 0.1,
        transparent: true,
        opacity: 0.0 // Invisible until it rains
    });
    
    rainParticles = new THREE.Points(rainGeo, rainMat);
    scene.add(rainParticles);

    // 3. Setup Random Weather Changes
    setInterval(changeWeather, 30000); // Roll the dice every 30 seconds
}

function updateWeather(deltaTime, GameState) {
    // 1. Advance Time
    Environment.time += deltaTime * Environment.timeSpeed;
    if (Environment.time >= 24.0) Environment.time = 0.0; // Reset at midnight

    updateSkyAndSun();
    updateRain(deltaTime, GameState);
    updateWeatherHUD();
}

// --- Day/Night Cycle Logic ---
function updateSkyAndSun() {
    // Calculate sun position in an arc over the map
    // Convert 24hr time to an angle (-PI/2 to 3PI/2)
    const angle = ((Environment.time - 6) / 24) * Math.PI * 2; 
    
    const sunDist = 200;
    Environment.sunLight.position.x = Math.cos(angle) * sunDist;
    Environment.sunLight.position.y = Math.sin(angle) * sunDist;
    Environment.sunLight.position.z = Math.cos(angle) * sunDist * 0.5; // Slight angle

    // Turn off sun at night to save performance
    Environment.sunLight.intensity = Math.max(0, Math.sin(angle)) * 1.5;

    // Lerp Sky Color (Simplified transition)
    let currentSky;
    if (Environment.time >= 5 && Environment.time < 8) currentSky = SkyColors.dawn;
    else if (Environment.time >= 8 && Environment.time < 17) currentSky = SkyColors.noon;
    else if (Environment.time >= 17 && Environment.time < 20) currentSky = SkyColors.dusk;
    else currentSky = SkyColors.night;

    // If raining, heavily darken the sky towards gray
    if (Environment.rainIntensity > 0) {
        currentSky = currentSky.clone().lerp(new THREE.Color(0x334155), Environment.rainIntensity * 0.8);
    }

    // Apply color to scene background and fog
    scene.background.lerp(currentSky, 0.05);
    scene.fog.color.lerp(currentSky, 0.05);
}

// --- Dynamic Rain System ---
function updateRain(deltaTime, GameState) {
    // Smooth transition for rain opacity
    if (Environment.rainIntensity < Environment.targetRain) Environment.rainIntensity += deltaTime * 0.2;
    if (Environment.rainIntensity > Environment.targetRain) Environment.rainIntensity -= deltaTime * 0.2;
    
    rainParticles.material.opacity = Environment.rainIntensity * 0.6; // Max 60% opacity

    if (Environment.rainIntensity > 0.01) {
        const positions = rainParticles.geometry.attributes.position.array;
        
        // Ensure rain follows the player/camera so we don't have to spawn it everywhere
        let anchorPos = GameState ? GameState.playerPosition : new THREE.Vector3(0,0,0);
        rainParticles.position.copy(anchorPos);

        for (let i = 0; i < RAIN_COUNT * 3; i += 3) {
            positions[i+1] -= 30 * deltaTime; // Rain fall speed
            
            // If droplet hits ground, reset it to the top
            if (positions[i+1] < -10) {
                positions[i+1] = 40 + Math.random() * 20;
            }
        }
        rainParticles.geometry.attributes.position.needsUpdate = true;
    }
}

// --- Random Events ---
function changeWeather() {
    const chance = Math.random();
    if (chance < 0.2) {
        Environment.state = 'RAIN';
        Environment.targetRain = 1.0;
        scene.fog.density = 0.02; // Thicker fog during rain
    } else if (chance < 0.3) {
        Environment.state = 'FOG';
        Environment.targetRain = 0.0;
        scene.fog.density = 0.04; // Silent Hill style
    } else {
        Environment.state = 'CLEAR';
        Environment.targetRain = 0.0;
        scene.fog.density = 0.012; // Normal draw distance
    }
}

// --- UI Integration ---
function updateWeatherHUD() {
    // Format time to HH:MM
    let hours = Math.floor(Environment.time);
    let minutes = Math.floor((Environment.time - hours) * 60);
    
    // Pad with zeroes
    let hStr = hours < 10 ? '0' + hours : hours;
    let mStr = minutes < 10 ? '0' + minutes : minutes;
    
    document.getElementById('game-time').innerText = `${hStr}:${mStr}`;
    
    let icon = '⛅';
    if (Environment.state === 'RAIN') icon = '🌧️';
    if (Environment.state === 'FOG') icon = '🌫️';
    if (Environment.time > 19 || Environment.time < 5) icon = '🌙'; // Night time

    document.getElementById('weather-status').innerText = `${icon} ${Environment.state}`;
}