import React, { useLayoutEffect, useRef } from 'react';
import { Box } from '@mui/material';

interface MeasuredOverlayProps {
    /** Called with the height of the overlay content, its margins included, in pixels. */
    onHeight: (height: number) => void;
    children: React.ReactNode;
}

/**
 * Wraps an overlay of the grid and reports its height, so the grid can be as tall as its placeholder.
 * `flow-root` keeps the margins of the content inside the measured box.
 */
export function MeasuredOverlay(props: MeasuredOverlayProps): React.JSX.Element {
    const { onHeight, children } = props;

    const ref = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const node = ref.current;

        if (!node) {
            return undefined;
        }

        // The layout height: `getBoundingClientRect` would include a transform of an ancestor.
        const report = (): void => onHeight(Math.ceil(parseFloat(getComputedStyle(node).height) || 0));

        report();

        if (typeof ResizeObserver === 'undefined') {
            return undefined;
        }

        const observer = new ResizeObserver(report);

        observer.observe(node);

        return (): void => observer.disconnect();
    }, [onHeight]);

    return (
        <Box ref={ref} sx={{ display: 'flow-root' }}>
            {children}
        </Box>
    );
}
