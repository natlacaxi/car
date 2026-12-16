// Environnement rural V32 : parcelles agricoles, haies, clôtures, rochers et réseaux électriques.
import * as THREE from '../vendor/three.module.js';
import { LOW } from './quality.js';

export function buildEnvironment(w, { mat, rnd }) {
  const S = w.scene, rr = (a, b) => a + rnd() * (b - a);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const wood = mat(0x765034), woodDark = mat(0x4d3828), stone = mat(0x77766c, { roughness: 1 }), grass = mat(0x637b36, { roughness: 1 }), cropA = mat(0xb69a43, { roughness: 1 }), cropB = mat(0x718c3d, { roughness: 1 }), metal = mat(0x59636a, { metalness: .55, roughness: .65 });
  const put = (m, geo, x, y, z, ry = 0, shadow = true) => w.put(m, geo, x, y, z, ry, shadow);
  const ground = (x, z) => Math.max(0, w.heightAt(x, z));
  const nearRoad = (x, z, clearance = 24) => (w.countryRoads || []).some(([x1,z1,x2,z2,width]) => {
    const dx=x2-x1, dz=z2-z1, l=dx*dx+dz*dz || 1, t=Math.max(0,Math.min(1,((x-x1)*dx+(z-z1)*dz)/l));
    return Math.hypot(x-(x1+t*dx),z-(z1+t*dz)) < clearance + width*.5;
  });
  const townCenters = [[-1250,-1150],[-1200,-400],[-1250,1000],[-960,-1280],[560,-1250],[1250,-1150],[1300,-250],[1280,1150],[-1000,1350],[960,1400],[-1200,150],[-1900,-1750],[-1900,450],[-1900,1500],[1900,-1750],[1900,600],[1900,1600],[-600,-1950],[1000,1950]];
  const nearTown = (x,z) => townCenters.some(([tx,tz]) => Math.hypot(x-tx,z-tz)<190);
  const valid = (x,z) => !(Math.abs(x)<450 && Math.abs(z)<450) && Math.abs(x)<2250 && Math.abs(z)<2250 && !nearRoad(x,z,34) && !nearTown(x,z) && !w.lakes?.some(([lx,lz,r])=>Math.hypot(x-lx,z-lz)<r+35) && !(w.mountain && Math.hypot(x-w.mountain.x,z-w.mountain.z)<w.mountain.R*1.08);

  // Champs en parcelles irrégulières : sol, sillons parallèles et bordures.
  const fields = [
    [850,520,112,76, .25], [-850,760,105,68,-.35], [1050,-560,120,72,.5], [-1050,-720,92,62,-.6],
    [420,1120,95,66,.15], [-520,1120,110,70,-.2], [1120,820,100,64,.4], [-1180,420,90,58,-.4],
    [1600,-1000,115,72,.3], [-1650,-600,105,66,-.5], [1700,900,120,70,-.4], [-1700,900,100,66,.5],
    [-1000,1750,110,70,.2], [560,1750,100,66,.3], [-1000,-1650,110,70,.3], [1300,-1700,115,70,-.2]
  ];
  for (const [cx,cz,fw,fh,angle] of fields) {
    if (!valid(cx,cz)) continue;
    const c=Math.cos(angle), s=Math.sin(angle), at=(u,v)=>[cx+u*c+v*s,cz-u*s+v*c];
    const fieldMat = rnd()<.5 ? cropA : cropB;
    const field = new THREE.Mesh(new THREE.PlaneGeometry(fw,fh), grass); field.rotation.x=-Math.PI/2; field.rotation.z=angle; field.position.set(cx,ground(cx,cz)+.025,cz); field.receiveShadow=true; S.add(field);
    const rowGap = LOW ? 3.8 : 2.8, rowCount=Math.floor(fh/rowGap);
    for(let r=0;r<rowCount;r++) {
      const v=-fh/2+(r+.5)*rowGap, [x,z]=at(0,v), y=ground(x,z)+.12;
      const length=fw-5, row = new THREE.Mesh(new THREE.BoxGeometry(.52,.22,length),fieldMat);
      row.position.set(x,y,z); row.rotation.y=angle; row.castShadow=false; row.receiveShadow=true; S.add(row);
      if(!LOW && r%3===0) {
        for(let u=-fw/2+5;u<fw/2-4;u+=8) { const [px,pz]=at(u,v); put(cropB,new THREE.ConeGeometry(.42,.9,5),px,ground(px,pz)+.55,pz,rr(0,6.28),false); }
      }
    }
    // Bornes de clôture et trois fils horizontaux, espacés pour garder un rendu léger.
    for(const side of [-1,1]) for(let u=-fw/2;u<=fw/2;u+=8) {
      const [x,z]=at(u,side*fh/2), y=ground(x,z);
      put(wood,new THREE.BoxGeometry(.18,1.35,.18),x,y+.68,z,angle,false);
      if(u<fw/2-7) for(const h of [.48,.92]) put(woodDark,new THREE.BoxGeometry(8,.075,.09),...at(u+4,side*fh/2),y+h,angle,false);
    }
    for(const side of [-1,1]) for(let v=-fh/2;v<=fh/2;v+=8) {
      const [x,z]=at(side*fw/2,v), y=ground(x,z);
      put(wood,new THREE.BoxGeometry(.18,1.35,.18),x,y+.68,z,angle,false);
    }
  }

  // Haies, bosquets et petits rochers le long des parcelles et chemins secondaires.
  const shrubM=[mat(0x365c2c),mat(0x47713a),mat(0x6a843d)];
  const shrubGeo=new THREE.IcosahedronGeometry(1,1), rockGeo=new THREE.DodecahedronGeometry(1,0);
  for(let i=0,n=LOW?200:460;i<n;i++) {
    const x=rr(-2230,2230),z=rr(-2230,2230); if(!valid(x,z)) continue;
    const y=ground(x,z), scale=rr(1.1,2.7), shrub=new THREE.Mesh(shrubGeo,shrubM[Math.floor(rnd()*shrubM.length)]);
    shrub.position.set(x,y+scale*.55,z); shrub.scale.set(scale,scale*.72,scale*.9); shrub.rotation.y=rr(0,6.28); shrub.castShadow=!LOW; shrub.receiveShadow=true; S.add(shrub);
    if(i%5===0) { const rock=new THREE.Mesh(rockGeo,stone); rock.position.set(x+rr(-3,3),y+.45,z+rr(-3,3)); rock.scale.set(rr(.5,1.7),rr(.35,.9),rr(.6,1.4)); rock.rotation.set(rr(-.3,.3),rr(0,6.28),rr(-.3,.3)); rock.castShadow=true; S.add(rock); }
  }

  // Poteaux électriques ruraux avec traverses et câbles segmentés (sans collisions gênantes).
  const poleMat=woodDark, wireMat=new THREE.MeshStandardMaterial({color:0x25282b,roughness:.7,metalness:.25});
  const lines=[[-2200,-250,2200,-250],[-250,-2200,-250,2200],[600,-2150,600,2150]];
  for(const [x1,z1,x2,z2] of lines) {
    const dx=x2-x1,dz=z2-z1,len=Math.hypot(dx,dz),count=Math.floor(len/115),ux=dx/len,uz=dz/len;
    const poles=[];
    for(let i=0;i<=count;i++) {
      const t=i/count,x=x1+dx*t,z=z1+dz*t; if(!valid(x,z)) continue;
      const y=ground(x,z), poleH=8.5; poles.push([x,y,z]);
      put(poleMat,new THREE.CylinderGeometry(.13,.2,poleH,7),x,y+poleH/2,z,0,false);
      put(wood,new THREE.BoxGeometry(2.6,.18,.2),x,y+poleH-.5,z,Math.atan2(ux,uz),false);
      for(const side of [-1,0,1]) put(metal,new THREE.BoxGeometry(.1,.55,.1),x+side*ux*.9,y+poleH-.8,z+side*uz*.9,0,false);
    }
    for(let i=1;i<poles.length;i++) for(const side of [-1,0,1]) {
      const [ax,ay,az]=poles[i-1],[bx,by,bz]=poles[i],mx=(ax+bx)/2+side*uz*.9,mz=(az+bz)/2-side*ux*.9;
      const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(ax+side*uz*.9,ay+8,az-side*ux*.9),new THREE.Vector3(mx,(ay+by)/2+7.25,mz),new THREE.Vector3(bx+side*uz*.9,by+8,bz-side*ux*.9)]);
      const cable=new THREE.Mesh(new THREE.TubeGeometry(curve,8,.025,4,false),wireMat); S.add(cable);
    }
  }
  return { fields: fields.length, ruralProps: LOW ? 100 : 230 };
}
