import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

const CollapsibleFormSection = ({
  title,
  subtitle = "",
  badge = "",
  defaultOpen = true,
  collapsible = true,
  actions = null,
  children,
  className = "",
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <section className={`erp-form-section ${className}`}>
      <div className="erp-form-section-header">
        <button
          type="button"
          onClick={() => {
            if (collapsible) setIsOpen((prev) => !prev);
          }}
          className={`flex flex-1 items-center gap-2.5 text-left ${collapsible ? "cursor-pointer" : "cursor-default"}`}
          aria-expanded={isOpen}
        >
          <span className="text-sm font-bold text-slate-800 dark:text-slate-100">{title}</span>
          {badge ? (
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-blue-950/60 dark:text-blue-300">
              {badge}
            </span>
          ) : null}
          {subtitle ? (
            <span className="hidden text-xs font-normal text-slate-500 sm:inline dark:text-slate-400">
              {subtitle}
            </span>
          ) : null}
        </button>

        <div className="flex items-center gap-2">
          {actions}
          {collapsible ? (
            <button
              type="button"
              onClick={() => setIsOpen((prev) => !prev)}
              className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-700"
              aria-label={isOpen ? `Collapse ${title}` : `Expand ${title}`}
            >
              <ChevronDown
                size={16}
                className={`transition-transform duration-200 ${isOpen ? "rotate-180" : "rotate-0"}`}
              />
            </button>
          ) : null}
        </div>
      </div>

      {isOpen ? <div className="p-4 erp-animate-section">{children}</div> : null}
    </section>
  );
};

export default CollapsibleFormSection;
