import React, { useLayoutEffect, useRef } from 'react';
import { gridClasses } from '@mui/x-data-grid-pro';
import { useGridDimensions, useGridPrivateApiContext } from '@mui/x-data-grid/internals';

/**
 * The grid's private API as MUI types it, so a change of its shape fails the type check. MUI does not export the type
 * itself; its own dimensions hook takes it.
 */
type GridPrivateApi = Parameters<typeof useGridDimensions>[0]['current'];

/**
 * The grid's private API, or `null` when the grid does not hand it over: a bundler that loads
 * `@mui/x-data-grid/internals` as a copy of its own gives this module another context than the grid's.
 */
function useOptionalPrivateApi(): React.RefObject<GridPrivateApi> | null {
    try {
        return useGridPrivateApiContext();
    } catch {
        return null;
    }
}

/**
 * Stores the size of the grid's main element measured now, where the grid's own ResizeObserver stores it, and
 * recomputes the grid's dimensions from it. Does nothing when the grid's private API lacks either.
 */
function refreshDimensions(privateApi: GridPrivateApi | null, container: Element): void {
    // Optional chaining on declared members: the private API is not a public contract and may change shape.
    const state = privateApi?.virtualizer?.store?.state;
    const stored = state?.rootSize;

    if (!state || !stored || typeof privateApi?.updateDimensions !== 'function') {
        return;
    }

    // Until the grid's observer has measured the grid once, MUI sizes it in that observer's callback; sizing it here
    // first makes that callback change the layout again, which the browser reports as a ResizeObserver loop.
    if (stored.width === 0 && stored.height === 0) {
        return;
    }

    // The layout size rounded to a tenth of a pixel, as the grid's observer stores it. `getBoundingClientRect` would
    // give the size on the screen, which is smaller while a popover that holds the grid scales in.
    const style = getComputedStyle(container);
    const width = Math.round(parseFloat(style.width) * 10) / 10;
    const height = Math.round(parseFloat(style.height) * 10) / 10;

    if (Number.isNaN(width) || Number.isNaN(height)) {
        return;
    }

    if (stored.width === width && stored.height === height) {
        return;
    }

    state.rootSize = { width, height };
    privateApi.updateDimensions();
}

/**
 * Rendered in the overlay of an empty grid: when the overlay renders, it measures the grid and recomputes the grid's
 * dimensions before the browser paints, so a grid whose size changed as it emptied shows its placeholder in full from
 * the first frame instead of `resizeThrottleMs` later. It uses the grid's private API.
 */
export function RefreshEmptyGridDimensions(): React.JSX.Element {
    const privateApi = useOptionalPrivateApi();

    const anchorRef = useRef<HTMLSpanElement>(null);

    // No dependencies: it runs after every render of the overlay, the render in which the grid empties included.
    useLayoutEffect(() => {
        const container = anchorRef.current?.closest(`.${gridClasses.main}`);

        if (container) {
            refreshDimensions(privateApi?.current ?? null, container);
        }
    });

    return <span ref={anchorRef} hidden={true} />;
}
