import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTheme, ThemeProvider, type Theme } from '@mui/material/styles';
import type { RingCommentsOwnerState } from '@ringpublishing/mui-theme';
import { act, fireEvent, render, screen, within } from '../../test-utils/customRenderer.js';
import {
    Comments2,
    type Comments2CommentProps,
    type Comments2OnAddApi,
    type Comments2OnUpdateApi,
    type ControlledComments2Props,
} from '../../../src/index.js';

/** Rules of Comments2 that `Comments2.spec.tsx` leaves out; what needs a browser is in the e2e tests. */

const ANNA: Comments2CommentProps = {
    id: 1,
    text: 'Intro needs more context.',
    creationTime: '26-10-2026, 15:45',
    author: 'Anna Nowak',
    isOwner: true,
};
const JAN: Comments2CommentProps = {
    id: 2,
    text: 'Check the numbers.',
    creationTime: '26-10-2026, 16:00',
    author: 'Jan Kowalski',
    isOwner: false,
};
const RESOLVED: Comments2CommentProps = {
    id: 4,
    text: 'Add a photo.',
    creationTime: '25-10-2026, 10:00',
    author: 'Piotr Lis',
    isOwner: false,
    isResolved: true,
};
const OTHER_RESOLVED: Comments2CommentProps = { ...RESOLVED, id: 5, text: 'Shorten the title.' };

type Change = (id: Comments2CommentProps['id'], data: Partial<Comments2CommentProps>) => void;

/** Open comments with ids 1, 2, 3… */
function openComments(count: number): Comments2CommentProps[] {
    return Array.from({ length: count }, (_, index) => ({ ...JAN, id: index + 1, text: `Comment ${index + 1}` }));
}

/** The comments in the order they are drawn in, with those on their way out, which have no role. */
function drawnIds(): string[] {
    return [...document.querySelectorAll('article')].map(
        (element) => element.getAttribute('data-testid')?.replace('ring-comments-item-', '') ?? '',
    );
}

async function advance(ms: number): Promise<void> {
    await act(async () => {
        await vi.advanceTimersByTimeAsync(ms);
    });
}

/** Renders `Comments2` with `comments` held by an application; returns how the application changes one of them. */
function renderApp(initialComments: Comments2CommentProps[], props: Partial<ControlledComments2Props> = {}): Change {
    let change: Change = () => undefined;

    function TestApp(): React.JSX.Element {
        const [comments, setComments] = useState(initialComments);

        change = (id, data): void =>
            setComments((previous) =>
                previous.map((comment) => (comment.id === id ? { ...comment, ...data } : comment)),
            );

        return <Comments2 {...props} comments={comments} />;
    }

    render(<TestApp />);

    return (id, data) => change(id, data);
}

function card(id: Comments2CommentProps['id']): HTMLElement {
    return screen.getByTestId(`ring-comments-item-${id}`);
}

function openMenu(id: Comments2CommentProps['id']): void {
    fireEvent.click(within(card(id)).getByRole('button', { name: 'More actions' }));
}

function startEditing(id: Comments2CommentProps['id']): HTMLElement {
    openMenu(id);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));

    return screen.getByRole('textbox', { name: 'Edit comment' });
}

/** Writes a comment in the composer and presses Add. */
function writeComment(text: string): void {
    fireEvent.change(screen.getByRole('textbox', { name: 'Comment' }), { target: { value: text } });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
}

/** Lets the promises of the callbacks settle. */
async function settle(): Promise<void> {
    await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0));
    });
}

describe('Comments2 - rules of the composer', () => {
    it('keeps its label above the empty field while the focus is on Cancel', () => {
        render(<Comments2 comments={[]} onAdd={vi.fn()} />);

        act(() => screen.getByRole('textbox', { name: 'Comment' }).focus());
        act(() => screen.getByRole('button', { name: 'Cancel' }).focus());

        // Not shrunk, the label would lie over the placeholder.
        expect(screen.getByText('Comment', { selector: 'label' }).getAttribute('data-shrink')).toBe('true');
    });

    it('keeps the text when the application clears the error of a failed addition', () => {
        let clearError: () => void = () => undefined;

        function TestApp(): React.JSX.Element {
            const [errorMessage, setErrorMessage] = useState<string>();

            clearError = (): void => setErrorMessage(undefined);

            return (
                <Comments2
                    comments={[]}
                    addErrorMessage={errorMessage}
                    onAdd={(): void => setErrorMessage('Server is down')}
                />
            );
        }

        render(<TestApp />);
        writeComment('Hello');
        expect(screen.getByText('Server is down')).toBeTruthy();

        act(() => clearError());

        expect(screen.queryByText('Server is down')).toBeNull();
        expect((screen.getByRole('textbox', { name: 'Comment' }) as HTMLTextAreaElement).value).toBe('Hello');
        expect(screen.getByRole('button', { name: 'Add' })).toBeTruthy();
    });
});

