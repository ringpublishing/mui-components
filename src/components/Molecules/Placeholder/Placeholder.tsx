import React from 'react';
import { Box, Typography, useTheme, ButtonProps, Button, Stack } from '@mui/material';
import { visuallyHidden } from '@mui/utils';
import { CircleAlert, Inbox, ListX, SearchX, SquareMousePointer, type LucideIcon } from 'lucide-react';
import { CommonComponentProps, CommonLanguages } from '../../../helpers/commonTypes.js';
import { useRingDataTestId } from '../../../helpers/hooks/useRingDataTestId.js';
import { FeaturedIcon, type FeaturedIconColor } from '../../Atoms/FeaturedIcon/FeaturedIcon.js';
import { defaultLabels } from './defaultLabels.js';

export interface PlaceholderLabels {
    header?: string;
    description?: string;
    footer?: string;
}

/**
 * Labels for the error and empty placeholders rendered internally by a parent component
 * (e.g. a grid or list), plus the retry button text the parent owns. When omitted, each
 * inner `Placeholder` falls back to its default localized labels.
 */
export interface PlaceholderStateLabels {
    /** Labels for the error state placeholder (rendered when the parent is in an error state). */
    error?: PlaceholderLabels;
    /** Labels for the empty state placeholder (rendered when the parent has nothing to show). */
    empty?: PlaceholderLabels;
    /** Text for the "Try again" button rendered in the error placeholder when a retry handler is wired up. */
    tryAgainButton?: string;
}

export interface PlaceholderProps extends CommonComponentProps {
    /**
     * Labels of the placeholder; when omitted, the defaults for the current `variant` and
     * `theme.locale` apply (enUS values below).
     * @default {
     *      'error' : {
     *         header: 'An error occurred'
     *     },
     *     'error_list' : {
     *         header: 'Failed to load the list',
     *         description: 'Refresh the page and try again. If the problem persists, please contact our technical support.'
     *     },
     *     'not_found' : {
     *         header: 'No results',
     *         description: 'Check your spelling, type the phrase differently, or change the filters.'
     *     },
     *     'empty': {
     *         description: 'Select an item to view its details'
     *     },
     *     'empty_box': {
     *         description: 'No items to display.'
     *     }
     * }
     */
    labels?: PlaceholderLabels;
    /**
     * Variant of placeholder
     * @default error
     */
    variant?: PlaceholderVariant;
    /**
     * Language of placeholder
     * @default enUS
     */
    language?: CommonLanguages;
    /**
     * Buttons visible in placeholder
     */
    buttons?: ButtonProps[];
    /**
     * Element shown instead of the variant's icon, such as a `FeaturedIcon` or an illustration; with it, the `-icon`
     * test id and the variant's hidden alt text are not rendered. Without it, the variant's icon is shown on a large
     * `FeaturedIcon` plate.
     */
    img?: React.JSX.Element;
    /**
     * `compact` fits a panel: 8 px between the icon and the texts, the description in `body2` and no margin around;
     * the icon plate and the 340 px limit on the texts stay.
     * @default 'standard'
     */
    density?: 'standard' | 'compact';
}

export enum PlaceholderVariant {
    ERROR = 'error',
    ERROR_LIST = 'error_list',
    NOT_FOUND = 'not_found',
    EMPTY = 'empty',
    EMPTY_BOX = 'empty_box',
}

const VARIANT_ICONS: Record<PlaceholderVariant, { icon: LucideIcon; color: FeaturedIconColor; alt: string }> = {
    [PlaceholderVariant.ERROR]: { icon: CircleAlert, color: 'error', alt: 'Error' },
    [PlaceholderVariant.ERROR_LIST]: { icon: ListX, color: 'error', alt: 'Error' },
    [PlaceholderVariant.NOT_FOUND]: { icon: SearchX, color: 'default', alt: 'Not found' },
    [PlaceholderVariant.EMPTY]: { icon: SquareMousePointer, color: 'default', alt: 'Empty' },
    [PlaceholderVariant.EMPTY_BOX]: { icon: Inbox, color: 'default', alt: 'Empty box' },
};

export function Placeholder(props: PlaceholderProps): React.JSX.Element {
    const theme = useTheme();
    const {
        labels,
        variant = PlaceholderVariant.ERROR,
        density = 'standard',
        language = theme.locale || CommonLanguages.enUS,
        buttons = [],
        dataTestIdSuffix,
    } = props;
    const dataTestId = useRingDataTestId('Placeholder', dataTestIdSuffix, variant);

    const getIcon = (variant: PlaceholderVariant): React.JSX.Element => {
        if (props?.img) {
            return props.img;
        }

        // A `variant` outside the enum (plain JavaScript, a value from an API) gets the error icon.
        const { icon, color, alt } = VARIANT_ICONS[variant] ?? VARIANT_ICONS[PlaceholderVariant.ERROR];

        return (
            <>
                <FeaturedIcon icon={icon} color={color} size="large" dataTestId={`${dataTestId}-icon`} />
                {/* Tests and assistive technology find the placeholder by the variant's alt text. */}
                <Box component="img" alt={alt} sx={visuallyHidden} />
            </>
        );
    };

    const getLabels = (): PlaceholderLabels => {
        if (labels) {
            return labels;
        }

        return (defaultLabels[variant][language] ?? defaultLabels[variant].enUS) as PlaceholderLabels;
    };

    const getButtons = (dataTestId: string): React.JSX.Element => {
        if (buttons.length) {
            return (
                <Stack spacing={2} direction="row" sx={{ mb: 2, justifyContent: 'center' }}>
                    {buttons.map((button: ButtonProps, index: number) => {
                        return (
                            <Button
                                {...button}
                                key={`${button?.children}-${index}`}
                                data-testid={`${dataTestId}-button-${index}`}
                            />
                        );
                    })}
                </Stack>
            );
        }

        return <></>;
    };

    // Derived in render, so new labels show in the same frame as the new variant or icon.
    const labelsToShow = getLabels();

    return (
        <Stack
            data-testid={dataTestId}
            spacing={density === 'compact' ? 1 : 3}
            // The hidden alt image is absolutely positioned: here it stays inside the placeholder, so a parent that
            // clips the placeholder clips it too, instead of the page growing a horizontal scrollbar.
            sx={{ alignItems: 'center', m: density === 'compact' ? 0 : 4, position: 'relative', ...props.sx }}
            {...(props?.className ? { className: props.className } : {})}
        >
            <Box sx={{ textAlign: 'center' }}>{getIcon(variant)}</Box>
            <Stack spacing={1} sx={{ justifyContent: 'center', maxWidth: '340px' }}>
                {labelsToShow?.header && (
                    <Typography variant="h6" sx={{ textAlign: 'center' }}>
                        {labelsToShow.header}
                    </Typography>
                )}
                {labelsToShow?.description && (
                    <Typography variant={density === 'compact' ? 'body2' : 'body1'} sx={{ textAlign: 'center' }}>
                        {labelsToShow.description}
                    </Typography>
                )}
            </Stack>
            {getButtons(dataTestId)}
            {(density === 'standard' || labelsToShow?.footer) && (
                <Box sx={{ textAlign: 'center' }}>
                    {labelsToShow?.footer && (
                        <Typography variant="caption" sx={{ textAlign: 'center' }}>
                            {labelsToShow.footer}
                        </Typography>
                    )}
                </Box>
            )}
        </Stack>
    );
}
