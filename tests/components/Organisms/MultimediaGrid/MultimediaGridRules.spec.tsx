import React from 'react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { GridRowSelectionModel } from '@mui/x-data-grid-pro';
import {
    MultimediaGrid,
    useActiveCardChange,
    useGridApiRef,
    type MediaGridApi,
} from '../../../../src/components/Organisms/MultimediaGrid/MultimediaGrid.js';
import { calculateOptimalRectangleLayout } from '../../../../src/components/Organisms/MultimediaGrid/calculateOptimalLayout.js';
import { useCellRatio } from '../../../../src/components/Organisms/MultimediaGrid/useCellRatio.js';
import { useCurrentBreakpoint } from '../../../../src/components/Organisms/MultimediaGrid/useCurrentBreakpoint.js';
import { CommonLanguages } from '../../../../src/helpers/commonTypes.js';
import { ThemeConfig } from '../../../../src/theme/theme.js';
import { renderWithTheme, WithRingThemeHOC } from '../../../test-utils/theme.js';

// jsdom lays nothing out, so no card is drawn; the grid's rules are read through its api.
const ITEMS = [
    { id: '1', title: 'Dunes' },
    { id: '2', title: 'Harbour' },
    { id: '3', title: 'Forest' },
];

const model = (...ids: string[]): GridRowSelectionModel => ({ type: 'include', ids: new Set(ids) });

let api: MediaGridApi;

function Grid(props: Partial<React.ComponentProps<typeof MultimediaGrid>>): React.JSX.Element {
    const apiRef = useGridApiRef();

    React.useEffect(() => {
        api = apiRef;
    }, [apiRef]);

    return <MultimediaGrid items={ITEMS} apiRef={apiRef} {...props} />;
}

