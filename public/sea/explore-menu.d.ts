export type ExploreCategory = 'places' | 'play' | 'settings';
export type ExploreAtmosphere = 'day' | 'sunset' | 'night';
type MenuItemBase = { id: string; label: string; description?: string };
export type ExploreMenuItem = MenuItemBase & (
  | { kind: 'action'; action: string; pressed?: boolean }
  | { kind: 'go'; go: 'dock' | 'bench' | 'shore' | 'mining' | 'sled'; current: boolean }
  | { kind: 'atmosphere'; atmosphere: ExploreAtmosphere; pressed: boolean }
);
export type ExploreMenuOptions = {
  atmosphere?: ExploreAtmosphere;
  visiting?: boolean;
  hasMiningGlow?: boolean;
  soundEnabled?: boolean;
  museumResume?: boolean;
  inboxLabel?: string;
  currentPlace?: string | null;
};
export type ExploreMenuModel = {
  category: ExploreCategory;
  categories: { id: ExploreCategory; label: string; selected: boolean }[];
  direct: ExploreMenuItem[];
  sections: { id: string; label: string; items: ExploreMenuItem[] }[];
};
export function getExploreMenuModel(category?: string | null, options?: ExploreMenuOptions): ExploreMenuModel;
export function renderExploreMenu(options: ExploreMenuOptions & {
  body: HTMLElement;
  category?: string | null;
  onCategory: (category: ExploreCategory) => void;
  createAction: (action: string, label: string, className?: string) => HTMLButtonElement;
}): ExploreMenuModel;
