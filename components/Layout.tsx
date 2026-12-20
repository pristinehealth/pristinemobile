import { Modal, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import AppText from './AppText';
import { colors, GUTTER, headerGradient, radius, shadow, space } from '../theme';

/** How far content that straddles the header band reaches up into it. */
const OVERLAP = 34;

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/**
 * The orange swoosh in the bottom-right corner of the header band, with a
 * paler one behind it. Two ellipses (a circle stretched sideways) whose
 * centres sit below the band, so only their tops show.
 */
function HeaderWave({ scale = 1 }: { scale?: number }) {
  const { width } = useWindowDimensions();
  const ellipse = (cx: number, cy: number, rx: number, ry: number, color: string): ViewStyle => ({
    position: 'absolute',
    left: cx - ry,
    bottom: -cy - ry,
    width: ry * 2,
    height: ry * 2,
    borderRadius: ry,
    backgroundColor: color,
    transform: [{ scaleX: rx / ry }],
  });
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <View style={ellipse(width * 1.0, 20 * scale, width * 0.72, 92 * scale, 'rgba(255, 255, 255, 0.09)')} />
      <View style={ellipse(width * 1.08, 30 * scale, width * 0.62, 84 * scale, colors.accentDeep)} />
      <View style={ellipse(width * 1.14, 44 * scale, width * 0.54, 82 * scale, colors.accent)} />
    </View>
  );
}

/**
 * The navy band at the top of a tab screen: a line above the title, the
 * title, an optional control on the right, and the swoosh. `children` are
 * drawn straddling the band's bottom edge (the stat tiles on the home tab).
 */
export function ScreenHeader({ title, subtitle, eyebrow, right, children }: { title: string; subtitle?: string; eyebrow?: string; right?: ReactNode; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View>
      <StatusBar style="light" />
      <View style={[styles.header, { paddingTop: insets.top + space.md, paddingBottom: children ? OVERLAP + space.xl : space.xl }]}>
        {/* A band without tiles is shorter, so its swoosh is smaller. */}
        <HeaderWave scale={children ? 1 : 0.6} />
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            {eyebrow ? (
              <AppText variant="callout" color="onDarkMuted">
                {eyebrow}
              </AppText>
            ) : null}
            <AppText variant="display" color="onDark" accessibilityRole="header" numberOfLines={1}>
              {title}
            </AppText>
            {subtitle ? (
              <AppText variant="callout" color="onDarkMuted" style={styles.headerSubtitle}>
                {subtitle}
              </AppText>
            ) : null}
          </View>
          {right}
        </View>
      </View>
      {children ? <View style={styles.headerOverlap}>{children}</View> : null}
    </View>
  );
}

/**
 * The header of a screen pushed onto the stack: a navy strip under the status
 * bar, then the top of the page as a rounded sheet with a back arrow and the
 * title centred.
 */
export function StackHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.stackBand, { paddingTop: insets.top + space.sm }]}>
      <StatusBar style="light" />
      <View style={styles.stackSheet}>
        {onBack ? (
          <Pressable onPress={onBack} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back" style={({ pressed }) => [styles.stackBack, pressed && styles.stackBackPressed]}>
            <MaterialCommunityIcons name="arrow-left" size={24} color={colors.text} />
          </Pressable>
        ) : (
          <View style={styles.stackBack} />
        )}
        <AppText variant="heading" align="center" numberOfLines={1} accessibilityRole="header" style={styles.headerText}>
          {title}
        </AppText>
        <View style={styles.stackBack} />
      </View>
    </View>
  );
}

/** A small uppercase label above a group of content. */
export function SectionLabel({ children, style }: { children: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.sectionLabel, style]}>
      <AppText variant="overline" color="textMuted" accessibilityRole="header">
        {children}
      </AppText>
    </View>
  );
}

/** The title of a card or of a group of cards: an icon in the brand colour, then the name. */
export function CardHeading({ icon, title, style }: { icon: IconName; title: string; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.cardHeading, style]}>
      <MaterialCommunityIcons name={icon} size={22} color={colors.brand} />
      <AppText variant="heading" accessibilityRole="header" style={styles.headerText}>
        {title}
      </AppText>
    </View>
  );
}

/** An icon in a tinted rounded square. */
export function IconTile({ icon, tint = colors.brand, bg = colors.brandSoft, size = 40 }: { icon: IconName; tint?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', backgroundColor: bg }}>
      <MaterialCommunityIcons name={icon} size={size * 0.5} color={tint} />
    </View>
  );
}

/** One labelled fact with an icon: used for addresses, phone numbers, dates. */
export function InfoRow({ icon, label, value, children, last = false }: { icon: IconName; label: string; value?: string; children?: ReactNode; last?: boolean }) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowDivider]}>
      <IconTile icon={icon} />
      <View style={styles.infoText}>
        <AppText variant="caption" color="textMuted">
          {label}
        </AppText>
        {children ?? (
          <AppText variant="bodyStrong" selectable>
            {value}
          </AppText>
        )}
      </View>
    </View>
  );
}

/** The bar pinned to the bottom of a screen that holds its main action. */
export function BottomBar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, space.lg) }]}>{children}</View>;
}

/** A panel that slides up from the bottom over a dimmed screen. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} animationType="slide" transparent presentationStyle="overFullScreen" onRequestClose={onClose}>
      <View style={styles.sheetBackdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, space.lg) + space.sm }]}>
          <View style={styles.grabber} />
          {children}
        </View>
      </View>
    </Modal>
  );
}

/** The title row of a full-height modal, with a close button. */
export function ModalHeader({ title, subtitle, onClose }: { title: string; subtitle?: string; onClose: () => void }) {
  return (
    <View style={styles.modalHeader}>
      <View style={styles.headerText}>
        <AppText variant="heading" numberOfLines={1} accessibilityRole="header">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" color="textMuted" numberOfLines={1}>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <Pressable onPress={onClose} hitSlop={8} accessibilityRole="button" accessibilityLabel="Close" style={styles.close}>
        <MaterialCommunityIcons name="close" size={22} color={colors.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: GUTTER,
    backgroundColor: colors.navy,
    backgroundImage: headerGradient,
    overflow: 'hidden',
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md },
  headerOverlap: { marginTop: -OVERLAP, paddingHorizontal: GUTTER },
  headerText: { flex: 1 },
  stackBand: { backgroundColor: colors.navy },
  stackSheet: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: space.md,
    paddingTop: space.xs,
    backgroundColor: colors.bg,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  stackBack: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stackBackPressed: { backgroundColor: colors.surfaceMuted },
  headerSubtitle: { marginTop: 2 },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  sectionLabel: { marginBottom: space.sm, marginTop: space.xxl, paddingHorizontal: space.xs },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  infoRowDivider: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  infoText: { flex: 1, gap: 1 },
  bottomBar: {
    paddingHorizontal: GUTTER,
    paddingTop: space.md,
    gap: space.sm,
    backgroundColor: colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingHorizontal: GUTTER,
    paddingTop: space.md,
    ...shadow.raised,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong, marginBottom: space.lg },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: GUTTER,
    paddingTop: space.xl,
    paddingBottom: space.md,
    backgroundColor: colors.bg,
  },
  close: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.border },
});
