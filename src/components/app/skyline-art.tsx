import { cx } from "@/components/ui";

/** Decorative UAE skyline line art (UAEGTM's own drawing, C-72). Always hidden from assistive tech. */
export function SkylineArt({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 640 220" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" preserveAspectRatio="xMaxYMax meet" className={cx("pointer-events-none", className)}>
      <path d="M0 219H640" />
      <path d="M40 219V150H62V219M48 150V138H56V150" />
      <path d="M78 219V120H104V219M84 132H98M84 146H98M84 160H98M84 174H98" />
      <path d="M118 219V164L132 150L146 164V219" />
      <path d="M162 219V96H190V219M168 108H184M168 122H184M168 136H184M168 150H184M176 96V80" />
      <path d="M206 219V140C206 128 230 128 230 140V219" />
      <path d="M246 219V118L262 104L278 118V219" />
      <path d="M300 219V176H318L322 120L326 176H344V219" />
      <path d="M352 219L362 182L366 120L370 70L373 22L376 70L380 120L384 182L394 219" />
      <path d="M366 120H380M370 70H376M362 182H384" />
      <path d="M408 219V132H436V219M414 144H430M414 158H430M414 172H430" />
      <path d="M452 219V108C452 92 480 92 480 108V219" />
      <path d="M496 219V150H520V219M502 162H514" />
      <path d="M534 219V84L548 70L562 84V219M540 98H556M540 112H556M540 126H556" />
      <path d="M576 219V156H600V219" />
      <path d="M612 219V128H634V219M618 140H628" />
    </svg>
  );
}
