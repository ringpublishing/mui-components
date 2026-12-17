import React from 'react';
import { Button } from '@mui/material';
import { CommentsFormActions, EMPTY_OWNER_STATE } from './slots.js';
import type { CommentActionsProps } from './comments2.types.js';

/** Cancel and the submit button under the composer and the edit field. */
export function CommentActions(props: CommentActionsProps): React.JSX.Element {
    const { onCancel, onSubmit, cancelLabel, submitLabel, isSubmitDisabled, isPending, dataTestId } = props;

    return (
        <CommentsFormActions ownerState={EMPTY_OWNER_STATE}>
            <Button
                size="small"
                color="inherit"
                disabled={isPending}
                onClick={onCancel}
                data-testid={`${dataTestId}-cancel`}
            >
                {cancelLabel}
            </Button>
            <Button
                size="small"
                variant="contained"
                disabled={isSubmitDisabled}
                loading={isPending}
                onClick={onSubmit}
                data-testid={`${dataTestId}-add`}
            >
                {submitLabel}
            </Button>
        </CommentsFormActions>
    );
}
