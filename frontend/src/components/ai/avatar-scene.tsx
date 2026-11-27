'use client';

import { useEffect, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type VoiceAgentState = 'idle' | 'listening' | 'thinking' | 'speaking' | 'error';

type AvatarSceneProps = {
  state: VoiceAgentState;
  analyserRef: RefObject<AnalyserNode | null>;
  modelUrl?: string;
};

const IMAGE_URL = '/images/aibot/ai%20callboy.png';
const SPRITE_URL = '/images/aibot/move-frames.png';
const FRAME_WIDTH = 256;
const FRAME_HEIGHT = 218;

function drawSpriteFrame(context: CanvasRenderingContext2D, image: CanvasImageSource, frame: number) {
  context.clearRect(0, 0, FRAME_WIDTH, FRAME_HEIGHT);
  context.drawImage(image, frame * FRAME_WIDTH, 0, FRAME_WIDTH, FRAME_HEIGHT, 0, 0, FRAME_WIDTH, FRAME_HEIGHT);
}

function selectSpeakingFrame(opening: number) {
  if (opening < 0.12) return 0; // closed
  if (opening < 0.34) return 2; // slight smile
  if (opening < 0.56) return 3; // teeth
  if (opening < 0.78) return 1; // open
  if (opening < 0.9) return 4; // rounded vowel
  return 5;
}

function disposeObject(root: THREE.Object3D) {
  const textures = new Set<THREE.Texture>();
  root.traverse((object) => {
    const mesh = object as THREE.Mesh;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    materials.forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value && typeof value === 'object' && 'isTexture' in value && value.isTexture) textures.add(value as THREE.Texture);
      });
      material.dispose();
    });
  });
  textures.forEach((texture) => texture.dispose());
}

