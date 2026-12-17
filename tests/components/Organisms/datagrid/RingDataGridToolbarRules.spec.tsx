import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { GridColDef, GridRowsProp } from '@mui/x-data-grid-pro';
import { act, fireEvent, render } from '../../../test-utils/customRenderer.js';
import { CommonLanguages, RingDataGrid, RingDataGridProps, ThemeConfig } from '../../../../src/index.js';

const columns: GridColDef[] = [{ field: 'title', headerName: 'Title', width: 200 }];

const rows: GridRowsProp = [
    { id: 1, title: 'Alpha' },
    { id: 2, title: 'Bravo' },
    { id: 3, title: 'Charlie' },
];

function Grid(props: Partial<RingDataGridProps>): React.JSX.Element {
    return (
        <RingDataGrid
            rows={rows}
            columns={columns}
            totalRowCount={rows.length}
            labels={{ results: 'Results' }}
            showRingToolbar={true}
            {...props}
        />
    );
}

const sortableFields = (
    onPublication = vi.fn(),
    onCreated = vi.fn(),
): NonNullable<RingDataGridProps['sortableFields']> => [
    { name: 'Publication date', key: 'publicationDate', onSortingChange: onPublication },
    { name: 'Created date', key: 'createdDate', onSortingChange: onCreated },
];

afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
});

