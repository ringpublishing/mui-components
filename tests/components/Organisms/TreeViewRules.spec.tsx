import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import {
    TreeView,
    type TreeViewItem,
    type TreeViewProps,
} from '../../../src/components/Organisms/TreeView/TreeView.js';
import { renderWithTheme } from '../../test-utils/theme.js';

const row = (id: string): HTMLElement => screen.getByTestId(`ring-treeview-item-${id}`);
const content = (id: string): HTMLElement => row(id).querySelector('.MuiTreeItem-content') as HTMLElement;
const expand = (id: string): boolean => fireEvent.click(screen.getByTestId(`ring-treeview-item-${id}-expand`));
const collapse = (id: string): boolean => fireEvent.click(screen.getByTestId(`ring-treeview-item-${id}-collapse`));
const isExpanded = (id: string): boolean => row(id).getAttribute('aria-expanded') === 'true';
const isSelected = (id: string): boolean => content(id).classList.contains('Mui-selected');

/** Rows that are not inside a collapsed row; a collapsed row keeps its children in the document. */
const visibleRows = (): string[] =>
    screen
        .getAllByRole('treeitem')
        .filter((item) => {
            for (let parent = item.parentElement; parent; parent = parent.parentElement) {
                if (parent.getAttribute('role') === 'treeitem' && parent.getAttribute('aria-expanded') !== 'true') {
                    return false;
                }
            }

            return true;
        })
        .map((item) => (item.getAttribute('data-testid') ?? '').replace(/^.*-item-/, ''));

const search = async (query: string): Promise<void> => {
    fireEvent.change(screen.getByRole('textbox'), { target: { value: query } });
    // The search runs after its debounce, set to 0 in these trees.
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
};

const tree: TreeViewItem[] = [
    { itemId: 'a', label: 'Alpha', items: [{ itemId: 'a1', label: 'Alpha one' }] },
    { itemId: 'b', label: 'Beta', items: [{ itemId: 'b1', label: 'Beta one' }] },
    { itemId: 'c', label: 'Gamma' },
];

function setup(props: Partial<TreeViewProps> & { variant: 'default' | 'compact' }): void {
    renderWithTheme(<TreeView {...({ items: tree, ...props } as TreeViewProps)} />);
}

/** A loader the test settles itself. */
function pendingLoad(): {
    loadItems: ReturnType<typeof vi.fn<() => Promise<TreeViewItem[]>>>;
    resolve: (items: TreeViewItem[]) => Promise<void>;
    reject: () => Promise<void>;
} {
    let settle: { resolve: (items: TreeViewItem[]) => void; reject: (error: Error) => void } | undefined;
    const loadItems = vi.fn(
        () =>
            new Promise<TreeViewItem[]>((resolve, reject) => {
                settle = { resolve, reject };
            }),
    );

    return {
        loadItems,
        resolve: (items) =>
            act(() => {
                settle?.resolve(items);

                return Promise.resolve();
            }),
        reject: () =>
            act(() => {
                settle?.reject(new Error('offline'));

                return Promise.resolve();
            }),
    };
}

