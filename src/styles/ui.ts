const buttonBase =
  "inline-flex items-center min-h-11 px-3.5 py-1.5 border-3 border-ink rounded-[14px] shadow-hard text-[0.98rem] no-underline transition-transform duration-120 active:translate-0.5 active:shadow-press motion-reduce:transition-none"

const ButtonTones = {
  plain: "bg-card aria-[pressed=false]:bg-snow",
  primary: "bg-sky text-white",
  done: "bg-mint text-ink",
  warn: "bg-pink text-white"
} as const

export const button = (tone: keyof typeof ButtonTones = "plain", gap = "gap-1.5") =>
  `${buttonBase} ${ButtonTones[tone]} ${gap}`

const press =
  "transition-transform duration-120 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none"

export const ui = {
  icon: "flex-none size-[22px]",
  press,
  dialogHost: "contents print:hidden",
  dialogBackdrop: "fixed inset-0 bg-ink/45",
  dialogViewport: "fixed inset-0 grid place-items-center p-4",
  dialog:
    "flex flex-col gap-3 w-[min(440px,100%)] max-h-full overflow-auto p-5 border-3 border-ink rounded-[22px] bg-card shadow-hard-8 text-ink",
  dialogTitle: "m-0 font-display text-[1.6rem] text-balance",
  dialogText: "m-0 text-muted",
  dialogImage: "w-full aspect-square border-3 border-ink rounded-[14px]",
  dialogActions: "flex flex-wrap gap-2.5",
  grid: "grid grid-cols-[repeat(auto-fill,minmax(230px,1fr))] gap-[22px] narrow:grid-cols-2 narrow:gap-3.5",
  card: "relative flex flex-col gap-2 p-2.5 border-3 border-ink rounded-[20px] shadow-hard-5 text-left transition-transform duration-150 hover:-rotate-[1.2deg] hover:-translate-y-0.5 active:rotate-0 active:translate-[3px] active:shadow-hard-2 motion-reduce:transition-none narrow:p-2 narrow:rounded-2xl narrow:shadow-hard-3",
  thumb: "relative aspect-square max-w-full overflow-hidden rounded-xl bg-white",
  thumbLayer: "absolute inset-0 size-full",
  cardName: "px-1 font-display text-[1.25rem] leading-[1.1] narrow:text-[1.05rem]",
  cardDate: "px-1 text-muted text-[0.85rem]",
  empty: "py-10 text-muted text-center",
  hideScrollbar: "[scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
} as const
