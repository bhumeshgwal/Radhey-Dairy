// --- Global Entity Storage ---
let playerEntity = null;
let activeVehicles = [];
let activeNPCs = [];

// --- Material Library ---
const Mats = {
    skin: new THREE.MeshStandardMaterial({ color: 0xffccaa, roughness: 0.6 }),
    shirt: new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.8 }),
    pants: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.9 }),
    carBody: new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4, metalness: 0.3 }),
    carGlass: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.1, metalness: 0.8 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x0b0f19, roughness: 0.9 }),
    headlight: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    taillight: new THREE.MeshBasicMaterial({ color: 0xff0000 })
};

function initEntities(scene) {
    console.log("Entity Spawner Initialized.");
    
    // 1. Build the Player Character
    playerEntity = createHumanoid(scene, 0, 0, 0, true);
    
    // 2. Spawn Vehicles across the map
    spawnVehicle(scene, 'sports', 10, 0, 15, 0x38bdf8);
    spawnVehicle(scene, 'suv', -15, 0, 20, 0x10b981);
    spawnVehicle(scene, 'truck', 25, 0, -10, 0xf59e0b);
    spawnVehicle(scene, 'police', -20, 0, -20, 0xffffff);
    spawnVehicle(scene, 'sedan', 5, 0, 30, 0x64748b);
    spawnVehicle(scene, 'ambulance', -30, 0, 10, 0xf8fafc);
    spawnVehicle(scene, 'delivery', 35, 0, 15, 0x3b82f6);
    spawnVehicle(scene, 'hatchback', 12, 0, -25, 0xec4899);
    spawnVehicle(scene, 'pickup', -5, 0, -35, 0x8b5cf6);
    spawnVehicle(scene, 'bus', 40, 0, 0, 0xeab308);

    // 3. Spawn NPCs
    for(let i = 0; i < 5; i++) {
        let npc = createHumanoid(scene, (Math.random()-0.5)*50, 0, (Math.random()-0.5)*50, false);
        activeNPCs.push(npc);
    }
}

// --- Hierarchical Humanoid Generator (Player & NPCs) ---
function createHumanoid(scene, x, y, z, isPlayer) {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    
    // Torso
    const torsoGeo = new THREE.BoxGeometry(0.8, 1.2, 0.4);
    const torso = new THREE.Mesh(torsoGeo, isPlayer ? Mats.shirt : new THREE.MeshStandardMaterial({color: Math.random() * 0xffffff}));
    torso.position.y = 1.2;
    group.add(torso);

    // Head
    const headGeo = new THREE.BoxGeometry(0.6, 0.6, 0.6);
    const head = new THREE.Mesh(headGeo, Mats.skin);
    head.position.y = 0.9;
    torso.add(head);

    // Limbs (Stored in userData for animation access)
    const limbGeo = new THREE.BoxGeometry(0.25, 1.0, 0.25);
    
    const armL = new THREE.Mesh(limbGeo, Mats.skin);
    armL.position.set(-0.55, 0.1, 0);
    torso.add(armL);
    
    const armR = new THREE.Mesh(limbGeo, Mats.skin);
    armR.position.set(0.55, 0.1, 0);
    torso.add(armR);

    const legL = new THREE.Mesh(limbGeo, Mats.pants);
    legL.position.set(-0.2, -0.6, 0);
    torso.add(legL);

    const legR = new THREE.Mesh(limbGeo, Mats.pants);
    legR.position.set(0.2, -0.6, 0);
    torso.add(legR);

    // Store references for the animation loop
    group.userData = { 
        isWalking: false, 
        animTimer: 0, 
        torso, head, armL, armR, legL, legR 
    };

    scene.add(group);
    return group;
}