describe('Comments2 - rules of a comment card', () => {
    it('keeps the avatar from screen readers, which read the author from the text next to it', () => {
        render(<Comments2 comments={[ANNA]} />);

        expect(within(card(1)).getByText('AN').closest('[aria-hidden="true"]')).not.toBeNull();
        expect(within(card(1)).getByText('Anna Nowak').closest('[aria-hidden="true"]')).toBeNull();
    });

    it('has only Delete in the menu without onUpdate', () => {
        render(<Comments2 comments={[ANNA]} onDelete={vi.fn()} />);
        openMenu(1);

        expect(screen.getAllByRole('menuitem').map((item) => item.textContent?.trim())).toEqual(['Delete']);
    });

    it('tells an application style override of the text which comment is resolved', () => {
        const MUTED_COLOUR = 'rgb(1, 2, 3)';
        const withOverride = (outer: Theme): Theme =>
            createTheme(outer, {
                components: {
                    RingComments: {
                        styleOverrides: {
                            text: ({ ownerState }: { ownerState: RingCommentsOwnerState }) =>
                                ownerState.muted ? { color: MUTED_COLOUR } : {},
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

        expect(getComputedStyle(within(card(4)).getByText(RESOLVED.text)).color).toBe(MUTED_COLOUR);
        expect(getComputedStyle(within(card(1)).getByText(ANNA.text)).color).not.toBe(MUTED_COLOUR);
    });

    it('leaves the focus alone when the comments appear', () => {
        render(<Comments2 comments={[ANNA]} onAdd={vi.fn()} onUpdate={vi.fn()} />);

        expect(document.activeElement).toBe(document.body);
    });
});

describe('Comments2 - rules of editing', () => {
    it('takes the buttons of the card away while its comment is edited', () => {
        render(<Comments2 comments={[ANNA]} onResolve={vi.fn()} onUpdate={vi.fn()} />);
        startEditing(1);

        expect(within(card(1)).queryByRole('button', { name: 'Resolve' })).toBeNull();
        expect(within(card(1)).queryByRole('button', { name: 'More actions' })).toBeNull();
        expect(
            within(card(1))
                .getAllByRole('button')
                .map((button) => button.textContent),
        ).toEqual(['Cancel', 'Update']);
    });

    it('enables Update only once the new text without spaces at the ends has minLength characters', () => {
        render(<Comments2 comments={[ANNA]} minLength={3} onUpdate={vi.fn()} />);
        const field = startEditing(1);
        const isUpdateDisabled = (): boolean =>
            (screen.getByRole('button', { name: 'Update' }) as HTMLButtonElement).disabled;

        fireEvent.change(field, { target: { value: ' ab ' } });
        expect(isUpdateDisabled()).toBe(true);

        fireEvent.change(field, { target: { value: ' abc ' } });
        expect(isUpdateDisabled()).toBe(false);
    });

    it('leaves Enter alone in the edit field, to break the line', () => {
        const onUpdate = vi.fn();

        render(<Comments2 comments={[ANNA]} onUpdate={onUpdate} />);
        const field = startEditing(1);

        fireEvent.change(field, { target: { value: 'New' } });

        // `fireEvent` returns false when the default action, a new line, was prevented.
        expect(fireEvent.keyDown(field, { key: 'Enter' })).toBe(true);
        expect(onUpdate).not.toHaveBeenCalled();

        fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true });
        expect(onUpdate).toHaveBeenCalledWith(1, 'New');
    });

    it('closes the edit field for good when its comment is resolved elsewhere', () => {
        const change = renderApp([ANNA, JAN], { onUpdate: vi.fn() });

        startEditing(1);
        act(() => change(1, { isResolved: true }));
        act(() => change(1, { isResolved: false }));

        expect(within(card(1)).getByText(ANNA.text)).toBeTruthy();
        expect(screen.queryByRole('textbox', { name: 'Edit comment' })).toBeNull();
    });
});

describe('Comments2 - rules of the focus', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
    });

    // `fireEvent.click` does not focus a button, like a pointer in a browser that leaves buttons without the focus.
    it('stays on the page when a comment without the focus is resolved', async () => {
        const change = renderApp([ANNA, JAN], {
            onResolve: (id) => change(id, { isResolved: true }),
        });

        fireEvent.click(within(card(1)).getByRole('button', { name: 'Resolve' }));
        await advance(950);

        expect(screen.queryByTestId('ring-comments-item-1')).toBeNull();
        expect(document.activeElement).toBe(document.body);
    });

    it('stays on the page when a resolved comment without the focus is reopened', () => {
        const change = renderApp([ANNA, RESOLVED, OTHER_RESOLVED], {
            onReopen: (id) => change(id, { isResolved: false }),
        });

        fireEvent.click(screen.getByRole('button', { name: 'Resolved (2)' }));
        fireEvent.click(within(card(4)).getByRole('button', { name: 'Reopen' }));

        expect(screen.getByRole('button', { name: 'Resolved (1)' })).toBeTruthy();
        expect(document.activeElement).toBe(document.body);
    });

    it('moves to the next comment without animations too, after the application changed another one', () => {
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: query === '(prefers-reduced-motion: reduce)',
            media: query,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
        }));

        const change = renderApp(openComments(3), { onResolve: vi.fn() });

        act(() =>
            within(card(2))
                .getByRole('button', { name: /^Resolve$/ })
                .focus(),
        );
        act(() => change(1, { text: 'Changed' }));
        act(() => change(2, { isResolved: true }));

        expect(drawnIds()).toEqual(['1', '3']);
        expect(document.activeElement).toBe(card(3));
    });

    it('skips a comment that is being resolved too', async () => {
        const change = renderApp(openComments(3), {
            onResolve: (id) => change(id, { isResolved: true }),
        });
        const resolveButton = (id: number): HTMLElement =>
            within(card(id)).getByRole('button', { name: /^Resolved?$/ });

        act(() => resolveButton(1).focus());
        fireEvent.click(resolveButton(1));
        await advance(100);
        fireEvent.click(resolveButton(2));
        await advance(850);

        // The first comment has gone and the second is still fading out.
        expect(drawnIds()).toEqual(['2', '3']);
        expect(document.activeElement).toBe(card(3));
    });
});

