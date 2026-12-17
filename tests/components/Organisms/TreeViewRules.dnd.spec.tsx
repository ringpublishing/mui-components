import React, { act } from 'react';
import { ThemeProvider } from '@mui/material';
import { render, type RenderResult } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

interface Collision {
    id: string;
    data: { value: number };
}

interface DragHandlers {
    onDragMove?: (event: object) => void;
    onDragEnd?: (event: object) => void;
}

// The drag itself belongs to the drag-and-drop library; the tests hand its events to the tree.
const drag = vi.hoisted(() => ({ handlers: {} as DragHandlers }));

vi.mock('@dnd-kit/core', () => ({
    DndContext: ({
        children,
        onDragMove,
        onDragEnd,
    }: DragHandlers & { children: React.ReactNode }): React.JSX.Element => {
        drag.handlers = { onDragMove, onDragEnd };

        return <>{children}</>;
    },
    KeyboardSensor: class KeyboardSensor {},
    PointerSensor: class PointerSensor {},
    useSensor: vi.fn(() => ({})),
    useSensors: vi.fn((...sensors: unknown[]) => sensors),
}));

vi.mock('@dnd-kit/sortable', () => ({
    SortableContext: ({ children }: { children: React.ReactNode }): React.JSX.Element => <>{children}</>,
    sortableKeyboardCoordinates: vi.fn(),
    useSortable: vi.fn((params: { id: string }) => ({
        attributes: { 'data-sortable-id': params.id },
        listeners: {},
        setNodeRef: vi.fn(),
        setActivatorNodeRef: vi.fn(),
        transform: null,
        transition: undefined,
        isDragging: false,
    })),
}));

import { TreeView, getCreatedTheme, type TreeViewItem, type TreeViewProps } from '../../../src/index.js';

/** Visible rows, top to bottom: a, a1, a2, b, c, c1, d. */
const items: TreeViewItem[] = [
    {
        itemId: 'a',
        label: 'A',
        expanded: true,
        items: [
            { itemId: 'a1', label: 'A1' },
            { itemId: 'a2', label: 'A2' },
        ],
    },
    { itemId: 'b', label: 'B' },
    { itemId: 'c', label: 'C', expanded: true, items: [{ itemId: 'c1', label: 'C1' }] },
    { itemId: 'd', label: 'D' },
];

const over = (...ids: string[]): Collision[] => ids.map((id) => ({ id, data: { value: 0.1 } }));
const onto = (id: string, value = 0.8): Collision[] => [{ id, data: { value } }];

