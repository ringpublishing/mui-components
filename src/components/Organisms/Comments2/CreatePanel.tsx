import React, { useEffect, useRef, useState } from 'react';
import { TextField } from '@mui/material';
import { CommentActions } from './CommentActions.js';
import { CommentsComposer } from './slots.js';
import { returnFocus } from './returnFocus.js';
import { isSubmitShortcut } from './submitShortcut.js';
import { useSubmitOutcome } from './useSubmitOutcome.js';
import type { Comments2Labels, HandleTextChangeType } from './comments2.types.js';

const MAX_FIELD_ROWS = 8;

interface CreatePanelProps {
    labels: Required<Comments2Labels>;
    minLength: number;
    /** Id of the root, `ring-comments[-<suffix>]`. */
    dataTestId: string;
    inputRef: React.RefObject<HTMLTextAreaElement | null>;
    /** The comment is being saved: the field is read-only and Add shows progress. */
    isAdding: boolean;
    /** Shown under the field; the composer keeps its text while it is set. */
    errorMessage?: string;
    onAdd: (text: string) => void;
    /** Called when the composer closes without adding. */
    onClose?: () => void;
}

/**
 * The composer: one field that, once focused, clicked or typed in, opens into a card with Cancel and Add (also
 * Cmd+Enter or Ctrl+Enter). It closes on Cancel, once a comment is added, and when the focus leaves it empty.
 */
