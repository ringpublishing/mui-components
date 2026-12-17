import React, { useEffect, useId, useRef, useState } from 'react';
import { Alert, TextField } from '@mui/material';
import { CircleCheck } from 'lucide-react';
import { useRingDataTestId } from '../../../helpers/hooks/useRingDataTestId.js';
import { getLucideSizeFromFontSize } from '../../../helpers/lucideSize.js';
import { Avatar } from '../../Atoms/Avatar/Avatar.js';
import { Tooltip } from '../../Atoms/Tooltip/Tooltip.js';
import { Typography } from '../../Atoms/Typography/Typography.js';
import { CommentActions } from './CommentActions.js';
import { CommentContainer } from './CommentContainer.js';
import { CommentMenu } from './CommentMenu.js';
import {
    COMMENT_ACTIONS_CLASS,
    CommentsActions,
    CommentsAvatar,
    CommentsDetails,
    CommentsEditForm,
    CommentsHeader,
    CommentsHeaderText,
    CommentsResolveButton,
    CommentsText,
    CommentsTextToggle,
    EMPTY_OWNER_STATE,
} from './slots.js';
import { returnFocus } from './returnFocus.js';
import { isSubmitShortcut } from './submitShortcut.js';
import { useSubmitOutcome } from './useSubmitOutcome.js';
import type { CommentId } from './commentLists.js';
import type { Comments2CommentProps, Comments2Labels, HandleTextChangeType, ResolvePhase } from './comments2.types.js';
import type { CommentsListName } from './useFocusHandoff.js';

const MAX_FIELD_ROWS = 8;

/** What every open card gets from the list. */
export interface CommentItemSharedProps {
    labels: Required<Comments2Labels>;
    moreActionsAriaLabel: string;
    minLength: number;
    dataTestIdSuffix?: string;
    /** Id of the comment whose edit field is open. */
    editingId: CommentId | null;
    /** The text the edit field starts with. */
    editingText: string;
    registerCard: (list: CommentsListName, id: CommentId, element: HTMLElement | null) => void;
    registerMenuButton: (id: CommentId, element: HTMLButtonElement | null) => void;
    /** Without it there is no Resolve button. */
    onResolve?: (comment: Comments2CommentProps) => void;
    /** Opens the edit field; without it the menu has no Edit. */
    onStartEditing?: (id: CommentId) => void;
    /** Closes the edit field. */
    onStopEditing: (isCanceled: boolean) => void;
    /** Saves an edited text, without spaces at the ends. */
    onUpdate?: (id: CommentId, text: string) => void;
    /** Asks to confirm a deletion; without it the menu has no Delete. */
    onRequestDelete?: (id: CommentId) => void;
}

interface CommentItemProps extends CommentItemSharedProps {
    comment: Comments2CommentProps;
    /** Phase of the resolve animation, when the user is resolving the comment. */
    resolvePhase?: ResolvePhase;
}

interface CommentHeaderProps {
    comment: Comments2CommentProps;
    labels: Required<Comments2Labels>;
    dataTestId: string;
    /** Buttons shown on hover and on focus. */
    actions?: React.ReactNode;
}

/** Avatar, author and date of a comment, with its buttons on the right. */
export function CommentHeader(props: CommentHeaderProps): React.JSX.Element {
    const { comment, labels, dataTestId, actions } = props;
    const details = comment.isModified ? `${comment.creationTime} · ${labels.modified}` : comment.creationTime;

    return (
        <CommentsHeader ownerState={EMPTY_OWNER_STATE}>
            {/* The author's name follows as text, so the avatar is not announced a second time. */}
            <CommentsAvatar aria-hidden={true} ownerState={EMPTY_OWNER_STATE}>
                <Avatar
                    name={comment.author}
                    colorKey={comment.authorColorKey}
                    size="small"
                    dataTestId={`${dataTestId}-avatar`}
                />
            </CommentsAvatar>
            <CommentsHeaderText ownerState={EMPTY_OWNER_STATE}>
                <Typography variant="subtitle2" component="p" enableOverflow={true}>
                    {comment.author}
                </Typography>
                <CommentsDetails variant="caption" component="p" ownerState={EMPTY_OWNER_STATE}>
                    {details}
                </CommentsDetails>
            </CommentsHeaderText>
            {actions ? (
                <CommentsActions className={COMMENT_ACTIONS_CLASS} ownerState={EMPTY_OWNER_STATE}>
                    {actions}
                </CommentsActions>
            ) : null}
        </CommentsHeader>
    );
}

interface CommentTextProps {
    text: string;
    labels: Required<Comments2Labels>;
    /** Id of the comment's card. */
    dataTestId: string;
    /** Marks the text as one of a resolved comment for the theme, which draws it like an open one. */
    isMuted?: boolean;
}

/** Whether the text box shows less than its whole text. */
function isTextCut(element: HTMLElement): boolean {
    return element.scrollHeight > element.clientHeight;
}

/**
 * Text of a comment; line breaks are kept and a long word wraps. A long text shows its first lines, as many as the
 * theme sets, with a button that shows the rest and then hides it again.
 */
