import test from 'node:test';
import assert from 'node:assert/strict';
// @ts-expect-error Browser Three.js module.
import * as T from '../public/sea/vendor/three.module.js';
// @ts-expect-error Production browser scene.
import {createMiningSite} from '../public/sea/mining-site.js';
import {MINING_INSTALLATION} from '../public/sea/mining-rules.js';
import {groundHeightAt} from '../public/sea/harbor-layout.js';

test('park trim stays within the surveyed entry posts and planted borders',()=>{
  const scene=new T.Scene(), site=createMiningSite(T,{scene,groundHeightAt});
  try {
    scene.updateMatrixWorld(true);
    // Check every transformed vertex. A shared unit mesh alone is not the visible footprint.
    const matrix=new T.Matrix4(), point=new T.Vector3();
    for(const [name,footprints] of [
      ['OseyBitcoinParkEntrance',MINING_INSTALLATION.entryPosts],
      ['OseyBitcoinParkFlowerbeds',MINING_INSTALLATION.planters],
    ] as const){
      const area=scene.getObjectByName(name);
      let instances=0;
      area.traverse((mesh:any)=>{
        if(!mesh.isMesh)return;
        const vertices=mesh.geometry.attributes.position;
        for(let i=0;i<(mesh.isInstancedMesh ? mesh.count : 1);i++){
          matrix.identity();
          if(mesh.isInstancedMesh){mesh.getMatrixAt(i,matrix);instances++;}
          matrix.premultiply(mesh.matrixWorld);
          for(let v=0;v<vertices.count;v++){
            point.fromBufferAttribute(vertices,v).applyMatrix4(matrix);
            if(point.y-groundHeightAt(point.x,point.z)>2.2)continue;
            assert.ok(footprints.some(p=>Math.hypot(p.x-point.x,p.z-point.z)<=p.radius+.001),mesh.name);
          }
        }
      });
      assert.ok(instances>0,name);
    }
  }finally{site.dispose();}
});

test('park trim reuses static batches, respects roof fading and disposes each instance buffer once',()=>{
  const scene=new T.Scene(),site=createMiningSite(T,{scene,groundHeightAt});
  const disposals=new Map<string,number>();
  try{
    site.update(1,.016);
    let meshes=0,triangles=0;
    scene.traverseVisible((item:any)=>{
      assert.ok(!item.isLight,'The park needs no additional light sources');
      if(!item.isMesh)return;
      meshes++;
      triangles+=(item.geometry.index?.count??item.geometry.attributes.position.count)/3*(item.isInstancedMesh?item.count:1);
      if(!item.isInstancedMesh)return;
      disposals.set(item.uuid,0);
      item.addEventListener('dispose',()=>disposals.set(item.uuid,disposals.get(item.uuid)!+1));
    });
    assert.ok(meshes<=262 && triangles<68000,'Idle park stays within the mobile scene budget');
    for(const name of ['OseyParkPendantGlass','OseyParkPendantHardware','OseyParkSignHangers','OseyParkRoofSeam']){
      const batch=scene.getObjectByName(name);
      assert.ok(batch.isInstancedMesh&&batch.userData.oseyParkRoof,name);
      const version=batch.instanceMatrix.version;
      site.update(65,.016,{reduced:true});
      assert.equal(batch.instanceMatrix.version,version);
    }
  }finally{site.dispose();site.dispose();}
  assert.ok(disposals.size>0&&[...disposals.values()].every(count=>count===1));
});
