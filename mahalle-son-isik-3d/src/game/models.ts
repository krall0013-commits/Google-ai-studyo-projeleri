import * as THREE from 'three';
import { ProceduralTexturePack } from './textures';

export interface ExplorerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  lanternLight: THREE.PointLight;
  lanternCoreMat: THREE.MeshStandardMaterial;
  lanternWorldPos: THREE.Vector3;
  lanternAnchor: THREE.Object3D;
}

export interface GeneratorRig {
  root: THREE.Group;
  lever: THREE.Group;
  pilotMat: THREE.MeshStandardMaterial;
  beaconLight: THREE.PointLight;
}

export interface StreetLampRig {
  root: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  glassMat: THREE.MeshStandardMaterial;
  lampLight: THREE.PointLight;
  coneMat: THREE.MeshBasicMaterial;
  groundPoolMat: THREE.MeshBasicMaterial;
}

export interface CableNodeMarkerRig {
  root: THREE.Group;
  slitMat: THREE.MeshStandardMaterial;
}

export function createExplorerCharacter(textures: ProceduralTexturePack): ExplorerRig {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.45, 1.45),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const coatMat = new THREE.MeshStandardMaterial({
    color: '#22475a',
    roughness: 0.62,
    metalness: 0.06,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#c28b39',
    roughness: 0.88,
    metalness: 0.0,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: '#1b1918',
    roughness: 0.38,
    metalness: 0.14,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: '#cfb29c',
    roughness: 0.78,
    metalness: 0.0,
  });
  const packMat = new THREE.MeshStandardMaterial({
    color: '#46382b',
    roughness: 0.9,
    metalness: 0.04,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#b88940',
    roughness: 0.28,
    metalness: 0.86,
  });

  const makeLeg = (xOffset: number) => {
    const leg = new THREE.Group();
    leg.position.set(xOffset, 0.68, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.5, 10), coatMat);
    thigh.position.y = -0.25;
    thigh.castShadow = true;
    leg.add(thigh);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.3), bootMat);
    boot.position.set(0, -0.59, 0.045);
    boot.castShadow = true;
    leg.add(boot);

    return leg;
  };
  const leftLeg = makeLeg(-0.14);
  const rightLeg = makeLeg(0.14);
  bodyGroup.add(leftLeg, rightLeg);

  const coatSkirt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.36, 0.62, 14), coatMat);
  coatSkirt.position.y = 0.92;
  coatSkirt.castShadow = true;
  coatSkirt.receiveShadow = true;
  bodyGroup.add(coatSkirt);

  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.42, 14), coatMat);
  torso.position.y = 1.32;
  torso.castShadow = true;
  bodyGroup.add(torso);

  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.055, 8, 16), trimMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.49;
  bodyGroup.add(scarf);

  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.34, 0.04), trimMat);
  scarfTail.position.set(0.1, 1.34, 0.18);
  scarfTail.rotation.x = 0.24;
  bodyGroup.add(scarfTail);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 14), skinMat);
  head.position.set(0, 1.66, 0.02);
  head.castShadow = true;
  bodyGroup.add(head);

  const hood = new THREE.Mesh(
    new THREE.SphereGeometry(0.215, 16, 14, 0, Math.PI * 2, 0, Math.PI * 0.72),
    coatMat,
  );
  hood.position.set(0, 1.67, -0.02);
  hood.rotation.x = -0.35;
  hood.castShadow = true;
  bodyGroup.add(hood);

  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.46, 0.2), packMat);
  pack.position.set(0, 1.24, 0.27);
  pack.castShadow = true;
  bodyGroup.add(pack);

  const bedroll = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 10), trimMat);
  bedroll.rotation.z = Math.PI / 2;
  bedroll.position.set(0, 1.5, 0.26);
  bodyGroup.add(bedroll);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.29, 1.44, 0);
  const leftSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.48, 10), coatMat);
  leftSleeve.position.y = -0.22;
  leftSleeve.rotation.z = 0.1;
  leftSleeve.castShadow = true;
  leftArm.add(leftSleeve);
  bodyGroup.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.29, 1.44, 0);
  const rightSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.48, 10), coatMat);
  rightSleeve.position.set(0.03, -0.18, -0.14);
  rightSleeve.rotation.x = 0.65;
  rightSleeve.castShadow = true;
  rightArm.add(rightSleeve);

  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0.05, -0.35, -0.34);

  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.014, 8, 14, Math.PI), brassMat);
  handle.position.y = 0.15;
  lanternGroup.add(handle);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.125, 0.09, 6), brassMat);
  cap.position.y = 0.1;
  lanternGroup.add(cap);

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.13, 0.055, 6), brassMat);
  base.position.y = -0.13;
  lanternGroup.add(base);

  const lanternCoreMat = new THREE.MeshStandardMaterial({
    color: '#ffe4a3',
    emissive: '#f59e0b',
    emissiveIntensity: 2.2,
    roughness: 0.2,
    metalness: 0.05,
  });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.19, 6), lanternCoreMat);
  core.position.y = -0.015;
  lanternGroup.add(core);

  const lanternAnchor = new THREE.Object3D();
  lanternAnchor.position.set(0, 0, 0);
  lanternGroup.add(lanternAnchor);

  const lanternLight = new THREE.PointLight('#fbbf24', 18, 14.5, 1.55);
  lanternLight.position.set(0, 0.05, -0.1);
  lanternLight.castShadow = false;
  lanternGroup.add(lanternLight);

  rightArm.add(lanternGroup);
  bodyGroup.add(rightArm);

  return {
    root,
    bodyGroup,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    lanternLight,
    lanternCoreMat,
    lanternWorldPos: new THREE.Vector3(),
    lanternAnchor,
  };
}