export function CommentText(props: CommentTextProps): React.JSX.Element {
    const { text, labels, dataTestId, isMuted = false } = props;

    const textRef = useRef<HTMLParagraphElement | null>(null);
    const textId = useId();

    const [isExpanded, setIsExpanded] = useState(false);
    const [isCut, setIsCut] = useState(false);

    // Measured while the text is clamped, again when it changes or its box is resized; expanded, it keeps its button.
    useEffect(() => {
        const element = textRef.current;

        if (!element || isExpanded) {
            return undefined;
        }

        setIsCut(isTextCut(element));

        if (typeof ResizeObserver === 'undefined') {
            return undefined;
        }

        const observer = new ResizeObserver(() => setIsCut(isTextCut(element)));

        observer.observe(element);

        return (): void => observer.disconnect();
    }, [text, isExpanded]);

    return (
        <>
            <CommentsText
                ref={textRef}
                id={textId}
                variant="body2"
                component="p"
                ownerState={{ muted: isMuted, clamped: !isExpanded }}
            >
                {text}
            </CommentsText>
            {isCut ? (
                <CommentsTextToggle
                    variant="text"
                    size="small"
                    aria-expanded={isExpanded}
                    aria-controls={textId}
                    data-testid={`${dataTestId}-text-toggle`}
                    ownerState={EMPTY_OWNER_STATE}
                    onClick={(): void => setIsExpanded((expanded) => !expanded)}
                >
                    {isExpanded ? labels.showLess : labels.showMore}
                </CommentsTextToggle>
            ) : null}
        </>
    );
}

interface ResolveButtonProps {
    comment: Comments2CommentProps;
    labels: Required<Comments2Labels>;
    dataTestId: string;
    resolvePhase?: ResolvePhase;
    onResolve: (comment: Comments2CommentProps) => void;
}

function ResolveButton(props: ResolveButtonProps): React.JSX.Element {
    const { comment, labels, dataTestId, resolvePhase, onResolve } = props;
    // Pressed, the button stays focusable, so the keyboard does not lose its place while the comment fades out.
    const isResolving = resolvePhase !== undefined;
    const isPending = Boolean(comment.isPending);
    const label = isResolving ? labels.resolved : labels.resolve;

    return (
        <Tooltip title={label}>
            <CommentsResolveButton
                size="small"
                aria-label={label}
                aria-disabled={isResolving || isPending || undefined}
                data-testid={`${dataTestId}-resolve`}
                ownerState={{ resolving: isResolving, pending: isPending }}
                onClick={(): void => {
                    if (!isResolving && !isPending) {
                        onResolve(comment);
                    }
                }}
            >
                <CircleCheck size={getLucideSizeFromFontSize('small')} aria-hidden={true} />
            </CommentsResolveButton>
        </Tooltip>
    );
}

interface EditCommentFormProps {
    comment: Comments2CommentProps;
    labels: Required<Comments2Labels>;
    minLength: number;
    dataTestId: string;
    /** Error shown under the field; the one the comment has may be dismissed. */
    errorMessage?: string;
    /** The text the field starts with. */
    initialText: string;
    onUpdate: (id: CommentId, text: string) => void;
    onDone: () => void;
    /** `hasFailed`: an Update of this form has failed. */
    onCancel: (hasFailed: boolean) => void;
}

/**
 * The edit field and its buttons; Cmd+Enter or Ctrl+Enter in the field saves like Update. After Update it waits while
 * the comment is pending, then closes, unless the comment has an `errorMessage`, which it shows under the field.
 */
function EditCommentForm(props: EditCommentFormProps): React.JSX.Element {
    const { comment, labels, minLength, dataTestId, errorMessage, initialText, onUpdate, onDone, onCancel } = props;
    const isPending = Boolean(comment.isPending);

    const inputRef = useRef<HTMLTextAreaElement>(null);
    const isCursorPlacedRef = useRef(false);

    const [text, setText] = useState(initialText);
    const [hasUpdateFailed, setHasUpdateFailed] = useState(false);

    const trimmedText = text.trim();
    const isSubmitDisabled = trimmedText.length < minLength || trimmedText === comment.text.trim();

    const markSubmitted = useSubmitOutcome(isPending, comment.errorMessage, (isSuccess) => {
        if (isSuccess) {
            onDone();
        } else {
            setHasUpdateFailed(true);
            returnFocus(inputRef.current, inputRef.current?.closest('article') ?? null);
        }
    });

    const handleChange: HandleTextChangeType = (event) => {
        setText(event.target.value);
    };

    function handleSubmit(): void {
        markSubmitted();
        onUpdate(comment.id, trimmedText);
    }

    function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
        if (!isSubmitShortcut(event)) {
            return;
        }

        event.preventDefault();

        if (!isSubmitDisabled && !isPending) {
            handleSubmit();
        }
    }

    return (
        <CommentsEditForm ownerState={EMPTY_OWNER_STATE}>
            <TextField
                inputRef={inputRef}
                label={labels.editing}
                value={text}
                onChange={handleChange}
                onKeyDown={handleKeyDown}
                error={Boolean(errorMessage)}
                helperText={errorMessage || undefined}
                autoFocus={true}
                fullWidth={true}
                multiline={true}
                maxRows={MAX_FIELD_ROWS}
                slotProps={{
                    htmlInput: {
                        'data-testid': `${dataTestId}-text`,
                        // Read-only rather than disabled, so the field keeps the focus while the text is saved.
                        readOnly: isPending,
                        // The cursor starts at the end of the text, and stays where the user put it after that.
                        onFocus: (event: React.FocusEvent<HTMLTextAreaElement>): void => {
                            if (isCursorPlacedRef.current) {
                                return;
                            }

                            isCursorPlacedRef.current = true;

                            const { length } = event.target.value;

                            event.target.setSelectionRange(length, length);
                        },
                    },
                }}
            />
            <CommentActions
                cancelLabel={labels.cancel}
                submitLabel={labels.update}
                isSubmitDisabled={isSubmitDisabled}
                isPending={isPending}
                dataTestId={`${dataTestId}-edit-actions`}
                onCancel={(): void => onCancel(hasUpdateFailed)}
                onSubmit={handleSubmit}
            />
        </CommentsEditForm>
    );
}

