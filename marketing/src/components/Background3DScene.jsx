import React, { Suspense } from 'react';
import { Canvas } from '@react-three/fiber';
import { Float, Sparkles } from '@react-three/drei';
import { useResponsive } from '../hooks/useResponsive';

// Professional floating shapes that match ADAB's green theme with a premium glass effect
function PremiumShapes() {
  const { isMobile } = useResponsive();
  
  return (
    <>
      <Float speed={2} rotationIntensity={1.5} floatIntensity={2} position={[isMobile ? 0 : -3, 1, -2]}>
        <mesh>
          <icosahedronGeometry args={[1.5, 0]} />
          <meshStandardMaterial 
            color="#22c55e" 
            metalness={0.4} 
            roughness={0.25} 
            transparent
            opacity={0.75}
          />
        </mesh>
      </Float>

      <Float speed={1.5} rotationIntensity={2} floatIntensity={1.5} position={[isMobile ? 0 : 4, -1, -3]}>
        <mesh>
          <octahedronGeometry args={[1.2, 0]} />
          <meshStandardMaterial 
            color="#16a34a" 
            wireframe={true} 
            transparent 
            opacity={0.3} 
          />
        </mesh>
      </Float>
      
      <Float speed={3} rotationIntensity={1} floatIntensity={2} position={[isMobile ? 2 : 5, 2, -5]}>
        <mesh>
          <torusGeometry args={[0.8, 0.2, 12, 24]} />
          <meshStandardMaterial 
            color="#4ade80" 
            metalness={0.3}
            roughness={0.3}
            transparent
            opacity={0.7}
          />
        </mesh>
      </Float>
    </>
  );
}

// Main scene component
function ProfessionalScene() {
  const { isMobile } = useResponsive();

  return (
    <>
      {/* Studio Lighting Setup */}
      <ambientLight intensity={0.4} />
      <directionalLight position={[10, 10, 5]} intensity={1} color="#ffffff" />
      <directionalLight position={[-10, -10, -5]} intensity={0.5} color="#4ade80" />
      
      {/* Premium Shapes */}
      <PremiumShapes />
      
      {/* Magical Sparkles for depth */}
      <Sparkles 
        count={isMobile ? 20 : 40} 
        scale={12} 
        size={isMobile ? 2 : 3} 
        speed={0.3} 
        opacity={0.2} 
        color="#86efac" 
      />
    </>
  );
}

function Background3DScene() {
  const { isMobile } = useResponsive();

  return (
    <Canvas
      camera={{ 
        position: [0, 0, 8], 
        fov: isMobile ? 50 : 60
      }}
      style={{ 
        background: 'transparent',
        pointerEvents: 'none',
        position: 'absolute',
        top: 0,
        left: 0,
        width: '100%',
        height: '100%',
        zIndex: -1
      }}
      dpr={[1, 1.5]}
      gl={{ antialias: false, powerPreference: 'low-power' }}
    >
      <Suspense fallback={null}>
        <ProfessionalScene />
      </Suspense>
    </Canvas>
  );
}

export default Background3DScene;