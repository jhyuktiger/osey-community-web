/** Static trim stays in its own camera-fade group, with one draw per finish. */
export function createParkCraft(THREE, {mesh, profile, rounded, unitBox, unitCylinder, unitSphere, unitOctahedron, seaBlue, porcelain, gold, driftwood, warmWhite}) {
  const batches = [];
  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  function repeat(parent, name, shape, finish, placements) {
    const pieces = new THREE.InstancedMesh(shape, finish, placements.length);
    pieces.name = name;
    pieces.receiveShadow = true;
    placements.forEach(([x,y,z, sx,sy,sz, rotation = [], color], i) => {
      pose.position.set(x,y,z);
      pose.scale.set(sx,sy,sz);
      pose.rotation.set(rotation[0] ?? 0, rotation[1] ?? 0, rotation[2] ?? 0);
      pose.updateMatrix();
      pieces.setMatrixAt(i,pose.matrix);
      if (color !== undefined) pieces.setColorAt(i,tint.setHex(color));
    });
    parent.add(pieces);
    batches.push(pieces);
    return pieces;
  }

  // Elliptical shoulders meet a level lintel. Keep the surveyed post centres
  // and the open centre of the arch clear for the walking camera.
  function arch(halfWidth, top, foot) {
    const edge = [[-halfWidth,foot]];
    for (let i=0; i<=12; i++) {
      const a=i*Math.PI/24;
      edge.push([-1.89-(halfWidth-1.89)*Math.cos(a), 2.56+(top-2.56)*Math.sin(a)]);
    }
    return [...edge, ...edge.slice().reverse().map(([x,y])=>[-x,y])];
  }
  function portal(entrance) {
    const frame = profile([...arch(2.92,3.98,-.04), ...arch(2.68,3.22,-.04).reverse()],.184);
    mesh(entrance,'OseyParkGatewayFrame',frame,porcelain,0,0,0).castShadow = true;
    const reveal = profile([...arch(2.865,3.93,.07), ...arch(2.735,3.29,.07).reverse()],.022);
    repeat(entrance,'OseyParkGatewayReveal',reveal,seaBlue,[-.102,.102].map(z=>[0,0,z,1,1,1]));
    rounded(entrance,'OseyParkEnamelBezel',gold,0,3.614,0,3.78,.629,.239);
    const timber = [], collars = [], glass = [], stars = [];
    for (const side of [-1,1]) {
      const x = side * 2.8;
      timber.push([x,1.16,0,.176,2.34,.236]);
      for (const y of [.16,.27,2.26,2.34]) collars.push([x,y,0,.153,.048,.153]);
      // Two-sided portholes sit in the solid shoulders of the arch.
      for (const face of [-1,1]) {
        collars.push([side*2.21,3.51,face*.137,.17,.064,.17,[Math.PI/2]]);
        glass.push([side*2.21,3.51,face*.168,.132,.132,.048]);
        stars.push([x,2.61,face*.12,.059,.127,.031]);
      }
    }
    repeat(entrance,'OseyParkEntryTimberBand',unitBox,driftwood,timber);
    repeat(entrance,'OseyParkPortlightRims',unitCylinder,gold,collars);
    repeat(entrance,'OseyParkPortlightGlass',unitSphere,warmWhite,glass);
    repeat(entrance,'OseyParkEntryStars',unitOctahedron,gold,stars);
  }

  function canopy(pavilion, fascia, roofHeight) {
    const roof = (name, shape, finish, placements) => {
      repeat(pavilion,name,shape,finish,placements).userData.oseyParkRoof = true;
    };
    roof('OseyParkRoofSeam',fascia,porcelain,[-1.39,-.84,-.28,.28,.84,1.39].map(z=>[0,0,z,1,1,1]));
    roof('OseyMiningPavilionFascia',fascia,driftwood,[-1.698,1.698].map(z=>[0,-.056,z,1,1,1]));
    const brass = [], lights = [];
    for (const x of [-1.47,1.47]) {
      for (const z of [-1.40,1.40]) {
        const eave = roofHeight(x)-.13;
        brass.push([x,eave-.086,z,.018,.23,.018], [x,eave-.184,z,.112,.057,.112], [x,eave-.413,z,.071,.044,.071]);
        lights.push([x,eave-.302,z,.103,.138,.103]);
      }
    }
    // Frosted pendants use a constant warm finish, with no extra point lights.
    roof('OseyParkPendantHardware',unitCylinder,gold,brass);
    roof('OseyParkPendantGlass',unitSphere,warmWhite,lights);
    roof('OseyParkSignHangers',unitCylinder,driftwood,[-.78,.78].map(x=>{
      const length = roofHeight(x)-.117-2.86;
      return [x,2.86+length/2,-1.42,.027,length,.027];
    }));
  }

  function compass(courtCrown) {
    const ticks = [], bulbs = [];
    for (let i=0; i<32; i++) {
      const a = i*Math.PI/16, x = Math.sin(a), z = Math.cos(a);
      const cardinal = i%4===0;
      ticks.push([x*2.447,.128,z*2.447,cardinal ? .081 : .032,.013,cardinal ? .239 : .105,[0,a,0]]);
      if (i%2===1) bulbs.push([x*2.598,.011,z*2.598,.049,.049,.033,[0,a,0]]);
    }
    repeat(courtCrown,'OseyParkCompassInlay',unitBox,gold,ticks);
    repeat(courtCrown,'OseyParkCompassLamps',unitOctahedron,warmWhite,bulbs);
  }
  return {repeat, portal, canopy, compass, dispose(){for (const batch of batches) batch.dispose();}};
}
