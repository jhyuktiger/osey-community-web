import { MINING_INSTALLATION } from './mining-rules.js';

/** Three exhibit bays share one narrow rear wall and a clear reading aisle. */
export function createMuseumInstallation(THREE,{root,place,group,mesh,box,rounded,board,craft,gold,unitBox,unitCylinder,unitSphere,limestone,porcelain,seaBlue,driftwood,blueInk,woodInk,warmWhite}) {
  const layout=MINING_INSTALLATION.museum;
  const wall=place(root,'OseyBitcoinMuseumWall',layout.x,layout.z);wall.rotation.y=Math.PI;
  box(wall,'OseyMuseumWallShell',limestone,0,.965,0,layout.width,layout.height+.19,layout.depth);
  box(wall,'OseyMuseumDisplayBacking',blueInk,0,1.10,.092,3.18,1.65,.022);
  rounded(wall,'OseyMuseumWallCrown',seaBlue,0,1.984,0,3.34,.158,.293);
  craft.repeat(wall,'OseyMuseumBrassRails',unitCylinder,gold,[-1.592,-.515,.515,1.592].map(x=>[x,1.095,.109,.022,1.645,.022]));
  craft.repeat(wall,'OseyMuseumWallLights',unitSphere,warmWhite,[-1.03,0,1.03].map(x=>[x,1.98,.148,.062,.035,.018]));
  box(wall,'OseyMuseumCopperReveal',driftwood,0,.261,.102,3.18,.028,.036);
  box(wall,'OseyMuseumReadingLight',warmWhite,0,1.905,.106,3.12,.016,.027);
  const targets=[];
  for(const [index,entry] of layout.panels.entries()){
    const panel=group(wall,'OseyMuseumPanel'+entry.id[0].toUpperCase()+entry.id.slice(1),(index-1)*1.03,1.10,.105);
    panel.userData.oseyMiningInfo=entry.id;panel.userData.oseyMuseumPanel=true;
    rounded(panel,'OseyMuseumPanelFrame',seaBlue,0,0,0,.972,1.56,.033);
    rounded(panel,'OseyMuseumPanelFace',porcelain,0,0,.024,.904,1.476,.025);
    box(panel,'OseyMuseumPanelRule',woodInk,0,.348,.043,.752,.014,.012);
    board(panel,'OseyMuseumTitle'+index,entry.title,0,.531,.043,.80,.246,{depth:.019});
    targets.push(panel);
  }
  const up=new THREE.Vector3(0,1,0);
  function line(parent,name,a,b,mat=blueInk,radius=.012,z=.068){
    const delta=new THREE.Vector3(b[0]-a[0],b[1]-a[1],0),length=delta.length();
    const item=mesh(parent,name,unitCylinder,mat,(a[0]+b[0])/2,(a[1]+b[1])/2,z,radius,length,radius);
    item.quaternion.setFromUnitVectors(up,delta.normalize());return item;
  }

  const peers=[[-.30,.089],[.30,.119],[.018,.233],[-.24,-.33],[.24,-.28],[-.026,-.077]];
  const edges=[[0,2],[2,1],[1,4],[4,3],[3,0],[0,5],[1,5],[3,5],[4,5]];
  for(const [a,b] of edges)line(targets[0],'OseyMuseumPeerLink',peers[a],peers[b],blueInk,.013);
  for(const [index,[x,y]] of peers.entries()){
    mesh(targets[0],'OseyMuseumPeerCollar'+index,unitSphere,index===5?woodInk:blueInk,x,y,.078,.078,.078,.023);
    mesh(targets[0],'OseyMuseumPeerCore'+index,unitSphere,index===5?warmWhite:porcelain,x,y,.10,.040,.040,.021);
  }
  const pulses=[0,1].map(index=>mesh(targets[0],'OseyMuseumFlowPoint'+index,unitSphere,woodInk,0,0,.121,.029,.029,.029));

  box(targets[1],'OseyMuseumHeaderOutline',driftwood,0,-.035,.072,.666,.56,.045);
  box(targets[1],'OseyMuseumHeaderInterior',blueInk,0,-.035,.099,.606,.50,.029);
  const cells=[];
  for(let row=0;row<3;row++)for(let column=0;column<3;column++){
    cells.push([(column-1)*.171,.122-row*.157,.122,.126,.105,.019,[],row===column?0xffc76d:0xffffff]);
  }
  craft.repeat(targets[1],'OseyMuseumHashCell',unitBox,porcelain,cells);
  for(let index=0;index<3;index++)box(targets[1],'OseyMuseumTransactionLine',index===0?woodInk:blueInk,-index*.035,-.382-index*.079,.071,.62-index*.07,.024,.019);

  line(targets[2],'OseyMuseumHistorySpine',[-.25,.214],[-.25,-.48],blueInk,.016);
  for(const [index,year] of ['2008','2009','2021'].entries()){
    const y=.199-index*.325;
    mesh(targets[2],'OseyMuseumHistoryPoint'+index,unitSphere,index===1?woodInk:blueInk,-.25,y,.087,.055,.055,.028);
    line(targets[2],'OseyMuseumHistoryTick',[-.25,y],[-.14,y],index===1?woodInk:blueInk,.012);
    board(targets[2],'OseyMuseumHistoryYear'+year,year,.105,y,.062,.425,.188,{depth:.017});
  }
  return {
    getInfoTargets(){return targets;},
    update(clock,reduced){
      for(let index=0;index<pulses.length;index++){
        const pulse=pulses[index];pulse.visible=!reduced;if(reduced)continue;
        const progress=((clock*.62+index*2.7)%edges.length+edges.length)%edges.length,edge=edges[Math.floor(progress)],a=peers[edge[0]],b=peers[edge[1]],t=progress%1;
        pulse.position.set(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,.121);
      }
    },
  };
}
