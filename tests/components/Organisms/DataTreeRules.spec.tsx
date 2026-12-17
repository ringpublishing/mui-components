import { act } from 'react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ThemeProvider } from '@mui/material';
import { render, fireEvent, waitFor, RenderResult } from '@testing-library/react';
import type { DataTreeItem, DataTreeProps } from '../../../src/index.js';
import { loadLibrary, renderTree, setupMessage } from './treeDynamicLoading/renderTree.js';

/**
 * Rules of DataTree that a DOM without layout can check. The tree has two implementations with their own copy of the
 * row, the selection and the search: one for static items and one, loaded on demand, for a tree in which any item has
 * `loadItems`. Every rule both of them carry runs on both; the second is reached by adding a row whose hidden child
 * has `loadItems`.
 *
 * Dragging, the keyboard, focus and the label's tooltip need a browser: `e2e/interactions/data-tree.spec.ts`.
 */

const IMPLEMENTATIONS = ['static items', 'items loaded on demand'] as const;

type Implementation = (typeof IMPLEMENTATIONS)[number];

/** Loading the implementation that works on demand takes seconds on a busy run. */
const TIMEOUT = 60_000;
const FIND = { timeout: 20_000 };

const LAZY_ROW: DataTreeItem = {
    itemId: 'lazy-holder',
    label: 'Lazy holder',
    items: [{ itemId: 'lazy', label: 'Lazy', loadItems: (): DataTreeItem[] => [] }],
};

interface TreeView extends RenderResult {
    /** Render the same tree again with other props. */
    update(props: DataTreeProps): void;
}

async function renderOn(implementation: Implementation, props: DataTreeProps): Promise<TreeView> {
    const library = await loadLibrary({ withDynamicLoading: true });
    const ui = (next: DataTreeProps): React.JSX.Element => (
        <ThemeProvider theme={library.getCreatedTheme('light')}>
            <library.DataTree
                {...next}
                items={implementation === 'static items' ? next.items : [...next.items, LAZY_ROW]}
            />
        </ThemeProvider>
    );
    const view = render(ui(props));

    await view.findByRole('tree', undefined, FIND);

    return { ...view, update: (next): void => view.rerender(ui(next)) };
}

function row(view: RenderResult, itemId: string): HTMLElement {
    return view.getByTestId(`ring-datatree-item-${itemId}`);
}

function isSelected(view: RenderResult, itemId: string): boolean {
    return (
        row(view, itemId).querySelector(':scope > .MuiTreeItem-content')?.classList.contains('Mui-selected') ?? false
    );
}

function click(element: Element): void {
    act(() => {
        fireEvent.click(element);
    });
}

const FAMILY: DataTreeItem[] = [
    { itemId: 'parent', label: 'Parent', items: [{ itemId: 'child', label: 'Child' }] },
    { itemId: 'single', label: 'Single' },
];

describe('DataTree: choosing the implementation', () => {
    it(
        'asks for dynamic loading when only a nested item has loadItems',
        async () => {
            const library = await loadLibrary({ withDynamicLoading: false });
            const view = renderTree(library, 'DataTree', [
                {
                    itemId: 'parent',
                    label: 'Parent',
                    items: [{ itemId: 'child', label: 'Child', loadItems: (): DataTreeItem[] => [] }],
                },
            ]);

            expect((await view.findByRole('alert', undefined, FIND)).textContent).toBe(setupMessage('DataTree'));
        },
        TIMEOUT,
    );
});

