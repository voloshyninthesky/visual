/**
 * Frequency Bars — 3D bar chart driven by frequency spectrum.
 */
import * as THREE from 'three';

export function createBars(scene, camera, renderer) {
  camera.position.set(0, 4, 8);
  camera.lookAt(0, 0, 0);

  const barCount = 64;
  const barWidth = 0.12;
  const spacing = 0.16;
  const totalWidth = barCount * spacing;

  const bars = [];
  const geo = new THREE.BoxGeometry(barWidth, 1, barWidth);

  for (let i = 0; i < barCount; i++) {
    const hue = i / barCount;
    const mat = new THREE.MeshStandardMaterial({
      color: new THREE.Color().setHSL(hue, 0.8, 0.5),
      emissive: new THREE.Color().setHSL(hue, 0.9, 0.2),
      metalness: 0.3,
      roughness: 0.5,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.x = i * spacing - totalWidth / 2;
    mesh.position.y = 0;
    scene.add(mesh);
    bars.push({ mesh, mat, hue });
  }

  // Mirror bars
  const mirrorBars = [];
  for (let i = 0; i < barCount; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: bars[i].mat.color.clone(),
      emissive: bars[i].mat.emissive.clone(),
      metalness: 0.3,
      roughness: 0.5,
      transparent: true,
      opacity: 0.25,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.x = bars[i].mesh.position.x;
    mesh.rotation.x = Math.PI;
    scene.add(mesh);
    mirrorBars.push({ mesh, mat });
  }

  // Floor grid
  const gridHelper = new THREE.GridHelper(20, 30, 0x2a1a4e, 0x1a1a2e);
  gridHelper.position.y = -0.01;
  scene.add(gridHelper);

  // Lighting
  const ambientLight = new THREE.AmbientLight(0x333366, 0.5);
  scene.add(ambientLight);

  const pointLight1 = new THREE.PointLight(0x8b5cf6, 2, 20);
  pointLight1.position.set(-5, 6, 3);
  scene.add(pointLight1);

  const pointLight2 = new THREE.PointLight(0x06b6d4, 2, 20);
  pointLight2.position.set(5, 6, -3);
  scene.add(pointLight2);

  return {
    update(audio, time, dt) {
      const freqData = audio.getFrequencyData();
      if (!freqData) return;

      const binStep = Math.floor(freqData.length / barCount);

      for (let i = 0; i < barCount; i++) {
        const binIndex = i * binStep;
        const value = (freqData[binIndex] || 0) / 255;
        const height = 0.1 + value * 5;

        // Animate bar height
        const bar = bars[i];
        bar.mesh.scale.y = THREE.MathUtils.lerp(bar.mesh.scale.y, height, 0.3);
        bar.mesh.position.y = bar.mesh.scale.y * 0.5;

        // Color shift with audio
        const shiftedHue = (bar.hue + time * 0.05 + audio.energy * 0.3) % 1;
        bar.mat.color.setHSL(shiftedHue, 0.8, 0.4 + value * 0.3);
        bar.mat.emissive.setHSL(shiftedHue, 0.9, value * 0.4);

        // Mirror
        const mirror = mirrorBars[i];
        mirror.mesh.scale.y = bar.mesh.scale.y * 0.5;
        mirror.mesh.position.y = -mirror.mesh.scale.y * 0.5;
        mirror.mat.color.copy(bar.mat.color);
        mirror.mat.emissive.copy(bar.mat.emissive);
        mirror.mat.opacity = 0.15 + value * 0.1;
      }

      // Camera orbits slowly
      const radius = 8 + audio.bass * 2;
      camera.position.x = Math.sin(time * 0.15) * radius;
      camera.position.z = Math.cos(time * 0.15) * radius;
      camera.position.y = 3 + audio.mid * 2;
      camera.lookAt(0, 1, 0);

      // Lights pulse
      pointLight1.intensity = 1.5 + audio.bass * 4;
      pointLight2.intensity = 1.5 + audio.treble * 4;
    },

    dispose() {
      bars.forEach(b => { scene.remove(b.mesh); b.mat.dispose(); });
      mirrorBars.forEach(b => { scene.remove(b.mesh); b.mat.dispose(); });
      scene.remove(gridHelper, ambientLight, pointLight1, pointLight2);
      geo.dispose();
    }
  };
}