export function CreatePanel(props: CreatePanelProps): React.JSX.Element {
    const { labels, minLength, dataTestId, inputRef, isAdding, onAdd, onClose } = props;

    // Set while the composer puts the focus back into its closed field, which should not open it again.
    const keepClosedRef = useRef(false);
    const rootRef = useRef<HTMLDivElement>(null);
    const isMouseDownRef = useRef(false);
    // What to do when the mouse button that took the focus away is released.
    const afterPressRef = useRef<(() => void) | null>(null);

    const [text, setText] = useState('');
    const [isExpanded, setIsExpanded] = useState(false);
    const [hasAddFailed, setHasAddFailed] = useState(false);
    // The error of a failed Add goes with the text it was about, while the application may still pass it.
    const [dismissedError, setDismissedError] = useState<string>();

    if (dismissedError !== undefined && dismissedError !== props.errorMessage) {
        setDismissedError(undefined);
    }

    const errorMessage = dismissedError === undefined ? props.errorMessage : undefined;

    // The text of the last Add: an error that comes after the composer has closed brings it back.
    const [submittedText, setSubmittedText] = useState('');
    const [previousError, setPreviousError] = useState(props.errorMessage);

    if (previousError !== props.errorMessage) {
        setPreviousError(props.errorMessage);

        if (props.errorMessage && submittedText && !text) {
            setText(submittedText);
            setIsExpanded(true);
            setHasAddFailed(true);
        }
    }

    const trimmedText = text.trim();
    const isSubmitDisabled = trimmedText.length < minLength;

    function expand(): void {
        // The focus is back, so a press that took it away has nothing left to close, also when its release got lost.
        afterPressRef.current = null;

        if (keepClosedRef.current) {
            keepClosedRef.current = false;

            return;
        }

        setIsExpanded(true);
    }

    function close(shouldKeepFocus: boolean): void {
        setIsExpanded(false);
        setText('');

        if (hasAddFailed) {
            setHasAddFailed(false);
            setDismissedError(props.errorMessage);
        }

        if (shouldKeepFocus) {
            keepClosedRef.current = true;
            returnFocus(inputRef.current, rootRef.current);
            keepClosedRef.current = false;
        }
    }

    // Closing the composer moves the cards below it, so a press that takes the focus away has to end first: otherwise the
    // button under the pointer is gone before the click. Touch sends these mouse events too.
    useEffect(() => {
        let timer: ReturnType<typeof setTimeout> | undefined;

        function handlePress(): void {
            isMouseDownRef.current = true;
        }

        function handleRelease(): void {
            isMouseDownRef.current = false;
            // The click comes right after this event, so wait for it.
            timer = setTimeout(() => {
                afterPressRef.current?.();
                afterPressRef.current = null;
            });
        }

        document.addEventListener('mousedown', handlePress, true);
        document.addEventListener('mouseup', handleRelease, true);
        // A drag ends without a `mouseup`.
        document.addEventListener('dragend', handleRelease, true);

        return (): void => {
            clearTimeout(timer);
            document.removeEventListener('mousedown', handlePress, true);
            document.removeEventListener('mouseup', handleRelease, true);
            document.removeEventListener('dragend', handleRelease, true);
        };
    }, []);

    function closeEmpty(): void {
        // The focus came back before the press ended.
        if (rootRef.current?.contains(document.activeElement)) {
            return;
        }

        close(false);
        onClose?.();
    }

    const markSubmitted = useSubmitOutcome(isAdding, props.errorMessage, (isSuccess, isConfirmed) => {
        setHasAddFailed(!isSuccess);

        if (isSuccess && isConfirmed) {
            setSubmittedText('');
        }

        if (isSuccess) {
            close(true);
        } else {
            returnFocus(inputRef.current, rootRef.current);
        }
    });

    const handleChange: HandleTextChangeType = (event) => {
        setText(event.target.value);
        setIsExpanded(true);
    };

    function handleCancel(): void {
        setSubmittedText('');
        close(true);
        onClose?.();
    }

    function handleSubmit(): void {
        setHasAddFailed(false);
        setDismissedError(undefined);
        setSubmittedText(trimmedText);
        markSubmitted();
        onAdd(trimmedText);
    }

    function handleKeyDown(event: React.KeyboardEvent<HTMLDivElement>): void {
        if (!isSubmitShortcut(event)) {
            return;
        }

        event.preventDefault();

        if (!isSubmitDisabled && !isAdding) {
            handleSubmit();
        }
    }

    return (
        <CommentsComposer
            ref={rootRef}
            variant={isExpanded ? 'outlined' : 'elevation'}
            elevation={isExpanded ? undefined : 0}
            ownerState={{ expanded: isExpanded }}
            onBlur={(event: React.FocusEvent<HTMLDivElement>): void => {
                const isFocusInside = event.currentTarget.contains(event.relatedTarget as Node | null);

                if (!isFocusInside && !trimmedText && !isAdding) {
                    if (isMouseDownRef.current) {
                        afterPressRef.current = closeEmpty;
                    } else {
                        close(false);
                        onClose?.();
                    }
                }
            }}
        >
            <TextField
                inputRef={inputRef}
                label={isExpanded ? labels.comment : undefined}
                placeholder={labels.placeholder}
                value={text}
                onChange={handleChange}
                onFocus={expand}
                onClick={expand}
                onKeyDown={handleKeyDown}
                error={Boolean(errorMessage)}
                helperText={errorMessage || undefined}
                fullWidth={true}
                multiline={true}
                minRows={isExpanded ? 2 : 1}
                maxRows={MAX_FIELD_ROWS}
                slotProps={{
                    inputLabel: { shrink: true },
                    htmlInput: {
                        'data-testid': `${dataTestId}-text`,
                        // Without the visible label the field still has a name.
                        'aria-label': isExpanded ? undefined : labels.comment,
                        // Read-only rather than disabled, so the field keeps the focus while the comment is saved.
                        readOnly: isAdding,
                    },
                }}
            />
            {isExpanded ? (
                <CommentActions
                    cancelLabel={labels.cancel}
                    submitLabel={labels.add}
                    isSubmitDisabled={isSubmitDisabled}
                    isPending={isAdding}
                    dataTestId={`${dataTestId}-new`}
                    onCancel={handleCancel}
                    onSubmit={handleSubmit}
                />
            ) : null}
        </CommentsComposer>
    );
}
