import { useEffect, useRef } from 'react';
import * as THREE from 'three';

const RIBBON_COLOR = '#079b6c';
const RIBBON_HIGHLIGHT = '#b9f5d9';

export default function RibbonCanvas() {
  const hostRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
    camera.position.set(0, 0, 8.2);

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.7));
    renderer.setSize(host.clientWidth || 600, host.clientHeight || 520);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xeafff4, 0x174b39, 2.0));

    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(-3.5, 5, 7);
    scene.add(key);

    const rim = new THREE.DirectionalLight(0x35e6a4, 2.6);
    rim.position.set(4, -2, -4);
    scene.add(rim);

    const segments = 360;
    const across = 24;
    const positions = new Float32Array((segments + 1) * (across + 1) * 3);
    const indices = [];

    for (let i = 0; i < segments; i += 1) {
      for (let j = 0; j < across; j += 1) {
        const a = i * (across + 1) + j;
        const b = a + across + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(indices);

    const material = new THREE.MeshStandardMaterial({
      color: RIBBON_COLOR,
      metalness: 0.48,
      roughness: 0.27,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geometry, material);
    const sculpture = new THREE.Group();
    sculpture.add(mesh);
    scene.add(sculpture);

    const edgeMaterial = new THREE.LineBasicMaterial({
      color: RIBBON_HIGHLIGHT,
      transparent: true,
      opacity: 0.52,
    });
    const edgeLines = [new THREE.Line(
      new THREE.BufferGeometry(),
      edgeMaterial,
    ), new THREE.Line(
      new THREE.BufferGeometry(),
      edgeMaterial,
    )];

    edgeLines.forEach((line) => {
      line.geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(new Float32Array((segments + 1) * 3), 3),
      );
      sculpture.add(line);
    });

    const tangent = new THREE.Vector3();
    const acrossAxis = new THREE.Vector3();
    const surfaceNormal = new THREE.Vector3();
    const point = new THREE.Vector3();
    const nextPoint = new THREE.Vector3();
    const worldUp = new THREE.Vector3(0, 0, 1);
    const start = performance.now();

    let frame = 0;
    let width = host.clientWidth || 600;
    let height = host.clientHeight || 520;

    const resize = () => {
      width = host.clientWidth || 600;
      height = host.clientHeight || 520;
      camera.aspect = width / height;
      camera.position.z = width < 520 ? 8.8 : 8.2;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };

    const observer = new ResizeObserver(resize);
    observer.observe(host);

    // A true single-path figure eight. The two crossings sit at different
    // depths, so the over/under relationship stays legible.
    const path = (t, time) => new THREE.Vector3(
      1.62 * Math.sin(t),
      0.98 * Math.sin(2 * t),
      0.43 * Math.cos(t) + 0.055 * Math.sin(2 * t - time * 0.72),
    );

    const render = (now) => {
      const time = (now - start) / 1000;
      const pos = geometry.attributes.position.array;
      const edgeA = edgeLines[0].geometry.attributes.position.array;
      const edgeB = edgeLines[1].geometry.attributes.position.array;

      for (let i = 0; i <= segments; i += 1) {
        const t = (i / segments) * Math.PI * 2;
        point.copy(path(t, time));
        nextPoint.copy(path(t + 0.001, time));
        tangent.copy(nextPoint).sub(point).normalize();

        acrossAxis.crossVectors(tangent, worldUp).normalize();
        surfaceNormal.crossVectors(tangent, acrossAxis).normalize();

        // Keep the strip broad and composed; only a restrained traveling
        // roll gives the surface a sense of motion.
        const roll = 0.12 * Math.sin(t * 2 - time * 0.8);
        const widthAxis = acrossAxis.clone().multiplyScalar(Math.cos(roll))
          .addScaledVector(surfaceNormal, Math.sin(roll));
        const normalAxis = surfaceNormal.clone().multiplyScalar(Math.cos(roll))
          .addScaledVector(acrossAxis, -Math.sin(roll));
        const halfWidth = 0.34 + 0.018 * Math.sin(t * 2 + time * 0.45);

        for (let j = 0; j <= across; j += 1) {
          const v = j / across - 0.5;
          const edgeSoftness = 0.012 * Math.cos(v * Math.PI);
          const surfaceWave = 0.018 * Math.sin(t * 3 - time * 1.1) * (1 - v * v);
          const k = (i * (across + 1) + j) * 3;

          pos[k] = point.x + widthAxis.x * (v * 2 * halfWidth) + normalAxis.x * (surfaceWave + edgeSoftness);
          pos[k + 1] = point.y + widthAxis.y * (v * 2 * halfWidth) + normalAxis.y * (surfaceWave + edgeSoftness);
          pos[k + 2] = point.z + widthAxis.z * (v * 2 * halfWidth) + normalAxis.z * (surfaceWave + edgeSoftness);
        }

        const edgeIndex = i * 3;
        const left = i * (across + 1) * 3;
        const right = (i * (across + 1) + across) * 3;
        for (let axis = 0; axis < 3; axis += 1) {
          edgeA[edgeIndex + axis] = pos[left + axis];
          edgeB[edgeIndex + axis] = pos[right + axis];
        }
      }

      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
      edgeLines.forEach((line) => {
        line.geometry.attributes.position.needsUpdate = true;
      });

      sculpture.rotation.y = Math.sin(time * 0.22) * 0.12;
      sculpture.rotation.x = -0.12 + Math.sin(time * 0.18) * 0.035;
      sculpture.rotation.z = Math.sin(time * 0.16) * 0.025;

      renderer.render(scene, camera);
      if (!reduced) frame = requestAnimationFrame(render);
    };

    render(start);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      edgeLines.forEach((line) => line.geometry.dispose());
      edgeMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return <div className="pc-ribbon-canvas" ref={hostRef} aria-hidden="true" />;
}
