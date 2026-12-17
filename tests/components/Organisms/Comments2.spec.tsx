import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { QueryClient, QueryClientProvider, useMutation } from '@tanstack/react-query';
import { createTheme, ThemeProvider, type Theme } from '@mui/material/styles';
import type { RingCommentsOwnerState } from '@ringpublishing/mui-theme';
import { act, fireEvent, render, screen, waitFor, within } from '../../test-utils/customRenderer.js';
import {
    Comments2,
    type Comments2CommentProps,
    type Comments2Labels,
    type ControlledComments2Props,
    type Comments2OnAddType,
    type Comments2OnDeleteType,
    type Comments2OnUpdateType,
} from '../../../src/index.js';

const ANNA: Comments2CommentProps = {
    id: 1,
    text: 'Intro needs more context.',
    creationTime: '26-10-2026, 15:45',
    author: 'Anna Nowak',
    authorColorKey: 'user-anna',
    isOwner: true,
};
const JAN: Comments2CommentProps = {
    id: 2,
    text: 'Check the numbers.',
    creationTime: '26-10-2026, 16:00',
    author: 'Jan Kowalski',
    isOwner: false,
};
const EWA: Comments2CommentProps = {
    id: 3,
    text: 'Fixed the typos.',
    creationTime: '26-10-2026, 16:30',
    author: 'Ewa Lis',
    isOwner: true,
    isModified: true,
};
const RESOLVED: Comments2CommentProps = {
    id: 4,
    text: 'Add a photo.',
    creationTime: '25-10-2026, 10:00',
    author: 'Piotr Wiśniewski',
    isOwner: false,
    isResolved: true,
    resolvedBy: 'Anna Nowak',
    resolvedTime: '26-10-2026',
};

// The keys every release required; the rest of `Comments2Labels` is optional.
const REQUIRED_LABELS: Comments2Labels = {
    placeholder: 'Type here',
    editing: 'Editing',
    modified: 'changed',
    cancel: 'Discard',
    add: 'Post',
    update: 'Save',
};

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

interface App {
    /** Changes the props the way an application does, in the update it is called in. */
    update: (change: Partial<ControlledComments2Props>) => void;
    changeComment: (id: Comments2CommentProps['id'], data: Partial<Comments2CommentProps>) => void;
    removeComment: (id: Comments2CommentProps['id']) => void;
}

/**
 * Renders `Comments2` with `comments` held in the state of an application. Its methods change that state; a callback
 * that calls one changes it in the same update as the click, as an application does.
 */
function renderApp(initialProps: ControlledComments2Props): App {
    let setProps: React.Dispatch<React.SetStateAction<ControlledComments2Props>> = () => undefined;

    function TestApp(): React.JSX.Element {
        const [props, setState] = useState(initialProps);

        setProps = setState;

        return <Comments2 {...props} />;
    }

    render(<TestApp />);

    return {
        update: (change): void => setProps((previous) => ({ ...previous, ...change })),
        changeComment: (id, data): void =>
            setProps((previous) => ({
                ...previous,
                comments: previous.comments.map((comment) => (comment.id === id ? { ...comment, ...data } : comment)),
            })),
        removeComment: (id): void =>
            setProps((previous) => ({
                ...previous,
                comments: previous.comments.filter((comment) => comment.id !== id),
            })),
    };
}

/** Lets the timers set so far run: a submit that changed no prop settles after one. */
async function flushTimers(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => {
            setTimeout(resolve);
        });
    });
}

/** Renders `Comments2` whose progress and errors come from TanStack Query mutations; returns how to end the last save. */
function renderMutationApp(): { fail: () => Promise<void>; succeed: () => Promise<void> } {
    let request = deferred();

    function save(): Promise<void> {
        request = deferred();

        return request.promise;
    }

    function MutationApp(): React.JSX.Element {
        const add = useMutation({ mutationFn: save });
        const update = useMutation({ mutationFn: save });

        return (
            <Comments2
                comments={[{ ...ANNA, isPending: update.isPending, errorMessage: update.error?.message }]}
                isAdding={add.isPending}
                addErrorMessage={add.error?.message}
                onAdd={(): void => add.mutate()}
                onUpdate={(): void => update.mutate()}
            />
        );
    }

    render(
        <QueryClientProvider client={new QueryClient()}>
            <MutationApp />
        </QueryClientProvider>,
    );

    return {
        fail: async (): Promise<void> => {
            request.reject(new Error('Server is down'));
            await screen.findByText('Server is down');
        },
        succeed: async (): Promise<void> => {
            request.resolve();
            await flushTimers();
            await flushTimers();
        },
    };
}

function fulfil(): Promise<void> {
    return Promise.resolve();
}

/** `palette.error.main` of the light theme the tests render with. */
const ERROR_MAIN = 'rgb(225, 29, 72)';

function card(id: Comments2CommentProps['id']): HTMLElement {
    return screen.getByTestId(`ring-comments-item-${id}`);
}

function queryCard(id: Comments2CommentProps['id']): HTMLElement | null {
    return screen.queryByTestId(`ring-comments-item-${id}`);
}

function menuButton(id: Comments2CommentProps['id']): HTMLElement {
    return within(card(id)).getByRole('button', { name: 'More actions' });
}

function openMenu(id: Comments2CommentProps['id']): void {
    fireEvent.click(menuButton(id));
}

function isDisabled(element: HTMLElement): boolean {
    return (element as HTMLButtonElement).disabled;
}

/** The lucide glyph on the plate of the empty state, such as `lucide-message-square`. */
function emptyStateGlyph(): string | undefined {
    const svg = screen.getByTestId('ring-comments-empty-icon').querySelector('svg');

    return Array.from(svg?.classList ?? []).find((name) => name.startsWith('lucide-'));
}

function openComposer(text: string): HTMLTextAreaElement {
    const field = screen.getByRole('textbox', { name: 'Comment' }) as HTMLTextAreaElement;

    fireEvent.focus(field);
    fireEvent.change(field, { target: { value: text } });

    return field;
}

function startEditing(id: Comments2CommentProps['id'], text: string): HTMLTextAreaElement {
    openMenu(id);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

    const field = screen.getByRole('textbox', { name: 'Edit comment' }) as HTMLTextAreaElement;

    fireEvent.change(field, { target: { value: text } });

    return field;
}

function deferred(): { promise: Promise<void>; resolve: () => void; reject: (reason?: unknown) => void } {
    let resolve: () => void = () => undefined;
    let reject: (reason?: unknown) => void = () => undefined;
    const promise = new Promise<void>((onResolve, onReject) => {
        resolve = onResolve;
        reject = onReject;
    });

    return { promise, resolve, reject };
}

