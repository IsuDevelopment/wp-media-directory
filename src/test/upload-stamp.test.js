/**
 * Uploads must carry their folder on both of core's upload paths
 * (see src/upload-stamp.js).
 */
import { stampUploads } from '../upload-stamp';

// The parts of plupload the module uses, handlers sorted by priority.
function fakeUploader() {
	const handlers = {};
	const options = { multipart_params: { action: 'upload-attachment' } };

	return {
		options,
		bind( name, fn, scope, priority = 0 ) {
			( handlers[ name ] = handlers[ name ] || [] ).push( {
				fn,
				priority,
			} );
			handlers[ name ].sort( ( a, b ) => b.priority - a.priority );
		},
		getOption: ( name ) => options[ name ],
		setOption: ( name, value ) => ( options[ name ] = value ),
		trigger( name, ...args ) {
			( handlers[ name ] || [] ).every(
				( { fn } ) => fn( this, ...args ) !== false
			);
		},
	};
}

const file = ( native = {} ) => ( { getNative: () => native } );

describe( 'stampUploads', () => {
	it( 'has the folder in the params before core takes the files over', () => {
		const uploader = fakeUploader();
		let seen = null;

		// Core's pipeline binds first, at priority 100, and stops the chain.
		uploader.bind(
			'FilesAdded',
			( up ) => {
				seen = up.options.multipart_params;
				return false;
			},
			null,
			100
		);
		stampUploads( uploader, 'imd_folder', () => 7 );
		uploader.trigger( 'FilesAdded', [ file() ] );

		expect( seen ).toEqual( {
			action: 'upload-attachment',
			imd_folder: 7,
		} );
	} );

	it( 'keeps the first folder of a file core hands back later', () => {
		const uploader = fakeUploader();
		let folder = 7;
		const native = {};

		stampUploads( uploader, 'imd_folder', () => folder );
		uploader.trigger( 'FilesAdded', [ file( native ) ] );
		folder = 9;

		const again = file( native );
		uploader.trigger( 'FilesAdded', [ again ] );
		uploader.trigger( 'BeforeUpload', again );

		expect( again.imdFolder ).toBe( 7 );
		expect( uploader.options.multipart_params.imd_folder ).toBe( 7 );
	} );

	it( 'clears the folder for uploads outside folders', () => {
		const uploader = fakeUploader();
		let folder = 7;

		stampUploads( uploader, 'imd_folder', () => folder );
		uploader.trigger( 'FilesAdded', [ file() ] );
		folder = 0;
		uploader.trigger( 'FilesAdded', [ file() ] );

		expect( uploader.options.multipart_params.imd_folder ).toBe( '' );
	} );
} );
