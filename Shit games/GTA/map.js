// ============================================================================
// MAP.JS - ROAD NETWORKS & BRIGHTER CITIES
// ============================================================================

const CHUNK_SIZE = 200; 
const RENDER_RADIUS = 600; 
const activeChunks = new Map();
let waterPlane;

function noise2D(x, z) {
    let nx = x * 0.002;
    let nz = z * 0.002;
    return Math.sin(nx) * Math.cos(nz) + 0.5 * Math.sin(nx * 2) * Math.cos(nz * 2);
}

function getElevation(x, z) {
    const macro = Math.sin(x * 0.001) * Math.cos(z * 0.001);
    if (macro > -0.2) return 1.0; // Flat City
    let hillHeight = Math.abs(noise2D(x, z)) * 50; 
    return 1.0 + hillHeight; // Rolling Hills
}

function initMap(scene) {
    const waterGeo = new THREE.PlaneGeometry(10000, 10000, 32, 32);
    waterGeo.rotateX(-Math.PI / 2);
    const waterMat = new THREE.MeshStandardMaterial({ color: 0x0369a1, transparent: true, opacity: 0.8 });
    waterPlane = new THREE.Mesh(waterGeo, waterMat);
    waterPlane.position.y = -2; 
    scene.add(waterPlane);
    updateMap(new THREE.Vector3(0,0,0), scene, 0);
}

function updateMap(camPos, scene, time) {
    // Water animation
    if (waterPlane) {
        const pos = waterPlane.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const z = pos.getZ(i);
            pos.setY(i, Math.sin(x * 0.05 + time) * Math.cos(z * 0.05 + time) * 0.5);
        }
        waterPlane.geometry.attributes.position.needsUpdate = true;
    }

    const currentChunkX = Math.floor(camPos.x / CHUNK_SIZE);
    const currentChunkZ = Math.floor(camPos.z / CHUNK_SIZE);
    const chunksInRadius = Math.ceil(RENDER_RADIUS / CHUNK_SIZE);
    const visibleChunkKeys = new Set();

    for (let xOff = -chunksInRadius; xOff <= chunksInRadius; xOff++) {
        for (let zOff = -chunksInRadius; zOff <= chunksInRadius; zOff++) {
            const cx = currentChunkX + xOff;
            const cz = currentChunkZ + zOff;
            const worldX = cx * CHUNK_SIZE + (CHUNK_SIZE / 2);
            const worldZ = cz * CHUNK_SIZE + (CHUNK_SIZE / 2);
            
            if (Math.sqrt(Math.pow(worldX - camPos.x, 2) + Math.pow(worldZ - camPos.z, 2)) <= RENDER_RADIUS) {
                const chunkKey = `${cx},${cz}`;
                visibleChunkKeys.add(chunkKey);
                if (!activeChunks.has(chunkKey)) buildChunk(cx, cz, scene, chunkKey);
            }
        }
    }

    for (const [key, chunkData] of activeChunks.entries()) {
        if (!visibleChunkKeys.has(key)) {
            scene.remove(chunkData.group);
            chunkData.group.traverse(child => {
                if (child.geometry) child.geometry.dispose();
                if (child.material) Array.isArray(child.material) ? child.material.forEach(m => m.dispose()) : child.material.dispose();
            });
            activeChunks.delete(key);
        }
    }
}

function buildChunk(cx, cz, scene, chunkKey) {
    const chunkGroup = new THREE.Group();
    const segments = 30; 
    const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, segments, segments);
    geo.rotateX(-Math.PI / 2);

    const pos = geo.attributes.position;
    const colors = [];
    const colorObj = new THREE.Color();
    
    const cGrass = new THREE.Color(0x15803d);
    const cRock = new THREE.Color(0x475569);
    const cSand = new THREE.Color(0xd97706);
    const cRoad = new THREE.Color(0x1e293b); // Dark Asphalt
    const cSidewalk = new THREE.Color(0x64748b); // Lighter Concrete
    
    for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i) + (cx * CHUNK_SIZE);
        const vz = pos.getZ(i) + (cz * CHUNK_SIZE);
        const vy = getElevation(vx, vz);
        pos.setY(i, vy);

        const slope = Math.abs(vy - getElevation(vx + 1, vz)) + Math.abs(vy - getElevation(vx, vz + 1));

        // Create Grid Roads in the City
        if (vy === 1.0) {
            // If coordinate is a multiple of 80, make a 16-meter wide road
            const isRoad = (Math.abs(vx) % 80 < 16) || (Math.abs(vz) % 80 < 16);
            colorObj.copy(isRoad ? cRoad : cSidewalk); 
        } else if (vy < 0) {
            colorObj.copy(cSand);
        } else if (slope > 1.5 || vy > 30) {
            colorObj.copy(cRock);
        } else {
            colorObj.copy(cGrass);
            colorObj.offsetHSL(0, 0, (Math.random() - 0.5) * 0.05); 
        }
        colors.push(colorObj.r, colorObj.g, colorObj.b);
    }

    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const terrainMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }));
    terrainMesh.receiveShadow = true;
    chunkGroup.add(terrainMesh);

    if (getElevation(cx * CHUNK_SIZE, cz * CHUNK_SIZE) === 1.0) buildCityInstanced(cx, cz, chunkGroup);
    else buildForestInstanced(cx, cz, chunkGroup);

    chunkGroup.position.set(cx * CHUNK_SIZE + CHUNK_SIZE/2, 0, cz * CHUNK_SIZE + CHUNK_SIZE/2);
    scene.add(chunkGroup);
    activeChunks.set(chunkKey, { group: chunkGroup });
}

