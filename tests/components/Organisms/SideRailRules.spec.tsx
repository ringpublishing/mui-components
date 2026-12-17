import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, within } from '@testing-library/react';
import { FileText, Flag, Settings, Tag } from 'lucide-react';
import { render } from '../../test-utils/customRenderer.js';
import { SideRail, type SideRailItem, type SideRailPanel } from '../../../src/index.js';

const ITEMS: SideRailItem[] = [
    { id: 'generalInfo', label: 'General info', icon: FileText },
    { id: 'classification', label: 'Classifications', icon: Tag },
    { id: 'flags', label: 'Flags', icon: Flag },
];

const BOTTOM_ITEMS: SideRailItem[] = [{ id: 'settings', label: 'Settings', icon: Settings }];

const PANELS: SideRailPanel[] = [
    { id: 'generalInfo', content: <p>General info panel</p> },
    { id: 'classification', content: <p>Classifications panel</p> },
    { id: 'flags', content: <p>Flags panel</p> },
    { id: 'settings', content: <p>Settings panel</p> },
    { id: 'aiTools', label: 'AI tools', content: <p>AI tools panel</p> },
];

const item = (id: string): HTMLElement => screen.getByTestId(`ring-siderail-item-${id.toLowerCase()}`);
const panel = (id: string): HTMLElement => screen.getByTestId(`ring-siderail-panel-${id.toLowerCase()}`);

