// ============================================================================
// WEAPON.JS - VISUAL GUN & RAYCASTING
// ============================================================================

const WeaponState = {
    fireRate: 0.1,      
    cooldown: 0,
    ammo: 30,
    maxAmmo: 90,
    clipSize: 30,
    isReloading: false,
    range: 200
};

const tracers = [];
const sparks = [];
let muzzleFlashLight;
let viewmodelGun; // The gun attached to the screen

let isShooting = false;
window.addEventListener('mousedown', (e) => { if (e.button === 0 && document.pointerLockElement) isShooting = true; });
window.addEventListener('mouseup', (e) => { if (e.button === 0) isShooting = false; });
window.addEventListener('keydown', (e) => { if (e.key.toLowerCase() === 'r') reloadWeapon(); });

function initWeapon(scene) {
    console.log("Weapon Systems & Viewmodel Armed.");
    
    muzzleFlashLight = new THREE.PointLight(0xffaa00, 0, 10);
    scene.add(muzzleFlashLight);

    // Create the First-Person Gun Model and attach it to the CAMERA
    const gunGroup = new THREE.Group();
    
    // Gun Body
    const bodyGeo = new THREE.BoxGeometry(0.1, 0.15, 0.6);
    const gunMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.8 });
    const body = new THREE.Mesh(bodyGeo, gunMat);
    gunGroup.add(body);
    
    // Barrel
    const barrelGeo = new THREE.CylinderGeometry(0.02, 0.02, 0.4);
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, gunMat);
    barrel.position.set(0, 0.05, -0.4);
    gunGroup.add(barrel);

    // Position gun bottom-right of the screen
    gunGroup.position.set(0.3, -0.25, -0.6);
    
    viewmodelGun = gunGroup;
    camera.add(viewmodelGun);
    scene.add(camera); // Ensure camera is tracking children
    
    updateAmmoHUD();
}

function updateWeapons(deltaTime, scene, camera, GameState) {
    // Hide gun if driving
    viewmodelGun.visible = (GameState.mode === 'FOOT');

    if (GameState.mode !== 'FOOT') {
        isShooting = false;
        return;
    }

    if (WeaponState.cooldown > 0) WeaponState.cooldown -= deltaTime;

    if (isShooting && WeaponState.cooldown <= 0 && !WeaponState.isReloading && WeaponState.ammo > 0) {
        fireWeapon(scene, camera);
        WeaponState.cooldown = WeaponState.fireRate;
    } else if (isShooting && WeaponState.ammo <= 0 && !WeaponState.isReloading) {
        reloadWeapon(); 
    }

    // Viewmodel Recoil Recovery
    viewmodelGun.position.lerp(new THREE.Vector3(0.3, -0.25, -0.6), 0.1);
    viewmodelGun.rotation.x = Math.max(0, viewmodelGun.rotation.x - 0.05);

    updateVFX(deltaTime, scene);
}

function fireWeapon(scene, camera) {
    WeaponState.ammo--;
    updateAmmoHUD();

    // Viewmodel Recoil Kick
    viewmodelGun.position.z += 0.05;
    viewmodelGun.rotation.x += 0.1;

    const raycaster = new THREE.Raycaster();
    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
    
    const intersects = raycaster.intersectObjects(scene.children, true);
    let hitPoint = raycaster.ray.at(WeaponState.range); 

    if (intersects.length > 0) {
        for (let i = 0; i < intersects.length; i++) {
            const hit = intersects[i];
            
            // Ignore the player's own meshes and the camera's gun
            if (hit.object.parent === playerEntity || hit.object.parent === viewmodelGun || hit.object === viewmodelGun) continue;

            hitPoint = hit.point;
            spawnImpactSparks(scene, hit.point, hit.face.normal);
            handleHitTarget(hit.object);
            break;
        }
    }

    spawnTracer(scene, camera.position.clone().add(new THREE.Vector3(0.3, -0.2, -0.6).applyEuler(camera.rotation)), hitPoint);
    triggerMuzzleFlash(camera.position);
    applyCameraRecoil(camera);
}

