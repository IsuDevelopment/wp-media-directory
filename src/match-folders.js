/**
 * Folder search, shared by the tree and the "Move to folder" dialog.
 */
import { getPath } from './store';

/**
 * Folder IDs matching a search, plus their ancestors so the matches stay reachable.
 *
 * @param {Object[]} folders All folders.
 * @param {string}   search  Search text.
 * @return {Set|null} Visible IDs, or null when not searching.
 */
export function matchFolders( folders, search ) {
	const needle = search.trim().toLocaleLowerCase();

	if ( ! needle ) {
		return null;
	}

	const visible = new Set();

	folders
		.filter( ( folder ) =>
			folder.name.toLocaleLowerCase().includes( needle )
		)
		.forEach( ( folder ) =>
			getPath( folder.id ).forEach( ( item ) => visible.add( item.id ) )
		);

	return visible;
}
