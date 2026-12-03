/**
 * SPDX-FileCopyrightText: (c) 2026 Liferay, Inc. https://liferay.com
 * SPDX-License-Identifier: LGPL-2.1-or-later OR LicenseRef-Liferay-DXP-EULA-2.0.0-2023-06
 */

import {expect, mergeTests} from '@playwright/test';

import {apiHelpersTest} from '../../../../../fixtures/apiHelpersTest';
import {isolatedSiteTest} from '../../../../../fixtures/isolatedSiteTest';
import {loginTest} from '../../../../../fixtures/loginTest';
import getRandomString from '../../../../../utils/getRandomString';
import {EFDSVisualizationMode, waitForFDS} from '../../../../../utils/waitFor';
import {fdsSampleApiHelpersTest} from '../../fixtures/fdsSampleApiHelpersTest';
import {fdsSamplePageTest} from '../../fixtures/fdsSamplePageTest';

const test = mergeTests(
	apiHelpersTest,
	fdsSampleApiHelpersTest,
	fdsSamplePageTest,
	isolatedSiteTest,
	loginTest()
);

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
	'Visualization mode client extension loads more items when it scrolls to the end',
	{tag: '@LPD-118562'},
	async ({fdsSamplePage, page}) => {
		await fdsSamplePage.visualizationModeSelector.click();

		await page
			.getByRole('option', {
				name: 'Liferay Sample Frontend Data Set Timeline',
			})
			.click();

		const entries = page
			.getByRole('list', {name: 'Timeline'})
			.getByRole('listitem');

		await expect(entries).toHaveCount(5);

		await page
			.locator('.liferay-sample-fds-timeline-sentinel')
			.scrollIntoViewIfNeeded();

		await expect(async () => {
			expect(await entries.count()).toBeGreaterThan(5);
		}).toPass({timeout: 10000});
	}
);

const KANBAN_LABEL = 'Liferay Sample Frontend Data Set Kanban';

const kanbanItemERCs: string[] = [];

test.afterEach(async ({fdsSampleApiHelpers}) => {
	for (const erc of kanbanItemERCs.splice(0)) {
		await fdsSampleApiHelpers.deleteFDSSampleItem({erc});
	}
});

test.describe('Kanban visualization mode client extension', () => {
	let backlogTitle: string;
	let doneTitle: string;
	let doneERC: string;

	test.beforeEach(async ({fdsSampleApiHelpers, fdsSamplePage, page}) => {
		const prefix = getRandomString();

		backlogTitle = `${prefix} backlog`;
		doneTitle = `${prefix} done`;

		doneERC = getRandomString();

		for (const {erc, state, title} of [
			{erc: getRandomString(), state: 'Backlog', title: backlogTitle},
			{erc: doneERC, state: 'Done', title: doneTitle},
		]) {
			kanbanItemERCs.push(erc);

			await fdsSampleApiHelpers.createFDSSampleItem({
				color: 'Blue',
				date: new Date().toISOString(),
				description: `Description of ${title}`,
				externalReferenceCode: erc,
				imageURL: '/',
				size: 'Tiny',
				state,
				title,
			});
		}

		await fdsSamplePage.visualizationModeSelector.click();

		await page.getByRole('option', {name: KANBAN_LABEL}).click();

		await fdsSamplePage.search(prefix);
	});

	test(
		'Kanban draws a column for each state of the items',
		{tag: '@LPD-118562'},
		async ({page}) => {
			const backlog = page.getByRole('region', {name: 'Backlog'});
			const done = page.getByRole('region', {name: 'Done'});

			await expect(
				backlog.getByText(backlogTitle, {exact: true})
			).toBeVisible();
			await expect(
				done.getByText(doneTitle, {exact: true})
			).toBeVisible();

			// A state without items has no column

			await expect(page.getByRole('region', {name: 'Doing'})).toHaveCount(
				0
			);
		}
	);

	test(
		'Kanban moves an item to another state when it is dropped on its column',
		{tag: '@LPD-118562'},
		async ({page}) => {
			const backlog = page.getByRole('region', {name: 'Backlog'});
			const done = page.getByRole('region', {name: 'Done'});

			await backlog
				.getByRole('listitem')
				.filter({has: page.getByText(backlogTitle, {exact: true})})
				.dragTo(done);

			await expect(
				done.getByText(backlogTitle, {exact: true})
			).toBeVisible();
			await expect(
				done.getByText(doneTitle, {exact: true})
			).toBeVisible();
			await expect(backlog).toHaveCount(0);
		}
	);

	test(
		'Kanban moves an item to another state with its select',
		{tag: '@LPD-118562'},
		async ({page}) => {
			await page
				.getByLabel(`Move ${backlogTitle} to`)
				.selectOption('Done');

			await expect(
				page
					.getByRole('region', {name: 'Done'})
					.getByText(backlogTitle, {exact: true})
			).toBeVisible();
			await expect(
				page.getByRole('region', {name: 'Backlog'})
			).toHaveCount(0);
		}
	);

	test(
		'Kanban keeps the item where it is when the change fails',
		{tag: '@LPD-118562'},
		async ({fdsSampleApiHelpers, page}) => {

			// The item goes away behind the data set's back, so changing it
			// fails

			await fdsSampleApiHelpers.deleteFDSSampleItem({erc: doneERC});

			await page
				.getByLabel(`Move ${doneTitle} to`)
				.selectOption('Backlog');

			await expect(
				page
					.getByRole('region', {name: 'Done'})
					.getByText(doneTitle, {exact: true})
			).toBeVisible();
		}
	);
});
