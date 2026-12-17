import React, { useCallback, useEffect, useRef } from 'react';
import type { CommentId } from './commentLists.js';

export type CommentsListName = 'open' | 'resolved';

interface HandoffRequest {
    list: CommentsListName;
    id: CommentId;
    /** Ids below the card when it was last seen, the nearest first. */
    followingIds: CommentId[];
    /** Ids above the card when it was last seen, the nearest first. */
    precedingIds: CommentId[];
}

interface FocusHandoffOptions {
    /** Ids of the cards in each list, in the order they are shown in. */
    order: Record<CommentsListName, CommentId[]>;
    /** Ids of open cards on their way out, which do not take the focus. */
    leavingIds: ReadonlySet<CommentId>;
    /** The delete dialog is open: it keeps the focus until it closes. */
    isDialogOpen: boolean;
}

export interface FocusHandoff {
    /** Keeps the card of a comment, to focus it and to find the focus in it. */
    registerCard: (list: CommentsListName, id: CommentId, element: HTMLElement | null) => void;
    /** Keeps the button that opens the delete dialog of a comment: ⋮ of an open one, Delete of a resolved one. */
    registerMenuButton: (id: CommentId, element: HTMLButtonElement | null) => void;
    /**
     * Moves the focus to a neighbour once the card leaves `list`, if the focus was in the card then. With
     * `onlyWhenFocused`, only when the focus is in the card now.
     */
    requestHandoff: (list: CommentsListName, id: CommentId, onlyWhenFocused: boolean) => void;
    /** Focuses the button the delete dialog was opened from once it has closed, if the card is still there. */
    requestMenuButtonFocus: (id: CommentId) => void;
    /** The header of the accordion of resolved comments. */
    resolvedToggleRef: React.RefObject<HTMLDivElement | null>;
    composerInputRef: React.RefObject<HTMLTextAreaElement | null>;
    deleteDialogRef: React.RefObject<HTMLDivElement | null>;
}

interface CardRef {
    list: CommentsListName;
    id: CommentId;
}

function cardKey(list: CommentsListName, id: CommentId): string {
    return `${list}:${String(id)}`;
}

function toRequest(list: CommentsListName, id: CommentId, ids: readonly CommentId[]): HandoffRequest {
    const index = ids.indexOf(id);

    return {
        list,
        id,
        followingIds: index === -1 ? [] : ids.slice(index + 1),
        precedingIds: ids.slice(0, Math.max(index, 0)).reverse(),
    };
}

function isFocusLost(removedCard: HTMLElement | undefined, dialog: HTMLElement | null): boolean {
    const active = document.activeElement;

    return (
        active === null ||
        active === active.ownerDocument.body ||
        !active.isConnected ||
        Boolean(removedCard?.contains(active)) ||
        Boolean(dialog?.contains(active))
    );
}

/**
 * Keeps the keyboard's place when a card the user worked in leaves its list, by the user's action or by a change of
 * `comments`: the focus goes to the next card, the previous one, the toggle of the resolved section and the composer,
 * in this order; a reopened card that was the last resolved one keeps it. A request is dropped once the focus has
 * moved elsewhere while the card is still listed.
 */