export function createCoastalHouse(
  width: number,
  depth: number,
  height: number,
  wallTint: string,
  textures: ProceduralTexturePack,
  hasWarmWindow = false,
): THREE.Group {
  const group = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({
    map: textures.plasterMap,
    color: wallTint,
    roughness: 0.9,
    metalness: 0.03,
  });
  const plinthMat = new THREE.MeshStandardMaterial({
    color: '#1a2730',
    roughness: 0.85,
    metalness: 0.06,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: '#1b2229',
    roughness: 0.65,
    metalness: 0.18,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#4c3a2d',
    roughness: 0.82,
    metalness: 0.05,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.65, depth + 0.2), plinthMat);
  plinth.position.y = 0.325;
  plinth.receiveShadow = true;
  group.add(plinth);

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = 0.65 + height * 0.5;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-depth * 0.58, 0);
  roofShape.lineTo(0, 1.85);
  roofShape.lineTo(depth * 0.58, 0);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: width + 0.5,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  roofGeo.translate(0, 0, -(width + 0.5) * 0.5);
  roofGeo.rotateY(Math.PI / 2);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.y = 0.62 + height;
  roof.castShadow = true;
  group.add(roof);

  const trim = new THREE.Mesh(new THREE.BoxGeometry(width + 0.35, 0.16, depth + 0.35), woodMat);
  trim.position.y = 0.6 + height;
  group.add(trim);

  const winMat = new THREE.MeshStandardMaterial({
    color: hasWarmWindow ? '#f2c172' : '#101d28',
    emissive: hasWarmWindow ? '#b46918' : '#000000',
    emissiveIntensity: hasWarmWindow ? 0.55 : 0,
    roughness: 0.22,
    metalness: 0.35,
  });

  const rows = height > 5 ? 2 : 1;
  for (let r = 0; r < rows; r++) {
    const wy = 2.1 + r * 2.55;
    for (let z = -depth * 0.28; z <= depth * 0.29; z += depth * 0.56) {
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.28, 1.02), woodMat);
      frame.position.set(width * 0.5 + 0.03, wy, z);
      group.add(frame);

      const pane = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.05, 0.78), winMat);
      pane.position.set(width * 0.5 + 0.05, wy, z);
      group.add(pane);
    }
  }

  return group;
}

