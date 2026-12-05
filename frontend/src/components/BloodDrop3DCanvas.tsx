import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

interface BloodDrop3DCanvasProps {
  variant?: 'hero' | 'loader';
  className?: string;
}

function createTeardropGeometry(): THREE.LatheGeometry {
  // Smooth botanical/liquid drop profile revolved around Y axis
  const points: THREE.Vector2[] = [];
  const segments = 36;
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments; // 0 (bottom) -> 1 (tip)
    const theta = t * Math.PI;
    // Lower bulb rounded + upper graceful taper
    const r = Math.sin(theta) * Math.pow(1 - t * 0.55, 0.8) * 0.95;
    const y = (t - 0.38) * 2.15;
    points.push(new THREE.Vector2(Math.max(0.001, r), y));
  }
  return new THREE.LatheGeometry(points, 48);
}

/**
 * Interactive Three.js 3D glowing crimson blood drop with cyan orbital energy ring
 * and ambient particles. Falls back cleanly to CSS 3D orb if WebGL is unavailable.
 */
export function BloodDrop3DCanvas({
  variant = 'hero',
  className = '',
}: BloodDrop3DCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackMode(true);
      return;
    }

    const width = Math.max(container.clientWidth || 280, 180);
    const height = Math.max(container.clientHeight || 280, 180);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.15, variant === 'loader' ? 4.3 : 4.5);

    // Lighting: crimson core glow + electric cyan rim light
    const ambient = new THREE.AmbientLight(0x1e293b, 1.3);
    scene.add(ambient);

    const redKey = new THREE.PointLight(0xff2e3b, 18, 14);
    redKey.position.set(2.2, 1.4, 2.8);
    scene.add(redKey);

    const cyanRim = new THREE.PointLight(0x22d3ee, 14, 14);
    cyanRim.position.set(-2.6, -0.8, 2.2);
    scene.add(cyanRim);

    const warmTop = new THREE.DirectionalLight(0xffedd5, 1.1);
    warmTop.position.set(0.5, 4, 2);
    scene.add(warmTop);

    // Core 3D Liquid Blood Drop
    const dropGroup = new THREE.Group();
    const dropGeo = createTeardropGeometry();
    const dropMat = new THREE.MeshPhysicalMaterial({
      color: 0xb91c1c,
      emissive: 0x5c0610,
      emissiveIntensity: 0.75,
      roughness: 0.14,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      reflectivity: 0.95,
    });
    const dropMesh = new THREE.Mesh(dropGeo, dropMat);
    dropGroup.add(dropMesh);

    // Inner glowing nucleus
    const coreGeo = new THREE.SphereGeometry(0.42, 24, 24);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xff4d5a,
      transparent: true,
      opacity: 0.35,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = -0.18;
    dropGroup.add(coreMesh);

    // Translucent cyan holographic energy rings
    const ringGeo = new THREE.TorusGeometry(1.42, 0.016, 12, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.45,
    });
    const ring1 = new THREE.Mesh(ringGeo, ringMat);
    ring1.rotation.x = Math.PI / 2.7;
    ring1.rotation.y = 0.25;
    dropGroup.add(ring1);

    const ring2Geo = new THREE.TorusGeometry(1.68, 0.012, 12, 96);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.32,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.x = -Math.PI / 3.1;
    ring2.rotation.y = -0.4;
    dropGroup.add(ring2);

    scene.add(dropGroup);

    // Floating micro-particles
    const particleCount = variant === 'loader' ? 56 : 78;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      const angle = (i / particleCount) * Math.PI * 2 + Math.random() * 0.6;
      const radius = 1.65 + Math.random() * 1.4;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 3.1;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const particleMat = new THREE.PointsMaterial({
      color: 0x67e8f9,
      size: 0.048,
      transparent: true,
      opacity: 0.72,
    });
    const particles = new THREE.Points(particleGeo, particleMat);
    scene.add(particles);

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (prefersReduced || e.pointerType !== 'mouse') return;
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.55;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.4;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!container || !renderer) return;
      const nextW = Math.max(container.clientWidth, 180);
      const nextH = Math.max(container.clientHeight, 180);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    };
    const resizeObserver = new ResizeObserver(onResize);
    resizeObserver.observe(container);

    let rafId = 0;
    const startTime = performance.now();

    const animate = () => {
      const elapsed = (performance.now() - startTime) / 1000;
      if (!prefersReduced) {
        dropMesh.rotation.y = elapsed * 0.65 + pointerX * 0.9;
        dropGroup.rotation.x += (pointerY * 0.35 - dropGroup.rotation.x) * 0.06;
        dropGroup.position.y = Math.sin(elapsed * 1.6) * 0.09;
        ring1.rotation.z = elapsed * 0.38;
        ring2.rotation.z = -elapsed * 0.28;
        particles.rotation.y = elapsed * 0.14;
        const pulse = 1 + Math.sin(elapsed * 2.4) * 0.04;
        coreMesh.scale.setScalar(pulse);
      }
      renderer?.render(scene, camera);
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(animate);
      }
    };
    animate();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      resizeObserver.disconnect();
      dropGeo.dispose();
      dropMat.dispose();
      coreGeo.dispose();
      coreMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      ring2Geo.dispose();
      ring2Mat.dispose();
      particleGeo.dispose();
      particleMat.dispose();
      renderer?.dispose();
      if (renderer?.domElement && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [variant]);

  if (fallbackMode) {
    return (
      <div className={`relative flex items-center justify-center ${className}`}>
        <div className="relative h-44 w-44 rounded-full bg-gradient-to-br from-red-500/30 via-red-700/40 to-cyan-500/20 border border-red-400/40 shadow-[0_0_60px_rgba(239,68,68,0.45)] flex items-center justify-center animate-neo-float">
          <svg viewBox="0 0 64 64" className="h-24 w-24 drop-shadow-[0_0_24px_rgba(239,68,68,0.85)]">
            <defs>
              <linearGradient id="fallbackDropGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#f87171" />
                <stop offset="55%" stopColor="#dc2626" />
                <stop offset="100%" stopColor="#7f1d1d" />
              </linearGradient>
            </defs>
            <path
              fill="url(#fallbackDropGrad)"
              d="M32 6C32 6 12 27.5 12 40a20 20 0 0 0 40 0C52 27.5 32 6 32 6z"
            />
          </svg>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`w-full h-full min-h-[220px] ${className}`}
    />
  );
}
