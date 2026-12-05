import { forwardRef, useId } from 'react';
import MdiIcon from '@mdi/react';
import * as mdi from '@mdi/js';

const files = import.meta.glob('../../../../shared/icons/*.svg', { query: '?raw', import: 'default', eager: true });
const artwork = Object.fromEntries(Object.entries(files).map(([file, svg]) => [
  file.slice(file.lastIndexOf('/') + 1, -4),
  svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>')),
]));

export const Icon = forwardRef(function Icon({ name, size = 24, color, children, ...props }, ref) {
  const id = useId();
  const markup = artwork[name].replaceAll('scheduled-ride-car', id).replaceAll('map-off-gap', id);

  return (
    <svg ref={ref} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"
      width={size} height={size} fill="none" color={color}
      aria-hidden="true" focusable="false" data-rcs-icon={name} {...props}>
      {/* Only the SVG files bundled with the application provide this markup. */}
      <g dangerouslySetInnerHTML={{ __html: markup }} />
      {children}
    </svg>
  );
});

const replacements = new Map([
  [mdi.mdiAccount, 'user'],
  [mdi.mdiAccountOutline, 'user'],
  [mdi.mdiAccountCircle, 'user-circle-solid'],
  [mdi.mdiAccountCircleOutline, 'user-circle'],
  [mdi.mdiAccountGroup, 'group'],
  [mdi.mdiAccountKey, 'admin-solid'],
  [mdi.mdiAccountKeyOutline, 'admin'],
  [mdi.mdiAlertCircleOutline, 'alert'],
  [mdi.mdiAlertOutline, 'alert'],
  [mdi.mdiArrowDown, 'arrow-down'],
  [mdi.mdiArrowLeft, 'arrow-left'],
  [mdi.mdiArrowRight, 'arrow-right'],
  [mdi.mdiBookmarkOutline, 'bookmark'],
  [mdi.mdiCalendarMonthOutline, 'calendar'],
  [mdi.mdiCalendarRange, 'calendar'],
  [mdi.mdiCar, 'car'],
  [mdi.mdiCarClock, 'scheduled-ride'],
  [mdi.mdiCarOutline, 'car'],
  [mdi.mdiCheck, 'check'],
  [mdi.mdiChevronDown, 'down'],
  [mdi.mdiChevronLeft, 'left'],
  [mdi.mdiChevronRight, 'right'],
  [mdi.mdiChevronUp, 'up'],
  [mdi.mdiCircleOutline, 'circle'],
  [mdi.mdiClipboardCheckOutline, 'document-check'],
  [mdi.mdiClockOutline, 'clock'],
  [mdi.mdiClockTimeFourOutline, 'clock'],
  [mdi.mdiClose, 'cross'],
  [mdi.mdiCog, 'settings-solid'],
  [mdi.mdiCogOutline, 'settings'],
  [mdi.mdiContentCopy, 'copy'],
  [mdi.mdiContentSaveOutline, 'download'],
  [mdi.mdiCrosshairs, 'crosshair'],
  [mdi.mdiDotsHorizontal, 'more-horizontal'],
  [mdi.mdiEarth, 'web'],
  [mdi.mdiEmailOutline, 'mail'],
  [mdi.mdiFileDocument, 'document'],
  [mdi.mdiFilterVariant, 'filter'],
  [mdi.mdiHelpCircle, 'help-solid'],
  [mdi.mdiHelpCircleOutline, 'help'],
  [mdi.mdiHistory, 'history'],
  [mdi.mdiHome, 'home-solid'],
  [mdi.mdiHomeOutline, 'home'],
  [mdi.mdiInboxOutline, 'inbox'],
  [mdi.mdiInformation, 'info'],
  [mdi.mdiInformationOutline, 'info'],
  [mdi.mdiKeyboardBackspace, 'arrow-left'],
  [mdi.mdiLoading, 'spinner'],
  [mdi.mdiLock, 'lock'],
  [mdi.mdiLogout, 'logout'],
  [mdi.mdiMagnify, 'search'],
  [mdi.mdiMagnifyClose, 'cross'],
  [mdi.mdiMapMarkerOffOutline, 'map-off'],
  [mdi.mdiMapMarkerRadius, 'map'],
  [mdi.mdiMenu, 'hamburger'],
  [mdi.mdiMessageTextOutline, 'chat'],
  [mdi.mdiOpenInNew, 'external-link'],
  [mdi.mdiPencil, 'pencil'],
  [mdi.mdiPhone, 'phone'],
  [mdi.mdiPlus, 'plus'],
  [mdi.mdiProgressClock, 'progress-clock'],
  [mdi.mdiRefresh, 'refresh'],
  [mdi.mdiRobotOutline, 'robot'],
  [mdi.mdiShareVariant, 'share'],
  [mdi.mdiShieldCheck, 'shield-solid'],
  [mdi.mdiShieldCheckOutline, 'shield'],
  [mdi.mdiSortCalendarAscending, 'sort-ascending'],
  [mdi.mdiSortCalendarDescending, 'sort-descending'],
  [mdi.mdiTextBoxCheck, 'document-check-solid'],
  [mdi.mdiTextBoxCheckOutline, 'document-check'],
  [mdi.mdiTrashCanOutline, 'trash'],
  [mdi.mdiTrayArrowDown, 'download'],
  [mdi.mdiTuneVertical, 'filter'],
  [mdi.mdiWeatherNight, 'moon'],
  [mdi.mdiWeatherSunny, 'sun'],
  [mdi.mdiWhatsapp, 'whatsapp'],
]);

export function getReplacement(path) {
  return replacements.get(path);
}

// Existing path-based callers express numeric sizes in multiples of 24px.
export default function PathIcon({ path, size, ...props }) {
  const name = getReplacement(path);
  if (!name) return <MdiIcon path={path} size={size} {...props} />;

  const dimension = typeof size === 'number' ? size * 24 : size;
  return <Icon name={name} size={dimension} {...props} />;
}

