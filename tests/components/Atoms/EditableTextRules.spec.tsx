import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EditableText } from '../../../src/components/Atoms/EditableText/EditableText.js';
import { renderWithTheme } from '../../test-utils/theme.js';

type Submit = (value: string) => Promise<boolean>;

/** A submission the test settles itself. */
function pendingSubmit(): { onSubmit: ReturnType<typeof vi.fn<Submit>>; settle: (result: boolean) => Promise<void> } {
    let resolve: (result: boolean) => void = () => undefined;
    const onSubmit = vi.fn<Submit>(
        () =>
            new Promise<boolean>((done) => {
                resolve = done;
            }),
    );

    return {
        onSubmit,
        settle: async (result): Promise<void> => {
            await act(async () => {
                resolve(result);
                await Promise.resolve();
            });
        },
    };
}

const openField = (view: ReturnType<typeof render>): HTMLInputElement => {
    fireEvent.click(view.getByRole('button', { name: 'Edit' }));

    return view.getByRole('textbox') as HTMLInputElement;
};

const type = (input: HTMLElement, value: string): void => {
    fireEvent.change(input, { target: { value } });
};

const press = async (input: HTMLElement, key: string): Promise<void> => {
    await act(async () => {
        fireEvent.keyDown(input, { key });
        await Promise.resolve();
    });
};

