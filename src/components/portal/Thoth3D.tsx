// A stylised three-dimensional bust of Thoth: an ibis head, lunar crown,
// striped nemes and a gold-and-turquoise usekh collar. The lower beak follows
// the narrator's live loudness and the head subtly reacts to every mood.
import { Canvas, useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import { narrator } from "./speech";

export type ThothMood = "idle" | "thinking" | "speaking" | "listening";

function taperedBeak(length: number, radius: number, curve: number, segments = 28) {
  const path = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -curve * 0.12, length * 0.58),
    new THREE.Vector3(0, -curve, length),
  );
  const radial = 12;
  const positions: number[] = [];
  const indices: number[] = [];
  const frames = path.computeFrenetFrames(segments, false);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = path.getPointAt(t);
    const r = radius * (1 - t * 0.94);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const n = frames.normals[i]!.clone().multiplyScalar(Math.cos(a) * r);
      const b = frames.binormals[i]!.clone().multiplyScalar(Math.sin(a) * r * 0.72);
      positions.push(p.x + n.x + b.x, p.y + n.y + b.y, p.z + n.z + b.z);
    }
  }
  for (let i = 0; i < segments; i++)
    for (let j = 0; j < radial; j++) {
      const a = i * radial + j;
      const b = i * radial + ((j + 1) % radial);
      const c = (i + 1) * radial + j;
      const d = (i + 1) * radial + ((j + 1) % radial);
      indices.push(a, c, b, b, c, d);
    }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function stripedTexture(a: string, b: string, stripes = 16) {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 512;
  const context = canvas.getContext("2d")!;
  for (let i = 0; i < stripes; i++) {
    context.fillStyle = i % 2 ? a : b;
    context.fillRect(0, (i * 512) / stripes, 32, 512 / stripes);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function Figure({ mood }: { mood: ThothMood }) {
  const root = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const jaw = useRef<THREE.Group>(null);
  const disc = useRef<THREE.MeshStandardMaterial>(null);
  const eyeL = useRef<THREE.MeshStandardMaterial>(null);
  const eyeR = useRef<THREE.MeshStandardMaterial>(null);
  const smooth = useRef(0);

  const mats = useMemo(() => {
    const gold = new THREE.MeshStandardMaterial({ color: "#d9ad52", metalness: 0.82, roughness: 0.24 });
    const oldGold = new THREE.MeshStandardMaterial({ color: "#8e5a24", metalness: 0.65, roughness: 0.38 });
    const lapis = new THREE.MeshStandardMaterial({ color: "#17375e", metalness: 0.35, roughness: 0.32 });
    const ivory = new THREE.MeshStandardMaterial({ color: "#f2ead8", roughness: 0.46, metalness: 0.08 });
    const black = new THREE.MeshStandardMaterial({ color: "#17212b", roughness: 0.42, metalness: 0.15 });
    const beak = new THREE.MeshStandardMaterial({ color: "#30291f", roughness: 0.27, metalness: 0.3 });
    const linen = new THREE.MeshStandardMaterial({ color: "#e8dcc4", roughness: 0.88 });
    const wig = new THREE.MeshStandardMaterial({ map: stripedTexture("#17375e", "#d9ad52"), roughness: 0.4, metalness: 0.42 });
    const collar = new THREE.MeshStandardMaterial({ map: stripedTexture("#218b83", "#d9ad52", 10), metalness: 0.55, roughness: 0.3 });
    return { gold, oldGold, lapis, ivory, black, beak, linen, wig, collar };
  }, []);
  const upperBeak = useMemo(() => taperedBeak(1.28, 0.092, 0.46), []);
  const lowerBeak = useMemo(() => taperedBeak(1.2, 0.064, 0.43), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const target = mood === "speaking" ? narrator.level() : 0;
    smooth.current += (target - smooth.current) * (1 - Math.exp(-18 * dt));
    if (jaw.current) jaw.current.rotation.x = 0.025 + smooth.current * 0.4;
    if (root.current) {
      root.current.position.y = -1.02 + Math.sin(t * 1.1) * 0.025;
      root.current.rotation.y = -0.2 + Math.sin(t * 0.3) * 0.12;
    }
    if (head.current) {
      const nod = mood === "speaking" ? Math.sin(t * 7) * 0.035 * (0.4 + smooth.current) : 0;
      head.current.rotation.x = nod + (mood === "thinking" ? -0.07 : 0);
      head.current.rotation.z = mood === "thinking" ? Math.sin(t * 1.5) * 0.08 : mood === "listening" ? 0.08 : 0;
      head.current.rotation.y = -0.38 + (mood === "listening" ? Math.sin(t * 1.8) * 0.06 : 0);
    }
    const glow = mood === "thinking" ? 0.75 + Math.sin(t * 4) * 0.25 : mood === "speaking" ? 0.45 + smooth.current : mood === "listening" ? 0.75 : 0.3;
    if (disc.current) disc.current.emissiveIntensity = glow;
    if (eyeL.current) eyeL.current.emissiveIntensity = 0.45 + glow;
    if (eyeR.current) eyeR.current.emissiveIntensity = 0.45 + glow;
  });

  return (
    <group ref={root} position={[0, -1.02, 0]}>
      {/* small engraved plinth */}
      <mesh position={[0, 0, 0]} material={mats.oldGold}>
        <cylinderGeometry args={[0.82, 0.92, 0.13, 64]} />
      </mesh>
      <mesh position={[0, 0.075, 0]} material={mats.gold}>
        <cylinderGeometry args={[0.79, 0.82, 0.04, 64]} />
      </mesh>
      {/* bust and shoulders */}
      <mesh position={[0, 0.47, 0]} material={mats.linen}>
        <cylinderGeometry args={[0.42, 0.62, 0.78, 48]} />
      </mesh>
      <mesh position={[0, 0.67, 0]} scale={[1.25, 0.42, 0.65]} material={mats.linen}>
        <sphereGeometry args={[0.58, 40, 28]} />
      </mesh>
      {/* layered broad collar, lying horizontally around the neck */}
      <mesh position={[0, 0.85, 0.03]} rotation={[Math.PI / 2, 0, 0]} material={mats.collar}>
        <torusGeometry args={[0.43, 0.16, 16, 64]} />
      </mesh>
      <mesh position={[0, 0.88, 0.03]} rotation={[Math.PI / 2, 0, 0]} material={mats.gold}>
        <torusGeometry args={[0.56, 0.025, 10, 64]} />
      </mesh>
      <mesh position={[0, 0.91, 0.03]} rotation={[Math.PI / 2, 0, 0]} material={mats.lapis}>
        <torusGeometry args={[0.33, 0.035, 10, 64]} />
      </mesh>
      {/* neck and long ibis throat */}
      <mesh position={[0, 1.13, 0]} rotation={[0.12, 0, 0]} material={mats.black}>
        <capsuleGeometry args={[0.14, 0.42, 10, 20]} />
      </mesh>
      {/* striped nemes lappets */}
      <mesh position={[-0.3, 1.05, 0.08]} rotation={[0.08, 0, 0.06]} material={mats.wig}>
        <boxGeometry args={[0.18, 0.72, 0.14]} />
      </mesh>
      <mesh position={[0.3, 1.05, 0.08]} rotation={[0.08, 0, -0.06]} material={mats.wig}>
        <boxGeometry args={[0.18, 0.72, 0.14]} />
      </mesh>
      <group ref={head} position={[0, 1.55, 0.03]} rotation={[0, -0.38, 0]}>
        {/* nemes crown behind the head */}
        <mesh position={[0, 0.02, -0.12]} scale={[1.12, 1.06, 0.82]} material={mats.wig}>
          <sphereGeometry args={[0.36, 36, 28]} />
        </mesh>
        <mesh position={[0, 0.26, -0.05]} scale={[1.05, 0.3, 0.85]} material={mats.gold}>
          <sphereGeometry args={[0.34, 32, 20]} />
        </mesh>
        {/* white ibis head and dark lower cheek */}
        <mesh position={[0, 0.03, 0.1]} scale={[0.82, 0.82, 1.12]} material={mats.ivory}>
          <sphereGeometry args={[0.25, 36, 28]} />
        </mesh>
        <mesh position={[0, -0.13, 0.02]} scale={[0.76, 0.9, 0.85]} material={mats.black}>
          <sphereGeometry args={[0.2, 28, 20]} />
        </mesh>
        {/* dark eye surrounds and warm animated eyes */}
        <mesh position={[-0.165, 0.09, 0.245]} scale={[1.35, 1, 0.45]} material={mats.black}>
          <sphereGeometry args={[0.052, 18, 14]} />
        </mesh>
        <mesh position={[0.165, 0.09, 0.245]} scale={[1.35, 1, 0.45]} material={mats.black}>
          <sphereGeometry args={[0.052, 18, 14]} />
        </mesh>
        <mesh position={[-0.165, 0.09, 0.273]}>
          <sphereGeometry args={[0.029, 16, 12]} />
          <meshStandardMaterial ref={eyeL} color="#fff0ad" emissive="#ffb84d" emissiveIntensity={1} />
        </mesh>
        <mesh position={[0.165, 0.09, 0.273]}>
          <sphereGeometry args={[0.029, 16, 12]} />
          <meshStandardMaterial ref={eyeR} color="#fff0ad" emissive="#ffb84d" emissiveIntensity={1} />
        </mesh>
        {/* unmistakable long curved ibis beak */}
        <mesh geometry={upperBeak} position={[0, 0.005, 0.31]} material={mats.beak} />
        <group ref={jaw} position={[0, -0.055, 0.3]}>
          <mesh geometry={lowerBeak} material={mats.beak} />
        </group>
        {/* lunar disc faces the viewer, held by a golden crescent */}
        <mesh position={[0, 0.54, -0.04]} rotation={[0, 0, Math.PI]} material={mats.gold}>
          <torusGeometry args={[0.255, 0.035, 14, 48, Math.PI]} />
        </mesh>
        <mesh position={[0, 0.59, -0.04]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.205, 0.205, 0.055, 56]} />
          <meshStandardMaterial ref={disc} color="#f7d879" emissive="#ffcf55" emissiveIntensity={0.4} metalness={0.75} roughness={0.22} />
        </mesh>
      </group>
    </group>
  );
}

export default function Thoth3D({ mood, className }: { mood: ThothMood; className?: string }) {
  return (
    <div className={className} data-scene-ready>
      <Canvas camera={{ position: [0, 0.72, 4.25], fov: 32 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.7} color="#fff1d6" />
        <hemisphereLight args={["#fff4dc", "#3b2a18", 0.65]} />
        <directionalLight position={[3, 5, 4]} intensity={2.2} color="#ffe2b0" />
        <directionalLight position={[-4, 2, 2]} intensity={1.15} color="#a9c9e8" />
        <pointLight position={[0, 1.5, 2]} intensity={mood === "thinking" ? 5 : 2} color="#ffcf6b" distance={6} />
        <Figure mood={mood} />
        <Sparkles count={28} scale={[3, 2.8, 1.8]} size={1.8} speed={0.28} color="#f3cf7a" opacity={0.6} />
      </Canvas>
    </div>
  );
}
