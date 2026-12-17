import React, { useMemo, useRef, useState } from 'react';
import classNames from 'classnames';
import { usePrefersReducedMotion } from '../../../helpers/hooks/usePrefersReducedMotion.js';
import { useRingDataTestId } from '../../../helpers/hooks/useRingDataTestId.js';
import { resolveMoreActionsAriaLabel } from '../../../helpers/moreActionsAriaLabel.js';
import type { CommentItemSharedProps } from './CommentItem.js';
import { CommentsList } from './CommentsList.js';
import { CreatePanel } from './CreatePanel.js';
import { DeleteCommentDialog } from './DeleteCommentDialog.js';
import { ResolvedSection } from './ResolvedSection.js';
import { CommentsRoot, EMPTY_OWNER_STATE } from './slots.js';
import { deriveCommentLists, type CommentId } from './commentLists.js';
import { mergeCommentsLabels } from './defaultLabels.js';
import { useFocusHandoff } from './useFocusHandoff.js';
import { useResolveAnimation } from './useResolveAnimation.js';
import { useUncontrolledComments } from './useUncontrolledComments.js';
import type {
    Comments2CommentProps,
    CommentsDisplayProps,
    AnyComments2Props,
    Comments2Props,
    ControlledComments2Props,
} from './comments2.types.js';

export const defaultValues = {
    minLength: 1,
    comments: [],
    disableCreatePanel: false,
};

// What the uncontrolled mode starts from while `comments` is given.
const NO_UNCONTROLLED_PROPS: Comments2Props = {};

/**
 * A thread of comments: a composer, the open comments, which can be resolved and, when the user's own, edited and
 * deleted from a menu, and a collapsible section of resolved ones, which can be reopened and, when the user's own,
 * deleted. With `comments` the application holds the comments and shows the progress of its requests through props;
 * with `initialComments` the component holds them, without Resolve and Reopen.
 */
export function Comments2(props: ControlledComments2Props): React.JSX.Element;
export function Comments2(props: Comments2Props): React.JSX.Element;
// Takes a value typed as the whole union, such as the props a wrapper passes on.
export function Comments2(props: AnyComments2Props): React.JSX.Element;

