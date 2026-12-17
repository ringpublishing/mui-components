import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { GridColDef, GridRowsProp } from '@mui/x-data-grid-pro';
import { fireEvent, render, waitFor } from '../../../test-utils/customRenderer.js';
import { RingDataGrid, RingDataGridProps, renderActionCell, renderComboCell } from '../../../../src/index.js';
import { createSpacerItem } from '../../../../src/components/internal/spacer.js';
import BottomBarContainer from '../../../../src/components/internal/BottomBar/BottomBarContainer.js';
import { BottomBarProvider } from '../../../../src/components/internal/BottomBar/BottomBarContext.js';

const rows: GridRowsProp = [
    {
        id: 1,
        title: 'Alpha',
        actions: [{ label: 'Edit' }, { label: 'Delete' }],
        combo: {
            label: 'Alpha',
            caption: 'First caption',
            chips: ['one', 'two', 'three', 'four', { label: 'five' }, { label: <b>six</b> }],
            withComment: true,
            commentIconColor: 'error',
        },
    },
    {
        id: 2,
        title: 'Bravo',
        actions: [{ label: 'Edit' }],
        combo: { label: 'Bravo', caption: 'Second caption', withComment: true },
    },
];

const columns: GridColDef[] = [
    { field: 'title', headerName: 'Title', width: 150 },
    { field: 'combo', headerName: 'Combo', width: 500, renderCell: renderComboCell },
    { field: 'actions', headerName: 'Actions', width: 80, renderCell: renderActionCell },
];

function Grid(props: Partial<RingDataGridProps>): React.JSX.Element {
    return <RingDataGrid rows={rows} columns={columns} totalRowCount={rows.length} {...props} />;
}

describe('RingDataGrid cells - rules', () => {
    it('names the items of a row’s actions menu after the cell', () => {
        const { getByTestId } = render(<Grid />);

        fireEvent.click(getByTestId('ring-datagrid-item-1-actions'));

        expect(getByTestId('ring-datagrid-item-1-actions-menu-item-1').textContent?.trim()).toBe('Delete');
    });

    it('opens a row’s actions without selecting the row or reporting a row click', () => {
        const onRowClick = vi.fn();
        const { container, getByTestId, getByRole } = render(<Grid checkboxSelection={true} onRowClick={onRowClick} />);

        fireEvent.click(getByTestId('ring-datagrid-item-2-actions'));

        expect(getByRole('menu')).toBeTruthy();
        expect(onRowClick).not.toHaveBeenCalled();
        expect((container.querySelector('[data-id="2"] input[type="checkbox"]') as HTMLInputElement).checked).toBe(
            false,
        );
    });

    it('opens the chips past the first three from the +N chip, counting only chips with a text label', () => {
        const { getByTestId, getByRole } = render(<Grid rowHeight={120} />);
        const more = getByTestId('ring-datagrid-item-1-combo-more');

        expect(more.textContent).toBe('+2');

        fireEvent.click(more);

        expect(
            Array.from(getByRole('menu').querySelectorAll('[role="menuitem"]')).map((item) => item.textContent?.trim()),
        ).toEqual(['four', 'five']);
        expect(getByTestId('ring-datagrid-item-1-combo-more-menu-item-1').textContent?.trim()).toBe('five');
    });

    it('colours the comment icon with commentIconColor', () => {
        const { getByTestId } = render(<Grid rowHeight={120} />);
        const icon = (rowId: number): HTMLElement =>
            getByTestId(`ring-datagrid-item-${rowId}-combo`).querySelector('.MuiCardContent-root span') as HTMLElement;

        expect(getComputedStyle(icon(1)).color).toBe('rgb(225, 29, 72)');
        expect(getComputedStyle(icon(2)).color).not.toBe('rgb(225, 29, 72)');
    });

    it('shows the caption of the medium view when getRowHeight returns a height between 53 and 105 at compact density', () => {
        const { getByText } = render(<Grid density="compact" getRowHeight={(): number => 80} />);

        expect(getByText('First caption')).toBeTruthy();
    });

    it('hides the DataView bottom bar once every row is selected in bulk', async () => {
        const { container } = render(
            <BottomBarProvider>
                <Grid enableBulkActions={true} showRingToolbar={true} />
                <BottomBarContainer dataTestId="ring-dataview-bottom-bar" />
            </BottomBarProvider>,
        );
        // The bar is the only collapse on the page; it is not rendered at all when hidden.
        const bar = (): Element | null => container.querySelector('.MuiCollapse-root');

        fireEvent.click(container.querySelector('[data-id="1"] input[type="checkbox"]') as HTMLInputElement);
        await waitFor(() => expect(bar()).not.toBeNull());

        fireEvent.click(
            container.querySelector('.MuiDataGrid-columnHeaderCheckbox input[type="checkbox"]') as HTMLInputElement,
        );

        await waitFor(() => expect(bar()).toBeNull());
    });

    it('renders as many chips as given when there are fewer than four', () => {
        const { getByTestId } = render(
            <Grid
                rowHeight={120}
                rows={[{ id: 1, combo: { label: 'Alpha', chips: ['One', 'Two'] }, actions: [] }]}
                totalRowCount={1}
            />,
        );

        expect(getByTestId('ring-datagrid-item-1-combo').querySelectorAll('.MuiChip-root')).toHaveLength(2);
    });

    it('keeps the id given to createSpacerItem', () => {
        expect(createSpacerItem({ id: 'today', title: 'Today' }).id).toBe('spacer-today');
    });

    it('keeps the DataView bottom bar when the header checkbox selects every row outside bulk actions', async () => {
        const { container } = render(
            <BottomBarProvider>
                <Grid checkboxSelection={true} />
                <BottomBarContainer dataTestId="ring-dataview-bottom-bar" />
            </BottomBarProvider>,
        );

        fireEvent.click(
            container.querySelector('.MuiDataGrid-columnHeaderCheckbox input[type="checkbox"]') as HTMLInputElement,
        );

        await waitFor(() => expect(container.querySelector('.MuiCollapse-root')).not.toBeNull());
    });
});
