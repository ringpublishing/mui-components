import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, RenderResult } from '@testing-library/react';
import { SortableList, SortableListOrientation, useNonDraggableRef } from '../../../src/index.js';

interface Item {
    id: string;
    name: string;
}

const ITEMS = [1, 2, 3, 4].map<Item>((num) => ({ id: num.toString(), name: `Value ${num}` }));

// The KeyboardSensor attaches its keydown listener on a timer after the drag starts.
const pause = (): Promise<void> => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** A plain item, or one with a button that is not a drag handle. */
function Row({ item, withButton }: { item: Item; withButton?: boolean }): React.JSX.Element {
    const { setRef } = useNonDraggableRef<HTMLButtonElement>();

    return (
        <div data-item={item.id}>
            {item.name}
            {withButton && <button ref={setRef}>Open {item.id}</button>}
        </div>
    );
}

function renderList(
    props: Partial<React.ComponentProps<typeof SortableList<Item>>> = {},
    withButton = false,
): RenderResult & { onChange: ReturnType<typeof vi.fn>; rendered: () => string[] } {
    const onChange = vi.fn();
    const utils = render(
        <SortableList<Item>
            items={ITEMS}
            onChange={onChange}
            renderItem={(item): React.JSX.Element => <Row item={item} withButton={withButton} />}
            {...props}
        />,
    );
    const rendered = (): string[] =>
        Array.from(utils.container.querySelectorAll('[data-item]'), (node) => node.getAttribute('data-item') ?? '');

    return { ...utils, onChange, rendered };
}

const handleOf = (utils: RenderResult, id: string): HTMLElement =>
    utils.container.querySelector(`[data-item="${id}"]`)?.closest('[role="button"]') as HTMLElement;

const committed = (onChange: ReturnType<typeof vi.fn>): string[][] =>
    onChange.mock.calls.map(([items]) => (items as Item[]).map(({ id }) => id));

async function press(handle: HTMLElement, ...codes: string[]): Promise<void> {
    for (const code of codes) {
        fireEvent.keyDown(handle, { code, key: code === 'Space' ? ' ' : code });
        await pause();
    }
}

