import { useContext, type ComponentType } from 'react';
import { IconContext, type Icon, type IconProps } from 'phosphor-react-native';
import type { SvgProps } from 'react-native-svg';
import AlertSvg from '../../../../shared/icons/alert.svg';
import ArrowLeftSvg from '../../../../shared/icons/arrow-left.svg';
import ArrowRightSvg from '../../../../shared/icons/arrow-right.svg';
import CarSvg from '../../../../shared/icons/car.svg';
import CarSolidSvg from '../../../../shared/icons/car-solid.svg';
import ChatSvg from '../../../../shared/icons/chat.svg';
import CheckSvg from '../../../../shared/icons/check.svg';
import CircleSvg from '../../../../shared/icons/circle.svg';
import ClockSvg from '../../../../shared/icons/clock.svg';
import CopySvg from '../../../../shared/icons/copy.svg';
import CrossSvg from '../../../../shared/icons/cross.svg';
import CrosshairSvg from '../../../../shared/icons/crosshair.svg';
import DocumentSvg from '../../../../shared/icons/document.svg';
import DownSvg from '../../../../shared/icons/down.svg';
import ExternalLinkSvg from '../../../../shared/icons/external-link.svg';
import GroupSvg from '../../../../shared/icons/group.svg';
import HamburgerSvg from '../../../../shared/icons/hamburger.svg';
import HelpSvg from '../../../../shared/icons/help.svg';
import HelpSolidSvg from '../../../../shared/icons/help-solid.svg';
import HistorySvg from '../../../../shared/icons/history.svg';
import HomeSvg from '../../../../shared/icons/home.svg';
import HomeSolidSvg from '../../../../shared/icons/home-solid.svg';
import InfoSvg from '../../../../shared/icons/info.svg';
import LeftSvg from '../../../../shared/icons/left.svg';
import LockSvg from '../../../../shared/icons/lock.svg';
import MapOffSvg from '../../../../shared/icons/map-off.svg';
import LogoutSvg from '../../../../shared/icons/logout.svg';
import MailSvg from '../../../../shared/icons/mail.svg';
import MoonSvg from '../../../../shared/icons/moon.svg';
import PencilSvg from '../../../../shared/icons/pencil.svg';
import PhoneSvg from '../../../../shared/icons/phone.svg';
import PhoneSolidSvg from '../../../../shared/icons/phone-solid.svg';
import PlusSvg from '../../../../shared/icons/plus.svg';
import RefreshSvg from '../../../../shared/icons/refresh.svg';
import RightSvg from '../../../../shared/icons/right.svg';
import SearchSvg from '../../../../shared/icons/search.svg';
import ShieldSvg from '../../../../shared/icons/shield.svg';
import ShieldSolidSvg from '../../../../shared/icons/shield-solid.svg';
import SunSvg from '../../../../shared/icons/sun.svg';
import TrashSvg from '../../../../shared/icons/trash.svg';
import UserSvg from '../../../../shared/icons/user.svg';
import UserSolidSvg from '../../../../shared/icons/user-solid.svg';
import WebSvg from '../../../../shared/icons/web.svg';
import WhatsappSvg from '../../../../shared/icons/whatsapp.svg';

function createIcon(Outline: ComponentType<SvgProps>, Solid = Outline): Icon {
  return function BrandIcon({ size, color, weight, mirrored, style, title, testID }: IconProps) {
    const context = useContext(IconContext);
    const dimension = size ?? context.size ?? 24;
    const Glyph = (weight ?? context.weight) === 'fill' ? Solid : Outline;

    return (
      <Glyph
        width={dimension}
        height={dimension}
        color={color ?? context.color}
        style={style}
        scaleX={(mirrored ?? context.mirrored) ? -1 : 1}
        originX={12}
        accessibilityLabel={title}
        testID={testID}
      />
    );
  };
}

export const ArrowClockwiseIcon = createIcon(RefreshSvg);
export const ArrowLeftIcon = createIcon(ArrowLeftSvg);
export const ArrowRightIcon = createIcon(ArrowRightSvg);
export const ArrowSquareOutIcon = createIcon(ExternalLinkSvg);
export const CarIcon = createIcon(CarSvg, CarSolidSvg);
export const CaretDownIcon = createIcon(DownSvg);
export const CaretLeftIcon = createIcon(LeftSvg);
export const CaretRightIcon = createIcon(RightSvg);
export const ChatCircleIcon = createIcon(ChatSvg);
export const CheckIcon = createIcon(CheckSvg);
export const CircleIcon = createIcon(CircleSvg);
export const ClockCounterClockwiseIcon = createIcon(HistorySvg);
export const ClockIcon = createIcon(ClockSvg);
export const CopyIcon = createIcon(CopySvg);
export const CrosshairSimpleIcon = createIcon(CrosshairSvg);
export const EnvelopeIcon = createIcon(MailSvg);
export const FileTextIcon = createIcon(DocumentSvg);
export const GlobeIcon = createIcon(WebSvg);
export const HouseIcon = createIcon(HomeSvg, HomeSolidSvg);
export const InfoIcon = createIcon(InfoSvg);
export const ListIcon = createIcon(HamburgerSvg);
export const LockKeyIcon = createIcon(LockSvg);
export const MapOffIcon = createIcon(MapOffSvg);
export const MagnifyingGlassIcon = createIcon(SearchSvg);
export const MoonIcon = createIcon(MoonSvg);
export const PencilSimpleIcon = createIcon(PencilSvg);
export const PhoneIcon = createIcon(PhoneSvg, PhoneSolidSvg);
export const PlusIcon = createIcon(PlusSvg);
export const QuestionIcon = createIcon(HelpSvg, HelpSolidSvg);
export const ShieldCheckIcon = createIcon(ShieldSvg, ShieldSolidSvg);
export const SignOutIcon = createIcon(LogoutSvg);
export const SunIcon = createIcon(SunSvg);
export const TrashIcon = createIcon(TrashSvg);
export const UserIcon = createIcon(UserSvg, UserSolidSvg);
export const UsersThreeIcon = createIcon(GroupSvg);
export const WarningCircleIcon = createIcon(AlertSvg);
export const WarningIcon = createIcon(AlertSvg);
export const WhatsappIcon = createIcon(WhatsappSvg);
export const XIcon = createIcon(CrossSvg);
