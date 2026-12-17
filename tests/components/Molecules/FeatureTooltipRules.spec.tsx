import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { FeatureTooltip, type FeatureTooltipProps } from '../../../src/index.js';
import { renderWithTheme, WithRingThemeHOC } from '../../test-utils/theme.js';

const FUTURE = '2999-01-01T00:00:00.000Z';
const PAST = '2000-01-01T00:00:00.000Z';

const base: FeatureTooltipProps = {
    id: 'tip',
    title: 'New filters',
    message: 'Filter the list by author.',
    endDate: FUTURE,
    children: <button type="button">Filters</button>,
};

const stored = (): unknown => JSON.parse(localStorage.getItem('FeatureTooltips') ?? 'null');
const tooltip = (): HTMLElement => screen.getByRole('tooltip').querySelector('.MuiTooltip-tooltip') as HTMLElement;

describe('FeatureTooltip rules', () => {
    beforeEach(() => {
        localStorage.clear();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('names the anchor, the card, the close button and both actions after the root id', async () => {
        renderWithTheme(
            <FeatureTooltip
                {...base}
                dataTestIdSuffix="filters"
                actions={[
                    { label: 'Try', onClick: vi.fn() },
                    { label: 'Later', onClick: vi.fn() },
                ]}
            />,
        );

        expect(screen.getByTestId('ring-featuretooltip-filters').textContent).toBe('Filters');
        await screen.findByRole('tooltip');
        ['-content', '-close', '-button-primary', '-button-secondary'].forEach((part) =>
            expect(screen.getByTestId(`ring-featuretooltip-filters${part}`)).toBeDefined(),
        );
    });

    it('shows again while the stored count stays under capping', async () => {
        localStorage.setItem('FeatureTooltips', JSON.stringify([{ id: 'tip', endDate: FUTURE, shown: 1 }]));
        renderWithTheme(<FeatureTooltip {...base} capping={2} />);

        expect(await screen.findByRole('tooltip')).toBeDefined();
    });

    it('opens after showDelay and calls onShow then', () => {
        vi.useFakeTimers();
        const onShow = vi.fn();

        renderWithTheme(<FeatureTooltip {...base} showDelay={1000} onShow={onShow} />);
        act(() => {
            vi.advanceTimersByTime(999);
        });

        expect(screen.queryByRole('tooltip')).toBeNull();
        expect(onShow).not.toHaveBeenCalled();

        act(() => {
            vi.advanceTimersByTime(1);
        });

        expect(onShow).toHaveBeenCalledTimes(1);
        expect(screen.getByRole('tooltip')).toBeDefined();
    });

    it('closes on the close button, calls onClose and stores the count without expired entries', async () => {
        localStorage.setItem(
            'FeatureTooltips',
            JSON.stringify([
                { id: 'old', endDate: PAST, shown: 1 },
                { id: 'other', endDate: FUTURE, shown: 1 },
                { id: 'tip', endDate: FUTURE, shown: 0 },
            ]),
        );
        const onClose = vi.fn();

        renderWithTheme(<FeatureTooltip {...base} onClose={onClose} />);
        await screen.findByRole('tooltip');
        fireEvent.click(screen.getByTestId('ring-featuretooltip-close'));

        expect(onClose).toHaveBeenCalledTimes(1);
        expect(stored()).toEqual([
            { id: 'other', endDate: FUTURE, shown: 1 },
            { id: 'tip', endDate: FUTURE, shown: 1 },
        ]);
        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    });

    it('runs an action with its event, stores the count and closes', async () => {
        const onClick = vi.fn();

        renderWithTheme(<FeatureTooltip {...base} actions={[{ label: 'Try', onClick }]} />);
        await screen.findByRole('tooltip');
        fireEvent.click(screen.getByTestId('ring-featuretooltip-button-primary'));

        expect(onClick).toHaveBeenCalledWith(expect.objectContaining({ type: 'click' }));
        expect(stored()).toEqual([{ id: 'tip', endDate: FUTURE, shown: 1 }]);
        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    });

    it('puts the secondary action first, links to a new tab with the bubble UTM, and has no row without actions', async () => {
        const { unmount } = renderWithTheme(
            <FeatureTooltip
                {...base}
                actions={[
                    { label: 'Read', href: 'https://example.com/guide' },
                    { label: 'Docs', href: 'example.com/docs?utm_source=news' },
                ]}
            />,
        );

        await screen.findByRole('tooltip');
        const primary = screen.getByTestId('ring-featuretooltip-button-primary');
        const secondary = screen.getByTestId('ring-featuretooltip-button-secondary');

        expect(secondary.nextElementSibling).toBe(primary);
        expect(primary.className).toContain('MuiButton-contained');
        expect(secondary.className).toContain('MuiButton-text');
        expect(primary.getAttribute('href')).toBe('https://example.com/guide?utm_source=inapp&utm_medium=bubble');
        expect(primary.getAttribute('target')).toBe('_blank');
        expect(secondary.getAttribute('href')).toBe('https://example.com/docs?utm_source=news');

        unmount();
        localStorage.clear();
        renderWithTheme(<FeatureTooltip {...base} actions={[]} />);
        await screen.findByRole('tooltip');

        expect(screen.getByRole('tooltip').querySelector('.MuiCardActions-root')).toBeNull();
    });

    it('drops an empty message and shows a video instead of an image', async () => {
        renderWithTheme(
            <FeatureTooltip
                {...base}
                message=""
                videoEmbed="https://www.youtube.com/embed/abc"
                image="https://example.com/a.png"
            />,
        );
        await screen.findByRole('tooltip');
        const card = screen.getByTestId('ring-featuretooltip-content');

        expect(card.querySelector('.MuiTypography-caption')).toBeNull();
        expect(card.querySelector('iframe')?.getAttribute('src')).toBe('https://www.youtube.com/embed/abc');
        expect(card.querySelector('img')).toBeNull();
    });

    it('sizes the bubble for text, an image and a video with and without actions', async () => {
        const { rerender } = renderWithTheme(<FeatureTooltip {...base} />);

        await screen.findByRole('tooltip');
        expect([getComputedStyle(tooltip()).minWidth, getComputedStyle(tooltip()).minHeight]).toEqual([
            '320px',
            '144px',
        ]);

        rerender(WithRingThemeHOC(<FeatureTooltip {...base} image="https://example.com/a.png" />));
        expect(getComputedStyle(tooltip()).minWidth).toBe('480px');

        rerender(
            WithRingThemeHOC(<FeatureTooltip {...base} videoEmbed="https://www.youtube.com/embed/abc" actions={[]} />),
        );
        expect(getComputedStyle(tooltip()).minHeight).toBe('350px');

        rerender(
            WithRingThemeHOC(
                <FeatureTooltip
                    {...base}
                    videoEmbed="https://www.youtube.com/embed/abc"
                    actions={[{ label: 'Try', onClick: vi.fn() }]}
                />,
            ),
        );
        expect(getComputedStyle(tooltip()).minHeight).toBe('410px');
    });

    it('passes the remaining props on to the tooltip', async () => {
        renderWithTheme(<FeatureTooltip {...base} placement="right" />);
        await screen.findByRole('tooltip');

        expect(tooltip().className).toContain('MuiTooltip-tooltipPlacementRight');
    });

    it('treats a stored value that is not JSON as empty and still shows', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

        localStorage.setItem('FeatureTooltips', 'not json');
        renderWithTheme(<FeatureTooltip {...base} />);

        expect(await screen.findByRole('tooltip')).toBeDefined();
        expect(warn).toHaveBeenCalled();
        warn.mockRestore();
    });
});
