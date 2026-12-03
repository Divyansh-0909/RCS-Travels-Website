import { useId } from 'react';
import { Popover, PopoverTrigger, PopoverContent } from './popover';
import { Info } from './icons';

/*
 * One choice from a short list, drawn as cards (adapted from the dashboardblocks
 * forms "Choice Cards" block, MIT). Native radios keep arrow-key selection and
 * form semantics; the card is the visible target.
 */
export function ChoiceCards({ name, legend, value, options, onChange, disabled, help, info }) {
  const id = useId(), helpId = help ? `${id}-help` : undefined;
  return <fieldset className="choice-cards" data-name={name} disabled={disabled} aria-describedby={helpId} aria-label={info ? legend : undefined}>
    <legend className="choice-legend">{legend} <span aria-hidden="true">*</span>{info && <ChoiceInfo label={`What ${legend.toLowerCase()} means`}>{info}</ChoiceInfo>}</legend>
    <div className="choice-grid">{options.map(([key, text, Icon]) => {
      const checked = value === key;
      return <label key={key} className="choice-card" data-checked={checked || undefined}>
        <input type="radio" className="choice-input" name={name} value={key} checked={checked} required onChange={() => onChange(key)} />
        <span className="choice-radio" aria-hidden="true" />
        {Icon && <Icon size={16} className="choice-icon" aria-hidden="true" />}
        <span className="choice-text">{text}</span>
      </label>;
    })}</div>
    {help && <p id={helpId} className="field-help">{help}</p>}
  </fieldset>;
}

/* A small "i" beside a legend: opens on hover or focus, and on tap for touch screens. */
function ChoiceInfo({ label, children }) {
  return <Popover>
    <PopoverTrigger openOnHover delay={120} closeDelay={80} type="button" className="choice-info" aria-label={label}><Info size={14} aria-hidden="true" /></PopoverTrigger>
    <PopoverContent side="top" align="start" className="choice-info-popup w-72 gap-2 p-3">{children}</PopoverContent>
  </Popover>;
}