function mockReducedMotion(): () => void {
    const matchMedia = window.matchMedia;

    window.matchMedia = vi.fn((query: string) => ({
        matches: query === REDUCED_MOTION,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));

    return (): void => {
        window.matchMedia = matchMedia;
    };
}

/** A field of the application outside `Comments2`, with the focus in it. */
function focusFieldOutside(): HTMLInputElement {
    const field = document.createElement('input');

    document.body.append(field);
    onTestFinished(() => field.remove());
    act(() => field.focus());

    return field;
}

async function advance(ms: number): Promise<void> {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
}

describe('Comments2', () => {
    describe('with initialComments and callbacks that receive an api', () => {
        it('renders initialComments with the required labels', () => {
            render(<Comments2 labels={REQUIRED_LABELS} initialComments={[ANNA, EWA]} onAdd={vi.fn()} />);

            expect(screen.getByPlaceholderText('Type here')).toBeTruthy();
            expect(screen.getByText(ANNA.text)).toBeTruthy();
            expect(screen.getByText('26-10-2026, 16:30 · changed')).toBeTruthy();
        });

        it('adds the comment passed to addComment at the top of the list', async () => {
            const onAdd = vi.fn<Comments2OnAddType>((text, { addComment }) => {
                addComment({ ...JAN, id: 9, text });

                return Promise.resolve();
            });

            render(<Comments2 labels={REQUIRED_LABELS} initialComments={[ANNA]} onAdd={onAdd} />);
            openComposer('A new one');
            fireEvent.click(screen.getByRole('button', { name: 'Post' }));

            await waitFor(() => expect(queryCard(9)).not.toBeNull());
            expect(onAdd).toHaveBeenCalledWith(
                'A new one',
                expect.objectContaining({ setError: expect.any(Function) }),
            );
            expect(screen.getAllByRole('article')[0]).toBe(card(9));
            expect(screen.queryByRole('button', { name: 'Post' })).toBeNull();
        });

        it('keeps the composer read-only while the promise is pending, and shows addError after it rejects', async () => {
            const request = deferred();

            render(<Comments2 onAdd={(): Promise<void> => request.promise} />);
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));

            expect(field.readOnly).toBe(true);
            expect(isDisabled(screen.getByRole('button', { name: 'Cancel' }))).toBe(true);

            await act(() => {
                request.reject(new Error('offline'));

                return request.promise.catch(() => undefined);
            });

            expect(screen.getByText('Cannot add the comment.')).toBeTruthy();
            expect(field.readOnly).toBe(false);
            expect(field.value).toBe('Hello');
            expect(document.activeElement).toBe(field);
        });

        it('shows the message passed to setError and enables the controls again', async () => {
            const onAdd = vi.fn<Comments2OnAddType>((text, { setError }) => {
                setError('Server is down');

                return Promise.resolve();
            });

            render(<Comments2 labels={REQUIRED_LABELS} onAdd={onAdd} />);
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Post' }));

            await waitFor(() => expect(screen.getByText('Server is down')).toBeTruthy());
            expect(isDisabled(screen.getByRole('button', { name: 'Post' }))).toBe(false);
            expect(isDisabled(screen.getByRole('button', { name: 'Discard' }))).toBe(false);
            expect(field.value).toBe('Hello');
        });

        it('closes the composer when the promise fulfils without an api call', async () => {
            render(<Comments2 initialComments={[ANNA]} onAdd={fulfil} />);
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));

            await waitFor(() => expect(screen.queryByRole('button', { name: 'Add' })).toBeNull());
            expect(field.value).toBe('');
            expect(screen.getAllByRole('article')).toEqual([card(1)]);
        });

        it('adds a comment passed to api.addComment after the promise fulfilled', async () => {
            let addLater: () => void = () => undefined;

            const onAdd: Comments2OnAddType = (text, { addComment }) => {
                addLater = (): void => addComment({ ...JAN, id: 9, text });

                return Promise.resolve();
            };

            render(<Comments2 initialComments={[ANNA]} onAdd={onAdd} />);
            openComposer('Saved later');
            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            await waitFor(() => expect(screen.queryByRole('button', { name: 'Add' })).toBeNull());

            act(() => addLater());

            expect(screen.getAllByRole('article')).toEqual([card(9), card(1)]);
            expect(within(card(9)).getByText('Saved later')).toBeTruthy();
        });

        it('keeps the next comment being added when api.addComment of an earlier one comes after its promise', async () => {
            let addFirstLater: () => void = () => undefined;
            const second = deferred();
            const onAdd = vi
                .fn<Comments2OnAddType>()
                .mockImplementationOnce((text, { addComment }) => {
                    addFirstLater = (): void => addComment({ ...JAN, id: 9, text });

                    return Promise.resolve();
                })
                .mockImplementationOnce(() => second.promise);

            render(<Comments2 initialComments={[ANNA]} onAdd={onAdd} />);
            openComposer('First');
            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            await waitFor(() => expect(screen.queryByRole('button', { name: 'Add' })).toBeNull());

            const field = openComposer('Second');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            act(() => addFirstLater());

            expect(within(card(9)).getByText('First')).toBeTruthy();
            expect(field.readOnly).toBe(true);
            expect(field.value).toBe('Second');

            await act(() => {
                second.resolve();

                return second.promise;
            });

            expect(field.value).toBe('');
        });

        it('keeps the next edit of a comment pending when api.updateComment of an earlier one comes after its promise', async () => {
            let updateFirstLater: () => void = () => undefined;
            const second = deferred();
            const onUpdate = vi
                .fn<Comments2OnUpdateType>()
                .mockImplementationOnce((id, text, { updateComment }) => {
                    updateFirstLater = (): void => updateComment({ creationTime: 'just now' });

                    return Promise.resolve();
                })
                .mockImplementationOnce(() => second.promise);

            render(<Comments2 initialComments={[ANNA]} onUpdate={onUpdate} />);
            startEditing(1, 'First edit');
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Edit comment' })).toBeNull());

            startEditing(1, 'Second edit');
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            act(() => updateFirstLater());

            const field = screen.getByRole('textbox', { name: 'Edit comment' }) as HTMLTextAreaElement;

            expect(field.readOnly).toBe(true);
            expect(field.value).toBe('Second edit');

            await act(() => {
                second.resolve();

                return second.promise;
            });

            expect(screen.queryByRole('textbox', { name: 'Edit comment' })).toBeNull();
            expect(within(card(1)).getByText('Second edit')).toBeTruthy();
        });

        it('takes the error of the composer away on Cancel', async () => {
            render(<Comments2 onAdd={(): Promise<void> => Promise.reject(new Error('offline'))} />);
            openComposer('Hello');
            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            await waitFor(() => expect(screen.getByText('Cannot add the comment.')).toBeTruthy());

            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

            expect(screen.queryByText('Cannot add the comment.')).toBeNull();
        });

        it('keeps the newer text when api.updateComment of an earlier edit comes after its promise', async () => {
            let updateFirstLater: () => void = () => undefined;
            const onUpdate = vi
                .fn<Comments2OnUpdateType>()
                .mockImplementationOnce((id, text, { updateComment }) => {
                    updateFirstLater = (): void => updateComment({ creationTime: 'just now' });

                    return Promise.resolve();
                })
                .mockImplementationOnce(fulfil);

            render(<Comments2 initialComments={[ANNA]} onUpdate={onUpdate} />);

            for (const text of ['First edit', 'Second edit']) {
                startEditing(1, text);
                fireEvent.click(screen.getByRole('button', { name: 'Update' }));
                await waitFor(() => expect(screen.queryByRole('textbox', { name: 'Edit comment' })).toBeNull());
            }

            act(() => updateFirstLater());

            expect(within(card(1)).getByText('Second edit')).toBeTruthy();
            expect(within(card(1)).getByText(/just now/)).toBeTruthy();
        });

        it('merges the data passed to updateComment into the comment', async () => {
            const onUpdate = vi.fn<Comments2OnUpdateType>((id, text, { updateComment }) => {
                updateComment({ text: `${text}!`, creationTime: 'just now' });

                return Promise.resolve();
            });

            render(<Comments2 labels={REQUIRED_LABELS} initialComments={[ANNA]} onUpdate={onUpdate} />);
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
            fireEvent.change(screen.getByRole('textbox', { name: 'Editing' }), { target: { value: 'Rewritten' } });
            fireEvent.click(screen.getByRole('button', { name: 'Save' }));

            await waitFor(() => expect(screen.getByText('Rewritten!')).toBeTruthy());
            expect(onUpdate).toHaveBeenCalledWith(1, 'Rewritten', expect.anything());
            expect(screen.getByText('just now · changed')).toBeTruthy();
        });

        it('saves the new text and marks the comment edited when the promise fulfils without an api call', async () => {
            const request = deferred();

            render(<Comments2 initialComments={[ANNA]} onUpdate={(): Promise<void> => request.promise} />);
            const field = startEditing(1, 'Intro is fine now.');

            fireEvent.click(screen.getByRole('button', { name: 'Update' }));

            expect(field.readOnly).toBe(true);
            expect(card(1).getAttribute('aria-busy')).toBe('true');

            await act(() => {
                request.resolve();

                return request.promise;
            });

            expect(screen.queryByRole('textbox', { name: 'Edit comment' })).toBeNull();
            expect(within(card(1)).getByText('Intro is fine now.')).toBeTruthy();
            expect(within(card(1)).getByText('26-10-2026, 15:45 · edited')).toBeTruthy();
            expect(card(1).getAttribute('aria-busy')).toBeNull();
        });

        it('keeps the edit field open with updateError when the promise rejects, and drops it on Cancel', async () => {
            render(
                <Comments2
                    initialComments={[ANNA]}
                    onUpdate={(): Promise<void> => Promise.reject(new Error('offline'))}
                />,
            );
            startEditing(1, 'New');
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));

            await waitFor(() => expect(screen.getByText('Cannot update the comment.')).toBeTruthy());
            expect(screen.getByRole('textbox', { name: 'Edit comment' })).toBeTruthy();

            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

            expect(screen.queryByText('Cannot update the comment.')).toBeNull();
            expect(within(card(1)).getByText(ANNA.text)).toBeTruthy();
        });

        it('removes the comment when deleteComment is called', async () => {
            const onDelete = vi.fn<Comments2OnDeleteType>((id, { deleteComment }) => {
                deleteComment();

                return Promise.resolve();
            });

            render(<Comments2 labels={REQUIRED_LABELS} initialComments={[ANNA, JAN]} onDelete={onDelete} />);
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
            fireEvent.click(screen.getByTestId('ring-comments-delete-dialog-confirm'));

            await waitFor(() => expect(queryCard(1)).toBeNull());
            expect(onDelete).toHaveBeenCalledWith(1, expect.objectContaining({ setError: expect.any(Function) }));
            expect(queryCard(2)).not.toBeNull();
        });

        it('shows the comment pending until the deletion settles, then deleteError on the comment', async () => {
            const request = deferred();

            render(<Comments2 initialComments={[ANNA]} onDelete={(): Promise<void> => request.promise} />);
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
            fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
            expect(card(1).getAttribute('aria-busy')).toBe('true');
            expect(menuButton(1).getAttribute('aria-disabled')).toBe('true');

            await act(() => {
                request.reject(new Error('forbidden'));

                return request.promise.catch(() => undefined);
            });

            expect(within(card(1)).getByRole('alert').textContent).toBe('Cannot delete the comment.');
            expect(menuButton(1).getAttribute('aria-disabled')).toBeNull();
        });

        it('removes the comment when the deletion fulfils without an api call', async () => {
            render(<Comments2 initialComments={[ANNA, JAN]} onDelete={fulfil} />);
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
            fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

            await waitFor(() => expect(queryCard(1)).toBeNull());
            await waitFor(() => expect(document.activeElement).toBe(card(2)));
        });
    });

    describe('labels', () => {
        it('falls back to English texts without labels', () => {
            render(
                <Comments2
                    comments={[ANNA, EWA]}
                    onAdd={vi.fn()}
                    onUpdate={vi.fn()}
                    onResolve={vi.fn()}
                    onReopen={vi.fn()}
                />,
            );

            expect(screen.getByRole('textbox', { name: 'Comment' }).getAttribute('placeholder')).toBe(
                'Write a comment',
            );
            expect(screen.getByText('26-10-2026, 16:30 · edited')).toBeTruthy();
            expect(within(card(1)).getByRole('button', { name: 'Resolve' })).toBeTruthy();
            expect(within(card(1)).getByRole('button', { name: 'More actions' })).toBeTruthy();
        });

        it('takes each label given and keeps the default of the others', () => {
            render(
                <Comments2
                    comments={[ANNA, RESOLVED]}
                    labels={{ resolve: 'Rozwiąż', resolvedSection: 'Rozwiązane: {count}' }}
                    onResolve={vi.fn()}
                />,
            );

            expect(within(card(1)).getByRole('button', { name: 'Rozwiąż' })).toBeTruthy();
            expect(screen.getByRole('button', { name: 'Rozwiązane: 1' })).toBeTruthy();
        });

        it('names the menu button with ariaLabels.moreActions, and with the default when it is blank', () => {
            const { rerender } = render(
                <Comments2 comments={[ANNA]} ariaLabels={{ moreActions: 'Więcej' }} onDelete={vi.fn()} />,
            );

            expect(within(card(1)).getByRole('button', { name: 'Więcej' })).toBeTruthy();

            rerender(<Comments2 comments={[ANNA]} ariaLabels={{ moreActions: ' ' }} onDelete={vi.fn()} />);

            expect(within(card(1)).getByRole('button', { name: 'More actions' })).toBeTruthy();
        });
    });

    describe('composer', () => {
        it('opens into a card with Cancel and Add when focused', () => {
            render(<Comments2 comments={[]} onAdd={vi.fn()} />);
            const field = screen.getByRole('textbox', { name: 'Comment' });

            expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();

            fireEvent.focus(field);

            expect(screen.getByRole('button', { name: 'Cancel' })).toBeTruthy();
            expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
        });

        it('enables Add once the text without spaces at the ends reaches minLength', () => {
            render(<Comments2 comments={[]} minLength={3} onAdd={vi.fn()} />);

            openComposer('  ab  ');

            expect(isDisabled(screen.getByRole('button', { name: 'Add' }))).toBe(true);

            fireEvent.change(screen.getByRole('textbox', { name: 'Comment' }), { target: { value: '  abc ' } });

            expect(isDisabled(screen.getByRole('button', { name: 'Add' }))).toBe(false);
        });

        it('calls onAdd with the text without spaces at the ends and closes when isAdding does not follow', async () => {
            const onAdd = vi.fn();

            render(<Comments2 comments={[]} onAdd={onAdd} />);
            const field = openComposer('  Looks good \n');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            await flushTimers();

            expect(onAdd).toHaveBeenCalledWith('Looks good');
            expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
            expect(field.value).toBe('');
            expect(document.activeElement).toBe(field);
        });

        it('stays open with the text when a TanStack Query mutation reports the request and then fails', async () => {
            const app = renderMutationApp();
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            await flushTimers();

            expect(field.value).toBe('Hello');
            expect(field.readOnly).toBe(true);

            await app.fail();

            expect(field.value).toBe('Hello');
            expect(isDisabled(screen.getByRole('button', { name: 'Add' }))).toBe(false);

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            await flushTimers();
            expect(field.value).toBe('Hello');

            await app.succeed();

            expect(field.value).toBe('');
        });

        it('stays empty when an error comes after isAdding has ended without one', () => {
            const app = renderApp({ comments: [], onAdd: () => app.update({ isAdding: true }) });
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            act(() => app.update({ isAdding: false }));
            act(() => app.update({ addErrorMessage: 'Comments are closed' }));

            expect(field.value).toBe('');
        });

        it('opens again with the text when addErrorMessage comes after it has closed', async () => {
            const app = renderApp({ comments: [], onAdd: vi.fn() });
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            await flushTimers();
            expect(field.value).toBe('');

            act(() => app.update({ addErrorMessage: 'Server is down' }));

            expect(field.value).toBe('Hello');
            expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();

            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
            expect(screen.queryByText('Server is down')).toBeNull();

            act(() => app.update({ addErrorMessage: undefined }));
            act(() => app.update({ addErrorMessage: 'Comments are closed' }));

            expect(field.value).toBe('');
        });

        it('keeps the next text when the error of the last Add comes while it is typed', async () => {
            const app = renderApp({ comments: [], onAdd: vi.fn() });

            openComposer('Hello');
            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            await flushTimers();
            const field = openComposer('Next');

            act(() => app.update({ addErrorMessage: 'Server is down' }));

            expect(field.value).toBe('Next');
        });

        it('waits while isAdding, then closes and empties the field', () => {
            const app = renderApp({ comments: [], onAdd: () => app.update({ isAdding: true }) });
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));

            expect(field.readOnly).toBe(true);
            expect(isDisabled(screen.getByRole('button', { name: 'Add' }))).toBe(true);
            expect(isDisabled(screen.getByRole('button', { name: 'Cancel' }))).toBe(true);

            act(() => app.update({ isAdding: false, comments: [{ ...ANNA, text: 'Hello' }] }));

            expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
            expect(field.value).toBe('');
            expect(field.readOnly).toBe(false);
        });

        it('keeps the text and shows addErrorMessage when isAdding ends with it', () => {
            const app = renderApp({ comments: [], onAdd: () => app.update({ isAdding: true }) });
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            act(() => app.update({ isAdding: false, addErrorMessage: 'Server is down' }));

            expect(screen.getByText('Server is down')).toBeTruthy();
            expect(field.value).toBe('Hello');
            expect(isDisabled(screen.getByRole('button', { name: 'Add' }))).toBe(false);
            expect(document.activeElement).toBe(field);
        });

        it.each([
            ['is added', undefined],
            ['cannot be added', 'Server is down'],
        ])('leaves the focus in the field the user moved to when the comment %s', (outcome, addErrorMessage) => {
            const app = renderApp({ comments: [], onAdd: () => app.update({ isAdding: true }) });

            openComposer('Hello');
            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            const outside = focusFieldOutside();

            act(() => app.update({ isAdding: false, addErrorMessage }));

            expect(document.activeElement).toBe(outside);
        });

        it('gives the focus back to the field without scrolling to it', async () => {
            render(<Comments2 comments={[]} onAdd={vi.fn()} />);
            const field = openComposer('Hello');
            const focus = vi.spyOn(field, 'focus');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            await flushTimers();

            expect(focus).toHaveBeenCalledWith({ preventScroll: true });
        });

        it('stays open while the mouse is pressed outside it, so the cards do not move under the click', async () => {
            render(<Comments2 comments={[ANNA]} onAdd={vi.fn()} />);
            const field = screen.getByRole('textbox', { name: 'Comment' });

            act(() => field.focus());
            fireEvent.mouseDown(card(1));
            act(() => field.blur());

            expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();

            fireEvent.mouseUp(card(1));

            await waitFor(() => expect(screen.queryByRole('button', { name: 'Add' })).toBeNull());
        });

        it('keeps a text typed after a press outside whose release the page never got', async () => {
            render(<Comments2 comments={[ANNA]} onAdd={vi.fn()} />);
            const field = screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Comment' });

            // A system menu or a native list that opens on the press takes the release.
            act(() => field.focus());
            fireEvent.mouseDown(card(1));
            act(() => field.blur());

            act(() => field.focus());
            fireEvent.change(field, { target: { value: 'Hello' } });

            fireEvent.mouseDown(card(1));
            act(() => field.blur());
            fireEvent.mouseUp(card(1));
            await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

            expect(field.value).toBe('Hello');
        });

        it('keeps the text when addErrorMessage comes in the same update as the click', () => {
            const app = renderApp({ comments: [], onAdd: () => app.update({ addErrorMessage: 'Too short' }) });
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));

            expect(screen.getByText('Too short')).toBeTruthy();
            expect(field.value).toBe('Hello');
        });

        it('drops the error of a failed Add on Cancel, until the next Add fails', () => {
            const app = renderApp({
                comments: [],
                addErrorMessage: undefined,
                onAdd: () => app.update({ addErrorMessage: 'Server is down' }),
            });
            const field = openComposer('Hello');

            fireEvent.click(screen.getByRole('button', { name: 'Add' }));
            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

            expect(screen.queryByText('Server is down')).toBeNull();
            expect(field.getAttribute('aria-invalid')).toBe('false');

            openComposer('Hello again');
            fireEvent.click(screen.getByRole('button', { name: 'Add' }));

            expect(screen.getByText('Server is down')).toBeTruthy();
            expect(field.value).toBe('Hello again');
        });

        it('keeps an error the application set without an Add on Cancel', () => {
            render(<Comments2 comments={[]} addErrorMessage="Comments are closed" onAdd={vi.fn()} />);

            openComposer('Hello');
            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

            expect(screen.getByText('Comments are closed')).toBeTruthy();
        });

        it('shows addErrorMessage whenever it is set', () => {
            render(<Comments2 comments={[]} addErrorMessage="Comments are closed" onAdd={vi.fn()} />);

            expect(screen.getByText('Comments are closed')).toBeTruthy();
        });

        it('closes on Cancel and on leaving it empty, but stays open with text', () => {
            render(<Comments2 comments={[]} onAdd={vi.fn()} />);
            const field = openComposer('Draft');

            fireEvent.blur(field);

            expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();

            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

            expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
            expect(field.value).toBe('');

            fireEvent.click(field);
            fireEvent.blur(field);

            expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
        });

        it.each([
            ['Cmd+Enter', { metaKey: true }],
            ['Ctrl+Enter', { ctrlKey: true }],
        ])('adds the comment on %s, and leaves Enter alone to break the line', async (shortcut, modifier) => {
            const onAdd = vi.fn();

            render(<Comments2 comments={[]} onAdd={onAdd} />);
            const field = openComposer('Looks good');

            expect(fireEvent.keyDown(field, { key: 'Enter' })).toBe(true);
            expect(onAdd).not.toHaveBeenCalled();

            expect(fireEvent.keyDown(field, { key: 'Enter', ...modifier })).toBe(false);
            expect(onAdd).toHaveBeenCalledWith('Looks good');
            await flushTimers();
            expect(field.value).toBe('');
        });

        it('adds nothing on Cmd+Enter while Add is disabled or a comment is being added', () => {
            const onAdd = vi.fn();
            const app = renderApp({ comments: [], minLength: 3, onAdd });
            const field = openComposer('ab');

            fireEvent.keyDown(field, { key: 'Enter', metaKey: true });

            fireEvent.change(field, { target: { value: 'abc' } });
            act(() => app.update({ isAdding: true }));
            fireEvent.keyDown(field, { key: 'Enter', metaKey: true });

            expect(onAdd).not.toHaveBeenCalled();
        });

        it('is left out without onAdd and with disableCreatePanel', () => {
            const { rerender } = render(<Comments2 comments={[ANNA]} />);

            expect(screen.queryByRole('textbox')).toBeNull();

            rerender(<Comments2 comments={[ANNA]} onAdd={vi.fn()} disableCreatePanel={true} />);

            expect(screen.queryByRole('textbox')).toBeNull();
        });
    });

    describe('comment card', () => {
        it('shows the initials of the author, the author, the date and the text', () => {
            render(<Comments2 comments={[ANNA]} />);

            expect(screen.getByTestId('ring-comments-item-1-avatar').textContent).toBe('AN');
            expect(within(card(1)).getByText('Anna Nowak')).toBeTruthy();
            expect(within(card(1)).getByText('26-10-2026, 15:45')).toBeTruthy();
            expect(within(card(1)).getByText(ANNA.text)).toBeTruthy();
        });

        it('shows the empty state, with a speech bubble, when there are no comments', () => {
            render(<Comments2 comments={[]} />);

            expect(screen.getByText('No comments yet')).toBeTruthy();
            expect(screen.getByText('Add a comment to start the conversation.')).toBeTruthy();
            expect(emptyStateGlyph()).toBe('lucide-message-square');
            expect(screen.queryByRole('article')).toBeNull();
        });

        it('passes dataTestIdSuffix to the Placeholder of the empty state', () => {
            render(<Comments2 comments={[]} dataTestIdSuffix="side" />);

            expect(
                within(screen.getByTestId('ring-comments-side-empty')).getByTestId('ring-placeholder-side-empty'),
            ).toBeTruthy();
        });

        it('lays the empty state out as a compact Placeholder: 8 px gaps, a body2 description and no margin', () => {
            render(<Comments2 comments={[]} />);

            const placeholder = within(screen.getByTestId('ring-comments-empty')).getByTestId('ring-placeholder-empty');
            const labels = screen.getByText('No comments yet').parentElement as HTMLElement;

            expect(getComputedStyle(placeholder).marginTop).toBe('0px');
            expect(getComputedStyle(labels).marginTop).toBe('8px');
            expect(getComputedStyle(screen.getByText('Add a comment to start the conversation.')).fontSize).toBe(
                '0.875rem',
            );
        });

        it('says that all comments are resolved, with a check, when only resolved ones are left', () => {
            render(<Comments2 comments={[RESOLVED]} />);

            expect(screen.getByText('All comments resolved')).toBeTruthy();
            expect(screen.getByText('Resolved comments are kept below.')).toBeTruthy();
            expect(emptyStateGlyph()).toBe('lucide-circle-check');
            expect(screen.queryByText('No comments yet')).toBeNull();
            expect(screen.queryByRole('article')).toBeNull();
        });

        it('has Resolve on every open comment only with onResolve', () => {
            const { rerender } = render(<Comments2 comments={[ANNA, JAN]} />);

            expect(screen.queryByRole('button', { name: 'Resolve' })).toBeNull();

            rerender(<Comments2 comments={[ANNA, JAN]} onResolve={vi.fn()} />);

            expect(within(card(1)).getByRole('button', { name: 'Resolve' })).toBeTruthy();
            expect(within(card(2)).getByRole('button', { name: 'Resolve' })).toBeTruthy();
        });

        it('has the menu on own comments only, with the items whose callbacks are given', () => {
            const { rerender } = render(<Comments2 comments={[ANNA, JAN]} onUpdate={vi.fn()} />);

            expect(within(card(2)).queryByRole('button', { name: 'More actions' })).toBeNull();

            openMenu(1);

            expect(screen.getAllByRole('menuitem').map((item) => item.textContent?.trim())).toEqual(['Edit']);

            fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });
            rerender(<Comments2 comments={[ANNA, JAN]} />);

            expect(within(card(1)).queryByRole('button', { name: 'More actions' })).toBeNull();
        });

        it('shows a pencil before Edit and a bin before Delete in the menu', () => {
            render(<Comments2 comments={[ANNA]} onUpdate={vi.fn()} onDelete={vi.fn()} />);
            openMenu(1);

            for (const [name, icon] of [
                ['Edit', 'lucide-pencil'],
                ['Delete', 'lucide-trash-2'],
            ]) {
                const item = screen.getByRole('menuitem', { name });
                const svg = item.querySelector(`svg.${icon}`);

                expect(svg, name).not.toBeNull();
                expect(
                    Boolean(
                        (svg?.compareDocumentPosition(within(item).getByText(name)) ?? 0) &
                        Node.DOCUMENT_POSITION_FOLLOWING,
                    ),
                    name,
                ).toBe(true);
            }
        });

        it('keeps the buttons of a pending comment focusable but inactive', () => {
            const onResolve = vi.fn();

            render(
                <Comments2
                    comments={[{ ...ANNA, isPending: true }]}
                    onResolve={onResolve}
                    onUpdate={vi.fn()}
                    onDelete={vi.fn()}
                />,
            );
            const resolveButton = within(card(1)).getByRole('button', { name: 'Resolve' });

            expect(card(1).getAttribute('aria-busy')).toBe('true');
            expect(resolveButton.getAttribute('aria-disabled')).toBe('true');
            expect(menuButton(1).getAttribute('aria-disabled')).toBe('true');
            expect(isDisabled(menuButton(1))).toBe(false);

            fireEvent.click(resolveButton);
            openMenu(1);

            expect(onResolve).not.toHaveBeenCalled();
            expect(screen.queryByRole('menu')).toBeNull();
        });

        it('shows errorMessage on an open and on a resolved comment', () => {
            render(
                <Comments2
                    comments={[
                        { ...ANNA, errorMessage: 'Cannot resolve' },
                        { ...RESOLVED, errorMessage: 'Cannot reopen' },
                    ]}
                />,
            );
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            expect(within(card(1)).getByRole('alert').textContent).toBe('Cannot resolve');
            expect(within(card(4)).getByRole('alert').textContent).toBe('Cannot reopen');
        });
    });

    describe('a long comment', () => {
        let scrollHeight = 0;

        beforeEach(() => {
            scrollHeight = 0;
            vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => scrollHeight);
            vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(120);
        });

        afterEach(() => {
            vi.restoreAllMocks();
        });

        it('shows its first lines with Show more, which shows the rest and then hides it again', () => {
            scrollHeight = 300;
            render(<Comments2 comments={[ANNA, RESOLVED]} />);
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            const text = within(card(1)).getByText(ANNA.text);
            const toggle = within(card(1)).getByRole('button', { name: 'Show more' });

            expect(toggle.getAttribute('aria-expanded')).toBe('false');
            expect(toggle.getAttribute('aria-controls')).toBe(text.id);
            expect(getComputedStyle(text).overflow).toBe('hidden');
            expect(screen.getByTestId('ring-comments-item-1-text-toggle')).toBe(toggle);
            // A resolved comment is cut the same way.
            expect(within(card(4)).getByRole('button', { name: 'Show more' })).toBeTruthy();

            fireEvent.click(toggle);

            expect(toggle.textContent).toBe('Show less');
            expect(toggle.getAttribute('aria-expanded')).toBe('true');
            expect(getComputedStyle(text).overflow).not.toBe('hidden');

            fireEvent.click(toggle);

            expect(toggle.textContent).toBe('Show more');
        });

        it('has no button when the whole text fits', () => {
            scrollHeight = 120;
            render(<Comments2 comments={[ANNA]} />);

            expect(within(card(1)).queryByRole('button', { name: 'Show more' })).toBeNull();
        });

        it('takes the texts of the button from labels', () => {
            scrollHeight = 300;
            render(<Comments2 comments={[ANNA]} labels={{ showMore: 'Pokaż więcej', showLess: 'Pokaż mniej' }} />);

            fireEvent.click(within(card(1)).getByRole('button', { name: 'Pokaż więcej' }));

            expect(within(card(1)).getByRole('button', { name: 'Pokaż mniej' })).toBeTruthy();
        });
    });

    describe('editing', () => {
        it('opens a field with the text, enables Update once it changes, and closes without isPending', async () => {
            const onUpdate = vi.fn();

            render(<Comments2 comments={[ANNA]} onUpdate={onUpdate} />);
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

            const field = screen.getByRole('textbox', { name: 'Edit comment' }) as HTMLTextAreaElement;

            expect(field.value).toBe(ANNA.text);
            expect(document.activeElement).toBe(field);
            expect(isDisabled(screen.getByRole('button', { name: 'Update' }))).toBe(true);

            fireEvent.change(field, { target: { value: ' Intro is fine now. ' } });
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));

            expect(onUpdate).toHaveBeenCalledWith(1, 'Intro is fine now.');
            await flushTimers();
            expect(screen.queryByRole('textbox', { name: 'Edit comment' })).toBeNull();
            // The text is what `comments` holds.
            expect(within(card(1)).getByText(ANNA.text)).toBeTruthy();
            expect(document.activeElement).toBe(menuButton(1));
        });

        it('saves on Cmd+Enter or Ctrl+Enter, only once the text has changed', async () => {
            const onUpdate = vi.fn();

            render(<Comments2 comments={[ANNA, EWA]} onUpdate={onUpdate} />);
            let field = startEditing(1, ANNA.text);

            fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true });
            expect(onUpdate).not.toHaveBeenCalled();

            fireEvent.change(field, { target: { value: 'Intro is fine now.' } });
            fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true });
            expect(onUpdate).toHaveBeenLastCalledWith(1, 'Intro is fine now.');
            await flushTimers();

            field = startEditing(3, 'Typos fixed.');
            fireEvent.keyDown(field, { key: 'Enter', metaKey: true });
            expect(onUpdate).toHaveBeenLastCalledWith(3, 'Typos fixed.');
            await flushTimers();
            expect(screen.queryByRole('textbox', { name: 'Edit comment' })).toBeNull();
        });

        it('stays open with the text when a TanStack Query mutation reports the request and then fails', async () => {
            const app = renderMutationApp();
            const field = startEditing(1, 'New');

            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            await flushTimers();
            expect(field.readOnly).toBe(true);

            await app.fail();

            expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Edit comment' }).value).toBe('New');
        });

        it('starts from the unsaved text when an Update failed after the edit of another comment began', () => {
            const app = renderApp({
                comments: [ANNA, EWA],
                onUpdate: (id) => app.changeComment(id, { isPending: true }),
            });

            function openEdit(): string {
                openMenu(1);
                fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

                return screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Edit comment' }).value;
            }

            startEditing(1, 'New');
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            const other = startEditing(3, 'Other');

            act(() => app.changeComment(1, { isPending: false, errorMessage: 'Server is down' }));

            expect(other.value).toBe('Other');
            expect(openEdit()).toBe('New');

            // Cancel gives the text up.
            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
            expect(openEdit()).toBe(ANNA.text);
        });

        it('starts from the unsaved text again when the edit of another comment closed the field', async () => {
            render(
                <Comments2
                    initialComments={[ANNA, EWA]}
                    onUpdate={(): Promise<void> => Promise.reject(new Error('Server is down'))}
                />,
            );

            startEditing(1, 'New');
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            startEditing(3, 'Other');
            await flushTimers();

            for (const id of [1, 3, 1]) {
                openMenu(id);
                fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
            }

            expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Edit comment' }).value).toBe('New');
        });

        it('starts from the text of the comment while an Update has not failed', async () => {
            render(<Comments2 comments={[ANNA]} onUpdate={vi.fn()} />);

            startEditing(1, 'New');
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            await flushTimers();
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

            expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Edit comment' }).value).toBe(ANNA.text);
        });

        it('starts from the text of the comment when it has changed since the Update', () => {
            const app = renderApp({
                comments: [ANNA, EWA],
                onUpdate: (id) => app.changeComment(id, { isPending: true }),
            });

            startEditing(1, 'New');
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            startEditing(3, 'Other');
            act(() => app.changeComment(1, { isPending: false, text: 'New' }));
            act(() => app.changeComment(1, { text: 'Newest', errorMessage: 'Cannot resolve the comment.' }));

            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

            expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Edit comment' }).value).toBe('Newest');
        });

        it('waits while the comment is pending, then closes', () => {
            const app = renderApp({
                comments: [ANNA],
                onUpdate: (id, text) => app.changeComment(id, { isPending: true, text }),
            });
            const field = startEditing(1, 'Intro is fine now.');

            fireEvent.click(screen.getByRole('button', { name: 'Update' }));

            expect(field.readOnly).toBe(true);
            expect(isDisabled(screen.getByRole('button', { name: 'Update' }))).toBe(true);
            expect(isDisabled(screen.getByRole('button', { name: 'Cancel' }))).toBe(true);

            act(() => app.changeComment(1, { isPending: false, isModified: true }));

            expect(screen.queryByRole('textbox', { name: 'Edit comment' })).toBeNull();
            expect(within(card(1)).getByText('26-10-2026, 15:45 · edited')).toBeTruthy();
        });

        it('stays open with errorMessage under the field when the pending state ends with it', () => {
            const app = renderApp({
                comments: [ANNA],
                onUpdate: (id) => app.changeComment(id, { isPending: true }),
            });
            const field = startEditing(1, 'New');

            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            act(() => app.changeComment(1, { isPending: false, errorMessage: 'Too long' }));

            expect(screen.getByRole('textbox', { name: 'Edit comment' })).toBe(field);
            expect(screen.getByText('Too long')).toBeTruthy();
            expect(within(card(1)).queryByRole('alert')).toBeNull();
            expect(field.value).toBe('New');
            expect(document.activeElement).toBe(field);
        });

        it.each([
            ['is saved', undefined],
            ['cannot be saved', 'Too long'],
        ])('leaves the focus in the field the user moved to when the text %s', (outcome, errorMessage) => {
            const app = renderApp({
                comments: [ANNA],
                onUpdate: (id) => app.changeComment(id, { isPending: true }),
            });

            startEditing(1, 'New');
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            const outside = focusFieldOutside();

            act(() => app.changeComment(1, { isPending: false, errorMessage }));

            expect(document.activeElement).toBe(outside);
        });

        it('puts the cursor at the end at first and leaves it where it was when the focus comes back', () => {
            render(<Comments2 comments={[ANNA]} onUpdate={vi.fn()} />);
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
            const field = screen.getByRole('textbox', { name: 'Edit comment' }) as HTMLTextAreaElement;

            expect(field.selectionStart).toBe(ANNA.text.length);

            field.setSelectionRange(3, 6);
            act(() => field.blur());
            act(() => field.focus());

            expect([field.selectionStart, field.selectionEnd]).toEqual([3, 6]);
        });

        it('leaves the text as it was on Cancel and gives the focus back to the menu button', async () => {
            const onUpdate = vi.fn();

            render(<Comments2 comments={[ANNA]} onUpdate={onUpdate} />);
            startEditing(1, 'New');
            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

            expect(within(card(1)).getByText(ANNA.text)).toBeTruthy();
            await waitFor(() => expect(document.activeElement).toBe(menuButton(1)));
            expect(onUpdate).not.toHaveBeenCalled();
        });

        it('drops the error of a failed Update on Cancel, until the next Update fails with the same error', () => {
            const app = renderApp({
                comments: [ANNA],
                onUpdate: (id) => app.changeComment(id, { errorMessage: 'Server is down' }),
            });

            startEditing(1, 'New');
            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            expect(screen.getByText('Server is down')).toBeTruthy();

            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
            expect(screen.queryByText('Server is down')).toBeNull();

            const field = startEditing(1, 'Newer');
            expect(screen.queryByText('Server is down')).toBeNull();

            fireEvent.click(screen.getByRole('button', { name: 'Update' }));
            expect(screen.getByText('Server is down')).toBeTruthy();
            expect(field.value).toBe('Newer');
        });

        it('keeps the error of another change on Cancel', () => {
            render(
                <Comments2 comments={[{ ...ANNA, errorMessage: 'Cannot resolve the comment.' }]} onUpdate={vi.fn()} />,
            );

            startEditing(1, 'New');
            fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

            expect(within(card(1)).getByText('Cannot resolve the comment.')).toBeTruthy();
        });
    });

    describe('deleting', () => {
        it('asks first, and Cancel keeps the comment and gives the focus back to the menu button', async () => {
            const onDelete = vi.fn();

            render(<Comments2 comments={[ANNA]} onDelete={onDelete} />);
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));

            const dialog = screen.getByRole('dialog', { name: 'Delete this comment?' });

            expect(
                within(dialog).getByText('Are you sure you want to delete this comment? This cannot be undone.'),
            ).toBeTruthy();

            fireEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));

            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
            expect(onDelete).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(menuButton(1));
        });

        it('calls onDelete and closes the dialog at once, leaving the comment to comments', async () => {
            const onDelete = vi.fn();

            render(<Comments2 comments={[ANNA, JAN]} onDelete={onDelete} />);
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
            fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

            expect(onDelete).toHaveBeenCalledWith(1);
            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
            expect(queryCard(1)).not.toBeNull();
            expect(document.activeElement).toBe(menuButton(1));
        });

        it('moves the focus to the next comment once the comment leaves comments', async () => {
            const app = renderApp({
                comments: [ANNA, JAN],
                onDelete: (id) => app.changeComment(id, { isPending: true }),
            });

            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
            fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

            expect(card(1).getAttribute('aria-busy')).toBe('true');

            act(() => app.removeComment(1));

            expect(document.activeElement).toBe(card(2));
            await waitFor(() => expect(queryCard(1)).toBeNull());
        });

        it('leaves the focus on the page when the user clicked it while the comment was being deleted', async () => {
            const app = renderApp({
                comments: [ANNA, JAN],
                onDelete: (id) => app.changeComment(id, { isPending: true }),
            });

            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
            fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
            act(() => menuButton(1).blur());
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
            act(() => app.removeComment(1));

            expect(document.activeElement).toBe(document.body);
        });

        it('fades a deleted comment out and collapses it, with no focus or clicks on its way out', async () => {
            vi.useFakeTimers();

            try {
                const app = renderApp({ comments: [ANNA, JAN], onDelete: vi.fn() });

                act(() => app.removeComment(1));

                const leavingCard = card(1);

                expect(leavingCard.closest('[aria-hidden="true"]')).not.toBeNull();
                expect((leavingCard.closest('[aria-hidden="true"]') as HTMLElement).inert).toBe(true);

                await advance(150);

                expect(queryCard(1)).not.toBeNull();

                await advance(200);

                expect(queryCard(1)).toBeNull();
                expect(queryCard(2)).not.toBeNull();
            } finally {
                vi.useRealTimers();
            }
        });

        it.each([
            ['the upper one first', [1, 2]],
            ['the lower one first', [2, 1]],
        ])(
            'keeps two comments removed one after the other in their places on their way out, %s',
            async (caseName, [firstId, secondId]) => {
                vi.useFakeTimers();

                try {
                    const app = renderApp({ comments: [ANNA, JAN, EWA], onDelete: vi.fn() });

                    act(() => app.removeComment(firstId));
                    await advance(50);
                    act(() => app.removeComment(secondId));

                    // Cards on their way out are hidden from the accessibility tree, so the order is read from the DOM.
                    const shownIds = (): string[] =>
                        [...document.querySelectorAll('article[data-testid^="ring-comments-item-"]')].map(
                            (element) => element.getAttribute('data-testid') ?? '',
                        );

                    expect(shownIds()).toEqual([
                        'ring-comments-item-1',
                        'ring-comments-item-2',
                        'ring-comments-item-3',
                    ]);

                    // In steps: each phase of the way out starts in a render of its own.
                    await advance(150);
                    await advance(200);
                    await advance(50);

                    expect(shownIds()).toEqual(['ring-comments-item-3']);
                } finally {
                    vi.useRealTimers();
                }
            },
        );

        it('drops a deleted comment at once for a user who reduces motion', () => {
            const restore = mockReducedMotion();

            try {
                const app = renderApp({ comments: [ANNA, JAN], onDelete: vi.fn() });

                act(() => app.removeComment(1));

                expect(queryCard(1)).toBeNull();
            } finally {
                restore();
            }
        });

        it('closes the dialog when its comment leaves comments before the deletion is confirmed', async () => {
            const onDelete = vi.fn();
            const app = renderApp({ comments: [ANNA, JAN], onDelete });

            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
            act(() => app.removeComment(1));

            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
            expect(onDelete).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(card(2));
        });

        it('moves the focus to the next comment when the comment leaves comments in the same update', async () => {
            const app = renderApp({ comments: [ANNA, JAN], onDelete: (id) => app.removeComment(id) });

            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
            fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

            await waitFor(() => expect(queryCard(1)).toBeNull());
            await waitFor(() => expect(document.activeElement).toBe(card(2)));
        });
    });

    describe('a new comment', () => {
        it('expands into the list, while the comments shown at first are there already', async () => {
            vi.useFakeTimers();

            try {
                const app = renderApp({ comments: [ANNA] });

                act(() => app.update({ comments: [{ ...JAN, id: 9 }, ANNA] }));

                expect(card(1).closest('li')?.classList.contains('MuiCollapse-entered')).toBe(true);
                expect(card(9).closest('li')?.classList.contains('MuiCollapse-entered')).toBe(false);
                // The new comment fades in as well; the ones shown at first do not.
                expect(card(9).parentElement?.style.transition).toMatch(/opacity 150ms/);
                expect(card(1).parentElement?.style.transition).toBe('');

                await advance(200);

                expect(card(9).closest('li')?.classList.contains('MuiCollapse-entered')).toBe(true);
            } finally {
                vi.useRealTimers();
            }
        });
    });

    describe('a comment that comments leaves out while the focus is in it', () => {
        it.each([
            ['removed', (app: App): void => app.removeComment(2)],
            ['resolved elsewhere', (app: App): void => app.changeComment(2, { isResolved: true })],
        ])('moves the focus to the next comment when it is %s', (caseName, change) => {
            const app = renderApp({ comments: [ANNA, JAN, EWA], onResolve: vi.fn(), onDelete: vi.fn() });

            act(() => card(2).focus());
            act(() => change(app));

            expect(document.activeElement).toBe(card(3));
        });

        it('moves the focus to the previous comment when the last one is removed', () => {
            const app = renderApp({ comments: [ANNA, JAN], onDelete: vi.fn() });

            act(() => card(2).focus());
            act(() => app.removeComment(2));

            expect(document.activeElement).toBe(card(1));
        });

        it('moves the focus to the next comment for a user who reduces motion', () => {
            const restore = mockReducedMotion();

            try {
                const app = renderApp({ comments: [ANNA, JAN, EWA], onDelete: vi.fn() });

                act(() => card(2).focus());
                act(() => app.removeComment(2));

                expect(queryCard(2)).toBeNull();
                expect(document.activeElement).toBe(card(3));
            } finally {
                restore();
            }
        });

        it('leaves the focus where it is when it has moved out of the comments', () => {
            const app = renderApp({ comments: [ANNA, JAN, EWA], onAdd: vi.fn(), onDelete: vi.fn() });
            const field = screen.getByRole('textbox', { name: 'Comment' });

            act(() => card(2).focus());
            act(() => field.focus());
            act(() => app.removeComment(2));

            expect(document.activeElement).toBe(field);
        });

        it('leaves the focus on the page when the user sent it there from the comment', async () => {
            const app = renderApp({ comments: [ANNA, JAN, EWA], onDelete: vi.fn() });

            act(() => card(2).focus());
            act(() => card(2).blur());
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
            act(() => app.removeComment(2));

            expect(document.activeElement).toBe(document.body);
        });
    });

    describe('resolving', () => {
        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        function resolveButton(id: Comments2CommentProps['id']): HTMLElement {
            return within(card(id)).getByRole('button', { name: /^Resolved?$/ });
        }

        function resolvedCount(): string | null {
            return screen.queryByTestId('ring-comments-resolved-toggle')?.textContent ?? null;
        }

        function renderResolvingApp(comments: Comments2CommentProps[]): App {
            const app = renderApp({
                comments,
                onResolve: (id) => app.changeComment(id, { isResolved: true, resolvedBy: 'Anna Nowak' }),
            });

            return app;
        }

        it('calls onResolve and shows the button pressed at once', () => {
            const onResolve = vi.fn();

            render(<Comments2 comments={[ANNA, JAN]} onResolve={onResolve} />);
            fireEvent.click(resolveButton(1));

            expect(onResolve).toHaveBeenCalledWith(1);
            expect(resolveButton(1).getAttribute('aria-label')).toBe('Resolved');
            expect(resolveButton(1).getAttribute('aria-disabled')).toBe('true');
        });

        it('keeps a comment resolved at once in the list for 950 ms, then counts it in the resolved section', async () => {
            renderResolvingApp([ANNA, JAN]);
            fireEvent.click(resolveButton(1));
            await advance(949);

            expect(queryCard(1)).not.toBeNull();
            expect(resolvedCount()).toBeNull();

            await advance(1);

            expect(queryCard(1)).toBeNull();
            expect(resolvedCount()).toBe('Resolved (1)');
        });

        it('stays pressed in its place until comments resolves it, then fades and collapses in 350 ms', async () => {
            const onResolve = vi.fn();
            const app = renderApp({ comments: [ANNA, JAN, EWA], onResolve });

            fireEvent.click(resolveButton(2));
            await advance(2000);

            expect(screen.getAllByRole('article')).toEqual([card(1), card(2), card(3)]);
            expect(resolveButton(2).getAttribute('aria-label')).toBe('Resolved');

            // The application moves the resolved comment to the end of the array.
            act(() => app.update({ comments: [ANNA, EWA, { ...JAN, isResolved: true }] }));

            expect(screen.getAllByRole('article')).toEqual([card(1), card(2), card(3)]);

            await advance(349);

            expect(queryCard(2)).not.toBeNull();
            expect(resolvedCount()).toBeNull();

            await advance(1);

            expect(screen.getAllByRole('article')).toEqual([card(1), card(3)]);
            expect(resolvedCount()).toBe('Resolved (1)');
        });

        it('fades and collapses in the shortest and shorter durations of theme.transitions', async () => {
            const withDurations = (outer: Theme): Theme =>
                createTheme(outer, { transitions: { duration: { shortest: 40, shorter: 60 } } });

            function ThemedApp(): React.JSX.Element {
                const [comments, setComments] = useState([ANNA, JAN]);

                return (
                    <ThemeProvider theme={withDurations}>
                        <Comments2
                            comments={comments}
                            onResolve={(id): void =>
                                setComments((previous) =>
                                    previous.map((comment) =>
                                        comment.id === id ? { ...comment, isResolved: true } : comment,
                                    ),
                                )
                            }
                        />
                    </ThemeProvider>
                );
            }

            render(<ThemedApp />);
            fireEvent.click(resolveButton(1));
            await advance(600 + 40 + 60 - 1);

            expect(queryCard(1)).not.toBeNull();

            await advance(1);

            expect(queryCard(1)).toBeNull();
        });

        it('fades out a comment that comments leaves out', async () => {
            const app = renderApp({ comments: [ANNA, JAN], onResolve: vi.fn() });

            fireEvent.click(resolveButton(1));
            act(() => app.removeComment(1));

            expect(queryCard(1)).not.toBeNull();

            await advance(950);

            expect(queryCard(1)).toBeNull();
            expect(resolvedCount()).toBeNull();
        });

        it('shows the comment as before when it gets an errorMessage', async () => {
            const app = renderApp({
                comments: [ANNA],
                onResolve: (id) => app.changeComment(id, { isPending: true }),
            });

            fireEvent.click(resolveButton(1));
            await advance(300);
            act(() => app.changeComment(1, { errorMessage: 'Conflict' }));

            expect(resolveButton(1).getAttribute('aria-label')).toBe('Resolve');
            expect(within(card(1)).getByRole('alert').textContent).toBe('Conflict');

            await advance(1000);

            expect(queryCard(1)).not.toBeNull();
        });

        it('shows the comment as before when its isPending ends while it is open', async () => {
            const app = renderApp({
                comments: [ANNA],
                onResolve: (id) => app.changeComment(id, { isPending: true }),
            });

            fireEvent.click(resolveButton(1));
            await advance(1000);

            expect(resolveButton(1).getAttribute('aria-label')).toBe('Resolved');

            act(() => app.changeComment(1, { isPending: false }));

            expect(resolveButton(1).getAttribute('aria-label')).toBe('Resolve');
            expect(resolveButton(1).getAttribute('aria-disabled')).toBeNull();
        });

        it('brings back a comment whose resolution comments undoes with an errorMessage while it fades', async () => {
            const app = renderApp({
                comments: [ANNA, JAN],
                onResolve: (id) => app.changeComment(id, { isResolved: true, isPending: true }),
            });

            fireEvent.click(resolveButton(1));
            await advance(700);
            act(() => app.changeComment(1, { isResolved: false, isPending: false, errorMessage: 'Conflict' }));

            expect(resolveButton(1).getAttribute('aria-label')).toBe('Resolve');

            await advance(1000);

            expect(within(card(1)).getByRole('alert').textContent).toBe('Conflict');
            expect(resolvedCount()).toBeNull();
        });

        it.each([
            ['with isPending', { isResolved: true, isPending: true }],
            ['without isPending', { isResolved: true }],
        ])(
            'shows the comment as before when comments undoes its resolution %s and no errorMessage',
            async (caseName, resolvedData) => {
                const app = renderApp({
                    comments: [ANNA, JAN],
                    onResolve: (id) => app.changeComment(id, resolvedData),
                });

                fireEvent.click(resolveButton(1));
                await advance(300);
                act(() => app.changeComment(1, { isResolved: false, isPending: false }));

                expect(resolveButton(1).getAttribute('aria-label')).toBe('Resolve');
                expect(resolveButton(1).getAttribute('aria-disabled')).toBeNull();

                await advance(1000);

                expect(screen.getAllByRole('article')).toEqual([card(1), card(2)]);
                expect(resolvedCount()).toBeNull();
            },
        );

        it('takes an errorMessage the comment had before the click for an old one', async () => {
            const app = renderApp({ comments: [{ ...ANNA, errorMessage: 'Old error' }], onResolve: vi.fn() });

            fireEvent.click(resolveButton(1));
            await advance(1000);

            expect(resolveButton(1).getAttribute('aria-label')).toBe('Resolved');

            act(() => app.changeComment(1, { isResolved: true }));
            await advance(350);

            expect(queryCard(1)).toBeNull();
        });

        it('shows the comment as before when an errorMessage it had before the click is replaced by another', async () => {
            const app = renderApp({ comments: [{ ...ANNA, errorMessage: 'Old error' }], onResolve: vi.fn() });

            fireEvent.click(resolveButton(1));
            await advance(100);
            act(() => app.changeComment(1, { errorMessage: 'Conflict' }));
            await advance(1000);

            expect(resolveButton(1).getAttribute('aria-label')).toBe('Resolve');
            expect(resolveButton(1).getAttribute('aria-disabled')).toBeNull();
            expect(within(card(1)).getByText('Conflict')).toBeTruthy();
        });

        it('ignores a second press while the comment fades out', async () => {
            const onResolve = vi.fn();

            render(<Comments2 comments={[ANNA, JAN]} onResolve={onResolve} />);
            fireEvent.click(resolveButton(1));
            await advance(300);
            fireEvent.click(resolveButton(1));

            expect(onResolve).toHaveBeenCalledTimes(1);
        });

        it('resolves several comments in a row independently', async () => {
            renderResolvingApp([ANNA, JAN, EWA]);

            fireEvent.click(resolveButton(1));
            await advance(300);
            fireEvent.click(resolveButton(3));
            await advance(650);

            expect(queryCard(1)).toBeNull();
            expect(queryCard(3)).not.toBeNull();
            expect(resolvedCount()).toBe('Resolved (1)');

            await advance(300);

            expect(queryCard(3)).toBeNull();
            expect(resolvedCount()).toBe('Resolved (2)');
        });

        it('counts a comment resolved in comments without a click at once and fades its card out', async () => {
            const app = renderApp({ comments: [ANNA, JAN], onResolve: vi.fn() });

            act(() => app.changeComment(1, { isResolved: true }));

            expect(resolvedCount()).toBe('Resolved (1)');
            expect(queryCard(1)).not.toBeNull();

            await advance(150);
            await advance(200);

            expect(queryCard(1)).toBeNull();
        });

        it('skips the fade and the collapse for a user who reduces motion', async () => {
            const restore = mockReducedMotion();

            try {
                renderResolvingApp([ANNA, JAN]);
                fireEvent.click(resolveButton(1));
                await advance(599);

                expect(queryCard(1)).not.toBeNull();

                await advance(1);

                expect(queryCard(1)).toBeNull();
                expect(resolvedCount()).toBe('Resolved (1)');
            } finally {
                restore();
            }
        });

        it('says that all comments are resolved once the last open comment has collapsed', async () => {
            renderResolvingApp([ANNA]);
            fireEvent.click(resolveButton(1));
            await advance(949);

            expect(screen.queryByText('All comments resolved')).toBeNull();

            await advance(1);

            expect(screen.getByText('All comments resolved')).toBeTruthy();
        });

        it('hands the focus to the next comment, then to the previous one, then to the resolved toggle', async () => {
            renderResolvingApp([ANNA, JAN, EWA]);

            async function resolveWithKeyboard(id: Comments2CommentProps['id']): Promise<void> {
                const button = resolveButton(id);

                act(() => button.focus());
                fireEvent.click(button);
                await advance(950);
            }

            await resolveWithKeyboard(2);

            expect(document.activeElement).toBe(card(3));

            await resolveWithKeyboard(3);

            expect(document.activeElement).toBe(card(1));

            await resolveWithKeyboard(1);

            expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Resolved (3)' }));
        });

        it('leaves the focus where the user moved it while the comment collapsed', async () => {
            renderResolvingApp([ANNA, JAN]);
            const button = resolveButton(1);
            const otherButton = resolveButton(2);

            act(() => button.focus());
            fireEvent.click(button);
            act(() => otherButton.focus());
            await advance(950);

            expect(document.activeElement).toBe(otherButton);
        });
    });

    describe('resolved section', () => {
        it('is collapsed at first and shows who resolved each comment when expanded', () => {
            render(<Comments2 comments={[ANNA, RESOLVED]} />);
            const toggle = screen.getByRole('button', { name: 'Resolved (1)' });

            expect(toggle.getAttribute('aria-expanded')).toBe('false');
            expect(queryCard(4)).toBeNull();

            fireEvent.click(toggle);

            expect(toggle.getAttribute('aria-expanded')).toBe('true');
            expect(within(card(4)).getByText('Resolved by Anna Nowak · 26-10-2026')).toBeTruthy();
            expect(within(card(4)).queryByRole('button', { name: 'Reopen' })).toBeNull();
        });

        it('is an accordion whose header is a heading', () => {
            render(<Comments2 comments={[ANNA, RESOLVED]} />);

            expect(screen.getByRole('heading', { level: 3, name: 'Resolved (1)' })).toBeTruthy();
            expect(screen.getByTestId('ring-comments-resolved').classList.contains('MuiAccordion-root')).toBe(true);
        });

        it('is left out when no comment is resolved', () => {
            render(<Comments2 comments={[ANNA]} />);

            expect(screen.queryByTestId('ring-comments-resolved')).toBeNull();
        });

        it('calls onReopen and moves the comment once comments marks it open', () => {
            const onReopen = vi.fn();
            const app = renderApp({ comments: [ANNA, RESOLVED], onReopen });

            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));
            fireEvent.click(within(card(4)).getByRole('button', { name: 'Reopen' }));

            expect(onReopen).toHaveBeenCalledWith(4);
            expect(screen.getByTestId('ring-comments-resolved')).toBeTruthy();

            act(() => app.changeComment(4, { isResolved: false, resolvedBy: undefined }));

            expect(screen.queryByTestId('ring-comments-resolved')).toBeNull();
            expect(within(card(4)).queryByText(/Resolved by/)).toBeNull();
        });

        it('shows a pending reopen and ignores a press meanwhile', () => {
            const onReopen = vi.fn();

            render(<Comments2 comments={[{ ...RESOLVED, isPending: true }]} onReopen={onReopen} />);
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            const button = within(card(4)).getByRole('button', { name: 'Reopen' });

            expect(button.getAttribute('aria-disabled')).toBe('true');
            expect(within(button).getByRole('progressbar', { hidden: true })).toBeTruthy();

            fireEvent.click(button);

            expect(onReopen).not.toHaveBeenCalled();
        });

        it('has Delete on own resolved comments only, with onDelete', () => {
            const OWN_RESOLVED: Comments2CommentProps = { ...RESOLVED, id: 5, isOwner: true };

            const { unmount } = render(<Comments2 comments={[RESOLVED, OWN_RESOLVED]} onDelete={vi.fn()} />);
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (2)' }));

            expect(within(card(4)).queryByRole('button', { name: 'Delete' })).toBeNull();
            expect(within(card(5)).getByRole('button', { name: 'Delete' })).toBe(
                screen.getByTestId('ring-comments-item-5-delete'),
            );

            unmount();
            render(<Comments2 comments={[OWN_RESOLVED]} />);
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            expect(within(card(5)).queryByRole('button', { name: 'Delete' })).toBeNull();
        });

        it('asks before deleting a resolved comment, and Cancel gives the focus back to Delete', async () => {
            const onDelete = vi.fn();
            const OWN_RESOLVED: Comments2CommentProps = { ...RESOLVED, isOwner: true };

            render(<Comments2 comments={[OWN_RESOLVED]} onDelete={onDelete} onReopen={vi.fn()} />);
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            const button = within(card(4)).getByRole('button', { name: 'Delete' });

            fireEvent.click(button);
            fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
            expect(document.activeElement).toBe(button);

            fireEvent.click(button);
            fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

            expect(onDelete).toHaveBeenCalledWith(4);
        });

        it('ignores Delete of a pending resolved comment', () => {
            const onDelete = vi.fn();

            render(<Comments2 comments={[{ ...RESOLVED, isOwner: true, isPending: true }]} onDelete={onDelete} />);
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            const button = within(card(4)).getByRole('button', { name: 'Delete' });

            expect(button.getAttribute('aria-disabled')).toBe('true');

            fireEvent.click(button);

            expect(screen.queryByRole('dialog')).toBeNull();
        });

        it('moves the focus to the next resolved comment once a deleted one leaves comments', async () => {
            const OWN_RESOLVED: Comments2CommentProps = { ...RESOLVED, isOwner: true };
            const NEXT_RESOLVED: Comments2CommentProps = { ...RESOLVED, id: 5, text: 'Shorten the title.' };
            const app = renderApp({ comments: [OWN_RESOLVED, NEXT_RESOLVED], onDelete: (id) => app.removeComment(id) });

            fireEvent.click(screen.getByRole('button', { name: 'Resolved (2)' }));
            fireEvent.click(within(card(4)).getByRole('button', { name: 'Delete' }));
            fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

            await waitFor(() => expect(queryCard(4)).toBeNull());
            await waitFor(() => expect(document.activeElement).toBe(card(5)));
        });

        it('hands the focus to the reopened comment when it was the last resolved one', () => {
            const app = renderApp({
                comments: [ANNA, RESOLVED],
                onReopen: (id) => app.changeComment(id, { isResolved: false }),
            });

            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            const button = within(card(4)).getByRole('button', { name: 'Reopen' });

            act(() => button.focus());
            fireEvent.click(button);

            expect(document.activeElement).toBe(card(4));
        });
    });

    describe('theme', () => {
        it('takes the look of each part from theme.ringComponents.RingComments', () => {
            render(<Comments2 comments={[ANNA]} onResolve={vi.fn()} />);

            expect(getComputedStyle(card(1)).paddingTop).toBe('16px');
            expect(getComputedStyle(card(1)).borderRadius).toBe('12px');
            expect(getComputedStyle(screen.getByTestId('ring-comments')).gap).toBe('16px');
        });

        // The radius is checked in the theme's tests: jsdom does not weigh it against the radius of MUI's Paper.
        it('takes the look of the delete dialog from the theme', () => {
            render(<Comments2 comments={[ANNA]} onDelete={vi.fn()} />);
            openMenu(1);
            fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));

            const dialog = screen.getByRole('dialog');

            expect(getComputedStyle(dialog).padding).toBe('16px');
            expect(getComputedStyle(dialog).gap).toBe('8px');
        });

        it('raises the card of the comment being edited', () => {
            render(<Comments2 comments={[ANNA]} onUpdate={vi.fn()} />);

            expect(getComputedStyle(card(1)).boxShadow).toBe('');

            startEditing(ANNA.id, 'Changed');

            expect(getComputedStyle(card(1)).boxShadow).not.toBe('');
            expect(getComputedStyle(card(1)).borderTopColor).toBe('rgba(0, 0, 0, 0)');
        });

        it('draws Delete red, with its icon, in the menu and on an own resolved comment', () => {
            const OWN_RESOLVED: Comments2CommentProps = { ...RESOLVED, id: 5, isOwner: true };

            render(<Comments2 comments={[ANNA, OWN_RESOLVED]} onUpdate={vi.fn()} onDelete={vi.fn()} />);
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            expect(getComputedStyle(within(card(5)).getByRole('button', { name: 'Delete' })).color).toBe(ERROR_MAIN);

            openMenu(1);
            const deleteItem = screen.getByRole('menuitem', { name: 'Delete' });
            const editItem = screen.getByRole('menuitem', { name: 'Edit' });

            expect(getComputedStyle(deleteItem).color).toBe(ERROR_MAIN);
            expect(getComputedStyle(deleteItem.querySelector('svg') as SVGElement).color).toBe(ERROR_MAIN);
            expect(getComputedStyle(editItem).color).not.toBe(ERROR_MAIN);
            expect(getComputedStyle(editItem.querySelector('svg') as SVGElement).color).not.toBe(ERROR_MAIN);
        });

        it('greys out Delete of a pending resolved comment', () => {
            render(<Comments2 comments={[{ ...RESOLVED, isOwner: true, isPending: true }]} onDelete={vi.fn()} />);
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            expect(getComputedStyle(within(card(4)).getByRole('button', { name: 'Delete' })).color).not.toBe(
                ERROR_MAIN,
            );
        });

        it('layers an application style override of deleteMenuItem on the item of the menu', () => {
            const OVERRIDE_COLOUR = 'rgb(1, 2, 3)';
            const withOverride = (outer: Theme): Theme =>
                createTheme(outer, {
                    components: { RingComments: { styleOverrides: { deleteMenuItem: { color: OVERRIDE_COLOUR } } } },
                });

            render(
                <ThemeProvider theme={withOverride}>
                    <Comments2 comments={[ANNA]} onDelete={vi.fn()} />
                </ThemeProvider>,
            );
            openMenu(1);

            const deleteItem = screen.getByRole('menuitem', { name: 'Delete' });

            expect(getComputedStyle(deleteItem).color).toBe(OVERRIDE_COLOUR);
            expect(getComputedStyle(deleteItem.querySelector('svg') as SVGElement).color).toBe(ERROR_MAIN);
        });

        it('tells an application style override which comment is resolved', () => {
            const MUTED_COLOUR = 'rgb(1, 2, 3)';
            const withOverride = (outer: Theme): Theme =>
                createTheme(outer, {
                    components: {
                        RingComments: {
                            styleOverrides: {
                                item: ({ ownerState }: { ownerState: RingCommentsOwnerState }) =>
                                    ownerState.muted ? { borderTopColor: MUTED_COLOUR } : {},
                            },
                        },
                    },
                });

            render(
                <ThemeProvider theme={withOverride}>
                    <Comments2 comments={[ANNA, RESOLVED]} />
                </ThemeProvider>,
            );
            fireEvent.click(screen.getByRole('button', { name: 'Resolved (1)' }));

            expect(getComputedStyle(card(4)).borderTopColor).toBe(MUTED_COLOUR);
            expect(getComputedStyle(card(1)).borderTopColor).not.toBe(MUTED_COLOUR);
        });
    });
});
