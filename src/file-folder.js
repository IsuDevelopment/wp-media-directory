/**
 * The "Folder: …" line in a file's details.
 */
import { __ } from '@wordpress/i18n';

/**
 * Build the line, or update the one already there: replacing it would take the
 * keyboard focus off its button. Plain DOM: it sits inside core's Backbone template.
 *
 * @param {HTMLElement}   place  Where the line goes.
 * @param {string[]}      paths  Folder paths of the file.
 * @param {Function|null} onMove Opens the move dialog; null hides the link.
 */
export function showFolders( place, paths, onMove ) {
	const text =
		paths.join( ', ' ) || __( 'Not in a folder', 'isudev-media-directory' );
	const existing = place.querySelector( '.imd-file-folder__path' );

	if ( existing ) {
		existing.textContent = text;
		return;
	}

	const line = document.createElement( 'div' );
	const label = document.createElement( 'strong' );
	const path = document.createElement( 'span' );

	line.className = 'imd-file-folder';
	label.textContent = __( 'Folder:', 'isudev-media-directory' );
	path.className = 'imd-file-folder__path';
	path.textContent = text;
	line.append( label, ' ', path );

	if ( onMove ) {
		const button = document.createElement( 'button' );

		button.type = 'button';
		button.className = 'button-link imd-file-folder__move';
		button.textContent = __( 'Move', 'isudev-media-directory' );
		button.addEventListener( 'click', onMove );
		line.append( ' ', button );
	}

	place.append( line );
}
