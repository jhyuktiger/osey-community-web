export type MiningExhibitId='work'|'nodes'|'chain';
export type MiningExhibit=Readonly<{id:MiningExhibitId;step:number;label:string;title:string;summary:string;detail:string;source:string}>;
export const MINING_EXHIBITS:readonly MiningExhibit[];
export function miningExhibit(id:unknown):MiningExhibit;
