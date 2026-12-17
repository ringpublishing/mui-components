import type React from 'react';
import { CommonComponentProps } from '../../../helpers/commonTypes.js';

/** One comment. Strings that show a date are formatted by the application. */
export interface Comments2CommentProps {
    /** Identifies the comment; it is passed to the callbacks and is part of the comment's `data-testid`. */
    id: string | number;
    /** Text of the comment; line breaks are kept. */
    text: string;
    /** When the comment was written, formatted for display. */
    creationTime: string;
    /** Name of the author. The avatar shows its initials. */
    author: string;
    /** The current user wrote the comment: only then the comment can be edited and deleted. */
    isOwner: boolean;
    /**
     * The comment was edited: `labels.modified` follows `creationTime`.
     * @default false
     */
    isModified?: boolean;
    /**
     * Stable key of the author, such as a user ID, that picks the colour of the avatar whatever the name. Falls back
     * to `author`.
     */
    authorColorKey?: string;
    /**
     * The comment is resolved: it is listed in the collapsible section of resolved comments.
     * @default false
     */
    isResolved?: boolean;
    /** Name of the person who resolved the comment, shown in the resolved section. */
    resolvedBy?: string;
    /** When the comment was resolved, formatted for display. */
    resolvedTime?: string;
    /**
     * The application is saving a change of the comment: its buttons do nothing but stay focusable, an open edit field
     * is read-only and Update shows progress.
     * @default false
     */
    isPending?: boolean;
    /**
     * Error of the last change of the comment, shown on its card, or under its edit field while that is open. Clear it
     * when the user tries again; Cancel hides the error of a failed Update on its own.
     */
    errorMessage?: string;
}

/** Texts of the buttons under the composer and the edit field. */
export interface Comments2ActionsLabels {
    /** Button that closes the composer or the edit field without saving. */
    cancel: string;
    /** Button that adds the comment. */
    add: string;
    /** Button that saves an edited comment. */
    update: string;
}

/** Visible texts; `{count}` in `resolvedSection` and `{name}` in `resolvedBy` are replaced. */
export interface Comments2Labels extends Comments2ActionsLabels {
    /** Placeholder of the composer. */
    placeholder: string;
    /** Label of the field that edits a comment. */
    editing: string;
    /** Marks an edited comment after its date. */
    modified: string;
    /** Label of the composer's field. */
    comment?: string;
    /** Tooltip and accessible name of the button that resolves a comment. */
    resolve?: string;
    /**
     * Tooltip and accessible name of that button once it is pressed, and the status of a resolved comment without
     * `resolvedBy`.
     */
    resolved?: string;
    /** Tooltip and accessible name of the button that reopens a resolved comment. */
    reopen?: string;
    /** Menu item that edits a comment. */
    edit?: string;
    /**
     * Menu item that deletes an open comment, and tooltip and accessible name of the button that deletes a resolved
     * one.
     */
    delete?: string;
    /** Button under a long comment, cut to its first lines, that shows the rest. */
    showMore?: string;
    /** That button once the whole comment is shown. */
    showLess?: string;
    /** Title of the section of resolved comments; `{count}` is replaced with their number. */
    resolvedSection?: string;
    /** Status of a resolved comment whose `resolvedBy` is set; `{name}` is replaced with it. */
    resolvedBy?: string;
    /** Title of the dialog that confirms a deletion. */
    deleteDialogTitle?: string;
    /** Text of the dialog that confirms a deletion. */
    deleteDialogDescription?: string;
    /** Button of the dialog that deletes the comment. */
    deleteDialogConfirm?: string;
    /** Title shown when there are no comments. */
    emptyTitle?: string;
    /** Text under `emptyTitle`. */
    emptyDescription?: string;
    /** Title shown when there are no open comments and some resolved ones. */
    allResolvedTitle?: string;
    /** Text under `allResolvedTitle`. */
    allResolvedDescription?: string;
    /** Shown without `comments` when the promise of `onAdd` rejects or `api.setError` gets a blank message. */
    addError?: string;
    /** Shown without `comments` when the promise of `onUpdate` rejects or `api.setError` gets a blank message. */
    updateError?: string;
    /** Shown without `comments` when the promise of `onDelete` rejects or `api.setError` gets a blank message. */
    deleteError?: string;
}

/** Accessible names of controls without a visible text. */
export interface Comments2AriaLabels {
    /** Icon button that opens the menu of an own comment. A blank value counts as not provided. */
    moreActions?: string;
}

/** Identifier of a comment as the callbacks of `UncontrolledComments2Props` receive it. */
export type Comments2CommentIdProp = string | number | null;

/** Ends the pending state of adding a comment. */
export interface Comments2OnAddApi {
    /** Shows the added comment at the top of the list and closes the composer. */
    addComment: (comment: Comments2CommentProps) => void;
    /** Keeps the composer open with the message under the field. */
    setError: (errorMessage: string) => void;
}

/** Ends the pending state of editing a comment. */
export interface Comments2OnUpdateApi {
    /** Saves the new text and marks the comment edited, then merges the data. */
    updateComment: (updatedData: Partial<Comments2CommentProps>) => void;
    /** Keeps the edit field open with the message under it. */
    setError: (errorMessage: string) => void;
}

/** Ends the pending state of deleting a comment. */
export interface Comments2OnDeleteApi {
    /** Removes the comment. */
    deleteComment: () => void;
    /** Shows the message on the comment. */
    setError: (errorMessage: string) => void;
}

/** Called with the text of a new comment, without spaces at the ends. */
export type Comments2OnAddType = (text: string, api: Comments2OnAddApi) => Promise<void>;
/** Called with the id of an edited comment and its new text, without spaces at the ends. */
export type Comments2OnUpdateType = (
    id: Comments2CommentIdProp,
    text: string,
    api: Comments2OnUpdateApi,
) => Promise<void>;
/** Called with the id of a comment whose deletion was confirmed. */
export type Comments2OnDeleteType = (id: Comments2CommentIdProp, api: Comments2OnDeleteApi) => Promise<void>;

