import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  PanResponder,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';

import { colors, space, type } from './theme';

type Props = {
  children: ReactNode;
  footer?: ReactNode;
  maxHeight?: ViewStyle['maxHeight'];
  scrollEnabled?: boolean;
  /** Stays visible when the sheet is pulled down. */
  peek?: ReactNode;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Handle label that expands the sheet. */
  expandLabel?: string;
  /** Handle label that drops the sheet so the map shows. */
  collapseLabel?: string;
  dragHint?: string;
  /** Replaces the sheet’s bottom padding. Use the safe-area inset. */
  paddingBottom?: number;
  /** Sheet height after a drag settles, so the map can clear the overlay. */
  onSettledHeight?: (height: number) => void;
};

type Mirror = {
  collapsed: boolean;
  collapsedHeight: number;
  expandedHeight: number;
  dragging: boolean;
  settling: boolean;
  lastSettled: number;
  onChange?: (collapsed: boolean) => void;
  onSettled?: (height: number) => void;
};

const HANDLE_MARGIN = 4;
const FOOTER_BLOCK = 120;

const SPRING = {
  useNativeDriver: false,
  friction: 9,
  tension: 80,
  overshootClamping: true,
} as const;

/** Border, handle margin, gap under the handle, and bottom padding. */
function collapsedSheetHeight(
  handleHeight: number,
  peekHeight: number,
  bottomPad: number,
) {
  return handleHeight + peekHeight + 2 + HANDLE_MARGIN + space.sm + bottomPad;
}

function runSettle(
  box: Mirror,
  heightAnim: Animated.Value,
  collapse: boolean,
  setDragging: (value: boolean) => void,
  setSettling: (value: boolean) => void,
  setPullingUp: (value: boolean) => void,
) {
  if (!collapse && box.expandedHeight <= 0) {
    box.dragging = false;
    box.settling = false;
    setDragging(false);
    setSettling(false);
    setPullingUp(false);
    if (box.collapsed) box.onChange?.(false);
    return;
  }
  const target = collapse ? box.collapsedHeight : box.expandedHeight;
  if (target <= 0) return;
  box.dragging = false;
  box.settling = true;
  setDragging(false);
  setSettling(true);
  setPullingUp(false);
  if (collapse !== box.collapsed) box.onChange?.(collapse);
  heightAnim.stopAnimation();
  Animated.spring(heightAnim, { ...SPRING, toValue: target }).start(
    ({ finished }) => {
      if (!finished) return;
      box.settling = false;
      setSettling(false);
      if (box.lastSettled === target) return;
      box.lastSettled = target;
      box.onSettled?.(target);
    },
  );
}

function nextCollapsed(
  collapsed: boolean,
  dy: number,
  vy: number,
  current: number,
  full: number,
  mini: number,
): boolean {
  if (Math.abs(dy) < 10) return !collapsed;
  if (vy > 0.35) return true;
  if (vy < -0.35) return false;
  return current < (full + mini) / 2;
}

