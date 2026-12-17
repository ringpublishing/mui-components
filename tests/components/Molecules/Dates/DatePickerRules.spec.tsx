import { describe, expect, it, vi } from 'vitest';
import dayjs from 'dayjs';
import { fireEvent, render, waitFor } from '../../../test-utils/customRenderer.js';
import { DatePicker, DateTimePicker, TimePicker } from '../../../../src/index.js';

const VALUE = dayjs('2026-03-14T10:30:00');
// The picker's own clear button is named by its title only.
const FIELD_CLEAR_BUTTON = '.MuiPickersInputBase-root button[title="Clear"]';

const PICKERS = [
    { name: 'DatePicker', Picker: DatePicker, rootClass: 'ring-date-picker', testId: 'ring-datepicker' },
    {
        name: 'DateTimePicker',
        Picker: DateTimePicker,
        rootClass: 'ring-date-time-picker',
        testId: 'ring-datetimepicker',
    },
    { name: 'TimePicker', Picker: TimePicker, rootClass: 'ring-time-picker', testId: 'ring-timepicker' },
] as const;

describe('Date pickers - rules', () => {
    describe.each(PICKERS)('$name', ({ Picker, rootClass, testId }) => {
        it('wraps the field in an inline-flex root with its class and the caller’s', () => {
            const { container } = render(<Picker className="own-class" />);
            const root = container.querySelector(`.${rootClass}`) as HTMLElement;

            expect(root.classList.contains('own-class')).toBe(true);
            expect(root.style.display).toBe('inline-flex');
            expect(root.style.position).toBe('relative');
        });

        it('names the field with the lower-cased suffix', () => {
            const { getByTestId } = render(<Picker dataTestIdSuffix="Start" />);

            expect(getByTestId(`${testId}-start`).classList.contains('MuiPickersTextField-root')).toBe(true);
        });

        it('lets slotProps.textField, as an object or a function, replace the field’s test id', () => {
            const object = render(<Picker slotProps={{ textField: { 'data-testid': 'own-field' } as object }} />);

            expect(object.getByTestId('own-field').classList.contains('MuiPickersTextField-root')).toBe(true);
            object.unmount();

            const callback = vi.fn(() => ({ 'data-testid': 'own-field-from-callback' }) as object);
            const fromCallback = render(<Picker slotProps={{ textField: callback }} />);

            expect(fromCallback.getByTestId('own-field-from-callback')).toBeTruthy();
            expect(callback).toHaveBeenCalled();
        });

        it.each([
            { form: 'an array', sx: [{ marginLeft: '13px' }] },
            { form: 'an object', sx: { marginLeft: '13px' } },
        ])('puts sx given as $form on the field, not on the wrapper', ({ sx }) => {
            const { container, getByTestId } = render(<Picker sx={sx} />);

            expect(getComputedStyle(getByTestId(testId)).marginLeft).toBe('13px');
            expect(getComputedStyle(container.querySelector(`.${rootClass}`) as HTMLElement).marginLeft).not.toBe(
                '13px',
            );
        });

        it.each([
            { state: 'disabled', props: { disabled: true } },
            { state: 'read-only', props: { readOnly: true } },
        ])('shows no clear button when $state, even with a value', ({ props }) => {
            const enabled = render(<Picker defaultValue={VALUE} />);

            expect(enabled.getByTestId(testId).querySelector(FIELD_CLEAR_BUTTON)).not.toBeNull();
            enabled.unmount();

            const { getByTestId } = render(<Picker defaultValue={VALUE} {...props} />);

            expect(getByTestId(testId).querySelector(FIELD_CLEAR_BUTTON)).toBeNull();
        });

        it('disables the open button when disabled', () => {
            const { getByTestId } = render(<Picker disabled={true} />);
            const openButton = getByTestId(testId).querySelector('button') as HTMLButtonElement;

            expect(openButton.disabled).toBe(true);
        });
    });

    describe.each(PICKERS.slice(0, 2))('$name actions', ({ Picker, testId }) => {
        const onArchive = vi.fn();
        const actions = [
            { label: 'Archive', onClick: onArchive },
            { label: 'Lock', disabled: true, disabledReason: 'Locked by the desk' },
        ];

        it('falls back to "More actions" for a blank actionsAriaLabel', () => {
            const { getByRole } = render(<Picker actions={actions} actionsAriaLabel="  " />);

            expect(getByRole('button', { name: 'More actions' })).toBeTruthy();
        });

        it('opens a menu of the actions, with its ids, and runs the picked one', async () => {
            onArchive.mockClear();
            const { getByRole, getByTestId, queryByRole } = render(<Picker actions={actions} />);
            const more = getByRole('button', { name: 'More actions' });

            expect(more.getAttribute('aria-haspopup')).toBe('menu');

            fireEvent.click(more);

            expect(more.getAttribute('aria-expanded')).toBe('true');
            expect(getByTestId(`${testId}-menu`)).toBeTruthy();
            expect(getByTestId(`${testId}-menu-item-1`).textContent?.trim()).toBe('Lock');

            fireEvent.click(getByRole('menuitem', { name: 'Lock' }));
            expect(getByRole('menu')).toBeTruthy();

            fireEvent.click(getByRole('menuitem', { name: 'Archive' }));

            expect(onArchive).toHaveBeenCalledTimes(1);
            await waitFor(() => expect(queryByRole('menu')).toBeNull());
        });

        it('clears a value with Clear, reporting null to onChange and onAccept', () => {
            const onChange = vi.fn();
            const onAccept = vi.fn();
            const { getByTestId } = render(
                <Picker actions={actions} defaultValue={VALUE} onChange={onChange} onAccept={onAccept} />,
            );

            fireEvent.click(getByTestId(`${testId}-clear`));

            expect(onChange).toHaveBeenLastCalledWith(null, expect.anything());
            expect(onAccept).toHaveBeenLastCalledWith(null, expect.anything());
        });

        it('disables Clear when the picker is disabled', () => {
            const { getByTestId } = render(<Picker actions={actions} defaultValue={VALUE} disabled={true} />);

            expect((getByTestId(`${testId}-clear`) as HTMLButtonElement).disabled).toBe(true);
        });
    });

    describe('DatePicker', () => {
        it('closes after a day is picked', async () => {
            const { getByLabelText, getByRole, queryByRole } = render(<DatePicker defaultValue={VALUE} />);

            fireEvent.click(getByLabelText(/Choose date/));
            fireEvent.click(getByRole('gridcell', { name: '20' }));

            await waitFor(() => expect(queryByRole('dialog')).toBeNull());
        });

        it('offers a shortcut with currentDateLabel that accepts today and closes, and none without it', async () => {
            const onAccept = vi.fn();
            const withLabel = render(<DatePicker currentDateLabel="Today" onAccept={onAccept} />);

            fireEvent.click(withLabel.getByLabelText(/Choose date/));
            fireEvent.click(withLabel.getByRole('button', { name: 'Today' }));

            expect(dayjs(onAccept.mock.lastCall?.[0]).isSame(dayjs(), 'day')).toBe(true);
            await waitFor(() => expect(withLabel.queryByRole('dialog')).toBeNull());
            withLabel.unmount();

            const without = render(<DatePicker />);

            fireEvent.click(without.getByLabelText(/Choose date/));

            expect(without.getByRole('dialog').querySelector('.MuiPickersLayout-shortcuts')).toBeNull();
        });

        it('disables the shortcut when today is not allowed', () => {
            const { getByLabelText, getByRole } = render(
                <DatePicker currentDateLabel="Today" minDate={dayjs().add(2, 'day')} />,
            );

            fireEvent.click(getByLabelText(/Choose date/));

            expect(getByRole('button', { name: 'Today' }).getAttribute('aria-disabled')).toBe('true');
        });
    });

    describe('DateTimePicker', () => {
        it('accepts nothing before OK', () => {
            const onAccept = vi.fn();
            const { getByLabelText, getByRole, getByText } = render(
                <DateTimePicker defaultValue={VALUE} onAccept={onAccept} />,
            );

            fireEvent.click(getByLabelText(/Choose date/));
            fireEvent.click(getByRole('gridcell', { name: '20' }));

            expect(onAccept).not.toHaveBeenCalled();

            fireEvent.click(getByText('OK'));

            expect(onAccept).toHaveBeenCalledTimes(1);
        });

        it.each([
            { name: 'without actions', actions: undefined, minWidth: '280px' },
            { name: 'with actions', actions: [{ label: 'Archive' }], minWidth: '310px' },
        ])('gives the field its minimum width $name', ({ actions, minWidth }) => {
            const { getByTestId } = render(<DateTimePicker actions={actions} />);

            expect(getComputedStyle(getByTestId('ring-datetimepicker')).minWidth).toBe(minWidth);
        });
    });

    describe('TimePicker', () => {
        it('accepts the picked time only on OK', () => {
            const onAccept = vi.fn();
            const { getByLabelText, getByRole } = render(<TimePicker defaultValue={VALUE} onAccept={onAccept} />);

            fireEvent.click(getByLabelText(/Choose time/));
            fireEvent.click(getByRole('option', { name: '11 hours' }));

            expect(onAccept).not.toHaveBeenCalled();

            fireEvent.click(getByRole('button', { name: 'OK' }));

            expect(onAccept).toHaveBeenCalledTimes(1);
            expect(dayjs(onAccept.mock.lastCall?.[0]).format('HH:mm')).toBe('11:30');
        });
    });
});