describe('SortableList - rules', () => {
    describe('test ids, sx and layout', () => {
        it('takes an item id from getItemDataTestId, then the item’s dataTestId, then its suffix, then generates it', () => {
            const items = [
                { id: '1', name: 'Value 1', dataTestId: 'own-1' },
                { id: '2', name: 'Value 2', dataTestId: 'own-2' },
                { id: '3', name: 'Value 3', itemDataTestIdSuffix: 'third' },
                { id: '4', name: 'Value 4' },
            ];
            const { getByTestId } = render(
                <SortableList
                    items={items}
                    onChange={vi.fn()}
                    dataTestIdSuffix="list"
                    getItemDataTestId={(item): string | undefined => (item.id === '1' ? 'from-callback' : undefined)}
                    renderItem={(item): React.JSX.Element => <div>{item.name}</div>}
                />,
            );

            expect(getByTestId('from-callback').textContent).toBe('Value 1');
            expect(getByTestId('own-2').textContent).toBe('Value 2');
            expect(getByTestId('ring-sortablelist-list-third').textContent).toBe('Value 3');
            expect(getByTestId('ring-sortablelist-list-item-4').textContent).toBe('Value 4');
        });

        it('applies every entry of an sx array to the root', () => {
            const { getByTestId } = renderList({ sx: [{ paddingLeft: '7px' }, { paddingTop: '9px' }] });
            const root = getByTestId('ring-sortablelist');

            expect(getComputedStyle(root).paddingLeft).toBe('7px');
            expect(getComputedStyle(root).paddingTop).toBe('9px');
        });

        it.each([
            { orientation: undefined, direction: 'column', wrap: 'nowrap', gap: '0px' },
            { orientation: 'horizontal', direction: 'row', wrap: 'nowrap', gap: '8px' },
            { orientation: 'wrap', direction: 'row', wrap: 'wrap', gap: '4px' },
        ])('lays the items out for orientation $orientation', ({ orientation, direction, wrap, gap }) => {
            const { getByTestId } = renderList({ orientation: orientation as SortableListOrientation | undefined });
            const style = getComputedStyle(getByTestId('ring-sortablelist'));

            expect(style.flexDirection).toBe(direction);
            expect(style.flexWrap).toBe(wrap);
            expect(style.gap).toBe(gap);
        });
    });

    describe('drag handle', () => {
        it('with grabByDragHandle makes only the handle a sortable button, the item keeping the default cursor', () => {
            const { container, getAllByRole } = render(
                <SortableList<Item>
                    items={ITEMS}
                    onChange={vi.fn()}
                    grabByDragHandle={true}
                    renderItem={(item): React.JSX.Element => (
                        <div data-item={item.id}>
                            {item.name}
                            <SortableList.DragHandle />
                        </div>
                    )}
                />,
            );
            const handles = getAllByRole('button', { name: 'Drag to reorder' });
            const wrapper = container.querySelector('[data-item="1"]')?.parentElement as HTMLElement;

            expect(handles).toHaveLength(4);
            expect(handles[0].getAttribute('aria-roledescription')).toBe('sortable');
            expect(getComputedStyle(handles[0]).cursor).toBe('grab');
            expect(wrapper.hasAttribute('role')).toBe(false);
            expect(wrapper.hasAttribute('tabindex')).toBe(false);
            expect(getComputedStyle(wrapper).cursor).toBe('default');
        });

        it('is ignored in the wrap orientation, where the whole item stays the grip', () => {
            const { container } = render(
                <SortableList<Item>
                    items={ITEMS}
                    onChange={vi.fn()}
                    orientation="wrap"
                    grabByDragHandle={true}
                    renderItem={(item): React.JSX.Element => <div data-item={item.id}>{item.name}</div>}
                />,
            );
            const wrapper = container.querySelector('[data-item="1"]')?.parentElement as HTMLElement;

            expect(getComputedStyle(wrapper).cursor).toBe('grab');
        });
    });

    describe('keyboard', () => {
        // jsdom has no layout, and dnd-kit's keyboard coordinates come from rects: lay the item wrappers out in
        // 40px rows (or 100px columns) in DOM order, and measure the drag overlay where the picked item sits.
        let horizontal = false;

        const rect = (element: Element): DOMRect => {
            if (element.getAttribute('aria-roledescription') === 'sortable') {
                const index = Array.from(element.parentElement?.children ?? []).indexOf(element);

                return horizontal ? new DOMRect(index * 100, 0, 100, 40) : new DOMRect(0, index * 40, 200, 40);
            }

            if (element.parentElement?.style.position === 'fixed') {
                const picked = document.querySelector('[aria-roledescription="sortable"][aria-pressed="true"]');

                return picked ? rect(picked) : new DOMRect(0, 0, 200, 40);
            }

            return new DOMRect(0, 0, 400, 400);
        };

        beforeEach(() => {
            horizontal = false;
            vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
                return rect(this);
            });
        });

        afterEach(() => {
            vi.restoreAllMocks();
        });

        it('lifts with Enter, moves with ArrowDown and drops with Tab, committing once', async () => {
            const utils = renderList();
            const handle = handleOf(utils, '2');

            handle.focus();
            await press(handle, 'Enter', 'ArrowDown');

            expect(utils.rendered()).toEqual(['1', '3', '2', '4']);

            await press(handle, 'Tab');

            expect(committed(utils.onChange)).toEqual([['1', '3', '2', '4']]);
        });

        it('moves with ArrowLeft and ArrowRight in the horizontal orientation', async () => {
            horizontal = true;
            const utils = renderList({ orientation: 'horizontal' });
            const handle = handleOf(utils, '3');

            handle.focus();
            await press(handle, 'Space', 'ArrowLeft', 'ArrowLeft');

            expect(utils.rendered()).toEqual(['3', '1', '2', '4']);

            await press(handle, 'ArrowRight', 'Space');

            expect(committed(utils.onChange)).toEqual([['1', '3', '2', '4']]);
        });

        it('puts the item back and commits nothing on Escape after a move', async () => {
            const utils = renderList();
            const handle = handleOf(utils, '2');

            handle.focus();
            await press(handle, 'Space', 'ArrowDown');
            expect(utils.rendered()).toEqual(['1', '3', '2', '4']);

            await press(handle, 'Escape');

            expect(utils.rendered()).toEqual(['1', '2', '3', '4']);
            expect(utils.onChange).not.toHaveBeenCalled();
        });

        it('does not lift an item from a button made non-draggable inside it', async () => {
            const utils = renderList({}, true);
            const button = utils.getByRole('button', { name: 'Open 2' });

            button.focus();
            await press(button, 'Space', 'ArrowDown', 'Space');

            expect(utils.rendered()).toEqual(['1', '2', '3', '4']);
            expect(utils.onChange).not.toHaveBeenCalled();
        });

        it('tells renderItem that a drag is active only while one is, for the ghost too', async () => {
            const active: boolean[] = [];
            const picked: boolean[] = [];
            const utils = renderList({
                renderItem: (item, index, isDragActive): React.JSX.Element => {
                    if (item.id === '1') {
                        active.push(Boolean(isDragActive));
                    }

                    if (item.id === '2') {
                        picked.push(Boolean(isDragActive));
                    }

                    return <div data-item={item.id}>{item.name}</div>;
                },
            });
            const handle = handleOf(utils, '2');

            expect(active.at(-1)).toBe(false);

            handle.focus();
            picked.length = 0;
            await press(handle, 'Space');

            expect(active.at(-1)).toBe(true);
            // The picked item renders twice while it is dragged — in its slot and as the ghost — and both are told.
            expect(picked.slice(-2)).toEqual([true, true]);

            await press(handle, 'Escape');

            expect(active.at(-1)).toBe(false);
        });
    });
});
