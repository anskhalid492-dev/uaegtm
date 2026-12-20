import { LifeBuoy } from "lucide-react";
import { SkylineArt } from "@/components/app/skyline-art";
import { Icon } from "@/components/ui";

export function SupportHeader({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <header className="relative flex flex-wrap items-center gap-4 overflow-hidden pb-4 pt-1">
      <div aria-hidden className="pointer-events-none absolute bottom-0 end-0 h-24 w-[520px] max-w-full bg-[radial-gradient(70%_100%_at_100%_100%,#d7eedf_0,rgb(215_238_223/0)_70%)]" />
      <SkylineArt className="absolute bottom-0 end-6 h-[84px] w-[220px] text-[#7cc29a] opacity-45 lg:h-[110px] lg:w-[300px] lg:opacity-75" />
      <span aria-hidden className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-green-tint text-brand-green sm:h-[52px] sm:w-[52px]">
        <Icon icon={LifeBuoy} className="h-6 w-6 sm:h-[26px] sm:w-[26px]" />
      </span>
      <div className="relative min-w-0 flex-1">
        <h1 className="text-[24px] font-semibold leading-tight tracking-tight sm:text-[30px]">{title}</h1>
        <p className="mt-1 max-w-[620px] text-[13px] text-muted sm:text-[14.5px]">{description}</p>
      </div>
      {action && <div className="relative">{action}</div>}
    </header>
  );
}
