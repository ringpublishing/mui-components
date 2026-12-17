import { useEffect, useRef } from 'react';
import {
    calculateScaledDimensions,
    calculateImageDimensions,
    calculateVisibleHeight,
    calculateCenteredPosition,
} from '../lightBoxUtils.js';

const DETAIL_PANEL_REPOSITION_DELAY = 350;
// The panel's width is a 300ms CSS transition on real time, which a busy machine can stretch past the delay above.
// The photo is placed again once the area has stopped resizing for this long, and the watching ends after the limit.
const DETAIL_PANEL_SETTLE_DELAY = 100;
const DETAIL_PANEL_OBSERVE_LIMIT = 3000;
const MARGIN = 32;

interface UseDetailPanelRepositionParams {
    showDetail: boolean;
    containerRef: React.RefObject<HTMLDivElement | null>;
    imageDimensions: { width: number; height: number } | null;
    zoom: number;
    topBarHeight: number;
    carouselHeight: number;
    enableCarousel: boolean;
    imagesLength: number;
    setHasManuallyPanned: (panned: boolean) => void;
    setBaseScale: (scale: number) => void;
    setImagePos: (pos: { x: number; y: number }) => void;
}

export function useDetailPanelReposition({
    showDetail,
    containerRef,
    imageDimensions,
    zoom,
    topBarHeight,
    carouselHeight,
    enableCarousel,
    imagesLength,
    setHasManuallyPanned,
    setBaseScale,
    setImagePos,
}: UseDetailPanelRepositionParams): void {
    const prevShowDetailRef = useRef(showDetail);

    useEffect(() => {
        const showDetailChanged = prevShowDetailRef.current !== showDetail;
        prevShowDetailRef.current = showDetail;

        if (!showDetailChanged || !containerRef.current || !imageDimensions) {
            return;
        }

        setHasManuallyPanned(false);

        const reposition = (): void => {
            if (!containerRef.current || !imageDimensions) {
                return;
            }

            const scaled = calculateScaledDimensions(
                imageDimensions.width,
                imageDimensions.height,
                containerRef,
                topBarHeight,
                carouselHeight,
                enableCarousel,
                imagesLength,
                MARGIN,
            );
            setBaseScale(scaled.scale);

            const container = containerRef.current;
            const { width: imageWidth, height: imageHeight } = calculateImageDimensions(
                imageDimensions.width,
                imageDimensions.height,
                scaled.scale,
                zoom,
            );

            const visibleHeight = calculateVisibleHeight(
                container.clientHeight,
                topBarHeight,
                carouselHeight,
                enableCarousel,
                imagesLength,
            );

            const centeredPos = calculateCenteredPosition(
                container.clientWidth,
                imageWidth,
                topBarHeight,
                visibleHeight,
                imageHeight,
            );

            setImagePos(centeredPos);
        };

        const timeoutId = setTimeout(reposition, DETAIL_PANEL_REPOSITION_DELAY);
        let settleId: ReturnType<typeof setTimeout> | undefined;
        let observer: ResizeObserver | undefined;

        if (typeof ResizeObserver !== 'undefined') {
            observer = new ResizeObserver(() => {
                clearTimeout(settleId);
                settleId = setTimeout(reposition, DETAIL_PANEL_SETTLE_DELAY);
            });
            observer.observe(containerRef.current);
        }

        const stopId = setTimeout(() => observer?.disconnect(), DETAIL_PANEL_OBSERVE_LIMIT);

        return () => {
            clearTimeout(timeoutId);
            clearTimeout(settleId);
            clearTimeout(stopId);
            observer?.disconnect();
        };
    }, [
        showDetail,
        containerRef,
        imageDimensions,
        zoom,
        topBarHeight,
        carouselHeight,
        enableCarousel,
        imagesLength,
        setHasManuallyPanned,
        setBaseScale,
        setImagePos,
    ]);
}
