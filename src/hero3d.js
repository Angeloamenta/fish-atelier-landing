/* ==========================================================================
   Fish Atelier — le buste in 3D della hero (three.js)

   Cosa fa:    disegna le buste della giostra come oggetti 3D veri: una busta
               "a cuscino" (fronte e retro gonfi, saldature piatte in alto e in
               basso), plastica lucida illuminata da un ambiente, nebbia color
               carta per le buste lontane. La busta scelta ha la saldatura alta
               separata, così si può strappare.
   Perché:     i reference (Agrumea, Hungry Tiger) mostrano il prodotto come un
               render: volume, riflessi che scorrono quando gira, profondità.
               Con le buste in HTML piatto non ci si arriva.
   Assunzioni: un'unità del mondo = 1 px CSS sul piano z = 0 (la camera è messa
               apposta), così hero.js ragiona in pixel come prima.
               Le texture arrivano da window.FA_TEXTURE_3D (data URI: funzionano
               anche aprendo il file con doppio clic).
               hero.js scrive lo stato di ogni busta (x, y, z, rotazioni, scala,
               opacità); qui si legge lo stato e si disegna, niente logica di scena.
   ========================================================================== */

import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, PlaneGeometry,
  MeshPhysicalMaterial, Texture, SRGBColorSpace, PMREMGenerator, Fog, Color,
  DirectionalLight, NeutralToneMapping, MathUtils, Vector2, NoColorSpace,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const PACK_RATIO = 1.13;         // altezza / larghezza della busta
const SEAL = 0.062;              // altezza delle saldature (frazione dell'altezza), come nel pack vero
const PUFF = 0.1;                // quanto è gonfia ogni faccia (frazione della larghezza)
const SEGMENTS = { x: 28, y: 32 };
const FOV = 22;                  // gradi: prospettiva leggera, da foto di prodotto
const PAPER = '#EFEEDE';         // il colore della carta: nebbia e sfondo coincidono

/* --- la geometria: una faccia gonfia, piatta sulle saldature e sui bordi --- */
function puffProfile(t) {
  // 0 ai bordi, 1 al centro, con le spalle larghe di una busta piena
  return Math.pow(Math.sin(Math.PI * MathUtils.clamp(t, 0, 1)), 0.45);
}

function makeFace({ vFrom, vTo, back }) {
  const height = (vTo - vFrom) * PACK_RATIO;
  const geometry = new PlaneGeometry(1, height, SEGMENTS.x, Math.max(2, Math.round(SEGMENTS.y * (vTo - vFrom))));
  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  for (let i = 0; i < position.count; i += 1) {
    const u = uv.getX(i);
    const v = vFrom + uv.getY(i) * (vTo - vFrom);
    uv.setY(i, v);
    const bodyV = (v - SEAL) / (1 - SEAL * 2);
    const inBody = bodyV > 0 && bodyV < 1;
    const z = inBody ? PUFF * puffProfile(u) * puffProfile(bodyV) : 0;
    position.setY(i, (v - 0.5) * PACK_RATIO);
    position.setZ(i, z);
  }
  geometry.computeVertexNormals();
  // il retro: la stessa faccia girata di 180° (si legge dritta quando la busta è voltata)
  if (back) geometry.rotateY(Math.PI);
  return geometry;
}

// la pellicola: lucida ma non a specchio, altrimenti il riflesso dello studio copre le finestre
function makeMaterial(texture, { matte = false, normal = null } = {}) {
  return new MeshPhysicalMaterial({
    map: texture,
    // le pieghe della pellicola: si vedono soprattutto nel riflesso lucido
    normalMap: normal,
    normalScale: new Vector2(0.6, 0.6),
    clearcoatNormalMap: matte ? null : normal,
    clearcoatNormalScale: new Vector2(0.9, 0.9),
    roughness: matte ? 0.7 : 0.5,
    metalness: 0,
    clearcoat: matte ? 0.15 : 0.7,
    clearcoatRoughness: 0.32,
    transparent: true,
  });
}

function loadTexture(dataUrl, maxAnisotropy, { color = true } = {}) {
  const texture = new Texture();
  texture.colorSpace = color ? SRGBColorSpace : NoColorSpace;
  texture.anisotropy = maxAnisotropy;
  const image = new Image();
  image.onload = () => { texture.image = image; texture.needsUpdate = true; };
  image.src = dataUrl;
  return texture;
}

