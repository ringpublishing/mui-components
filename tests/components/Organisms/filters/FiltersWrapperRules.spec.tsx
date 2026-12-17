import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import {
    Autocomplete,
    Button,
    Checkbox,
    FormControl,
    InputLabel,
    MenuItem,
    Radio,
    Select,
    Slider,
    Switch,
    TextField,
} from '@mui/material';
import { fireEvent, render } from '../../../test-utils/customRenderer.js';
import { Accordion, DatePicker, FiltersWrapper, SizeEnum, VariantEnum } from '../../../../src/index.js';

const classesOf = (element: Element | null): string[] => Array.from(element?.classList ?? []);

describe('FiltersWrapper - rules', () => {
    describe('header', () => {
        it('names the root and the clear button after the lower-cased suffix', () => {
            const { getByTestId } = render(
                <FiltersWrapper
                    dataTestIdSuffix="Panel"
                    label="Filters"
                    withClearButton={true}
                    clearButtonLabel="Clear"
                    onClear={vi.fn()}
                />,
            );

            expect(getByTestId('ring-filterswrapper-panel').classList).toContain('ring-filters-wrapper');
            expect(getByTestId('ring-filterswrapper-panel-clear').textContent).toBe('Clear');
        });

        it('adds the caller’s class to its own', () => {
            const { getByTestId } = render(<FiltersWrapper className="own-class" />);

            expect(classesOf(getByTestId('ring-filterswrapper'))).toEqual(
                expect.arrayContaining(['ring-filters-wrapper', 'own-class']),
            );
        });

        it('starts with the children when there is neither a label nor a labelled clear button', () => {
            const { getByTestId } = render(
                <FiltersWrapper withClearButton={true} onClear={vi.fn()}>
                    <span>first child</span>
                </FiltersWrapper>,
            );

            expect(getByTestId('ring-filterswrapper').firstElementChild?.textContent).toBe('first child');
        });

        it('shows the label as a heading above the filters', () => {
            const { getByRole } = render(
                <FiltersWrapper label="Filters">
                    <span>first child</span>
                </FiltersWrapper>,
            );

            expect(getByRole('heading', { name: 'Filters' }).tagName).toBe('H6');
        });

        it('shows the clear button only with both withClearButton and onClear', () => {
            const withoutHandler = render(
                <FiltersWrapper label="Filters" withClearButton={true} clearButtonLabel="Clear" />,
            );

            expect(withoutHandler.queryByRole('button', { name: 'Clear' })).toBeNull();
            withoutHandler.unmount();

            const withoutFlag = render(<FiltersWrapper label="Filters" clearButtonLabel="Clear" onClear={vi.fn()} />);

            expect(withoutFlag.queryByRole('button', { name: 'Clear' })).toBeNull();
        });

        it('keeps the clear button a medium text button whatever buttonStyle says', () => {
            const { getByRole } = render(
                <FiltersWrapper
                    label="Filters"
                    withClearButton={true}
                    clearButtonLabel="Clear"
                    onClear={vi.fn()}
                    buttonStyle={{ size: 'large', variant: 'outlined' }}
                />,
            );

            expect(classesOf(getByRole('button', { name: 'Clear' }))).toEqual(
                expect.arrayContaining(['MuiButton-text', 'MuiButton-sizeMedium']),
            );
        });

        it('lets sx override its own styles', () => {
            const { getByTestId } = render(<FiltersWrapper sx={{ padding: '3px' }} />);

            expect(getComputedStyle(getByTestId('ring-filterswrapper')).padding).toBe('3px');
        });
    });

    describe('defaults for the fields inside', () => {
        it('makes a TextField small, outlined and full width by default, and follows size and variant', () => {
            const plain = render(
                <FiltersWrapper>
                    <TextField label="Title" />
                </FiltersWrapper>,
            );

            expect(classesOf(plain.container.querySelector('.MuiInputBase-root'))).toEqual(
                expect.arrayContaining(['MuiInputBase-sizeSmall', 'MuiOutlinedInput-root']),
            );
            expect(plain.container.querySelector('.MuiFormControl-root')?.classList).toContain(
                'MuiFormControl-fullWidth',
            );
            plain.unmount();

            const medium = render(
                <FiltersWrapper size={SizeEnum.MEDIUM} variant={VariantEnum.FILLED}>
                    <TextField label="Title" />
                </FiltersWrapper>,
            );

            expect(classesOf(medium.container.querySelector('.MuiInputBase-root'))).toEqual(
                expect.arrayContaining(['MuiFilledInput-root']),
            );
            expect(medium.container.querySelector('.MuiInputBase-sizeSmall')).toBeNull();
        });

        it('makes a date field small and full width', () => {
            const { container } = render(
                <FiltersWrapper>
                    <DatePicker label="From" />
                </FiltersWrapper>,
            );

            expect(container.querySelector('.MuiPickersInputBase-inputSizeSmall')).not.toBeNull();
            expect(container.querySelector('.MuiPickersTextField-root')?.classList).toContain(
                'MuiFormControl-fullWidth',
            );
        });

        it('hands an Autocomplete its size', () => {
            const sizes: unknown[] = [];

            render(
                <FiltersWrapper>
                    <Autocomplete
                        options={['One']}
                        renderInput={(params): React.JSX.Element => {
                            sizes.push(params.size);

                            return <TextField {...params} label="Tag" />;
                        }}
                    />
                </FiltersWrapper>,
            );

            expect(sizes.at(-1)).toBe('small');
        });

        it('makes a Select and its label small and outlined', () => {
            const { container } = render(
                <FiltersWrapper>
                    <FormControl>
                        <InputLabel id="status">Status</InputLabel>
                        <Select labelId="status" label="Status" value="">
                            <MenuItem value="draft">Draft</MenuItem>
                        </Select>
                    </FormControl>
                </FiltersWrapper>,
            );

            expect(classesOf(container.querySelector('.MuiInputLabel-root'))).toEqual(
                expect.arrayContaining(['MuiInputLabel-sizeSmall', 'MuiInputLabel-outlined']),
            );
            expect(classesOf(container.querySelector('.MuiInputBase-root'))).toEqual(
                expect.arrayContaining(['MuiInputBase-sizeSmall', 'MuiOutlinedInput-root']),
            );
        });

        it('makes checkboxes, switches, radios and sliders small', () => {
            const { container } = render(
                <FiltersWrapper>
                    <Checkbox />
                    <Switch />
                    <Radio />
                    <Slider defaultValue={3} />
                </FiltersWrapper>,
            );

            expect(container.querySelector('.MuiCheckbox-root')?.classList).toContain('MuiCheckbox-sizeSmall');
            expect(container.querySelector('.MuiSwitch-root')?.classList).toContain('MuiSwitch-sizeSmall');
            expect(container.querySelector('.MuiRadio-root')?.classList).toContain('MuiRadio-sizeSmall');
            expect(container.querySelector('.MuiSlider-root')?.classList).toContain('MuiSlider-sizeSmall');
        });

        it('gives buttons inside small contained by default, and buttonStyle when given', () => {
            const plain = render(
                <FiltersWrapper>
                    <Button>Apply</Button>
                </FiltersWrapper>,
            );

            expect(classesOf(plain.getByRole('button', { name: 'Apply' }))).toEqual(
                expect.arrayContaining(['MuiButton-sizeSmall', 'MuiButton-contained']),
            );
            plain.unmount();

            const styled = render(
                <FiltersWrapper buttonStyle={{ size: 'large', variant: 'outlined' }}>
                    <Button>Apply</Button>
                </FiltersWrapper>,
            );

            expect(classesOf(styled.getByRole('button', { name: 'Apply' }))).toEqual(
                expect.arrayContaining(['MuiButton-sizeLarge', 'MuiButton-outlined']),
            );
        });

        it('lets a field’s own props win over the defaults', () => {
            const { container } = render(
                <FiltersWrapper>
                    <TextField label="Title" size="medium" variant="standard" />
                </FiltersWrapper>,
            );

            expect(container.querySelector('.MuiInputBase-sizeSmall')).toBeNull();
            expect(container.querySelector('.MuiInputBase-root')?.classList).toContain('MuiInput-root');
        });

        it('reaches fields deep inside, and not a field next to the wrapper', () => {
            const { getByTestId } = render(
                <>
                    <FiltersWrapper>
                        <Accordion label="Section" defaultExpanded={true}>
                            <TextField label="Inside" data-testid="inside" />
                        </Accordion>
                    </FiltersWrapper>
                    <TextField label="Outside" data-testid="outside" />
                </>,
            );

            expect(getByTestId('inside').querySelector('.MuiInputBase-sizeSmall')).not.toBeNull();
            expect(getByTestId('outside').querySelector('.MuiInputBase-sizeSmall')).toBeNull();
        });
    });

    it('gives an Accordion summary inside no padding, collapsed or expanded', () => {
        const { container } = render(
            <FiltersWrapper>
                <Accordion label="Section">
                    <span>content</span>
                </Accordion>
            </FiltersWrapper>,
        );
        const summary = container.querySelector('.MuiAccordionSummary-root') as HTMLElement;

        expect(getComputedStyle(summary).paddingLeft).toBe('0px');
        expect(getComputedStyle(summary).paddingRight).toBe('0px');

        fireEvent.click(summary);

        expect(summary.classList).toContain('Mui-expanded');
        expect(getComputedStyle(summary).paddingLeft).toBe('0px');
        expect(getComputedStyle(summary).paddingRight).toBe('0px');
    });
});
