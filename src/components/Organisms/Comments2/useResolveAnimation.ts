import { useCallback, useEffect, useRef, useState } from 'react';
import { useTheme, type Theme } from '@mui/material';
import type { CommentId, ResolvingEntry, ResolvingRegistry } from './commentLists.js';
import type { Comments2CommentProps } from './comments2.types.js';

/** Time the pressed Resolve button is shown at least before the comment fades out. */
export const RESOLVE_CONFIRM_DURATION = 600;

export interface ResolveDurations {
    /** Time the comment takes to fade out. */
    fade: number;
    /** Time the comment takes to collapse once it has faded out. */
    collapse: number;
}

/**
 * How long a resolved comment fades out and collapses: `shortest` and `shorter` of `theme.transitions.duration`, 0 with
 * reduced motion.
 */
export function getResolveDurations(theme: Theme, prefersReducedMotion: boolean): ResolveDurations {
    if (prefersReducedMotion) {
        return { fade: 0, collapse: 0 };
    }

    return { fade: theme.transitions.duration.shortest, collapse: theme.transitions.duration.shorter };
}

interface ResolveState extends ResolvingEntry {
    /** `RESOLVE_CONFIRM_DURATION` has passed since the click. */
    isConfirmShown: boolean;
    /** The comment has been pending since the click. */
    hasBeenPending: boolean;
    /** Since the click `comments` has marked the comment resolved or left it out. */
    hasBeenSettled: boolean;
    /**
     * Since the click the comment has been without `errorMessage` or had one other than at the click, so an
     * `errorMessage` now is a new one.
     */
    isErrorArmed: boolean;
}

/** Returns the new state, or null to drop it. */
type ResolveChange = (state: ResolveState) => ResolveState | null;

export interface ResolveAnimation {
    /** The comments the user resolved here that have not collapsed yet. */
    resolving: ResolvingRegistry;
    /** Shows `comment` resolved; `precedingIds` are the open comments above it, the nearest first. */
    startResolving: (comment: Comments2CommentProps, precedingIds: CommentId[]) => void;
}

function isSettled(comments: readonly Comments2CommentProps[], id: CommentId): boolean {
    const live = comments.find((comment) => comment.id === id);

    return !live || Boolean(live.isResolved);
}

/**
 * The comments the user resolves: each shows the pressed button for at least `RESOLVE_CONFIRM_DURATION` and until
 * `comments` marks it resolved or leaves it out, then fades out and collapses. A new `errorMessage`, `isPending` ending
 * while the comment is open, or the comment open again after `comments` resolved it ends this, and the comment is
 * shown as before.
 */
export function useResolveAnimation(
    comments: readonly Comments2CommentProps[],
    prefersReducedMotion: boolean,
): ResolveAnimation {
    const theme = useTheme();
    const durations = getResolveDurations(theme, prefersReducedMotion);

    const timersRef = useRef(new Map<CommentId, ReturnType<typeof setTimeout>[]>());
    // Read by the timers, which outlive the render that started them.
    const commentsRef = useRef(comments);
    const durationsRef = useRef(durations);

    const [resolving, setResolving] = useState<ReadonlyMap<CommentId, ResolveState>>(() => new Map());

    // An id without a state is left alone.
    const changeState = useCallback((id: CommentId, change: ResolveChange): void => {
        setResolving((previous) => {
            const state = previous.get(id);

            if (!state) {
                return previous;
            }

            const next = new Map(previous);
            const changed = change(state);

            if (changed) {
                next.set(id, changed);
            } else {
                next.delete(id);
            }

            return next;
        });
    }, []);

    const cancelTimers = useCallback((id: CommentId): void => {
        timersRef.current.get(id)?.forEach(clearTimeout);
        timersRef.current.delete(id);
    }, []);

    const schedule = useCallback(
        (id: CommentId, steps: Array<{ delay: number; run: () => void }>): void => {
            cancelTimers(id);
            timersRef.current.set(
                id,
                steps.map(({ delay, run }) => setTimeout(run, delay)),
            );
        },
        [cancelTimers],
    );

    const startFading = useCallback(
        (id: CommentId): void => {
            const { fade: fadeDuration, collapse: collapseDuration } = durationsRef.current;

            if (fadeDuration + collapseDuration === 0) {
                cancelTimers(id);
                changeState(id, () => null);

                return;
            }

            changeState(id, (state) => ({ ...state, phase: 'fade' }));
            schedule(id, [
                { delay: fadeDuration, run: () => changeState(id, (state) => ({ ...state, phase: 'collapse' })) },
                { delay: fadeDuration + collapseDuration, run: () => changeState(id, () => null) },
            ]);
        },
        [cancelTimers, changeState, schedule],
    );

    const startResolving = useCallback(
        (comment: Comments2CommentProps, precedingIds: CommentId[]): void => {
            const { id } = comment;

            setResolving((previous) =>
                new Map(previous).set(id, {
                    snapshot: comment,
                    precedingIds,
                    phase: 'confirm',
                    isConfirmShown: false,
                    hasBeenPending: Boolean(comment.isPending),
                    hasBeenSettled: false,
                    isErrorArmed: !comment.errorMessage,
                }),
            );
            schedule(id, [
                {
                    delay: RESOLVE_CONFIRM_DURATION,
                    run: (): void => {
                        if (isSettled(commentsRef.current, id)) {
                            startFading(id);
                        } else {
                            changeState(id, (state) => ({ ...state, isConfirmShown: true }));
                        }
                    },
                },
            ]);
        },
        [changeState, schedule, startFading],
    );

    useEffect(() => {
        commentsRef.current = comments;
        durationsRef.current = durations;
    });

    useEffect(() => {
        if (resolving.size === 0) {
            return;
        }

        const liveById = new Map(comments.map((comment) => [comment.id, comment]));

        for (const [id, state] of resolving) {
            const live = liveById.get(id);

            if (!live || live.isResolved) {
                if (state.phase === 'confirm' && state.isConfirmShown) {
                    startFading(id);
                }

                if (!state.hasBeenSettled || (live?.isPending && !state.hasBeenPending)) {
                    changeState(id, (current) => ({
                        ...current,
                        hasBeenSettled: true,
                        hasBeenPending: current.hasBeenPending || Boolean(live?.isPending),
                    }));
                }

                continue;
            }

            const hasBeenPending = state.hasBeenPending || Boolean(live.isPending);
            const isErrorArmed = state.isErrorArmed || live.errorMessage !== state.snapshot.errorMessage;

            // Open again after `comments` resolved it: the application undid its resolution.
            if (state.hasBeenSettled || (isErrorArmed && live.errorMessage) || (hasBeenPending && !live.isPending)) {
                cancelTimers(id);
                changeState(id, () => null);
            } else if (hasBeenPending !== state.hasBeenPending || isErrorArmed !== state.isErrorArmed) {
                changeState(id, (current) => ({ ...current, hasBeenPending, isErrorArmed }));
            }
        }
    }, [comments, resolving, cancelTimers, changeState, startFading]);

    useEffect(() => {
        const timers = timersRef.current;

        return () => {
            timers.forEach((ids) => ids.forEach(clearTimeout));
            timers.clear();
        };
    }, []);

    return { resolving, startResolving };
}
