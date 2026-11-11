export const SEA_HOME_URL: 'https://osey.app/';
export type SeaExitReason = 'cancel' | 'confirm' | 'escape' | 'backdrop' | 'destroy' | string;
export function createSeaExitGuard(options:{
  document?:Document;
  mount?:HTMLElement;
  onConfirmNavigate:(url:typeof SEA_HOME_URL)=>void;
  onHomeRequest?:(link:HTMLAnchorElement)=>boolean|void;
  onOpen?:(context:{trigger:HTMLElement|null})=>boolean|void;
  onClose?:(context:{reason:SeaExitReason})=>void;
  canClose?:(reason:SeaExitReason)=>boolean|void;
}):{open(trigger?:HTMLElement|null):boolean;close(reason?:SeaExitReason):boolean;isOpen():boolean;destroy():void};
