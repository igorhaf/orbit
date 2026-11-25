import type {ReactNode} from "react";

export interface SectionChoiceOption {
  id: string;
  content: ReactNode;
}

export function SectionChoiceGroup({
  ariaLabel,
  value,
  options,
  onChange,
  className,
  buttonClassName,
  selectedClassName,
  unselectedClassName,
}: {
  ariaLabel: string;
  value: string;
  options: SectionChoiceOption[];
  onChange: (id: string) => void;
  className?: string;
  buttonClassName?: string;
  selectedClassName?: string;
  unselectedClassName?: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className={className}>
      {options.map((option) => {
        const selected = value === option.id;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.id)}
            className={`${buttonClassName || ""} ${selected ? selectedClassName || "" : unselectedClassName || ""}`.trim()}
          >
            {option.content}
          </button>
        );
      })}
    </div>
  );
}