export function useFocusHandoff(options: FocusHandoffOptions): FocusHandoff {
    const { order, leavingIds, isDialogOpen } = options;

    const cardElementsRef = useRef(new Map<string, HTMLElement>());
    // The card the focus is in, kept when the card takes the focus away with it as it leaves.
    const focusedCardRef = useRef<CardRef | null>(null);
    const menuButtonsRef = useRef(new Map<CommentId, HTMLButtonElement>());
    const handoffRef = useRef(new Map<string, HandoffRequest>());
    const menuButtonFocusRef = useRef<CommentId | null>(null);
    const orderRef = useRef(order);
    const resolvedToggleRef = useRef<HTMLDivElement | null>(null);
    const composerInputRef = useRef<HTMLTextAreaElement | null>(null);
    const deleteDialogRef = useRef<HTMLDivElement | null>(null);

    const registerCard = useCallback((list: CommentsListName, id: CommentId, element: HTMLElement | null): void => {
        // A card that has left the list is forgotten after the focus has been handed over from it.
        if (element) {
            cardElementsRef.current.set(cardKey(list, id), element);
        }
    }, []);

    const registerMenuButton = useCallback((id: CommentId, element: HTMLButtonElement | null): void => {
        if (element) {
            menuButtonsRef.current.set(id, element);
        } else {
            menuButtonsRef.current.delete(id);
        }
    }, []);

    const requestHandoff = useCallback((list: CommentsListName, id: CommentId, onlyWhenFocused: boolean): void => {
        const card = cardElementsRef.current.get(cardKey(list, id));

        if (onlyWhenFocused && !card?.contains(document.activeElement)) {
            return;
        }

        handoffRef.current.set(cardKey(list, id), toRequest(list, id, orderRef.current[list]));
    }, []);

    const requestMenuButtonFocus = useCallback((id: CommentId): void => {
        menuButtonFocusRef.current = id;
    }, []);

    useEffect(() => {
        const elements = cardElementsRef.current;

        function findCard(node: EventTarget | null): CardRef | null {
            for (const [key, element] of elements) {
                if (node instanceof Node && element.contains(node)) {
                    const list: CommentsListName = key.startsWith('open:') ? 'open' : 'resolved';
                    const id = orderRef.current[list].find((candidate) => cardKey(list, candidate) === key);

                    return id === undefined ? null : { list, id };
                }
            }

            return null;
        }

        function handleFocusIn(event: FocusEvent): void {
            focusedCardRef.current = findCard(event.target);
        }

        // The user sent the focus to the page (a click outside any control) while the card stays listed: forget it.
        function handleFocusOut(event: FocusEvent): void {
            const left = findCard(event.target);

            if (!left || event.relatedTarget) {
                return;
            }

            setTimeout(() => {
                const element = elements.get(cardKey(left.list, left.id));
                // A card that fades out loses the focus once it is hidden; that is not the user leaving it.
                const isFocusTaken =
                    !element?.isConnected ||
                    Boolean(element.closest('[inert]')) ||
                    getComputedStyle(element).visibility === 'hidden';

                if (isFocusTaken || document.activeElement !== document.body) {
                    return;
                }

                if (focusedCardRef.current?.id === left.id) {
                    focusedCardRef.current = null;
                }

                handoffRef.current.delete(cardKey(left.list, left.id));
            });
        }

        document.addEventListener('focusin', handleFocusIn);
        document.addEventListener('focusout', handleFocusOut);

        return (): void => {
            document.removeEventListener('focusin', handleFocusIn);
            document.removeEventListener('focusout', handleFocusOut);
        };
    }, []);

    useEffect(() => {
        const elements = cardElementsRef.current;
        const previousOrder = orderRef.current;

        orderRef.current = order;

        if (isDialogOpen) {
            return;
        }

        // A card with the focus left its list through `comments`, with no request of the user's action. The card was
        // focused last (it may have taken the focus away with it) or still holds the focus (on its way out).
        const focused = focusedCardRef.current;
        const leftCards: CardRef[] = (['open', 'resolved'] as const).flatMap((list) =>
            previousOrder[list].filter((id) => !order[list].includes(id)).map((id) => ({ list, id })),
        );

        for (const { list, id } of leftCards) {
            const key = cardKey(list, id);
            const isFocused =
                (focused?.list === list && focused.id === id) ||
                Boolean(elements.get(key)?.contains(document.activeElement));

            if (isFocused && !handoffRef.current.has(key)) {
                handoffRef.current.set(key, toRequest(list, id, previousOrder[list]));
            }
        }

        if (focused && !order[focused.list].includes(focused.id)) {
            focusedCardRef.current = null;
        }

        if (menuButtonFocusRef.current !== null) {
            const button = menuButtonsRef.current.get(menuButtonFocusRef.current);

            menuButtonFocusRef.current = null;

            if (button?.isConnected) {
                button.focus();
            }
        }

        for (const [key, request] of handoffRef.current) {
            const { list, id } = request;
            const ids = order[list];
            const index = ids.indexOf(id);
            const card = elements.get(key);

            if (index !== -1) {
                if (card?.contains(document.activeElement) || isFocusLost(undefined, null)) {
                    request.followingIds = ids.slice(index + 1);
                    request.precedingIds = ids.slice(0, index).reverse();
                } else {
                    handoffRef.current.delete(key);
                }

                continue;
            }

            handoffRef.current.delete(key);

            if (!isFocusLost(card, deleteDialogRef.current)) {
                continue;
            }

            const isShown = (candidate: CommentId): boolean =>
                ids.includes(candidate) && !(list === 'open' && leavingIds.has(candidate));
            const neighbour = request.followingIds.find(isShown) ?? request.precedingIds.find(isShown);
            const target =
                (neighbour === undefined ? undefined : elements.get(cardKey(list, neighbour))) ??
                resolvedToggleRef.current ??
                (list === 'resolved' ? elements.get(cardKey('open', id)) : undefined) ??
                composerInputRef.current;

            target?.focus({ preventScroll: true });
        }

        for (const key of elements.keys()) {
            const isOpenCard = key.startsWith('open:');
            const ids = isOpenCard ? order.open : order.resolved;

            if (!ids.some((id) => cardKey(isOpenCard ? 'open' : 'resolved', id) === key)) {
                elements.delete(key);
            }
        }
    });

    return {
        registerCard,
        registerMenuButton,
        requestHandoff,
        requestMenuButtonFocus,
        resolvedToggleRef,
        composerInputRef,
        deleteDialogRef,
    };
}
