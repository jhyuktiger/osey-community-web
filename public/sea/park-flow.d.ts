export type ParkFlowState={status?:string;phase?:string;progress?:number;available?:boolean};
export function parkFlowStage(state?:ParkFlowState):number|null;
export function renderParkFlow(element:Element|null,state:ParkFlowState):void;
