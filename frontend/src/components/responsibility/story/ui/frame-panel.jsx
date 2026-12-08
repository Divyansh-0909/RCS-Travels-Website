import { cn } from '@/components/responsibility/utils';

const rimClass = 'frame-panel-rim text-xs font-normal tracking-normal';

/*
 * A tray holding a filled panel, with the panel's title in the top rim and
 * optional actions in the bottom rim. Geometry adapted from the "frame"
 * variant of dashboardblocks card-style (MIT): 4px tray inset, inner radius
 * one step below the tray radius. Colors come from the RCS palette in story.css.
 * When as="button", every slot must contain only non-interactive phrasing
 * content. Put links, fields, or other actions in a section/div panel.
 */
export function FramePanel({ as: Component = 'section', label, aside, footer, className, rimClassName, bodyClassName, children, ...props }) {
  const Part = Component === 'button' ? 'span' : 'div';
  return <Component type={Component === "button" ? "button" : undefined} data-slot="frame-panel" className={cn('frame-panel', className)} {...props}>
    {(label || aside) && <Part className={cn(rimClass, rimClassName)}>{label}{aside}</Part>}
    <Part className={cn('frame-panel-body', bodyClassName)}>{children}</Part>
    {footer && <Part className={cn(rimClass, 'frame-panel-foot')}>{footer}</Part>}
  </Component>;
}