// ClickAwayListener starts listening a tick after it mounts.
async function waitForClickAway(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

describe('Components: SideRail rules', () => {
    it('keeps one item of each list in the Tab order: the open one, or the first while none of the list is open', () => {
        render(<SideRail items={ITEMS} bottomItems={BOTTOM_ITEMS} panels={PANELS} />);

        expect(item('generalInfo').tabIndex).toBe(0);
        expect(item('flags').tabIndex).toBe(-1);
        expect(item('settings').tabIndex).toBe(0);

        fireEvent.click(item('flags'));

        expect(item('flags').tabIndex).toBe(0);
        expect(item('generalInfo').tabIndex).toBe(-1);
        // The bottom list has no open item, so its first one stays reachable.
        expect(item('settings').tabIndex).toBe(0);
    });

    it('keeps the item it opened on its own once the drawer may close again', () => {
        const { rerender } = render(<SideRail items={ITEMS} panels={PANELS} isAlwaysOpen={true} />);

        expect(item('generalInfo').getAttribute('aria-selected')).toBe('true');

        rerender(<SideRail items={ITEMS} panels={PANELS} isAlwaysOpen={false} />);

        expect(item('generalInfo').getAttribute('aria-selected')).toBe('true');
        expect(panel('generalInfo').hidden).toBe(false);
    });

    it('leaves every key but the arrows, Home and End to the browser and to the rail', () => {
        render(<SideRail items={ITEMS} panels={PANELS} />);

        // `fireEvent` returns false when a handler prevented the default action.
        expect(fireEvent.keyDown(item('flags'), { key: 'Enter' })).toBe(true);
        expect(fireEvent.keyDown(item('flags'), { key: 'Tab' })).toBe(true);
        expect(fireEvent.keyDown(item('flags'), { key: 'ArrowDown' })).toBe(false);
    });

    it('keeps the reason of a disabled item out of sight inside the button', () => {
        const items: SideRailItem[] = [
            ...ITEMS,
            { id: 'locked', label: 'Locked', icon: Flag, disabled: true, disabledReason: 'Edited by another user' },
        ];

        render(<SideRail items={items} panels={PANELS} />);

        const reason = within(item('locked')).getByText('Edited by another user', { ignore: false });

        expect(reason.hidden).toBe(true);
        expect(item('locked').getAttribute('aria-describedby')).toBe(reason.id);
    });

    describe('overlay drawer', () => {
        it('closes on Escape pressed on an item of the rail', () => {
            render(<SideRail items={ITEMS} panels={PANELS} drawerVariant="overlay" defaultActiveItemId="flags" />);

            fireEvent.keyDown(item('classification'), { key: 'Escape' });

            expect(item('flags').getAttribute('aria-selected')).toBe('false');
            expect(document.activeElement).toBe(item('flags'));
        });

        it('leaves the focus alone when the rail starts open', () => {
            render(<SideRail items={ITEMS} panels={PANELS} drawerVariant="overlay" defaultActiveItemId="flags" />);

            expect(panel('flags').hidden).toBe(false);
            expect(document.activeElement).toBe(document.body);
        });

        it('takes the focus into a panel only when an item opens it, not when the application does', () => {
            function Host(): React.JSX.Element {
                const [activeItemId, setActiveItemId] = useState<string | null>(null);

                return (
                    <>
                        <button type="button" onClick={(): void => setActiveItemId('classification')}>
                            Open classifications
                        </button>
                        <SideRail
                            items={ITEMS}
                            panels={PANELS}
                            drawerVariant="overlay"
                            isAlwaysOpen={true}
                            activeItemId={activeItemId}
                            onActiveItemChange={setActiveItemId}
                        />
                    </>
                );
            }

            render(<Host />);

            fireEvent.click(item('flags'));

            expect(document.activeElement).toBe(panel('flags'));

            fireEvent.click(screen.getByRole('button', { name: 'Open classifications' }));

            expect(panel('classification').hidden).toBe(false);
            expect(document.activeElement).not.toBe(panel('classification'));
        });

        it('gives the focus back to an item of the bottom group when Escape closes its panel', () => {
            render(
                <SideRail
                    items={ITEMS}
                    bottomItems={BOTTOM_ITEMS}
                    panels={PANELS}
                    drawerVariant="overlay"
                    defaultActiveItemId="settings"
                />,
            );

            fireEvent.keyDown(panel('settings'), { key: 'Escape' });

            expect(item('settings').getAttribute('aria-selected')).toBe('false');
            expect(document.activeElement).toBe(item('settings'));
        });

        it('gives the focus to the first item when Escape closes a panel that has no item', () => {
            const onActiveItemChange = vi.fn();

            function Host(): React.JSX.Element {
                const [activeItemId, setActiveItemId] = useState<string | null>('aiTools');

                return (
                    <SideRail
                        items={ITEMS}
                        bottomItems={BOTTOM_ITEMS}
                        panels={PANELS}
                        drawerVariant="overlay"
                        activeItemId={activeItemId}
                        onActiveItemChange={(id): void => {
                            onActiveItemChange(id);
                            setActiveItemId(id);
                        }}
                    />
                );
            }

            render(<Host />);

            fireEvent.keyDown(panel('aiTools'), { key: 'Escape' });

            expect(onActiveItemChange).toHaveBeenCalledWith(null);
            expect(document.activeElement).toBe(item('generalInfo'));
        });

        it('stays open on a press in a dialog marked modal that is not a MUI modal', async () => {
            const onActiveItemChange = vi.fn();

            render(
                <>
                    <div role="dialog" aria-modal="true" aria-label="Translator">
                        <button type="button">Translate</button>
                    </div>
                    <div role="dialog" aria-label="Notes">
                        <button type="button">Add a note</button>
                    </div>
                    <SideRail
                        items={ITEMS}
                        panels={PANELS}
                        drawerVariant="overlay"
                        defaultActiveItemId="flags"
                        onActiveItemChange={onActiveItemChange}
                    />
                </>,
            );
            await waitForClickAway();

            fireEvent.pointerDown(screen.getByRole('button', { name: 'Translate' }));

            expect(onActiveItemChange).not.toHaveBeenCalled();

            // A dialog that is not modal lies beside the drawer like any other content.
            fireEvent.pointerDown(screen.getByRole('button', { name: 'Add a note' }));

            expect(onActiveItemChange).toHaveBeenCalledWith(null);
        });
    });
});
