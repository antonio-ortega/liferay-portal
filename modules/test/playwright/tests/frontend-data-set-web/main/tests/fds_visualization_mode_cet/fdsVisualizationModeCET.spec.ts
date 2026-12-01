/**
 * SPDX-FileCopyrightText: (c) 2026 Liferay, Inc. https://liferay.com
 * SPDX-License-Identifier: LGPL-2.1-or-later OR LicenseRef-Liferay-DXP-EULA-2.0.0-2023-06
 */

import {Page, expect, mergeTests} from '@playwright/test';

import {apiHelpersTest} from '../../../../../fixtures/apiHelpersTest';
import {isolatedSiteTest} from '../../../../../fixtures/isolatedSiteTest';
import {loginTest} from '../../../../../fixtures/loginTest';
import {EFDSVisualizationMode, waitForFDS} from '../../../../../utils/waitFor';
import {fdsSamplePageTest} from '../../fixtures/fdsSamplePageTest';

const test = mergeTests(
	apiHelpersTest,
	fdsSamplePageTest,
	isolatedSiteTest,
	loginTest()
);

const CX_MODULE_URL = /liferay-sample-fds-visualization-mode\/.+\.js/;

const ERROR_MESSAGE = 'This visualization mode could not be displayed.';

async function selectTimeline(page: Page) {
	await page.getByLabel(/View Selected/).click();

	await page
		.getByRole('option', {
			name: 'Liferay Sample Frontend Data Set Timeline',
		})
		.click();
}

test.beforeEach(async ({fdsSamplePage, page, site}) => {
	await fdsSamplePage.setupFDSSampleWidget({site});

	await fdsSamplePage.selectTab('Visualization Mode Client Extension');

	await waitForFDS({page, visualizationMode: EFDSVisualizationMode.TABLE});
});

test(
	'Table renders its client extension cells next to a visualization mode client extension',
	{tag: '@LPD-107931'},
	async ({fdsSamplePage}) => {
		await expect(
			fdsSamplePage.table.container.locator('td.cell-color').first()
		).toContainText('🍏');
	}
);

test(
	'Visualization mode client extension shows the items of the data set',
	{tag: '@LPD-107931'},
	async ({fdsSamplePage, page}) => {
		await fdsSamplePage.visualizationModeSelector.click();

		await page
			.getByRole('option', {
				name: 'Liferay Sample Frontend Data Set Timeline',
			})
			.click();

		const timeline = page.getByRole('list', {name: 'Timeline'});

		await test.step('Draw the items oldest first', async () => {
			await expect(timeline.getByRole('listitem').first()).toContainText(
				'This is a description for sample 1.'
			);
			await expect(timeline.getByRole('checkbox')).toHaveCount(0);
		});

		await test.step('Draw the items newest first', async () => {
			await page
				.getByRole('button', {exact: true, name: 'Order'})
				.click();

			await fdsSamplePage.dropdownMenu
				.getByRole('menuitem', {name: 'Descending'})
				.click();

			await expect(timeline.getByRole('listitem').first()).toContainText(
				'This is a description for sample 100.'
			);
		});

		await test.step('Draw the items of a search', async () => {
			await fdsSamplePage.search('Sample97');

			await expect(
				timeline.getByText('Sample97', {exact: true})
			).toBeVisible();
			await expect(timeline.getByRole('listitem')).toHaveCount(1);
		});
	}
);

test(
	'Visualization mode client extension that fails asynchronously shows an error and keeps the data set usable',
	{tag: '@LPD-117975'},
	async ({fdsSamplePage, page}) => {
		await page.route(CX_MODULE_URL, (route) =>
			route.fulfill({
				body: `export default () => {
					setTimeout(() => {
						throw new Error('Broken visualization mode');
					}, 0);

					return {destroy() {}, update() {}};
				};`,
				contentType: 'text/javascript',
			})
		);

		await selectTimeline(page);

		await expect(page.getByText(ERROR_MESSAGE)).toBeVisible();
		await expect(page.getByRole('list', {name: 'Timeline'})).toHaveCount(0);

		await test.step('Keep the rest of the data set usable', async () => {
			await fdsSamplePage.search('Sample97');

			await expect(
				fdsSamplePage.managementToolbar.searchInput
			).toHaveValue('Sample97');
			await expect(fdsSamplePage.visualizationModeSelector).toBeVisible();
		});
	}
);

test(
	'Visualization mode client extension that fails to load shows an error instead of loading forever',
	{tag: '@LPD-117975'},
	async ({page}) => {
		await page.route(CX_MODULE_URL, (route) => route.abort());

		await selectTimeline(page);

		await expect(page.getByText(ERROR_MESSAGE)).toBeVisible();
		await expect(page.locator('.fds .loading-animation')).toHaveCount(0);
	}
);
