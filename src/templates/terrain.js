/**
 * Wave Terrain — A plane deformed by waveform/frequency data,
 * like a rolling audio landscape.
 */
import * as THREE from 'three';

export function createTerrain(scene, camera, renderer) {
  camera.position.set(0, 5, 8);
  camera.lookAt(0, 0, 0);

  const segW = 128;
  const segH = 64;
  const geo = new THREE.PlaneGeometry(16, 8, segW, segH);
  geo.rotateX(-Math.PI / 2.5);

  const posAttr = geo.getAttribute('position');

  const mat = new THREE.MeshPhongMaterial({
    color: 0x8b5cf6,
    emissive: 0x1a0a3e,
    shininess: 40,
    wireframe: true,
    transparent: true,
    opacity: 0.8,
  });

  const terrain = new THREE.Mesh(geo, mat);
  scene.add(terrain);

  // Solid version underneath
  const solidMat = new THREE.MeshPhongMaterial({
    color: 0x0f0a2e,
    emissive: 0x0a0520,
    shininess: 20,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
  });
  const solidTerrain = new THREE.Mesh(geo, solidMat);
  solidTerrain.position.y = -0.01;
  scene.add(solidTerrain);

  // Lights
  const ambientLight = new THREE.AmbientLight(0x222244, 0.6);
  scene.add(ambientLight);

  const dirLight = new THREE.DirectionalLight(0x8b5cf6, 1);
  dirLight.position.set(0, 10, 5);
  scene.add(dirLight);

  const pointLight = new THREE.PointLight(0xec4899, 2, 20);
  pointLight.position.set(-5, 5, 0);
  scene.add(pointLight);

  const pointLight2 = new THREE.PointLight(0x06b6d4, 2, 20);
  pointLight2.position.set(5, 5, 0);
  scene.add(pointLight2);

  // Horizon glow
  const horizonGeo = new THREE.PlaneGeometry(30, 10);
  const horizonMat = new THREE.MeshBasicMaterial({
    color: 0x8b5cf6,
    transparent: true,
    opacity: 0.05,
    side: THREE.DoubleSide,
  });
  const horizon = new THREE.Mesh(horizonGeo, horizonMat);
  horizon.position.set(0, 0, -6);
  scene.add(horizon);

  // History buffer for scrolling waveform
  const historyLength = segH + 1;
  const history = [];
  for (let i = 0; i < historyLength; i++) {
    history.push(new Float32Array(segW + 1).fill(0));
  }

  return {
    update(audio, time, dt) {
      const freqData = audio.getFrequencyData();
      const timeData = audio.getTimeDomainData();

      // Shift history forward (scrolling terrain)
      history.pop();
      const newRow = new Float32Array(segW + 1);
      if (freqData) {
        for (let x = 0; x <= segW; x++) {
          const binIdx = Math.floor((x / segW) * freqData.length);
          newRow[x] = (freqData[binIdx] || 0) / 255;
        }
      }
      history.unshift(newRow);

      // Apply height map
      const positions = posAttr.array;
      for (let z = 0; z <= segH; z++) {
        const row = history[z] || history[history.length - 1];
        for (let x = 0; x <= segW; x++) {
          const idx = z * (segW + 1) + x;
          const freqVal = row[x] || 0;
          // Y position (up) is at index * 3 + 1 after rotation, but the geometry is
          // rotated, so we change the z component pre-rotation which is index * 3 + 2
          positions[idx * 3 + 2] = freqVal * 3 * (1 + audio.bass * 0.5);
        }
      }

      posAttr.needsUpdate = true;
      geo.computeVertexNormals();

      // Colors
      const hue = (time * 0.02) % 1;
      mat.color.setHSL(hue, 0.7, 0.4 + audio.energy * 0.2);
      mat.emissive.setHSL(hue, 0.8, audio.bass * 0.2);
      mat.opacity = 0.5 + audio.energy * 0.4;

      solidMat.color.setHSL((hue + 0.5) % 1, 0.4, 0.1);
      solidMat.emissive.setHSL((hue + 0.5) % 1, 0.5, audio.bass * 0.1);

      // Camera
      camera.position.y = 4 + audio.bass * 2;
      camera.position.x = Math.sin(time * 0.1) * 2;
      camera.lookAt(0, 0, -2);

      // Lights
      pointLight.intensity = 1.5 + audio.bass * 4;
      pointLight2.intensity = 1.5 + audio.treble * 4;
      dirLight.intensity = 0.8 + audio.energy * 1.5;

      // Horizon glow
      horizonMat.opacity = 0.03 + audio.bass * 0.08;
      horizonMat.color.setHSL(hue, 0.9, 0.5);
    },

    dispose() {
      scene.remove(terrain, solidTerrain, ambientLight, dirLight, pointLight, pointLight2, horizon);
      geo.dispose(); mat.dispose(); solidMat.dispose();
      horizonGeo.dispose(); horizonMat.dispose();
    }
  };
}