function buildCityInstanced(cx, cz, group) {
    const bldgCount = 30; 
    const bldgGeo = new THREE.BoxGeometry(12, 1, 12);
    bldgGeo.translate(0, 0.5, 0); 
    
    // Brighter, slightly glowing materials for cities
    const bldgMat = new THREE.MeshStandardMaterial({ 
        color: 0x94a3b8, // Lighter steel blue
        roughness: 0.2,
        metalness: 0.6,
        emissive: 0x1e293b, // Glows slightly in the dark
        emissiveIntensity: 0.5
    });
    
    const bldgInstanced = new THREE.InstancedMesh(bldgGeo, bldgMat, bldgCount);
    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let index = 0;

    for(let i=0; i<bldgCount; i++) {
        const lx = (Math.random() - 0.5) * CHUNK_SIZE;
        const lz = (Math.random() - 0.5) * CHUNK_SIZE;
        const worldX = lx + (cx * CHUNK_SIZE) + CHUNK_SIZE/2;
        const worldZ = lz + (cz * CHUNK_SIZE) + CHUNK_SIZE/2;
        
        // Ensure it is on flat ground AND NOT spawned on top of the road
        const isRoad = (Math.abs(worldX) % 80 < 16) || (Math.abs(worldZ) % 80 < 16);
        
        if (getElevation(worldX, worldZ) === 1.0 && !isRoad) { 
            const height = 20 + Math.random() * 80; // Taller buildings
            
            dummy.position.set(lx, 1.0, lz); 
            dummy.scale.set(1, height, 1);
            dummy.updateMatrix();
            bldgInstanced.setMatrixAt(index, dummy.matrix);
            
            // Random glass hues (blue/cyan/white)
            color.setHSL(0.6, 0.4, 0.4 + Math.random() * 0.4);
            bldgInstanced.setColorAt(index, color);
            index++;
        }
    }
    bldgInstanced.count = index;
    bldgInstanced.castShadow = true;
    bldgInstanced.receiveShadow = true;
    group.add(bldgInstanced);
}

function buildForestInstanced(cx, cz, group) {
    const treeCount = 100;
    const trunkGeo = new THREE.CylinderGeometry(0.5, 1.2, 4, 5);
    trunkGeo.translate(0, 2, 0);
    const treeInstanced = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 1.0 }), treeCount);
    const dummy = new THREE.Object3D();
    let index = 0;

    for(let i=0; i<treeCount; i++) {
        const lx = (Math.random() - 0.5) * CHUNK_SIZE;
        const lz = (Math.random() - 0.5) * CHUNK_SIZE;
        const worldX = lx + (cx * CHUNK_SIZE) + CHUNK_SIZE/2;
        const worldZ = lz + (cz * CHUNK_SIZE) + CHUNK_SIZE/2;
        const vy = getElevation(worldX, worldZ);
        const slope = Math.abs(vy - getElevation(worldX + 1, worldZ));

        if (vy > 1.5 && slope < 1.0) { 
            dummy.position.set(lx, vy, lz);
            dummy.scale.setScalar(0.8 + Math.random() * 0.8);
            dummy.rotation.set((Math.random()-0.5)*0.2, Math.random()*Math.PI, (Math.random()-0.5)*0.2);
            dummy.updateMatrix();
            treeInstanced.setMatrixAt(index, dummy.matrix);
            index++;
        }
    }
    treeInstanced.count = index;
    treeInstanced.castShadow = true;
    group.add(treeInstanced);
}