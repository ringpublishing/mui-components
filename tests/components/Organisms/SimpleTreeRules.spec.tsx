import { act } from 'react';
import { vi, describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ThemeProvider } from '@mui/material';
import { render, fireEvent, waitFor, RenderResult } from '@testing-library/react';
import type { SimpleTreeItem, SimpleTreeProps } from '../../../src/index.js';
import { loadLibrary, renderTree, setupMessage } from './treeDynamicLoading/renderTree.js';

/**
 * Rules of SimpleTree that a DOM without layout can check. The tree has two implementations with their own copy of the
 * row, the selection and the search: one for static items and one, loaded on demand, for a tree in which any item has
 * `loadItems`. Every rule both of them carry runs on both; the second is reached by adding a row whose hidden child
 * has `loadItems`.
 *
 * The keyboard, focus and the label's tooltip need a browser: `e2e/interactions/simple-tree.spec.ts`.
 */

const IMPLEMENTATIONS = ['static items', 'items loaded on demand'] as const;

type Implementation = (typeof IMPLEMENTATIONS)[number];

/** Loading the implementation that works on demand takes seconds on a busy run. */
const TIMEOUT = 60_000;
const FIND = { timeout: 20_000 };

const LAZY_ROW: SimpleTreeItem = {
    itemId: 'lazy-holder',
    label: 'Lazy holder',
    items: [{ itemId: 'lazy', label: 'Lazy', loadItems: (): SimpleTreeItem[] => [] }],
};

interface TreeView extends RenderResult {
    /** Render the same tree again with other props. */
    update(props: SimpleTreeProps): void;
}

