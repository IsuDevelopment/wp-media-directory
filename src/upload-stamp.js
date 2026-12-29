/**
 * Send every upload with the folder it was dropped or picked in.
 *
 * WordPress uploads in two ways: plupload posts to async-upload.php, and from
 * 7.2 images on a cross-origin isolated page (Chrome, https) go through
 * `wp.mediaUploadPipeline` to `POST /wp/v2/media`. The pipeline takes the
 * files out of plupload in its own FilesAdded handler (priority 100), copying
 * `multipart_params` at that moment, so the folder must be there before it.
 */

/**
 * @param {Object}   uploader  plupload uploader.
 * @param {string}   param     Request field.
 * @param {Function} getFolder Folder for files added now.
 */
export function stampUploads( uploader, param, getFolder ) {
	// The pipeline hands some files back to plupload, which adds them again
	// (later, as new plupload files); they keep their first folder.
	const stamped = new WeakMap();

	const send = ( folder ) =>
		uploader.setOption( 'multipart_params', {
			...( uploader.getOption( 'multipart_params' ) || {} ),
			[ param ]: folder || '',
		} );

	uploader.bind(
		'FilesAdded',
		( up, files ) => {
			let picked;

			files.forEach( ( file ) => {
				const native = file.getNative?.();

				if ( native && stamped.has( native ) ) {
					file.imdFolder = stamped.get( native );
					return;
				}

				picked = picked ?? ( getFolder() || 0 );
				file.imdFolder = picked;

				if ( native ) {
					stamped.set( native, picked );
				}
			} );

			send( files[ 0 ]?.imdFolder );
		},
		null,
		1000
	);

	uploader.bind(
		'BeforeUpload',
		( up, file ) => send( file.imdFolder ),
		null,
		100
	);
}
