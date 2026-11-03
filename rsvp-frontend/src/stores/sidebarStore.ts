import { create } from 'zustand';

/**
 * The sidebar exists at every breakpoint; on small screens it becomes a
 * slide-over drawer driven by this flag (§4.3 rule 1).
 */
interface SidebarState {
  open: boolean;
  setOpen: (open: boolean) => void;
  toggle: () => void;
  close: () => void;
}

export const useSidebarStore = create<SidebarState>((set, get) => ({
  open: false,
  setOpen: (open) => set({ open }),
  toggle: () => set({ open: !get().open }),
  close: () => set({ open: false }),
}));
