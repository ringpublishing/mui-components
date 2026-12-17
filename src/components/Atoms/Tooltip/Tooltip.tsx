import React from 'react';
import classNames from 'classnames';
import { Box, TooltipProps as MuiTooltipProps } from '@mui/material';
import { CommonComponentProps } from '../../../helpers/commonTypes.js';
import { useRingDataTestId } from '../../../helpers/hooks/useRingDataTestId.js';
import { getCreatedTheme } from '../../../theme/index.js';
import { Typography } from '../Typography/Typography.js';
import { ScrollDismissTooltip } from '../../../helpers/ScrollDismissTooltip.js';

// The tooltip surface is dark in both colour modes, so its muted text is read from the dark
// palette instead of the active one, which lands grey-on-grey once the app switches to dark.
// Resolved on first use and kept: building a theme to read one token costs ~0.5ms, and this
// module is imported whether or not the app ever renders a tooltip.
let mutedOnTooltip: string | undefined;

const getMutedOnTooltip = (): string => {
    mutedOnTooltip ??= getCreatedTheme('dark').palette.text.secondary;

    return mutedOnTooltip;
};

export interface TooltipProps extends MuiTooltipProps, Omit<CommonComponentProps, 'children'> {
    /**
     * Tooltip content (string title or custom ReactNode).
     */
    title: string | React.ReactNode;
    /**
     * Optional subtitle displayed below the title.
     */
    subTitle?: string;
    /**
     * Optional hint displayed next to the title (e.g. keyboard shortcut).
     */
    hint?: string;
}

export function Tooltip(props: TooltipProps): React.JSX.Element {
    const { title, subTitle, hint, className, dataTestIdSuffix, ...otherProps } = props;

    const dataTestId = useRingDataTestId('Tooltip', dataTestIdSuffix);

    return (
        <ScrollDismissTooltip
            data-testid={dataTestId}
            className={classNames('ring-tooltip', className)}
            shouldWarnAboutDisabledButton={true}
            title={
                // Prevents rendering broken Tooltip when title is undefined or is an empty string
                title ? (
                    <Box>
                        <Box display="flex" flexDirection="row" justifyContent="space-between" alignItems="center">
                            {typeof title === 'string' ? <Typography variant="caption">{title}</Typography> : title}
                            {hint && (
                                <Typography variant="caption" color={getMutedOnTooltip()} ml={0.5}>
                                    {hint}
                                </Typography>
                            )}
                        </Box>
                        {subTitle && (
                            <Typography variant="caption" color={getMutedOnTooltip()}>
                                {subTitle}
                            </Typography>
                        )}
                    </Box>
                ) : (
                    ''
                )
            }
            {...otherProps}
        />
    );
}
