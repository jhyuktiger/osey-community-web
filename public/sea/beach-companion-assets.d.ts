export type CompanionId='volleyball'|'dog'|'crab';
export type CompanionKind='ball'|'corgi'|'crab';
export type CompanionVector=[number,number,number];
export type CompanionJoint={name:string;parent?:string;pivot:CompanionVector;inner:[CompanionVector,CompanionVector];outer?:[CompanionVector,CompanionVector];limits?:CompanionVector};
export type CompanionAsset={url:string;kind?:CompanionKind;rotation?:CompanionVector;profile?:{joints:CompanionJoint[]};targetSize?:Partial<{x:number;y:number;z:number}>;maxTriangles?:number;maxTextureSize?:number};
export type CompanionPose={motion?:{gait?:{phase:number;amount:number;trot?:number}|null;pet?:number;greet?:number};position?:CompanionVector;rotation?:CompanionVector;joints?:Record<string,{position?:CompanionVector;rotation?:CompanionVector}>};
export type CompanionRig={root:any;metadata:{kind:CompanionKind;triangles:number;meshCount:number;textureSizes:{width:number;height:number}[];scale:number;rotation:number[];bounds:{min:number[];max:number[];size:number[]};jointNames:string[];rigged:boolean;embeddedSkin:boolean;clipNames:string[]};update(pose?:CompanionPose,time?:number,reduced?:boolean):void;dispose():void};
export const COMPANION_ASSETS:Readonly<Partial<Record<CompanionId,CompanionAsset>>>;
export const COMPANION_TARGETS:Readonly<Record<CompanionKind,{size:Partial<{x:number;y:number;z:number}>;pivot:string;triangles:number}>>;
/** Consumes an exclusively owned static or pre-rigged GLTF and its resources. */
export function createCompanionAssetRig(THREE:any,gltf:any,options:{kind:CompanionKind;rotation?:CompanionVector;profile?:{joints:CompanionJoint[]}|null;targetSize?:Partial<{x:number;y:number;z:number}>;maxTriangles?:number;maxTextureSize?:number}):CompanionRig;
export function createBeachCompanionAssets(THREE:any,options?:{parents?:Partial<Record<CompanionId,any>>;assets?:Partial<Record<CompanionId,CompanionAsset>>;loadAsset?:(url:string,id:CompanionId,signal?:AbortSignal)=>Promise<any>;onReady?:(id:CompanionId,rig:CompanionRig)=>void;onError?:(id:CompanionId,error:unknown)=>void}):{ready:Promise<void>;get(id:CompanionId):CompanionRig|null;update(time:number,dt:number,state?:{reduced?:boolean;states?:Partial<Record<CompanionId,CompanionPose>>}):void;dispose():void};