export function AvatarScene({ state, analyserRef, modelUrl }: AvatarSceneProps) {
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef(state);
  const [webglAvailable, setWebglAvailable] = useState(true);
  const [loading, setLoading] = useState(true);
  const [imageFailed, setImageFailed] = useState(false);
  const [modelFailed, setModelFailed] = useState(false);
  const [modelLoaded, setModelLoaded] = useState(false);
  const [spriteFrame, setSpriteFrame] = useState(0);

  useEffect(() => { stateRef.current = state; }, [state]);

  useEffect(() => {
    if (state !== 'speaking') {
      setSpriteFrame(0);
      return;
    }
    let frameRequest = 0;
    let lastUpdate = 0;
    let smoothedMouth = 0;
    let samples = new Uint8Array(1024);
    const animateSprite = (timestamp: number) => {
      if (timestamp - lastUpdate >= 90) {
        let opening = 0.12 + Math.pow((Math.sin(timestamp * 0.009) + 1) / 2, 1.2) * 0.88;
        const analyser = analyserRef.current;
        if (analyser) {
          if (samples.length !== analyser.fftSize) samples = new Uint8Array(analyser.fftSize);
          analyser.getByteTimeDomainData(samples);
          let total = 0;
          for (const point of samples) {
            const sample = (point - 128) / 128;
            total += sample * sample;
          }
          const rms = Math.sqrt(total / samples.length);
          const measured = THREE.MathUtils.clamp((rms - 0.004) * 22, 0, 1);
          opening = rms > 0.018 ? measured : Math.max(measured, opening * 0.72);
        }
        smoothedMouth += (opening - smoothedMouth) * 0.24;
        const nextFrame = selectSpeakingFrame(smoothedMouth);
        setSpriteFrame((current) => current === nextFrame ? current : nextFrame);
        lastUpdate = timestamp;
      }
      frameRequest = requestAnimationFrame(animateSprite);
    };
    frameRequest = requestAnimationFrame(animateSprite);
    return () => cancelAnimationFrame(frameRequest);
  }, [state, analyserRef]);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    } catch {
      setWebglAvailable(false);
      setLoading(false);
      return;
    }

    let disposed = false;
    let animationFrame = 0;
    let loadedModel: THREE.Group | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let mouthTargets: Array<{ mesh: THREE.Mesh; index: number }> = [];
    let spriteSheet: THREE.Texture | null = null;
    let reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onMotionPreference = (event: MediaQueryListEvent) => { reducedMotion = event.matches; };
    reducedMotionQuery.addEventListener('change', onMotionPreference);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.className = 'absolute inset-0 size-full';
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-3.25, 3.25, 3.25, -3.25, 0.1, 80);
    camera.position.set(0, 0, 10);
    scene.add(new THREE.AmbientLight(0xffffff, 1.8));
    const keyLight = new THREE.DirectionalLight(0x9dccff, 1.2);
    keyLight.position.set(-3, 4, 7);
    scene.add(keyLight);

    const avatar = new THREE.Group();
    avatar.position.y = -0.05;
    scene.add(avatar);

    const ringMaterial = new THREE.MeshBasicMaterial({ color: '#60a5fa', transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.35, 2.39, 112), ringMaterial);
    ring.position.set(0, -0.02, -0.2);
    scene.add(ring);

    const spriteCanvas = document.createElement('canvas');
    spriteCanvas.width = FRAME_WIDTH;
    spriteCanvas.height = FRAME_HEIGHT;
    const spriteContext = spriteCanvas.getContext('2d');
    const spriteTexture = new THREE.CanvasTexture(spriteCanvas);
    spriteTexture.colorSpace = THREE.SRGBColorSpace;
    spriteTexture.minFilter = THREE.LinearFilter;
    spriteTexture.magFilter = THREE.LinearFilter;
    const spriteMaterial = new THREE.MeshBasicMaterial({ map: spriteTexture, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const sprite = new THREE.Mesh(new THREE.PlaneGeometry(4.15, 4.15 * FRAME_HEIGHT / FRAME_WIDTH), spriteMaterial);
    sprite.visible = Boolean(modelUrl);
    sprite.position.set(0, 1.12, 0.04);
    sprite.renderOrder = 2;
    avatar.add(sprite);

    const imageLoader = new THREE.TextureLoader();
    imageLoader.load(
      SPRITE_URL,
      (texture) => {
        if (disposed) { texture.dispose(); return; }
        spriteSheet = texture;
        if (spriteContext && texture.image) drawSpriteFrame(spriteContext, texture.image as CanvasImageSource, 0);
        spriteTexture.needsUpdate = true;
        setLoading(false);
      },
      undefined,
      () => {
        if (!disposed) { setImageFailed(true); setLoading(false); }
      },
    );

    if (modelUrl) {
      new GLTFLoader().load(
        modelUrl,
        (gltf) => {
          if (disposed) { disposeObject(gltf.scene); return; }
          loadedModel = new THREE.Group();
          const model = gltf.scene;
          const initialBounds = new THREE.Box3().setFromObject(model);
          const initialSize = initialBounds.getSize(new THREE.Vector3());
          if (initialSize.y > 0) model.scale.setScalar(5.2 / initialSize.y);
          const bounds = new THREE.Box3().setFromObject(model);
          const center = bounds.getCenter(new THREE.Vector3());
          model.position.sub(center);
          loadedModel.add(model);
          loadedModel.position.set(0, -0.05, 0.25);
          scene.add(loadedModel);

          gltf.scene.traverse((object) => {
            const mesh = object as THREE.Mesh;
            if (!mesh.isMesh || !mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
            for (const [name, index] of Object.entries(mesh.morphTargetDictionary)) {
              if (/mouth.?open|jaw.?open|viseme.*(aa|ah|open)/i.test(name)) mouthTargets.push({ mesh, index });
            }
          });
          if (gltf.animations.length) {
            mixer = new THREE.AnimationMixer(model);
            gltf.animations.forEach((clip) => mixer?.clipAction(clip).play());
          }
          sprite.visible = false;
          setModelLoaded(true);
          setModelFailed(false);
          setLoading(false);
        },
        undefined,
        () => { if (!disposed) { sprite.visible = false; setModelFailed(true); setLoading(false); } },
      );
    }

    const resize = () => {
      const width = Math.max(1, mount.clientWidth);
      const height = Math.max(1, mount.clientHeight);
      const aspect = width / height;
      const viewHeight = aspect < 0.68 ? 6.8 : 6.5;
      camera.left = -viewHeight * aspect / 2;
      camera.right = viewHeight * aspect / 2;
      camera.top = viewHeight / 2;
      camera.bottom = -viewHeight / 2;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(mount);
    resize();

    let audioSamples = new Uint8Array(1024);
    let smoothedMouth = 0;
    let lastSpriteFrame = -1;
    let lastTimestamp = 0;
    const animate = (timestamp: number) => {
      if (disposed) return;
      const delta = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0;
      lastTimestamp = timestamp;
      const currentState = stateRef.current;
      const analyser = analyserRef.current;
      const speechPulse = 0.12 + Math.pow((Math.sin(timestamp * 0.009) + 1) / 2, 1.2) * 0.88;
      let targetMouth = 0;

      if (currentState === 'speaking') {
        targetMouth = speechPulse;
        if (analyser) {
          if (audioSamples.length !== analyser.fftSize) audioSamples = new Uint8Array(analyser.fftSize);
          analyser.getByteTimeDomainData(audioSamples);
          let total = 0;
          for (const point of audioSamples) {
            const sample = (point - 128) / 128;
            total += sample * sample;
          }
          const rms = Math.sqrt(total / audioSamples.length);
          const measuredOpening = THREE.MathUtils.clamp((rms - 0.004) * 22, 0, 1);
          targetMouth = rms > 0.018 ? measuredOpening : Math.max(measuredOpening, speechPulse * 0.72);
        }
      }
      smoothedMouth += (targetMouth - smoothedMouth) * (currentState === 'speaking' ? 0.24 : 0.14);

      const frame = currentState === 'speaking' ? selectSpeakingFrame(smoothedMouth) : 0;
      if (spriteContext && spriteSheet && frame !== lastSpriteFrame) {
        drawSpriteFrame(spriteContext, spriteSheet.image as CanvasImageSource, frame);
        spriteTexture.needsUpdate = true;
        lastSpriteFrame = frame;
      }

      if (mouthTargets.length) mouthTargets.forEach(({ mesh, index }) => { if (mesh.morphTargetInfluences) mesh.morphTargetInfluences[index] = smoothedMouth; });
      if (!reducedMotion) {
        const bob = currentState === 'listening' ? 0.025 : 0.045;
        avatar.position.y = -0.05 + Math.sin(timestamp * 0.0018) * bob;
        avatar.rotation.z = Math.sin(timestamp * 0.0007) * (currentState === 'thinking' ? 0.022 : 0.01);
        ring.scale.setScalar(currentState === 'speaking' ? 1 + smoothedMouth * 0.045 : 1 + Math.sin(timestamp * 0.0012) * 0.008);
      } else {
        avatar.position.y = -0.05;
        avatar.rotation.z = 0;
        ring.scale.setScalar(1);
      }
      const colors: Record<VoiceAgentState, string> = { idle: '#60a5fa', listening: '#38bdf8', thinking: '#a78bfa', speaking: '#22d3ee', error: '#fb7185' };
      ringMaterial.color.set(colors[currentState]);
      ringMaterial.opacity = currentState === 'speaking' ? 0.24 + smoothedMouth * 0.16 : 0.24;
      mixer?.update(delta);
      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(animate);
    };
    animationFrame = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      cancelAnimationFrame(animationFrame);
      resizeObserver.disconnect();
      reducedMotionQuery.removeEventListener('change', onMotionPreference);
      mixer?.stopAllAction();
      spriteSheet?.dispose();
      if (loadedModel) disposeObject(loadedModel);
      disposeObject(avatar);
      ring.geometry.dispose();
      ringMaterial.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [analyserRef, modelUrl]);

  return (
    <div className="absolute inset-0 overflow-hidden" role="img" aria-label="Animated EduPilot AI learning companion">
      <div ref={mountRef} className="absolute inset-0" />
      {(!modelUrl || modelFailed || !webglAvailable) && !imageFailed && <div aria-hidden="true" className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-no-repeat drop-shadow-[0_14px_28px_rgba(0,0,0,.28)]" style={{ width: 'min(88%, 420px)', aspectRatio: `${FRAME_WIDTH} / ${FRAME_HEIGHT}`, backgroundImage: `url("${SPRITE_URL}")`, backgroundSize: '600% 100%', backgroundPosition: `${spriteFrame * 20}% center` }} />}
      {imageFailed && !modelLoaded && <img className="absolute inset-0 size-full object-contain px-4" src={IMAGE_URL} alt="EduPilot AI learning companion wearing blue headphones" />}
      {loading && webglAvailable && <div className="absolute inset-0 grid place-items-center text-xs font-medium text-sky-100/80">Loading your AI companion…</div>}
      {modelFailed && <span className="sr-only">Using the supplied 2D avatar because the optional 3D model could not be loaded.</span>}
    </div>
  );
}
