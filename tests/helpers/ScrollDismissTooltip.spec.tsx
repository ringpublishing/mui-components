import React from 'react';
import { afterEach, beforeEach, describe, it, expect, vi, type Mock } from 'vitest';
import { createTheme, ThemeProvider, type ThemeOptions } from '@mui/material/styles';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ScrollDismissTooltip } from '../../src/helpers/ScrollDismissTooltip.js';

// No theme here, so MUI's default `enterDelay` applies: the tooltip opens in a timer, after the hover.
function renderInScrolledList(props: Partial<React.ComponentProps<typeof ScrollDismissTooltip>> = {}): HTMLElement {
    render(
        <>
            <div data-testid="list" style={{ height: 40, overflow: 'auto' }}>
                <ScrollDismissTooltip title="Full label" {...props}>
                    <span>Option</span>
                </ScrollDismissTooltip>
            </div>
            <div data-testid="other" style={{ height: 40, overflow: 'auto' }} />
        </>,
    );

    return screen.getByTestId('list');
}

async function hoverOption(): Promise<void> {
    fireEvent.mouseOver(screen.getByText('Option'));
    await screen.findByRole('tooltip');
}

// Longer than MUI's `enterDelay` (100 ms) and `leaveDelay` (0 ms), so the tooltip's open and close timers have run.
async function waitForTimers(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 200));
    });
}

// A closing tooltip stays in the DOM while it fades, so `onClose` tells whether it was asked to close.
function expectOpen(onClose: Mock): void {
    expect(screen.getByRole('tooltip')).toBeDefined();
    expect(onClose).not.toHaveBeenCalled();
}