describe('TreeView rules: drag and drop', () => {
    const onDragAndDropEnd = vi.fn();
    const onDropIn = vi.fn();
    let view: RenderResult;

    function renderTree(props: Partial<TreeViewProps> = {}): void {
        view = render(
            <ThemeProvider theme={getCreatedTheme('light')}>
                <TreeView variant="default" items={items} onDragAndDropEnd={onDragAndDropEnd} {...props} />
            </ThemeProvider>,
        );
    }

    const move = (active: string, collisions: Collision[] | null): void => {
        act(() => drag.handlers.onDragMove?.({ active: { id: active }, collisions }));
    };

    const drop = (active: string): void => {
        act(() => drag.handlers.onDragEnd?.({ active: { id: active } }));
    };

    /** The row the drop line is drawn under, if any. */
    const lineUnder = (): string | null => {
        const lines = view.container.querySelectorAll('.ring-tree-item-drop-line-under');

        expect(lines.length).toBeLessThanOrEqual(1);

        return lines[0]?.closest('[role="treeitem"]')?.getAttribute('data-testid') ?? null;
    };

    /** The rows framed as the target of a drop into them. */
    const framed = (): string[] =>
        Array.from(view.container.querySelectorAll('[role="treeitem"]'))
            .filter(
                (row) =>
                    getComputedStyle(row.querySelector('.MuiTreeItem-content') as HTMLElement).borderTopWidth === '2px',
            )
            .map((row) => row.getAttribute('data-testid') ?? '');

    beforeEach(() => {
        onDragAndDropEnd.mockClear();
        onDropIn.mockClear();
    });

    it('draws no line while the row is over its own place, and reports nothing on drop', () => {
        renderTree();

        move('b', over('b', 'c'));

        expect(lineUnder()).toBeNull();

        drop('b');

        expect(onDragAndDropEnd).not.toHaveBeenCalled();
    });

    it('draws the line under the upper of two neighbouring rows and drops in place of the lower one', () => {
        renderTree();

        move('d', over('a2', 'a1'));

        expect(lineUnder()).toBe('ring-treeview-item-a1');

        drop('d');

        expect(onDragAndDropEnd).toHaveBeenCalledTimes(1);
        expect(onDragAndDropEnd).toHaveBeenCalledWith([3], [0, 1]);
        expect(lineUnder()).toBeNull();
    });

    it('draws the line above the lower of two rows that are not neighbours', () => {
        renderTree();

        move('d', over('a1', 'b'));

        expect(lineUnder()).toBe('ring-treeview-item-a2');

        move('a2', over('a1', 'b'));

        expect(lineUnder()).toBeNull();
    });

    it('leaves the parents out when the row is over more than two rows', () => {
        renderTree();

        move('d', over('a', 'a1', 'a2'));

        expect(lineUnder()).toBe('ring-treeview-item-a1');
    });

    it('drops at the very top when the row is over the first row alone', () => {
        renderTree();

        move('d', over('a'));

        expect(lineUnder()).toBeNull();

        drop('d');

        expect(onDragAndDropEnd).toHaveBeenCalledWith([3], [0]);
    });

    it('drops at the very end when the row is over the last row alone', () => {
        renderTree();

        move('a1', over('d'));

        expect(lineUnder()).toBe('ring-treeview-item-d');

        drop('a1');

        expect(onDragAndDropEnd).toHaveBeenCalledWith([0, 0], [4]);
    });

    it('draws the line above a single row in the middle, unless the row above is the one being dragged', () => {
        renderTree();

        move('d', over('b'));

        expect(lineUnder()).toBe('ring-treeview-item-a2');

        move('a2', over('b'));

        expect(lineUnder()).toBeNull();
    });

    it('appends to a parent when the line is under its last child', () => {
        renderTree();

        move('d', over('b'));
        drop('d');

        expect(onDragAndDropEnd).toHaveBeenCalledWith([3], [0, 2]);
    });

    it('drops in place of the next visible row, also when that is the first child of an expanded row', () => {
        renderTree();

        move('d', over('a1'));

        expect(lineUnder()).toBe('ring-treeview-item-a');

        drop('d');

        expect(onDragAndDropEnd).toHaveBeenCalledWith([3], [0, 0]);

        move('d', over('c'));
        drop('d');

        expect(onDragAndDropEnd).toHaveBeenLastCalledWith([3], [2]);
    });

    it('frames the row under most of the dragged one and drops into it, when dropping in is allowed', () => {
        renderTree({ onDropIn });

        move('d', onto('b'));

        expect(framed()).toEqual(['ring-treeview-item-b']);
        expect(lineUnder()).toBeNull();

        drop('d');

        expect(onDropIn).toHaveBeenCalledWith('d', 'b');
        expect(onDragAndDropEnd).not.toHaveBeenCalled();
        expect(framed()).toEqual([]);
    });

    it('treats a row under most of the dragged one as any other when dropping in is not allowed', () => {
        renderTree();

        move('d', onto('b'));

        expect(framed()).toEqual([]);
        expect(lineUnder()).toBe('ring-treeview-item-a2');
    });

    it('does not frame a row that is under less of the dragged one', () => {
        renderTree({ onDropIn });

        move('d', onto('b', 0.79));

        expect(framed()).toEqual([]);
        expect(lineUnder()).toBe('ring-treeview-item-a2');
    });

    it('forgets the line when the next move has nothing under the row', () => {
        renderTree();

        move('d', over('b'));
        move('d', []);

        expect(lineUnder()).toBeNull();

        drop('d');

        expect(onDragAndDropEnd).not.toHaveBeenCalled();
    });

    it('keeps the line when a move comes without collisions at all', () => {
        renderTree();

        move('d', over('b'));
        move('d', null);

        expect(lineUnder()).toBe('ring-treeview-item-a2');
    });

    it('reports nothing on drop without onDragAndDropEnd', () => {
        renderTree({ onDragAndDropEnd: undefined, onDropIn });

        move('d', over('b'));
        drop('d');

        expect(onDropIn).not.toHaveBeenCalled();
        expect(lineUnder()).toBeNull();
    });

    it('keeps a parent among the rows when the row is over two rows only', () => {
        renderTree({
            items: [
                { itemId: 'p', label: 'P' },
                { itemId: 'q', label: 'Q', expanded: true, items: [{ itemId: 'q1', label: 'Q1' }] },
            ],
        });

        move('p', over('q', 'q1'));

        expect(lineUnder()).toBe('ring-treeview-item-q');
    });

    it('appends to a parent with a single child when the line is under that child', () => {
        renderTree();

        move('b', over('c1', 'd'));

        expect(lineUnder()).toBe('ring-treeview-item-c1');

        drop('b');

        expect(onDragAndDropEnd).toHaveBeenCalledWith([1], [2, 1]);
    });

    it('appends to a parent that is itself a child when the line is under its last child', () => {
        renderTree({
            items: [
                {
                    itemId: 'x',
                    label: 'X',
                    expanded: true,
                    items: [
                        {
                            itemId: 'x1',
                            label: 'X1',
                            expanded: true,
                            items: [
                                { itemId: 'x11', label: 'X11' },
                                { itemId: 'x12', label: 'X12' },
                            ],
                        },
                    ],
                },
                { itemId: 'y', label: 'Y' },
                { itemId: 'z', label: 'Z' },
            ],
        });

        move('z', over('x12', 'y'));
        drop('z');

        expect(onDragAndDropEnd).toHaveBeenCalledWith([2], [0, 0, 2]);
    });
});
