// Reusable theme-aware class strings matching the app's design system
// Using custom Tailwind CSS variables defined in globals.css 
// (e.g. bg-surface, text-text-primary, border-border-base)

export const card = "bg-surface rounded-2xl border border-border-base p-6";
export const cardHeader = "text-xs font-semibold tracking-wider text-text-tertiary uppercase mb-2";
export const metric = "text-3xl font-bold text-text-primary";
export const subMetric = "text-sm text-text-secondary mt-1";

export const tableContainer = "bg-surface-highlight rounded-2xl border border-border-base overflow-hidden";
export const tableHeader = "text-left px-4 py-3 text-[10px] font-black tracking-widest text-text-tertiary uppercase bg-surface-hover";
export const tableRow = "border-t border-border-base hover:bg-surface-hover transition-colors";
export const tableCell = "px-4 py-3 text-sm text-text-primary font-medium";

export const input = "w-full px-4 py-3 rounded-xl border border-border-base bg-surface-highlight text-text-primary text-sm placeholder:text-text-tertiary focus:outline-none focus:border-brand-primary transition-colors";
export const modal = "bg-surface rounded-[2rem] border border-border-base p-8 shadow-2xl relative overflow-hidden";
export const modalOverlay = "fixed inset-0 bg-black/80 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-in fade-in zoom-in-95 duration-200";

export const pageTitle = "text-3xl font-bold tracking-tight text-text-primary drop-shadow-sm";
export const pageSubtitle = "text-xs tracking-wider text-text-tertiary font-medium uppercase mt-1";
export const bodyText = "text-text-secondary font-medium";
export const mutedText = "text-text-tertiary";

export const filterPill = "px-4 py-2 rounded-full text-xs font-bold transition-all border";
export const filterPillActive = "bg-text-primary text-app-bg border-text-primary";
export const filterPillInactive = "bg-surface-highlight text-text-tertiary border-border-base hover:bg-surface-hover hover:text-text-primary";
export const filterBar = "flex bg-surface-highlight rounded-lg border border-border-base p-1";

export const badge = {
    blue: "bg-blue-500/10 text-blue-500 border-blue-500/20",
    green: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    emerald: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
    red: "bg-rose-500/10 text-rose-500 border-rose-500/20",
    rose: "bg-rose-500/10 text-rose-500 border-rose-500/20",
    amber: "bg-amber-500/10 text-amber-500 border-amber-500/20",
    orange: "bg-orange-500/10 text-orange-500 border-orange-500/20",
    purple: "bg-purple-500/10 text-purple-500 border-purple-500/20",
    gray: "bg-surface-highlight text-text-secondary border-border-base",
};

export const button = {
    primary: "bg-brand-primary text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-brand-primary/90 transition shadow-lg shadow-brand-primary/20",
    secondary: "px-4 py-2 rounded-xl border border-border-base text-text-secondary text-sm font-bold hover:bg-surface-hover hover:text-text-primary transition",
    danger: "bg-brand-rose text-white px-4 py-2 rounded-xl text-sm font-bold hover:bg-brand-rose/90 transition shadow-lg shadow-brand-rose/20",
};
