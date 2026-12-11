import { isValidElement } from "react";
import { Tooltip } from "@base-ui/react/tooltip";
import "./hover-label.css";

/**
 * Names an icon-only control on hover and keyboard focus, in the outline Badge's pill.
 * Wrap the control: <HoverLabel label="Settings" side="right"><Link … /></HoverLabel>.
 * The control keeps its own aria-label; the pill only shows that name to sighted users.
 * Touch never opens it: Base UI tooltips ignore touch hover.
 */
export default function HoverLabel({ label, side = "top", align = "center", sideOffset = 8, delay, closeDelay, disabled = false, children }) {
  if (!label || !isValidElement(children)) return children;
  return (
    <Tooltip.Root disableHoverablePopup>
      <Tooltip.Trigger render={children} delay={delay} closeDelay={closeDelay} disabled={disabled} />
      <Tooltip.Portal>
        <Tooltip.Positioner side={side} align={align} sideOffset={sideOffset} collisionPadding={8} className="z-[190]">
          <Tooltip.Popup className="hover-label">{label}</Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/** Neighbouring labels share one delay: after the first opens, the next swaps in at once. */
export function HoverLabelGroup({ delay = 350, closeDelay = 0, children }) {
  return <Tooltip.Provider delay={delay} closeDelay={closeDelay}>{children}</Tooltip.Provider>;
}