describe.each(['default', 'compact'] as const)('TreeView rules: %s variant', (variant) => {
    it('expands and collapses one row at a time and reports each toggle', () => {
        const onExpand = vi.fn();

        setup({ variant, onExpand });
        expand('a');
        expand('b');

        expect(visibleRows()).toEqual(['a', 'a1', 'b', 'b1', 'c']);

        collapse('a');

        expect(visibleRows()).toEqual(['a', 'b', 'b1', 'c']);
        expect(onExpand.mock.calls).toEqual([['a'], ['b'], ['a']]);
    });

    it('shows only matching rows with their parents open while searching, and the rows as they were afterwards', async () => {
        setup({ variant, withSearch: true, searchDebounceTime: 0, searchPlaceholder: 'Find' });
        expand('a');
        expand('b');
        collapse('a');

        expect((screen.getByRole('textbox') as HTMLInputElement).placeholder).toBe('Find');

        await search('one');

        expect(visibleRows()).toEqual(['a', 'a1', 'b', 'b1']);
        expect(row('a1').querySelector('.Ring-TreeView-matchedLabel')?.textContent).toBe('one');

        await search('');

        expect(visibleRows()).toEqual(['a', 'b', 'b1', 'c']);
    });

    it('follows selectedItems when given, and only reports the row the user picked', () => {
        const onSelectedItemsChange = vi.fn();

        setup({ variant, selectedItems: ['c'], onSelectedItemsChange, onClickRow: vi.fn() });

        expect(isSelected('c')).toBe(true);

        fireEvent.click(content('b'));

        expect(onSelectedItemsChange).toHaveBeenLastCalledWith(['b']);
        expect(isSelected('c')).toBe(true);
        expect(isSelected('b')).toBe(false);
    });

    it('keeps the selection itself without selectedItems, and reports the row that was clicked', () => {
        const onClickRow = vi.fn();
        const onSelectedItemsChange = vi.fn();

        setup({ variant, onClickRow, onSelectedItemsChange });
        fireEvent.click(content('b'));

        expect(onClickRow).toHaveBeenCalledWith('b');
        expect(onSelectedItemsChange).toHaveBeenLastCalledWith(['b']);
        expect(isSelected('b')).toBe(true);
        expect(isSelected('c')).toBe(false);
    });

    it('gives a row the expand control only when it has children or loads them', () => {
        renderWithTheme(
            <TreeView
                {...({ variant } as TreeViewProps)}
                items={[
                    { itemId: 'parent', label: 'Parent', items: [{ itemId: 'child', label: 'Child' }] },
                    { itemId: 'empty', label: 'Empty', items: [] },
                    { itemId: 'dynamic', label: 'Dynamic', loadItems: (): TreeViewItem[] => [] },
                    { itemId: 'leaf', label: 'Leaf' },
                ]}
            />,
        );

        const width = variant === 'default' ? '32px' : '18px';
        const iconWidth = (id: string): string =>
            (row(id).querySelector('.MuiTreeItem-iconContainer') as HTMLElement).style.width;

        expect(['parent', 'empty', 'dynamic', 'leaf'].map(iconWidth)).toEqual([width, '0px', width, '0px']);
        expect(screen.queryByTestId('ring-treeview-item-dynamic-expand')).not.toBeNull();
        expect(screen.queryByTestId('ring-treeview-item-leaf-expand')).toBeNull();
    });

    it('shows a spinner while a dynamic row loads and loads once however often it is toggled meanwhile', async () => {
        const { loadItems, resolve } = pendingLoad();

        renderWithTheme(
            <TreeView
                {...({ variant } as TreeViewProps)}
                items={[{ itemId: 'dynamic', label: 'Dynamic', loadItems }]}
            />,
        );
        expand('dynamic');

        expect(row('dynamic').querySelector('[role="progressbar"]')).not.toBeNull();

        collapse('dynamic');
        fireEvent.click(row('dynamic').querySelector('.MuiTreeItem-iconContainer') as HTMLElement);

        expect(loadItems).toHaveBeenCalledTimes(1);

        await resolve([{ itemId: 'loaded', label: 'Loaded' }]);

        expect(row('dynamic').querySelector('[role="progressbar"]')).toBeNull();
        expect(visibleRows()).toEqual(['dynamic', 'loaded']);
    });

    it('does not load a dynamic row again when it is collapsed', async () => {
        const loadItems = vi.fn((): TreeViewItem[] => [{ itemId: 'loaded', label: 'Loaded' }]);

        renderWithTheme(
            <TreeView
                {...({ variant } as TreeViewProps)}
                items={[{ itemId: 'dynamic', label: 'Dynamic', loadItems }]}
            />,
        );
        expand('dynamic');
        await waitFor(() => expect(visibleRows()).toEqual(['dynamic', 'loaded']));
        collapse('dynamic');
        await act(() => Promise.resolve());

        expect(visibleRows()).toEqual(['dynamic']);
        expect(loadItems).toHaveBeenCalledTimes(1);
    });

    it('collapses only the row whose load failed and turns its control into a retry that loads again', async () => {
        const { loadItems, reject, resolve } = pendingLoad();

        renderWithTheme(
            <TreeView
                {...({ variant } as TreeViewProps)}
                items={[
                    { itemId: 'static', label: 'Static', expanded: true, items: [{ itemId: 'kept', label: 'Kept' }] },
                    { itemId: 'dynamic', label: 'Dynamic', loadItems },
                ]}
            />,
        );
        expand('dynamic');
        await reject();

        expect(isExpanded('dynamic')).toBe(false);
        expect(isExpanded('static')).toBe(true);

        const retry = screen.getByTestId('ring-treeview-item-dynamic-expand');

        // The plain expand control is decorative; the retry is a control of its own.
        expect(retry.getAttribute('aria-hidden')).toBeNull();
        expect(screen.getByTestId('ring-treeview-item-static-collapse').querySelector('.lucide-rotate-cw')).toBeNull();
        expect(retry.querySelector('.lucide-rotate-cw')).not.toBeNull();

        fireEvent.click(retry);

        expect(loadItems).toHaveBeenCalledTimes(2);

        await resolve([{ itemId: 'loaded', label: 'Loaded' }]);

        expect(visibleRows()).toEqual(['static', 'kept', 'dynamic', 'loaded']);
        expect(row('dynamic').querySelector('.lucide-rotate-cw')).toBeNull();
    });

    it('keeps the tree standing when a dynamic row inside a dynamic row fails to load', async () => {
        const inner = pendingLoad();

        renderWithTheme(
            <TreeView
                {...({ variant } as TreeViewProps)}
                items={[
                    {
                        itemId: 'outer',
                        label: 'Outer',
                        loadItems: (): TreeViewItem[] => [
                            { itemId: 'inner', label: 'Inner', loadItems: inner.loadItems },
                        ],
                    },
                ]}
            />,
        );
        expand('outer');
        await waitFor(() => expect(visibleRows()).toEqual(['outer', 'inner']));
        expand('inner');
        await inner.reject();

        expect(isExpanded('outer')).toBe(true);
        expect(isExpanded('inner')).toBe(false);

        fireEvent.click(screen.getByTestId('ring-treeview-item-inner-expand'));
        await inner.resolve([{ itemId: 'leaf', label: 'Leaf' }]);

        expect(visibleRows()).toEqual(['outer', 'inner', 'leaf']);
    });

    it('narrows the loaded children of a dynamic row to the ones that match the search', async () => {
        renderWithTheme(
            <TreeView
                {...({ variant } as TreeViewProps)}
                withSearch={true}
                searchDebounceTime={0}
                items={[
                    {
                        itemId: 'dynamic',
                        label: 'Pear basket',
                        loadItems: (): TreeViewItem[] => [
                            { itemId: 'pear', label: 'Pear' },
                            { itemId: 'plum', label: 'Plum' },
                        ],
                    },
                ]}
            />,
        );
        expand('dynamic');
        await waitFor(() => expect(visibleRows()).toEqual(['dynamic', 'pear', 'plum']));
        await search('pear');

        expect(visibleRows()).toEqual(['dynamic', 'pear']);
    });
});

