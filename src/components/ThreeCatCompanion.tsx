import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type CatCompanionState = 'idle' | 'typing' | 'generating' | 'sleepy';

interface BatteryManagerLike extends EventTarget {
  level: number;
  charging: boolean;
}

interface NetworkInformationLike extends EventTarget {
  effectiveType?: string;
  saveData?: boolean;
  downlink?: number;
}

interface NavigatorWithDevice extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
  connection?: NetworkInformationLike;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = ext
      ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(renderer);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoft;
  } catch {
    return true;
  }
}

function createFurTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Rich golden-brown warm tabby coat gradient
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, '#9e5820');
  grad.addColorStop(0.42, '#c87c38');
  grad.addColorStop(1, '#dfa05b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Authentic warm chestnut dorsal tabby bands (visible from sides & 360 back view)
  ctx.fillStyle = 'rgba(84, 41, 12, 0.36)';
  for (let i = 0; i < 10; i++) {
    const y = 28 + i * 48;
    ctx.beginPath();
    ctx.ellipse(256, y, 178 - Math.abs(4.5 - i) * 14, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft golden-wheat highlight streaks & dense directional fur micro-hairs
  for (let i = 0; i < 7500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const len = 4 + Math.random() * 9;
    const tone = Math.random();
    ctx.strokeStyle =
      tone > 0.52
        ? `rgba(255, 226, 176, ${0.12 + Math.random() * 0.16})`
        : `rgba(74, 34, 8, ${0.1 + Math.random() * 0.15})`;
    ctx.lineWidth = 0.75 + Math.random() * 0.85;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 3.4, y + len);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createFurBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 3 + Math.random() * 6;
    const bright = Math.random() > 0.5;
    ctx.strokeStyle = bright ? 'rgba(235,235,235,0.28)' : 'rgba(35,35,35,0.28)';
    ctx.lineWidth = 0.8 + Math.random() * 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 1.8, y + len);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSuitWeaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#12131b';
  ctx.fillRect(0, 0, 256, 256);

  // Subtle luxury herringbone / pinstripe charcoal weave
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.045)';
  ctx.lineWidth = 1;
  for (let x = 0; x < 256; x += 4) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(168, 139, 250, 0.05)';
  for (let x = 0; x < 256; x += 16) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
  for (let y = 0; y < 256; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + 3);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createNyloraLapelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  bg.addColorStop(0, '#1d142c');
  bg.addColorStop(1, '#07070b');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#f5d08a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(64, 64, 54, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#f5d08a';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 64, 67);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createIrisTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d79e3e';
  ctx.fillRect(0, 0, 256, 256);

  // Outer limbal dark ring & radial amber-emerald iris gradient
  const rad = ctx.createRadialGradient(128, 128, 16, 128, 128, 118);
  rad.addColorStop(0, '#96c97a');
  rad.addColorStop(0.32, '#d8aa4b');
  rad.addColorStop(0.75, '#b67424');
  rad.addColorStop(0.95, '#2b1b0f');
  rad.addColorStop(1, '#120b07');
  ctx.fillStyle = rad;
  ctx.beginPath();
  ctx.arc(128, 128, 124, 0, Math.PI * 2);
  ctx.fill();

  // Radial iris fibers
  for (let a = 0; a < 180; a++) {
    const angle = (a / 180) * Math.PI * 2;
    const r1 = 28 + Math.random() * 14;
    const r2 = 85 + Math.random() * 26;
    ctx.strokeStyle = a % 2 === 0 ? 'rgba(255, 224, 150, 0.24)' : 'rgba(65, 42, 16, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(angle) * r1, 128 + Math.sin(angle) * r1);
    ctx.lineTo(128 + Math.cos(angle) * r2, 128 + Math.sin(angle) * r2);
    ctx.stroke();
  }

  // Sharp feline vertical elliptical pupil
  ctx.fillStyle = '#040406';
  ctx.beginPath();
  ctx.ellipse(128, 128, 22, 62, 0, 0, Math.PI * 2);
  ctx.fill();

  // Natural catchlight glint inside iris
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.beginPath();
  ctx.arc(102, 98, 11, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDeviceScreenTexture(variant: 'phone' | 'laptop'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = variant === 'phone' ? 420 : 180;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
  grad.addColorStop(0, '#130b22');
  grad.addColorStop(0.55, '#07070c');
  grad.addColorStop(1, '#24180e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (variant === 'phone') {
    // Glowing mini Nylora chat UI lines
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.roundRect(24, 52, 148, 44, 14);
    ctx.fill();

    ctx.fillStyle = 'rgba(245, 208, 138, 0.9)';
    ctx.beginPath();
    ctx.roundRect(78, 118, 152, 52, 16);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.beginPath();
    ctx.roundRect(24, 194, 175, 42, 14);
    ctx.fill();

    ctx.fillStyle = 'rgba(236, 72, 153, 0.85)';
    ctx.beginPath();
    ctx.roundRect(96, 258, 134, 40, 14);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(20, 344, 216, 42, 20);
    ctx.fill();
  } else {
    // Laptop code / synthesis studio glow lines
    ctx.fillStyle = 'rgba(168, 85, 247, 0.25)';
    ctx.fillRect(14, 14, 228, 22);
    const colors = ['#f5d08a', '#c084fc', '#f472b6', '#38bdf8', '#f5d08a'];
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(20 + (i % 2) * 14, 48 + i * 18, 85 + ((i * 37) % 110), 8);
    }
    ctx.fillStyle = 'rgba(245, 208, 138, 0.18)';
    ctx.beginPath();
    ctx.roundRect(172, 48, 66, 98, 10);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 120);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.36)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

export const ThreeCatCompanion: React.FC<{
  isTyping: boolean;
  isGenerating: boolean;
}> = ({ isTyping, isGenerating }) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [lowPowerReason, setLowPowerReason] = useState<'battery' | 'network' | null>(null);
  const [highFiveLabel, setHighFiveLabel] = useState(false);

  const liveStateRef = useRef<{
    state: CatCompanionState;
    lastTypingChange: number;
    highFiveAt: number;
  }>({
    state: 'idle',
    lastTypingChange: 0,
    highFiveAt: -10000,
  });

  // Monitor battery & network conditions for sleepy state
  useEffect(() => {
    const nav = navigator as NavigatorWithDevice;
    let cleanupBattery: (() => void) | undefined;

    const evaluateConditions = async () => {
      let isLowBat = false;
      try {
        if (nav.getBattery) {
          const bat = await nav.getBattery();
          isLowBat = bat.level <= 0.2 && !bat.charging;
        }
      } catch {
        // Ignore if Battery Status API unsupported
      }

      const conn = nav.connection;
      const isLowNet =
        !navigator.onLine ||
        Boolean(
          conn &&
            (conn.saveData ||
              conn.effectiveType === 'slow-2g' ||
              conn.effectiveType === '2g' ||
              (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.6))
        );

      setLowPowerReason(isLowBat ? 'battery' : isLowNet ? 'network' : null);
    };

    evaluateConditions();

    if (nav.getBattery) {
      nav
        .getBattery()
        .then((bat) => {
          const onChange = () => evaluateConditions();
          bat.addEventListener('levelchange', onChange);
          bat.addEventListener('chargingchange', onChange);
          cleanupBattery = () => {
            bat.removeEventListener('levelchange', onChange);
            bat.removeEventListener('chargingchange', onChange);
          };
        })
        .catch(() => {});
    }

    const conn = nav.connection;
    const onNetChange = () => evaluateConditions();
    conn?.addEventListener?.('change', onNetChange);
    window.addEventListener('online', onNetChange);
    window.addEventListener('offline', onNetChange);

    return () => {
      cleanupBattery?.();
      conn?.removeEventListener?.('change', onNetChange);
      window.removeEventListener('online', onNetChange);
      window.removeEventListener('offline', onNetChange);
    };
  }, []);

  const derivedState: CatCompanionState = isGenerating
    ? 'generating'
    : isTyping
    ? 'typing'
    : lowPowerReason
    ? 'sleepy'
    : 'idle';

  useEffect(() => {
    if (liveStateRef.current.state !== derivedState) {
      liveStateRef.current.state = derivedState;
      if (derivedState === 'typing') {
        liveStateRef.current.lastTypingChange = performance.now();
      }
    }
  }, [derivedState]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(item: T): T => {
      disposables.push(item);
      return item;
    };

    const width = Math.max(container.clientWidth, 300);
    const height = Math.max(container.clientHeight, 140);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 1);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height, false);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    if (!isSoftwareGl) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }

    const canvas = renderer.domElement;
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = track(pmrem.fromScene(new RoomEnvironment(), 0.04).texture);
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 30);
    camera.position.set(0, 0.88, 2.38);
    camera.lookAt(0, 0.50, 0);

    // Master 360° turntable rig rotated directly by captured pointer drags
    const rigGroup = new THREE.Group();
    scene.add(rigGroup);
    // Start slightly angled three-quarter view to showcase suit depth
    const dragState = {
      dragging: false,
      pointerId: -1,
      downX: 0,
      downY: 0,
      downTime: 0,
      movedDist: 0,
      lastX: 0,
      lastY: 0,
      targetY: 0.18,
      targetX: 0.04,
      curY: 0.18,
      curX: 0.04,
      velY: 0,
      velX: 0,
    };

    // 3-Point Luxury Studio Lighting
    const hemi = new THREE.HemisphereLight(0xeae6ff, 0x16121b, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.15);
    keyLight.position.set(2.4, 3.6, 2.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.bias = -0.0004;
      keyLight.shadow.normalBias = 0.02;
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 10;
      const d = 1.6;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xb874ff, 1.15);
    rimLight.position.set(-2.5, 2.1, -2.2);
    scene.add(rimLight);

    const screenBounceLight = new THREE.PointLight(0xd99cff, 0, 2.2, 2);
    screenBounceLight.position.set(0, 0.45, 0.45);
    scene.add(screenBounceLight);

    // Subtle obsidian stage disc + grounded contact shadow
    const shadowTex = track(createContactShadowTexture());
    const shadowPlane = new THREE.Mesh(
      track(new THREE.PlaneGeometry(1.7, 1.7)),
      track(
        new THREE.MeshBasicMaterial({
          map: shadowTex,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
        })
      )
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.004;
    rigGroup.add(shadowPlane);

    const stageRing = new THREE.Mesh(
      track(new THREE.RingGeometry(0.58, 0.605, 64)),
      track(
        new THREE.MeshBasicMaterial({
          color: 0xf5d08a,
          transparent: true,
          opacity: 0.22,
          side: THREE.DoubleSide,
        })
      )
    );
    stageRing.rotation.x = -Math.PI / 2;
    stageRing.position.y = 0.006;
    rigGroup.add(stageRing);

    // Procedural Textures & Materials (Golden-Brown & White Bicolor Fur + Tailored Suit)
    const furTex = track(createFurTexture());
    const furBumpTex = track(createFurBumpTexture());
    const suitWeaveTex = track(createSuitWeaveTexture());
    const maxAniso = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    furTex.anisotropy = maxAniso;
    suitWeaveTex.anisotropy = maxAniso;
    const lapelLogoTex = track(createNyloraLapelTexture());
    const irisTex = track(createIrisTexture());
    const phoneScreenTex = track(createDeviceScreenTexture('phone'));
    const laptopScreenTex = track(createDeviceScreenTexture('laptop'));

    const coatMat = track(
      new THREE.MeshPhysicalMaterial({
        map: furTex,
        bumpMap: furBumpTex,
        bumpScale: 0.016,
        color: 0xffffff,
        roughness: 0.8,
        metalness: 0,
        sheen: 0.88,
        sheenColor: new THREE.Color(0xffe6bd),
        sheenRoughness: 0.52,
      })
    );

    // Crisp pure white feline chest, cheeks, muzzle, socks, and tail tip
    const creamFurMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xfbf8f3,
        roughness: 0.84,
        metalness: 0,
        sheen: 0.72,
        sheenColor: new THREE.Color(0xffffff),
        sheenRoughness: 0.62,
      })
    );

    const tailStripeMat = track(
      new THREE.MeshPhysicalMaterial({
        map: furTex,
        color: 0xb77b43,
        roughness: 0.84,
        sheen: 0.62,
        sheenColor: new THREE.Color(0xffdfa8),
      })
    );

    // Tailored dark luxury suit fabrics (DoubleSide + weave texture so 360° back/collar interiors stay solid & sharp)
    const suitWoolMat = track(
      new THREE.MeshPhysicalMaterial({
        map: suitWeaveTex,
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.12,
        sheen: 0.48,
        sheenColor: new THREE.Color(0x5b4a7d),
        sheenRoughness: 0.48,
        side: THREE.DoubleSide,
      })
    );

    const lapelSatinMat = track(
      new THREE.MeshStandardMaterial({
        color: 0x20222f,
        roughness: 0.3,
        metalness: 0.24,
        side: THREE.DoubleSide,
      })
    );

    const shirtMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf6f7fb,
        roughness: 0.52,
        metalness: 0.02,
        side: THREE.DoubleSide,
      })
    );

    const tieMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0x801c3f,
        roughness: 0.28,
        metalness: 0.14,
        clearcoat: 0.4,
        side: THREE.DoubleSide,
      })
    );

    const pinkSkinMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xe698a7,
        roughness: 0.45,
        clearcoat: 0.25,
        side: THREE.DoubleSide,
      })
    );

    const irisMat = track(
      new THREE.MeshPhysicalMaterial({
        map: irisTex,
        roughness: 0.14,
        metalness: 0.05,
        clearcoat: 1,
        clearcoatRoughness: 0.04,
      })
    );

    const corneaMat = track(
      new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.04,
        metalness: 0,
        transparent: true,
        opacity: 0.18,
        clearcoat: 1,
      })
    );

    const goldMat = track(
      new THREE.MeshStandardMaterial({
        color: 0xf5d08a,
        roughness: 0.22,
        metalness: 0.9,
      })
    );

    const lapelLogoMat = track(
      new THREE.MeshStandardMaterial({
        map: lapelLogoTex,
        roughness: 0.24,
        metalness: 0.45,
      })
    );

    const whiskerMat = track(
      new THREE.MeshBasicMaterial({
        color: 0xfbf8f3,
        transparent: true,
        opacity: 0.78,
      })
    );

    // ===== COMPOSITE PHOTOREALISTIC CAT IN TAILORED SUIT =====
    const catRoot = new THREE.Group();
    rigGroup.add(catRoot);

    // Golden-brown torso core
    const torsoPoints = [
      new THREE.Vector2(0.01, -0.02),
      new THREE.Vector2(0.235, 0.04),
      new THREE.Vector2(0.275, 0.16),
      new THREE.Vector2(0.245, 0.30),
      new THREE.Vector2(0.195, 0.44),
      new THREE.Vector2(0.155, 0.54),
      new THREE.Vector2(0.01, 0.58),
    ];
    const torsoGeo = track(new THREE.LatheGeometry(torsoPoints, 28));
    const torsoMesh = new THREE.Mesh(torsoGeo, coatMat);
    torsoMesh.position.set(0, 0.06, -0.04);
    torsoMesh.scale.set(0.95, 1.0, 1.12);
    torsoMesh.castShadow = !isSoftwareGl;
    torsoMesh.receiveShadow = true;
    catRoot.add(torsoMesh);

    // Crisp white chest fur bib under collar
    const chestGeo = track(new THREE.SphereGeometry(0.145, 22, 18));
    const chestMesh = new THREE.Mesh(chestGeo, creamFurMat);
    chestMesh.position.set(0, 0.46, 0.135);
    chestMesh.scale.set(0.88, 1.05, 0.72);
    catRoot.add(chestMesh);

    // Tailored open-front suit jacket shell wrapping back, sides & shoulders seamlessly
    const jacketPoints = [
      new THREE.Vector2(0.252, 0.06),
      new THREE.Vector2(0.292, 0.16),
      new THREE.Vector2(0.264, 0.30),
      new THREE.Vector2(0.214, 0.44),
      new THREE.Vector2(0.172, 0.54),
      new THREE.Vector2(0.115, 0.565),
    ];
    const jacketGeo = track(new THREE.LatheGeometry(jacketPoints, 32, 0.38, Math.PI * 2 - 0.76));
    const jacketMesh = new THREE.Mesh(jacketGeo, suitWoolMat);
    jacketMesh.position.set(0, 0.06, -0.042);
    jacketMesh.scale.set(0.98, 1.0, 1.13);
    jacketMesh.castShadow = !isSoftwareGl;
    jacketMesh.receiveShadow = true;
    catRoot.add(jacketMesh);

    // Full-360° back suit collar rim & center back seam/vent detail
    const backCollar = new THREE.Mesh(
      track(new THREE.TorusGeometry(0.145, 0.022, 10, 26, Math.PI * 1.25)),
      lapelSatinMat
    );
    backCollar.position.set(0, 0.59, -0.01);
    backCollar.rotation.set(Math.PI / 2, 0, Math.PI * 0.88);
    catRoot.add(backCollar);

    const backSeam = new THREE.Mesh(track(new THREE.BoxGeometry(0.016, 0.34, 0.02)), lapelSatinMat);
    backSeam.position.set(0, 0.34, -0.29);
    backSeam.rotation.x = -0.18;
    catRoot.add(backSeam);

    const backLapelPin = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 16)), goldMat);
    backLapelPin.position.set(0, 0.49, -0.235);
    backLapelPin.rotation.x = Math.PI * 0.38;
    catRoot.add(backLapelPin);

    // White dress shirt V-front + folded collar points
    const shirtFront = new THREE.Mesh(track(new THREE.BoxGeometry(0.14, 0.28, 0.045)), shirtMat);
    shirtFront.position.set(0, 0.41, 0.19);
    shirtFront.rotation.x = 0.22;
    catRoot.add(shirtFront);

    for (const side of [-1, 1] as const) {
      const collarTab = new THREE.Mesh(track(new THREE.BoxGeometry(0.075, 0.055, 0.03)), shirtMat);
      collarTab.position.set(side * 0.045, 0.555, 0.175);
      collarTab.rotation.set(0.25, side * -0.25, side * 0.42);
      catRoot.add(collarTab);
    }

    // Silk necktie + knot
    const tieKnot = new THREE.Mesh(track(new THREE.ConeGeometry(0.028, 0.045, 6)), tieMat);
    tieKnot.position.set(0, 0.535, 0.205);
    tieKnot.rotation.x = Math.PI;
    catRoot.add(tieKnot);

    const tieBlade = new THREE.Mesh(track(new THREE.BoxGeometry(0.036, 0.21, 0.016)), tieMat);
    tieBlade.position.set(0, 0.42, 0.215);
    tieBlade.rotation.x = 0.2;
    catRoot.add(tieBlade);

    // Tailored Satin Suit Lapels + Brass Suit Button
    for (const side of [-1, 1] as const) {
      const lapel = new THREE.Mesh(track(new THREE.BoxGeometry(0.056, 0.26, 0.022)), lapelSatinMat);
      lapel.position.set(side * 0.092, 0.43, 0.195);
      lapel.rotation.set(0.22, side * 0.34, side * -0.24);
      lapel.castShadow = !isSoftwareGl;
      catRoot.add(lapel);
    }

    const suitButton = new THREE.Mesh(track(new THREE.CylinderGeometry(0.018, 0.018, 0.01, 16)), goldMat);
    suitButton.position.set(0, 0.27, 0.255);
    suitButton.rotation.x = Math.PI * 0.46;
    catRoot.add(suitButton);

    // Signature Nylora Gold/Obsidian Lapel Logo Badge + Pocket Square
    const lapelBadgeGroup = new THREE.Group();
    lapelBadgeGroup.position.set(-0.105, 0.47, 0.212);
    lapelBadgeGroup.rotation.set(0.2, -0.34, 0.2);
    const badgeRim = new THREE.Mesh(track(new THREE.CylinderGeometry(0.028, 0.028, 0.008, 22)), goldMat);
    badgeRim.rotation.x = Math.PI / 2;
    const badgeFace = new THREE.Mesh(track(new THREE.CircleGeometry(0.024, 22)), lapelLogoMat);
    badgeFace.position.z = 0.005;
    lapelBadgeGroup.add(badgeRim, badgeFace);
    catRoot.add(lapelBadgeGroup);

    const pocketSquare = new THREE.Mesh(track(new THREE.BoxGeometry(0.048, 0.03, 0.012)), goldMat);
    pocketSquare.position.set(0.12, 0.385, 0.215);
    pocketSquare.rotation.set(0.2, 0.38, -0.15);
    catRoot.add(pocketSquare);

    // Folded Hind Legs & White Paws (seated on stage, detailed from side & back)
    const buildHindLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      const thigh = new THREE.Mesh(track(new THREE.SphereGeometry(0.155, 20, 16)), coatMat);
      thigh.scale.set(0.74, 1.05, 1.24);
      thigh.position.set(side * 0.19, 0.17, -0.05);
      thigh.rotation.x = -0.2;
      thigh.castShadow = !isSoftwareGl;
      leg.add(thigh);

      const paw = new THREE.Mesh(track(new THREE.SphereGeometry(0.068, 16, 14)), creamFurMat);
      paw.scale.set(0.88, 0.56, 1.35);
      paw.position.set(side * 0.18, 0.038, 0.11);
      paw.castShadow = !isSoftwareGl;
      leg.add(paw);
      return leg;
    };
    catRoot.add(buildHindLeg(-1));
    catRoot.add(buildHindLeg(1));

    // Multi-segment Articulated Tail (golden-brown tabby + white tip)
    const tailPivots: THREE.Group[] = [];
    let parentTail: THREE.Object3D = catRoot;
    const tailBasePos = new THREE.Vector3(0, 0.12, -0.27);
    const tailGeo = track(new THREE.CapsuleGeometry(0.044, 0.12, 8, 14));
    for (let i = 0; i < 5; i++) {
      const pivot = new THREE.Group();
      if (i === 0) {
        pivot.position.copy(tailBasePos);
        pivot.rotation.set(-0.8, 0.15, 0);
      } else {
        pivot.position.set(0, 0.14, 0);
        pivot.rotation.set(0.32, 0.34, 0);
      }
      const segMat = i === 4 ? creamFurMat : i % 2 === 1 ? tailStripeMat : coatMat;
      const segMesh = new THREE.Mesh(tailGeo, segMat);
      const taper = 1 - i * 0.11;
      segMesh.scale.set(taper, 1, taper);
      segMesh.position.set(0, 0.07, 0);
      segMesh.castShadow = !isSoftwareGl;
      pivot.add(segMesh);
      parentTail.add(pivot);
      tailPivots.push(pivot);
      parentTail = pivot;
    }

    // Articulated Head Pivot
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.72, 0.08);
    catRoot.add(headPivot);

    // Cranium & cheeks
    const headMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.225, 28, 22)), coatMat);
    headMesh.scale.set(1.06, 0.94, 0.98);
    headMesh.castShadow = !isSoftwareGl;
    headPivot.add(headMesh);

    const cheekGeo = track(new THREE.SphereGeometry(0.095, 16, 14));
    const cheekL = new THREE.Mesh(cheekGeo, creamFurMat);
    cheekL.position.set(-0.125, -0.055, 0.105);
    cheekL.scale.set(1.1, 0.85, 0.9);
    const cheekR = cheekL.clone();
    cheekR.position.x = 0.125;
    headPivot.add(cheekL, cheekR);

    // Whisker muzzle pads & chin
    const muzzleGeo = track(new THREE.SphereGeometry(0.058, 16, 14));
    const muzzleL = new THREE.Mesh(muzzleGeo, creamFurMat);
    muzzleL.position.set(-0.044, -0.058, 0.195);
    muzzleL.scale.set(1.05, 0.82, 0.9);
    const muzzleR = muzzleL.clone();
    muzzleR.position.x = 0.044;
    headPivot.add(muzzleL, muzzleR);

    const chinPivot = new THREE.Group();
    chinPivot.position.set(0, -0.098, 0.16);
    const chinMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.045, 14, 12)), creamFurMat);
    chinMesh.scale.set(1.15, 0.65, 1.0);
    chinPivot.add(chinMesh);
    headPivot.add(chinPivot);

    // Sculpted pink nose
    const noseMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.025, 14, 12)), pinkSkinMat);
    noseMesh.position.set(0, -0.028, 0.232);
    noseMesh.scale.set(1.2, 0.8, 0.72);
    headPivot.add(noseMesh);

    // Articulated Outer + Pink Inner Ears
    const buildEar = (side: -1 | 1) => {
      const earPivot = new THREE.Group();
      earPivot.position.set(side * 0.145, 0.155, -0.01);
      earPivot.rotation.set(0.14, side * 0.18, -side * 0.34);

      const outerEar = new THREE.Mesh(track(new THREE.ConeGeometry(0.078, 0.165, 18)), coatMat);
      outerEar.scale.set(1, 1, 0.62);
      outerEar.position.set(0, 0.065, 0);
      outerEar.castShadow = !isSoftwareGl;

      const innerEar = new THREE.Mesh(track(new THREE.ConeGeometry(0.045, 0.115, 14)), pinkSkinMat);
      innerEar.scale.set(1, 1, 0.4);
      innerEar.position.set(0, 0.055, 0.022);

      earPivot.add(outerEar, innerEar);
      return earPivot;
    };
    const earL = buildEar(-1);
    const earR = buildEar(1);
    headPivot.add(earL, earR);

    // Photorealistic Eyes + Blinking Eyelids
    const eyelids: THREE.Mesh[] = [];
    const buildEye = (side: -1 | 1) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.092, 0.028, 0.184);
      eyeGroup.rotation.y = side * 0.18;

      const eyeball = new THREE.Mesh(track(new THREE.SphereGeometry(0.044, 20, 18)), irisMat);
      eyeball.rotation.y = -Math.PI / 2;
      eyeball.scale.set(1, 1, 0.92);
      eyeGroup.add(eyeball);

      const cornea = new THREE.Mesh(track(new THREE.SphereGeometry(0.0465, 20, 18)), corneaMat);
      eyeGroup.add(cornea);

      // Curved fur upper eyelid cap for realistic blinking & sleepy droop
      const lidGeo = track(new THREE.SphereGeometry(0.049, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56));
      const lid = new THREE.Mesh(lidGeo, coatMat);
      lid.rotation.x = -Math.PI * 0.48;
      eyeGroup.add(lid);
      eyelids.push(lid);

      return eyeGroup;
    };
    headPivot.add(buildEye(-1), buildEye(1));

    // Fine Curved Whiskers
    const whiskerGeo = track(new THREE.CylinderGeometry(0.0016, 0.0005, 0.18, 6));
    for (const side of [-1, 1] as const) {
      for (let w = 0; w < 3; w++) {
        const whisker = new THREE.Mesh(whiskerGeo, whiskerMat);
        whisker.position.set(side * 0.125, -0.052 + (w - 1) * 0.016, 0.195);
        whisker.rotation.z = side * (Math.PI / 2 + (w - 1) * 0.14);
        whisker.rotation.y = -side * 0.24;
        headPivot.add(whisker);
      }
    }

    // Articulated Front Shoulders & Tailored Suit Sleeves + White Shirt Cuffs
    const buildFrontArm = (side: -1 | 1) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.165, 0.47, 0.11);

      const suitSleeve = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.062, 0.20, 10, 16)), suitWoolMat);
      suitSleeve.position.set(0, -0.13, 0.025);
      suitSleeve.castShadow = !isSoftwareGl;
      shoulderPivot.add(suitSleeve);

      const shirtCuff = new THREE.Mesh(track(new THREE.CylinderGeometry(0.056, 0.058, 0.032, 16)), shirtMat);
      shirtCuff.position.set(0, -0.255, 0.045);
      shoulderPivot.add(shirtCuff);

      const cuffLink = new THREE.Mesh(track(new THREE.SphereGeometry(0.011, 10, 10)), goldMat);
      cuffLink.position.set(side * 0.055, -0.255, 0.05);
      shoulderPivot.add(cuffLink);

      const pawMesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.056, 16, 14)), creamFurMat);
      pawMesh.position.set(0, -0.32, 0.072);
      pawMesh.scale.set(0.95, 0.65, 1.25);
      pawMesh.castShadow = !isSoftwareGl;
      shoulderPivot.add(pawMesh);

      return shoulderPivot;
    };
    const armL = buildFrontArm(-1);
    const armR = buildFrontArm(1);
    catRoot.add(armL, armR);

    // ===== 3D SMARTPHONE PROP (held when User is Typing) =====
    const phoneGroup = new THREE.Group();
    phoneGroup.position.set(0, 0.46, 0.40);
    phoneGroup.rotation.set(-0.34, 0, 0);
    phoneGroup.scale.setScalar(0.001);
    catRoot.add(phoneGroup);

    const phoneBody = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.16, 0.27, 0.016)),
      track(new THREE.MeshStandardMaterial({ color: 0x161620, metalness: 0.78, roughness: 0.25 }))
    );
    phoneGroup.add(phoneBody);

    const phoneDisplay = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.142, 0.245)),
      track(
        new THREE.MeshStandardMaterial({
          map: phoneScreenTex,
          emissiveMap: phoneScreenTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 1.05,
          roughness: 0.15,
        })
      )
    );
    phoneDisplay.position.z = -0.009;
    phoneDisplay.rotation.y = Math.PI; // Facing back toward the cat's eyes!
    phoneGroup.add(phoneDisplay);

    // Small glowing back glass highlight visible from front orbit too
    const phoneBackGlow = new THREE.Mesh(
      track(new THREE.CircleGeometry(0.022, 20)),
      goldMat
    );
    phoneBackGlow.position.set(0, 0.03, 0.009);
    phoneGroup.add(phoneBackGlow);

    // ===== 3D LAPTOP PROP (active when Message Sent / AI Generating) =====
    const laptopGroup = new THREE.Group();
    laptopGroup.position.set(0, 0.02, 0.36);
    laptopGroup.scale.setScalar(0.001);
    rigGroup.add(laptopGroup);

    const laptopBase = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.46, 0.018, 0.29)),
      track(new THREE.MeshStandardMaterial({ color: 0x20202b, metalness: 0.8, roughness: 0.28 }))
    );
    laptopBase.position.set(0, 0.01, 0);
    laptopBase.castShadow = !isSoftwareGl;
    laptopGroup.add(laptopBase);

    const keyboardBed = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.39, 0.16)),
      track(new THREE.MeshStandardMaterial({ color: 0x0c0c12, emissive: 0x6b21a8, emissiveIntensity: 0.35 }))
    );
    keyboardBed.rotation.x = -Math.PI / 2;
    keyboardBed.position.set(0, 0.021, -0.02);
    laptopGroup.add(keyboardBed);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.018, 0.135);
    lidPivot.rotation.x = 0.26;
    laptopGroup.add(lidPivot);

    const laptopLid = new THREE.Mesh(
      track(new THREE.BoxGeometry(0.46, 0.28, 0.014)),
      track(new THREE.MeshStandardMaterial({ color: 0x1b1b26, metalness: 0.82, roughness: 0.24 }))
    );
    laptopLid.position.set(0, 0.14, 0);
    lidPivot.add(laptopLid);

    const laptopDisplay = new THREE.Mesh(
      track(new THREE.PlaneGeometry(0.42, 0.24)),
      track(
        new THREE.MeshStandardMaterial({
          map: laptopScreenTex,
          emissiveMap: laptopScreenTex,
          emissive: new THREE.Color(0xffffff),
          emissiveIntensity: 1.15,
          roughness: 0.12,
        })
      )
    );
    laptopDisplay.position.set(0, 0.14, -0.008);
    laptopDisplay.rotation.y = Math.PI;
    lidPivot.add(laptopDisplay);

    const laptopBackLogo = new THREE.Mesh(track(new THREE.RingGeometry(0.026, 0.036, 28)), goldMat);
    laptopBackLogo.position.set(0, 0.14, 0.009);
    lidPivot.add(laptopBackLogo);

    // ===== SMOOTH KINEMATICS & RENDER LOOP =====
    let disposed = false;
    let rafId = 0;
    let timerId = 0;
    let syncHandle: WebGLSync | null = null;
    const rawGl = isSoftwareGl ? (renderer.getContext() as WebGL2RenderingContext) : null;

    let phoneWeight = 0;
    let laptopWeight = 0;
    let sleepyWeight = 0;
    let typingExcitedHop = 0;
    let nextBlinkAt = 2.4;
    let blinkAmount = 0;

    const clock = new THREE.Clock();

    const animateFrame = () => {
      if (disposed) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      const mode = liveStateRef.current.state;

      const targetPhone = mode === 'typing' ? 1 : 0;
      const targetLaptop = mode === 'generating' ? 1 : 0;
      const targetSleepy = mode === 'sleepy' ? 1 : 0;

      const lerpRate = 1 - Math.exp(-8.5 * dt);
      phoneWeight += (targetPhone - phoneWeight) * lerpRate;
      laptopWeight += (targetLaptop - laptopWeight) * lerpRate;
      sleepyWeight += (targetSleepy - sleepyWeight) * (1 - Math.exp(-4.5 * dt));

      // Happy hop when user actively begins typing
      if (mode === 'typing') {
        const sinceType = (performance.now() - liveStateRef.current.lastTypingChange) / 1000;
        const hopEnv = sinceType < 1.1 ? Math.sin(sinceType * Math.PI * 3) * Math.exp(-sinceType * 2.4) : 0;
        typingExcitedHop = Math.max(0, hopEnv) * 0.095 + Math.abs(Math.sin(t * 5.8)) * 0.014;
      } else {
        typingExcitedHop += (0 - typingExcitedHop) * lerpRate;
      }

      // Natural blinking
      if (t > nextBlinkAt) {
        nextBlinkAt = t + (mode === 'sleepy' ? 1.8 + Math.random() * 1.4 : 2.6 + Math.random() * 3.0);
        blinkAmount = 1;
      }
      blinkAmount = Math.max(0, blinkAmount - dt * 5.2);
      const eyeClosure = Math.min(1, sleepyWeight * 0.72 + blinkAmount * (1 - sleepyWeight * 0.5));
      for (const lid of eyelids) {
        // -Math.PI * 0.48 = open, -Math.PI * 0.04 = closed
        lid.rotation.x = THREE.MathUtils.lerp(-Math.PI * 0.48, -Math.PI * 0.02, eyeClosure);
      }

      // Breathing, Typing Hop & Tap-to-High-Five Jump + Raised Paw Animation
      const sinceHighFive = (performance.now() - liveStateRef.current.highFiveAt) / 1000;
      const hiDuration = 1.45;
      const hiProgress = sinceHighFive >= 0 && sinceHighFive < hiDuration ? sinceHighFive / hiDuration : -1;
      let hiJumpY = 0;
      let hiWeight = 0;
      if (hiProgress >= 0) {
        // Smooth jump arc up, brief apex hang for high-five contact, then settle smoothly back to seated idle
        hiJumpY = Math.sin(Math.min(1, hiProgress * 1.15) * Math.PI) * 0.24;
        if (hiProgress < 0.26) {
          hiWeight = THREE.MathUtils.smoothstep(hiProgress, 0, 0.26);
        } else if (hiProgress < 0.66) {
          hiWeight = 1;
        } else {
          hiWeight = 1 - THREE.MathUtils.smoothstep(hiProgress, 0.66, 1);
        }
      }

      const breathSpeed = mode === 'sleepy' ? 1.35 : mode === 'generating' ? 3.2 : 2.0;
      const breathAmp = mode === 'sleepy' ? 0.022 : 0.014;
      const breath = Math.sin(t * breathSpeed);
      catRoot.position.y = typingExcitedHop + hiJumpY;
      torsoMesh.scale.set(0.95 + breath * breathAmp, 1.0 - breath * breathAmp * 0.4 + hiJumpY * 0.14, 1.12 + breath * breathAmp);

      // Gentle gold floor halo pulse on high-five
      (stageRing.material as THREE.MeshBasicMaterial).opacity = 0.22 + hiWeight * 0.5;
      stageRing.scale.setScalar(1 + hiWeight * 0.14);

      // Head posture per state + cheerful tilt during High-Five
      let targetHeadRx = 0.04 + breath * 0.025;
      let targetHeadRy = Math.sin(t * 0.65) * 0.08;
      let targetHeadRz = Math.sin(t * 0.45) * 0.04;

      if (hiWeight > 0.02) {
        targetHeadRx = -0.14 * hiWeight;
        targetHeadRy = 0.12 * hiWeight;
        targetHeadRz = -0.18 * hiWeight;
      } else if (mode === 'typing') {
        targetHeadRx = 0.22 + Math.sin(t * 5.2) * 0.04;
        targetHeadRy = Math.sin(t * 2.1) * 0.1;
        targetHeadRz = 0.06 * Math.sin(t * 3.0);
      } else if (mode === 'generating') {
        targetHeadRx = 0.28 + Math.sin(t * 9.0) * 0.025;
        targetHeadRy = Math.sin(t * 4.5) * 0.14;
        targetHeadRz = Math.sin(t * 3.5) * 0.05;
      } else if (mode === 'sleepy') {
        targetHeadRx = 0.30 + Math.sin(t * 0.85) * 0.06;
        targetHeadRy = Math.sin(t * 0.35) * 0.05;
        targetHeadRz = 0.14;
        // Occasional sleepy yawn on chin
        const yawnWave = Math.max(0, Math.sin(t * 0.72) - 0.82) * 5.5;
        chinPivot.rotation.x = yawnWave * 0.38;
      } else {
        chinPivot.rotation.x += (0 - chinPivot.rotation.x) * lerpRate;
      }

      headPivot.rotation.x += (targetHeadRx - headPivot.rotation.x) * lerpRate;
      headPivot.rotation.y += (targetHeadRy - headPivot.rotation.y) * lerpRate;
      headPivot.rotation.z += (targetHeadRz - headPivot.rotation.z) * lerpRate;

      // Expressive ears (perk up on typing & high-five, droop slightly when sleepy)
      const earBaseZ = -0.34 - sleepyWeight * 0.14 + (mode === 'typing' || hiWeight > 0.1 ? 0.11 : 0);
      const earTwitch = Math.max(0, Math.sin(t * 2.3) - 0.92) * 1.4;
      earL.rotation.z = -earBaseZ + earTwitch;
      earR.rotation.z = earBaseZ - hiWeight * 0.1;

      // Arms & paws kinematics across idle / phone / laptop / high-five
      const idleArmRx = -0.14 + breath * 0.02;
      const phoneArmRx = -0.78;
      const phoneTap = Math.sin(t * 11.5) * 0.14 * phoneWeight;
      const laptopTapL = Math.sin(t * 16.0) * 0.16 * laptopWeight;
      const laptopTapR = Math.sin(t * 16.0 + Math.PI) * 0.16 * laptopWeight;
      const hiArmWave = hiWeight > 0.2 ? Math.sin(t * 14) * 0.1 * hiWeight : 0;

      armL.rotation.x = THREE.MathUtils.lerp(
        idleArmRx * (1 - Math.max(phoneWeight, laptopWeight)) +
          phoneArmRx * phoneWeight +
          (-0.82 + laptopTapL) * laptopWeight,
        -0.42,
        hiWeight * 0.65
      );
      armR.rotation.x = THREE.MathUtils.lerp(
        idleArmRx * (1 - Math.max(phoneWeight, laptopWeight)) +
          (phoneArmRx + phoneTap) * phoneWeight +
          (-0.82 + laptopTapR) * laptopWeight,
        -2.38 + hiArmWave, // Raised high right paw giving the user a high five!
        hiWeight
      );

      armL.rotation.z =
        THREE.MathUtils.lerp(0.06, -0.22, phoneWeight) * (1 - laptopWeight) + 0.05 * laptopWeight + hiWeight * 0.16;
      armR.rotation.z = THREE.MathUtils.lerp(
        THREE.MathUtils.lerp(-0.06, 0.22, phoneWeight) * (1 - laptopWeight) - 0.05 * laptopWeight,
        -0.42 + hiArmWave * 0.5,
        hiWeight
      );

      // Props scale/position & soft glow bounce
      const pScale = Math.max(0.0001, phoneWeight);
      phoneGroup.scale.setScalar(pScale);
      phoneGroup.visible = phoneWeight > 0.015;
      phoneGroup.position.y = 0.44 + typingExcitedHop * 0.4 + Math.sin(t * 4.5) * 0.008;

      const lScale = Math.max(0.0001, laptopWeight);
      laptopGroup.scale.setScalar(lScale);
      laptopGroup.visible = laptopWeight > 0.015;
      laptopGroup.position.y = (1 - laptopWeight) * -0.06 + 0.015;

      screenBounceLight.intensity = phoneWeight * 0.9 + laptopWeight * (1.35 + Math.sin(t * 8.0) * 0.25);

      // Tail gentle feline curve wave (slower in sleepy, playful in typing/generating)
      const tailFreq = mode === 'sleepy' ? 0.9 : mode === 'typing' ? 2.8 : 1.7;
      tailPivots.forEach((piv, idx) => {
        const wave = Math.sin(t * tailFreq - idx * 0.65) * (mode === 'sleepy' ? 0.06 : 0.14);
        piv.rotation.z = wave + idx * 0.06;
      });

      // Smooth 360° turntable rotation with spring/inertia damping
      if (!dragState.dragging) {
        dragState.targetY += dragState.velY;
        dragState.targetX = Math.max(-0.42, Math.min(0.55, dragState.targetX + dragState.velX));
        dragState.velY *= Math.pow(0.88, dt * 60);
        dragState.velX *= Math.pow(0.86, dt * 60);
        if (Math.abs(dragState.velY) < 0.0005) dragState.velY = 0;
        if (Math.abs(dragState.velX) < 0.0005) dragState.velX = 0;
      }
      const rotLerp = isSoftwareGl ? 0.55 : 1 - Math.exp(-14 * dt);
      dragState.curY += (dragState.targetY - dragState.curY) * rotLerp;
      dragState.curX += (dragState.targetX - dragState.curX) * rotLerp;
      rigGroup.rotation.y = dragState.curY;
      rigGroup.rotation.x = dragState.curX;

      renderer.render(scene, camera);

      if (isSoftwareGl && rawGl) {
        if (syncHandle && rawGl.isSync(syncHandle)) {
          rawGl.deleteSync(syncHandle);
        }
        syncHandle = rawGl.fenceSync(rawGl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        rawGl.flush();
        timerId = window.setTimeout(animateFrame, 80);
      } else {
        rafId = window.requestAnimationFrame(animateFrame);
      }
    };

    if (isSoftwareGl) {
      timerId = window.setTimeout(animateFrame, 80);
    } else {
      rafId = window.requestAnimationFrame(animateFrame);
    }

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const nw = Math.max(entry.contentRect.width, 200);
        const nh = Math.max(entry.contentRect.height, 120);
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh, false);
      }
    });
    resizeObserver.observe(container);

    // Self-contained pointer & touch 360° drag + Tap-to-High-Five handlers directly on canvas
    const triggerHighFive = () => {
      liveStateRef.current.highFiveAt = performance.now();
      setHighFiveLabel(true);
      window.setTimeout(() => setHighFiveLabel(false), 1450);
    };

    const onPointerDown = (e: PointerEvent) => {
      e.stopPropagation();
      e.preventDefault();
      dragState.dragging = true;
      dragState.pointerId = e.pointerId;
      dragState.downX = e.clientX;
      dragState.downY = e.clientY;
      dragState.downTime = performance.now();
      dragState.movedDist = 0;
      dragState.lastX = e.clientX;
      dragState.lastY = e.clientY;
      dragState.velY = 0;
      dragState.velX = 0;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure on synthetic events
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!dragState.dragging || (dragState.pointerId !== -1 && e.pointerId !== dragState.pointerId)) return;
      e.stopPropagation();
      e.preventDefault();
      const dx = e.clientX - dragState.lastX;
      const dy = e.clientY - dragState.lastY;
      dragState.movedDist += Math.hypot(dx, dy);
      dragState.lastX = e.clientX;
      dragState.lastY = e.clientY;
      const deltaY = dx * 0.015;
      const deltaX = dy * 0.009;
      dragState.targetY += deltaY;
      dragState.targetX = Math.max(-0.42, Math.min(0.55, dragState.targetX + deltaX));
      dragState.velY = deltaY * 0.68;
      dragState.velX = deltaX * 0.45;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (!dragState.dragging) return;
      e.stopPropagation();
      const wasTap = dragState.movedDist <= 10 && performance.now() - dragState.downTime <= 340;
      dragState.dragging = false;
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      dragState.pointerId = -1;
      if (wasTap) {
        triggerHighFive();
      }
    };

    const onTouchStop = (e: TouchEvent) => {
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
    };

    canvas.addEventListener('pointerdown', onPointerDown, { passive: false });
    canvas.addEventListener('pointermove', onPointerMove, { passive: false });
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('pointercancel', onPointerUp);
    canvas.addEventListener('touchstart', onTouchStop, { passive: false });
    canvas.addEventListener('touchmove', onTouchStop, { passive: false });

    return () => {
      disposed = true;
      resizeObserver.disconnect();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('pointercancel', onPointerUp);
      canvas.removeEventListener('touchstart', onTouchStop);
      canvas.removeEventListener('touchmove', onTouchStop);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      if (syncHandle && rawGl && rawGl.isSync(syncHandle)) {
        rawGl.deleteSync(syncHandle);
      }
      for (const item of disposables) {
        item.dispose();
      }
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  const badgeLabel = highFiveLabel
    ? 'High Five!'
    : derivedState === 'generating'
    ? 'Processing on Laptop'
    : derivedState === 'typing'
    ? 'Reading & Texting'
    : derivedState === 'sleepy'
    ? lowPowerReason === 'battery'
      ? 'Sleepy · Low Battery'
      : 'Sleepy · Low Data'
    : '360° Companion · Resting';

  return (
    <div
      ref={wrapperRef}
      onPointerDownCapture={(e) => e.stopPropagation()}
      onPointerMoveCapture={(e) => e.stopPropagation()}
      onTouchStartCapture={(e) => e.stopPropagation()}
      onTouchMoveCapture={(e) => e.stopPropagation()}
      onDragStart={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      style={{ touchAction: 'none', backgroundColor: '#000000' }}
      className="relative w-full h-[20dvh] min-h-[148px] max-h-[192px] shrink-0 border-b border-white/[0.08] overflow-hidden select-none bg-[#000000]"
    >
      {/* Dedicated WebGL Mount Layer (Pure #000000, No backdrop-filter over WebGL) */}
      <div
        ref={mountRef}
        style={{ touchAction: 'none' }}
        className="w-full h-full cursor-grab active:cursor-grabbing bg-[#000000]"
      />

      {/* Subtle corner HUD without frosted blur over WebGL */}
      <div className="pointer-events-none absolute top-2.5 left-4 right-4 flex items-center justify-between gap-2">
        <span className="px-2.5 py-1 rounded-full bg-[#09080d] border border-white/10 text-[10px] font-semibold text-[#F5D08A] tracking-wide">
          {badgeLabel}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-[#09080d] border border-white/[0.08] text-[10px] text-[#8E8E9B]">
          Drag 360° · Tap to High-Five
        </span>
      </div>
    </div>
  );
};
