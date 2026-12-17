import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen } from '@testing-library/react';
import { LightBox, type LightBoxProps } from '../../../src/index.js';
import { downloadImage } from '../../../src/helpers/downloadImage.js';
import { renderWithTheme, WithRingThemeHOC } from '../../test-utils/theme.js';

vi.mock('../../../src/helpers/downloadImage.js', () => ({ downloadImage: vi.fn() }));

// jsdom loads no image and lays nothing out: the photo keeps its natural size unknown, so zoom takes its plain branch.
const IMAGES = ['A', 'B', 'C', 'D', 'E', 'F'].map((title) => ({
    id: title.toLowerCase(),
    src: `https://example.com/${title}.jpg`,
    title,
}));

const base: LightBoxProps = { open: true, onClose: vi.fn(), images: IMAGES };

const shownTitle = (): string | null =>
    document.querySelector('.ring-lightbox img:not([alt^="Thumbnail"])')?.getAttribute('alt') ?? null;
const topBar = (): HTMLElement => screen.getByTestId('ring-lightbox-close').parentElement as HTMLElement;
const galleryButton = (): HTMLElement =>
    document.querySelector('.ring-lightbox svg.lucide-gallery-horizontal')?.closest('button') as HTMLElement;

describe('LightBox rules', () => {
    beforeAll(() => {
        globalThis.ResizeObserver = class {
            public observe = vi.fn();

            public unobserve = vi.fn();

            public disconnect = vi.fn();
        } as unknown as typeof ResizeObserver;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('names the dialog and every toolbar control after the root id', () => {
        renderWithTheme(<LightBox {...base} dataTestIdSuffix="gallery" detail={{}} />);

        ['', '-close', '-zoom-out', '-zoom-in', '-fullscreen', '-download', '-toggle-detail', '-next'].forEach((part) =>
            expect(screen.getByTestId(`ring-lightbox-gallery${part}`)).toBeDefined(),
        );

        fireEvent.click(screen.getByTestId('ring-lightbox-gallery-next'));

        expect(screen.getByTestId('ring-lightbox-gallery-previous')).toBeDefined();
    });

    it('opens on initialImageId, or on the first photo for an unknown id, and reports it', () => {
        const onImageChange = vi.fn();
        const { rerender } = renderWithTheme(<LightBox {...base} initialImageId="c" onImageChange={onImageChange} />);

        expect(shownTitle()).toBe('C');
        expect(onImageChange).toHaveBeenLastCalledWith(IMAGES[2]);

        rerender(
            WithRingThemeHOC(<LightBox {...base} open={false} initialImageId="zzz" onImageChange={onImageChange} />),
        );
        rerender(WithRingThemeHOC(<LightBox {...base} initialImageId="zzz" onImageChange={onImageChange} />));

        expect(onImageChange).toHaveBeenLastCalledWith(IMAGES[0]);
    });

    it('asks for more photos when stepping onto one of the last three, unless more are loading', () => {
        const onImagesScrollEnd = vi.fn();
        const { rerender } = renderWithTheme(<LightBox {...base} onImagesScrollEnd={onImagesScrollEnd} />);

        const next = (): void => {
            fireEvent.click(screen.getByTestId('ring-lightbox-next'));
        };

        onImagesScrollEnd.mockClear();
        next();
        next();

        expect(onImagesScrollEnd).not.toHaveBeenCalled();

        next();

        expect(onImagesScrollEnd).toHaveBeenCalledTimes(1);

        rerender(
            WithRingThemeHOC(<LightBox {...base} onImagesScrollEnd={onImagesScrollEnd} moreImagesLoading={true} />),
        );
        onImagesScrollEnd.mockClear();
        next();

        expect(onImagesScrollEnd).not.toHaveBeenCalled();
        expect(document.querySelector('.ring-lightbox .MuiSkeleton-root')).not.toBeNull();
    });

    it('asks for more photos 100ms after opening when the strip of thumbnails does not scroll', () => {
        vi.useFakeTimers();
        const onImagesScrollEnd = vi.fn();

        renderWithTheme(<LightBox {...base} onImagesScrollEnd={onImagesScrollEnd} />);
        act(() => {
            vi.advanceTimersByTime(99);
        });

        expect(onImagesScrollEnd).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(1);
        });

        expect(onImagesScrollEnd).toHaveBeenCalledTimes(1);
    });

    it('asks for more photos when the strip is scrolled within 600px of its end, unless more are loading', () => {
        const onImagesScrollEnd = vi.fn();
        const { rerender } = renderWithTheme(<LightBox {...base} onImagesScrollEnd={onImagesScrollEnd} />);
        const strip = galleryButton().nextElementSibling as HTMLElement;

        const scrollTo = (left: number): void => {
            Object.defineProperties(strip, {
                scrollLeft: { configurable: true, value: left },
                scrollWidth: { configurable: true, value: 2000 },
                clientWidth: { configurable: true, value: 800 },
            });
            fireEvent.scroll(strip);
        };

        onImagesScrollEnd.mockClear();
        scrollTo(599);

        expect(onImagesScrollEnd).not.toHaveBeenCalled();

        scrollTo(600);

        expect(onImagesScrollEnd).toHaveBeenCalledTimes(1);

        rerender(
            WithRingThemeHOC(<LightBox {...base} onImagesScrollEnd={onImagesScrollEnd} moreImagesLoading={true} />),
        );
        onImagesScrollEnd.mockClear();
        scrollTo(1200);

        expect(onImagesScrollEnd).not.toHaveBeenCalled();
    });

    it('shows a thumbnail from thumbnailSrc, and names untitled photos and thumbnails by their place', () => {
        renderWithTheme(
            <LightBox
                {...base}
                images={[
                    { src: 'https://example.com/a.jpg', thumbnailSrc: 'https://example.com/a-small.jpg' },
                    { src: 'https://example.com/b.jpg' },
                ]}
            />,
        );
        const thumbnails = Array.from(galleryButton().nextElementSibling?.querySelectorAll('img') ?? []);

        expect(thumbnails.map((image) => [image.getAttribute('src'), image.getAttribute('alt')])).toEqual([
            ['https://example.com/a-small.jpg', 'Thumbnail 1'],
            ['https://example.com/b.jpg', 'Thumbnail 2'],
        ]);
        expect(shownTitle()).toBe('Image 1');
    });

    it('closes from its button without a reason, reporting no photo, and opens again on the first', () => {
        const onClose = vi.fn();
        const onImageChange = vi.fn();
        const { rerender } = renderWithTheme(
            <LightBox {...base} onClose={onClose} onImageChange={onImageChange} initialImageId="b" />,
        );

        fireEvent.click(screen.getByTestId('ring-lightbox-close'));

        expect(onClose).toHaveBeenCalledWith(expect.anything(), undefined);
        expect(onImageChange).toHaveBeenLastCalledWith(undefined);

        rerender(WithRingThemeHOC(<LightBox {...base} open={false} onClose={onClose} />));
        rerender(WithRingThemeHOC(<LightBox {...base} onClose={onClose} />));

        expect(shownTitle()).toBe('A');
    });

    it('zooms in and out by 10%, never below 100%', () => {
        renderWithTheme(<LightBox {...base} />);
        const zoomOut = screen.getByTestId('ring-lightbox-zoom-out');

        expect(zoomOut.hasAttribute('disabled')).toBe(true);
        expect(screen.getByText('100%')).toBeDefined();

        fireEvent.click(screen.getByTestId('ring-lightbox-zoom-in'));

        expect(screen.getByText('110%')).toBeDefined();
        expect(zoomOut.hasAttribute('disabled')).toBe(false);

        fireEvent.click(zoomOut);

        expect(screen.getByText('100%')).toBeDefined();
    });

    it('downloads the shown photo itself without handleImageDownload, and has a detail toggle only with detail', () => {
        renderWithTheme(<LightBox {...base} initialImageId="d" />);

        fireEvent.click(screen.getByTestId('ring-lightbox-download'));

        expect(downloadImage).toHaveBeenCalledWith(IMAGES[3]);
        expect(screen.queryByTestId('ring-lightbox-toggle-detail')).toBeNull();
    });

    it('hides the top bar 5s after opening and shows it again under the pointer', () => {
        vi.useFakeTimers();
        renderWithTheme(<LightBox {...base} />);

        act(() => {
            vi.advanceTimersByTime(4999);
        });

        expect(getComputedStyle(topBar()).transform).toBe('translateY(0)');

        act(() => {
            vi.advanceTimersByTime(1);
        });

        expect(getComputedStyle(topBar()).transform).toBe('translateY(-100%)');

        fireEvent.mouseEnter(topBar().previousElementSibling as Element);

        expect(getComputedStyle(topBar()).transform).toBe('translateY(0)');
    });

    it('slides the strip of thumbnails away and back with the gallery button', () => {
        renderWithTheme(<LightBox {...base} />);
        const strip = (): HTMLElement => galleryButton().parentElement as HTMLElement;

        expect(getComputedStyle(strip()).transform).toBe('translateY(0)');

        fireEvent.click(galleryButton());

        expect(getComputedStyle(strip()).transform).toBe('translateY(100%)');

        fireEvent.click(galleryButton());

        expect(getComputedStyle(strip()).transform).toBe('translateY(0)');
    });
});
