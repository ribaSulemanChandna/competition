import { useRef, useState, type ReactNode } from 'react';

interface TiltCard3DProps {
  children: ReactNode;
  className?: string;
  glowColor?: 'red' | 'cyan' | 'emerald';
}

/**
 * Floating 3D glass card with subtle perspective tilt on desktop mouse movement
 * and touch/reduced-motion fallbacks on mobile or accessibility devices.
 */
export function TiltCard3D({
  children,
  className = '',
  glowColor = 'red',
}: TiltCard3DProps) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [transform, setTransform] = useState('perspective(1000px) rotateX(0deg) rotateY(0deg)');
  const [spotlight, setSpotlight] = useState('50% 50%');
  const [hovering, setHovering] = useState(false);

  const canTilt = () => {
    if (typeof window === 'undefined') return false;
    const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return finePointer && !reduced;
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!canTilt() || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    const rotateY = (x - 0.5) * 8;
    const rotateX = (0.5 - y) * 8;
    setTransform(
      `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) translateY(-4px)`
    );
    setSpotlight(`${Math.round(x * 100)}% ${Math.round(y * 100)}%`);
  };

  const handleMouseLeave = () => {
    setHovering(false);
    setTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) translateY(0px)');
  };

  const spotlightColor =
    glowColor === 'cyan'
      ? 'rgba(34, 211, 238, 0.14)'
      : glowColor === 'emerald'
        ? 'rgba(16, 185, 129, 0.14)'
        : 'rgba(239, 68, 68, 0.15)';

  return (
    <div
      ref={cardRef}
      onMouseEnter={() => canTilt() && setHovering(true)}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        transform,
        transition: hovering
          ? 'transform 0.08s ease-out, border-color 0.25s ease'
          : 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease',
      }}
      className={`relative neo-glass rounded-2xl overflow-hidden ${className}`}
    >
      {hovering && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(circle 220px at ${spotlight}, ${spotlightColor}, transparent 75%)`,
          }}
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
