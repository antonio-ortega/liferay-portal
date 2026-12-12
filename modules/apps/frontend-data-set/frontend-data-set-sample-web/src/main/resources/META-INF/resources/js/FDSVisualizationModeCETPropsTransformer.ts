/**
 * SPDX-FileCopyrightText: (c) 2026 Liferay, Inc. https://liferay.com
 * SPDX-License-Identifier: LGPL-2.1-or-later OR LicenseRef-Liferay-DXP-EULA-2.0.0-2023-06
 */

import type {
	IFrontendDataSetProps,
	IView,
} from '@liferay/frontend-data-set-web';

interface IFDSVisualizationModeCET {
	externalReferenceCode: string;
	icon: string;
	label: string;
	url: string;
}

type TViewSettings = Pick<
	IView,
	'configuration' | 'initialPaginationDelta' | 'schema' | 'showPagination'
>;

const DEFAULT_VIEW_SETTINGS: TViewSettings = {
	schema: {
		createdDate: 'dateCreated',
		description: 'description',
		modifiedDate: 'dateModified',
		title: 'title',
	},
};

// How each sample maps the sections it declares to the fields of the items,
// and how it takes part in the pagination of the data set.

const VIEW_SETTINGS: Record<string, TViewSettings> = {

	// The timeline loads more items on scroll, so the data set hides its own
	// pagination.

	'LXC:liferay-sample-fds-visualization-mode-1': {
		...DEFAULT_VIEW_SETTINGS,
		initialPaginationDelta: 5,
		showPagination: false,
	},
	'LXC:liferay-sample-fds-visualization-mode-2': {
		configuration: {statuses: ['Backlog', 'Doing', 'Done']},
		schema: {
			description: 'description',
			status: 'state',
			title: 'title',
		},
	},
};

export default function propsTransformer({
	additionalProps,
	views,
	...otherProps
}: IFrontendDataSetProps & {
	additionalProps?: {fdsVisualizationModeCETs?: IFDSVisualizationModeCET[]};
}): IFrontendDataSetProps {
	const fdsVisualizationModeCETs =
		additionalProps?.fdsVisualizationModeCETs ?? [];

	return {
		...otherProps,
		views: [
			...views,
			...fdsVisualizationModeCETs.map(
				({externalReferenceCode, icon, label, url}) => ({
					contentRenderer: 'clientExtension',
					contentRendererClientExtension: true,
					contentRendererModuleURL: `default from ${url}`,
					label,
					name: `clientExtension-${externalReferenceCode}`,
					thumbnail: icon,
					...(VIEW_SETTINGS[externalReferenceCode] ??
						DEFAULT_VIEW_SETTINGS),
				})
			),
		],
	};
}
