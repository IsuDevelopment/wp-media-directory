/**
 * The "Folder:" line in a file's details (see src/file-folder.js).
 */
import { showFolders } from '../file-folder';

describe( 'showFolders', () => {
	it( 'updates the line in place, so its button keeps the focus', () => {
		const place = document.body.appendChild(
			document.createElement( 'div' )
		);
		const onMove = jest.fn();

		showFolders( place, [ 'Clients / Smith' ], onMove );
		const button = place.querySelector( 'button' );
		button.focus();
		showFolders( place, [ '<b>Blog</b>', 'News' ], onMove );

		expect( place.querySelectorAll( '.imd-file-folder' ) ).toHaveLength(
			1
		);
		expect( document.activeElement ).toBe( button );
		expect(
			place.querySelector( '.imd-file-folder__path' ).textContent
		).toBe( '<b>Blog</b>, News' );
		button.click();
		expect( onMove ).toHaveBeenCalledTimes( 1 );
	} );

	it( 'says when a file is in no folder and hides Move without permission', () => {
		const place = document.createElement( 'div' );

		showFolders( place, [], null );

		expect( place.textContent ).toContain( 'Not in a folder' );
		expect( place.querySelector( 'button' ) ).toBeNull();
	} );
} );