describe.each(IMPLEMENTATIONS)('DataTree rules with %s', (implementation) => {
    beforeEach(() => localStorage.clear());
    afterEach(() => localStorage.clear());

    describe('expansion', () => {
        it(
            'is toggled by the icon and not by the label, and reports both the opening and the closing',
            async () => {
                const onExpand = vi.fn();
                const view = await renderOn(implementation, { items: FAMILY, onExpand });

                click(view.getByText('Parent'));
                expect(row(view, 'parent').getAttribute('aria-expanded')).toBe('false');
                expect(onExpand).not.toHaveBeenCalled();

                click(view.getByTestId('ring-datatree-item-parent-expand'));
                expect(row(view, 'parent').getAttribute('aria-expanded')).toBe('true');
                expect(view.getByText('Child')).toBeTruthy();
                expect(onExpand.mock.calls).toEqual([['parent']]);

                click(view.getByTestId('ring-datatree-item-parent-collapse'));
                expect(row(view, 'parent').getAttribute('aria-expanded')).toBe('false');
                expect(onExpand.mock.calls).toEqual([['parent'], ['parent']]);
            },
            TIMEOUT,
        );

        it(
            'starts from the expanded flags, ignoring one below a collapsed parent',
            async () => {
                const view = await renderOn(implementation, {
                    items: [
                        {
                            itemId: 'open',
                            label: 'Open',
                            expanded: true,
                            items: [
                                {
                                    itemId: 'open-child',
                                    label: 'Open child',
                                    expanded: true,
                                    items: [{ itemId: 'open-grandchild', label: 'Open grandchild' }],
                                },
                            ],
                        },
                        {
                            itemId: 'closed',
                            label: 'Closed',
                            items: [
                                {
                                    itemId: 'closed-child',
                                    label: 'Closed child',
                                    expanded: true,
                                    items: [{ itemId: 'closed-grandchild', label: 'Closed grandchild' }],
                                },
                            ],
                        },
                    ],
                });

                expect(view.getByText('Open grandchild')).toBeTruthy();
                expect(row(view, 'closed').getAttribute('aria-expanded')).toBe('false');

                click(view.getByTestId('ring-datatree-item-closed-expand'));
                expect(row(view, 'closed-child').getAttribute('aria-expanded')).toBe('false');
            },
            TIMEOUT,
        );

        it(
            'keeps no room for the expand icon in a row whose list of children is empty',
            async () => {
                const view = await renderOn(implementation, {
                    items: [
                        { itemId: 'empty', label: 'Empty', items: [] },
                        { itemId: 'parent', label: 'Parent', items: [{ itemId: 'child', label: 'Child' }] },
                    ],
                });
                const iconWidth = (itemId: string): string | undefined =>
                    row(view, itemId).querySelector<HTMLElement>('.MuiTreeItem-iconContainer')?.style.width;

                expect(view.getByTestId('ring-datatree-item-parent-expand')).toBeTruthy();
                expect(iconWidth('parent')).toBe('32px');
                expect(view.queryByTestId('ring-datatree-item-empty-expand')).toBeNull();
                expect(iconWidth('empty')).toBe('0px');
            },
            TIMEOUT,
        );
    });

    describe('selection', () => {
        it(
            'keeps one clicked row selected when rows can be clicked, and reports it as a list',
            async () => {
                const onSelectedItemsChange = vi.fn();
                const view = await renderOn(implementation, {
                    items: FAMILY,
                    onClickRow: vi.fn(),
                    onSelectedItemsChange,
                });

                click(view.getByText('Parent'));
                expect(isSelected(view, 'parent')).toBe(true);
                expect(onSelectedItemsChange).toHaveBeenLastCalledWith(['parent']);

                click(view.getByText('Single'));
                expect(isSelected(view, 'single')).toBe(true);
                expect(isSelected(view, 'parent')).toBe(false);
                expect(onSelectedItemsChange).toHaveBeenLastCalledWith(['single']);
            },
            TIMEOUT,
        );

        it(
            'selects nothing when rows cannot be clicked',
            async () => {
                const onSelectedItemsChange = vi.fn();
                const view = await renderOn(implementation, { items: FAMILY, onSelectedItemsChange });

                click(view.getByText('Single'));

                expect(isSelected(view, 'single')).toBe(false);
                expect(onSelectedItemsChange).not.toHaveBeenCalled();
            },
            TIMEOUT,
        );

        it(
            'follows selectedItems when it is passed: a click only reports the row',
            async () => {
                const onSelectedItemsChange = vi.fn();
                const props: DataTreeProps = {
                    items: FAMILY,
                    onClickRow: vi.fn(),
                    onSelectedItemsChange,
                    selectedItems: ['parent'],
                };
                const view = await renderOn(implementation, props);

                expect(isSelected(view, 'parent')).toBe(true);

                click(view.getByText('Single'));
                expect(onSelectedItemsChange).toHaveBeenLastCalledWith(['single']);
                expect(isSelected(view, 'parent')).toBe(true);
                expect(isSelected(view, 'single')).toBe(false);

                view.update({ ...props, selectedItems: ['single'] });
                expect(isSelected(view, 'single')).toBe(true);
                expect(isSelected(view, 'parent')).toBe(false);
            },
            TIMEOUT,
        );
    });

    describe('checkboxes', () => {
        it(
            'are unchecked and enabled unless the item says otherwise, and absent with withCheckbox: false',
            async () => {
                const view = await renderOn(implementation, {
                    onCheckboxChange: vi.fn(),
                    items: [
                        { itemId: 'plain', label: 'Plain' },
                        { itemId: 'checked', label: 'Checked', checked: true },
                        { itemId: 'locked', label: 'Locked', checkboxDisabled: true },
                        { itemId: 'bare', label: 'Bare', withCheckbox: false },
                    ],
                });
                const checkbox = (name: string): HTMLInputElement =>
                    view.getByRole('checkbox', { name }) as HTMLInputElement;

                expect(checkbox('Plain').checked).toBe(false);
                expect(checkbox('Plain').disabled).toBe(false);
                expect(checkbox('Checked').checked).toBe(true);
                expect(checkbox('Locked').disabled).toBe(true);
                expect(view.queryByRole('checkbox', { name: 'Bare' })).toBeNull();
            },
            TIMEOUT,
        );

        it(
            'report a click without clicking the row',
            async () => {
                const onClickRow = vi.fn();
                const onCheckboxChange = vi.fn();
                const view = await renderOn(implementation, {
                    items: [{ itemId: 'plain', label: 'Plain' }],
                    onClickRow,
                    onCheckboxChange,
                });

                click(view.getByRole('checkbox', { name: 'Plain' }));
                expect(onCheckboxChange.mock.calls).toEqual([['plain', true]]);
                expect(onClickRow).not.toHaveBeenCalled();

                click(view.getByText('Plain'));
                expect(onClickRow.mock.calls).toEqual([['plain']]);
            },
            TIMEOUT,
        );
    });

    describe('search and column headers', () => {
        const columns = [{ name: 'status', width: 100, header: 'Status' }];

        it(
            'are both absent unless asked for',
            async () => {
                const items = [{ itemId: 'one', label: 'One', status: 'Live' }];
                const bare = await renderOn(implementation, { items, columns, itemsLabelColumnHeader: 'Name' });

                expect(bare.queryByRole('textbox')).toBeNull();
                expect(bare.queryByText('Status')).toBeNull();
                expect(bare.queryByText('Name')).toBeNull();
                expect(bare.getByText('Live')).toBeTruthy();
                bare.unmount();

                const full = await renderOn(implementation, {
                    items,
                    columns,
                    itemsLabelColumnHeader: 'Name',
                    showColumnHeaders: true,
                    withSearch: true,
                    searchPlaceholder: 'Find a row',
                });

                expect(full.getByPlaceholderText('Find a row')).toBeTruthy();
                expect(full.getByText('Status')).toBeTruthy();
                expect(full.getByText('Name')).toBeTruthy();
            },
            TIMEOUT,
        );

        it(
            'a query keeps the matching rows and brings every row back when it is cleared',
            async () => {
                const view = await renderOn(implementation, {
                    items: [
                        { itemId: 'apple', label: 'Apple' },
                        { itemId: 'banana', label: 'Banana' },
                    ],
                    withSearch: true,
                    searchDebounceTime: 0,
                });

                const type = (value: string): void => {
                    act(() => {
                        fireEvent.change(view.getByRole('textbox'), { target: { value } });
                    });
                };

                type('app');
                await waitFor(() => expect(view.queryByTestId('ring-datatree-item-banana')).toBeNull());
                expect(row(view, 'apple').querySelector('.Ring-DataTree-matchedLabel')?.textContent).toBe('App');

                type('');
                await waitFor(() => expect(view.getByTestId('ring-datatree-item-banana')).toBeTruthy());
                expect(view.container.querySelector('.Ring-DataTree-matchedLabel')).toBeNull();
            },
            TIMEOUT,
        );
    });

    describe('row content', () => {
        it(
            'renders the element of an item in its row, and nothing for an item without one',
            async () => {
                const view = await renderOn(implementation, {
                    items: [
                        { itemId: 'tagged', label: 'Tagged', element: <span data-testid="tag">New</span> },
                        { itemId: 'plain', label: 'Plain' },
                    ],
                });

                expect(row(view, 'tagged').contains(view.getByTestId('tag'))).toBe(true);
                expect(row(view, 'plain').textContent).toBe('Plain');
            },
            TIMEOUT,
        );

        it(
            'a click on the actions button does not click the row',
            async () => {
                const onClickRow = vi.fn();
                const view = await renderOn(implementation, {
                    items: [{ itemId: 'one', label: 'One', rowActions: [{ label: 'Edit' }] }],
                    onClickRow,
                });

                click(view.getByRole('button', { name: 'More actions' }));
                expect(onClickRow).not.toHaveBeenCalled();

                click(view.getByText('One'));
                expect(onClickRow.mock.calls).toEqual([['one']]);
            },
            TIMEOUT,
        );
    });

    describe('dragging', () => {
        const sortable = (view: RenderResult, itemId: string): boolean =>
            row(view, itemId).parentElement?.getAttribute('aria-roledescription') === 'sortable';

        it(
            'offers every row but an open parent as draggable when a drop is reported',
            async () => {
                const view = await renderOn(implementation, {
                    items: [
                        { itemId: 'open', label: 'Open', expanded: true, items: [{ itemId: 'child', label: 'Child' }] },
                        ...FAMILY,
                    ],
                    onDragAndDropEnd: vi.fn(),
                });

                expect(sortable(view, 'open')).toBe(false);
                expect(sortable(view, 'child')).toBe(true);
                expect(sortable(view, 'parent')).toBe(true);
                expect(sortable(view, 'single')).toBe(true);
            },
            TIMEOUT,
        );

        it(
            'offers no row as draggable without that callback, also when rows can be dropped into one another',
            async () => {
                const view = await renderOn(implementation, { items: FAMILY, onDropIn: vi.fn() });

                expect(sortable(view, 'parent')).toBe(false);
                expect(sortable(view, 'single')).toBe(false);
            },
            TIMEOUT,
        );
    });

    describe('persistence', () => {
        const stored = (): Record<string, unknown> => JSON.parse(localStorage.getItem('ring-tree-state-rules') ?? '{}');

        it(
            'saves the selected row and selects it again on the next mount',
            async () => {
                const props: DataTreeProps = {
                    items: FAMILY,
                    onClickRow: vi.fn(),
                    persistence: { cacheKey: 'rules', restoreSelectedItem: true },
                };
                const first = await renderOn(implementation, props);

                expect(stored().expandedItems).toBeUndefined();
                click(first.getByText('Single'));
                await waitFor(() => expect(stored().selectedItemIds).toBe('single'));
                first.unmount();

                const second = await renderOn(implementation, props);

                expect(isSelected(second, 'single')).toBe(true);
            },
            TIMEOUT,
        );

        it(
            'does not restore a saved selection when selectedItems is passed or restoring it is off',
            async () => {
                localStorage.setItem('ring-tree-state-rules', JSON.stringify({ selectedItemIds: 'single' }));
                const base: DataTreeProps = { items: FAMILY, onClickRow: vi.fn() };
                const controlled = await renderOn(implementation, {
                    ...base,
                    selectedItems: [],
                    persistence: { cacheKey: 'rules', restoreSelectedItem: true },
                });

                expect(isSelected(controlled, 'single')).toBe(false);
                controlled.unmount();
                // The controlled tree saved its own selection in the meantime.
                localStorage.setItem('ring-tree-state-rules', JSON.stringify({ selectedItemIds: 'single' }));

                const off = await renderOn(implementation, {
                    ...base,
                    persistence: { cacheKey: 'rules', restoreExpandedItems: true },
                });

                expect(isSelected(off, 'single')).toBe(false);
                click(off.getByText('Parent'));
                await waitFor(() => expect(isSelected(off, 'parent')).toBe(true));
                expect(stored().selectedItemIds).toBe('single');
            },
            TIMEOUT,
        );

        it(
            'saves the open rows and opens them again on the next mount, keeping what else the entry holds',
            async () => {
                localStorage.setItem('ring-tree-state-rules', JSON.stringify({ other: 'kept' }));
                const props: DataTreeProps = {
                    items: FAMILY,
                    persistence: { cacheKey: 'rules', restoreExpandedItems: true },
                };
                const first = await renderOn(implementation, props);

                click(first.getByTestId('ring-datatree-item-parent-expand'));
                await waitFor(() => expect(stored().expandedItems).toEqual(['parent']));
                expect(stored().other).toBe('kept');
                expect(stored().selectedItemIds).toBeUndefined();
                first.unmount();

                const second = await renderOn(implementation, props);

                expect(row(second, 'parent').getAttribute('aria-expanded')).toBe('true');
                second.unmount();

                const off = await renderOn(implementation, { items: FAMILY, persistence: { cacheKey: 'rules' } });

                expect(row(off, 'parent').getAttribute('aria-expanded')).toBe('false');
            },
            TIMEOUT,
        );
    });
});

