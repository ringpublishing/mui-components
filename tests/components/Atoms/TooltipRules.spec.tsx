import { describe, expect, it, vi } from 'vitest';
import React, { useState } from 'react';
import { fireEvent, render, waitFor } from '../../test-utils/customRenderer.js';
import { Tooltip } from '../../../src/index.js';
import { ScrollDismissTooltip } from '../../../src/helpers/ScrollDismissTooltip.js';

const trigger = <button type="button">Delete</button>;

describe('Tooltip - rules', () => {
    it.each([
        ['undefined', undefined],
        ['null', null],
    ])('opens nothing for a %s title, even when open', (label, title) => {
        const { queryByRole } = render(
            <Tooltip title={title} open={true}>
                {trigger}
            </Tooltip>,
        );

        expect(queryByRole('tooltip')).toBeNull();
    });

    it('sets a string title as caption text', () => {
        const { getByRole } = render(
            <Tooltip title="Remove the item" open={true}>
                {trigger}
            </Tooltip>,
        );

        expect(getByRole('tooltip').querySelector('.MuiTypography-caption')?.textContent).toBe('Remove the item');
    });

    it('sets a node title as it is, without a caption around it', () => {
        const { getByTestId } = render(
            <Tooltip title={<b data-testid="rich">Rich title</b>} open={true}>
                {trigger}
            </Tooltip>,
        );

        expect(getByTestId('rich').closest('.MuiTypography-caption')).toBeNull();
    });

    it('puts the hint in the title row, after the title', () => {
        const { getByText } = render(
            <Tooltip title="Save" hint="Ctrl+S" open={true}>
                {trigger}
            </Tooltip>,
        );
        const hint = getByText('Ctrl+S');

        expect(hint.classList).toContain('MuiTypography-caption');
        expect(hint.previousElementSibling?.textContent).toBe('Save');
    });

    it('puts the subtitle below the title row', () => {
        const { getByText } = render(
            <Tooltip title="Save" subTitle="Saves the draft" open={true}>
                {trigger}
            </Tooltip>,
        );
        const subTitle = getByText('Saves the draft');

        expect(subTitle.classList).toContain('MuiTypography-caption');
        expect(subTitle.previousElementSibling?.textContent).toBe('Save');
        expect(subTitle.previousElementSibling?.contains(getByText('Save'))).toBe(true);
    });

    it('reports opening and closing on hover', async () => {
        const onOpen = vi.fn();
        const onClose = vi.fn();
        const { getByRole } = render(
            <Tooltip title="Remove the item" enterDelay={0} leaveDelay={0} onOpen={onOpen} onClose={onClose}>
                {trigger}
            </Tooltip>,
        );

        fireEvent.mouseOver(getByRole('button'));

        await waitFor(() => expect(onOpen).toHaveBeenCalledTimes(1));

        fireEvent.mouseLeave(getByRole('button'));

        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    it('describes the trigger with describeChild and opens nothing on hover with disableHoverListener', async () => {
        const described = render(
            <Tooltip title="Remove the item" open={true} describeChild={true}>
                {trigger}
            </Tooltip>,
        );

        expect(described.getByRole('button').getAttribute('aria-describedby')).toBe(described.getByRole('tooltip').id);
        described.unmount();

        const onOpen = vi.fn();
        const silent = render(
            <Tooltip title="Remove the item" enterDelay={0} disableHoverListener={true} onOpen={onOpen}>
                {trigger}
            </Tooltip>,
        );

        fireEvent.mouseOver(silent.getByRole('button'));

        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(onOpen).not.toHaveBeenCalled();
    });

    it('closes on Escape', async () => {
        function Controlled(): React.JSX.Element {
            const [open, setOpen] = useState(true);

            return (
                <Tooltip title="Remove the item" open={open} onClose={(): void => setOpen(false)}>
                    {trigger}
                </Tooltip>
            );
        }

        const { queryByRole } = render(<Controlled />);

        expect(queryByRole('tooltip')).not.toBeNull();

        fireEvent.keyDown(document, { key: 'Escape' });

        await waitFor(() => expect(queryByRole('tooltip')).toBeNull());
    });

    it('labels the trigger with the open tooltip', () => {
        const { getByRole } = render(
            <Tooltip title="Remove the item" open={true}>
                {trigger}
            </Tooltip>,
        );

        expect(getByRole('button').getAttribute('aria-labelledby')).toBe(getByRole('tooltip').id);
    });

    describe('on a disabled button', () => {
        const WARNING = /disabled `button`/;

        const warningsOf = (element: React.ReactElement): unknown[] => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

            render(element);

            const warnings = warn.mock.calls.filter(([message]) => WARNING.test(String(message)));

            warn.mockRestore();

            return warnings;
        };

        const button = (
            <button type="button" disabled={true}>
                Publish
            </button>
        );

        it('warns that the tooltip cannot open', () => {
            expect(warningsOf(<Tooltip title="No permission">{button}</Tooltip>)).toHaveLength(1);
        });

        it('does not warn about the tooltips the components render themselves', () => {
            expect(
                warningsOf(<ScrollDismissTooltip title="No permission">{button}</ScrollDismissTooltip>),
            ).toHaveLength(0);
        });

        it.each([
            ['the button has a wrapper', { title: 'No permission', children: <span>{button}</span> }],
            ['there is no title', { title: '', children: button }],
            ['the application controls `open`', { title: 'No permission', open: false, children: button }],
        ])('does not warn when %s', (_, props) => {
            expect(warningsOf(<Tooltip {...props} />)).toHaveLength(0);
        });
    });
});
