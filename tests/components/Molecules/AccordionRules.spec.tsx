import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render } from '../../test-utils/customRenderer.js';
import { Accordion } from '../../../src/index.js';

const header = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-testid="ring-accordion-expand"]') as HTMLElement;

describe('Accordion - rules', () => {
    it('adds the caller’s class to its own', () => {
        const { getByTestId } = render(<Accordion label="Section" className="own-class" />);

        expect(Array.from(getByTestId('ring-accordion').classList)).toEqual(
            expect.arrayContaining(['ring-mui-accordion', 'own-class']),
        );
    });

    it('is borderless by default and takes the caller’s variant', () => {
        const plain = render(<Accordion label="Section" />);

        expect(plain.getByTestId('ring-accordion').classList).toContain('MuiPaper-borderless');
        plain.unmount();

        const outlined = render(<Accordion label="Section" variant="outlined" />);

        expect(outlined.getByTestId('ring-accordion').classList).toContain('MuiPaper-outlined');
    });

    it('toggles on a click on its header and reports the new state', () => {
        const onChange = vi.fn();
        const { container } = render(<Accordion label="Section" onChange={onChange} />);

        fireEvent.click(header(container));

        expect(header(container).getAttribute('aria-expanded')).toBe('true');
        expect(onChange).toHaveBeenLastCalledWith(expect.anything(), true);

        fireEvent.click(header(container));

        expect(header(container).getAttribute('aria-expanded')).toBe('false');
        expect(onChange).toHaveBeenLastCalledWith(expect.anything(), false);
    });

    it('starts expanded with defaultExpanded, and follows expanded when the caller controls it', () => {
        const uncontrolled = render(<Accordion label="Section" defaultExpanded={true} />);

        expect(header(uncontrolled.container).getAttribute('aria-expanded')).toBe('true');
        uncontrolled.unmount();

        const onChange = vi.fn();
        const controlled = render(<Accordion label="Section" expanded={false} onChange={onChange} />);

        fireEvent.click(header(controlled.container));

        expect(onChange).toHaveBeenLastCalledWith(expect.anything(), true);
        expect(header(controlled.container).getAttribute('aria-expanded')).toBe('false');
    });

    it('renders a number label as the text of the header', () => {
        const { container } = render(<Accordion label={42} />);
        const label = header(container).querySelector('.MuiTypography-body1') as HTMLElement;

        expect(label.tagName).toBe('SPAN');
        expect(label.textContent).toBe('42');
    });

    it('renders no action for buttonOnClick without buttonLabel', () => {
        const { queryByTestId, container } = render(<Accordion label="Section" buttonOnClick={vi.fn()} />);

        expect(queryByTestId('ring-accordion-button')).toBeNull();
        expect(header(container).tagName).toBe('BUTTON');
    });

    it('runs the action without toggling the section', () => {
        const onChange = vi.fn();
        const buttonOnClick = vi.fn();
        const { container, getByTestId } = render(
            <Accordion label="Section" buttonLabel="Edit" buttonOnClick={buttonOnClick} onChange={onChange} />,
        );

        fireEvent.click(getByTestId('ring-accordion-button'));

        expect(buttonOnClick).toHaveBeenCalledTimes(1);
        expect(onChange).not.toHaveBeenCalled();
        expect(header(container).getAttribute('aria-expanded')).toBe('false');
    });
});