export function createBarrierWall(
  width: number,
  height: number,
  depth: number,
  textures: ProceduralTexturePack,
): THREE.Group {
  const group = new THREE.Group();

  const brickMat = new THREE.MeshStandardMaterial({
    map: textures.wallBrickMap,
    color: '#6b7b86',
    roughness: 0.88,
    metalness: 0.05,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: '#46545f',
    roughness: 0.72,
    metalness: 0.1,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodMap,
    color: '#76573a',
    roughness: 0.85,
    metalness: 0.04,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#252e36',
    roughness: 0.42,
    metalness: 0.78,
  });

  const wall = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), brickMat);
  wall.position.y = height * 0.5;
  wall.castShadow = true;
  wall.receiveShadow = true;
  group.add(wall);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.18, depth + 0.2), capMat);
  cap.position.y = height + 0.09;
  cap.castShadow = true;
  group.add(cap);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, height + 0.28, depth + 0.24), capMat);
    pillar.position.set(side * (width * 0.5 - 0.15), (height + 0.28) * 0.5, 0);
    pillar.castShadow = true;
    group.add(pillar);
  }

  const plank = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.26, 0.1), woodMat);
  plank.position.set(0, 1.05, depth * 0.5 + 0.08);
  plank.rotation.z = -0.06;
  group.add(plank);

  const boltL = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 8), ironMat);
  boltL.rotation.x = Math.PI / 2;
  boltL.position.set(-width * 0.34, 1.05, depth * 0.5 + 0.09);
  group.add(boltL);

  const boltR = boltL.clone();
  boltR.position.x = width * 0.34;
  group.add(boltR);

  return group;
}

export function createGenerator(textures: ProceduralTexturePack): GeneratorRig {
  const root = new THREE.Group();

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 2.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  root.add(shadow);

  const skidMat = new THREE.MeshStandardMaterial({
    color: '#1b2229',
    roughness: 0.48,
    metalness: 0.78,
  });
  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#2c4c57',
    roughness: 0.56,
    metalness: 0.36,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#c29244',
    roughness: 0.28,
    metalness: 0.86,
  });
  const pilotMat = new THREE.MeshStandardMaterial({
    color: '#734d1d',
    emissive: '#f59e0b',
    emissiveIntensity: 0.35,
    roughness: 0.25,
    metalness: 0.1,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.2, 1.25), skidMat);
  base.position.y = 0.1;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.96, 0.92), bodyMat);
  housing.position.set(-0.08, 0.68, 0);
  housing.castShadow = true;
  housing.receiveShadow = true;
  root.add(housing);

  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.38, 14, 1, false, 0, Math.PI), bodyMat);
  hood.rotation.z = Math.PI / 2;
  hood.rotation.x = -Math.PI / 2;
  hood.position.set(-0.08, 1.16, 0);
  hood.castShadow = true;
  root.add(hood);

  const rail = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.032, 8, 20), skidMat);
  rail.position.set(0.66, 0.72, 0);
  rail.rotation.y = Math.PI / 2;
  rail.scale.set(0.85, 1.0, 1);
  root.add(rail);

  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.78, 10), skidMat);
  pipe.position.set(-0.48, 1.56, -0.24);
  pipe.castShadow = true;
  root.add(pipe);

  const pipeCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.095, 0.08, 10), brassMat);
  pipeCap.position.set(-0.48, 1.97, -0.24);
  root.add(pipeCap);

  const termBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.5), skidMat);
  termBox.position.set(0.68, 0.62, 0);
  termBox.castShadow = true;
  root.add(termBox);

  const pilot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 12), pilotMat);
  pilot.rotation.x = Math.PI / 2;
  pilot.position.set(0.15, 0.92, 0.48);
  root.add(pilot);

  const lever = new THREE.Group();
  lever.position.set(0.45, 0.76, 0.5);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8), skidMat);
  arm.position.y = 0.21;
  lever.add(arm);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), brassMat);
  knob.position.y = 0.44;
  lever.add(knob);
  lever.rotation.x = -0.45;
  root.add(lever);

  const beaconLight = new THREE.PointLight('#f59e0b', 1.2, 6, 1.8);
  beaconLight.position.set(0.15, 1.0, 0.75);
  root.add(beaconLight);

  return { root, lever, pilotMat, beaconLight };
}