/* ---------- la scena ---------- */
export function createHero3D({ canvas, textureKeys, chosenIndex }) {
  const sources = window.FA_TEXTURE_3D;
  if (!sources) throw new Error('texture 3D mancanti');

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = NeutralToneMapping;   // tiene i colori del pack, senza virarli
  renderer.toneMappingExposure = 1.05;

  const scene = new Scene();
  scene.fog = new Fog(new Color(PAPER), 1, 2);   // near/far ricalcolati in resize()

  // luce: un ambiente da studio per i riflessi, più una luce dall'alto a sinistra
  const pmrem = new PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.65;
  const key = new DirectionalLight('#fff7e8', 0.9);
  key.position.set(-0.6, 1, 0.9);
  scene.add(key);

  const camera = new PerspectiveCamera(FOV, 1, 1, 10000);

  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const normalTexture = loadTexture(sources.normale, anisotropy, { color: false });
  const backTexture = loadTexture(sources.retro, anisotropy);
  const backMaterial = makeMaterial(backTexture, { normal: normalTexture });

  const geometries = {
    front: makeFace({ vFrom: 0, vTo: 1, back: false }),
    back: makeFace({ vFrom: 0, vTo: 1, back: true }),
    // la busta scelta: corpo senza la saldatura alta, e la saldatura a parte
    bodyFront: makeFace({ vFrom: 0, vTo: 1 - SEAL, back: false }),
    bodyBack: makeFace({ vFrom: 0, vTo: 1 - SEAL, back: true }),
    sealFront: makeFace({ vFrom: 1 - SEAL, vTo: 1, back: false }),
    sealBack: makeFace({ vFrom: 1 - SEAL, vTo: 1, back: true }),
  };
  // nota: makeFace scrive y in coordinate della busta intera, le facce parziali sono già al loro posto

  const extraMaterials = [];
  const packs = textureKeys.map((textureKey, index) => {
    const isChosen = index === chosenIndex;
    const material = makeMaterial(loadTexture(sources[textureKey], anisotropy), { normal: normalTexture });
    const ownBack = backMaterial.clone();
    const group = new Group();
    group.add(new Mesh(isChosen ? geometries.bodyFront : geometries.front, material));
    group.add(new Mesh(isChosen ? geometries.bodyBack : geometries.back, ownBack));
    let seal = null;
    if (isChosen) {
      // il perno della saldatura è il suo angolo basso a sinistra: si solleva da destra
      seal = new Group();
      seal.position.set(-0.5, (0.5 - SEAL) * PACK_RATIO, 0);
      // la saldatura è zigrinata, non lucida: materiale opaco con la stessa stampa
      const sealMaterials = [makeMaterial(material.map, { matte: true, normal: normalTexture }), makeMaterial(backTexture, { matte: true, normal: normalTexture })];
      const sealFront = new Mesh(geometries.sealFront, sealMaterials[0]);
      const sealBack = new Mesh(geometries.sealBack, sealMaterials[1]);
      extraMaterials.push(...sealMaterials);
      [sealFront, sealBack].forEach((mesh) => { mesh.position.set(0.5, -(0.5 - SEAL) * PACK_RATIO, 0); seal.add(mesh); });
      group.add(seal);
    }
    scene.add(group);
    return {
      group, seal, materials: isChosen ? [material, ownBack, ...extraMaterials] : [material, ownBack],
      // stato scritto da hero.js (pixel e gradi)
      state: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, a: 1 },
      sealState: { rz: 0, x: 0, y: 0, a: 1 },
    };
  });

  const view = { w: 1, h: 1, pw: 1, distance: 1 };

  function resize(width, height, packWidth) {
    view.w = width; view.h = height; view.pw = packWidth;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // distanza per cui sul piano z = 0 l'altezza visibile è esattamente height px
    view.distance = (height / 2) / Math.tan(MathUtils.degToRad(FOV / 2));
    camera.position.set(0, 0, view.distance);
    camera.near = view.distance * 0.1;
    camera.far = view.distance * 4;
    camera.updateProjectionMatrix();
    // la nebbia comincia appena dietro il piano delle buste
    scene.fog.near = view.distance + packWidth * 0.2;
    scene.fog.far = view.distance + packWidth * 7;
  }

  // quanto si ingrandisce un punto a profondità z (per allineare etichette HTML e clic)
  function perspectiveScale(z) {
    return view.distance / (view.distance - z);
  }

  function render() {
    packs.forEach((pack) => {
      const { state, group, seal, sealState, materials } = pack;
      group.visible = state.a > 0.002;
      if (!group.visible) return;
      group.position.set(state.x, state.y, state.z);
      group.rotation.set(MathUtils.degToRad(state.rx), MathUtils.degToRad(state.ry), MathUtils.degToRad(state.rz), 'YXZ');
      group.scale.setScalar(view.pw * state.s);
      group.renderOrder = Math.round(state.z);
      materials.forEach((material) => { material.opacity = state.a; });
      if (seal) {
        seal.rotation.z = MathUtils.degToRad(sealState.rz);
        seal.position.x = -0.5 + sealState.x;
        seal.position.y = (0.5 - SEAL) * PACK_RATIO + sealState.y;
        seal.visible = sealState.a > 0.01;
      }
    });
    renderer.render(scene, camera);
  }

  function dispose() {
    renderer.setAnimationLoop(null);
    Object.values(geometries).forEach((g) => g.dispose());
    packs.forEach((pack) => pack.materials.forEach((m) => { m.map?.dispose(); m.dispose(); }));
    backMaterial.dispose(); backTexture.dispose(); normalTexture.dispose();
    environment.dispose(); pmrem.dispose();
    renderer.dispose();
  }

  return { packs, resize, render, perspectiveScale, renderer, view, dispose };
}
