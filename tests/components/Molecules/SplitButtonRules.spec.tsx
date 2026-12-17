import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, waitFor } from '../../test-utils/customRenderer.js';
import { Action, SplitButton } from '../../../src/index.js';

const actions = (overrides: Partial<Action> = {}): Action[] => [
    { label: 'Publish', onClick: vi.fn(), ...overrides },
    { label: 'Schedule', onClick: vi.fn() },
    { label: 'Save as draft', onClick: vi.fn() },
];

describe('SplitButton - rules', () => {
    it('names the menu after the root', () => {
        const { getByTestId } = render(<SplitButton actions={actions()} dataTestIdSuffix="Publish" />);

        fireEvent.click(getByTestId('ring-splitbutton-publish-dropdown'));

        expect(getByTestId('ring-splitbutton-publish-menu').getAttribute('role')).toBe('presentation');
    });

    it('adds the caller’s class and keeps the label on one line, with the caller’s sx on top', () => {
        const { getByTestId } = render(
            <SplitButton actions={actions()} className="own-class" sx={{ marginTop: '9px' }} />,
        );
        const root = getByTestId('ring-splitbutton');

        expect(Array.from(root.classList)).toEqual(expect.arrayContaining(['ring-split-button', 'own-class']));
        expect(getComputedStyle(root).getPropertyValue('text-wrap')).toBe('nowrap');
        expect(getComputedStyle(root).marginTop).toBe('9px');
    });

    it('lets ButtonGroup props replace its defaults', () => {
        const { getByRole } = render(
            <SplitButton
                actions={actions()}
                variant="contained"
                color="warning"
                orientation="vertical"
                aria-label="Publishing"
            />,
        );
        const group = getByRole('group', { name: 'Publishing' });

        expect(Array.from(group.classList)).toEqual(
            expect.arrayContaining([
                'MuiButtonGroup-contained',
                'MuiButtonGroup-colorWarning',
                'MuiButtonGroup-vertical',
            ]),
        );
    });

    it.each([
        ['small', 'MuiButton-sizeSmall', '18'],
        ['large', 'MuiButton-sizeLarge', '22'],
    ] as const)('sizes the main button and the arrow for %s', (size, sizeClass, iconSize) => {
        const { getByTestId } = render(<SplitButton actions={actions()} size={size} />);

        expect(getByTestId('ring-splitbutton-main').classList).toContain(sizeClass);
        expect(getByTestId('ring-splitbutton-dropdown').querySelector('svg')?.getAttribute('width')).toBe(iconSize);
    });

    it('runs nothing on a click on a disabled main action', () => {
        const items = actions({ disabled: true });
        const { getByTestId } = render(<SplitButton actions={items} />);

        fireEvent.click(getByTestId('ring-splitbutton-main'));

        expect(items[0].onClick).not.toHaveBeenCalled();
    });

    it('shows the reason of a disabled main action to a pointer over it', async () => {
        const { getByTestId, findByRole } = render(
            <SplitButton actions={actions({ disabled: true, disabledReason: 'Fill in the title first' })} />,
        );

        fireEvent.mouseOver(getByTestId('ring-splitbutton-main').parentElement as HTMLElement);

        expect((await findByRole('tooltip')).textContent).toBe('Fill in the title first');
    });

    it.each([
        ['an enabled main action with a reason', { disabledReason: 'Fill in the title first' }],
        ['a disabled main action without a reason', { disabled: true }],
    ])('shows no tooltip for %s', async (label, overrides) => {
        const { getByTestId, queryByRole } = render(<SplitButton actions={actions(overrides)} />);

        fireEvent.mouseOver(getByTestId('ring-splitbutton-main').parentElement as HTMLElement);

        await new Promise((resolve) => setTimeout(resolve, 200));
        expect(queryByRole('tooltip')).toBeNull();
    });

    it('lists the actions after the first in the menu, in order, and closes it after a pick', async () => {
        const items = actions();
        const { getByTestId, getByRole, queryByRole } = render(<SplitButton actions={items} />);

        fireEvent.click(getByTestId('ring-splitbutton-dropdown'));

        expect(
            Array.from(getByRole('menu').querySelectorAll('[role="menuitem"]')).map((item) => item.textContent?.trim()),
        ).toEqual(['Schedule', 'Save as draft']);

        fireEvent.click(getByRole('menuitem', { name: 'Save as draft' }));

        expect(items[2].onClick).toHaveBeenCalledTimes(1);
        await waitFor(() => expect(queryByRole('menu')).toBeNull());
    });
});