export function Comments2(props: AnyComments2Props): React.JSX.Element {
    const {
        sx,
        className,
        labels: labelsProp,
        ariaLabels,
        minLength = defaultValues.minLength,
        disableCreatePanel = defaultValues.disableCreatePanel,
        dataTestIdSuffix,
    } = props;
    const isControlled = props.comments !== undefined;

    const [editingId, setEditingId] = useState<CommentId | null>(null);
    const [editingText, setEditingText] = useState('');
    // The text of the last Update of each comment and the text it replaces: Edit after a failed Update starts from it.
    const submittedEditsRef = useRef(new Map<CommentId, { text: string; replacedText: string; hasFailed: boolean }>());
    const [deleteRequestId, setDeleteRequestId] = useState<CommentId | null>(null);

    const labels = useMemo(() => mergeCommentsLabels(labelsProp), [labelsProp]);

    const uncontrolled = useUncontrolledComments(
        isControlled ? NO_UNCONTROLLED_PROPS : (props as Comments2Props),
        labels,
    );
    const display: CommentsDisplayProps = isControlled ? (props as ControlledComments2Props) : uncontrolled;
    const {
        comments,
        onAdd,
        onUpdate,
        onDelete,
        onResolve,
        onReopen,
        isAdding = false,
        addErrorMessage,
        onDismissError,
    } = display;

    const prefersReducedMotion = usePrefersReducedMotion();
    const { resolving, startResolving } = useResolveAnimation(comments, prefersReducedMotion);
    const lists = useMemo(() => deriveCommentLists(comments, resolving), [comments, resolving]);
    const order = useMemo(
        () => ({
            open: lists.open.map((item) => item.comment.id),
            resolved: lists.resolved.map((comment) => comment.id),
        }),
        [lists],
    );
    const leavingIds = useMemo(() => new Set(resolving.keys()), [resolving]);
    const focus = useFocusHandoff({ order, leavingIds, isDialogOpen: deleteRequestId !== null });
    // Test ids keep the `ring-comments` prefix of `Comments`.
    const dataTestId = useRingDataTestId('Comments', dataTestIdSuffix);

    // An edit field or a dialog whose comment has gone closes.
    if (editingId !== null && !order.open.includes(editingId)) {
        setEditingId(null);
    }

    if (deleteRequestId !== null && !comments.some((comment) => comment.id === deleteRequestId)) {
        setDeleteRequestId(null);
    }

    function handleResolve(comment: Comments2CommentProps): void {
        if (!onResolve || resolving.has(comment.id)) {
            return;
        }

        const index = order.open.indexOf(comment.id);

        focus.requestHandoff('open', comment.id, true);
        startResolving(comment, order.open.slice(0, Math.max(index, 0)).reverse());
        onResolve(comment.id);
    }

    function handleReopen(comment: Comments2CommentProps): void {
        focus.requestHandoff('resolved', comment.id, true);
        onReopen?.(comment.id);
    }

    function handleUpdate(id: CommentId, text: string): void {
        const replacedText = comments.find((comment) => comment.id === id)?.text ?? '';

        submittedEditsRef.current.set(id, { text, replacedText, hasFailed: false });
        onUpdate?.(id, text);
    }

    function handleStartEditing(id: CommentId): void {
        const comment = comments.find((item) => item.id === id);
        const currentText = comment?.text ?? '';
        const submitted = submittedEditsRef.current.get(id);

        // Opening the field may dismiss the error, so the failure is kept with the text.
        if (submitted && comment?.errorMessage) {
            submitted.hasFailed = true;
        }

        const isUnsaved = submitted?.hasFailed && submitted.replacedText === currentText;

        setEditingText(submitted && isUnsaved ? submitted.text : currentText);
        onDismissError?.(id);
        setEditingId(id);
    }

    function handleStopEditing(isCanceled: boolean): void {
        if (editingId !== null) {
            if (isCanceled) {
                submittedEditsRef.current.delete(editingId);
            }

            onDismissError?.(editingId);
        }

        setEditingId(null);
    }

    function handleRequestDelete(id: CommentId): void {
        onDismissError?.(id);
        // The focus is in the dialog: once it has closed and the comment has left the list, it moves to a neighbour.
        focus.requestHandoff(order.resolved.includes(id) ? 'resolved' : 'open', id, false);
        setDeleteRequestId(id);
    }

    function handleCancelDelete(): void {
        if (deleteRequestId !== null) {
            focus.requestMenuButtonFocus(deleteRequestId);
        }

        setDeleteRequestId(null);
    }

    function handleConfirmDelete(): void {
        if (deleteRequestId === null) {
            return;
        }

        focus.requestMenuButtonFocus(deleteRequestId);
        setDeleteRequestId(null);
        onDelete?.(deleteRequestId);
    }

    const itemProps: CommentItemSharedProps = {
        labels,
        moreActionsAriaLabel: resolveMoreActionsAriaLabel(ariaLabels?.moreActions),
        minLength,
        dataTestIdSuffix,
        editingId,
        editingText,
        registerCard: focus.registerCard,
        registerMenuButton: focus.registerMenuButton,
        onResolve: onResolve ? handleResolve : undefined,
        onStartEditing: onUpdate ? handleStartEditing : undefined,
        onStopEditing: handleStopEditing,
        onUpdate: onUpdate ? handleUpdate : undefined,
        onRequestDelete: onDelete ? handleRequestDelete : undefined,
    };

    return (
        <>
            <CommentsRoot
                className={classNames('ring-comments2', className)}
                data-testid={dataTestId}
                sx={sx}
                ownerState={EMPTY_OWNER_STATE}
            >
                {disableCreatePanel || !onAdd ? null : (
                    <CreatePanel
                        labels={labels}
                        minLength={minLength}
                        dataTestId={dataTestId}
                        inputRef={focus.composerInputRef}
                        isAdding={isAdding}
                        errorMessage={addErrorMessage}
                        onAdd={onAdd}
                        onClose={(): void => onDismissError?.()}
                    />
                )}
                <CommentsList
                    items={lists.open}
                    hasResolved={lists.resolved.length > 0}
                    prefersReducedMotion={prefersReducedMotion}
                    dataTestId={dataTestId}
                    dataTestIdSuffix={dataTestIdSuffix}
                    itemProps={itemProps}
                />
                <ResolvedSection
                    comments={lists.resolved}
                    labels={labels}
                    dataTestId={dataTestId}
                    dataTestIdSuffix={dataTestIdSuffix}
                    prefersReducedMotion={prefersReducedMotion}
                    toggleRef={focus.resolvedToggleRef}
                    registerCard={focus.registerCard}
                    registerDeleteButton={focus.registerMenuButton}
                    onReopen={onReopen ? handleReopen : undefined}
                    onRequestDelete={onDelete ? handleRequestDelete : undefined}
                />
            </CommentsRoot>
            <DeleteCommentDialog
                isOpen={deleteRequestId !== null}
                labels={labels}
                dataTestId={dataTestId}
                dialogRef={focus.deleteDialogRef}
                onCancel={handleCancelDelete}
                onConfirm={handleConfirmDelete}
            />
        </>
    );
}