export function createStreetLamp(textures: ProceduralTexturePack): StreetLampRig {
  const root = new THREE.Group();

  const ironMat = new THREE.MeshStandardMaterial({
    color: '#182128',
    roughness: 0.4,
    metalness: 0.82,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: '#b9893d',
    roughness: 0.3,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: '#344957',
    emissive: '#fbbf24',
    emissiveIntensity: 0.0,
    roughness: 0.2,
    metalness: 0.1,
    transparent: true,
    opacity: 0.78,
  });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: '#5a503f',
    emissive: '#fde68a',
    emissiveIntensity: 0.0,
    roughness: 0.2,
    metalness: 0.05,
  });

  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.32, 8), ironMat);
  base1.position.y = 0.16;
  base1.castShadow = true;
  base1.receiveShadow = true;
  root.add(base1);

  const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.3, 0.85, 8), ironMat);
  base2.position.y = 0.74;
  base2.castShadow = true;
  root.add(base2);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.125, 3.85, 10), ironMat);
  pole.position.y = 3.05;
  pole.castShadow = true;
  root.add(pole);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.032, 8, 12), brassMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 4.92;
  root.add(collar);

  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.12, 6), ironMat);
  tray.position.y = 5.05;
  root.add(tray);

  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.56, 6), glassMat);
  glass.position.y = 5.38;
  root.add(glass);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), bulbMat);
  bulb.position.y = 5.36;
  root.add(bulb);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.34, 6), ironMat);
  cap.position.y = 5.83;
  cap.castShadow = true;
  root.add(cap);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), brassMat);
  finial.position.y = 6.02;
  root.add(finial);

  const lampLight = new THREE.PointLight('#fbbf24', 0, 22, 1.35);
  lampLight.position.set(0, 5.2, 0);
  lampLight.castShadow = false;
  root.add(lampLight);

  const coneMat = new THREE.MeshBasicMaterial({
    color: '#fbbf24',
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 3.6, 5.2, 20, 1, true), coneMat);
  cone.position.y = 2.65;
  root.add(cone);

  const groundPoolMat = new THREE.MeshBasicMaterial({
    map: textures.lightPool,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const groundPool = new THREE.Mesh(new THREE.PlaneGeometry(11.5, 11.5), groundPoolMat);
  groundPool.rotation.x = -Math.PI / 2;
  groundPool.position.y = 0.032;
  root.add(groundPool);

  return { root, bulbMat, glassMat, lampLight, coneMat, groundPoolMat };
}

export function createCableNodeMarker(): CableNodeMarkerRig {
  const root = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({
    color: '#22313b',
    roughness: 0.72,
    metalness: 0.35,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: '#344754',
    roughness: 0.55,
    metalness: 0.65,
  });
  const slitMat = new THREE.MeshStandardMaterial({
    color: '#3f3b32',
    emissive: '#f59e0b',
    emissiveIntensity: 0.1,
    roughness: 0.25,
    metalness: 0.1,
  });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.46), bodyMat);
  plinth.position.y = 0.07;
  plinth.receiveShadow = true;
  root.add(plinth);

  const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.32), bodyMat);
  post.position.y = 0.44;
  post.castShadow = true;
  root.add(post);

  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.38), capMat);
  cap.position.y = 0.78;
  root.add(cap);

  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.35), slitMat);
  slit.position.y = 0.55;
  root.add(slit);

  return { root, slitMat };
}

export function createPierBollard(): THREE.Group {
  const group = new THREE.Group();
  const ironMat = new THREE.MeshStandardMaterial({
    color: '#1b2630',
    roughness: 0.52,
    metalness: 0.65,
  });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.12, 10), ironMat);
  base.position.y = 0.06;
  group.add(base);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.16, 0.52, 10), ironMat);
  stem.position.y = 0.36;
  stem.castShadow = true;
  group.add(stem);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.16, 0.14, 10), ironMat);
  crown.position.y = 0.66;
  crown.castShadow = true;
  group.add(crown);

  return group;
}
