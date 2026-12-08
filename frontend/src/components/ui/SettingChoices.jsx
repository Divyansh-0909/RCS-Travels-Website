import { useId } from "react";
import Icon from "@/components/icons/Icon.jsx";
import { mdiCheck } from "@mdi/js";
import SettingRow from "./SettingRow";

export default function SettingChoices({ label, value, options, onChange, className, tone }) {
    const name = useId();

    return (
        <div className={`flex w-full flex-col gap-4 ${className}`} role="radiogroup" aria-label={label}>
            {options.map(option => (
                <SettingRow
                    as="label"
                    key={option.value}
                    tone={tone}
                    className="cursor-pointer has-[:focus-visible]:outline-solid has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-focus"
                    trailing={
                        <span aria-hidden="true" className={`grid size-8 place-items-center rounded-full border transition-colors ${value === option.value ? "border-strong bg-strong text-on-strong" : "border-border bg-surface text-transparent"}`}>
                            <Icon path={mdiCheck} size={0.8} />
                        </span>
                    }
                >
                    <input className="sr-only" type="radio" name={name} value={option.value} checked={value === option.value} onChange={() => onChange(option.value)} />
                    <span lang={option.lang} className="block break-words text-lg font-medium">{option.label}</span>
                    <span lang={option.lang} className="block break-words text-base text-ink-muted">{option.description}</span>
                </SettingRow>
            ))}
        </div>
    );
}
