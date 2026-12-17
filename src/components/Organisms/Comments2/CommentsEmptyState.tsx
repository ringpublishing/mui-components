import React from 'react';
import { CircleCheck, MessageSquare } from 'lucide-react';
import { FeaturedIcon } from '../../Atoms/FeaturedIcon/FeaturedIcon.js';
import { Placeholder, PlaceholderVariant } from '../../Molecules/Placeholder/Placeholder.js';
import { CommentsEmptyStateRoot, EMPTY_OWNER_STATE } from './slots.js';

interface CommentsEmptyStateProps {
    title: string;
    description: string;
    /** Every comment is resolved: a check on a success plate instead of the speech bubble. */
    isAllResolved?: boolean;
    /** Id of the root, `ring-comments[-<suffix>]`. */
    dataTestId: string;
    dataTestIdSuffix?: string;
}

/** Shown in place of the list when there are no open comments, with a check when every comment is resolved. */
export function CommentsEmptyState(props: CommentsEmptyStateProps): React.JSX.Element {
    const { title, description, isAllResolved = false, dataTestId, dataTestIdSuffix } = props;

    return (
        <CommentsEmptyStateRoot data-testid={`${dataTestId}-empty`} ownerState={EMPTY_OWNER_STATE}>
            <Placeholder
                variant={PlaceholderVariant.EMPTY}
                density="compact"
                img={
                    <FeaturedIcon
                        icon={isAllResolved ? CircleCheck : MessageSquare}
                        color={isAllResolved ? 'success' : 'default'}
                        size="large"
                        dataTestId={`${dataTestId}-empty-icon`}
                    />
                }
                labels={{ header: title, description }}
                dataTestIdSuffix={dataTestIdSuffix}
            />
        </CommentsEmptyStateRoot>
    );
}