/** The card of an open comment. */
export function CommentItem(props: CommentItemProps): React.JSX.Element {
    const {
        comment,
        resolvePhase,
        labels,
        moreActionsAriaLabel,
        minLength,
        dataTestIdSuffix,
        editingId,
        editingText,
        registerCard,
        registerMenuButton,
        onResolve,
        onStartEditing,
        onStopEditing,
        onUpdate,
        onRequestDelete,
    } = props;

    const cardRef = useRef<HTMLDivElement | null>(null);
    const menuButtonRef = useRef<HTMLButtonElement | null>(null);
    const restoreFocusRef = useRef(false);

    const [isMenuOpen, setIsMenuOpen] = useState(false);
    // The error of a failed Update goes with the text it was about, while the application may still pass it.
    const [dismissedError, setDismissedError] = useState<string>();

    if (dismissedError !== undefined && dismissedError !== comment.errorMessage) {
        setDismissedError(undefined);
    }

    const errorMessage = dismissedError === undefined ? comment.errorMessage : undefined;

    const isEditing = editingId === comment.id && onUpdate !== undefined;
    const canEdit = onStartEditing !== undefined && onUpdate !== undefined;
    const hasMenu = comment.isOwner && (canEdit || onRequestDelete !== undefined);

    // After the edit field closes, the focus goes back to the menu it was opened from.
    useEffect(() => {
        if (!isEditing && restoreFocusRef.current) {
            restoreFocusRef.current = false;
            returnFocus(menuButtonRef.current ?? cardRef.current, cardRef.current);
        }
    }, [isEditing]);

    const dataTestId = useRingDataTestId('Comments', dataTestIdSuffix, 'item', comment.id);

    const actions =
        isEditing || (!onResolve && !hasMenu) ? null : (
            <>
                {onResolve ? (
                    <ResolveButton
                        comment={comment}
                        labels={labels}
                        dataTestId={dataTestId}
                        resolvePhase={resolvePhase}
                        onResolve={onResolve}
                    />
                ) : null}
                {hasMenu ? (
                    <CommentMenu
                        comment={comment}
                        labels={labels}
                        ariaLabel={moreActionsAriaLabel}
                        dataTestId={dataTestId}
                        anchorRef={menuButtonRef}
                        buttonRef={(element: HTMLButtonElement | null): void => registerMenuButton(comment.id, element)}
                        onOpenChange={setIsMenuOpen}
                        onEdit={canEdit ? onStartEditing : undefined}
                        onDelete={onRequestDelete}
                    />
                ) : null}
            </>
        );

    function handleStopEditing(isCanceled: boolean): void {
        restoreFocusRef.current = true;
        onStopEditing(isCanceled);
    }

    return (
        <CommentContainer
            dataTestId={dataTestId}
            hasActionsShown={isMenuOpen || resolvePhase !== undefined}
            isBusy={Boolean(comment.isPending)}
            isEditing={isEditing}
            cardRef={(element: HTMLDivElement | null): void => {
                cardRef.current = element;
                registerCard('open', comment.id, element);
            }}
        >
            <CommentHeader comment={comment} labels={labels} dataTestId={dataTestId} actions={actions} />
            {isEditing && onUpdate ? (
                <EditCommentForm
                    comment={comment}
                    labels={labels}
                    minLength={minLength}
                    dataTestId={dataTestId}
                    errorMessage={errorMessage}
                    initialText={editingText}
                    onUpdate={(id, text): void => {
                        setDismissedError(undefined);
                        onUpdate(id, text);
                    }}
                    onDone={(): void => handleStopEditing(false)}
                    onCancel={(hasFailed): void => {
                        if (hasFailed) {
                            setDismissedError(comment.errorMessage);
                        }

                        handleStopEditing(true);
                    }}
                />
            ) : (
                <CommentText text={comment.text} labels={labels} dataTestId={dataTestId} />
            )}
            {errorMessage && !isEditing ? <Alert severity="error">{errorMessage}</Alert> : null}
        </CommentContainer>
    );
}