describe('TreeView rules: default variant', () => {
    it('shows no search and no column headers unless asked, and then the header of every column', () => {
        const columns = [{ name: 'size', width: 80, header: 'Size' }];
        const { rerender } = renderWithTheme(<TreeView variant="default" items={tree} columns={columns} />);

        expect(screen.queryByRole('textbox')).toBeNull();
        expect(screen.queryByText('Size')).toBeNull();

        rerender(
            <TreeView
                variant="default"
                items={tree}
                columns={columns}
                showColumnHeaders={true}
                itemsLabelColumnHeader="Name"
                withSearch={true}
            />,
        );

        expect(screen.getByRole('textbox')).toBeDefined();
        expect(screen.getByText('Size')).toBeDefined();
        expect(screen.getByText('Name')).toBeDefined();
    });

    it('does not select rows without onClickRow', () => {
        const onSelectedItemsChange = vi.fn();

        setup({ variant: 'default', onSelectedItemsChange });
        fireEvent.click(content('b'));

        expect(onSelectedItemsChange).not.toHaveBeenCalled();
        expect(isSelected('b')).toBe(false);
    });

    it('shows a checkbox on every row only with onCheckboxChange, and not on a row that opts out', () => {
        const items: TreeViewItem[] = [
            { itemId: 'with', label: 'With' },
            { itemId: 'without', label: 'Without', withCheckbox: false },
            { itemId: 'locked', label: 'Locked', checked: true, checkboxDisabled: true },
        ];
        const { rerender } = renderWithTheme(<TreeView variant="default" items={items} />);

        expect(screen.queryAllByRole('checkbox')).toHaveLength(0);

        rerender(<TreeView variant="default" items={items} onCheckboxChange={vi.fn()} />);

        const boxes = screen.getAllByRole('checkbox') as HTMLInputElement[];

        expect(boxes.map((box) => [box.getAttribute('aria-label'), box.checked, box.disabled])).toEqual([
            ['With', false, false],
            ['Locked', true, true],
        ]);
    });

    it('keeps a click on a checkbox or on the row actions from counting as a click on the row', () => {
        const onClickRow = vi.fn();
        const onCheckboxChange = vi.fn();

        renderWithTheme(
            <TreeView
                variant="default"
                items={[{ itemId: 'a', label: 'Alpha', rowActions: [{ label: 'Edit', onClick: vi.fn() }] }]}
                onClickRow={onClickRow}
                onCheckboxChange={onCheckboxChange}
            />,
        );

        fireEvent.click(screen.getByRole('checkbox'));
        fireEvent.click(screen.getByTestId('ring-treeview-item-a-actions'));

        expect(onCheckboxChange).toHaveBeenCalledWith('a', true);
        expect(onClickRow).not.toHaveBeenCalled();

        fireEvent.click(content('a'));

        expect(onClickRow).toHaveBeenCalledWith('a');
    });

    it('frames each row, indents children by 32px and keeps the class name and sx of the caller', () => {
        renderWithTheme(
            <TreeView
                variant="default"
                className="mine"
                sx={{ marginTop: '3px' }}
                dataTestIdSuffix="files"
                items={[{ itemId: 'a', label: 'Alpha', expanded: true, items: [{ itemId: 'a1', label: 'One' }] }]}
            />,
        );

        const root = screen.getByTestId('ring-treeview-files');
        const frame = getComputedStyle(
            screen.getByTestId('ring-treeview-files-item-a').querySelector('.MuiTreeItem-content') as HTMLElement,
        );

        expect(root.className).toContain('ring-tree-view mine');
        expect(getComputedStyle(root).marginTop).toBe('3px');
        expect([frame.borderTopWidth, frame.borderTopStyle, frame.marginBottom, frame.gap]).toEqual([
            '1px',
            'solid',
            '2px',
            '8px',
        ]);
        expect(screen.getByTestId('ring-treeview-files-item-a').style.marginLeft).toBe('0px');
        expect(screen.getByTestId('ring-treeview-files-item-a1').style.marginLeft).toBe('32px');
    });
});

