import React from 'react';
import { Alert, CircularProgress, IconButton } from '@mui/material';
import { CircleCheck, RotateCcw, Trash2 } from 'lucide-react';
import { useRingDataTestId } from '../../../helpers/hooks/useRingDataTestId.js';
import { getLucideSizeFromFontSize } from '../../../helpers/lucideSize.js';
import { Tooltip } from '../../Atoms/Tooltip/Tooltip.js';
import { Typography } from '../../Atoms/Typography/Typography.js';
import { Accordion } from '../../Molecules/Accordion/Accordion.js';
import { CommentContainer } from './CommentContainer.js';
import { CommentHeader, CommentText } from './CommentItem.js';
import { fillLabel } from './defaultLabels.js';
import {
    CommentsDeleteButton,
    CommentsResolvedList,
    CommentsResolvedSection,
    CommentsResolvedStatus,
    EMPTY_OWNER_STATE,
} from './slots.js';
import type { CommentId } from './commentLists.js';
import type { Comments2CommentProps, Comments2Labels } from './comments2.types.js';
import type { CommentsListName } from './useFocusHandoff.js';

interface ResolvedCommentItemProps {
    comment: Comments2CommentProps;
    labels: Required<Comments2Labels>;
    dataTestIdSuffix?: string;
    registerCard: (list: CommentsListName, id: CommentId, element: HTMLElement | null) => void;
    /** Keeps the Delete button, which takes the focus back when the delete dialog is cancelled. */
    registerDeleteButton: (id: CommentId, element: HTMLButtonElement | null) => void;
    /** Without it there is no Reopen button. */
    onReopen?: (comment: Comments2CommentProps) => void;
    /** Asks to confirm a deletion; without it an own comment has no Delete button. */
    onRequestDelete?: (id: CommentId) => void;
}

/** The card of a resolved comment, with who resolved it and when, Reopen and, on an own comment, Delete. */
function ResolvedCommentItem(props: ResolvedCommentItemProps): React.JSX.Element {
    const { comment, labels, dataTestIdSuffix, registerCard, registerDeleteButton, onReopen, onRequestDelete } = props;
    const isPending = Boolean(comment.isPending);
    const status = comment.resolvedBy ? fillLabel(labels.resolvedBy, { name: comment.resolvedBy }) : labels.resolved;
    const iconSize = getLucideSizeFromFontSize('small');

    const dataTestId = useRingDataTestId('Comments', dataTestIdSuffix, 'item', comment.id);

    const reopenButton = onReopen ? (
        <Tooltip title={labels.reopen}>
            <IconButton
                size="small"
                aria-label={labels.reopen}
                aria-disabled={isPending || undefined}
                data-testid={`${dataTestId}-reopen`}
                onClick={(): void => {
                    if (!isPending) {
                        onReopen(comment);
                    }
                }}
            >
                {isPending ? (
                    <CircularProgress size={iconSize} color="inherit" aria-hidden={true} />
                ) : (
                    <RotateCcw size={iconSize} aria-hidden={true} />
                )}
            </IconButton>
        </Tooltip>
    ) : null;

    const deleteButton =
        comment.isOwner && onRequestDelete ? (
            <Tooltip title={labels.delete}>
                <CommentsDeleteButton
                    ref={(element: HTMLButtonElement | null): void => registerDeleteButton(comment.id, element)}
                    size="small"
                    aria-label={labels.delete}
                    aria-disabled={isPending || undefined}
                    data-testid={`${dataTestId}-delete`}
                    ownerState={{ pending: isPending }}
                    onClick={(): void => {
                        if (!isPending) {
                            onRequestDelete(comment.id);
                        }
                    }}
                >
                    <Trash2 size={iconSize} aria-hidden={true} />
                </CommentsDeleteButton>
            </Tooltip>
        ) : null;

    const actions =
        reopenButton || deleteButton ? (
            <>
                {reopenButton}
                {deleteButton}
            </>
        ) : null;

    return (
        <CommentContainer
            dataTestId={dataTestId}
            isMuted={true}
            hasActionsShown={isPending}
            isBusy={isPending}
            cardRef={(element: HTMLDivElement | null): void => registerCard('resolved', comment.id, element)}
        >
            <CommentHeader comment={comment} labels={labels} dataTestId={dataTestId} actions={actions} />
            <CommentsResolvedStatus ownerState={EMPTY_OWNER_STATE}>
                <CircleCheck size={iconSize} aria-hidden={true} />
                <Typography variant="caption" component="p">
                    {comment.resolvedTime ? `${status} · ${comment.resolvedTime}` : status}
                </Typography>
            </CommentsResolvedStatus>
            <CommentText text={comment.text} labels={labels} dataTestId={dataTestId} isMuted={true} />
            {comment.errorMessage ? <Alert severity="error">{comment.errorMessage}</Alert> : null}
        </CommentContainer>
    );
}

interface ResolvedSectionProps {
    comments: Comments2CommentProps[];
    labels: Required<Comments2Labels>;
    /** Id of the root, `ring-comments[-<suffix>]`. */
    dataTestId: string;
    dataTestIdSuffix?: string;
    prefersReducedMotion: boolean;
    /** Gets the header of the accordion, which expands and collapses the section. */
    toggleRef: React.RefObject<HTMLDivElement | null>;
    registerCard: (list: CommentsListName, id: CommentId, element: HTMLElement | null) => void;
    registerDeleteButton: (id: CommentId, element: HTMLButtonElement | null) => void;
    /** Without it there is no Reopen button. */
    onReopen?: (comment: Comments2CommentProps) => void;
    /** Asks to confirm a deletion; without it there is no Delete button. */
    onRequestDelete?: (id: CommentId) => void;
}

/** The resolved comments in an accordion whose header shows their number; collapsed at first. */
export function ResolvedSection(props: ResolvedSectionProps): React.JSX.Element | null {
    const {
        comments,
        labels,
        dataTestId,
        dataTestIdSuffix,
        prefersReducedMotion,
        toggleRef,
        registerCard,
        registerDeleteButton,
        onReopen,
        onRequestDelete,
    } = props;

    if (comments.length === 0) {
        return null;
    }

    // The section gives the accordion the look of a part of the list (`resolvedSection` of the theme); the accordion
    // keeps its header.
    return (
        <CommentsResolvedSection ownerState={EMPTY_OWNER_STATE}>
            <Accordion
                label={fillLabel(labels.resolvedSection, { count: comments.length })}
                data-testid={`${dataTestId}-resolved`}
                slotProps={{
                    summary: { ref: toggleRef, 'data-testid': `${dataTestId}-resolved-toggle` },
                    // The cards of resolved comments are rendered only while the section is expanded.
                    transition: { unmountOnExit: true, timeout: prefersReducedMotion ? 0 : 'auto' },
                }}
            >
                <CommentsResolvedList ownerState={EMPTY_OWNER_STATE}>
                    {comments.map((comment) => (
                        <li key={comment.id}>
                            <ResolvedCommentItem
                                comment={comment}
                                labels={labels}
                                dataTestIdSuffix={dataTestIdSuffix}
                                registerCard={registerCard}
                                registerDeleteButton={registerDeleteButton}
                                onReopen={onReopen}
                                onRequestDelete={onRequestDelete}
                            />
                        </li>
                    ))}
                </CommentsResolvedList>
            </Accordion>
        </CommentsResolvedSection>
    );
}