describe('EditableText rules', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('shows the saved text after Enter and does not save it a second time', async () => {
        const onSubmit = vi.fn<Submit>().mockResolvedValue(true);
        const view = render(<EditableText text="Old" onSubmit={onSubmit} />);

        type(openField(view), 'New');
        await press(view.getByRole('textbox'), 'Enter');

        expect(view.queryByRole('textbox')).toBeNull();
        expect(view.getByTestId('ring-editabletext-text').textContent).toBe('New');

        await press(openField(view), 'Enter');

        expect(view.queryByRole('textbox')).toBeNull();
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('leaves the field without saving when Enter is pressed on unchanged text', async () => {
        const onSubmit = vi.fn<Submit>().mockResolvedValue(true);
        const view = render(<EditableText text="Old" onSubmit={onSubmit} />);

        await press(openField(view), 'Enter');

        expect(view.queryByRole('textbox')).toBeNull();
        expect(view.getByTestId('ring-editabletext-text').textContent).toBe('Old');
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it.each([
        { outcome: 'resolves to false', result: (): Promise<boolean> => Promise.resolve(false) },
        { outcome: 'rejects', result: (): Promise<boolean> => Promise.reject(new Error('offline')) },
    ])('keeps the field open with the previous text when the save $outcome', async ({ result }) => {
        const report = vi.spyOn(console, 'error').mockImplementation(() => undefined);
        const onSubmit = vi.fn<Submit>(result);
        const view = render(<EditableText text="Old" onSubmit={onSubmit} />);

        type(openField(view), 'New');
        await press(view.getByRole('textbox'), 'Enter');

        expect(onSubmit).toHaveBeenCalledWith('New');
        expect((view.getByRole('textbox') as HTMLInputElement).value).toBe('Old');
        expect(report).toHaveBeenCalledTimes(1);

        // The field takes typing again once the failed save is over.
        type(view.getByRole('textbox'), 'Again');

        expect((view.getByRole('textbox') as HTMLInputElement).value).toBe('Again');
    });

    it('ignores typing while a save is pending', async () => {
        const { onSubmit, settle } = pendingSubmit();
        const view = render(<EditableText text="Old" onSubmit={onSubmit} />);

        type(openField(view), 'New');
        await press(view.getByRole('textbox'), 'Enter');
        type(view.getByRole('textbox'), 'Newer');

        expect((view.getByRole('textbox') as HTMLInputElement).value).toBe('New');

        await settle(true);

        expect(view.getByTestId('ring-editabletext-text').textContent).toBe('New');
    });

    it('does not save twice or reopen the field while a save is pending, and reopens it afterwards', async () => {
        const { onSubmit, settle } = pendingSubmit();
        const view = render(<EditableText text="Old" onSubmit={onSubmit} />);

        type(openField(view), 'New');
        await press(view.getByRole('textbox'), 'Enter');
        // A second Enter while the save is pending closes the field; the save goes on.
        await press(view.getByRole('textbox'), 'Enter');
        fireEvent.click(view.getByRole('button', { name: 'Edit' }));

        expect(view.queryByRole('textbox')).toBeNull();
        expect(onSubmit).toHaveBeenCalledTimes(1);

        await settle(true);

        expect(openField(view).value).toBe('New');
    });

    it('keeps the field open when a key other than Enter or Escape is pressed', async () => {
        const view = render(<EditableText text="Old" onSubmit={vi.fn<Submit>().mockResolvedValue(true)} />);

        type(openField(view), 'New');
        await press(view.getByRole('textbox'), 'a');

        expect((view.getByRole('textbox') as HTMLInputElement).value).toBe('New');
    });

    it('saves the change on a click outside the field', async () => {
        vi.useFakeTimers();

        try {
            const onSubmit = vi.fn<Submit>().mockResolvedValue(true);
            const view = render(<EditableText text="Old" onSubmit={onSubmit} />);

            type(openField(view), 'New');
            // The click-away listener starts listening one tick after the field mounts.
            await act(async () => {
                await vi.advanceTimersByTimeAsync(1);
            });
            await act(async () => {
                fireEvent.click(document.body);
                await vi.advanceTimersByTimeAsync(1);
            });

            expect(onSubmit).toHaveBeenCalledWith('New');
            expect(view.getByTestId('ring-editabletext-text').textContent).toBe('New');
        } finally {
            vi.useRealTimers();
        }
    });

    it('puts focus in the field when it opens', () => {
        const view = render(<EditableText text="Old" onSubmit={vi.fn<Submit>().mockResolvedValue(true)} />);

        const input = openField(view);

        expect(document.activeElement).toBe(input);
    });

    it('shows the placeholder in the secondary colour only when the text is empty', () => {
        const save = vi.fn<Submit>().mockResolvedValue(true);
        const colourOf = (suffix: string, element: React.JSX.Element): string =>
            getComputedStyle(renderWithTheme(element).getByTestId(`ring-editabletext-${suffix}-text`)).color;

        const text = colourOf('a', <EditableText dataTestIdSuffix="a" text="Old" placeholder="Add" onSubmit={save} />);
        const placeholder = colourOf(
            'b',
            <EditableText dataTestIdSuffix="b" text="" placeholder="Add" onSubmit={save} />,
        );
        const empty = colourOf('c', <EditableText dataTestIdSuffix="c" text="" onSubmit={save} />);

        expect(placeholder).not.toBe(text);
        expect(empty).toBe(text);
    });

    it('removes every key listener it added to the document when it unmounts', async () => {
        const added: unknown[][] = [];
        const add = document.addEventListener.bind(document);
        const remove = document.removeEventListener.bind(document);

        vi.spyOn(document, 'addEventListener').mockImplementation((...args: Parameters<typeof add>) => {
            if (args[0] === 'keydown') {
                added.push(args);
            }

            add(...args);
        });
        vi.spyOn(document, 'removeEventListener').mockImplementation((...args: Parameters<typeof remove>) => {
            const index = added.findIndex((entry) => entry.every((value, at) => value === args[at]));

            if (index !== -1) {
                added.splice(index, 1);
            }

            remove(...args);
        });

        const view = render(<EditableText text="Old" onSubmit={vi.fn<Submit>().mockResolvedValue(true)} />);

        type(openField(view), 'New');
        await press(view.getByRole('textbox'), 'Escape');

        expect(added).toHaveLength(2);

        view.unmount();

        expect(added).toEqual([]);
    });

    it('listens for Enter and Escape before a handler inside the field can stop them', async () => {
        const onSubmit = vi.fn<Submit>().mockResolvedValue(true);
        const view = render(
            <EditableText
                text="Old"
                onSubmit={onSubmit}
                slotProps={{ textField: { onKeyDown: (event): void => event.stopPropagation() } }}
            />,
        );

        type(openField(view), 'New');
        await press(view.getByRole('textbox'), 'Enter');

        expect(onSubmit).toHaveBeenCalledWith('New');

        type(openField(view), 'Newer');
        await press(view.getByRole('textbox'), 'Escape');

        expect(view.getByTestId('ring-editabletext-text').textContent).toBe('New');
    });

    it('puts the class name and sx on the root in both modes, and sx of the slots on top of its own styles', () => {
        const view = renderWithTheme(
            <EditableText
                text="Old"
                className="mine"
                sx={[{ marginTop: '3px' }, { marginLeft: '5px' }]}
                onSubmit={vi.fn<Submit>().mockResolvedValue(true)}
                slotProps={{
                    typography: { sx: { fontSize: '30px' } },
                    textField: { sx: [{ width: '70%' }] },
                }}
            />,
        );
        const root = (): HTMLElement => view.getByTestId('ring-editabletext');

        expect(root().className).toContain('ring-editabletext mine');
        expect(getComputedStyle(root()).marginTop).toBe('3px');
        expect(getComputedStyle(root()).marginLeft).toBe('5px');
        expect(getComputedStyle(view.getByTestId('ring-editabletext-text')).fontSize).toBe('30px');

        const input = openField(view);

        expect(root().className).toContain('ring-editabletext mine');
        expect(getComputedStyle(root()).marginTop).toBe('3px');
        expect(getComputedStyle(input.closest('.MuiTextField-root') as HTMLElement).width).toBe('70%');
    });
});
