import { describe, it, expect } from 'vitest';
import { fireEvent, render } from '@testing-library/react';
import { Info, Search, Settings } from 'lucide-react';
import { TextField } from '../../../src/index.js';

describe('TextField - test ids and props passed to its parts', () => {
    const twoActions = [
        { label: 'Settings', icon: <Settings /> },
        { label: 'Info', icon: <Info /> },
    ];

    describe('test ids', () => {
        it('takes the root id from dataTestId and hangs the input, menu button and menu items off it', () => {
            const { getByRole, getByTestId } = render(
                <TextField label="Title" dataTestId="headline" actions={twoActions} />,
            );

            expect(getByTestId('headline').classList.contains('ring-textfield')).toBe(true);
            expect(getByTestId('headline-input')).toBe(getByRole('textbox', { name: 'Title' }));
            expect(getByTestId('headline-actions')).toBe(getByRole('button', { name: 'More actions' }));

            fireEvent.click(getByRole('button', { name: 'More actions' }));

            expect(getByTestId('headline-menu-item-0').textContent?.trim()).toBe('Settings');
            expect(getByTestId('headline-menu-item-1').textContent?.trim()).toBe('Info');
        });

        // Autocomplete names its own input this way, so the caller's id has to win over the generated one.
        it.each([
            { name: 'inputProps', props: { inputProps: { 'data-testid': 'own-input' } } },
            { name: 'slotProps.htmlInput', props: { slotProps: { htmlInput: { 'data-testid': 'own-input' } } } },
        ])('lets a test id passed through $name replace the generated input id', ({ props }) => {
            const { getByRole, getByTestId, queryByTestId } = render(<TextField label="Title" {...props} />);

            expect(getByTestId('own-input')).toBe(getByRole('textbox', { name: 'Title' }));
            expect(queryByTestId('ring-textfield-input')).toBeNull();
        });
    });

    describe('the input element', () => {
        it('receives inputProps next to the generated test id', () => {
            const { getByRole } = render(<TextField label="Title" inputProps={{ maxLength: 5 }} />);
            const input = getByRole('textbox', { name: 'Title' });

            expect(input.getAttribute('maxlength')).toBe('5');
            expect(input.getAttribute('data-testid')).toBe('ring-textfield-input');
        });

        it('receives slotProps.htmlInput, which wins over inputProps', () => {
            const { getByRole } = render(
                <TextField
                    label="Title"
                    inputProps={{ maxLength: 5, autoComplete: 'off' }}
                    slotProps={{ htmlInput: { maxLength: 3 } }}
                />,
            );
            const input = getByRole('textbox', { name: 'Title' });

            expect(input.getAttribute('maxlength')).toBe('3');
            expect(input.getAttribute('autocomplete')).toBe('off');
            expect(input.getAttribute('data-testid')).toBe('ring-textfield-input');
        });
    });

    describe('InputProps', () => {
        it('keeps the caller’s start adornment next to the action', () => {
            const { getByRole, getByTestId } = render(
                <TextField
                    label="Title"
                    InputProps={{ startAdornment: <Search data-testid="start-icon" /> }}
                    actions={[{ label: 'Settings', icon: <Settings /> }]}
                />,
            );

            expect(getByTestId('ring-textfield').contains(getByTestId('start-icon'))).toBe(true);
            expect(getByRole('button', { name: 'Settings' })).toBeTruthy();
        });
    });
});
