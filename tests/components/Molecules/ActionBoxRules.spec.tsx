import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from '@testing-library/user-event';
import { Rocket } from 'lucide-react';
import { fireEvent, render, RenderResult, waitFor } from '../../test-utils/customRenderer.js';
import { ActionBox, ActionBoxProps } from '../../../src/index.js';
import { determinePopoverPositions } from '../../../src/components/Molecules/ActionBox/popoverPositions.js';

type Props = Omit<ActionBoxProps, 'anchorEl'>;

/** A button anchor and its ActionBox, optionally inside an owner that records clicks. */
function renderActionBox(props: Props, onOwnerClick?: () => void): RenderResult & { trigger: HTMLElement } {
    const anchorRef = React.createRef<HTMLButtonElement>();
    const utils = render(
        <div onClick={onOwnerClick}>
            <button ref={anchorRef}>Open</button>
            <ActionBox anchorEl={anchorRef} {...props} />
        </div>,
    );

    return { ...utils, trigger: utils.getByRole('button', { name: 'Open' }) };
}

const open = (utils: { trigger: HTMLElement }): void => {
    fireEvent.click(utils.trigger);
};

const twoActions = [{ label: 'Archive' }, { label: 'Delete' }];

describe('ActionBox - rules', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    describe('test ids and classes', () => {
        it('names the open menu ring-actionbox with the suffix and carries ring-action-box with the caller’s class', () => {
            const utils = renderActionBox({ actions: twoActions, dataTestIdSuffix: 'row', className: 'own-class' });

            open(utils);
            const root = utils.getByTestId('ring-actionbox-row');

            expect(root.classList.contains('ring-action-box')).toBe(true);
            expect(root.classList.contains('own-class')).toBe(true);
        });

        it('takes the root id from data-testid, and from dataTestId when both are given', () => {
            const spelled = renderActionBox({ actions: twoActions, 'data-testid': 'row-menu' } as Props);

            open(spelled);
            expect(spelled.getByTestId('row-menu-item-1').textContent?.trim()).toBe('Delete');
            spelled.unmount();

            const both = renderActionBox({
                actions: twoActions,
                'data-testid': 'ignored',
                dataTestId: 'row-menu',
            } as Props);

            open(both);
            expect(both.getByTestId('row-menu')).toBeTruthy();
            expect(both.queryByTestId('ignored')).toBeNull();
        });

        it('takes an item’s id from its dataTestId or suffix, and counts only actions, not separators', () => {
            const utils = renderActionBox({
                actions: [
                    { label: 'Archive', dataTestId: 'archive-it' },
                    { label: 'Move', itemDataTestIdSuffix: 'move' },
                    { label: 'Delete', hasSeparatorBefore: true },
                ],
            });

            open(utils);

            expect(utils.getByTestId('archive-it').textContent?.trim()).toBe('Archive');
            expect(utils.getByTestId('ring-actionbox-move').textContent?.trim()).toBe('Move');
            expect(utils.getByTestId('ring-actionbox-item-2').textContent?.trim()).toBe('Delete');
        });
    });

    describe('opening and closing', () => {
        it('closes on a second click on the anchor', async () => {
            const utils = renderActionBox({ actions: twoActions });

            open(utils);
            expect(utils.getByRole('menu')).toBeTruthy();

            utils.trigger.click();

            await waitFor(() => expect(utils.queryByRole('menu')).toBeNull());
        });

        it('treats an element with role="button" as a menu button and cleans up after itself', () => {
            const anchorRef = React.createRef<HTMLDivElement>();
            const { getByRole, rerender } = render(
                <div ref={anchorRef} role="button" tabIndex={0}>
                    Open
                    <ActionBox anchorEl={anchorRef} actions={twoActions} />
                </div>,
            );
            const anchor = getByRole('button', { name: 'Open' });

            expect(anchor.getAttribute('aria-haspopup')).toBe('menu');

            rerender(
                <div ref={anchorRef} role="button" tabIndex={0}>
                    Open
                </div>,
            );

            expect(anchor.hasAttribute('aria-haspopup')).toBe(false);
        });

        it('focuses the list when every action is disabled', async () => {
            const utils = renderActionBox({
                actions: [
                    { label: 'Archive', disabled: true },
                    { label: 'Delete', disabled: true },
                ],
            });

            open(utils);

            await waitFor(() => expect(document.activeElement).toBe(utils.getByRole('menu')));
        });

        it('keeps a click on an action from the owner of the menu', () => {
            const onOwnerClick = vi.fn();
            const utils = renderActionBox({ actions: twoActions }, onOwnerClick);

            open(utils);
            expect(onOwnerClick).toHaveBeenCalledTimes(1);

            fireEvent.click(utils.getByRole('menuitem', { name: 'Delete' }));

            expect(onOwnerClick).toHaveBeenCalledTimes(1);
        });

        it('closes on Tab and gives the focus back to the trigger', async () => {
            const user = userEvent.setup();
            const utils = renderActionBox({ actions: twoActions });

            await user.click(utils.trigger);
            await waitFor(() => expect(document.activeElement?.textContent?.trim()).toBe('Archive'));

            await user.tab();

            await waitFor(() => expect(utils.queryByRole('menu')).toBeNull());
            expect(document.activeElement).toBe(utils.trigger);
        });

        it('calls onOpen once per opening and onClose once per closing, without arguments, never on mount', async () => {
            const onOpen = vi.fn();
            const onClose = vi.fn();
            const utils = renderActionBox({ actions: twoActions, onOpen, onClose });

            expect(onOpen).not.toHaveBeenCalled();
            expect(onClose).not.toHaveBeenCalled();

            for (let cycle = 1; cycle <= 2; cycle += 1) {
                open(utils);
                await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(cycle));
                fireEvent.click(utils.getByRole('menuitem', { name: 'Archive' }));
                await waitFor(() => expect(onClose).toHaveBeenCalledTimes(cycle));
            }

            expect(onClose.mock.calls.every((call) => call.length === 0)).toBe(true);
        });

        it('calls the onClose passed last', async () => {
            const first = vi.fn();
            const latest = vi.fn();
            const anchorRef = React.createRef<HTMLButtonElement>();
            const ui = (onClose: () => void): React.JSX.Element => (
                <>
                    <button ref={anchorRef}>Open</button>
                    <ActionBox anchorEl={anchorRef} actions={twoActions} onClose={onClose} />
                </>
            );
            const { getByRole, rerender } = render(ui(first));

            fireEvent.click(getByRole('button', { name: 'Open' }));
            rerender(ui(latest));
            fireEvent.click(getByRole('menuitem', { name: 'Archive' }));

            await waitFor(() => expect(latest).toHaveBeenCalledTimes(1));
            expect(first).not.toHaveBeenCalled();
        });

        it('calls onClose once when unmounted open, and not when unmounted closed', () => {
            const openOnClose = vi.fn();
            const opened = renderActionBox({ actions: twoActions, onClose: openOnClose });

            open(opened);
            opened.unmount();

            expect(openOnClose).toHaveBeenCalledTimes(1);

            const closedOnClose = vi.fn();
            const closed = renderActionBox({ actions: twoActions, onClose: closedOnClose });

            closed.unmount();

            expect(closedOnClose).not.toHaveBeenCalled();
        });
    });

    describe('disabled reasons', () => {
        it('shows a disabled action’s reason in a tooltip, and no tooltip for one without a reason', async () => {
            const utils = renderActionBox({
                actions: [
                    { label: 'Archive', disabled: true, disabledReason: 'Already archived' },
                    { label: 'Delete', disabled: true },
                ],
            });

            open(utils);
            fireEvent.mouseOver(utils.getByRole('menuitem', { name: 'Delete' }));

            await new Promise((resolve) => setTimeout(resolve, 150));
            expect(utils.queryByRole('tooltip')).toBeNull();

            fireEvent.mouseOver(utils.getByRole('menuitem', { name: 'Archive' }));

            expect((await utils.findByRole('tooltip')).textContent).toBe('Already archived');
        });

        it('neither shows nor announces the reason of an enabled action', async () => {
            const utils = renderActionBox({ actions: [{ label: 'Archive', disabledReason: 'Already archived' }] });

            open(utils);
            const item = utils.getByRole('menuitem', { name: 'Archive' });

            fireEvent.mouseOver(item);
            await new Promise((resolve) => setTimeout(resolve, 150));

            expect(utils.queryByRole('tooltip')).toBeNull();
            expect(item.hasAttribute('aria-describedby')).toBe(false);
        });
    });

    describe('icons and separators', () => {
        it('gives an action without an icon a hidden placeholder when another action has one, and none otherwise', () => {
            const mixed = renderActionBox({ actions: [{ label: 'Launch', icon: <Rocket /> }, { label: 'Archive' }] });

            open(mixed);
            const placeholder = mixed.getByRole('menuitem', { name: 'Archive' }).querySelector('svg');

            expect(placeholder).not.toBeNull();
            expect(getComputedStyle(placeholder as Element).visibility).toBe('hidden');
            mixed.unmount();

            const plain = renderActionBox({ actions: twoActions });

            open(plain);
            expect(plain.getByRole('menu').querySelector('svg')).toBeNull();
        });

        it('draws a separator before or after an action', () => {
            const utils = renderActionBox({
                actions: [
                    { label: 'Archive', hasSeparatorAfter: true },
                    { label: 'Move' },
                    { label: 'Delete', hasSeparatorBefore: true },
                ],
            });

            open(utils);

            expect(
                Array.from(utils.getByRole('menu').children).map((child) =>
                    child.tagName === 'HR' ? 'separator' : child.getAttribute('role'),
                ),
            ).toEqual(['menuitem', 'separator', 'menuitem', 'separator', 'menuitem']);
        });
    });

    describe('the menu surface', () => {
        it('counts 48px per action for visibleActionsCount on a small screen', () => {
            vi.stubGlobal(
                'matchMedia',
                vi.fn().mockImplementation((query: string) => ({
                    matches: true,
                    media: query,
                    addListener: vi.fn(),
                    removeListener: vi.fn(),
                    addEventListener: vi.fn(),
                    removeEventListener: vi.fn(),
                })),
            );
            const utils = renderActionBox({ actions: [...twoActions, { label: 'Move' }], visibleActionsCount: 2 });

            open(utils);

            expect((utils.getByRole('menu').closest('.MuiMenu-paper') as HTMLElement).style.maxHeight).toBe(
                'min(112px, calc(100% - 96px))',
            );
        });

        it('lets sx, slotProps.paper and an action’s sx style the menu, the paper’s style winning over the computed height', () => {
            const utils = renderActionBox({
                actions: [{ label: 'Archive' }, { label: 'Delete', sx: { paddingLeft: '40px' } }],
                sx: { maxWidth: '200px' },
                visibleActionsCount: 1,
                slotProps: { paper: { sx: { minWidth: '150px' }, style: { maxHeight: '77px' } } },
            });

            open(utils);
            const paper = utils.getByRole('menu').closest('.MuiMenu-paper') as HTMLElement;

            expect(getComputedStyle(paper).maxWidth).toBe('200px');
            expect(getComputedStyle(paper).minWidth).toBe('150px');
            expect(paper.style.maxHeight).toBe('77px');
            expect(getComputedStyle(utils.getByRole('menuitem', { name: 'Delete' })).paddingLeft).toBe('40px');
            expect(getComputedStyle(utils.getByRole('menuitem', { name: 'Archive' })).paddingLeft).not.toBe('40px');
        });

        it('hands slotProps.list to the list, its id to aria-controls, and keeps the backdrop’s own onClick', async () => {
            const onBackdropClick = vi.fn();
            const utils = renderActionBox({
                actions: twoActions,
                slotProps: { list: { id: 'row-actions' }, backdrop: { onClick: onBackdropClick } },
            });

            open(utils);

            expect(utils.getByRole('menu').id).toBe('row-actions');
            expect(utils.trigger.getAttribute('aria-controls')).toBe('row-actions');

            fireEvent.click(document.querySelector('.MuiBackdrop-root') as Element);

            expect(onBackdropClick).toHaveBeenCalledTimes(1);
            await waitFor(() => expect(utils.queryByRole('menu')).toBeNull());
        });

        it('puts the menu layer at the modal z-index, or at zIndex', () => {
            const byDefault = renderActionBox({ actions: twoActions });

            open(byDefault);
            expect(getComputedStyle(byDefault.getByTestId('ring-actionbox')).zIndex).toBe('1300');
            byDefault.unmount();

            const raised = renderActionBox({ actions: twoActions, zIndex: 1500 });

            open(raised);
            expect(getComputedStyle(raised.getByTestId('ring-actionbox')).zIndex).toBe('1500');
        });
    });

    describe('placement', () => {
        it.each([
            ['top', { vertical: 'top', horizontal: 'center' }, { vertical: 'bottom', horizontal: 'center' }],
            ['bottom', { vertical: 'bottom', horizontal: 'center' }, { vertical: 'top', horizontal: 'center' }],
            ['left', { vertical: 'center', horizontal: 'left' }, { vertical: 'center', horizontal: 'right' }],
            ['right', { vertical: 'center', horizontal: 'right' }, { vertical: 'center', horizontal: 'left' }],
        ] as const)('centres the menu against the trigger for %s', (placement, anchorOrigin, transformOrigin) => {
            expect(determinePopoverPositions(placement)).toEqual({ anchorOrigin, transformOrigin });
        });

        it.each(['top', 'bottom-start'] as const)('does not warn about %s', (placement) => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

            renderActionBox({ actions: twoActions, placement });

            expect(warn).not.toHaveBeenCalledWith('Auto* placements uses default Menu placement');
        });

        it.each(['auto', 'auto-start', 'auto-end'] as const)(
            'warns about %s and keeps the default position',
            (placement) => {
                const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

                renderActionBox({ actions: twoActions, placement });

                expect(warn).toHaveBeenCalledWith('Auto* placements uses default Menu placement');
                expect(determinePopoverPositions(placement)).toEqual({});
            },
        );
    });
});
