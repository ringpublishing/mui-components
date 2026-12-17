import React, { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { Tooltip as MuiTooltip, TooltipProps as MuiTooltipProps } from '@mui/material';
import { useThemeProps } from '@mui/material/styles';
import useForkRef from '@mui/utils/useForkRef';

interface PopperOffsets {
    x: number;
    y: number;
}

/**
 * Whether a scroll or wheel event should close the tooltip: a scroll of a container that holds the
 * anchor (the anchor moves), or the wheel turned over a tooltip (it takes the wheel from the list).
 */
function closesTooltip(event: Event, anchor: Element | null): boolean {
    const { target } = event;

    if (event.type === 'wheel') {
        return target instanceof Element && target.closest('.MuiTooltip-popper') !== null;
    }

    if (!anchor || target === document) {
        return true;
    }

    return target instanceof Node && target !== anchor && target.contains(anchor);
}

interface ScrollDismissTooltipProps extends Omit<MuiTooltipProps, 'ref'> {
    /** Warns, in a development build, about a disabled `button` as the anchor: its tooltip does not open. */
    shouldWarnAboutDisabledButton?: boolean;
}

/**
 * MUI `Tooltip` that closes when a container holding its anchor scrolls or the wheel turns over
 * it, and fades out where it was instead of following the anchor. It stays hoverable (WCAG 1.4.13);
 * with a controlled `open` it is MUI's `Tooltip` unchanged. An `enterDelay` of its own also applies right after another
 * tooltip, unless `enterNextDelay` is given.
 */
export const ScrollDismissTooltip = forwardRef<unknown, ScrollDismissTooltipProps>((inProps, ref) => {
    // The theme's `MuiTooltip.defaultProps`, which MUI would otherwise drop for the popper props given here.
    const props = useThemeProps({ props: inProps, name: 'MuiTooltip' });
    const {
        open: openProp,
        onOpen,
        onClose,
        slotProps,
        componentsProps,
        PopperProps,
        title,
        shouldWarnAboutDisabledButton = false,
        ...otherProps
    } = props;

    const onCloseRef = useRef(onClose);
    // MUI `Tooltip` sets its ref on the child, the anchor. `onOpen` cannot name the anchor: MUI calls it after
    // `enterDelay`, when React has already cleared the event's `currentTarget`.
    const anchorRef = useRef<Element | null>(null);
    const lastOffsetsRef = useRef<PopperOffsets | null>(null);
    const isFrozenRef = useRef(false);
    const handleRef = useForkRef<Element>(anchorRef, ref as React.Ref<Element> | undefined);

    const [openState, setOpenState] = useState(false);

    // MUI shows nothing for these titles and, being controlled here, reports no close for them either.
    const hasTitle = Boolean(title) || title === 0;
    const isControlled = openProp !== undefined;

    const open = isControlled ? openProp : openState && hasTitle;

    // `Popper` repositions on every render, closing included, so a tooltip closed by a scroll would
    // jump to the anchor's new place while it fades. Once frozen, it keeps its last offsets.
    const freezeModifier = useMemo(
        () => ({
            name: 'freezeOnScrollClose',
            enabled: true,
            phase: 'main' as const,
            requiresIfExists: ['offset', 'preventOverflow', 'flip', 'arrow'],
            fn: ({ state }: { state: { modifiersData: { popperOffsets?: PopperOffsets } } }): void => {
                const offsets = state.modifiersData.popperOffsets;

                if (!offsets) {
                    return;
                }

                if (isFrozenRef.current && lastOffsetsRef.current) {
                    state.modifiersData.popperOffsets = { ...lastOffsetsRef.current };
                } else {
                    lastOffsetsRef.current = { x: offsets.x, y: offsets.y };
                }
            },
        }),
        [],
    );

    // MUI reads `slotProps.popper`, else `componentsProps.popper`, over `PopperProps`; the same order here keeps
    // a consumer's popper props when the tooltip adds its modifiers.
    const popperSlotProps = slotProps?.popper ?? componentsProps?.popper;
    const consumerModifiers =
        typeof popperSlotProps === 'function' ? undefined : (popperSlotProps?.modifiers ?? PopperProps?.modifiers);
    // Kept stable across the tooltip's own renders: `Popper` rebuilds itself, and moves to the
    // anchor's current place, whenever `modifiers` changes identity.
    const modifiers = useMemo(
        () => [...(consumerModifiers ?? []), freezeModifier],
        [consumerModifiers, freezeModifier],
    );
    // Without modifiers of its own the tooltip leaves merging the slot props with the theme's to MUI.
    const mergedSlotProps =
        isControlled || typeof popperSlotProps === 'function'
            ? inProps.slotProps
            : { ...slotProps, popper: { ...popperSlotProps, modifiers } };

    // The theme sets both delays, so its `enterNextDelay` would replace an `enterDelay` given here.
    const enterNextDelay = inProps.enterNextDelay ?? inProps.enterDelay ?? props.enterNextDelay;

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    // MUI warns about this only without `open`, which it always gets here.
    useEffect(() => {
        const anchor = anchorRef.current;

        if (process.env.NODE_ENV === 'production' || !shouldWarnAboutDisabledButton || isControlled || !hasTitle) {
            return;
        }

        if (anchor instanceof HTMLButtonElement && anchor.disabled) {
            console.warn(
                'Tooltip: a disabled `button` fires no events, so its tooltip does not open. Wrap the button in an element such as a `span`.',
            );
        }
    }, [shouldWarnAboutDisabledButton, isControlled, hasTitle]);

    // While the title is empty MUI reports no close, so the anchor tells when the pointer or the focus has left: a
    // title that arrives later then opens nothing, and one that arrives before shows.
    useEffect(() => {
        const anchor = anchorRef.current;

        if (isControlled || hasTitle || !openState || !anchor) {
            return undefined;
        }

        const forget = (): void => setOpenState(false);
        const leaveEvents = ['mouseleave', 'focusout', 'touchend'];

        leaveEvents.forEach((type) => anchor.addEventListener(type, forget));

        return (): void => leaveEvents.forEach((type) => anchor.removeEventListener(type, forget));
    }, [isControlled, hasTitle, openState]);

    useEffect(() => {
        if (!open || isControlled) {
            return undefined;
        }

        const close = (event: Event): void => {
            // Several containers can scroll before React renders the tooltip closed.
            if (isFrozenRef.current || !closesTooltip(event, anchorRef.current)) {
                return;
            }

            isFrozenRef.current = true;
            setOpenState(false);
            onCloseRef.current?.(event);
        };

        const options = { capture: true, passive: true };

        // `scroll` does not bubble, so it is caught in the capture phase to see every scrolled container.
        document.addEventListener('scroll', close, options);
        document.addEventListener('wheel', close, options);

        return (): void => {
            document.removeEventListener('scroll', close, options);
            document.removeEventListener('wheel', close, options);
        };
    }, [open, isControlled]);

    return (
        <MuiTooltip
            {...otherProps}
            enterNextDelay={enterNextDelay}
            title={title}
            componentsProps={componentsProps}
            PopperProps={PopperProps}
            ref={handleRef}
            open={open}
            slotProps={mergedSlotProps}
            onOpen={(event): void => {
                isFrozenRef.current = false;
                setOpenState(true);
                onOpen?.(event);
            }}
            onClose={(event): void => {
                setOpenState(false);

                // A scroll has closed it already, and reported that.
                if (isControlled || !isFrozenRef.current) {
                    onClose?.(event);
                }
            }}
        />
    );
});

ScrollDismissTooltip.displayName = 'ScrollDismissTooltip';
