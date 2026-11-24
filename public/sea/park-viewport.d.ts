export type ParkHudRect = { left:number; right:number; top:number; bottom:number };
export function chooseParkViewport(options?:{width?:number;height?:number;obstacles?:readonly unknown[];gutter?:number}):ParkHudRect;