describe('DataTree: children loaded on demand', () => {
    // The items below carry `loadItems` themselves, so no row has to be added to reach this implementation.
    function renderLazy(props: DataTreeProps): Promise<RenderResult> {
        return renderOn('static items', props);
    }

    it(
        'asks for the children only when the row is opened, and shows the expand icon before that',
        async () => {
            const loadItems = vi.fn((): Promise<DataTreeItem[]> => Promise.resolve([{ itemId: 'kid', label: 'Kid' }]));
            const view = await renderLazy({ items: [{ itemId: 'folder', label: 'Folder', loadItems }] });

            expect(view.getByTestId('ring-datatree-item-folder-expand')).toBeTruthy();
            expect(loadItems).not.toHaveBeenCalled();

            click(view.getByTestId('ring-datatree-item-folder-expand'));

            expect(await view.findByText('Kid', undefined, FIND)).toBeTruthy();
            expect(loadItems).toHaveBeenCalledTimes(1);
            expect(loadItems).toHaveBeenCalledWith(expect.objectContaining({ itemId: 'folder', label: 'Folder' }));
        },
        TIMEOUT,
    );

    it(
        'filters the loaded children of a matching row by the search query',
        async () => {
            const view = await renderLazy({
                items: [
                    {
                        itemId: 'basket',
                        label: 'Apple basket',
                        expanded: true,
                        loadItems: (): Promise<DataTreeItem[]> =>
                            Promise.resolve([
                                { itemId: 'apple', label: 'Apple' },
                                { itemId: 'banana', label: 'Banana' },
                            ]),
                    },
                ],
                withSearch: true,
                searchDebounceTime: 0,
            });

            expect(await view.findByText('Banana', undefined, FIND)).toBeTruthy();

            act(() => {
                fireEvent.change(view.getByRole('textbox'), { target: { value: 'apple' } });
            });

            await waitFor(() => expect(view.queryByTestId('ring-datatree-item-banana')).toBeNull());
            expect(view.getByTestId('ring-datatree-item-apple')).toBeTruthy();
        },
        TIMEOUT,
    );
});
