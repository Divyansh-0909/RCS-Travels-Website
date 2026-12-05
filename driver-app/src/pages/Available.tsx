import { useLanguage as useCopyLanguage } from "../i18n";
import { driverCopy as dc } from "../lib/copy";
import { useEffect, useMemo, useState } from 'react';
import { Pressable, SectionList, TextInput, View } from 'react-native';
import Animated, {
    Easing,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withTiming,
} from 'react-native-reanimated';
import { cssInterop } from 'nativewind';
import { MagnifyingGlassIcon, PlusIcon, XIcon } from '../components/ui/BrandIcons';
import { useLocation, useNavigate } from 'react-router-native';
import AppText from '../components/AppText';
import { useHideAppBarOnScroll } from '../components/AppBarVisibility';
import MarketplaceRow, { type MarketplaceListing } from '../components/ui/MarketplaceRow';
import MarketplacePostSheet from '../components/ui/MarketplacePostSheet';
import { dayBucket } from '../constants/booking';
import { marketplaceListings } from '../constants/marketplace';
import { useTheme } from '../theme/ThemeContext';

const asThemed = { className: { target: false, nativeStyleToProp: { color: true } } } as const;
const Search = cssInterop(MagnifyingGlassIcon, asThemed);
const Plus = cssInterop(PlusIcon, asThemed);
const Clear = cssInterop(XIcon, asThemed);

type MarketplaceScope = 'open' | 'mine';
type MarketplaceSection = { title: string; data: MarketplaceListing[] };

const INK_TEXT = 'text-ink';
const MUTED = 'text-ink-muted';
const BAR_CLEARANCE = 132;
const TITLE_TRACKING = { letterSpacing: -0.72 };
const MOTION_DURATION = 180;
const SEARCH_SCALE = 0.98;
const TAB_TRACK_PADDING = 4;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT = Easing.bezier(0.77, 0, 0.175, 1);

const TABS: { key: MarketplaceScope; label: string }[] = [
    { key: 'open', get "label"() { return dc("Open bookings"); } },
    { key: 'mine', get "label"() { return dc("Your listings"); } },
];

const scopeFromSearch = (search: string): MarketplaceScope =>
    new URLSearchParams(search).get('tab') === 'mine' ? 'mine' : 'open';

const pathForScope = (scope: MarketplaceScope) =>
    scope === 'mine' ? '/available?tab=mine' : '/available';