export function Sheet({
  children,
  footer,
  maxHeight = '46%',
  scrollEnabled = true,
  peek,
  collapsed = false,
  onCollapsedChange,
  onSettledHeight,
  expandLabel = 'Routes',
  collapseLabel = 'Map',
  dragHint = 'Drag down to inspect the route on the map. Drag up to bring the list back.',
  paddingBottom,
}: Props) {
  const collapsible = peek != null && onCollapsedChange != null;
  const [handleHeight, setHandleHeight] = useState(0);
  const [peekHeight, setPeekHeight] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [settling, setSettling] = useState(false);
  const [pullingUp, setPullingUp] = useState(false);
  const [heightAnim] = useState(() => new Animated.Value(0));
  const mirror = useRef<Mirror>({
    collapsed: false,
    collapsedHeight: 0,
    expandedHeight: 0,
    dragging: false,
    settling: false,
    lastSettled: 0,
  });

  const bottomPad = paddingBottom ?? space.sm;
  const collapsedHeight =
    collapsible && handleHeight > 0 && peekHeight > 0
      ? collapsedSheetHeight(handleHeight, peekHeight, bottomPad)
      : 0;

  const scrollMax =
    collapsible && typeof maxHeight === 'number' && collapsedHeight > 0
      ? Math.max(96, maxHeight - collapsedHeight - space.sm * 2 - FOOTER_BLOCK)
      : undefined;

  useEffect(() => {
    const live = mirror.current;
    live.collapsed = collapsed;
    live.collapsedHeight = collapsedHeight;
    live.onChange = onCollapsedChange;
    live.onSettled = onSettledHeight;
    if (collapsed && !live.dragging && !live.settling && collapsedHeight > 0) {
      heightAnim.setValue(collapsedHeight);
    }
  }, [
    collapsed,
    collapsedHeight,
    heightAnim,
    onCollapsedChange,
    onSettledHeight,
  ]);

  // Gesture callbacks run after render. They read the mirror then, not while drawing.
  /* eslint-disable react-hooks/refs */
  const pan = useMemo(() => {
    const live = () => mirror.current;
    const settle = (collapse: boolean) => {
      runSettle(
        live(),
        heightAnim,
        collapse,
        setDragging,
        setSettling,
        setPullingUp,
      );
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dy) > 4 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const box = live();
        const current = box.collapsed
          ? box.collapsedHeight
          : box.expandedHeight;
        if (current <= 0) return;
        heightAnim.setValue(current);
        box.dragging = true;
        setDragging(true);
        setPullingUp(false);
      },
      onPanResponderMove: (_, gesture) => {
        const box = live();
        const full = box.expandedHeight;
        const mini = box.collapsedHeight;
        if (full <= 0 || mini <= 0 || mini >= full) return;
        if (box.collapsed && gesture.dy < -12) setPullingUp(true);
        const base = box.collapsed ? mini : full;
        heightAnim.setValue(Math.min(full, Math.max(mini, base - gesture.dy)));
      },
      onPanResponderRelease: (_, gesture) => {
        const box = live();
        const full = box.expandedHeight;
        const mini = box.collapsedHeight;
        if (full <= 0 || mini <= 0 || mini >= full - 8) {
          box.dragging = false;
          setDragging(false);
          setPullingUp(false);
          return;
        }
        const base = box.collapsed ? mini : full;
        const current = Math.min(full, Math.max(mini, base - gesture.dy));
        settle(
          nextCollapsed(
            box.collapsed,
            gesture.dy,
            gesture.vy,
            current,
            full,
            mini,
          ),
        );
      },
      onPanResponderTerminate: () => {
        settle(live().collapsed);
      },
    });
  }, [heightAnim]);
  /* eslint-enable react-hooks/refs */

  const heightLocked = collapsible && (dragging || settling || collapsed);
  const restingCollapsed =
    collapsed && !dragging && !settling && collapsedHeight > 0;
  const detailsHidden =
    collapsible && collapsed && !settling && !(dragging && pullingUp);

  const onSheetLayout = (event: LayoutChangeEvent) => {
    const next = Math.ceil(event.nativeEvent.layout.height);
    const box = mirror.current;
    if (box.dragging || box.settling) return;
    if (!box.collapsed) box.expandedHeight = next;
    if (next <= 0 || box.lastSettled === next) return;
    box.lastSettled = next;
    box.onSettled?.(next);
  };

  const openRoutes = () => {
    const box = mirror.current;
    runSettle(
      box,
      heightAnim,
      !box.collapsed,
      setDragging,
      setSettling,
      setPullingUp,
    );
  };

  return (
    <Animated.View
      onLayout={onSheetLayout}
      style={[
        styles.sheet,
        paddingBottom == null ? null : { paddingBottom },
        heightLocked
          ? { height: restingCollapsed ? collapsedHeight : heightAnim }
          : { maxHeight },
        collapsible ? styles.clip : null,
      ]}
    >
      {collapsible ? (
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={
            collapsed
              ? `Show ${expandLabel.toLowerCase()}`
              : `Show the ${collapseLabel.toLowerCase()}`
          }
          accessibilityHint={dragHint}
          accessibilityState={{ expanded: !collapsed }}
          onAccessibilityTap={openRoutes}
          onLayout={(event) => {
            const next = Math.ceil(event.nativeEvent.layout.height);
            setHandleHeight((prev) => (prev === next ? prev : next));
          }}
          style={styles.handleHit}
          {...pan.panHandlers}
        >
          <View style={styles.handle} />
          <Text accessible={false} style={styles.handleAction}>
            {collapsed ? expandLabel : collapseLabel}
          </Text>
        </View>
      ) : (
        <View style={[styles.handle, styles.handleAlone]} />
      )}
      {collapsible ? (
        <View
          onLayout={(event) => {
            const next = Math.ceil(event.nativeEvent.layout.height);
            setPeekHeight((prev) => (prev === next ? prev : next));
          }}
        >
          {peek}
        </View>
      ) : null}
      <View
        accessibilityElementsHidden={detailsHidden}
        importantForAccessibility={
          detailsHidden ? 'no-hide-descendants' : 'auto'
        }
        pointerEvents={detailsHidden ? 'none' : 'auto'}
        style={detailsHidden ? styles.stashed : styles.detailsHost}
      >
        <ScrollView
          scrollEnabled={scrollEnabled && !dragging && !detailsHidden}
          keyboardShouldPersistTaps="handled"
          nestedScrollEnabled
          style={scrollMax == null ? undefined : { maxHeight: scrollMax }}
          contentContainerStyle={collapsible ? styles.details : styles.body}
        >
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: space.md,
    paddingBottom: space.sm,
    gap: space.sm,
  },
  clip: { overflow: 'hidden' },
  handleHit: {
    marginTop: HANDLE_MARGIN,
    minHeight: 44,
    justifyContent: 'center',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.border,
  },
  handleAlone: {
    marginTop: space.sm,
  },
  handleAction: {
    position: 'absolute',
    right: 0,
    color: colors.accent,
    fontSize: type.caption,
    fontWeight: '700',
  },
  detailsHost: { flexShrink: 1, minHeight: 0 },
  stashed: {
    position: 'absolute',
    width: 1,
    height: 1,
    opacity: 0,
    overflow: 'hidden',
  },
  body: { gap: space.sm, paddingTop: space.sm, paddingBottom: space.xs },
  details: { gap: space.sm, paddingBottom: space.xs },
  footer: { gap: space.sm, paddingTop: space.xs },
});
