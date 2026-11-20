// Procedural 3D figure of Thoth: ibis head with a curved beak, lunar disc crown,
// striped wig, broad gold collar and a was-sceptre. The lower beak opens with the
// live loudness of the narrator, and the figure sways/glows while thinking.
import { Canvas, useFrame } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";

import { narrator } from "./speech";

export type ThothMood = "idle" | "thinking" | "speaking" | "listening";

function taperedBeak(length: number, r0: number, curve: number, segments = 24) {
  const path = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -curve * 0.2, length * 0.55),
    new THREE.Vector3(0, -curve, length),
  );
  const radial = 10;
  const positions: number[] = [];
  const indices: number[] = [];
  const frames = path.computeFrenetFrames(segments, false);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = path.getPointAt(t);
    const r = r0 * (1 - t * 0.92);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const n = frames.normals[i]!.clone().multiplyScalar(Math.cos(a) * r);
      const b = frames.binormals[i]!.clone().multiplyScalar(Math.sin(a) * r * 0.75);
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
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

function stripedTexture(a: string, b: string, stripes = 10) {
  const c = document.createElement("canvas");
  c.width = 16;
  c.height = 256;
  const g = c.getContext("2d")!;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 ? a : b;
    g.fillRect(0, (i * 256) / stripes, 16, 256 / stripes);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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
    const gold = new THREE.MeshStandardMaterial({ color: "#d4a548", metalness: 0.85, roughness: 0.28 });
    const lapis = new THREE.MeshStandardMaterial({ color: "#1f3f8a", metalness: 0.3, roughness: 0.45 });
    const feather = new THREE.MeshStandardMaterial({ color: "#171b22", roughness: 0.6 });
    const beak = new THREE.MeshStandardMaterial({ color: "#2a2620", roughness: 0.35, metalness: 0.15 });
    const linen = new THREE.MeshStandardMaterial({ color: "#efe6d2", roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: "#8a5a35", roughness: 0.6 });
    const wig = new THREE.MeshStandardMaterial({ map: stripedTexture("#1f3f8a", "#d4a548", 14), roughness: 0.5, metalness: 0.4 });
    const collar = new THREE.MeshStandardMaterial({ map: stripedTexture("#2d8a7a", "#d4a548", 6), metalness: 0.6, roughness: 0.35 });
    return { gold, lapis, feather, beak, linen, skin, wig, collar };
  }, []);
  const upperBeak = useMemo(() => taperedBeak(1.25, 0.085, 0.42), []);
  const lowerBeak = useMemo(() => taperedBeak(1.15, 0.06, 0.4), []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);
    const target = mood === "speaking" ? narrator.level() : 0;
    smooth.current += (target - smooth.current) * (1 - Math.exp(-18 * dt));
    if (jaw.current) jaw.current.rotation.x = 0.04 + smooth.current * 0.42;
    if (root.current) {
      root.current.position.y = Math.sin(t * 1.2) * 0.04;
      root.current.rotation.y = Math.sin(t * 0.35) * 0.25;
    }
    if (head.current) {
      const nod = mood === "speaking" ? Math.sin(t * 7) * 0.05 * (0.4 + smooth.current) : 0;
      const tilt = mood === "thinking" ? Math.sin(t * 1.6) * 0.12 : mood === "listening" ? 0.12 : 0;
      head.current.rotation.x = nod + (mood === "thinking" ? -0.08 : 0);
      head.current.rotation.z = tilt;
    }
    const glow = mood === "thinking" ? 0.6 + Math.sin(t * 4) * 0.4 : mood === "speaking" ? 0.4 + smooth.current : mood === "listening" ? 0.7 : 0.25;
    if (disc.current) disc.current.emissiveIntensity = glow;
    if (eyeL.current) eyeL.current.emissiveIntensity = 0.6 + glow;
    if (eyeR.current) eyeR.current.emissiveIntensity = 0.6 + glow;
  });

  return (
    <group ref={root} position={[0, -1.25, 0]}>
      {/* plinth */}
      <mesh position={[0, -0.05, 0]} material={mats.gold}>
        <cylinderGeometry args={[0.95, 1.05, 0.12, 48]} />
      </mesh>
      {/* kilt / robe */}
      <mesh position={[0, 0.55, 0]} material={mats.linen}>
        <cylinderGeometry args={[0.42, 0.62, 1.1, 32]} />
      </mesh>
      <mesh position={[0, 1.12, 0]} material={mats.gold}>
        <torusGeometry args={[0.43, 0.045, 12, 40]} />
      </mesh>
      {/* torso */}
      <mesh position={[0, 1.5, 0]} material={mats.skin}>
        <cylinderGeometry args={[0.5, 0.4, 0.8, 32]} />
      </mesh>
      {/* broad collar (usekh) */}
      <mesh position={[0, 1.86, 0]} rotation={[0, 0, 0]} material={mats.collar}>
        <cylinderGeometry args={[0.33, 0.62, 0.22, 40, 1, true]} />
      </mesh>
      {/* arms */}
      <mesh position={[-0.58, 1.45, 0.05]} rotation={[0, 0, 0.18]} material={mats.skin}>
        <capsuleGeometry args={[0.1, 0.62, 6, 12]} />
      </mesh>
      <mesh position={[0.58, 1.42, 0.12]} rotation={[-0.5, 0, -0.2]} material={mats.skin}>
        <capsuleGeometry args={[0.1, 0.6, 6, 12]} />
      </mesh>
      {/* was-sceptre */}
      <group position={[0.7, 1.15, 0.38]}>
        <mesh material={mats.gold}>
          <cylinderGeometry args={[0.035, 0.035, 2.3, 10]} />
        </mesh>
        <mesh position={[0.08, 1.2, 0]} rotation={[0, 0, -0.9]} material={mats.gold}>
          <boxGeometry args={[0.26, 0.07, 0.07]} />
        </mesh>
      </group>
      {/* neck */}
      <mesh position={[0, 2.08, 0.02]} rotation={[0.15, 0, 0]} material={mats.feather}>
        <cylinderGeometry args={[0.13, 0.2, 0.45, 16]} />
      </mesh>
      {/* tripartite wig lappets */}
      <mesh position={[-0.27, 1.95, 0.14]} rotation={[0.1, 0, 0.05]} material={mats.wig}>
        <boxGeometry args={[0.14, 0.62, 0.1]} />
      </mesh>
      <mesh position={[0.27, 1.95, 0.14]} rotation={[0.1, 0, -0.05]} material={mats.wig}>
        <boxGeometry args={[0.14, 0.62, 0.1]} />
      </mesh>
      <group ref={head} position={[0, 2.42, 0.06]}>
        {/* wig back */}
        <mesh position={[0, -0.05, -0.12]} scale={[1, 1.15, 1]} material={mats.wig}>
          <sphereGeometry args={[0.32, 24, 20]} />
        </mesh>
        {/* ibis head */}
        <mesh position={[0, 0.05, 0.08]} scale={[0.85, 0.9, 1.15]} material={mats.feather}>
          <sphereGeometry args={[0.24, 28, 22]} />
        </mesh>
        {/* eyes */}
        <mesh position={[-0.13, 0.1, 0.23]}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial ref={eyeL} color="#ffe9a8" emissive="#ffb84d" emissiveIntensity={1} />
        </mesh>
        <mesh position={[0.13, 0.1, 0.23]}>
          <sphereGeometry args={[0.035, 12, 12]} />
          <meshStandardMaterial ref={eyeR} color="#ffe9a8" emissive="#ffb84d" emissiveIntensity={1} />
        </mesh>
        {/* beak */}
        <mesh geometry={upperBeak} position={[0, 0.02, 0.27]} material={mats.beak} />
        <group ref={jaw} position={[0, -0.03, 0.26]}>
          <mesh geometry={lowerBeak} material={mats.beak} />
        </group>
        {/* lunar crescent and disc */}
        <mesh position={[0, 0.42, -0.04]} rotation={[0, 0, Math.PI]} material={mats.gold}>
          <torusGeometry args={[0.22, 0.04, 12, 32, Math.PI]} />
        </mesh>
        <mesh position={[0, 0.5, -0.04]}>
          <cylinderGeometry args={[0.2, 0.2, 0.04, 40]} />
          <meshStandardMaterial ref={disc} color="#f6d77c" emissive="#ffcf55" emissiveIntensity={0.3} metalness={0.7} roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
}

export default function Thoth3D({ mood, className }: { mood: ThothMood; className?: string }) {
  return (
    <div className={className} data-scene-ready>
      <Canvas camera={{ position: [0, 0.75, 4.6], fov: 34 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: true }}>
        <ambientLight intensity={0.55} color="#fff1d6" />
        <hemisphereLight args={["#fff4dc", "#3b2a18", 0.6]} />
        <directionalLight position={[3, 5, 4]} intensity={2.1} color="#ffe2b0" />
        <directionalLight position={[-4, 2, -3]} intensity={0.8} color="#7fb2ff" />
        <pointLight position={[0, 1.6, 2]} intensity={mood === "thinking" ? 6 : 2} color="#ffcf6b" distance={6} />
        <group rotation={[0.06, 0, 0]}>
          <Figure mood={mood} />
        </group>
        <Sparkles count={40} scale={[3.2, 3.4, 2]} size={2.2} speed={0.35} color="#f3cf7a" opacity={0.7} />
      </Canvas>
    </div>
  );
}
