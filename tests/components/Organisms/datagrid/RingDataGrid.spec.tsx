import { afterEach, describe, expect, it, vi } from 'vitest';
import React, { useEffect } from 'react';
import { GridColDef, GridRowsProp } from '@mui/x-data-grid';
import { Trash2, Pencil, ListFilter } from 'lucide-react';
import { render } from '../../../test-utils/customRenderer.js';
import { DEFAULT_LUCIDE_ICON_SIZE, RingDataGrid } from '../../../../src/index.js';

let cellMounts = 0;

function MountCountingCell(): React.JSX.Element {
    useEffect(() => {
        cellMounts += 1;
    }, []);

    return <span>cell</span>;
}

describe('RingDataGrid', () => {
    const rows: GridRowsProp = [
        {
            id: 0,
            title: 'Article 1',
            publicationDate: '10/16/2003, 7:11:27 PM',
            createdDate: '6/23/1979, 10:49:45 AM',
        },
        {
            id: 1,
            title: 'Article 2',
            publicationDate: '7/13/2022, 9:39:01 AM',
            createdDate: '2/14/2010, 1:58:50 PM',
        },
    ];

    const columns: GridColDef[] = [
        { field: 'title', headerName: 'Title', width: 200 },
        { field: 'publicationDate', headerName: 'Publication date', width: 200 },
    ];

    const sortableFields = [
        { name: 'Publication date', key: 'publicationDate', onSortingChange: (): null => null },
        { name: 'Created date', key: 'createdDate', onSortingChange: (): null => null },
    ];
    const labels = {
        results: 'Results',
        refresh: 'Refresh',
        enableAutoRefresh: 'Enable auto refresh',
        disableAutoRefresh: 'Disable auto refresh',
    };

    it('should render correctly data grid with custom toolbar', () => {
        expect(
            render(
                <RingDataGrid
                    rows={rows}
                    columns={columns}
                    labels={labels}
                    showRingToolbar={true}
                    sortableFields={sortableFields}
                    autoRefresh={false}
                    refreshCallback={(): null => null}
                    refreshItems={(): null => null}
                    totalRowCount={6400}
                    additionalComponent={<ListFilter size={DEFAULT_LUCIDE_ICON_SIZE} onClick={(): null => null} />}
                />,
            ).container,
        ).toMatchSnapshot();
    });

    it('should render correctly data grid with auto refresh', () => {
        expect(
            render(
                <RingDataGrid
                    rows={rows}
                    columns={columns}
                    labels={labels}
                    showRingToolbar={true}
                    sortableFields={sortableFields}
                    autoRefresh={true}
                    refreshRate={30000}
                    userInteractionDebounceDelay={1000}
                    disableAutoRefreshOnUserInteraction={false}
                    refreshCallback={(): null => null}
                    refreshItems={(): null => null}
                    totalRowCount={6400}
                    additionalComponent={<ListFilter size={DEFAULT_LUCIDE_ICON_SIZE} onClick={(): null => null} />}
                />,
            ).container,
        ).toMatchSnapshot();
    });

    it('should render correctly data grid with bulk actions', () => {
        expect(
            render(
                <RingDataGrid
                    rows={rows}
                    columns={columns}
                    labels={labels}
                    showRingToolbar={true}
                    sortableFields={sortableFields}
                    autoRefresh={false}
                    refreshCallback={(): null => null}
                    refreshItems={(): null => null}
                    enableBulkActions={true}
                    bulkActions={[
                        {
                            tooltip: 'Delete',
                            onClick: (): null => null,
                            icon: <Trash2 size={DEFAULT_LUCIDE_ICON_SIZE} />,
                        },
                        {
                            tooltip: 'Edit',
                            onClick: (): null => null,
                            icon: <Pencil size={DEFAULT_LUCIDE_ICON_SIZE} />,
                        },
                    ]}
                    totalRowCount={6400}
                    maxSelectedRowsCount={5000}
                    onBulkActionsClose={(): null => null}
                    additionalComponent={<ListFilter size={DEFAULT_LUCIDE_ICON_SIZE} onClick={(): null => null} />}
                />,
            ).container,
        ).toMatchSnapshot();
    });

    describe('placeholderLabels', () => {
        it('renders default localized empty-state labels when placeholderLabels is omitted', async () => {
            const { findByText } = render(
                <RingDataGrid rows={[]} columns={columns} labels={labels} totalRowCount={0} />,
            );

            expect(await findByText('No results')).toBeTruthy();
            expect(
                await findByText('Check your spelling, type the phrase differently, or change the filters.'),
            ).toBeTruthy();
        });

        it('renders custom empty-state labels when placeholderLabels.empty is provided', async () => {
            const { findByText, queryByText } = render(
                <RingDataGrid
                    rows={[]}
                    columns={columns}
                    labels={labels}
                    totalRowCount={0}
                    placeholderLabels={{
                        empty: {
                            header: 'No articles found',
                            description: 'Try different filters or check back later.',
                        },
                    }}
                />,
            );

            expect(await findByText('No articles found')).toBeTruthy();
            expect(await findByText('Try different filters or check back later.')).toBeTruthy();
            expect(queryByText('No results')).toBeNull();
        });

        it('renders default localized error labels and "Try again" button when placeholderLabels is omitted', async () => {
            const refreshCallback = (): null => null;
            const { findByText, findByRole } = render(
                <RingDataGrid
                    rows={[]}
                    columns={columns}
                    labels={labels}
                    totalRowCount={0}
                    error={true}
                    refreshCallback={refreshCallback}
                />,
            );

            expect(await findByText('Failed to load the list')).toBeTruthy();
            expect(await findByRole('button', { name: 'Try again' })).toBeTruthy();
        });

        it('renders custom error labels and retry button text when provided', async () => {
            const refreshCallback = (): null => null;
            const { findByText, findByRole, queryByText, queryByRole } = render(
                <RingDataGrid
                    rows={[]}
                    columns={columns}
                    labels={labels}
                    totalRowCount={0}
                    error={true}
                    refreshCallback={refreshCallback}
                    placeholderLabels={{
                        error: {
                            header: 'We could not load the list',
                            description: 'Something went wrong on our side.',
                        },
                        tryAgainButton: 'Retry',
                    }}
                />,
            );

            expect(await findByText('We could not load the list')).toBeTruthy();
            expect(await findByText('Something went wrong on our side.')).toBeTruthy();
            expect(await findByRole('button', { name: 'Retry' })).toBeTruthy();
            expect(queryByText('Failed to load the list')).toBeNull();
            expect(queryByRole('button', { name: 'Try again' })).toBeNull();
        });

        it('renders custom empty labels in the noResultsOverlay when a filter excludes every row', async () => {
            const { findByText } = render(
                <RingDataGrid
                    rows={rows}
                    columns={columns}
                    labels={labels}
                    totalRowCount={rows.length}
                    filterModel={{
                        items: [{ field: 'title', operator: 'equals', value: '__no-match__' }],
                    }}
                    placeholderLabels={{
                        empty: {
                            header: 'Nothing matches that filter',
                            description: 'Try a broader query.',
                        },
                    }}
                />,
            );

            expect(await findByText('Nothing matches that filter')).toBeTruthy();
            expect(await findByText('Try a broader query.')).toBeTruthy();
        });
    });

    describe('overlay', () => {
        const overlayInner = async (container: HTMLElement): Promise<CSSStyleDeclaration> => {
            await new Promise((resolve) => setTimeout(resolve));

            return getComputedStyle(container.querySelector('.MuiDataGrid-overlayWrapperInner') as HTMLElement);
        };

        it('scrolls the placeholder of an empty grid', async () => {
            const { container, findByText } = render(
                <RingDataGrid rows={[]} columns={columns} labels={labels} totalRowCount={0} />,
            );

            await findByText('No results');

            expect((await overlayInner(container)).overflow).toBe('auto');
        });

        it('keeps the loading overlay a strip that does not scroll, with or without rows', async () => {
            const withRows = render(
                <RingDataGrid
                    rows={rows}
                    columns={columns}
                    labels={labels}
                    totalRowCount={rows.length}
                    loading={true}
                />,
            );
            expect((await overlayInner(withRows.container)).overflow).not.toBe('auto');
            withRows.unmount();

            const firstPage = render(
                <RingDataGrid rows={[]} columns={columns} labels={labels} totalRowCount={0} loading={true} />,
            );
            expect((await overlayInner(firstPage.container)).overflow).not.toBe('auto');
        });

        describe('fitEmptyToPlaceholder', () => {
            const overlayHeightVariable = async (container: HTMLElement): Promise<string> => {
                await new Promise((resolve) => setTimeout(resolve));

                const root = container.querySelector('.MuiDataGrid-root') as HTMLElement;

                return getComputedStyle(root).getPropertyValue('--DataGrid-overlayHeight').trim();
            };

            const mockLayoutHeight = (height: string): void => {
                const original = window.getComputedStyle;

                vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
                    const style = original.call(window, element, pseudo);

                    return new Proxy(style, {
                        get: (target, key): unknown => {
                            const value = Reflect.get(target, key, target);

                            if (key === 'height') {
                                return height;
                            }

                            return typeof value === 'function' ? value.bind(target) : value;
                        },
                    });
                });
            };

            afterEach(() => {
                vi.restoreAllMocks();
            });

            it('sizes the overlay of an empty grid to the measured placeholder', async () => {
                mockLayoutHeight('275.4px');

                const { container, findByText } = render(
                    <RingDataGrid
                        rows={[]}
                        columns={columns}
                        labels={labels}
                        totalRowCount={0}
                        fitEmptyToPlaceholder={true}
                    />,
                );

                await findByText('No results');

                expect(await overlayHeightVariable(container)).toBe('276px');
            });

            it('leaves the overlay to the default of the grid without the prop', async () => {
                mockLayoutHeight('275.4px');

                const { container, findByText } = render(
                    <RingDataGrid rows={[]} columns={columns} labels={labels} totalRowCount={0} />,
                );

                await findByText('No results');

                expect(await overlayHeightVariable(container)).toBe('');
            });
        });
    });

    describe('getRowDataTestId', () => {
        const countedRows: GridRowsProp = [
            { id: 1, title: 'One' },
            { id: 2, title: 'Two' },
            { id: 3, title: 'Three' },
        ];
        const countedColumns: GridColDef[] = [
            { field: 'title', renderCell: (): React.JSX.Element => <MountCountingCell /> },
        ];

        function renderGrid(prefix: string): React.JSX.Element {
            return (
                <RingDataGrid
                    rows={countedRows}
                    columns={countedColumns}
                    totalRowCount={countedRows.length}
                    getRowDataTestId={(row): string => `${prefix}-${row.id as number}`}
                />
            );
        }

        it('keeps rows and cells mounted when an inline callback is recreated on every render', () => {
            cellMounts = 0;
            const { rerender } = render(renderGrid('row'));

            rerender(renderGrid('row'));
            rerender(renderGrid('row'));
            rerender(renderGrid('row'));

            expect(cellMounts).toBe(countedRows.length);
        });

        it('applies the latest callback to the rows after a re-render', () => {
            cellMounts = 0;
            const { rerender, getByTestId, queryByTestId } = render(renderGrid('row'));

            expect(getByTestId('row-1')).toBeTruthy();

            rerender(renderGrid('renamed'));

            expect(getByTestId('renamed-1')).toBeTruthy();
            expect(getByTestId('renamed-2')).toBeTruthy();
            expect(getByTestId('renamed-3')).toBeTruthy();
            expect(queryByTestId('row-1')).toBeNull();
            expect(cellMounts).toBe(countedRows.length);
        });
    });
});