describe('RingDataGrid toolbar - rules', () => {
    it('renders no toolbar without showRingToolbar, and the additional component at its end with it', () => {
        const without = render(<Grid showRingToolbar={false} refreshItems={vi.fn()} />);

        expect(without.queryByText(/Results/)).toBeNull();
        expect(without.queryByRole('button', { name: 'Refresh' })).toBeNull();
        without.unmount();

        const { getByRole, getByTestId } = render(
            <Grid refreshItems={vi.fn()} additionalComponent={<button type="button">Columns</button>} />,
        );
        const refresh = getByTestId('ring-datatoolbar-refresh');

        expect(refresh.parentElement?.lastElementChild).toBe(getByRole('button', { name: 'Columns' }));
    });

    it('counts the grid’s rows when totalRowCount is 0', () => {
        const { getByText } = render(<Grid totalRowCount={0} />);

        expect(getByText('Results: 3')).toBeTruthy();
    });

    describe('sorting', () => {
        it('starts on the first field and reports the picked one to its own callback', () => {
            const onPublication = vi.fn();
            const onCreated = vi.fn();
            const { getByRole } = render(<Grid sortableFields={sortableFields(onPublication, onCreated)} />);
            const select = getByRole('combobox');

            expect(select.textContent).toBe('Publication date');

            fireEvent.mouseDown(select);
            fireEvent.click(getByRole('option', { name: 'Created date' }));

            expect(onCreated).toHaveBeenCalledWith('createdDate');
            expect(onPublication).not.toHaveBeenCalled();
            expect(getByRole('combobox').textContent).toBe('Created date');
        });

        it('shows sortField in the select', () => {
            const { getByRole } = render(<Grid sortableFields={sortableFields()} sortField="createdDate" />);

            expect(getByRole('combobox').textContent).toBe('Created date');
        });

        it('offers the fields in a menu under a Sort button on a narrow screen', () => {
            // jsdom has no `matchMedia`; this one matches the `max-width` query of a narrow screen.
            vi.stubGlobal(
                'matchMedia',
                (query: string): MediaQueryList =>
                    ({
                        matches: query.includes('max-width'),
                        media: query,
                        onchange: null,
                        addListener: vi.fn(),
                        removeListener: vi.fn(),
                        addEventListener: vi.fn(),
                        removeEventListener: vi.fn(),
                        dispatchEvent: vi.fn(),
                    }) as MediaQueryList,
            );
            const onCreated = vi.fn();
            const { getByRole, getByTestId, queryByRole } = render(
                <Grid sortableFields={sortableFields(vi.fn(), onCreated)} />,
            );

            expect(queryByRole('combobox')).toBeNull();

            fireEvent.click(getByRole('button', { name: 'Sort' }));

            expect(getByTestId('ring-datatoolbar-sort')).toBe(getByRole('button', { name: 'Sort', hidden: true }));
            expect(getByTestId('ring-datatoolbar-sort-menu-item-1').textContent?.trim()).toBe('Created date');

            fireEvent.click(getByRole('menuitem', { name: 'Created date' }));

            expect(onCreated).toHaveBeenCalledWith('createdDate');
        });
    });

    describe('refresh', () => {
        it('names the refresh button and reports a click to refreshItems and refreshCallback', () => {
            const refreshItems = vi.fn();
            const refreshCallback = vi.fn();
            const { getByRole, unmount } = render(
                <Grid refreshItems={refreshItems} refreshCallback={refreshCallback} />,
            );

            fireEvent.click(getByRole('button', { name: 'Refresh' }));

            expect(refreshItems).toHaveBeenCalledTimes(1);
            expect(refreshCallback).toHaveBeenCalledTimes(1);
            unmount();

            const labelled = render(
                <Grid refreshItems={refreshItems} labels={{ results: 'Wyniki', refresh: 'Odśwież' }} />,
            );

            expect(labelled.getByRole('button', { name: 'Odśwież' })).toBeTruthy();
        });

        it('labels the error placeholder’s button in Polish under a Polish theme', async () => {
            const { findByRole } = render(
                <ThemeConfig mode="light" language={CommonLanguages.plPL}>
                    <Grid rows={[]} totalRowCount={0} error={true} refreshCallback={vi.fn()} />
                </ThemeConfig>,
            );

            expect(await findByRole('button', { name: 'Spróbuj ponownie' })).toBeTruthy();
        });
    });

    describe('auto refresh', () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        const advance = (ms: number): void => {
            act(() => {
                vi.advanceTimersByTime(ms);
            });
        };

        it('toggles with a pressed button named after what a click does, and reports the new state', () => {
            const autoRefreshCallback = vi.fn();
            const { getByTestId } = render(
                <Grid refreshItems={vi.fn()} autoRefresh={true} autoRefreshCallback={autoRefreshCallback} />,
            );
            const toggle = getByTestId('ring-datatoolbar-auto-refresh');

            expect(toggle.getAttribute('aria-pressed')).toBe('true');
            expect(toggle.getAttribute('aria-label')).toBe('Disable auto refresh');

            fireEvent.click(toggle);

            expect(toggle.getAttribute('aria-pressed')).toBe('false');
            expect(toggle.getAttribute('aria-label')).toBe('Enable auto refresh');
            expect(autoRefreshCallback).toHaveBeenLastCalledWith(false);
        });

        it('starts switched off with initialState.autoRefreshEnabled false', () => {
            const refreshItems = vi.fn();
            const { getByTestId } = render(
                <Grid
                    refreshItems={refreshItems}
                    autoRefresh={true}
                    refreshRate={1000}
                    initialState={{ autoRefreshEnabled: false }}
                />,
            );

            expect(getByTestId('ring-datatoolbar-auto-refresh').getAttribute('aria-pressed')).toBe('false');

            advance(3000);

            expect(refreshItems).not.toHaveBeenCalled();
        });

        it('refreshes every refreshRate ms while switched on, and stops when switched off', () => {
            const refreshItems = vi.fn();
            const { getByTestId } = render(<Grid refreshItems={refreshItems} autoRefresh={true} refreshRate={1000} />);

            advance(999);
            expect(refreshItems).toHaveBeenCalledTimes(0);
            advance(1);
            expect(refreshItems).toHaveBeenCalledTimes(1);
            advance(2000);
            expect(refreshItems).toHaveBeenCalledTimes(3);

            fireEvent.click(getByTestId('ring-datatoolbar-auto-refresh'));
            advance(5000);

            expect(refreshItems).toHaveBeenCalledTimes(3);
        });

        it('starts the countdown again after a click on refresh', () => {
            const refreshItems = vi.fn();
            const { getByRole } = render(<Grid refreshItems={refreshItems} autoRefresh={true} refreshRate={1000} />);

            advance(600);
            fireEvent.click(getByRole('button', { name: 'Refresh' }));
            expect(refreshItems).toHaveBeenCalledTimes(1);

            advance(900);
            expect(refreshItems).toHaveBeenCalledTimes(1);
            advance(100);
            expect(refreshItems).toHaveBeenCalledTimes(2);
        });

        it('waits while the pointer moves and for userInteractionDebounceDelay after it', () => {
            const refreshItems = vi.fn();

            render(
                <Grid
                    refreshItems={refreshItems}
                    autoRefresh={true}
                    refreshRate={1000}
                    userInteractionDebounceDelay={300}
                />,
            );

            advance(900);
            fireEvent.mouseMove(window);
            advance(250);
            expect(refreshItems).not.toHaveBeenCalled();

            advance(50);
            advance(999);
            expect(refreshItems).not.toHaveBeenCalled();
            advance(1);
            expect(refreshItems).toHaveBeenCalledTimes(1);
        });

        it('keeps refreshing under a moving pointer with disableAutoRefreshOnUserInteraction false', () => {
            const refreshItems = vi.fn();

            render(
                <Grid
                    refreshItems={refreshItems}
                    autoRefresh={true}
                    refreshRate={1000}
                    disableAutoRefreshOnUserInteraction={false}
                />,
            );

            advance(900);
            fireEvent.mouseMove(window);
            advance(100);

            expect(refreshItems).toHaveBeenCalledTimes(1);
        });

        it('waits while offline', () => {
            const refreshItems = vi.fn();
            const onLine = vi.spyOn(navigator, 'onLine', 'get');

            render(<Grid refreshItems={refreshItems} autoRefresh={true} refreshRate={1000} />);

            onLine.mockReturnValue(false);
            act(() => {
                window.dispatchEvent(new Event('offline'));
            });
            advance(3000);
            expect(refreshItems).not.toHaveBeenCalled();

            onLine.mockReturnValue(true);
            act(() => {
                window.dispatchEvent(new Event('online'));
            });
            advance(1000);
            expect(refreshItems).toHaveBeenCalledTimes(1);
        });

        it('waits while the tab is hidden and refreshes as soon as it is shown again', () => {
            const refreshItems = vi.fn();
            const visibility = vi.spyOn(document, 'visibilityState', 'get');

            render(<Grid refreshItems={refreshItems} autoRefresh={true} refreshRate={1000} />);

            visibility.mockReturnValue('hidden');
            act(() => {
                document.dispatchEvent(new Event('visibilitychange'));
            });
            advance(3000);
            expect(refreshItems).not.toHaveBeenCalled();

            visibility.mockReturnValue('visible');
            act(() => {
                document.dispatchEvent(new Event('visibilitychange'));
            });
            expect(refreshItems).toHaveBeenCalledTimes(1);

            advance(999);
            expect(refreshItems).toHaveBeenCalledTimes(1);
            advance(1);
            expect(refreshItems).toHaveBeenCalledTimes(2);
        });
    });
});
