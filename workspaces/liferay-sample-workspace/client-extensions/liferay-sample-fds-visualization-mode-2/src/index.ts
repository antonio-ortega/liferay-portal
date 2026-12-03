/**
 * SPDX-FileCopyrightText: (c) 2026 Liferay, Inc. https://liferay.com
 * SPDX-License-Identifier: LGPL-2.1-or-later OR LicenseRef-Liferay-DXP-EULA-2.0.0-2023-06
 */

import css from './styles/index.css';

import type {
	FDSVisualizationMode,
	FDSVisualizationModeArgs,
	FDSVisualizationModeItem,
	FDSVisualizationModeItemAction,
} from '@liferay/js-api/data-set';

const STYLE_ELEMENT_ID = 'liferay-sample-fds-kanban-style';

function addStyle() {
	if (document.getElementById(STYLE_ELEMENT_ID)) {
		return;
	}

	const style = document.createElement('style');

	style.id = STYLE_ELEMENT_ID;
	style.textContent = css;

	document.head.append(style);
}

// The data set maps each section this visualization mode declares to a field
// of the items, so read the items through the mapping instead of by name.

function getValue(
	item: FDSVisualizationModeItem,
	name: string,
	schema: FDSVisualizationModeArgs['schema']
) {
	return item[schema?.[name] ?? name];
}

// A native details element is the menu: it opens and closes by itself and the
// keyboard works, so there is no script to write for it.

function createActionsMenu(
	title: string,
	actions: ReadonlyArray<FDSVisualizationModeItemAction>
) {
	const menu = document.createElement('details');

	menu.className = 'liferay-sample-fds-kanban-actions';

	const toggle = document.createElement('summary');

	toggle.ariaLabel = `Actions for ${title}`;
	toggle.className = 'btn btn-monospaced btn-outline-borderless btn-sm';
	toggle.textContent = '\u22EF';

	const list = document.createElement('div');

	list.className = 'liferay-sample-fds-kanban-actions-menu';

	actions.forEach((action) => {
		const button = document.createElement('button');

		button.className = 'dropdown-item';
		button.disabled = action.disabled;
		button.textContent = action.label;
		button.type = 'button';

		button.addEventListener('click', () => {
			menu.open = false;

			action.execute();
		});

		list.append(button);
	});

	menu.append(toggle, list);

	return menu;
}

const fdsVisualizationMode: FDSVisualizationMode = (container) => {
	addStyle();

	const board = document.createElement('div');

	board.className = 'liferay-sample-fds-kanban';

	container.append(board);

	// The card being dragged. A drag stays inside the page, so the item itself
	// is kept here rather than serialized into the drag event.

	let draggedItem: FDSVisualizationModeItem | null = null;

	const draw = ({
		canUpdateItem,
		getItemActions,
		items,
		schema,
		selection,
		updateItem,
	}: FDSVisualizationModeArgs) => {
		const getStatus = (item: FDSVisualizationModeItem) =>
			String(getValue(item, 'status', schema) ?? '');

		// One column for each status the items have, so a status without items
		// has no column.

		const columns = new Map<string, Array<FDSVisualizationModeItem>>();

		items.forEach((item) => {
			const status = getStatus(item);

			columns.set(status, [...(columns.get(status) ?? []), item]);
		});

		const statuses = [...columns.keys()].sort((a, b) => a.localeCompare(b));

		// The data set changes the item and draws this visualization mode again
		// with it, so the card moves once the change is saved. When it fails,
		// the data set tells the user and there is nothing to undo.

		const moveItem = (item: FDSVisualizationModeItem, status: string) => {
			updateItem(item, {[schema?.status ?? 'status']: status}).catch(
				() => {}
			);
		};

		const createCard = (item: FDSVisualizationModeItem) => {
			const card = document.createElement('li');

			card.className = 'liferay-sample-fds-kanban-card';

			const header = document.createElement('div');

			header.className = 'align-items-start d-flex mb-1';

			const title = document.createElement(selection ? 'label' : 'div');

			title.className = 'd-flex flex-grow-1 font-weight-semi-bold';

			if (selection) {
				const checkbox = document.createElement('input');

				checkbox.checked = selection.selectedValues.includes(
					item[selection.itemsKey]
				);
				checkbox.className = 'mr-2';
				checkbox.type = 'checkbox';

				checkbox.addEventListener('change', () =>
					selection.toggleItem(item)
				);

				title.append(checkbox);
			}

			const titleValue = String(getValue(item, 'title', schema) ?? '');

			title.append(titleValue);

			header.append(title);

			// An item can have many actions, so they wait in a menu instead of
			// filling the card.

			const actions = getItemActions(item);

			if (actions.length) {
				header.append(createActionsMenu(titleValue, actions));
			}

			card.append(header);

			const descriptionValue = getValue(item, 'description', schema);

			if (descriptionValue) {
				const description = document.createElement('p');

				description.className = 'mb-2 small text-secondary';
				description.textContent = String(descriptionValue);

				card.append(description);
			}

			if (canUpdateItem(item)) {
				card.draggable = true;

				card.addEventListener('dragstart', (event) => {
					draggedItem = item;

					// Firefox does not start a drag without some data.

					event.dataTransfer?.setData('text/plain', titleValue);

					if (event.dataTransfer) {
						event.dataTransfer.effectAllowed = 'move';
					}
				});

				card.addEventListener('dragend', () => {
					draggedItem = null;
				});

				// Dragging is not for everyone, so the same move is a select.

				const select = document.createElement('select');

				select.ariaLabel = `Move ${titleValue} to`;
				select.className = 'form-control form-control-sm mb-2';

				statuses.forEach((status) => {
					const option = document.createElement('option');

					option.selected = status === getStatus(item);
					option.textContent = status;
					option.value = status;

					select.append(option);
				});

				select.addEventListener('change', () =>
					moveItem(item, select.value)
				);

				card.append(select);
			}

			return card;
		};

		const createColumn = (status: string) => {
			const columnItems = columns.get(status) ?? [];

			const column = document.createElement('section');

			column.ariaLabel = status;
			column.className = 'liferay-sample-fds-kanban-column';

			const header = document.createElement('h3');

			header.className = 'h5 mb-3';
			header.textContent = `${status} (${columnItems.length})`;

			const list = document.createElement('ul');

			list.className = 'list-unstyled mb-0';

			list.append(...columnItems.map(createCard));

			column.append(header, list);

			const accepts = () =>
				!!draggedItem && getStatus(draggedItem) !== status;

			column.addEventListener('dragover', (event) => {
				if (accepts()) {
					event.preventDefault();

					column.classList.add('is-drop-target');
				}
			});

			column.addEventListener('dragleave', () =>
				column.classList.remove('is-drop-target')
			);

			column.addEventListener('drop', (event) => {
				event.preventDefault();

				column.classList.remove('is-drop-target');

				if (draggedItem && accepts()) {
					moveItem(draggedItem, status);
				}
			});

			return column;
		};

		board.replaceChildren(...statuses.map(createColumn));
	};

	return {
		destroy: () => {},
		update: draw,
	};
};

export default fdsVisualizationMode;
