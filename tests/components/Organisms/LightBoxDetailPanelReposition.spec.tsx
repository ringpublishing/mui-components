import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDetailPanelReposition } from '../../../src/components/Organisms/LightBox/hooks/useDetailPanelReposition.js';

// The panel's width is a 300ms CSS transition on real time. The photo is placed 350ms after the panel starts to move,
// and again once the area it sits in has stopped resizing, so a transition that ends late still leaves it centred.

const IMAGE = { width: 1600, height: 900 };
const MARGIN = 32;

let resizeCallback: (() => void) | undefined;
const disconnect = vi.fn();

function makeContainer(width: number): HTMLDivElement {
    const container = document.createElement('div');

    Object.defineProperty(container, 'clientWidth', { value: width, configurable: true, writable: true });
    Object.defineProperty(container, 'clientHeight', { value: 700, configurable: true });

    return container;
}

function setup(container: HTMLDivElement): {
    setImagePos: ReturnType<typeof vi.fn>;
    toggle: (showDetail: boolean) => void;
} {
    const setImagePos = vi.fn();
    const props = {
        containerRef: { current: container },
        imageDimensions: IMAGE,
        zoom: 100,
        topBarHeight: 64,
        carouselHeight: 100,
        enableCarousel: false,
        imagesLength: 1,
        setHasManuallyPanned: vi.fn(),
        setBaseScale: vi.fn(),
        setImagePos,
    };
    const { rerender } = renderHook(({ showDetail }) => useDetailPanelReposition({ ...props, showDetail }), {
        initialProps: { showDetail: false },
    });

    return { setImagePos, toggle: (showDetail): void => rerender({ showDetail }) };
}

/** The x the photo gets when the area is `width` wide: the photo fits the area with its margin, never above 100%. */
const centredX = (width: number): number => {
    const scale = Math.min((width - MARGIN * 2) / IMAGE.width, (700 - 64 - MARGIN * 2) / IMAGE.height, 1);

    return (width - IMAGE.width * scale) / 2;
};

describe('useDetailPanelReposition', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        resizeCallback = undefined;
        disconnect.mockClear();
        globalThis.ResizeObserver = class {
            public constructor(callback: () => void) {
                resizeCallback = callback;
            }

            public observe = vi.fn();

            public unobserve = vi.fn();

            public disconnect = disconnect;
        } as unknown as typeof ResizeObserver;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('centres the photo after the delay when the area has already reached its final width', () => {
        const { setImagePos, toggle } = setup(makeContainer(1160));

        toggle(true);
        vi.advanceTimersByTime(350);

        expect(setImagePos).toHaveBeenLastCalledWith(expect.objectContaining({ x: centredX(1160) }));
    });

    it('centres the photo again when the panel finishes moving after the delay', () => {
        const container = makeContainer(1500);
        const { setImagePos, toggle } = setup(container);

        toggle(true);
        vi.advanceTimersByTime(350);
        expect(setImagePos).toHaveBeenLastCalledWith(expect.objectContaining({ x: centredX(1500) }));

        // The transition ends late: the area gets its final width after the photo was placed against 1500. Both widths are wide enough for the
        // photo to be limited by its height, so the two positions differ.
        Object.defineProperty(container, 'clientWidth', { value: 1160, configurable: true });
        resizeCallback?.();
        vi.advanceTimersByTime(100);

        expect(setImagePos).toHaveBeenLastCalledWith(expect.objectContaining({ x: centredX(1160) }));
    });

    it('places the photo only once the area has stopped resizing', () => {
        const container = makeContainer(1500);
        const { setImagePos, toggle } = setup(container);

        toggle(true);
        vi.advanceTimersByTime(350);
        setImagePos.mockClear();

        resizeCallback?.();
        vi.advanceTimersByTime(60);
        resizeCallback?.();
        vi.advanceTimersByTime(60);

        expect(setImagePos).not.toHaveBeenCalled();

        vi.advanceTimersByTime(40);

        expect(setImagePos).toHaveBeenCalledTimes(1);
    });

    it('stops watching the area after a while', () => {
        const { toggle } = setup(makeContainer(1160));

        toggle(true);
        vi.advanceTimersByTime(3000);

        expect(disconnect).toHaveBeenCalled();
    });
});