export interface Comments2BaseProps extends CommonComponentProps {
    /** Visible texts, merged over English defaults. */
    labels?: Partial<Comments2Labels>;
    /** Accessible names of controls without a visible text, merged over English defaults. */
    ariaLabels?: Comments2AriaLabels;
    /**
     * Number of characters, not counting spaces at the ends, the composer and the edit field need to save.
     * @default 1
     */
    minLength?: number;
    /**
     * Hides the composer.
     * @default false
     */
    disableCreatePanel?: boolean;
}

/**
 * The application holds the comments and shows the progress of its requests through `isPending`, `errorMessage`,
 * `isAdding` and `addErrorMessage`. The callbacks report what the user did; what they return is ignored.
 */
export interface ControlledComments2Props extends Comments2BaseProps {
    /** All comments, open and resolved, in the order they are shown in. */
    comments: Comments2CommentProps[];
    /**
     * Called with the text of a new comment, without spaces at the ends; without it there is no composer. Set
     * `isAdding` in the same update, or pass it `isPending` of a TanStack Query mutation, to keep the composer open
     * until the comment is saved; otherwise it closes at once, and an `addErrorMessage` that comes later opens it again
     * with the text.
     */
    onAdd?: (text: string) => void;
    /**
     * Called with the id of an edited own comment and its new text, without spaces at the ends; without it the menu
     * has no Edit. Set the comment's `isPending` in the same update, or pass it `isPending` of a TanStack Query
     * mutation, to keep the edit field open until the text is saved; otherwise it closes at once. When the comment
     * gets an `errorMessage` after that, Edit starts from the text that was not saved.
     */
    onUpdate?: (id: Comments2CommentProps['id'], text: string) => void;
    /**
     * Called with the id of an own comment once its deletion is confirmed in a dialog, which then closes; without it
     * there is no Delete, in the menu of an open comment or as a button of a resolved one.
     */
    onDelete?: (id: Comments2CommentProps['id']) => void;
    /**
     * Called with the id of a comment the user resolves; without it there is no Resolve button. Resolve stays pressed
     * until `comments` marks the comment `isResolved` or leaves it out, and the comment then fades out and collapses,
     * 600 ms after the click at the earliest; a new `errorMessage`, or `isPending` ending while it is open, releases it.
     */
    onResolve?: (id: Comments2CommentProps['id']) => void;
    /**
     * Called with the id of a resolved comment the user reopens; without it there is no Reopen button. The comment
     * moves to the open ones when `comments` marks it open.
     */
    onReopen?: (id: Comments2CommentProps['id']) => void;
    /**
     * A comment from the composer is being saved: the field is read-only and Add shows progress. When it ends, the
     * composer closes, unless `addErrorMessage` is set.
     * @default false
     */
    isAdding?: boolean;
    /** Error of adding a comment, shown under the composer's field; the composer keeps its text while it is set. */
    addErrorMessage?: string;
    initialComments?: never;
}

/** The component holds the comments and changes them through the `api` its callbacks receive. */
export interface Comments2Props extends Comments2BaseProps {
    /**
     * Comments on the first render, open and resolved, in the order they are shown in.
     * @default []
     */
    initialComments?: Comments2CommentProps[];
    /**
     * Called when a comment is added; without it there is no composer. The composer closes on `api.addComment` or when
     * the promise fulfils, and shows the message of `api.setError`, or `labels.addError` when the promise rejects; an
     * `api.addComment` after the promise has fulfilled still adds the comment.
     */
    onAdd?: Comments2OnAddType;
    /**
     * Called when an own comment is edited; without it the menu has no Edit. The edit field waits for
     * `api.updateComment`, `api.setError` or the promise: when the promise fulfils, the new text is saved.
     */
    onUpdate?: Comments2OnUpdateType;
    /**
     * Called when the deletion of an own comment is confirmed in a dialog; without it there is no Delete, in the menu
     * of an open comment or as a button of a resolved one. The comment waits for `api.deleteComment`, `api.setError`
     * or the promise: when the promise fulfils, it is removed.
     */
    onDelete?: Comments2OnDeleteType;
    comments?: never;
    onResolve?: never;
    onReopen?: never;
    isAdding?: never;
    addErrorMessage?: never;
}

/** Props of the mode in which the component holds the comments: another name for `Comments2Props`. */
export type UncontrolledComments2Props = Comments2Props;

/** Props of either mode, for a wrapper that passes them on to `Comments2`. */
export type AnyComments2Props = ControlledComments2Props | Comments2Props;

// Types below are internal to the component.

/**
 * What the comments show and whom they tell what the user did: the controlled props, or what the component makes of
 * the uncontrolled ones.
 */
export interface CommentsDisplayProps extends Pick<
    ControlledComments2Props,
    'comments' | 'onAdd' | 'onUpdate' | 'onDelete' | 'onResolve' | 'onReopen' | 'isAdding' | 'addErrorMessage'
> {
    /**
     * Called when the user closes the composer (without an id) or opens or closes the edit field or the delete dialog
     * of a comment: an error the component shows on its own goes away.
     */
    onDismissError?: (id?: Comments2CommentProps['id']) => void;
}

export type ResolvePhase = 'confirm' | 'fade' | 'collapse';

export interface CommentActionsProps {
    onCancel: () => void;
    onSubmit: () => void;
    cancelLabel: string;
    submitLabel: string;
    isSubmitDisabled: boolean;
    isPending: boolean;
    dataTestId: string;
}

export type HandleTextChangeType = (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void;