describe('ScrollDismissTooltip', () => {
    it('opens on hover', async () => {
        renderInScrolledList();

        await hoverOption();

        expect(screen.getByRole('tooltip').textContent).toBe('Full label');
    });

    it('closes when the list under it scrolls', async () => {
        const list = renderInScrolledList();
        await hoverOption();

        act(() => {
            fireEvent.scroll(list);
        });

        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    });

    it('closes when the pointer leaves the anchor', async () => {
        renderInScrolledList();
        await hoverOption();

        fireEvent.mouseLeave(screen.getByText('Option'));

        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    });

    it('closes when the page scrolls', async () => {
        renderInScrolledList();
        await hoverOption();

        act(() => {
            fireEvent.scroll(document);
        });

        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    });

    it('closes when the wheel turns over the tooltip itself', async () => {
        renderInScrolledList();
        await hoverOption();

        act(() => {
            fireEvent.wheel(screen.getByRole('tooltip'));
        });

        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
    });

    it('calls onClose once when the list under it scrolls', async () => {
        const onClose = vi.fn();
        const list = renderInScrolledList({ onClose });
        await hoverOption();

        act(() => {
            fireEvent.scroll(list);
        });
        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());

        // The pointer leaves an anchor whose tooltip is already closed.
        fireEvent.mouseLeave(screen.getByText('Option'));
        await waitForTimers();

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('calls onClose once when the wheel turns over the tooltip', async () => {
        const onClose = vi.fn();
        renderInScrolledList({ onClose });
        await hoverOption();

        act(() => {
            fireEvent.wheel(screen.getByRole('tooltip'));
        });
        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('stays open when a container that does not hold the anchor scrolls', async () => {
        const onClose = vi.fn();
        renderInScrolledList({ onClose });
        await hoverOption();

        fireEvent.scroll(screen.getByTestId('other'));

        expectOpen(onClose);
    });

    it('stays open when the anchor scrolls its own content, as an input does while typing', async () => {
        const onClose = vi.fn();
        renderInScrolledList({ onClose });
        await hoverOption();

        fireEvent.scroll(screen.getByText('Option'));

        expectOpen(onClose);
    });

    it('stays open when the wheel turns outside the tooltip without scrolling anything', async () => {
        const onClose = vi.fn();
        renderInScrolledList({ onClose });
        await hoverOption();

        fireEvent.wheel(screen.getByTestId('other'));

        expectOpen(onClose);
    });

    it('stays hoverable, so the pointer can move onto the tooltip', async () => {
        renderInScrolledList();
        await hoverOption();

        expect(screen.getByRole('tooltip').className).toContain('MuiTooltip-popperInteractive');
    });

    it('leaves a tooltip with a controlled open to its owner when the list scrolls or the wheel turns over it', () => {
        const onClose = vi.fn();
        const list = renderInScrolledList({ open: true, onClose });

        fireEvent.scroll(list);
        fireEvent.wheel(screen.getByRole('tooltip'));

        expect(onClose).not.toHaveBeenCalled();
        expect(screen.getByRole('tooltip')).toBeDefined();
    });

    it('listens to nothing while closed', () => {
        const addEventListener = vi.spyOn(document, 'addEventListener');
        renderInScrolledList();

        expect(addEventListener.mock.calls.map(([type]) => type)).not.toContain('wheel');
        addEventListener.mockRestore();
    });

    it('does not open later when it was hovered while its title was empty', async () => {
        const { rerender } = render(
            <ScrollDismissTooltip title="">
                <span>Option</span>
            </ScrollDismissTooltip>,
        );

        fireEvent.mouseOver(screen.getByText('Option'));
        await waitForTimers();
        fireEvent.mouseLeave(screen.getByText('Option'));
        await waitForTimers();
        rerender(
            <ScrollDismissTooltip title="Full label">
                <span>Option</span>
            </ScrollDismissTooltip>,
        );

        await waitForTimers();
        expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('does not open later when its title emptied while it was open', async () => {
        const { rerender } = render(
            <ScrollDismissTooltip title="Full label">
                <span>Option</span>
            </ScrollDismissTooltip>,
        );
        await hoverOption();

        rerender(
            <ScrollDismissTooltip title="">
                <span>Option</span>
            </ScrollDismissTooltip>,
        );
        fireEvent.mouseLeave(screen.getByText('Option'));
        await waitForTimers();
        rerender(
            <ScrollDismissTooltip title="Full label">
                <span>Option</span>
            </ScrollDismissTooltip>,
        );

        await waitForTimers();
        expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('keeps the Popper modifiers a consumer passes in PopperProps', async () => {
        const consumerModifier = { name: 'consumerModifier', enabled: true, phase: 'main' as const, fn: vi.fn() };
        renderInScrolledList({ PopperProps: { modifiers: [consumerModifier] } });

        await hoverOption();

        await waitFor(() => expect(consumerModifier.fn).toHaveBeenCalled());
    });

    it('keeps the popper props a consumer passes in componentsProps', async () => {
        renderInScrolledList({ componentsProps: { popper: { className: 'consumer-popper' } } });

        await hoverOption();

        expect(screen.getByRole('tooltip').className).toContain('consumer-popper');
    });

    it('keeps the popper props a consumer passes in slotProps.popper as a function', async () => {
        renderInScrolledList({ slotProps: { popper: (): object => ({ className: 'consumer-popper' }) } });

        await hoverOption();

        expect(screen.getByRole('tooltip').className).toContain('consumer-popper');
    });

    it('still closes on scroll when a consumer passes its own Popper modifiers', async () => {
        const consumerModifier = { name: 'consumerModifier', enabled: true, phase: 'main' as const, fn: vi.fn() };
        const list = renderInScrolledList({ slotProps: { popper: { modifiers: [consumerModifier] } } });
        await hoverOption();

        act(() => {
            fireEvent.scroll(list);
        });

        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());
        expect(consumerModifier.fn).toHaveBeenCalled();
    });

    it('shows a title that arrives while the pointer rests on the anchor', async () => {
        const onOpen = vi.fn();
        const { rerender } = render(
            <ScrollDismissTooltip title="" onOpen={onOpen}>
                <span>Option</span>
            </ScrollDismissTooltip>,
        );

        fireEvent.mouseOver(screen.getByText('Option'));
        await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1));
        rerender(
            <ScrollDismissTooltip title="Loaded">
                <span>Option</span>
            </ScrollDismissTooltip>,
        );

        expect((await screen.findByRole('tooltip')).textContent).toBe('Loaded');
    });

    it('calls onClose once when two containers of the anchor scroll before the tooltip renders closed', async () => {
        const onClose = vi.fn();
        render(
            <div data-testid="outer">
                <div data-testid="inner">
                    <ScrollDismissTooltip title="Full label" onClose={onClose}>
                        <span>Option</span>
                    </ScrollDismissTooltip>
                </div>
            </div>,
        );
        await hoverOption();

        act(() => {
            fireEvent.scroll(screen.getByTestId('inner'));
            fireEvent.scroll(screen.getByTestId('outer'));
        });
        await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull());

        expect(onClose).toHaveBeenCalledTimes(1);
    });

    describe('popper props from the theme', () => {
        function renderWithThemePopper(popper: object | (() => object)): void {
            const theme = createTheme({
                components: { MuiTooltip: { defaultProps: { slotProps: { popper } } } },
            } as ThemeOptions);

            render(
                <ThemeProvider theme={theme}>
                    <ScrollDismissTooltip title="Full label">
                        <span>Option</span>
                    </ScrollDismissTooltip>
                </ThemeProvider>,
            );
        }

        it('keeps the modifiers', async () => {
            const fn = vi.fn();
            renderWithThemePopper({ modifiers: [{ name: 'themeModifier', enabled: true, phase: 'main', fn }] });

            await hoverOption();

            await waitFor(() => expect(fn).toHaveBeenCalled());
        });

        it('keeps the props given as a function', async () => {
            renderWithThemePopper(() => ({ className: 'theme-popper' }));

            await hoverOption();

            expect(screen.getByRole('tooltip').className).toContain('theme-popper');
        });
    });

    it('does not rebuild an open popper when its parent renders again with new popper props', async () => {
        const effect = vi.fn();
        const modifiers = [{ name: 'consumerModifier', enabled: true, phase: 'main' as const, effect }];
        const tooltip = (): React.JSX.Element => (
            <ScrollDismissTooltip title="Full label" slotProps={{ popper: { className: 'consumer', modifiers } }}>
                <span>Option</span>
            </ScrollDismissTooltip>
        );
        const { rerender } = render(tooltip());
        await hoverOption();
        await waitFor(() => expect(effect).toHaveBeenCalled());
        const built = effect.mock.calls.length;

        rerender(tooltip());
        rerender(tooltip());

        expect(effect).toHaveBeenCalledTimes(built);
    });

    it('gives its ref the anchor', () => {
        const ref = React.createRef<HTMLSpanElement>();

        render(
            <ScrollDismissTooltip title="Full label" ref={ref}>
                <span>Option</span>
            </ScrollDismissTooltip>,
        );

        expect(ref.current).toBe(screen.getByText('Option'));
    });

    it('stops listening when it unmounts while open', async () => {
        const added = vi.spyOn(document, 'addEventListener');
        const removed = vi.spyOn(document, 'removeEventListener');
        const scrollAndWheel = (calls: unknown[][]): unknown[][] =>
            calls.filter(([type]) => type === 'scroll' || type === 'wheel').map(([type, listener]) => [type, listener]);
        const { unmount } = render(
            <ScrollDismissTooltip title="Full label">
                <span>Option</span>
            </ScrollDismissTooltip>,
        );
        await hoverOption();

        unmount();

        expect(scrollAndWheel(added.mock.calls)).toHaveLength(2);
        expect(scrollAndWheel(removed.mock.calls)).toEqual(scrollAndWheel(added.mock.calls));
        added.mockRestore();
        removed.mockRestore();
    });

    describe('with the delays of the theme', () => {
        const theme = createTheme({
            components: { MuiTooltip: { defaultProps: { enterDelay: 500, enterNextDelay: 500 } } },
        } as unknown as ThemeOptions);

        // Opens the first tooltip, moves to the second and returns whether it is open after `ms`.
        const isNextOpenAfter = (
            ms: number,
            delays: Partial<React.ComponentProps<typeof ScrollDismissTooltip>>,
        ): boolean => {
            render(
                <ThemeProvider theme={theme}>
                    {['First', 'Second'].map((name) => (
                        <ScrollDismissTooltip key={name} title={`${name} tooltip`} {...delays}>
                            <button type="button">{name}</button>
                        </ScrollDismissTooltip>
                    ))}
                </ThemeProvider>,
            );

            const advance = (time: number): void => {
                act(() => {
                    vi.advanceTimersByTime(time);
                });
            };

            fireEvent.mouseOver(screen.getByText('First'));
            advance(500);
            expect(screen.getByText('First tooltip')).toBeDefined();
            fireEvent.mouseLeave(screen.getByText('First'));
            fireEvent.mouseOver(screen.getByText('Second'));
            advance(ms);

            const isOpen = screen.queryByText('Second tooltip') !== null;

            // MUI remembers for 800 ms that a tooltip was open.
            fireEvent.mouseLeave(screen.getByText('Second'));
            advance(1000);

            return isOpen;
        };

        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('waits its own `enterDelay` right after another tooltip too', () => {
            expect(isNextOpenAfter(100, { enterDelay: 100 })).toBe(true);
        });

        it('waits `enterNextDelay` right after another tooltip when it is given', () => {
            expect(isNextOpenAfter(299, { enterDelay: 100, enterNextDelay: 300 })).toBe(false);
        });

        it('waits the delay of the theme without delays of its own', () => {
            expect(isNextOpenAfter(499, {})).toBe(false);
        });
    });
});
