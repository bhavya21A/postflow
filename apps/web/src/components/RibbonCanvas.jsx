import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

const COLORS = {
  emerald: 0x20bd80,
  highlight: 0x9af4c8,
  deep: 0x075b3d,
};

function makeCurve(points) {
  return new THREE.CatmullRomCurve3(
    points.map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'catmullrom',
    0.42,
  );
}

function createTube(scene, curve, radius, material, segments = 120) {
  const geometry = new THREE.TubeGeometry(curve, segments, radius, 18, false);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  scene.add(mesh);
  return mesh;
}

export default function RibbonCanvas() {
  const hostRef = useRef(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;

    let renderer;
    let animationFrame = 0;
    let observer;
    let disposed = false;
    let failed = false;

    const fail = () => {
      if (disposed || failed) return;
      failed = true;
      cancelAnimationFrame(animationFrame);
      setFallback(true);
    };

    try {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
      camera.position.set(0, 0, 7.4);

      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: 'default',
        failIfMajorPerformanceCaveat: true,
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
      renderer.setSize(Math.max(host.clientWidth, 1), Math.max(host.clientHeight, 1));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.setClearColor(0x000000, 0);
      host.appendChild(renderer.domElement);

      const onContextLost = (event) => {
        event.preventDefault();
        fail();
      };
      renderer.domElement.addEventListener('webglcontextlost', onContextLost, false);

      scene.add(new THREE.HemisphereLight(0xdfffee, 0x061a12, 1.9));

      const keyLight = new THREE.DirectionalLight(0xeafff2, 3.4);
      keyLight.position.set(-3.5, 4.5, 6);
      scene.add(keyLight);

      const rimLight = new THREE.PointLight(0x22e69a, 18, 12, 2);
      rimLight.position.set(2.5, -1.8, -1.8);
      scene.add(rimLight);

      const fillLight = new THREE.PointLight(0x0c8b5c, 10, 10, 2);
      fillLight.position.set(-2, 1, 2);
      scene.add(fillLight);

      const sculpture = new THREE.Group();
      scene.add(sculpture);

      const shellMaterial = new THREE.MeshPhysicalMaterial({
        color: COLORS.emerald,
        metalness: 0.58,
        roughness: 0.2,
        clearcoat: 1,
        clearcoatRoughness: 0.12,
        emissive: COLORS.deep,
        emissiveIntensity: 0.52,
      });
      const coreMaterial = new THREE.MeshBasicMaterial({
        color: COLORS.highlight,
        transparent: true,
        opacity: 0.78,
      });
      const hubMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x42d99b,
        metalness: 0.42,
        roughness: 0.16,
        clearcoat: 1,
        emissive: 0x08784f,
        emissiveIntensity: 0.8,
      });

      // One incoming channel divides into three real, rounded 3D conduits.
      const incoming = makeCurve([
        [-2.9, 0, -0.05], [-2.15, 0.03, 0.02], [-1.25, 0.02, 0.08], [-0.36, 0, 0],
      ]);
      const branches = [
        makeCurve([[-0.36, 0, 0], [0.28, 0.05, 0.08], [0.66, 0.62, 0.12], [1.36, 1.02, 0.02], [2.55, 1.04, -0.04]]),
        makeCurve([[-0.36, 0, 0], [0.38, 0, 0.12], [1.28, 0.02, 0.12], [2.55, 0, 0]]),
        makeCurve([[-0.36, 0, 0], [0.28, -0.05, -0.08], [0.66, -0.62, -0.12], [1.36, -1.02, -0.02], [2.55, -1.04, 0.04]]),
      ];
      const allCurves = [incoming, ...branches];
      allCurves.forEach((curve, index) => {
        const radius = index === 0 ? 0.145 : 0.125;
        createTube(sculpture, curve, radius, shellMaterial, 144);
        createTube(sculpture, curve, radius * 0.29, coreMaterial, 144);
      });

      const hub = new THREE.Mesh(new THREE.SphereGeometry(0.24, 32, 32), hubMaterial);
      hub.position.set(-0.34, 0, 0);
      sculpture.add(hub);

      const source = new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 28), hubMaterial);
      source.position.copy(incoming.getPointAt(0));
      sculpture.add(source);

      const terminals = branches.map((curve) => {
        const end = curve.getPointAt(1);
        const node = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 24), hubMaterial);
        node.position.copy(end);
        sculpture.add(node);
        const halo = new THREE.Mesh(
          new THREE.TorusGeometry(0.22, 0.012, 8, 48),
          new THREE.MeshBasicMaterial({ color: COLORS.highlight, transparent: true, opacity: 0.42 }),
        );
        halo.position.copy(end);
        sculpture.add(halo);
        return { node, halo };
      });

      const pulseMaterial = new THREE.MeshBasicMaterial({ color: 0xc3ffdf });
      const pulses = allCurves.map((curve, index) => {
        const pulse = new THREE.Mesh(new THREE.SphereGeometry(index === 0 ? 0.075 : 0.065, 18, 18), pulseMaterial);
        sculpture.add(pulse);
        return { curve, pulse, offset: index * 0.23 };
      });

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const start = performance.now();
      let width = 0;
      let height = 0;

      const resize = () => {
        if (disposed || failed) return;
        width = Math.max(host.clientWidth, 1);
        height = Math.max(host.clientHeight, 1);
        camera.aspect = width / height;
        camera.position.z = width < 520 ? 8.1 : 7.4;
        camera.updateProjectionMatrix();
        renderer.setSize(width, height, false);
      };

      observer = new ResizeObserver(resize);
      observer.observe(host);
      resize();

      const render = (now) => {
        if (disposed || failed) return;
        const time = (now - start) / 1000;
        sculpture.rotation.y = Math.sin(time * 0.24) * 0.13;
        sculpture.rotation.x = -0.08 + Math.sin(time * 0.2) * 0.035;
        sculpture.rotation.z = Math.sin(time * 0.17) * 0.018;

        pulses.forEach(({ curve, pulse, offset }, index) => {
          const progress = reducedMotion ? 0.52 : (time * 0.16 + offset) % 1;
          pulse.position.copy(curve.getPointAt(progress));
          pulse.scale.setScalar(index === 0 ? 1 : 0.9);
        });

        terminals.forEach(({ halo }, index) => {
          const breathe = reducedMotion ? 1 : 1 + Math.sin(time * 1.8 + index) * 0.08;
          halo.scale.setScalar(breathe);
        });

        renderer.render(scene, camera);
        if (!reducedMotion && document.visibilityState === 'visible') {
          animationFrame = requestAnimationFrame(render);
        }
      };

      const onVisibility = () => {
        cancelAnimationFrame(animationFrame);
        if (document.visibilityState === 'visible' && !reducedMotion && !failed) {
          animationFrame = requestAnimationFrame(render);
        }
      };
      document.addEventListener('visibilitychange', onVisibility);
      render(start);

      return () => {
        disposed = true;
        cancelAnimationFrame(animationFrame);
        document.removeEventListener('visibilitychange', onVisibility);
        observer?.disconnect();
        renderer?.domElement?.removeEventListener('webglcontextlost', onContextLost);
        scene.traverse((object) => {
          if (object.geometry) object.geometry.dispose();
          if (object.material) {
            const materials = Array.isArray(object.material) ? object.material : [object.material];
            materials.forEach((material) => material.dispose());
          }
        });
        renderer.dispose();
        if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
      };
    } catch (error) {
      console.warn('PostCircuit hero visual could not initialise:', error);
      fail();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      observer?.disconnect();
      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === host) host.removeChild(renderer.domElement);
      }
    };
  }, []);

  if (fallback) {
    return (
      <div className="pc-ribbon-canvas pc-ribbon-fallback" aria-hidden="true">
        <svg viewBox="0 0 720 420" role="presentation">
          <defs>
            <linearGradient id="pc-flow-shell" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#b4f8d5" />
              <stop offset=".42" stopColor="#159968" />
              <stop offset="1" stopColor="#06452f" />
            </linearGradient>
            <filter id="pc-flow-glow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="9" />
            </filter>
          </defs>
          <g fill="none" stroke="url(#pc-flow-shell)" strokeLinecap="round" strokeWidth="24">
            <path d="M35 210 C145 210 185 210 275 210" />
            <path d="M275 210 C360 210 355 90 480 82 S610 82 680 82" />
            <path d="M275 210 C390 210 520 210 680 210" />
            <path d="M275 210 C360 210 355 330 480 338 S610 338 680 338" />
          </g>
          <g fill="none" stroke="#b9f9d8" strokeLinecap="round" strokeWidth="3" opacity=".72">
            <path d="M35 210 C145 210 185 210 275 210" />
            <path d="M275 210 C360 210 355 90 480 82 S610 82 680 82" />
            <path d="M275 210 C390 210 520 210 680 210" />
            <path d="M275 210 C360 210 355 330 480 338 S610 338 680 338" />
          </g>
          <g fill="#8cf0bd">
            <circle cx="275" cy="210" r="17" />
            <circle cx="680" cy="82" r="11" />
            <circle cx="680" cy="210" r="11" />
            <circle cx="680" cy="338" r="11" />
          </g>
        </svg>
      </div>
    );
  }

  return <div className="pc-ribbon-canvas" ref={hostRef} aria-hidden="true" />;
}
