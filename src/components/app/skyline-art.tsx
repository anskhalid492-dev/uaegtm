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

/**
 * The page-header skyline (UAEGTM's own drawing): soft filled towers in two depths over rolling dunes,
 * with the tall spire, a sail hotel, a frame and a ring museum. Colours come from `currentColor` at
 * low opacity so it stays a quiet backdrop. Decorative only.
 */
export function SkylineScene({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 720 170" preserveAspectRatio="xMaxYMax meet" fill="currentColor" className={cx("pointer-events-none", className)}>
      {/* Far towers */}
      <g opacity="0.28">
        <path d="M150 170V118h16v52zM172 170V96h20v74zM198 170v-58h14v58zM232 170V88l12-10 12 10v82zM262 170v-50h18v50zM300 170V80h22v90zM330 170v-66h16v66zM446 170V92h20v78zM472 170v-56h14v56zM536 170V74l10-8 10 8v96zM562 170v-44h18v44zM598 170V98h16v72zM642 170V84h22v86zM672 170v-52h14v52z" />
      </g>
      {/* Near towers */}
      <g opacity="0.5">
        <path d="M180 170v-40h22v40zM214 170V104h18v66z" />
        <path d="M244 170v-34h30v34zm6-26v-8h18v8z" />
        {/* Frame */}
        <path fillRule="evenodd" d="M352 170V96h34v74zm7-8h20V104h-20z" />
        {/* Sail hotel */}
        <path d="M402 170V92c18 8 28 32 28 60v18z" />
        <path d="M398 170V86h4v84z" />
        {/* Spire */}
        <path d="M486 170l4-38 3-40 2-30 2-30 1-22 1 22 2 30 2 30 3 40 4 38z" />
        <path d="M520 170V112h20v58zM546 170v-36h16v36z" />
        {/* Ring museum */}
        <path fillRule="evenodd" d="M572 170v-14c0-26 12-44 28-44s28 18 28 44v14zm14-14c0-15 6-28 14-28s14 13 14 28z" />
        <path d="M632 170v-48h18v48zM656 170V110l9-8 9 8v60zM682 170v-30h20v30z" />
      </g>
      {/* Dunes */}
      <path opacity="0.55" d="M0 170c90-26 170-30 260-14s170 12 250-6 150-16 210-2v22z" />
      <path opacity="0.8" d="M120 170c110-18 230-16 330-4s180 6 270-10v14z" />
    </svg>
  );
}

/** A page-header backdrop: a mint wash that fades in from the right, with the skyline at its foot. */
export function HeaderBand({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cx("pointer-events-none absolute inset-x-0 top-0 -z-10 overflow-hidden", className)}>
      <div className="absolute inset-0 bg-[radial-gradient(60%_120%_at_100%_0%,#dff1e6_0,rgb(223_241_230/0)_70%),linear-gradient(180deg,#f7fbf8,rgb(255_255_255/0))]" />
      <SkylineScene className="absolute bottom-0 end-0 h-[86%] w-[min(720px,70%)] text-[#7cc39a] max-sm:w-[110%] max-sm:opacity-60" />
      <div className="absolute inset-x-0 bottom-0 h-px bg-[linear-gradient(90deg,rgb(207_230_216/0),#cfe6d8_40%,#cfe6d8)]" />
    </div>
  );
}
