import { cn } from '@/components/responsibility/utils';

/*
 * A tray holding a filled panel, with the panel's title in the top rim and
 * optional actions in the bottom rim. Geometry adapted from the "frame"
 * variant of dashboardblocks card-style (MIT): 4px tray inset, inner radius
 * one step below the tray radius. Colors come from the RCS palette in story.css.
 */
export function FramePanel({ as: Component = 'section', label, aside, footer, className, rimClassName, bodyClassName, children, ...props }) {
  return <Component data-slot="frame-panel" className={cn('frame-panel', className)} {...props}>
    {(label || aside) && <div className={cn('frame-panel-rim', rimClassName)}>{label}{aside}</div>}
    <div className={cn('frame-panel-body', bodyClassName)}>{children}</div>
    {footer && <div className="frame-panel-rim frame-panel-foot">{footer}</div>}
  </Component>;
}
