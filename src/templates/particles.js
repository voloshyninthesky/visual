/**
 * Particle Storm — Thousands of particles reacting to audio.
 * Particles orbit and spread based on frequency/energy.
 */
import * as THREE from 'three';

export function createParticles(scene, camera, renderer) {
  camera.position.set(0, 0, 5);
  camera.lookAt(0, 0, 0);

  const count = 5000;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const originals = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const freqAssign = new Float32Array(count); // which freq bin this particle follows

  for (let i = 0; i < count; i++) {
    // Distribute in a sphere
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 0.5 + Math.random() * 2;

    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.sin(phi) * Math.sin(theta);
    const z = r * Math.cos(phi);

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    originals[i * 3] = x;
    originals[i * 3 + 1] = y;
    originals[i * 3 + 2] = z;

    velocities[i * 3] = 0;
    velocities[i * 3 + 1] = 0;
    velocities[i * 3 + 2] = 0;

    const hue = Math.random();
    const col = new THREE.Color().setHSL(hue, 0.8, 0.6);
    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;

    sizes[i] = 2 + Math.random() * 4;
    freqAssign[i] = Math.floor(Math.random() * 256);
  }

  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

  // Custom shader for variable size particles
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: renderer.getPixelRatio() },
    },
    vertexShader: `
      attribute float size;
      attribute vec3 color;
      varying vec3 vColor;
      uniform float uTime;
      uniform float uPixelRatio;

      void main() {
        vColor = color;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size * uPixelRatio * (200.0 / -mvPosition.z);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float alpha = 1.0 - smoothstep(0.2, 0.5, d);
        gl_FragColor = vec4(vColor, alpha * 0.8);
      }
    `,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  scene.add(points);

  // Central glow
  const glowGeo = new THREE.SphereGeometry(0.3, 16, 16);
  const glowMat = new THREE.MeshBasicMaterial({
    color: 0x8b5cf6,
    transparent: true,
    opacity: 0.3,
  });
  const glowCore = new THREE.Mesh(glowGeo, glowMat);
  scene.add(glowCore);

  return {
    update(audio, time, dt) {
      mat.uniforms.uTime.value = time;

      const freqData = audio.getFrequencyData();
      if (!freqData) return;

      for (let i = 0; i < count; i++) {
        const freqIdx = freqAssign[i];
        const freqVal = (freqData[freqIdx] || 0) / 255;

        const ox = originals[i * 3];
        const oy = originals[i * 3 + 1];
        const oz = originals[i * 3 + 2];

        const len = Math.sqrt(ox * ox + oy * oy + oz * oz);
        const nx = ox / len;
        const ny = oy / len;
        const nz = oz / len;

        // Expand outward based on frequency
        const expansion = freqVal * 1.5 + audio.energy * 0.5;

        // Orbit rotation
        const angle = time * (0.2 + freqVal * 0.5) + i * 0.001;
        const cosA = Math.cos(angle * 0.1);
        const sinA = Math.sin(angle * 0.1);

        const newX = ox + nx * expansion;
        const newY = oy + ny * expansion;
        const newZ = oz + nz * expansion;

        // Apply orbit
        positions[i * 3] = newX * cosA - newZ * sinA;
        positions[i * 3 + 1] = newY + Math.sin(time + i * 0.01) * freqVal * 0.3;
        positions[i * 3 + 2] = newX * sinA + newZ * cosA;

        // Color shift
        const hue = (freqIdx / 256 + time * 0.03 + freqVal * 0.2) % 1;
        const col = new THREE.Color().setHSL(hue, 0.7 + freqVal * 0.3, 0.4 + freqVal * 0.3);
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;

        // Size pulse
        sizes[i] = (2 + freqVal * 6) * (1 + audio.bass * 0.5);
      }

      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      geo.attributes.size.needsUpdate = true;

      // Glow core
      const glowScale = 0.5 + audio.bass * 2;
      glowCore.scale.set(glowScale, glowScale, glowScale);
      glowMat.opacity = 0.2 + audio.bass * 0.4;
      glowMat.color.setHSL((time * 0.02) % 1, 0.9, 0.5);

      // Camera
      camera.position.x = Math.sin(time * 0.1) * (5 - audio.bass);
      camera.position.z = Math.cos(time * 0.1) * (5 - audio.bass);
      camera.position.y = Math.sin(time * 0.15) * 1.5;
      camera.lookAt(0, 0, 0);
    },

    dispose() {
      scene.remove(points, glowCore);
      geo.dispose(); mat.dispose();
      glowGeo.dispose(); glowMat.dispose();
    }
  };
}
