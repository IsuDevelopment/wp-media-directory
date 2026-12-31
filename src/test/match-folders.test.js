/**
 * Folder search (see src/match-folders.js).
 */
import { matchFolders } from '../match-folders';

const mockFolders = [
	{ id: 1, parent: 0, name: 'Klienci' },
	{ id: 2, parent: 1, name: 'Żółty Dom' },
	{ id: 3, parent: 0, name: 'Blog' },
];

jest.mock( '../store', () => ( {
	getPath: ( id ) => {
		const path = [];

		while ( id ) {
			const folder = mockFolders.find( ( item ) => item.id === id );
			path.unshift( folder );
			id = folder.parent;
		}

		return path;
	},
} ) );

describe( 'matchFolders', () => {
	it( 'keeps the parents of a match', () => {
		expect( [ ...matchFolders( mockFolders, ' żółty ' ) ] ).toEqual( [
			1, 2,
		] );
	} );

	it( 'shows everything for an empty search, nothing for no match', () => {
		expect( matchFolders( mockFolders, '  ' ) ).toBeNull();
		expect( matchFolders( mockFolders, 'xyz' ).size ).toBe( 0 );
	} );
} );
