import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import type { ChipProps } from '@mui/material';
import { ChipsGroup } from '../../../src/components/Molecules/ChipsGroup/ChipsGroup.js';
import { renderWithTheme } from '../../test-utils/theme.js';

// jsdom lays nothing out: every chip measures 0px, none fits, so all of them sit behind the counter.

function ClearableGroup({ onDeleteAll }: { onDeleteAll: () => void }): React.JSX.Element {
    const [chips, setChips] = useState<ChipProps[]>([{ label: 'News' }, { label: 'Sport' }]);

    return (
        <ChipsGroup
            chips={chips}
            onDeleteAll={(): void => {
                onDeleteAll();
                setChips([]);
            }}
        />
    );
}

/** Clears its chips on "clear" and can bring a new set back. */
function RefilledGroup(): React.JSX.Element {
    const [chips, setChips] = useState<ChipProps[]>([{ label: 'News' }, { label: 'Sport' }]);

    return (
        <>
            <ChipsGroup chips={chips} expandable={true} onDeleteAll={(): void => setChips([])} />
            <button type="button" onClick={(): void => setChips([{ label: 'Travel' }])}>
                Refill
            </button>
        </>
    );
}

describe('ChipsGroup rules', () => {
    it('names every chip by its place and state, the menu and the clear button after the root id', () => {
        renderWithTheme(
            <ChipsGroup
                dataTestIdSuffix="tags"
                chips={[{ label: 'News' }, { label: 'Sport' }]}
                onDeleteAll={vi.fn()}
            />,
        );

        expect(screen.getByTestId('ring-chipsgroup-tags-chip-0-fixed').textContent).toBe('News');
        expect(screen.getByTestId('ring-chipsgroup-tags-chip-1-fixed').textContent).toBe('Sport');
        expect(screen.getByTestId('ring-chipsgroup-tags-delete-all')).toBeDefined();

        fireEvent.click(screen.getByTestId('ring-chipsgroup-tags-show-more'));

        expect(screen.getByTestId('ring-chipsgroup-tags-show-more-menu')).toBeDefined();
    });

    it('keeps its class with the caller’s and lets the caller’s sx win', () => {
        renderWithTheme(<ChipsGroup className="tags" chips={[{ label: 'News' }]} sx={{ gap: '3px' }} />);
        const root = screen.getByTestId('ring-chipsgroup');

        expect(root.className).toContain('ring-chipsgroup');
        expect(root.className).toContain('tags');
        expect(getComputedStyle(root).gap).toBe('3px');
        expect(getComputedStyle(root).overflow).toBe('hidden');
    });

    it('leaves out chips without a label and keeps each chip’s own sx and onDelete', () => {
        const onDelete = vi.fn();

        renderWithTheme(
            <ChipsGroup
                chips={[{ label: '' }, { label: 'Sport', sx: { marginLeft: '3px' }, onDelete }, { label: undefined }]}
            />,
        );
        const chip = screen.getByTestId('ring-chipsgroup-chip-0-fixed');

        expect(screen.queryByTestId('ring-chipsgroup-chip-1-fixed')).toBeNull();
        expect(chip.textContent).toBe('Sport');
        expect(getComputedStyle(chip).marginLeft).toBe('3px');
        expect(getComputedStyle(chip).visibility).toBe('hidden');

        fireEvent.click(chip.querySelector('.MuiChip-deleteIcon') as Element);

        expect(onDelete).toHaveBeenCalledTimes(1);
    });

    it('lists the hidden chips in its menu, running a chip’s onClick and disabling a chip without one', () => {
        const onClick = vi.fn();

        renderWithTheme(<ChipsGroup chips={[{ label: 'News', onClick }, { label: 'Sport' }]} />);
        const counter = screen.getByTestId('ring-chipsgroup-show-more');

        expect(counter.getAttribute('aria-haspopup')).toBe('true');

        fireEvent.click(counter);
        const [news, sport] = screen.getAllByRole('menuitem');

        expect(news.textContent).toContain('News');
        expect(sport.getAttribute('aria-disabled')).toBe('true');

        fireEvent.click(news);

        expect(onClick).toHaveBeenCalledTimes(1);
    });

    it('names the chip that folds the group back with customLabels.showLess', () => {
        renderWithTheme(
            <ChipsGroup
                chips={[{ label: 'News' }]}
                expandable={true}
                collapsable={true}
                customLabels={{ showLess: 'Fewer' }}
            />,
        );

        fireEvent.click(screen.getByTestId('ring-chipsgroup-expandable'));

        expect(screen.getByText('Fewer')).toBeDefined();
    });

    it('does not offer to fold an expanded group back unless collapsable', () => {
        renderWithTheme(<ChipsGroup chips={[{ label: 'News' }]} expandable={true} />);

        fireEvent.click(screen.getByTestId('ring-chipsgroup-expandable'));

        expect(screen.queryByText('Show less')).toBeNull();
    });

    it('folds an expanded group back when it is cleared', () => {
        renderWithTheme(<RefilledGroup />);

        fireEvent.click(screen.getByTestId('ring-chipsgroup-expandable'));
        fireEvent.click(screen.getByTestId('ring-chipsgroup-delete-all'));
        fireEvent.click(screen.getByText('Refill'));

        expect(screen.getByTestId('ring-chipsgroup-expandable').textContent).toBe('+1');
    });

    it('offers to clear only with onDeleteAll and chips, under its own or the caller’s label', () => {
        const { rerender } = renderWithTheme(<ChipsGroup chips={[{ label: 'News' }]} />);

        expect(screen.queryByTestId('ring-chipsgroup-delete-all')).toBeNull();

        rerender(<ChipsGroup chips={[{ label: '' }]} onDeleteAll={vi.fn()} />);
        expect(screen.queryByTestId('ring-chipsgroup-delete-all')).toBeNull();

        rerender(<ChipsGroup chips={[{ label: 'News' }]} onDeleteAll={vi.fn()} />);
        expect(screen.getByTestId('ring-chipsgroup-delete-all').textContent).toBe('Clear');

        rerender(
            <ChipsGroup chips={[{ label: 'News' }]} onDeleteAll={vi.fn()} customLabels={{ deleteAll: 'Remove' }} />,
        );
        expect(screen.getByTestId('ring-chipsgroup-delete-all').textContent).toBe('Remove');
    });

    it('calls onDeleteAll and empties the group when the application clears its chips', () => {
        const onDeleteAll = vi.fn();

        renderWithTheme(<ClearableGroup onDeleteAll={onDeleteAll} />);
        fireEvent.click(screen.getByTestId('ring-chipsgroup-delete-all'));

        expect(onDeleteAll).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('ring-chipsgroup').querySelector('.MuiChip-root')).toBeNull();
        expect(screen.queryByTestId('ring-chipsgroup-delete-all')).toBeNull();
    });
});
