import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { CoastalAudio } from './audio';
import {
  CableNodeMarkerRig,
  createBarrierWall,
  createCableNodeMarker,
  createCoastalHouse,
  createExplorerCharacter,
  createGenerator,
  createPierBollard,
  createStreetLamp,
  ExplorerRig,
  GeneratorRig,
  StreetLampRig,
} from './models';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import { AabbCollider, GamePhase, GameSnapshot, MoveInput, RouteNodeStatus } from './types';

export interface EngineCallbacks {
  onSnapshot: (snapshot: GameSnapshot) => void;
  onNodeDiscovered: (node: { seq: number; id: string; label: string }) => void;
  onGeneratorActivated: () => void;
}

interface InternalRouteNode {
  seq: number;
  id: string;
  label: string;
  pos: THREE.Vector3;
  discovered: boolean;
  marker: CableNodeMarkerRig;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();

const PLAYER_RADIUS = 0.42;
const MOVE_SPEED = 4.4;
const GENERATOR_INTERACT_DIST = 3.2;
const NODE_DISCOVER_DIST = 3.4;

const STREET_BOUNDS = {
  minX: -5.8,
  maxX: 5.2,
  minZ: -20.0,
  maxZ: 15.8,
};

const GENERATOR_POS = new THREE.Vector3(-1.55, 0, -14.2);
const STREETLAMP_POS = new THREE.Vector3(2.55, 0, -15.9);
const BARRIER_CENTER = new THREE.Vector3(-2.1, 0, -2.2);

function detectSoftwareGl(): boolean {
  const probeCanvas = document.createElement('canvas');
  const gl = probeCanvas.getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
}

function createLanternCableMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLanternPos: { value: new THREE.Vector3(0, 1, 10) },
      uRevealRadius: { value: 5.8 },
      uTime: { value: 0 },
      uPowerProgress: { value: 0 },
      uPowerActive: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uLanternPos;
      uniform float uRevealRadius;
      uniform float uTime;
      uniform float uPowerProgress;
      uniform float uPowerActive;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        float dist = distance(vWorldPos, uLanternPos);
        float reveal = 1.0 - smoothstep(uRevealRadius * 0.25, uRevealRadius, dist);

        float shimmer = 0.72 + 0.28 * sin(vUv.x * 36.0 - uTime * 3.4);
        vec3 baseDark = vec3(0.05, 0.09, 0.12);
        vec3 lanternAmber = vec3(0.96, 0.62, 0.08);
        vec3 lanternCore = vec3(1.0, 0.87, 0.48);

        vec3 unpoweredColor = mix(baseDark, mix(lanternAmber, lanternCore, 0.45 * shimmer), reveal);

        float distFromGen = 1.0 - vUv.x;
        float poweredMask = uPowerActive * (1.0 - smoothstep(uPowerProgress - 0.06, uPowerProgress + 0.02, distFromGen));
        float pulseHead = uPowerActive * exp(-pow((distFromGen - uPowerProgress) * 18.0, 2.0));
        vec3 poweredColor = mix(lanternAmber, lanternCore, 0.55 + 0.3 * sin(vUv.x * 24.0 - uTime * 5.0));

        vec3 finalColor = mix(unpoweredColor, poweredColor * 1.15, poweredMask);
        finalColor += lanternCore * pulseHead * 1.2;

        float alpha = max(0.28, max(reveal * 0.98, poweredMask * 1.0));
        gl_FragColor = vec4(finalColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: true,
  });
}

function createLampFeedCableMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLanternPos: { value: new THREE.Vector3(0, 1, 10) },
      uRevealRadius: { value: 5.8 },
      uTime: { value: 0 },
      uFeedProgress: { value: 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uLanternPos;
      uniform float uRevealRadius;
      uniform float uTime;
      uniform float uFeedProgress;

      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        float dist = distance(vWorldPos, uLanternPos);
        float reveal = 1.0 - smoothstep(uRevealRadius * 0.25, uRevealRadius, dist);
        float feedMask = 1.0 - smoothstep(uFeedProgress - 0.08, uFeedProgress + 0.02, vUv.x);

        vec3 darkCol = vec3(0.06, 0.1, 0.14);
        vec3 warmCol = vec3(1.0, 0.78, 0.32) * (0.95 + 0.15 * sin(uTime * 6.0));
        vec3 col = mix(darkCol, warmCol, max(reveal * 0.75, feedMask));
        gl_FragColor = vec4(col, max(0.42, max(reveal, feedMask)));
      }
    `,
    transparent: true,
  });
}

export class CoastalStreetEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTexturePack;
  private readonly audio = new CoastalAudio();
  private readonly clock = new THREE.Clock();

  private readonly explorer: ExplorerRig;
  private readonly generator: GeneratorRig;
  private readonly streetLamp: StreetLampRig;
  private readonly mainCableMat: THREE.ShaderMaterial;
  private readonly feedCableMat: THREE.ShaderMaterial;
  private readonly routeNodes: InternalRouteNode[] = [];
  private readonly colliders: AabbCollider[] = [];
  private readonly seaUniforms = { uTime: { value: 0 } };
  private readonly rainMotes: THREE.Points;

  private readonly keysPressed = new Set<string>();
  private touchMove: MoveInput = { x: 0, y: 0 };

  private phase: GamePhase = 'title';
  private playerPos = new THREE.Vector3(0.0, 0, 12.2);
  private playerYaw = 0;
  private walkCycle = 0;
  private footstepAccum = 0;

  private lanternFocused = false;
  private nearGenerator = false;
  private nearBarrier = false;
  private generatorStarted = false;
  private lampLit = false;
  private powerProgress = 0;
  private feedProgress = 0;
  private runId: string | null = null;
  private contextLost = false;
  private lastSnapshotKey = '';

  private frameId = 0;
  private disposed = false;

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.75),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || 390, container.clientHeight || 844);

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.touchAction = 'none';
    container.appendChild(canvas);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0c1e2c');
    this.scene.fog = new THREE.FogExp2('#0f2332', 0.032);

    const aspect = (container.clientWidth || 390) / (container.clientHeight || 844);
    this.camera = new THREE.PerspectiveCamera(aspect < 0.75 ? 58 : 48, aspect, 0.1, 180);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    this.textures = createProceduralTextures(this.renderer);
    this.mainCableMat = createLanternCableMaterial();
    this.feedCableMat = createLampFeedCableMaterial();

    this.setupLighting();
    this.buildSkyAndSea();
    this.buildStreetAndProps();

    this.explorer = createExplorerCharacter(this.textures);
    this.explorer.root.position.copy(this.playerPos);
    this.scene.add(this.explorer.root);

    this.generator = createGenerator(this.textures);
    this.generator.root.position.copy(GENERATOR_POS);
    this.scene.add(this.generator.root);
    this.colliders.push({
      minX: GENERATOR_POS.x - 1.05,
      maxX: GENERATOR_POS.x + 1.05,
      minZ: GENERATOR_POS.z - 0.85,
      maxZ: GENERATOR_POS.z + 0.85,
      label: 'generator',
    });

    this.streetLamp = createStreetLamp(this.textures);
    this.streetLamp.root.position.copy(STREETLAMP_POS);
    this.scene.add(this.streetLamp.root);
    this.colliders.push({
      minX: STREETLAMP_POS.x - 0.45,
      maxX: STREETLAMP_POS.x + 0.45,
      minZ: STREETLAMP_POS.z - 0.45,
      maxZ: STREETLAMP_POS.z + 0.45,
      label: 'lamp',
    });

    this.buildCableRoute();
    this.rainMotes = this.buildMistParticles();

    this.camera.position.set(1.6, 3.8, 17.6);
    _currentLookAt.set(-0.2, 1.3, 6.2);
    this.camera.lookAt(_currentLookAt);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitSnapshot(true);
    this.clock.start();
    this.tick();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight('#5c89a6', '#11202c', 0.92);
    hemi.position.set(0, 32, 0);
    this.scene.add(hemi);

    const moon = new THREE.DirectionalLight('#9bc4de', 0.72);
    moon.position.set(14, 24, 10);
    moon.castShadow = !this.isSoftwareGl;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.near = 2;
    moon.shadow.camera.far = 65;
    moon.shadow.camera.left = -18;
    moon.shadow.camera.right = 18;
    moon.shadow.camera.top = 24;
    moon.shadow.camera.bottom = -24;
    moon.shadow.bias = -0.0005;
    moon.shadow.normalBias = 0.03;
    this.scene.add(moon);

    const rim = new THREE.DirectionalLight('#4a7591', 0.42);
    rim.position.set(8, 8, -32);
    this.scene.add(rim);
  }

  private buildSkyAndSea(): void {
    const skyGeo = new THREE.SphereGeometry(120, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.textures.skyBackdrop,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const sky = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(sky);

    const seaGeo = new THREE.PlaneGeometry(180, 180, 32, 32);
    seaGeo.rotateX(-Math.PI / 2);
    const seaMat = new THREE.MeshStandardMaterial({
      color: '#0b2231',
      roughness: 0.18,
      metalness: 0.62,
    });
    seaMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.seaUniforms.uTime;
      shader.vertexShader = 'uniform float uTime;\n' + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        transformed.y += sin(position.x * 0.25 + uTime * 1.1) * 0.12
                       + cos(position.z * 0.32 + uTime * 0.85) * 0.1;
        `,
      );
    };
    const sea = new THREE.Mesh(seaGeo, seaMat);
    sea.position.set(32, -1.25, -18);
    this.scene.add(sea);

    const cliffMat = new THREE.MeshStandardMaterial({
      color: '#0f202c',
      roughness: 0.96,
      metalness: 0.0,
    });
    const hillSpecs: Array<[number, number, number, number, number]> = [
      [38, -52, 22, 11, 18],
      [58, -36, 18, 8.5, 22],
      [-26, -46, 26, 14, 24],
      [-10, -64, 34, 10, 18],
    ];
    for (const [x, z, rx, ry, rz] of hillSpecs) {
      const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 1), cliffMat);
      hill.scale.set(rx, ry, rz);
      hill.position.set(x, ry * 0.25 - 1.5, z);
      this.scene.add(hill);
    }
  }

  private buildStreetAndProps(): void {
    const streetGeo = new THREE.BoxGeometry(13.2, 1.35, 48);
    const streetMat = new THREE.MeshStandardMaterial({
      map: this.textures.cobbleMap,
      roughnessMap: this.textures.cobbleRoughness,
      bumpMap: this.textures.cobbleBump,
      bumpScale: 0.045,
      color: '#9db8c7',
      roughness: 0.78,
      metalness: 0.14,
    });
    const street = new THREE.Mesh(streetGeo, streetMat);
    street.position.set(-0.3, -0.675, -2.5);
    street.receiveShadow = true;
    this.scene.add(street);

    const backGround = new THREE.Mesh(
      new THREE.PlaneGeometry(52, 90),
      new THREE.MeshStandardMaterial({
        color: '#0b1822',
        roughness: 0.95,
        metalness: 0.02,
      }),
    );
    backGround.rotation.x = -Math.PI / 2;
    backGround.position.set(-31, -0.1, -6);
    this.scene.add(backGround);

    const curbMat = new THREE.MeshStandardMaterial({
      color: '#2b3e4c',
      roughness: 0.78,
      metalness: 0.08,
    });
    const eastCurb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.34, 48), curbMat);
    eastCurb.position.set(6.0, 0.17, -2.5);
    eastCurb.castShadow = true;
    eastCurb.receiveShadow = true;
    this.scene.add(eastCurb);

    const northCurb = new THREE.Mesh(new THREE.BoxGeometry(13.4, 0.34, 0.65), curbMat);
    northCurb.position.set(-0.3, 0.17, -26.2);
    northCurb.castShadow = true;
    northCurb.receiveShadow = true;
    this.scene.add(northCurb);

    for (let z = 14; z >= -24; z -= 6.2) {
      const bollard = createPierBollard();
      bollard.position.set(5.45, 0, z);
      this.scene.add(bollard);
    }

    const houseConfigs: Array<[number, number, number, number, number, string, boolean]> = [
      [-9.8, 12.2, 6.2, 7.6, 5.4, '#6d8391', false],
      [-10.2, 4.2, 6.8, 7.2, 6.6, '#5c7280', true],
      [-9.9, -4.0, 6.4, 8.2, 5.8, '#667d8a', false],
      [-10.4, -12.6, 6.6, 7.8, 6.2, '#5a6f7c', false],
      [-10.0, -21.2, 6.4, 6.8, 5.2, '#627683', true],
    ];
    for (const [x, z, w, d, h, tint, warmWin] of houseConfigs) {
      const house = createCoastalHouse(w, d, h, tint, this.textures, warmWin);
      house.position.set(x, 0, z);
      this.scene.add(house);
    }

    const barrier = createBarrierWall(7.5, 2.55, 1.05, this.textures);
    barrier.position.copy(BARRIER_CENTER);
    this.scene.add(barrier);
    this.colliders.push({
      minX: BARRIER_CENTER.x - 3.9,
      maxX: BARRIER_CENTER.x + 3.9,
      minZ: BARRIER_CENTER.z - 0.65,
      maxZ: BARRIER_CENTER.z + 0.65,
      label: 'barrier',
    });

    const woodMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodMap,
      color: '#5a4332',
      roughness: 0.86,
      metalness: 0.04,
    });
    const crate1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.82), woodMat);
    crate1.position.set(-5.15, 0.36, -0.95);
    crate1.rotation.y = 0.22;
    crate1.castShadow = true;
    crate1.receiveShadow = true;
    this.scene.add(crate1);

    const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.55, 0.68), woodMat);
    crate2.position.set(-4.35, 0.275, -1.05);
    crate2.rotation.y = -0.18;
    crate2.castShadow = true;
    this.scene.add(crate2);
  }

  private buildCableRoute(): void {
    const p1 = new THREE.Vector3(-0.35, 0.08, 7.6);
    const p2 = new THREE.Vector3(3.6, 0.08, -2.2);
    const p3 = new THREE.Vector3(-0.6, 0.08, -13.6);

    const mainCurve = new THREE.CatmullRomCurve3([
      p1,
      new THREE.Vector3(0.1, 0.08, 3.6),
      new THREE.Vector3(2.9, 0.08, 1.0),
      p2,
      new THREE.Vector3(3.2, 0.08, -6.4),
      new THREE.Vector3(0.8, 0.08, -10.8),
      p3,
      new THREE.Vector3(GENERATOR_POS.x + 0.62, 0.08, GENERATOR_POS.z + 0.25),
    ]);

    const mainTube = new THREE.TubeGeometry(mainCurve, 96, 0.085, 8, false);
    const mainMesh = new THREE.Mesh(mainTube, this.mainCableMat);
    this.scene.add(mainMesh);

    const feedCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(GENERATOR_POS.x + 0.68, 0.09, GENERATOR_POS.z - 0.15),
      new THREE.Vector3(0.6, 0.08, -15.3),
      new THREE.Vector3(STREETLAMP_POS.x, 0.08, STREETLAMP_POS.z),
    ]);
    const feedTube = new THREE.TubeGeometry(feedCurve, 28, 0.075, 8, false);
    const feedMesh = new THREE.Mesh(feedTube, this.feedCableMat);
    this.scene.add(feedMesh);

    const nodeDefs: Array<{ seq: number; id: string; label: string; pos: THREE.Vector3 }> = [
      { seq: 0, id: 'node_1_start', label: 'Başlangıç Bağlantısı', pos: p1 },
      { seq: 1, id: 'node_2_detour', label: 'Duvar Yanı Dönümü', pos: p2 },
      { seq: 2, id: 'node_3_generator', label: 'Jeneratör Girişi', pos: p3 },
    ];

    for (const def of nodeDefs) {
      const marker = createCableNodeMarker();
      marker.root.position.set(def.pos.x + (def.seq === 1 ? 0.55 : -0.55), 0, def.pos.z);
      this.scene.add(marker.root);

      this.routeNodes.push({
        seq: def.seq,
        id: def.id,
        label: def.label,
        pos: def.pos,
        discovered: false,
        marker,
      });
    }
  }

  private buildMistParticles(): THREE.Points {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = -6 + Math.random() * 16;
      positions[i * 3 + 1] = 0.5 + Math.random() * 5.2;
      positions[i * 3 + 2] = -24 + Math.random() * 42;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: '#a3c0d1',
      size: 0.09,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    this.scene.add(points);
    return points;
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.75 ? 58 : 48;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keysPressed.add(e.code);

    if (e.code === 'KeyE' || e.code === 'Enter') {
      if (this.phase === 'playing' && this.nearGenerator && !this.generatorStarted) {
        this.activateGenerator();
      }
    }
    if (e.code === 'Space' && this.phase === 'playing') {
      this.setLanternFocus(true);
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.code);
    if (e.code === 'Space') {
      this.setLanternFocus(false);
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    this.emitSnapshot(true);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.emitSnapshot(true);
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);
  }

  public startGame(): void {
    this.audio.unlock();
    if (this.phase === 'title') {
      this.phase = 'playing';
      this.emitSnapshot(true);
    }
  }

  public restartGame(): void {
    this.audio.unlock();
    this.audio.stopGeneratorHum();

    this.playerPos.set(0.0, 0, 12.2);
    this.playerYaw = 0;
    this.walkCycle = 0;
    this.footstepAccum = 0;
    this.lanternFocused = false;
    this.nearGenerator = false;
    this.nearBarrier = false;
    this.generatorStarted = false;
    this.lampLit = false;
    this.powerProgress = 0;
    this.feedProgress = 0;
    this.phase = 'playing';

    this.explorer.root.position.copy(this.playerPos);
    this.explorer.root.rotation.y = 0;

    this.generator.lever.rotation.x = -0.45;
    this.generator.pilotMat.emissiveIntensity = 0.35;
    this.generator.beaconLight.intensity = 1.2;

    this.streetLamp.bulbMat.emissiveIntensity = 0;
    this.streetLamp.glassMat.emissiveIntensity = 0;
    this.streetLamp.lampLight.intensity = 0;
    this.streetLamp.coneMat.opacity = 0;
    this.streetLamp.groundPoolMat.opacity = 0;

    this.mainCableMat.uniforms.uPowerActive.value = 0;
    this.mainCableMat.uniforms.uPowerProgress.value = 0;
    this.feedCableMat.uniforms.uFeedProgress.value = 0;

    for (const node of this.routeNodes) {
      node.discovered = false;
      node.marker.slitMat.emissiveIntensity = 0.1;
    }

    this.emitSnapshot(true);
  }

  public setRunId(runId: string | null): void {
    this.runId = runId;
    this.emitSnapshot(true);
  }

  public setTouchMove(input: MoveInput): void {
    this.touchMove.x = THREE.MathUtils.clamp(input.x, -1, 1);
    this.touchMove.y = THREE.MathUtils.clamp(input.y, -1, 1);
  }

  public setLanternFocus(focused: boolean): void {
    this.audio.unlock();
    this.lanternFocused = focused;
    this.emitSnapshot(false);
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.audio.setMuted(!this.audio.isMuted());
    this.emitSnapshot(true);
  }

  public activateGenerator(): void {
    if (this.generatorStarted || this.phase !== 'playing') return;
    this.audio.unlock();
    this.generatorStarted = true;
    this.phase = 'powered';
    this.powerProgress = 0;
    this.feedProgress = 0;
    this.mainCableMat.uniforms.uPowerActive.value = 1;
    this.audio.playGeneratorStart();

    const lastNode = this.routeNodes[2];
    if (lastNode && !lastNode.discovered) {
      lastNode.discovered = true;
      lastNode.marker.slitMat.emissiveIntensity = 2.2;
      this.callbacks.onNodeDiscovered({
        seq: lastNode.seq,
        id: lastNode.id,
        label: lastNode.label,
      });
    }

    this.callbacks.onGeneratorActivated();
    this.emitSnapshot(true);
  }

  private resolveMovementInput(): MoveInput {
    let x = this.touchMove.x;
    let y = this.touchMove.y;

    if (this.keysPressed.has('KeyA') || this.keysPressed.has('ArrowLeft')) x -= 1;
    if (this.keysPressed.has('KeyD') || this.keysPressed.has('ArrowRight')) x += 1;
    if (this.keysPressed.has('KeyW') || this.keysPressed.has('ArrowUp')) y += 1;
    if (this.keysPressed.has('KeyS') || this.keysPressed.has('ArrowDown')) y -= 1;

    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    return { x, y };
  }

  private collidesAt(x: number, z: number): boolean {
    if (
      x < STREET_BOUNDS.minX ||
      x > STREET_BOUNDS.maxX ||
      z < STREET_BOUNDS.minZ ||
      z > STREET_BOUNDS.maxZ
    ) {
      return true;
    }
    for (const c of this.colliders) {
      if (
        x + PLAYER_RADIUS > c.minX &&
        x - PLAYER_RADIUS < c.maxX &&
        z + PLAYER_RADIUS > c.minZ &&
        z - PLAYER_RADIUS < c.maxZ
      ) {
        return true;
      }
    }
    return false;
  }

  private computeHintText(): string {
    if (this.phase === 'title') {
      return 'Anı Feneri ile karanlık sahil sokağındaki eski kablo izini takip edin.';
    }
    if (this.phase === 'completed') {
      return 'Sokak lambası yeniden yandı. Sahil sokağı artık güvende.';
    }
    if (this.phase === 'powered') {
      return 'Enerji kablo boyunca sokak lambasına ulaşıyor...';
    }
    if (this.nearGenerator) {
      return 'Jeneratöre ulaştınız. Çalıştırmak için düğmeye dokunun.';
    }
    if (this.nearBarrier) {
      return 'Yeni duvar düz rotayı kesiyor. Fenerle kablonun kıvrıldığı sağ kenarı izleyin.';
    }
    const discovered = this.routeNodes.filter((n) => n.discovered).length;
    if (discovered === 0) {
      return 'İleri yürüyün ve fenerin aydınlattığı ilk kablo noktasını bulun.';
    }
    if (discovered === 1) {
      return 'Kablo izini takip ederek ikinci noktaya ulaşın.';
    }
    return 'Üçüncü nokta ve jeneratör sokağın sonunda sizi bekliyor.';
  }

  private emitSnapshot(force: boolean): void {
    const nodes: RouteNodeStatus[] = this.routeNodes.map((n) => ({
      seq: n.seq,
      id: n.id,
      label: n.label,
      discovered: n.discovered,
    }));
    const discoveredCount = nodes.filter((n) => n.discovered).length;
    const hintText = this.computeHintText();

    const key = [
      this.phase,
      discoveredCount,
      this.nearGenerator ? 1 : 0,
      this.nearBarrier ? 1 : 0,
      this.lanternFocused ? 1 : 0,
      this.generatorStarted ? 1 : 0,
      this.lampLit ? 1 : 0,
      Math.round(this.powerProgress * 20),
      this.audio.isMuted() ? 1 : 0,
      this.runId ?? '',
      this.contextLost ? 1 : 0,
      hintText,
    ].join('|');

    if (!force && key === this.lastSnapshotKey) return;
    this.lastSnapshotKey = key;

    this.callbacks.onSnapshot({
      phase: this.phase,
      discoveredCount,
      totalNodes: nodes.length,
      nodes,
      nearGenerator: this.nearGenerator,
      nearBarrier: this.nearBarrier,
      lanternFocused: this.lanternFocused,
      generatorStarted: this.generatorStarted,
      lampLit: this.lampLit,
      powerProgress: this.powerProgress,
      hintText,
      muted: this.audio.isMuted(),
      runId: this.runId,
      contextLost: this.contextLost,
    });
  }

  private updateSimulation(dt: number, elapsed: number): void {
    this.seaUniforms.uTime.value = elapsed;

    const posAttr = this.rainMotes.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < posAttr.count; i++) {
      let y = posAttr.getY(i) + Math.sin(elapsed * 0.4 + i) * 0.003;
      let x = posAttr.getX(i) - dt * 0.25;
      if (x < -8) x = 11;
      if (y < 0.3) y = 4.8;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;

    let moveMag = 0;
    if (this.phase === 'playing' || this.phase === 'completed') {
      const input = this.resolveMovementInput();
      moveMag = Math.hypot(input.x, input.y);

      if (moveMag > 0.04) {
        const vx = input.x * MOVE_SPEED * dt;
        const vz = -input.y * MOVE_SPEED * dt;

        const nextX = this.playerPos.x + vx;
        if (!this.collidesAt(nextX, this.playerPos.z)) {
          this.playerPos.x = nextX;
        }
        const nextZ = this.playerPos.z + vz;
        if (!this.collidesAt(this.playerPos.x, nextZ)) {
          this.playerPos.z = nextZ;
        }

        const targetYaw = Math.atan2(-input.x, input.y);
        let diff = targetYaw - this.playerYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.playerYaw += diff * (1 - Math.exp(-10 * dt));

        this.walkCycle += dt * (7.8 * Math.min(1, moveMag));
        this.footstepAccum += dt * moveMag;
        if (this.footstepAccum >= 0.46) {
          this.footstepAccum = 0;
          this.audio.playFootstep();
        }
      }
    }

    this.explorer.root.position.copy(this.playerPos);
    this.explorer.root.rotation.y = this.playerYaw;

    const swing = moveMag > 0.04 ? Math.sin(this.walkCycle) * 0.48 : 0;
    this.explorer.leftLeg.rotation.x = THREE.MathUtils.damp(this.explorer.leftLeg.rotation.x, swing, 10, dt);
    this.explorer.rightLeg.rotation.x = THREE.MathUtils.damp(this.explorer.rightLeg.rotation.x, -swing, 10, dt);
    this.explorer.leftArm.rotation.x = THREE.MathUtils.damp(this.explorer.leftArm.rotation.x, -swing * 0.65, 10, dt);
    this.explorer.rightArm.rotation.x = THREE.MathUtils.damp(
      this.explorer.rightArm.rotation.x,
      this.lanternFocused ? 0.35 : Math.sin(elapsed * 2.1) * 0.05 + swing * 0.14,
      8,
      dt,
    );
    this.explorer.bodyGroup.position.y =
      moveMag > 0.04 ? Math.abs(Math.sin(this.walkCycle)) * 0.055 : Math.sin(elapsed * 1.8) * 0.015;

    const targetRadius = this.lanternFocused ? 9.2 : 5.9;
    const targetLightInt = this.lanternFocused ? 29 : 18;
    const targetLightDist = this.lanternFocused ? 20 : 14.5;
    const flicker = 1 + Math.sin(elapsed * 6.3) * 0.035 + Math.cos(elapsed * 11.1) * 0.02;

    this.explorer.lanternLight.intensity = THREE.MathUtils.damp(
      this.explorer.lanternLight.intensity,
      targetLightInt * flicker,
      7,
      dt,
    );
    this.explorer.lanternLight.distance = THREE.MathUtils.damp(
      this.explorer.lanternLight.distance,
      targetLightDist,
      7,
      dt,
    );
    this.explorer.lanternCoreMat.emissiveIntensity = THREE.MathUtils.damp(
      this.explorer.lanternCoreMat.emissiveIntensity,
      (this.lanternFocused ? 3.2 : 2.2) * flicker,
      7,
      dt,
    );

    this.explorer.lanternAnchor.getWorldPosition(this.explorer.lanternWorldPos);
    this.mainCableMat.uniforms.uLanternPos.value.copy(this.explorer.lanternWorldPos);
    this.mainCableMat.uniforms.uRevealRadius.value = THREE.MathUtils.damp(
      this.mainCableMat.uniforms.uRevealRadius.value,
      targetRadius,
      6,
      dt,
    );
    this.mainCableMat.uniforms.uTime.value = elapsed;

    this.feedCableMat.uniforms.uLanternPos.value.copy(this.explorer.lanternWorldPos);
    this.feedCableMat.uniforms.uRevealRadius.value = this.mainCableMat.uniforms.uRevealRadius.value;
    this.feedCableMat.uniforms.uTime.value = elapsed;

    if (this.phase === 'playing') {
      for (const node of this.routeNodes) {
        if (!node.discovered) {
          const d = _vecA.copy(this.playerPos).setY(0).distanceTo(_vecB.copy(node.pos).setY(0));
          if (d <= NODE_DISCOVER_DIST) {
            node.discovered = true;
            node.marker.slitMat.emissiveIntensity = 2.4;
            this.audio.playNodeDiscovery(node.seq);
            this.callbacks.onNodeDiscovered({
              seq: node.seq,
              id: node.id,
              label: node.label,
            });
          }
        }
      }

      const barrierDist = Math.abs(this.playerPos.z - BARRIER_CENTER.z);
      this.nearBarrier =
        barrierDist < 2.35 && this.playerPos.x > -5.9 && this.playerPos.x < 1.9 && !this.generatorStarted;

      const genDist = _vecA
        .copy(this.playerPos)
        .setY(0)
        .distanceTo(_vecB.copy(GENERATOR_POS).setY(0));
      this.nearGenerator = genDist <= GENERATOR_INTERACT_DIST;
    } else {
      this.nearBarrier = false;
      this.nearGenerator = false;
    }

    if (this.generatorStarted) {
      this.generator.lever.rotation.x = THREE.MathUtils.damp(this.generator.lever.rotation.x, 0.55, 8, dt);
      this.generator.pilotMat.emissiveIntensity = THREE.MathUtils.damp(
        this.generator.pilotMat.emissiveIntensity,
        2.8 + Math.sin(elapsed * 8) * 0.2,
        6,
        dt,
      );
      this.generator.beaconLight.intensity = THREE.MathUtils.damp(
        this.generator.beaconLight.intensity,
        4.5,
        5,
        dt,
      );

      this.powerProgress = Math.min(1, this.powerProgress + dt * 0.42);
      this.mainCableMat.uniforms.uPowerProgress.value = this.powerProgress;

      if (this.powerProgress > 0.25) {
        this.feedProgress = Math.min(1, (this.powerProgress - 0.25) / 0.55);
        this.feedCableMat.uniforms.uFeedProgress.value = this.feedProgress;
      }

      if (this.feedProgress >= 0.92 && !this.lampLit) {
        this.lampLit = true;
        this.phase = 'completed';
        this.audio.playLampIgnite();
        this.emitSnapshot(true);
      }

      if (this.lampLit) {
        this.streetLamp.bulbMat.emissiveIntensity = THREE.MathUtils.damp(
          this.streetLamp.bulbMat.emissiveIntensity,
          4.2,
          5,
          dt,
        );
        this.streetLamp.glassMat.emissiveIntensity = THREE.MathUtils.damp(
          this.streetLamp.glassMat.emissiveIntensity,
          1.45,
          5,
          dt,
        );
        this.streetLamp.lampLight.intensity = THREE.MathUtils.damp(
          this.streetLamp.lampLight.intensity,
          52,
          3.2,
          dt,
        );
        this.streetLamp.coneMat.opacity = THREE.MathUtils.damp(
          this.streetLamp.coneMat.opacity,
          0.11,
          3.2,
          dt,
        );
        this.streetLamp.groundPoolMat.opacity = THREE.MathUtils.damp(
          this.streetLamp.groundPoolMat.opacity,
          0.62,
          3.0,
          dt,
        );
      }
    }

    if (this.phase === 'title') {
      _camTargetPos.set(Math.sin(elapsed * 0.22) * 1.1 + 1.4, 3.6, 17.4);
      _camLookAt.set(-0.2, 1.35, 5.8);
    } else if (this.phase === 'powered') {
      _camTargetPos.set(this.playerPos.x + 2.4, 4.9, this.playerPos.z + 6.4);
      _camLookAt.set(
        THREE.MathUtils.lerp(this.playerPos.x, STREETLAMP_POS.x, 0.6),
        2.5,
        THREE.MathUtils.lerp(this.playerPos.z, STREETLAMP_POS.z, 0.72),
      );
    } else {
      const portraitOffset = this.camera.aspect < 0.75 ? 1.5 : 0;
      _camTargetPos.set(
        this.playerPos.x * 0.75 + 0.65,
        4.4 + portraitOffset * 0.7,
        this.playerPos.z + 6.3 + portraitOffset * 1.4,
      );
      _camLookAt.set(this.playerPos.x * 0.65, 1.25, this.playerPos.z - 3.6);
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 4.2, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 4.2, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 4.2, dt);

    _currentLookAt.x = THREE.MathUtils.damp(_currentLookAt.x, _camLookAt.x, 5.0, dt);
    _currentLookAt.y = THREE.MathUtils.damp(_currentLookAt.y, _camLookAt.y, 5.0, dt);
    _currentLookAt.z = THREE.MathUtils.damp(_currentLookAt.z, _camLookAt.z, 5.0, dt);
    this.camera.lookAt(_currentLookAt);

    this.emitSnapshot(false);
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick = (): void => {
    if (this.disposed) return;
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.getElapsedTime();

    if (!this.contextLost) {
      this.updateSimulation(dt, elapsed);
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.audio.dispose();
    this.textures.dispose();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) {
        obj.geometry.dispose();
        const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const mat of materials) {
          mat.dispose();
        }
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
