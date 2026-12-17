import React, { useState } from 'react';
import { Collapse, Fade, useTheme } from '@mui/material';
import { CommentItem, type CommentItemSharedProps } from './CommentItem.js';
import { CommentsEmptyState } from './CommentsEmptyState.js';
import { CommentsListItem, CommentsListRoot, EMPTY_OWNER_STATE } from './slots.js';
import { useLeavingComments, type LeavePhase } from './useLeavingComments.js';
import { getResolveDurations } from './useResolveAnimation.js';
import type { CommentId, OpenListItem } from './commentLists.js';
import type { ResolvePhase } from './comments2.types.js';

interface CommentsListProps {
    items: OpenListItem[];
    /** There are resolved comments, so an empty list says that all of them are resolved. */
    hasResolved: boolean;
    prefersReducedMotion: boolean;
    /** Id of the root, `ring-comments[-<suffix>]`. */
    dataTestId: string;
    dataTestIdSuffix?: string;
    itemProps: CommentItemSharedProps;
}

function isFadedOut(phase: ResolvePhase | LeavePhase | undefined): boolean {
    return phase === 'fade' || phase === 'collapse';
}

/** A card on its way out takes no focus, clicks or screen reader attention. */
function setLeaving(element: HTMLDivElement | null, isLeaving: boolean): void {
    if (element) {
        element.inert = isLeaving;
    }
}

/**
 * The open comments, or the empty state; a new comment expands and fades in. A comment that leaves fades out, then
 * collapses with the gap under it, so the comments below move up once and do not jump.
 */
export function CommentsList(props: CommentsListProps): React.JSX.Element {
    const { items, hasResolved, prefersReducedMotion, dataTestId, dataTestIdSuffix, itemProps } = props;
    const theme = useTheme();
    const durations = getResolveDurations(theme, prefersReducedMotion);
    const { shown, onFadedOut, onCollapsed } = useLeavingComments(items, !prefersReducedMotion);
    // The comments shown at first are there already; any later one is new and comes in.
    const [initialIds] = useState(() => new Set<CommentId>(items.map((item) => item.comment.id)));

    if (shown.length === 0) {
        return (
            <CommentsEmptyState
                title={hasResolved ? itemProps.labels.allResolvedTitle : itemProps.labels.emptyTitle}
                description={hasResolved ? itemProps.labels.allResolvedDescription : itemProps.labels.emptyDescription}
                isAllResolved={hasResolved}
                dataTestId={dataTestId}
                dataTestIdSuffix={dataTestIdSuffix}
            />
        );
    }

    return (
        // Each item carries the gap above it inside the part that collapses, and the list takes back the first one.
        <CommentsListRoot ownerState={EMPTY_OWNER_STATE}>
            {shown.map(({ comment, resolvePhase, leavePhase }) => {
                const phase = resolvePhase ?? leavePhase;
                const isNew = !initialIds.has(comment.id);

                return (
                    <Collapse
                        key={comment.id}
                        component="li"
                        in={phase !== 'collapse'}
                        // Collapse hands `appear` to its Transition, but its props type leaves it out.
                        {...({ appear: isNew } as object)}
                        timeout={durations.collapse}
                        easing={theme.transitions.easing.easeInOut}
                        onExited={leavePhase ? (): void => onCollapsed(comment.id) : undefined}
                    >
                        <CommentsListItem ownerState={EMPTY_OWNER_STATE}>
                            <Fade
                                in={!isFadedOut(phase)}
                                appear={isNew}
                                timeout={durations.fade}
                                easing={theme.transitions.easing.easeOut}
                                onExited={leavePhase ? (): void => onFadedOut(comment.id) : undefined}
                            >
                                <div
                                    ref={(element): void => setLeaving(element, Boolean(leavePhase))}
                                    aria-hidden={leavePhase ? true : undefined}
                                >
                                    <CommentItem comment={comment} resolvePhase={resolvePhase} {...itemProps} />
                                </div>
                            </Fade>
                        </CommentsListItem>
                    </Collapse>
                );
            })}
        </CommentsListRoot>
    );
}
