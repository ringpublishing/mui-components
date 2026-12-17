import React from 'react';
import { CommentsItemRoot } from './slots.js';

interface CommentContainerProps {
    children: React.ReactNode;
    dataTestId: string;
    /** Keeps the buttons visible, for example while the menu they open is open. */
    hasActionsShown?: boolean;
    /** Marks the card as one of a resolved comment for the theme, which draws it like an open one. */
    isMuted?: boolean;
    /** The application is saving a change of the comment. */
    isBusy?: boolean;
    /** Raises the card while its comment is edited. */
    isEditing?: boolean;
    cardRef?: React.Ref<HTMLDivElement>;
}

/**
 * The card of one comment. Its buttons stay in the tab order while hidden, so the keyboard reaches them and shows them
 * by focusing them.
 */
export function CommentContainer(props: CommentContainerProps): React.JSX.Element {
    const {
        children,
        dataTestId,
        hasActionsShown = false,
        isMuted = false,
        isBusy = false,
        isEditing = false,
        cardRef,
    } = props;

    return (
        <CommentsItemRoot
            ref={cardRef}
            component="article"
            variant="outlined"
            // Takes the focus from a card that leaves the list, so the keyboard continues from here.
            tabIndex={-1}
            aria-busy={isBusy || undefined}
            data-testid={dataTestId}
            className="ring-comments2-item"
            ownerState={{ muted: isMuted, actionsShown: hasActionsShown, editing: isEditing }}
        >
            {children}
        </CommentsItemRoot>
    );
}
