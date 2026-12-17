import { afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { GridColDef, GridRowProps, GridRowsProp, GridRow } from '@mui/x-data-grid-pro';
import { Archive } from 'lucide-react';
import { fireEvent, render } from '../../../test-utils/customRenderer.js';
import { RingDataGrid, RingDataGridProps } from '../../../../src/index.js';
import { createSpacerItem } from '../../../../src/components/internal/spacer.js';

const columns: GridColDef[] = [{ field: 'title', headerName: 'Title', width: 200 }];

const rows: GridRowsProp = [
    { id: 1, title: 'Alpha' },
    { id: 2, title: 'Bravo' },
    { id: 3, title: 'Charlie' },
];

const rowCheckbox = (container: HTMLElement, id: number | string): HTMLInputElement =>
    container.querySelector(`[data-id="${id}"] input[type="checkbox"]`) as HTMLInputElement;

const headerCheckbox = (container: HTMLElement): HTMLInputElement =>
    container.querySelector('.MuiDataGrid-columnHeaderCheckbox input[type="checkbox"]') as HTMLInputElement;

const counter = (container: HTMLElement): string =>
    (container.querySelector('[data-testid="ring-datatoolbar-bulk-close"]')?.previousElementSibling?.textContent ??
        '') as string;

function Grid(props: Partial<RingDataGridProps>): React.JSX.Element {
    return <RingDataGrid rows={rows} columns={columns} totalRowCount={rows.length} {...props} />;
}

afterEach(() => {
    vi.restoreAllMocks();
});

describe('RingDataGrid - rules', () => {
    describe('test ids', () => {
        it('lets slotProps.root replace the grid’s test id', () => {
            const { container } = render(
                <Grid slotProps={{ root: { 'data-testid': 'own-grid' } as object }} dataTestIdSuffix="list" />,
            );

            expect(container.querySelector('[data-testid="own-grid"]')?.classList).toContain('MuiDataGrid-root');
            expect(container.querySelector('[data-testid="ring-datagrid-list"]')).toBeNull();
        });

        it('keeps a row’s own test id when getRowDataTestId returns undefined for it', () => {
            const { container } = render(
                <Grid getRowDataTestId={(row): string | undefined => (row.id === 2 ? 'second' : undefined)} />,
            );

            expect(container.querySelector('[data-id="1"]')?.getAttribute('data-testid')).toBe('ring-datagrid-item-1');
            expect(container.querySelector('[data-id="2"]')?.getAttribute('data-testid')).toBe('second');
        });

        it('renders the rows with the caller’s row slot, which receives the row’s test id', () => {
            function OwnRow(rowProps: GridRowProps): React.JSX.Element {
                return <GridRow {...rowProps} className="own-row" />;
            }

            const { container } = render(<Grid slots={{ row: OwnRow }} />);
            const row = container.querySelector('[data-id="1"]') as HTMLElement;

            expect(row.classList).toContain('own-row');
            expect(row.getAttribute('data-testid')).toBe('ring-datagrid-item-1');
        });
    });

    describe('selection', () => {
        it('selects a row by its checkbox without a selection model from the caller', () => {
            const { container } = render(<Grid checkboxSelection={true} />);

            fireEvent.click(rowCheckbox(container, 2));

            expect(rowCheckbox(container, 2).checked).toBe(true);
            expect(rowCheckbox(container, 1).checked).toBe(false);
        });

        it('hands the selection to the caller when it passes the model and its handler', () => {
            const onRowSelectionModelChange = vi.fn();
            const { container } = render(
                <Grid
                    checkboxSelection={true}
                    rowSelectionModel={{ type: 'include', ids: new Set([1]) }}
                    onRowSelectionModelChange={onRowSelectionModelChange}
                />,
            );

            expect(rowCheckbox(container, 1).checked).toBe(true);

            fireEvent.click(rowCheckbox(container, 3));

            expect(Array.from(onRowSelectionModelChange.mock.lastCall?.[0].ids ?? [])).toEqual([1, 3]);
        });

        it('warns that a caller’s selection model and handler take bulk actions over', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

            render(
                <Grid
                    enableBulkActions={true}
                    showRingToolbar={true}
                    rowSelectionModel={{ type: 'include', ids: new Set() }}
                    onRowSelectionModelChange={(): void => undefined}
                />,
            );

            const messages = warn.mock.calls.map(([message]) => String(message));

            expect(messages.some((message) => message.startsWith('Custom onRowSelectionModelChange'))).toBe(true);
            expect(messages.some((message) => message.startsWith('Custom rowSelectionModel'))).toBe(true);
        });

        it('does not warn about the caller’s selection model and handler outside bulk actions', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

            render(
                <Grid
                    checkboxSelection={true}
                    rowSelectionModel={{ type: 'include', ids: new Set() }}
                    onRowSelectionModelChange={(): void => undefined}
                />,
            );

            expect(warn.mock.calls.map(([message]) => String(message)).filter((m) => m.startsWith('Custom'))).toEqual(
                [],
            );
        });

        it('lets no more rows be selected in bulk once maxSelectedRowsCount are', () => {
            const { container } = render(
                <Grid enableBulkActions={true} showRingToolbar={true} maxSelectedRowsCount={2} />,
            );

            fireEvent.click(rowCheckbox(container, 1));
            fireEvent.click(rowCheckbox(container, 2));

            expect(rowCheckbox(container, 3).disabled).toBe(true);
            expect(rowCheckbox(container, 1).disabled).toBe(false);
        });

        it('leaves the checkbox column header empty with disableSelectAllCheckbox', () => {
            const { container } = render(<Grid checkboxSelection={true} disableSelectAllCheckbox={true} />);

            expect(container.querySelector('.MuiDataGrid-columnHeaderCheckbox')).not.toBeNull();
            expect(headerCheckbox(container)).toBeNull();
            expect(rowCheckbox(container, 1)).not.toBeNull();
        });

        it('reports a row click to onRowClick outside bulk actions', () => {
            const onRowClick = vi.fn();
            const { getByText } = render(<Grid onRowClick={onRowClick} />);

            fireEvent.click(getByText('Bravo'));

            expect(onRowClick).toHaveBeenCalledTimes(1);
            expect(onRowClick.mock.lastCall?.[0].id).toBe(2);
        });

        it('gives a separator row no checkbox and leaves it out of the selection', () => {
            const onClick = vi.fn();
            const { container, getByText, getByTestId } = render(
                <Grid
                    rows={[createSpacerItem({ title: 'Today' }), ...rows]}
                    totalRowCount={3}
                    enableBulkActions={true}
                    showRingToolbar={true}
                    bulkActions={[{ icon: <Archive />, tooltip: 'Archive', onClick }]}
                />,
            );
            const separator = getByText('Today').closest('[role="row"]') as HTMLElement;

            expect(separator.querySelector('input[type="checkbox"]')).toBeNull();

            fireEvent.click(headerCheckbox(container));
            fireEvent.click(getByTestId('ring-datatoolbar-bulk-item-0'));

            expect(onClick.mock.lastCall?.[0].selectedRows).toEqual([1, 2, 3]);
        });
    });

    describe('bulk actions', () => {
        const bulkGrid = (props: Partial<RingDataGridProps> = {}): ReturnType<typeof render> =>
            render(
                <Grid
                    enableBulkActions={true}
                    showRingToolbar={true}
                    bulkActions={[
                        { icon: <Archive />, tooltip: 'Archive', onClick: props.bulkActions?.[0].onClick ?? vi.fn() },
                    ]}
                    {...props}
                />,
            );

        it('enables an action once a row is selected and counts the selection against the limit', () => {
            const { container, getByTestId } = bulkGrid();
            const action = getByTestId('ring-datatoolbar-bulk-item-0') as HTMLButtonElement;

            expect(action.disabled).toBe(true);
            expect(counter(container)).toBe('0/5000');

            fireEvent.click(rowCheckbox(container, 2));

            expect(action.disabled).toBe(false);
            expect(counter(container)).toBe('1/5000');
        });

        it('hands an action the selected rows', () => {
            const onClick = vi.fn();
            const { container, getByTestId } = bulkGrid({
                bulkActions: [{ icon: <Archive />, tooltip: 'Archive', onClick }],
            });

            fireEvent.click(rowCheckbox(container, 1));
            fireEvent.click(rowCheckbox(container, 3));
            fireEvent.click(getByTestId('ring-datatoolbar-bulk-item-0'));

            expect(onClick).toHaveBeenCalledTimes(1);
            expect(onClick.mock.lastCall?.[0]).toEqual({ selectedRows: [1, 3], allSelected: false, excluded: [] });
        });

        it('clears the selection and reports it on Close bulk actions', () => {
            const onBulkActionsClose = vi.fn();
            const { container, getByRole } = bulkGrid({ onBulkActionsClose });

            fireEvent.click(rowCheckbox(container, 1));
            fireEvent.click(getByRole('button', { name: 'Close bulk actions' }));

            expect(onBulkActionsClose).toHaveBeenCalledTimes(1);
            expect(rowCheckbox(container, 1).checked).toBe(false);
            expect(counter(container)).toBe('0/5000');
        });

        it('selects every row with the header checkbox, counting up to totalRowCount within the limit', () => {
            const onClick = vi.fn();
            const { container, getByTestId } = bulkGrid({
                totalRowCount: 120,
                maxSelectedRowsCount: 100,
                bulkActions: [{ icon: <Archive />, tooltip: 'Archive', onClick }],
            });

            fireEvent.click(headerCheckbox(container));

            expect(counter(container)).toBe('100/100');
            expect(rows.every(({ id }) => rowCheckbox(container, id).checked)).toBe(true);

            fireEvent.click(getByTestId('ring-datatoolbar-bulk-item-0'));

            expect(onClick.mock.lastCall?.[0]).toMatchObject({ allSelected: true, excluded: [] });
        });

        it('counts a row unchecked after selecting all as excluded', () => {
            const onClick = vi.fn();
            const { container, getByTestId } = bulkGrid({
                totalRowCount: 120,
                bulkActions: [{ icon: <Archive />, tooltip: 'Archive', onClick }],
            });

            fireEvent.click(headerCheckbox(container));
            fireEvent.click(rowCheckbox(container, 2));

            expect(counter(container)).toBe('119/5000');

            fireEvent.click(getByTestId('ring-datatoolbar-bulk-item-0'));

            expect(onClick.mock.lastCall?.[0]).toMatchObject({ allSelected: true, excluded: [2] });
        });

        it('selects rows loaded after selecting all, except the ones unchecked by hand', () => {
            const { container, rerender } = bulkGrid({ totalRowCount: 120 });

            fireEvent.click(headerCheckbox(container));
            fireEvent.click(rowCheckbox(container, 2));

            rerender(
                <Grid
                    enableBulkActions={true}
                    showRingToolbar={true}
                    totalRowCount={120}
                    rows={[...rows, { id: 4, title: 'Delta' }]}
                />,
            );

            expect(rowCheckbox(container, 4).checked).toBe(true);
            expect(rowCheckbox(container, 2).checked).toBe(false);
        });

        it('leaves rows loaded later unselected when not every row is selected', () => {
            const { container, rerender } = bulkGrid({ totalRowCount: 120 });

            fireEvent.click(rowCheckbox(container, 1));

            rerender(
                <Grid
                    enableBulkActions={true}
                    showRingToolbar={true}
                    totalRowCount={120}
                    rows={[...rows, { id: 4, title: 'Delta' }]}
                />,
            );

            expect(rowCheckbox(container, 4).checked).toBe(false);
            expect(rowCheckbox(container, 1).checked).toBe(true);
        });

        it('selects rows loaded after selecting all only up to the limit', () => {
            const { container, rerender } = bulkGrid({ totalRowCount: 120, maxSelectedRowsCount: 4 });

            fireEvent.click(headerCheckbox(container));

            rerender(
                <Grid
                    enableBulkActions={true}
                    showRingToolbar={true}
                    totalRowCount={120}
                    maxSelectedRowsCount={4}
                    rows={[...rows, { id: 4, title: 'Delta' }, { id: 5, title: 'Echo' }]}
                />,
            );

            expect(rowCheckbox(container, 4).checked).toBe(true);
            expect(rowCheckbox(container, 5).checked).toBe(false);
        });

        it('keeps counting a row unchecked after selecting all once it has left the rows', () => {
            const { container, rerender } = bulkGrid({ totalRowCount: 120 });

            fireEvent.click(headerCheckbox(container));
            fireEvent.click(rowCheckbox(container, 2));

            rerender(
                <Grid enableBulkActions={true} showRingToolbar={true} totalRowCount={120} rows={[rows[0], rows[2]]} />,
            );
            fireEvent.click(rowCheckbox(container, 3));

            expect(counter(container)).toBe('118/5000');
        });
    });
});