const Marketplace = () => {
    useCopyLanguage();
    const { colors } = useTheme();
    const location = useLocation();
    const navigate = useNavigate();
    const onScroll = useHideAppBarOnScroll();
    // Marketplace details unmount this list too. Put the selected board on the
    // navigation entry so returning from one of Your listings does not silently
    // switch the captain to Open bookings.
    const [scope, setScope] = useState<MarketplaceScope>(() => scopeFromSearch(location.search));
    const [searching, setSearching] = useState(false);
    const [postSheetVisible, setPostSheetVisible] = useState(false);
    const [query, setQuery] = useState('');
    const [createdListings, setCreatedListings] = useState<MarketplaceListing[]>([]);
    const reducedMotion = useReducedMotion();
    const tabTrackWidth = useSharedValue(0);
    const tabProgress = useSharedValue(scope === 'mine' ? 1 : 0);
    const headerProgress = useSharedValue(1);
    const sampleListings = useMemo(marketplaceListings, []);
    const listings = useMemo(() => [...createdListings, ...sampleListings], [createdListings, sampleListings]);
    const posting = postSheetVisible;

    useEffect(() => {
        setScope(scopeFromSearch(location.search));
        setSearching(false);
        setQuery('');
    }, [location.key, location.search]);

    useEffect(() => {
        const target = scope === 'mine' ? 1 : 0;
        if (reducedMotion) {
            tabProgress.set(target);
            return;
        }

        tabProgress.set(withTiming(target, { duration: MOTION_DURATION, easing: EASE_IN_OUT }));
    }, [reducedMotion, scope, tabProgress]);

    useEffect(() => {
        if (reducedMotion) {
            headerProgress.set(1);
            return;
        }

        headerProgress.set(0);
        headerProgress.set(withTiming(1, { duration: MOTION_DURATION, easing: EASE_OUT }));
    }, [headerProgress, reducedMotion, searching]);

    const tabIndicatorStyle = useAnimatedStyle(() => {
        const tabWidth = Math.max((tabTrackWidth.get() - TAB_TRACK_PADDING * 2) / TABS.length, 0);
        return {
            width: tabWidth,
            opacity: tabWidth > 0 ? 1 : 0,
            transform: [{ translateX: tabProgress.get() * tabWidth }],
        };
    });

    const headerAnimatedStyle = useAnimatedStyle(() => {
        const progress = headerProgress.get();
        return {
            opacity: progress,
            transform: [{ scale: reducedMotion ? 1 : SEARCH_SCALE + (1 - SEARCH_SCALE) * progress }],
        };
    });

    const sections = useMemo<MarketplaceSection[]>(() => {
        const needle = query.trim().toLocaleLowerCase();
        const filtered = listings
            .filter((listing) => (scope === 'mine' ? listing.mine : !listing.mine && listing.status === 'open'))
            .filter((listing) => !needle || [
                listing.pickupAddress,
                listing.dropAddress,
                listing.vehicleClass,
            ].some((value) => value.toLocaleLowerCase().includes(needle)))
            .sort((a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime());

        const groups = new Map<string, MarketplaceListing[]>();
        for (const listing of filtered) {
            const title = dayBucket(new Date(listing.scheduledAt));
            groups.set(title, [...(groups.get(title) ?? []), listing]);
        }

        return Array.from(groups, ([title, data]) => ({ title, data }));
    }, [listings, query, scope]);

    const switchTo = (next: MarketplaceScope) => {
        if (next === scope) return;
        setScope(next);
        navigate(pathForScope(next), { replace: true });
        setQuery('');
    };

    const closePostSheet = () => setPostSheetVisible(false);

    const addListing = (listing: MarketplaceListing) => {
        setCreatedListings((current) => [listing, ...current]);
        setScope('mine');
        navigate(pathForScope('mine'), { replace: true });
    };

    return (
        <View className="flex-1 w-[92%] gap-3">
            <Animated.View className="flex-row items-center justify-between gap-3" style={headerAnimatedStyle}>
                {searching ? (
                    <View className="flex-1 flex-row items-center gap-2 rounded-full px-4 h-11" style={{ backgroundColor: colors.surfaceMuted }}>
                        <Search size={18} weight="bold" className={MUTED} />
                        <TextInput
                            autoFocus
                            value={query}
                            onChangeText={setQuery}
                            placeholder={dc("Pickup, drop or vehicle")}
                            placeholderTextColor={colors.inkMuted}
                            returnKeyType="search"
                            className={`flex-1 font-sans ${INK_TEXT}`}
                            style={{ paddingVertical: 0 }}
                        />
                        <Pressable
                            role="button"
                            aria-label={dc("Close search")}
                            onPress={() => { setSearching(false); setQuery(''); }}
                            hitSlop={8}
                            style={({ pressed }) => ({ opacity: pressed ? 0.6 : 1 })}
                        >
                            <Clear size={18} weight="bold" className={MUTED} />
                        </Pressable>
                    </View>
                ) : (
                    <>
                        <Pressable
                            role="button"
                            aria-label={dc("Post a marketplace booking")}
                            onPress={() => setPostSheetVisible(true)}
                            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                        >
                            <View className="w-11 h-11 rounded-full items-center justify-center bg-primary">
                                <Plus size={22} weight="bold" className="text-white" />
                            </View>
                        </Pressable>
                        <AppText className={`text-xl font-semibold ${INK_TEXT}`} style={TITLE_TRACKING}>{dc("Marketplace")}</AppText>
                        <Pressable
                            role="button"
                            aria-label={dc("Search marketplace bookings")}
                            onPress={() => setSearching(true)}
                            style={({ pressed }) => ({ opacity: pressed ? 0.7 : 1 })}
                        >
                            <View className="w-11 h-11 rounded-full items-center justify-center" style={{ backgroundColor: colors.surfaceMuted }}>
                                <Search size={20} weight="bold" className={INK_TEXT} />
                            </View>
                        </Pressable>
                    </>
                )}
            </Animated.View>

            <View
                className="flex-row rounded-full p-1"
                style={{ backgroundColor: colors.surfaceMuted }}
                onLayout={(event) => tabTrackWidth.set(event.nativeEvent.layout.width)}
            >
                <Animated.View
                    pointerEvents="none"
                    style={[
                        {
                            position: 'absolute',
                            left: TAB_TRACK_PADDING,
                            top: TAB_TRACK_PADDING,
                            bottom: TAB_TRACK_PADDING,
                            borderRadius: 999,
                            backgroundColor: colors.strong,
                        },
                        tabIndicatorStyle,
                    ]}
                />
                {TABS.map((tab) => {
                    const active = tab.key === scope;
                    return (
                        <Pressable
                            key={tab.key}
                            role="tab"
                            aria-selected={active}
                            onPress={() => switchTo(tab.key)}
                            className="relative z-10 flex-1 items-center justify-center rounded-full bg-transparent py-2.5 px-2"
                        >
                            <AppText className={`text-sm font-semibold ${active ? 'text-on-strong' : MUTED}`}>
                                {tab.label}
                            </AppText>
                        </Pressable>
                    );
                })}
            </View>

            <View className="w-full min-h-14 justify-center rounded-2xl p-3 bg-primary">
                <View>
                    <AppText className="text-sm font-semibold text-white">
                        {scope === 'open' ? dc("Know the price before you claim") : dc("Your deposit settles after the ride")}
                    </AppText>
                    <AppText className="text-xs leading-4 text-[rgba(255,255,255,0.8)]">
                        {scope === 'open'
                            ? dc("The customer pays you the fare directly. Rider and poster details stay private until the marketplace deposit hold succeeds.")
                            : dc("Deposits start at ₹50 and stay below fare. You receive yours less 10% after completion; your cancellation returns the full hold.")}
                    </AppText>
                </View>
            </View>

            <SectionList
                sections={sections}
                keyExtractor={(item) => item.id}
                stickySectionHeadersEnabled={false}
                showsVerticalScrollIndicator={false}
                onScroll={onScroll}
                scrollEventThrottle={16}
                style={{ flex: 1, width: '100%' }}
                contentContainerStyle={{ gap: 8, paddingBottom: BAR_CLEARANCE, flexGrow: 1 }}
                renderSectionHeader={({ section }) => (
                    <AppText className={`text-xs font-semibold uppercase tracking-wide px-1 pt-2 ${MUTED}`}>
                        {section.title}
                    </AppText>
                )}
                renderItem={({ item }) => (
                    <MarketplaceRow
                        listing={item}
                        onPress={() => navigate(`/available/${item.id}`, { state: { listing: item } })}
                    />
                )}
                ListEmptyComponent={
                    <View className="flex-1 items-center justify-center gap-1 pb-24 px-6">
                        <AppText className={`text-base font-semibold text-center ${INK_TEXT}`}>
                            {query
                                ? dc("No listings match that")
                                : scope === 'open'
                                    ? dc("No open bookings right now")
                                    : dc("You have not posted a booking")}
                        </AppText>
                        <AppText className={`text-sm text-center ${MUTED}`}>
                            {query
                                ? dc("Try a pickup, destination, or vehicle class.")
                                : scope === 'open'
                                    ? dc("New bookings from other captains will appear here.")
                                    : dc("Post an off-app booking when another captain needs to take it.")}
                        </AppText>
                        {scope === 'mine' && !query ? (
                            <Pressable
                                role="button"
                                onPress={() => setPostSheetVisible(true)}
                                className="mt-4 rounded-full bg-strong px-5 py-3"
                            >
                                <AppText className="font-semibold text-on-strong">{dc("Post a booking")}</AppText>
                            </Pressable>
                        ) : null}
                    </View>
                }
            />

            {posting ? (
                <MarketplacePostSheet
                    visible
                    onClose={closePostSheet}
                    onSubmit={addListing}
                />
            ) : null}
        </View>
    );
};

export default Marketplace;