async function renderOn(implementation: Implementation, props: SimpleTreeProps): Promise<TreeView> {
    const library = await loadLibrary({ withDynamicLoading: true });
    const ui = (next: SimpleTreeProps): React.JSX.Element => (
        <ThemeProvider theme={library.getCreatedTheme('light')}>
            <library.SimpleTree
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
    return view.getByTestId(`ring-simpletree-item-${itemId}`);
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

const FAMILY: SimpleTreeItem[] = [
    { itemId: 'parent', label: 'Parent', items: [{ itemId: 'child', label: 'Child' }] },
    { itemId: 'single', label: 'Single' },
];

describe('SimpleTree: choosing the implementation', () => {
    it(
        'asks for dynamic loading when only a nested item has loadItems',
        async () => {
            const library = await loadLibrary({ withDynamicLoading: false });
            const view = renderTree(library, 'SimpleTree', [
                {
                    itemId: 'parent',
                    label: 'Parent',
                    items: [{ itemId: 'child', label: 'Child', loadItems: (): SimpleTreeItem[] => [] }],
                },
            ]);

            expect((await view.findByRole('alert', undefined, FIND)).textContent).toBe(setupMessage('SimpleTree'));
        },
        TIMEOUT,
    );
});

describe.each(IMPLEMENTATIONS)('SimpleTree rules with %s', (implementation) => {
    beforeEach(() => localStorage.clear());
    afterEach(() => localStorage.clear());

    describe('root', () => {
        it(
            'carries the test id with its suffix, the class name passed in, and hands the suffix to the search box',
            async () => {
                const view = await renderOn(implementation, {
                    items: FAMILY,
                    className: 'sections',
                    dataTestIdSuffix: 'menu',
                    withSearch: true,
                    searchPlaceholder: 'Find a section',
                });
                const root = view.getByRole('tree');

                expect(root.getAttribute('data-testid')).toBe('ring-simpletree-menu');
                expect(root.classList.contains('sections')).toBe(true);
                expect(view.getByTestId('ring-simpletree-menu-item-single')).toBeTruthy();
                expect(view.getByTestId('ring-searchbox-menu-input').getAttribute('placeholder')).toBe(
                    'Find a section',
                );
            },
            TIMEOUT,
        );
    });

    describe('expansion', () => {
        it(
            'is toggled by the icon and not by the label, and reports both the opening and the closing',
            async () => {
                const onExpand = vi.fn();
                const view = await renderOn(implementation, { items: FAMILY, onExpand });

                click(view.getByText('Parent'));
                expect(row(view, 'parent').getAttribute('aria-expanded')).toBe('false');
                expect(onExpand).not.toHaveBeenCalled();

                click(view.getByTestId('ring-simpletree-item-parent-expand'));
                expect(row(view, 'parent').getAttribute('aria-expanded')).toBe('true');
                expect(view.getByText('Child')).toBeTruthy();
                expect(onExpand.mock.calls).toEqual([['parent']]);

                click(view.getByTestId('ring-simpletree-item-parent-collapse'));
                expect(row(view, 'parent').getAttribute('aria-expanded')).toBe('false');
                expect(onExpand.mock.calls).toEqual([['parent'], ['parent']]);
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

                expect(view.getByTestId('ring-simpletree-item-parent-expand')).toBeTruthy();
                expect(iconWidth('parent')).toBe('18px');
                expect(view.queryByTestId('ring-simpletree-item-empty-expand')).toBeNull();
                expect(iconWidth('empty')).toBe('0px');
            },
            TIMEOUT,
        );
    });

    describe('selection', () => {
        it(
            'keeps the clicked row selected and reports it as a list, with or without a click callback',
            async () => {
                const onSelectedItemsChange = vi.fn();
                const view = await renderOn(implementation, { items: FAMILY, onSelectedItemsChange });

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
            'follows the first of selectedItems when it is passed: a click only reports the row',
            async () => {
                const onSelectedItemsChange = vi.fn();
                const props: SimpleTreeProps = { items: FAMILY, onSelectedItemsChange, selectedItems: ['parent'] };
                const view = await renderOn(implementation, props);

                expect(isSelected(view, 'parent')).toBe(true);

                click(view.getByText('Single'));
                expect(onSelectedItemsChange).toHaveBeenLastCalledWith(['single']);
                expect(isSelected(view, 'parent')).toBe(true);
                expect(isSelected(view, 'single')).toBe(false);

                view.update({ ...props, selectedItems: ['single', 'parent'] });
                expect(isSelected(view, 'single')).toBe(true);
                expect(isSelected(view, 'parent')).toBe(false);

                view.update({ ...props, selectedItems: [] });
                expect(isSelected(view, 'single')).toBe(false);
            },
            TIMEOUT,
        );
    });

    describe('search', () => {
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
                await waitFor(() => expect(view.queryByTestId('ring-simpletree-item-banana')).toBeNull());
                expect(row(view, 'apple').querySelector('.Ring-TreeView-matchedLabel')?.textContent).toBe('App');

                type('');
                await waitFor(() => expect(view.getByTestId('ring-simpletree-item-banana')).toBeTruthy());
                expect(view.container.querySelector('.Ring-TreeView-matchedLabel')).toBeNull();
            },
            TIMEOUT,
        );

        it(
            'is absent unless asked for',
            async () => {
                const view = await renderOn(implementation, { items: FAMILY });

                expect(view.queryByRole('textbox')).toBeNull();
                expect(view.getByText('Single')).toBeTruthy();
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
    });

    describe('persistence', () => {
        const stored = (): Record<string, unknown> => JSON.parse(localStorage.getItem('ring-tree-state-rules') ?? '{}');

        it(
            'saves the selected row and selects it again on the next mount',
            async () => {
                const props: SimpleTreeProps = {
                    items: FAMILY,
                    persistence: { cacheKey: 'rules', restoreSelectedItem: true },
                };
                const first = await renderOn(implementation, props);

                expect(stored().expandedItems).toBeUndefined();
                click(first.getByText('Single'));
                await waitFor(() => expect(stored().selectedItemId).toBe('single'));
                first.unmount();

                const second = await renderOn(implementation, props);

                expect(isSelected(second, 'single')).toBe(true);
            },
            TIMEOUT,
        );

        it(
            'does not restore a saved selection when selectedItems is passed or restoring it is off',
            async () => {
                localStorage.setItem('ring-tree-state-rules', JSON.stringify({ selectedItemId: 'single' }));
                const controlled = await renderOn(implementation, {
                    items: FAMILY,
                    selectedItems: ['parent'],
                    persistence: { cacheKey: 'rules', restoreSelectedItem: true },
                });

                expect(isSelected(controlled, 'single')).toBe(false);
                expect(isSelected(controlled, 'parent')).toBe(true);
                controlled.unmount();
                // The controlled tree saved its own selection in the meantime.
                localStorage.setItem('ring-tree-state-rules', JSON.stringify({ selectedItemId: 'single' }));

                const off = await renderOn(implementation, {
                    items: FAMILY,
                    persistence: { cacheKey: 'rules', restoreExpandedItems: true },
                });

                expect(isSelected(off, 'single')).toBe(false);
                click(off.getByText('Parent'));
                await waitFor(() => expect(isSelected(off, 'parent')).toBe(true));
                expect(stored().selectedItemId).toBe('single');
            },
            TIMEOUT,
        );

        it(
            'saves the open rows and opens them again on the next mount, keeping what else the entry holds',
            async () => {
                localStorage.setItem('ring-tree-state-rules', JSON.stringify({ other: 'kept' }));
                const props: SimpleTreeProps = {
                    items: FAMILY,
                    persistence: { cacheKey: 'rules', restoreExpandedItems: true },
                };
                const first = await renderOn(implementation, props);

                click(first.getByTestId('ring-simpletree-item-parent-expand'));
                await waitFor(() => expect(stored().expandedItems).toEqual(['parent']));
                expect(stored().other).toBe('kept');
                expect(stored().selectedItemId).toBeUndefined();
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

describe('SimpleTree: children loaded on demand', () => {
    // The items below carry `loadItems` themselves, so no row has to be added to reach this implementation.
    function renderLazy(props: SimpleTreeProps): Promise<RenderResult> {
        return renderOn('static items', props);
    }

    it(
        'asks for the children only when the row is opened, and shows the expand icon before that',
        async () => {
            const loadItems = vi.fn((): Promise<SimpleTreeItem[]> =>
                Promise.resolve([{ itemId: 'kid', label: 'Kid' }]),
            );
            const view = await renderLazy({ items: [{ itemId: 'folder', label: 'Folder', loadItems }] });

            expect(view.getByTestId('ring-simpletree-item-folder-expand')).toBeTruthy();
            expect(loadItems).not.toHaveBeenCalled();

            click(view.getByTestId('ring-simpletree-item-folder-expand'));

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
                        loadItems: (): Promise<SimpleTreeItem[]> =>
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

            await waitFor(() => expect(view.queryByTestId('ring-simpletree-item-banana')).toBeNull());
            expect(view.getByTestId('ring-simpletree-item-apple')).toBeTruthy();
        },
        TIMEOUT,
    );

    it(
        'shows a spinner in place of the collapse icon while the children load',
        async () => {
            const view = await renderLazy({
                items: [
                    {
                        itemId: 'folder',
                        label: 'Folder',
                        expanded: true,
                        loadItems: (): Promise<SimpleTreeItem[]> => new Promise<SimpleTreeItem[]>(() => undefined),
                    },
                ],
            });
            const collapse = await view.findByTestId('ring-simpletree-item-folder-collapse', undefined, FIND);

            await waitFor(() => expect(collapse.querySelector('[role="progressbar"]')).toBeTruthy(), FIND);
            expect(collapse.querySelector('svg.lucide')).toBeNull();
        },
        TIMEOUT,
    );
});