function handleHitTarget(mesh) {
    // Flash Hitmarker UI
    const hitmarker = document.getElementById('hitmarker');
    if(hitmarker) {
        hitmarker.classList.remove('active');
        void hitmarker.offsetWidth; // Trigger reflow
        hitmarker.classList.add('active');
    }

    if (mesh.material && mesh.material.color.getHex() === Mats.carBody.color.getHex()) {
        if (mesh.parent) mesh.parent.position.y += 0.2; 
    }
    if (mesh.parent && activeNPCs && activeNPCs.includes(mesh.parent)) {
        mesh.parent.scale.setScalar(0.1); 
        mesh.parent.position.y = -10; 
    }
}

function spawnTracer(scene, start, end) {
    const geo = new THREE.CylinderGeometry(0.01, 0.01, start.distanceTo(end), 4);
    geo.translate(0, start.distanceTo(end) / 2, 0);
    geo.rotateX(Math.PI / 2);
    const tracer = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffd700, transparent: true, opacity: 0.8 }));
    tracer.position.copy(start);
    tracer.lookAt(end);
    tracer.userData = { life: 0.1 }; 
    scene.add(tracer);
    tracers.push(tracer);
}

function spawnImpactSparks(scene, pos, normal) {
    for (let i = 0; i < 5; i++) {
        const spark = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0xffaa00 }));
        spark.position.copy(pos);
        spark.userData = {
            vx: normal.x * 5 + (Math.random() - 0.5) * 5,
            vy: normal.y * 5 + Math.random() * 5,
            vz: normal.z * 5 + (Math.random() - 0.5) * 5,
            life: 0.3
        };
        scene.add(spark);
        sparks.push(spark);
    }
}

function triggerMuzzleFlash(pos) {
    muzzleFlashLight.position.copy(pos);
    muzzleFlashLight.position.y += 1.2;
    muzzleFlashLight.intensity = 5;
}

function applyCameraRecoil(camera) {
    MouseState.pitch += 0.015; // Kicks mouse look upwards slightly
    MouseState.yaw += (Math.random() - 0.5) * 0.01; 
}

function updateVFX(deltaTime, scene) {
    if (muzzleFlashLight.intensity > 0) muzzleFlashLight.intensity -= deltaTime * 50;

    for (let i = tracers.length - 1; i >= 0; i--) {
        const t = tracers[i];
        t.userData.life -= deltaTime;
        if (t.userData.life <= 0) {
            scene.remove(t);
            t.geometry.dispose(); t.material.dispose();
            tracers.splice(i, 1);
        } else {
            t.material.opacity = t.userData.life * 10;
        }
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.position.x += s.userData.vx * deltaTime;
        s.position.y += s.userData.vy * deltaTime;
        s.position.z += s.userData.vz * deltaTime;
        s.userData.vy -= 20 * deltaTime; 
        s.userData.life -= deltaTime;
        
        if (s.userData.life <= 0) {
            scene.remove(s);
            s.geometry.dispose(); s.material.dispose();
            sparks.splice(i, 1);
        }
    }
}

function reloadWeapon() {
    if (WeaponState.isReloading || WeaponState.maxAmmo <= 0 || WeaponState.ammo === WeaponState.clipSize) return;
    WeaponState.isReloading = true;
    document.getElementById('ammo-current').innerText = "R";
    
    // Viewmodel reload animation
    viewmodelGun.rotation.x = Math.PI / 4; 

    setTimeout(() => {
        const needed = WeaponState.clipSize - WeaponState.ammo;
        const toLoad = Math.min(needed, WeaponState.maxAmmo);
        WeaponState.ammo += toLoad;
        WeaponState.maxAmmo -= toLoad;
        WeaponState.isReloading = false;
        updateAmmoHUD();
        viewmodelGun.rotation.x = 0; // Reset gun rotation
    }, 1500); 
}

function updateAmmoHUD() {
    document.getElementById('ammo-current').innerText = WeaponState.ammo;
    document.getElementById('ammo-max').innerText = WeaponState.maxAmmo;
}