describe('TreeView rules: compact variant', () => {
    it('draws rows without a frame, indents children by 8px and rounds the selected row', () => {
        renderWithTheme(
            <TreeView
                variant="compact"
                selectedItems={['a1']}
                items={[{ itemId: 'a', label: 'Alpha', expanded: true, items: [{ itemId: 'a1', label: 'One' }] }]}
            />,
        );

        const frame = getComputedStyle(content('a'));

        expect([frame.borderTopStyle, frame.marginBottom, frame.gap]).toEqual(['', '', '2px']);
        expect(row('a1').style.marginLeft).toBe('8px');
        expect(getComputedStyle(row('a1')).borderRadius).toBe('8px');
        expect(getComputedStyle(row('a')).borderRadius).toBe('');
    });

    it('shows no checkbox, columns or row actions', () => {
        renderWithTheme(
            <TreeView
                {...({
                    variant: 'compact',
                    onCheckboxChange: vi.fn(),
                    columns: [{ name: 'size', width: 80 }],
                } as object as TreeViewProps)}
                items={[
                    { itemId: 'a', label: 'Alpha', size: '12 kB', rowActions: [{ label: 'Edit', onClick: vi.fn() }] },
                ]}
            />,
        );

        expect(screen.queryByRole('checkbox')).toBeNull();
        expect(screen.queryByText('12 kB')).toBeNull();
        expect(screen.queryByTestId('ring-treeview-item-a-actions')).toBeNull();
    });
});
