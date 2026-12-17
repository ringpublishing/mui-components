import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '../../test-utils/customRenderer.js';
import { Typography } from '../../../src/components/Atoms/Typography/Typography.js';

// jsdom measures every box as 0 wide, so a text never overflows here: the tooltip rules that need a real overflow
// are e2e tests in `packages/storybook/e2e/interactions/typography.spec.ts`.

const waitForTooltipDelay = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 150));

describe('Typography - plain and tooltip', () => {
    it('renders a plain MUI Typography without enableOverflow: its own element, no ellipsis and no tooltip', async () => {
        render(
            <Typography variant="h5" component="h2">
                Headline
            </Typography>,
        );
        const text = screen.getByRole('heading', { level: 2, name: 'Headline' });

        expect(getComputedStyle(text).whiteSpace).not.toBe('nowrap');
        expect(getComputedStyle(text).textOverflow).not.toBe('ellipsis');

        fireEvent.mouseOver(text);
        await waitForTooltipDelay();

        expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('shows its text in a tooltip with alwaysShowTooltip, even when nothing is cut off', async () => {
        render(<Typography alwaysShowTooltip={true}>Fits easily</Typography>);

        fireEvent.mouseOver(screen.getByText('Fits easily'));

        expect((await screen.findByRole('tooltip')).textContent).toBe('Fits easily');
    });

    it('shows tooltipTitle instead of its text', async () => {
        render(
            <Typography alwaysShowTooltip={true} tooltipTitle="Anna Kowalska, editor">
                Anna K.
            </Typography>,
        );

        fireEvent.mouseOver(screen.getByText('Anna K.'));

        expect((await screen.findByRole('tooltip')).textContent).toBe('Anna Kowalska, editor');
    });

    it('hands tooltipProps to the tooltip', () => {
        render(
            <Typography alwaysShowTooltip={true} tooltipProps={{ open: true }}>
                Always open
            </Typography>,
        );

        expect(screen.getByRole('tooltip').textContent).toBe('Always open');
    });

    it('keeps the other Typography props with enableOverflow', () => {
        render(
            <Typography enableOverflow={true} variant="h5" component="h2">
                Headline
            </Typography>,
        );
        const text = screen.getByRole('heading', { level: 2, name: 'Headline' });

        expect(text.classList.contains('MuiTypography-h5')).toBe(true);
        expect(getComputedStyle(text).textOverflow).toBe('ellipsis');
    });

    it('renders dangerouslySetInnerHTML with enableOverflow', () => {
        const { container } = render(
            <Typography enableOverflow={true} dangerouslySetInnerHTML={{ __html: '<strong>Bold</strong> news' }} />,
        );

        expect(container.querySelector('strong')?.textContent).toBe('Bold');
        expect(container.textContent).toBe('Bold news');
    });
});
