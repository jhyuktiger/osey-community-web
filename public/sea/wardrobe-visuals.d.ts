import type { WardrobeAppearance } from './wardrobe.js';
export function createWardrobeVisuals(THREE:any,options:{scene:any;groundHeightAt?:(x:number,z:number)=>number}):{
 attachAvatar(id:string,root:any):void;removeAvatar(id:string):void;setAppearance(id:string,value:WardrobeAppearance|unknown):void;
 attachBoat(id:string,group:any,ownerId:string):void;removeBoat(id:string):void;
 update(time:number,state?:{paused?:boolean;reduced?:boolean;players?:{id:string;x:number;z:number;rotation:number;moving:boolean;grounded?:boolean;surface?:string}[]}):void;
 forgetAppearance(id:string):void;dispose():void;
};
