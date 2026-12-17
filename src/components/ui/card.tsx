import { cx } from "./cx";

/**
 * Grouped content with an optional title, description and footer (one action).
 * `selected` marks the recommended or chosen card with a 2px green border; layout doesn't shift.
 * Use Panel for page sections with a header bar; Card for choices and summaries side by side.
 */
export function Card({
  title,
  description,
  children,
  footer,
  selected = false,
  as: Tag = "div",
  className,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  selected?: boolean;
  as?: "div" | "section" | "article" | "li";
  className?: string;
}) {
  return (
    <Tag className={cx("flex flex-col gap-3 rounded bg-white", selected ? "border-2 border-brand-green p-[1.1875rem]" : "border border-line p-5", className)}>
      {(title || description) && (
        <div>
          {title && <h3 className="text-base font-semibold">{title}</h3>}
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
      )}
      {children}
      {footer && <div className="mt-auto pt-1">{footer}</div>}
    </Tag>
  );
}