// --- Procedural Vehicle Factory ---
function spawnVehicle(scene, type, x, y, z, colorHex) {
    const carGroup = new THREE.Group();
    carGroup.position.set(x, y, z);
    
    // Custom paint job for this car
    const paintMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.4 });
    let chassisGeo, cabinGeo;
    let cabinY = 0.8;

    // Define 10 shapes dynamically based on type
    switch(type) {
        case 'sports':
            chassisGeo = new THREE.BoxGeometry(2.2, 0.5, 4.5);
            cabinGeo = new THREE.BoxGeometry(1.8, 0.4, 2.0);
            cabinY = 0.6;
            break;
        case 'suv':
            chassisGeo = new THREE.BoxGeometry(2.4, 0.8, 5.0);
            cabinGeo = new THREE.BoxGeometry(2.2, 0.7, 3.2);
            break;
        case 'truck':
            chassisGeo = new THREE.BoxGeometry(2.6, 1.0, 6.0);
            cabinGeo = new THREE.BoxGeometry(2.6, 1.2, 2.0);
            break;
        case 'police':
            chassisGeo = new THREE.BoxGeometry(2.2, 0.6, 4.8);
            cabinGeo = new THREE.BoxGeometry(2.0, 0.5, 2.2);
            addSiren(carGroup, 0x0000ff, 0xff0000);
            break;
        case 'ambulance':
            chassisGeo = new THREE.BoxGeometry(2.5, 0.7, 5.5);
            cabinGeo = new THREE.BoxGeometry(2.5, 1.5, 3.5); // Big boxy back
            addSiren(carGroup, 0xff0000, 0xffffff);
            break;
        case 'bus':
            chassisGeo = new THREE.BoxGeometry(2.8, 0.5, 9.0);
            cabinGeo = new THREE.BoxGeometry(2.8, 2.0, 8.8);
            cabinY = 1.5;
            break;
        case 'pickup':
            chassisGeo = new THREE.BoxGeometry(2.4, 0.7, 5.2);
            cabinGeo = new THREE.BoxGeometry(2.2, 0.7, 2.0); // Cabin in front
            cabinY = 0.9;
            break;
        case 'sedan':
        default:
            chassisGeo = new THREE.BoxGeometry(2.2, 0.6, 4.8);
            cabinGeo = new THREE.BoxGeometry(1.9, 0.6, 2.4);
            break;
    }

    // Chassis
    const chassis = new THREE.Mesh(chassisGeo, paintMat);
    chassis.position.y = 0.5;
    carGroup.add(chassis);

    // Cabin (Glass block)
    const cabin = new THREE.Mesh(cabinGeo, Mats.carGlass);
    cabin.position.set(0, cabinY, type === 'pickup' ? 0.8 : -0.2);
    carGroup.add(cabin);

    // Wheels (4 standard, Bus gets 6)
    const wheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 16);
    wheelGeo.rotateZ(Math.PI / 2);
    const wheels = [];
    
    const wheelPositions = [
        [-1.2, 0.4, 1.6], [1.2, 0.4, 1.6],   // Front
        [-1.2, 0.4, -1.6], [1.2, 0.4, -1.6]  // Rear
    ];

    wheelPositions.forEach(pos => {
        const wheel = new THREE.Mesh(wheelGeo, Mats.tire);
        wheel.position.set(pos[0], pos[1], pos[2]);
        carGroup.add(wheel);
        wheels.push(wheel);
    });

    // Lights
    const headL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.1), Mats.headlight);
    headL.position.set(-0.8, 0.6, 2.45);
    const headR = headL.clone();
    headR.position.x = 0.8;
    carGroup.add(headL, headR);

    // Internal State Data for Physics Script
    carGroup.userData = {
        type: type,
        speed: 0,
        steering: 0,
        wheels: wheels,
        isOccupied: false
    };

    scene.add(carGroup);
    activeVehicles.push(carGroup);
}

// Helper for Emergency Vehicles
function addSiren(group, color1, color2) {
    const sirenL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.3), new THREE.MeshBasicMaterial({color: color1}));
    sirenL.position.set(-0.5, 1.4, 0);
    const sirenR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.2, 0.3), new THREE.MeshBasicMaterial({color: color2}));
    sirenR.position.set(0.5, 1.4, 0);
    group.add(sirenL, sirenR);
}

// --- Animation Update Loop ---
function updateEntities(deltaTime, GameState) {
    // 1. Player Walk Cycle Animation
    if (playerEntity && GameState.mode === 'FOOT') {
        const ud = playerEntity.userData;
        if (ud.isWalking) {
            ud.animTimer += deltaTime * 10;
            // Sine wave math for natural swinging
            ud.armL.rotation.x = Math.sin(ud.animTimer) * 0.5;
            ud.armR.rotation.x = -Math.sin(ud.animTimer) * 0.5;
            ud.legL.rotation.x = -Math.sin(ud.animTimer) * 0.5;
            ud.legR.rotation.x = Math.sin(ud.animTimer) * 0.5;
            // Slight torso bobbing
            ud.torso.position.y = 1.2 + Math.abs(Math.sin(ud.animTimer * 2)) * 0.05;
        } else {
            // Reset to standing stance
            ud.armL.rotation.x = 0; ud.armR.rotation.x = 0;
            ud.legL.rotation.x = 0; ud.legR.rotation.x = 0;
            ud.torso.position.y = 1.2;
        }
    }
}