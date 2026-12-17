import { describe, expect, it } from 'vitest';
import {
    filterItems,
    getAllExpandedItemsFromCache,
    getAllItemIdsFromFilteredItems,
    getExpandedItemIds,
    type TreeViewItem,
} from '../../../src/components/Organisms/TreeView/TreeView.js';

type Cache = Map<string, { items: TreeViewItem[]; expandedChildren: Set<string> }>;

const mark = (text: string): string => `<span class="Ring-TreeView-matchedLabel">${text}</span>`;
const load = (): TreeViewItem[] => [];

/** Ids and labels of a filtered tree, nested the way the tree is. */
const shape = (items: TreeViewItem[]): unknown[] =>
    items.map((item) => (item.items ? [item.itemId, item.label, shape(item.items)] : [item.itemId, item.label]));

describe('TreeView helpers', () => {
    describe('getExpandedItemIds', () => {
        it('collects expanded rows, and looks inside a row only when it is expanded', () => {
            const items: TreeViewItem[] = [
                {
                    itemId: 'a',
                    label: 'A',
                    expanded: true,
                    items: [
                        { itemId: 'a1', label: 'A1', expanded: true },
                        { itemId: 'a2', label: 'A2' },
                    ],
                },
                { itemId: 'b', label: 'B', items: [{ itemId: 'b1', label: 'B1', expanded: true }] },
            ];

            expect(getExpandedItemIds(items)).toEqual(['a', 'a1']);
        });
    });

    describe('filterItems', () => {
        const items: TreeViewItem[] = [
            {
                itemId: 'fruit',
                label: 'Apple tree',
                items: [
                    { itemId: 'red', label: 'Red apple pie' },
                    { itemId: 'pear', label: 'Pear' },
                ],
            },
            { itemId: 'veg', label: 'Vegetables', items: [{ itemId: 'leek', label: 'Leek' }] },
        ];

        it('keeps a row that matches and marks every match in the case it was written in', () => {
            expect(shape(filterItems(items, 'APP'))).toEqual([
                ['fruit', `${mark('App')}le tree`, [['red', `Red ${mark('app')}le pie`]]],
            ]);
        });

        it('keeps a row without a match for the sake of a child that has one, with its label untouched', () => {
            expect(shape(filterItems(items, 'apple pie'))).toEqual([
                ['fruit', 'Apple tree', [['red', `Red ${mark('apple')} ${mark('pie')}`]]],
            ]);
            expect(shape(filterItems(items, 'leek'))).toEqual([['veg', 'Vegetables', [['leek', mark('Leek')]]]]);
        });

        it('asks for every word of the query, in any order', () => {
            expect(filterItems(items, 'pie red').map((item) => item.items?.map((child) => child.itemId))).toEqual([
                ['red'],
            ]);
            expect(filterItems(items, 'pie pear')).toEqual([]);
        });

        it('keeps the other properties of a row that matches without children', () => {
            expect(filterItems([{ itemId: 'x', label: 'Pear', checked: true }], 'pear')).toEqual([
                { itemId: 'x', label: mark('Pear'), checked: true },
            ]);
        });

        it('searches the loaded children of a dynamic row after its own children', () => {
            const cache: Cache = new Map([
                ['dynamic', { items: [{ itemId: 'loaded', label: 'Loaded pear' }], expandedChildren: new Set() }],
                ['static', { items: [{ itemId: 'stray', label: 'Stray pear' }], expandedChildren: new Set() }],
            ]);
            const rows: TreeViewItem[] = [
                { itemId: 'dynamic', label: 'Basket', loadItems: load, items: [{ itemId: 'own', label: 'Own pear' }] },
                { itemId: 'static', label: 'Box' },
                { itemId: 'unloaded', label: 'Crate', loadItems: load },
            ];

            expect(shape(filterItems(rows, 'pear', cache))).toEqual([
                [
                    'dynamic',
                    'Basket',
                    [
                        ['own', `Own ${mark('pear')}`],
                        ['loaded', `Loaded ${mark('pear')}`],
                    ],
                ],
            ]);
            expect(filterItems(rows, 'pear')).toHaveLength(1);
        });
    });

    describe('getAllItemIdsFromFilteredItems', () => {
        it('lists every row, its children, and the loaded children of dynamic rows only', () => {
            const cache: Cache = new Map([
                ['dynamic', { items: [{ itemId: 'loaded', label: 'Loaded' }], expandedChildren: new Set() }],
                ['static', { items: [{ itemId: 'stray', label: 'Stray' }], expandedChildren: new Set() }],
            ]);
            const rows: TreeViewItem[] = [
                { itemId: 'dynamic', label: 'Basket', loadItems: load, items: [{ itemId: 'own', label: 'Own' }] },
                { itemId: 'static', label: 'Box', items: [] },
                { itemId: 'unloaded', label: 'Crate', loadItems: load },
            ];

            expect(getAllItemIdsFromFilteredItems(rows, cache)).toEqual([
                'dynamic',
                'own',
                'loaded',
                'static',
                'unloaded',
            ]);
            expect(getAllItemIdsFromFilteredItems(rows)).toEqual(['dynamic', 'own', 'static', 'unloaded']);
        });
    });

    describe('getAllExpandedItemsFromCache', () => {
        it('returns nothing without a cache', () => {
            expect(getAllExpandedItemsFromCache()).toEqual([]);
        });

        it('lists each dynamic row that loaded something and the children it had expanded, once each', () => {
            const cache: Cache = new Map([
                [
                    'parent',
                    {
                        items: [
                            { itemId: 'child', label: 'Child' },
                            { itemId: 'other', label: 'Other' },
                        ],
                        expandedChildren: new Set(['child', 'other']),
                    },
                ],
                ['child', { items: [{ itemId: 'grandchild', label: 'Grandchild' }], expandedChildren: new Set() }],
                ['empty', { items: [], expandedChildren: new Set() }],
            ]);

            expect(getAllExpandedItemsFromCache(cache)).toEqual(['parent', 'child', 'other']);
        });
    });
});
