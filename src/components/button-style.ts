const variants = {
  primary: "bg-ink px-5 text-panel",
  outline: "border-[1.5px] border-ink px-5 text-ink",
  text: "text-ink",
  danger: "bg-danger px-5 text-panel",
};

export function buttonStyle(variant: keyof typeof variants) {
  return `inline-flex h-12 items-center justify-center rounded-control text-body font-bold ${variants[variant]}`;
}
