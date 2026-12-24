import { useEffect, useRef } from 'react';
import * as THREE from 'three';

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
      powerPreference: 'high-performance'
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
    renderer.setSize(host.clientWidth || 640, host.clientHeight || 420);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    host.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight(0xeafff5, 0x174d3b, 2.1));
    const key = new THREE.DirectionalLight(0xffffff, 3.4);
    key.position.set(-3, 4, 6);
    scene.add(key);
    const rim = new THREE.PointLight(0x5fffc1, 42, 14, 2);
    rim.position.set(3, -1, 2.5);
    scene.add(rim);
    const deep = new THREE.PointLight(0x087b59, 28, 12, 2);
    deep.position.set(-3, -2, -2);
    scene.add(deep);

    const segments = 220;
    const across = 22;
    const positions = new Float32Array((segments + 1) * (across + 1) * 3);
    const indices = [];
    for (let i = 0; i < segments; i++) {
      for (let j = 0; j < across; j++) {
        const a = i * (across + 1) + j;
        const b = a + across + 1;
        indices.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setIndex(indices);

    const material = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#20b987'),
      metalness: 0.28,
      roughness: 0.13,
      transmission: 0.22,
      thickness: 0.9,
      ior: 1.38,
      clearcoat: 1,
      clearcoatRoughness: 0.055,
      iridescence: 0.42,
      iridescenceIOR: 1.32,
      iridescenceThicknessRange: [120, 420],
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.94
    });
    const ribbon = new THREE.Mesh(geometry, material);
    const object = new THREE.Group();
    object.add(ribbon);
    scene.add(object);

    const edgeMaterial = new THREE.LineBasicMaterial({
      color: 0xdffff0,
      transparent: true,
      opacity: 0.66,
      blending: THREE.AdditiveBlending
    });
    const edgeGeometries = [new THREE.BufferGeometry(), new THREE.BufferGeometry()];
    const edges = edgeGeometries.map((g) => {
      const line = new THREE.Line(g, edgeMaterial);
      object.add(line);
      return line;
    });
    edgeGeometries.forEach((g) => g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((segments + 1) * 3), 3)));

    const up = new THREE.Vector3(0, 0, 1);
    const tangent = new THREE.Vector3();
    const side = new THREE.Vector3();
    const binormal = new THREE.Vector3();
    const point = new THREE.Vector3();
    const next = new THREE.Vector3();
    const mix = THREE.MathUtils.clamp;
    const start = performance.now();

    const pointOnPath = (t, progress, time) => {
      const looseX = (t / (Math.PI * 2) - 0.5) * 5.4;
      const looseY = Math.sin(t * 1.45 + time * 0.32) * 0.48 + Math.sin(t * 2.2) * 0.12;
      const looseZ = Math.sin(t * 2.1 + time * 0.22) * 0.5;
      const knotX = (1.42 + 0.43 * Math.cos(3 * t + time * 0.16)) * Math.cos(2 * t);
      const knotY = (1.05 + 0.43 * Math.cos(3 * t + time * 0.16)) * Math.sin(2 * t);
      const knotZ = 0.62 * Math.sin(3 * t + time * 0.16);
      const wave = Math.sin(t * 3 + time * 0.7) * 0.045 * progress;
      return new THREE.Vector3(
        THREE.MathUtils.lerp(looseX, knotX, progress),
        THREE.MathUtils.lerp(looseY, knotY, progress) + wave,
        THREE.MathUtils.lerp(looseZ, knotZ, progress)
      );
    };

    let frame = 0;
    let width = host.clientWidth || 640;
    let height = host.clientHeight || 420;
    const resize = () => {
      width = host.clientWidth || 640;
      height = host.clientHeight || 420;
      camera.aspect = width / height;
      camera.position.z = width < 520 ? 9.4 : 8.2;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height);
    };
    const observer = new ResizeObserver(resize);
    observer.observe(host);

    const render = (now) => {
      const elapsed = (now - start) / 1000;
      const morph = reduced ? 1 : mix(elapsed / 2.25, 0, 1);
      const smoothMorph = morph * morph * (3 - 2 * morph);
      const pos = geometry.attributes.position.array;
      const edgeA = edgeGeometries[0].attributes.position.array;
      const edgeB = edgeGeometries[1].attributes.position.array;

      for (let i = 0; i <= segments; i++) {
        const t = (i / segments) * Math.PI * 2;
        point.copy(pointOnPath(t, smoothMorph, elapsed));
        next.copy(pointOnPath(t + 0.002, smoothMorph, elapsed));
        tangent.copy(next).sub(point).normalize();
        side.crossVectors(tangent, up).normalize();
        if (side.lengthSq() < 0.001) side.set(1, 0, 0);
        binormal.crossVectors(tangent, side).normalize();
        const twist = t * (0.72 + smoothMorph * 1.25) + Math.sin(elapsed * 0.8 + t * 2) * 0.16;
        const twistedSide = side.clone().multiplyScalar(Math.cos(twist)).addScaledVector(binormal, Math.sin(twist));
        const halfWidth = 0.24 + Math.sin(t * 2 + elapsed * 0.55) * 0.045;
        for (let j = 0; j <= across; j++) {
          const v = j / across - 0.5;
          const ripple = Math.sin(t * 5 - elapsed * 1.4 + v * 5) * 0.035 * smoothMorph;
          const index = (i * (across + 1) + j) * 3;
          pos[index] = point.x + twistedSide.x * (v * 2 * halfWidth) + binormal.x * ripple;
          pos[index + 1] = point.y + twistedSide.y * (v * 2 * halfWidth) + binormal.y * ripple;
          pos[index + 2] = point.z + twistedSide.z * (v * 2 * halfWidth) + binormal.z * ripple;
        }
        const ia = i * 3;
        const edgeOffset = (i * (across + 1)) * 3;
        const edgeEndOffset = (i * (across + 1) + across) * 3;
        edgeA[ia] = pos[edgeOffset]; edgeA[ia + 1] = pos[edgeOffset + 1]; edgeA[ia + 2] = pos[edgeOffset + 2];
        edgeB[ia] = pos[edgeEndOffset]; edgeB[ia + 1] = pos[edgeEndOffset + 1]; edgeB[ia + 2] = pos[edgeEndOffset + 2];
      }
      geometry.attributes.position.needsUpdate = true;
      edgeGeometries.forEach((g) => { g.attributes.position.needsUpdate = true; });
      geometry.computeVertexNormals();
      geometry.computeBoundingSphere();

      object.rotation.y = Math.sin(elapsed * 0.28) * 0.22;
      object.rotation.x = Math.sin(elapsed * 0.22) * 0.12;
      object.rotation.z = Math.sin(elapsed * 0.18) * 0.08;
      const breathing = 1 + Math.sin(elapsed * 0.72) * 0.025;
      object.scale.setScalar(breathing);
      renderer.render(scene, camera);
      if (!reduced) frame = requestAnimationFrame(render);
    };

    render(start);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      edgeGeometries.forEach((g) => g.dispose());
      edgeMaterial.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div className="pc-ribbon-canvas" ref={hostRef} aria-hidden="true" />;
}
