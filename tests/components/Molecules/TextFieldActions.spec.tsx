import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { Info, Settings } from 'lucide-react';
import { Action, TextField } from '../../../src/index.js';

describe('TextField - actions in the field', () => {
    const setup = (
        actions: Partial<Action>[] | undefined,
        props: React.ComponentProps<typeof TextField> = {},
    ): ReturnType<typeof render> => {
        return render(
            <TextField
                label="Title"
                actions={actions?.map((action, index) => ({
                    icon: index === 0 ? <Settings /> : <Info />,
                    label: index === 0 ? 'Settings' : 'Info',
                    ...action,
                }))}
                {...props}
            />,
        );
    };

    describe('no actions', () => {
        it.each([
            { name: 'no actions', actions: undefined },
            { name: 'an empty list of actions', actions: [] },
        ])('renders no button at the end of the field with $name', ({ actions }) => {
            const { queryByRole, queryByTestId } = setup(actions);

            expect(queryByRole('button')).toBeNull();
            expect(queryByTestId('ring-textfield-action')).toBeNull();
            expect(queryByTestId('ring-textfield-actions')).toBeNull();
        });
    });

    describe('a single action', () => {
        it('shows its label in the tooltip when it has no disabled reason', async () => {
            const { getByRole, findByRole } = setup([{}]);

            fireEvent.mouseOver(getByRole('button', { name: 'Settings' }));

            expect((await findByRole('tooltip')).textContent).toBe('Settings');
        });

        it('cannot be used when disabled', () => {
            const onClick = vi.fn();
            const { getByRole } = setup([{ disabled: true, onClick }]);
            const button = getByRole('button', { name: 'Settings' }) as HTMLButtonElement;

            fireEvent.click(button);

            expect(button.disabled).toBe(true);
            expect(onClick).not.toHaveBeenCalled();
        });

        it('runs when enabled, for the same click that a disabled one ignores', () => {
            const onClick = vi.fn();
            const { getByRole } = setup([{ disabled: false, onClick }]);

            fireEvent.click(getByRole('button', { name: 'Settings' }));

            expect(onClick).toHaveBeenCalledTimes(1);
        });

        it('is reached with Tab from the input and runs on Enter', async () => {
            const user = userEvent.setup();
            const onClick = vi.fn();
            const { getByRole } = setup([{ onClick }]);

            await user.click(getByRole('textbox', { name: 'Title' }));
            await user.tab();

            expect(document.activeElement).toBe(getByRole('button', { name: 'Settings' }));

            await user.keyboard('{Enter}');

            expect(onClick).toHaveBeenCalledTimes(1);
        });
    });

    describe('several actions', () => {
        it('runs the handler of the picked menu item and closes the menu', async () => {
            const onSettings = vi.fn();
            const onInfo = vi.fn();
            const { getByRole, getAllByRole, queryByRole } = setup([{ onClick: onSettings }, { onClick: onInfo }]);

            fireEvent.click(getByRole('button', { name: 'More actions' }));

            expect(getAllByRole('menuitem').map((item) => item.textContent?.trim())).toEqual(['Settings', 'Info']);

            fireEvent.click(getByRole('menuitem', { name: 'Info' }));

            expect(onInfo).toHaveBeenCalledTimes(1);
            expect(onSettings).not.toHaveBeenCalled();
            await waitFor(() => expect(queryByRole('menu')).toBeNull());
        });

        it('gives each menu item an id made of the field id and its position', () => {
            const { getByRole, getByTestId } = setup([{}, {}], { dataTestIdSuffix: 'title' });

            fireEvent.click(getByRole('button', { name: 'More actions' }));

            expect(getByTestId('ring-textfield-title-menu-item-0').textContent?.trim()).toBe('Settings');
            expect(getByTestId('ring-textfield-title-menu-item-1').textContent?.trim()).toBe('Info');
        });
    });
});
