// V29 — couche de détails urbains procéduraux (géométrie réelle, pas des images plaquées)
import * as THREE from '../vendor/three.module.js';
import { createBatcher } from './batch.js';

export function buildVisualUpgrade(world) {
  const realScene = world.scene;
  const scene = createBatcher(realScene);   // v39 : objets statiques fusionnés (les oiseaux, animés, passent directement)
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe6ad }), soilMat = new THREE.MeshStandardMaterial({ color: 0x382d24, roughness: .8 });
  const mat = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const trunkMat = mat(0x65432d), leafMats = [mat(0x315d38), mat(0x477b43), mat(0x6d9148)];
  const stone = mat(0xaaa69c), darkMetal = mat(0x252a30, .48, .72), wood = mat(0x805b3b), glass = new THREE.MeshPhysicalMaterial({ color: 0x8bc4d8, roughness: .12, metalness: .35, transparent: true, opacity: .48 });
  const add = (geo, material, x, y, z, ry = 0, shadow = true) => {
    const mesh = new THREE.Mesh(geo, material); mesh.position.set(x, y, z); mesh.rotation.y = ry;
    mesh.castShadow = shadow; mesh.receiveShadow = true; scene.add(mesh); return mesh;
  };
  const box = (w,h,d,x,y,z,m=darkMetal,ry=0) => add(new THREE.BoxGeometry(w,h,d),m,x,y,z,ry);
  const sphere = new THREE.SphereGeometry(1, 9, 7);
  const cylinder = (r1,r2,h,n=8) => new THREE.CylinderGeometry(r1,r2,h,n);

  // Arbres à couronne multicouche, avec vrais volumes 3D et obstacles de tronc.
  const tree = (x,z,scale=1,variant=0) => {
    add(cylinder(.18*scale,.28*scale,2.7*scale,7),trunkMat,x,1.35*scale,z);
    for(let i=0;i<4;i++){
      const s=(1.15-i*.12)*scale;
      const m=leafMats[(variant+i)%leafMats.length];
      const crown=add(sphere,m,x+(i%2-.5)*.24*scale,2.55*scale+i*.42*scale,z+((i%3)-1)*.18*scale);
      crown.scale.set(s,s*.78,s);
    }
    world.addSolid(x-.42*scale,x+.42*scale,z-.42*scale,z+.42*scale,3.8*scale);
  };
  const planter = (x,z,ry=0) => {
    box(1.7,.48,1.15,x,.24,z,stone,ry);
    box(1.5,.06,.95,x,.5,z,soilMat,ry);
    for(let i=0;i<5;i++){
      const a=i*1.25, px=x+Math.cos(a)*.38, pz=z+Math.sin(a)*.25;
      const bush=add(sphere,leafMats[i%3],px,.82+(i%2)*.12,pz); bush.scale.set(.32,.4,.32);
    }
  };
  const bench = (x,z,ry=0) => {
    for(let i=0;i<4;i++) box(1.65,.12,.16,x,.62+i*.17,z-.25+i*.16,wood,ry);
    box(1.7,.12,.18,x,1.22,z+.26,wood,ry);
    for(const dx of [-.62,.62]) { box(.12,.58,.12,x+dx,.32,z,darkMetal,ry); box(.12,.12,.72,x+dx,.68,z,darkMetal,ry); }
  };
  const lamp = (x,z,ry=0) => {
    add(cylinder(.07,.11,5.2,8),darkMetal,x,2.6,z);
    box(.85,.09,.12,x,5.12,z,darkMetal,ry);
    const bulb= new THREE.Mesh(new THREE.SphereGeometry(.16,8,6),bulbMat);
    bulb.position.set(x+Math.sin(ry)*.38,5.02,z+Math.cos(ry)*.38); scene.add(bulb);
  };
  const bollard = (x,z) => { add(cylinder(.12,.17,.72,8),darkMetal,x,.36,z); add(new THREE.TorusGeometry(.13,.035,5,10),stone,x,.57,z); };

  // Le plan de ville existant sert de référence : on enrichit les espaces publics sans déplacer les bâtiments.
  const blocks = world.blocks || [];
  blocks.forEach((b,i)=>{
    const h=b.half||12, x=b.x, z=b.z;
    if(i%3===0){ tree(x-h*.72,z-h*.68,.8+(i%4)*.08,i%3); tree(x+h*.72,z+h*.68,.72,i%3); }
    if(i%4===1){ planter(x-h*.62,z+h*.62,.25); planter(x+h*.62,z-h*.62,-.25); }
    if(i%5===2) bench(x-h*.55,z+h*.55,Math.PI*.25);
    // Petits équipements de rue aux angles, espacés pour ne pas fermer les passages.
    if(i%2===0){ lamp(x+h*.72,z-h*.72,.15); bollard(x-h*.76,z+h*.12); bollard(x-h*.76,z+h*.48); }
  });

  // Abris d'arrêt de bus détaillés : structure, vitrage, banc et toiture.
  const shelters = [[-64, -64, 0],[64,64,Math.PI],[192,-64,0],[-192,64,Math.PI]];
  shelters.forEach(([x,z,ry])=>{
    box(4.8,.18,2.1,x,3.05,z,stone,ry);
    for(const dx of [-2.2,2.2]) box(.12,2.8,.12,x+dx,1.55,z,darkMetal,ry);
    for(const dz of [-.92,.92]) box(4.35,2.45,.055,x,1.55,z+dz,glass,ry);
    box(2.5,.14,.65,x, .72,z+.38,wood,ry);
    box(.75,.85,.08,x-1.55,1.35,z-.98,stone,ry);
  });

  // Détails de toitures sur les bâtiments hauts : unités CVC, gaines et antennes.
  for(let i=0;i<blocks.length;i++){
    if(i%3!==0) continue;
    const b=blocks[i], x=b.x+(i%2?3:-3), z=b.z;
    box(1.6,.65,1.15,x,11.8,z,stone);
    box(.12,1.6,.12,x+.55,12.7,z+.38,darkMetal);
    box(.9,.08,.08,x+.55,13.45,z+.38,darkMetal);
  }

  // v34 : mobilier urbain plus crédible, détails mutualisés pour limiter les appels de rendu.
  // détaillées. Les objets sont instanciés par géométrie partagée pour limiter les appels GPU.
  const binBody = new THREE.BoxGeometry(.62,.92,.58);
  const binLid = new THREE.BoxGeometry(.68,.09,.62);
  const binMat = mat(0x34434a,.48,.58), binEdge = mat(0x9aa8ad,.35,.72);
  const reflectorMat = new THREE.MeshStandardMaterial({ color:0xf4d35e, emissive:0x5a3b08, emissiveIntensity:.28, roughness:.38, metalness:.25 });
  const addBin = (x,z,ry=0) => {
    add(binBody,binMat,x,.48,z,ry);
    add(binLid,binEdge,x,.96,z,ry);
    box(.32,.08,.08,x,.72,z+.31,reflectorMat,ry);
  };
  const postGeo = new THREE.CylinderGeometry(.075,.11,.86,10);
  const ringGeo = new THREE.TorusGeometry(.105,.025,6,12);
  const addReflectorPost = (x,z) => {
    add(postGeo,darkMetal,x,.43,z);
    add(ringGeo,reflectorMat,x,.65,z);
  };
  blocks.forEach((b,i)=>{
    const h=b.half||12;
    if(i%4===0){
      addBin(b.x+h*.52,b.z-h*.55,.18);
      addReflectorPost(b.x-h*.62,b.z-h*.52);
      addReflectorPost(b.x-h*.62,b.z-h*.25);
    }
    if(i%6===2){
      // Petit massif fleuri avec feuillage coloré, placé dans le coin du trottoir.
      const planterBase = new THREE.Mesh(new THREE.BoxGeometry(2.2,.34,1.35),stone);
      planterBase.position.set(b.x+h*.55,.17,b.z+h*.55);
      planterBase.castShadow=true; planterBase.receiveShadow=true; scene.add(planterBase);
      for(let k=0;k<7;k++){
        const a=k*2.399, r=.25+(k%3)*.12;
        const flower=add(new THREE.SphereGeometry(.19,9,7),leafMats[k%3],
          b.x+h*.55+Math.cos(a)*r,.55+(k%2)*.12,b.z+h*.55+Math.sin(a)*r);
        flower.scale.set(.9,1.45,.9);
      }
    }
  });

  // v34 : abris vélos, panneaux directionnels, grilles d'arbres et marquages de stationnement.
  const steel = mat(0x687780,.34,.82), paintWhite = new THREE.MeshStandardMaterial({color:0xe9e5d7,roughness:.72});
  const bikeFrameGeo = new THREE.TorusGeometry(.34,.035,5,14);
  const bikeWheelGeo = new THREE.TorusGeometry(.28,.025,5,16);
  const signGeo = new THREE.BoxGeometry(.78,.48,.055);
  const signMat = new THREE.MeshStandardMaterial({color:0x176b57,roughness:.58,metalness:.12});
  const grateGeo = new THREE.BoxGeometry(1.65,.035,1.05);
  const addBikeRack = (x,z,ry=0) => {
    for(let n=0;n<3;n++){
      const frame=add(bikeFrameGeo,steel,x+n*.55,.72,z,ry,false);
      frame.scale.set(.85,1.05,.72);
    }
    box(1.8,.08,.08,x+.55,.18,z,steel,ry);
  };
  const addStreetSign = (x,z,ry=0) => {
    add(cylinder(.045,.065,2.4,8),steel,x,1.2,z);
    box(.08,.08,.08,x,2.35,z,steel,ry);
    add(signGeo,signMat,x,2.02,z,ry,false);
    // Flèche directionnelle contrastée, géométrie simple et lisible à distance.
    box(.36,.035,.025,x,2.03,z+.04,paintWhite,ry);
  };
  blocks.forEach((b,i)=>{
    const h=b.half||12;
    if(i%9===4) addBikeRack(b.x-h*.48,b.z+h*.48,.18);
    if(i%11===6) addStreetSign(b.x+h*.65,b.z-h*.55,-.12);
    if(i%7===3){
      const grate=add(grateGeo,steel,b.x-h*.57,.035,b.z-h*.55,.12,false);
      grate.material=steel;
    }
  });

  // Détails de carrosserie urbains : bandes de sécurité et bornes de recharge sur quelques blocs.
  const chargerBodyGeo=new THREE.BoxGeometry(.34,1.12,.28);
  const chargerScreenGeo=new THREE.BoxGeometry(.22,.2,.025);
  const chargerMat=mat(0x263c43,.42,.48), screenMat=new THREE.MeshBasicMaterial({color:0x55d6c2});
  blocks.forEach((b,i)=>{
    if(i%13!==5) return;
    const x=b.x+(b.half||12)*.58, z=b.z+(b.half||12)*.45;
    add(chargerBodyGeo,chargerMat,x,.56,z,0,false);
    add(chargerScreenGeo,screenMat,x,.78,z+.15,0,false);
    box(.08,.035,.035,x,.94,z+.15,paintWhite);
  });

  // Oiseaux stylisés animés en vol : géométrie légère, mise à jour par groupes.
  const birds=[];
  const wingGeo=new THREE.BufferGeometry();
  wingGeo.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,-.55,.18,0,-.2,0,.03, 0,0,0,.2,0,.03,.55,.18,0],3));
  wingGeo.computeVertexNormals();
  const birdMat=new THREE.MeshBasicMaterial({color:0x252b35,side:THREE.DoubleSide});
  for(let i=0;i<9;i++){
    const g=new THREE.Group(); const wings=new THREE.Mesh(wingGeo,birdMat); g.add(wings);
    g.position.set(-180+i*43,38+(i%4)*7,-150+(i%3)*95); scene.add(g);
    birds.push({g,phase:i*.8,baseY:g.position.y});
  }
  let elapsed=0;
  scene.flush();
  return { update(dt){ elapsed+=dt; for(const b of birds){ b.g.position.x+=dt*3.2; if(b.g.position.x>260)b.g.position.x=-260; b.g.position.y=b.baseY+Math.sin(elapsed*3+b.phase)*.65; b.g.rotation.y=Math.sin(elapsed*.35+b.phase)*.12; b.g.children[0].rotation.z=Math.sin(elapsed*8+b.phase)*.22; } } };
}
