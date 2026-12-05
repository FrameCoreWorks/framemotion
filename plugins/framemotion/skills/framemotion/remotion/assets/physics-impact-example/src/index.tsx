import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Composition, registerRoot, useCurrentFrame, useVideoConfig, delayRender, continueRender} from 'remotion';
import {ThreeCanvas} from '@remotion/three';
import {bake, Baked, COLS, ROWS, BRICK} from './sim';

// Original synthetic geometry: a cube wall and a heavy ball. No product, model, texture, font or audio.
const FPS = 30;
const FRAMES = 150;

const Scene: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();
  const [data, setData] = useState<Baked | null>(null);
  const [handle] = useState(() => delayRender('baking physics'));
  useEffect(() => {
    bake(FPS, FRAMES).then((b) => { setData(b); continueRender(handle); });
  }, [handle]);
  if (!data) return <AbsoluteFill style={{backgroundColor: '#f4f4f2'}}/>;
  const f = Math.min(frame, FRAMES - 1);
  // Layer 3: a slow push-in on the impact point, a pure function of the frame.
  const push = f / FRAMES;
  return <AbsoluteFill style={{backgroundColor: '#f4f4f2'}}>
    <ThreeCanvas width={width} height={height} shadows camera={{position: [2.2 - push * 0.8, 2.4 - push * 0.4, 9 - push * 2.2], fov: 35}}
      onCreated={({camera}) => camera.lookAt(0, 1.3, 0)}>
      <ambientLight intensity={0.9}/>
      <directionalLight position={[4, 8, 6]} intensity={3} castShadow shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-8} shadow-camera-right={8} shadow-camera-top={8} shadow-camera-bottom={-8}/>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow><planeGeometry args={[40, 40]}/><meshStandardMaterial color="#f4f4f2" roughness={0.9}/></mesh>
      {data.bricks[f].map((b, i) => {
        const dark = (Math.floor(i / COLS) + (i % COLS)) % 5 === 0;
        return <mesh key={i} position={b.p} quaternion={b.q} castShadow receiveShadow>
          <boxGeometry args={[BRICK, BRICK, BRICK]}/>
          <meshStandardMaterial color={dark ? '#14161a' : '#e9e9e6'} roughness={0.4}/>
        </mesh>;
      })}
      <mesh position={data.ball[f].p} quaternion={data.ball[f].q} castShadow>
        <sphereGeometry args={[0.45, 48, 32]}/>
        <meshStandardMaterial color="#1c2a6b" roughness={0.15} metalness={0.2}/>
      </mesh>
    </ThreeCanvas>
  </AbsoluteFill>;
};

const Root: React.FC = () => <Composition id="FrameCorePhysics" component={Scene}
  width={640} height={360} fps={FPS} durationInFrames={FRAMES}/>;
registerRoot(Root);
void ROWS;