describe('MultimediaGrid rules', () => {
    beforeAll(() => {
        globalThis.ResizeObserver = class {
            public observe = vi.fn();

            public unobserve = vi.fn();

            public disconnect = vi.fn();
        } as unknown as typeof ResizeObserver;
    });

    it('offers to try again only with refreshItems, which the button calls, under the caller’s label', () => {
        const refreshItems = vi.fn();
        const { rerender } = renderWithTheme(<MultimediaGrid items={[]} error={true} />);

        expect(screen.queryByRole('button')).toBeNull();

        rerender(WithRingThemeHOC(<MultimediaGrid items={[]} error={true} refreshItems={refreshItems} />));
        fireEvent.click(screen.getByRole('button', { name: 'Try again' }));

        expect(refreshItems).toHaveBeenCalledTimes(1);

        rerender(
            WithRingThemeHOC(
                <MultimediaGrid
                    items={[]}
                    error={true}
                    refreshItems={refreshItems}
                    placeholderLabels={{ tryAgainButton: 'Reload' }}
                />,
            ),
        );

        expect(screen.getByRole('button', { name: 'Reload' })).toBeDefined();
    });

    it('offers to try again in Polish under a Polish theme', () => {
        render(
            <ThemeConfig mode="light" language={CommonLanguages.plPL}>
                <MultimediaGrid items={[]} error={true} refreshItems={vi.fn()} />
            </ThemeConfig>,
        );

        expect(screen.getByRole('button', { name: 'Spróbuj ponownie' })).toBeDefined();
    });

    it('fills the given apiRef with the items and turns selection on with checkboxes or bulk actions', () => {
        const { rerender } = renderWithTheme(<Grid />);

        expect(api.current?.getAllItems().map((item) => item.id)).toEqual(['1', '2', '3']);
        expect(api.current?.isSelectionEnabled()).toBe(false);

        rerender(WithRingThemeHOC(<Grid checkboxSelection={true} disableSelectionOnClick={true} />));

        expect(api.current?.isSelectionEnabled()).toBe(true);
        expect(api.current?.isSelectionOnClickDisabled()).toBe(true);

        rerender(WithRingThemeHOC(<Grid enableBulkActions={true} />));
        expect(api.current?.isSelectionEnabled()).toBe(true);

        rerender(WithRingThemeHOC(<Grid checkboxSelection={true} disableSelection={true} />));
        expect(api.current?.isSelectionEnabled()).toBe(false);
    });

    it('reports a selection change with its reason and the selected items', () => {
        const onSelectionModelChange = vi.fn();

        renderWithTheme(<Grid checkboxSelection={true} onSelectionModelChange={onSelectionModelChange} />);
        act(() => {
            api.current?.toggleItemSelection('2');
        });

        expect(onSelectionModelChange).toHaveBeenLastCalledWith(model('2'), { reason: 'toggleItem' });
        expect(api.current?.getSelectedItems().map((item) => item.id)).toEqual(['2']);

        act(() => {
            api.current?.clearSelection();
        });

        expect(onSelectionModelChange).toHaveBeenLastCalledWith(model(), { reason: 'clearSelection' });
    });

    it('ignores a selection while it is off, warning about it', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const onSelectionModelChange = vi.fn();

        const { rerender } = renderWithTheme(<Grid onSelectionModelChange={onSelectionModelChange} />);
        act(() => {
            api.current?.toggleItemSelection('2');
        });

        expect(api.current?.isItemSelected('2')).toBe(false);
        expect(onSelectionModelChange).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalled();

        rerender(
            WithRingThemeHOC(<Grid selectionModel={model('2')} onSelectionModelChange={onSelectionModelChange} />),
        );

        expect(api.current?.isItemSelected('2')).toBe(false);
        warn.mockRestore();
    });

    it('takes a controlled selectionModel without reporting it back, leaving unknown ids out of the items', () => {
        const onSelectionModelChange = vi.fn();
        const { rerender } = renderWithTheme(
            <Grid
                checkboxSelection={true}
                selectionModel={model('2')}
                onSelectionModelChange={onSelectionModelChange}
            />,
        );

        expect(api.current?.isItemSelected('2')).toBe(true);

        const select = (selection: GridRowSelectionModel): void =>
            rerender(
                WithRingThemeHOC(
                    <Grid
                        checkboxSelection={true}
                        selectionModel={selection}
                        onSelectionModelChange={onSelectionModelChange}
                    />,
                ),
            );

        select(model('3'));
        expect([api.current?.isItemSelected('2'), api.current?.isItemSelected('3')]).toEqual([false, true]);

        select(model('1', '3', 'gone'));
        expect([api.current?.isItemSelected('1'), api.current?.isItemSelected('2')]).toEqual([true, false]);
        // An id no item has stays out of the selected items.
        expect(api.current?.getSelectedItems().map((item) => item.id)).toEqual(['1', '3']);

        select(model());
        expect(api.current?.getSelectedItems()).toEqual([]);
        expect(onSelectionModelChange).not.toHaveBeenCalled();
    });

    it('tells its subscribers which card became active', () => {
        const onActive = vi.fn();

        function ListeningGrid(): React.JSX.Element {
            const apiRef = useGridApiRef();

            useActiveCardChange(apiRef, onActive);
            React.useEffect(() => {
                api = apiRef;
            }, [apiRef]);

            return <MultimediaGrid items={ITEMS} apiRef={apiRef} checkboxSelection={true} />;
        }

        renderWithTheme(<ListeningGrid />);
        act(() => {
            api.current?.setActiveCardId('3');
        });

        expect(onActive).toHaveBeenLastCalledWith({ activeCardId: '3' });
        expect(api.current?.isCardActive('3')).toBe(true);

        // A selection is not an active card change.
        act(() => {
            api.current?.toggleItemSelection('1');
        });

        expect(onActive).toHaveBeenCalledTimes(1);
    });

    it('takes its breakpoint from the width of its container: sm from 600px, md from 900px, lg from 1200px', () => {
        const { result, rerender } = renderHook((width: number) => useCurrentBreakpoint(width), {
            initialProps: 599,
        });

        const at = (width: number): string => {
            rerender(width);

            return result.current;
        };

        expect([at(599), at(600), at(899), at(900), at(1199), at(1200)]).toEqual(['xs', 'sm', 'sm', 'md', 'md', 'lg']);
    });

    it('sizes a card by its breakpoint’s proportion, the caller’s, or as a square when it cannot read one', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        const ratio = (cellRatio: string | undefined, breakpoint: 'xs' | 'md'): number =>
            renderHook(() => useCellRatio(cellRatio, breakpoint)).result.current;

        expect([ratio(undefined, 'xs'), ratio(undefined, 'md'), ratio('1/2', 'md')]).toEqual([5 / 4, 4 / 3, 2]);
        expect([ratio('wide/2', 'md'), ratio('2/tall', 'md'), ratio('0/2', 'md')]).toEqual([1, 1, 1]);
        expect(warn).toHaveBeenCalledTimes(3);
        warn.mockRestore();
    });

    it('fits as many dynamic cards in a row as keeps them closest to their size', () => {
        expect(calculateOptimalRectangleLayout(900, 200, 300, 8)).toEqual({
            countPerRow: 4,
            scale: 1.075,
            width: 215,
            height: 322.5,
        });
        expect(calculateOptimalRectangleLayout(1000, 200, 300, 8).countPerRow).toBe(5);
    });
});