describe('Comments2 - rules of comments on their way out', () => {
    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('stay under the comment above them when the one between leaves next', async () => {
        const change = renderApp(openComments(4));

        act(() => change(3, { isResolved: true }));
        await advance(50);
        act(() => change(2, { isResolved: true }));

        expect(drawnIds()).toEqual(['1', '2', '3', '4']);
    });

    it('keep their place when the comment right above them has gone first', async () => {
        const change = renderApp(openComments(4));

        act(() => change(2, { isResolved: true }));
        // In steps: each phase of the way out starts in a render of its own.
        await advance(150);
        act(() => change(3, { isResolved: true }));
        await advance(200);
        await advance(50);

        expect(drawnIds()).toEqual(['1', '3', '4']);
    });
});

describe('Comments2 - rules of the api of the callbacks, with initialComments', () => {
    it('adds a comment once when api.addComment is called twice', async () => {
        render(
            <Comments2
                onAdd={(text: string, api: Comments2OnAddApi): Promise<void> => {
                    api.addComment({ ...ANNA, text });
                    api.addComment({ ...ANNA, id: 2, text });

                    return Promise.resolve();
                }}
            />,
        );

        writeComment('Hello');
        await settle();

        expect(screen.getAllByRole('article')).toHaveLength(1);
    });

    it('keeps the message of api.setError when the promise rejects after it', async () => {
        render(
            <Comments2
                onAdd={(text: string, api: Comments2OnAddApi): Promise<void> => {
                    api.setError('Too long');

                    return Promise.reject(new Error('Rejected'));
                }}
            />,
        );

        writeComment('Hello');
        await settle();

        expect(screen.getByText('Too long')).toBeTruthy();
        expect(screen.queryByText('Cannot add the comment.')).toBeNull();
    });

    it('shows addError when the message of api.setError is blank', async () => {
        render(
            <Comments2
                onAdd={(text: string, api: Comments2OnAddApi): Promise<void> => {
                    api.setError('  ');

                    return Promise.resolve();
                }}
            />,
        );

        writeComment('Hello');
        await settle();

        expect(screen.getByText('Cannot add the comment.')).toBeTruthy();
    });

    it('keeps the text passed to api.updateComment when the promise fulfils after it', async () => {
        render(
            <Comments2
                initialComments={[ANNA]}
                onUpdate={(id, text: string, api: Comments2OnUpdateApi): Promise<void> => {
                    api.updateComment({ text: `${text} (checked)` });

                    return Promise.resolve();
                }}
            />,
        );

        fireEvent.change(startEditing(1), { target: { value: 'New' } });
        fireEvent.click(screen.getByRole('button', { name: 'Update' }));
        await settle();

        expect(within(card(1)).getByText('New (checked)')).toBeTruthy();
    });
});
