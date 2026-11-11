export type PanelScope={advance(name:string|null,id?:unknown):void;capture():()=>boolean};
export function createPanelScope():PanelScope;
