/**
 * Hook the folders into core's Backbone media views.
 *
 * AttachmentsBrowser is the file grid in both the Media Library and every
 * media modal, so patching it once covers all of them.
 */
import { createRoot } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

import Sidebar from './components/sidebar';
import ContentHeader from './components/content-header';
import {
	ALL,
	UNASSIGNED,
	can,
	config,
	getFolder,
	getLastFolder,
	getPath,
	getState,
	isVisibleIn,
	isWithin,
	normalizeFolder,
	refresh,
	rememberFolder,
	requestMove,
	subscribe,
} from './store';
import { createView, folderProps, getActiveView, setActiveView } from './view';
import { startFiles } from './drag';
import { showFolders } from './file-folder';
import fitPanel from './fit-panel';
import { stampUploads } from './upload-stamp';

const { media } = window.wp;
const browsers = new Set();

/**
 * Backbone view that hosts a React root.
 *
 * @param {string}   className Class.
 * @param {Function} render    Returns the element to render.
 * @param {Function} [onMount] Runs once mounted; may return a cleanup.
 * @return {Function} View class.
 */
function reactView( className, render, onMount ) {
	return media.View.extend( {
		className,
		render() {
			if ( ! this.root ) {
				this.root = createRoot( this.el );
				this.root.render( render() );
				this.cleanup = onMount?.( this.el );
			}
			return this;
		},
		remove() {
			this.cleanup?.();
			this.root?.unmount();
			this.root = null;
			return media.View.prototype.remove.apply( this, arguments );
		},
	} );
}

/* ----------------------------------------------------------------------------
 * Folder label on tiles: where a file actually lives.
 * ------------------------------------------------------------------------- */

/**
 * Text for a tile's folder badge, or null when it would say nothing new.
 *
 * @param {number[]}           folders Folders of the file.
 * @param {number|string|null} current Folder being viewed.
 * @return {Object|null} { label, title }.
 */
function badgeFor( folders, current ) {
	const known = folders.filter( ( id ) => getFolder( id ) );
	const fullPath = ( id ) =>
		getPath( id )
			.map( ( item ) => item.name )
			.join( ' / ' );

	if ( ! known.length || current === UNASSIGNED ) {
		return null;
	}

	if ( typeof current === 'number' ) {
		if ( known.includes( current ) ) {
			return null;
		}

		const inside = known.find( ( id ) => isWithin( id, current ) );

		if ( ! inside ) {
			return null;
		}

		const path = getPath( inside );
		const start = path.findIndex( ( item ) => item.id === current ) + 1;

		const title = known.map( fullPath ).join( '\n' );

		return {
			label: path
				.slice( start )
				.map( ( item ) => item.name )
				.join( ' / ' ),
			title,
		};
	}

	const title = known.map( fullPath ).join( '\n' );
	const first = getFolder( known[ 0 ] ).name;

	return {
		label: known.length > 1 ? `${ first } +${ known.length - 1 }` : first,
		title,
	};
}

function decorate( element, model, current ) {
	const preview = element.querySelector( '.attachment-preview' );

	if ( ! preview || ! model ) {
		return;
	}

	preview.querySelector( '.imd-badge' )?.remove();

	const badge = badgeFor( model.get( 'imdFolders' ) || [], current );

	if ( ! badge ) {
		return;
	}

	const span = document.createElement( 'span' );
	span.className = 'imd-badge';
	span.title = badge.title;
	span.textContent = badge.label;
	preview.appendChild( span );
}

function decorateAll() {
	browsers.forEach( ( browser ) => {
		const current = browser.imdView.getFolder();

		browser
			.$( 'li.attachment[data-id]' )
			.each( ( i, element ) =>
				decorate(
					element,
					media.attachment( element.dataset.id ),
					current
				)
			);
	} );
}

const Attachment = media.view.Attachment;
const attachmentInit = Attachment.prototype.initialize;
const attachmentRender = Attachment.prototype.render;

Attachment.prototype.initialize = function () {
	attachmentInit.apply( this, arguments );
	// Rendering the details again would drop text being typed there.
	this.listenTo( this.model, 'change:imdFolders', () =>
		this.$el.is( DETAILS ) ? showFolderLine( this ) : this.render()
	);
};

// The details of one file: modal sidebar and the library's details dialog.
const DETAILS = '.attachment-details';

/**
 * "Folder: Clients / Smith — Move" in the details of a file.
 *
 * @param {Object} view Attachment.Details view.
 */
function showFolderLine( view ) {
	const id = view.model.get( 'id' );
	const place = view.el.querySelector(
		'.attachment-info > .details, .attachment-info .details'
	);

	if ( ! place || ! id ) {
		return;
	}

	showFolders(
		place,
		( view.model.get( 'imdFolders' ) || [] )
			.filter( ( folder ) => getFolder( folder ) )
			.map( ( folder ) =>
				getPath( folder )
					.map( ( item ) => item.name )
					.join( ' / ' )
			),
		can.organize
			? () =>
					requestMove( {
						ids: [ id ],
						from: getActiveView()?.getFolder() ?? ALL,
					} )
			: null
	);
}

const { Details } = Attachment;
const detailsRender = Details.prototype.render;

Details.prototype.render = function () {
	detailsRender.apply( this, arguments );
	showFolderLine( this );
	return this;
};

/**
 * Whether a collection is a library query the folders may filter.
 *
 * "Edit gallery"/"Edit playlist" grids are a Selection built from
 * `wp.media.query( { post__in, query: true } )` (block editor MediaUpload), so
 * `query` alone passes; setting folder props there re-queries the gallery
 * down to "folder ∩ gallery" and drops its files.
 *
 * @param {Object} collection Attachments collection.
 * @return {boolean} True for a real library query.
 */
function isLibrary( collection ) {
	const props = collection?.props;

	return (
		!! props?.get( 'query' ) &&
		! ( collection instanceof media.model.Selection ) &&
		! props.get( 'post__in' )
	);
}

Attachment.prototype.render = function () {
	attachmentRender.apply( this, arguments );

	if ( isLibrary( this.collection ) ) {
		decorate(
			this.el,
			this.model,
			normalizeFolder( this.collection.props.get( config.folderVar ) )
		);
	}

	return this;
};

let lastTree = getState().tree;

subscribe( ( state ) => {
	if ( state.tree !== lastTree ) {
		lastTree = state.tree;
		decorateAll();
	}
} );

/* ----------------------------------------------------------------------------
 * The browser itself.
 * ------------------------------------------------------------------------- */

/**
 * Load files for new query props, then swap them in at once.
 *
 * Setting props on the live collection empties the grid first and refills
 * it when the server answers, which flashes and collapses the page. Here the
 * old files stay until the new page is ready.
 *
 * @param {Object} browser AttachmentsBrowser.
 * @param {Object} [next]  Props to change; none reloads the current ones.
 * @param {number} [want]  Files to fetch before swapping (more than a page
 *                         keeps the user's place in a long, scrolled grid).
 * @return {Promise} Resolves once swapped; never for a superseded load.
 */
function load( browser, next = {}, want = 0 ) {
	const collection = browser.collection;
	const token = ( browser.imdToken = ( browser.imdToken || 0 ) + 1 );
	const props = { ...collection.props.toJSON(), ...next };
	// Query.get() edits the object it is given.
	const query = media.model.Query.get( { ...props } );
	const spinner = browser.toolbar?.get( 'spinner' );

	spinner?.show();
	browser.$el.addClass( 'imd-is-loading' );

	return new Promise( ( resolve ) => {
		const done = () => {
			if ( token !== browser.imdToken ) {
				return;
			}

			// Search or a filter changed while this was loading: core already
			// queried for it in the old folder, so ask again with both.
			if (
				! window._.isEqual( props, {
					...collection.props.toJSON(),
					...next,
				} )
			) {
				load( browser, next ).then( resolve );
				return;
			}

			spinner?.hide();
			browser.$el.removeClass( 'imd-is-loading' );
			collection.props.set( next, { silent: true } );
			collection.mirror( query );
			resolve();
		};
		const fetchPage = () =>
			query.more().then( () => {
				if (
					token === browser.imdToken &&
					query.length < want &&
					query.hasMore()
				) {
					fetchPage();
				} else {
					done();
				}
			}, done );

		fetchPage();
	} );
}

/**
 * Take files out of the grid that left the open folder.
 *
 * Core's query keeps its own list: a model left there jumps back into the grid
 * on its next change, and with pages still to come the server's pages have
 * shifted, so the next one would skip as many files as were moved. Drop them
 * from both, and refetch when there is more to load.
 *
 * @param {Object}   browser AttachmentsBrowser.
 * @param {Object[]} models  Attachment models.
 * @return {number} How many files to load again, 0 when all are loaded.
 */
function removeFromGrid( browser, models ) {
	const { collection } = browser;
	const query = collection.mirroring;
	const loaded = collection.length;
	const hasMore = !! query?.hasMore?.();

	browser.options.selection?.remove( models );
	// Bulk buttons only re-check the selection on this event.
	browser.controller.trigger( 'selection:toggle' );
	query?.remove( models );
	collection.remove( models );

	return hasMore ? loaded : 0;
}

/**
 * Tell loaded files which folders they are in now.
 *
 * @param {Object} map Attachment ID => folder IDs.
 * @return {Object[]} Their models.
 */
function setFolders( map ) {
	return Object.entries( map ).map( ( [ id, folders ] ) => {
		const model = media.model.Attachment.get( Number( id ) );
		model.set( 'imdFolders', folders.map( Number ) );
		return model;
	} );
}

function createBrowserView( browser, kind, initial ) {
	const show = ( folder, nested, want ) =>
		load( browser, folderProps( config, folder, nested ), want ).then( () =>
			view.setShown( { folder, nested } )
		);

	// Always with the folder props: a reload replaces a folder switch that is
	// still loading, which would otherwise be lost.
	const reload = ( want = browser.collection.length ) =>
		show(
			view.getFolder(),
			getState().nested,
			view.getShown().folder === view.getFolder() ? want : 0
		);

	// In the library, files selected in the folder just left would stay
	// selected out of sight, and "Delete permanently" would take them too.
	// A modal keeps them: picking from several folders is the point there.
	const clearSelection = () => {
		if ( kind === 'grid' ) {
			browser.options.selection?.reset();
			browser.controller.trigger( 'selection:toggle' );
		}
	};

	const view = createView( {
		kind,
		initial,
		onChange( folder ) {
			clearSelection();
			show( folder, getState().nested );

			if ( kind === 'grid' ) {
				const url = new URL( window.location.href );

				if ( folder === ALL ) {
					url.searchParams.delete( config.folderVar );
				} else {
					url.searchParams.set( config.folderVar, folder );
				}

				window.history.replaceState( window.history.state, '', url );
			}
		},
		handlers: {
			onNestedChange( nested ) {
				clearSelection();
				show( view.getFolder(), nested );
			},
			onFiled( map, isUndo ) {
				const gone = setFolders( map ).filter(
					( model ) =>
						! isVisibleIn(
							model.get( 'imdFolders' ),
							view.getFolder(),
							getState().nested
						)
				);

				if ( isUndo ) {
					reload();
				} else if ( gone.length ) {
					const want = removeFromGrid( browser, gone );

					if ( want ) {
						reload( want );
					}
				}
			},
			onFoldersRemoved( ids, map = {} ) {
				const current = view.getFolder();

				setFolders( map );

				if ( ids.includes( current ) ) {
					view.setFolder( ALL );
				} else if ( current !== ALL ) {
					reload();
				}
			},
			onTreeMoved() {
				if (
					typeof view.getFolder() === 'number' &&
					getState().nested
				) {
					reload();
				}
			},
			onFilesDeleted( ids ) {
				ids.forEach( ( id ) => {
					const model = media.model.Attachment.get( id );
					// Collections drop a model on its destroy event.
					model.trigger( 'destroy', model, model.collection );
				} );
			},
		},
	} );

	view.browser = browser;
	view.reload = reload;

	return view;
}

const SidebarView = ( view ) =>
	reactView(
		'imd-sidebar',
		() => <Sidebar view={ view } />,
		view.kind === 'grid' ? fitPanel : undefined
	);
// The modal's "No items found" box sits over the files; keep it below the header.
const HeaderView = ( view, browser ) =>
	reactView(
		'imd-content-header-wrap',
		() => <ContentHeader view={ view } />,
		( element ) => {
			const observer = new window.ResizeObserver( () =>
				browser.el.style.setProperty(
					'--imd-header-height',
					`${ element.offsetHeight }px`
				)
			);
			observer.observe( element );
			return () => observer.disconnect();
		}
	);

/**
 * In the modal core scrolls the file list itself, which would leave the
 * header behind it. Scroll the wrapper instead, header included.
 *
 * @param {Object} browser AttachmentsBrowser.
 */
function scrollWrapper( browser ) {
	const list = browser.attachments;
	const wrapper = browser.attachmentsWrapper?.el;

	if ( ! list?.options.infiniteScrolling || ! wrapper ) {
		return;
	}

	window.jQuery( list.options.scrollElement ).off( 'scroll', list.scroll );
	list.options.scrollElement = wrapper;
	window.jQuery( wrapper ).on( 'scroll', list.scroll );
	browser.$el.addClass( 'imd-scroll-wrapper' );
}

/**
 * "Move to folder" next to "Delete permanently" in bulk select.
 *
 * @param {Object} browser AttachmentsBrowser of the library grid.
 */
function addMoveButton( browser ) {
	const { controller, toolbar } = browser;
	const button = new media.view.Button( {
		text: __( 'Move to folder', 'isudev-media-directory' ),
		style: 'primary',
		size: '',
		disabled: true,
		controller,
		priority: -85, // Before core's delete button (-80).
		click() {
			requestMove( {
				ids: controller.state().get( 'selection' ).pluck( 'id' ),
				from: browser.imdView.getFolder(),
				// Leaves bulk select, like core after deleting.
				onDone: () => controller.trigger( 'selection:action:done' ),
			} );
		},
	} );
	const update = () => {
		button.model.set(
			'disabled',
			! controller.state().get( 'selection' ).length
		);
		button.$el
			.addClass( 'imd-move-button' )
			.toggleClass( 'hidden', ! controller.isModeActive( 'select' ) );
	};

	toolbar.set( 'imdMoveButton', button.render() );
	button.listenTo(
		controller,
		'selection:toggle select:activate select:deactivate',
		update
	);
	button.listenTo( button.model, 'change', update );
	update();
}

const Browser = media.view.AttachmentsBrowser;
const browserInit = Browser.prototype.initialize;
const browserDispose = Browser.prototype.dispose;

Browser.prototype.initialize = function () {
	const props = this.collection?.props;
	const enabled = isLibrary( this.collection );
	let view = null;

	if ( enabled ) {
		const kind = this.controller.isModeActive?.( 'grid' )
			? 'grid'
			: 'modal';
		const initial =
			kind === 'grid' && config.folder !== null
				? normalizeFolder( config.folder )
				: getLastFolder();

		view = createBrowserView( this, kind, initial );
		rememberFolder( initial );

		// Before the first fetch, so the grid opens straight in the folder.
		props.set( folderProps( config, initial, getState().nested ) );
	}

	browserInit.apply( this, arguments );

	if ( ! view ) {
		return;
	}

	this.imdView = view;
	this.el.imdView = view;
	this.$el.addClass( 'imd-has-folders' );
	browsers.add( this );

	this.views.add( new ( SidebarView( view ) )(), { at: 0 } );
	this.views.add(
		'.attachments-wrapper',
		new ( HeaderView( view, this ) )(),
		{ at: 0 }
	);

	if ( view.kind === 'modal' ) {
		scrollWrapper( this );
	} else if ( can.organize ) {
		addMoveButton( this );
	}

	// Uploads go to the folder of the view the pointer is in.
	this.$el.on( 'mouseenter dragenter', () => setActiveView( view ) );
};

Browser.prototype.dispose = function () {
	if ( this.imdView ) {
		this.imdView.unregister();
		browsers.delete( this );
	}

	return browserDispose.apply( this, arguments );
};

/* ----------------------------------------------------------------------------
 * Dragging tiles, shift/cmd selecting in the library grid.
 * ------------------------------------------------------------------------- */

function browserFor( element ) {
	return element.closest( '.imd-has-folders' )?.imdView?.browser || null;
}

document.addEventListener( 'mouseover', ( event ) => {
	const tile = event.target.closest?.( '.imd-has-folders li.attachment' );

	if ( tile && ! tile.draggable && can.organize ) {
		tile.draggable = true;
	}
} );

document.addEventListener( 'dragstart', ( event ) => {
	const tile = event.target.closest?.( '.imd-has-folders li.attachment' );
	const browser = tile && browserFor( tile );

	if ( ! browser || ! can.organize ) {
		return;
	}

	const id = Number( tile.dataset.id );
	const selection = browser.options.selection;
	// Only what is in sight: a modal's selection may hold files from other folders.
	const ids = selection?.get( id )
		? selection
				.pluck( 'id' )
				.filter( ( item ) => browser.collection.get( item ) )
		: [ id ];

	startFiles( event, ids, browser.imdView.getFolder() );
} );

// In the library grid a plain click opens the file; shift/cmd/ctrl-click
// switches to bulk select instead, so ranges work without hunting for the button.
document.addEventListener(
	'click',
	( event ) => {
		if ( ! ( event.shiftKey || event.metaKey || event.ctrlKey ) ) {
			return;
		}

		const tile = event.target.closest?.( '.imd-has-folders li.attachment' );
		const frame = tile && browserFor( tile )?.controller;

		if (
			frame?.isModeActive?.( 'grid' ) &&
			! frame.isModeActive( 'select' )
		) {
			frame.deactivateMode( 'edit' ).activateMode( 'select' );
		}
	},
	true
);

/* ----------------------------------------------------------------------------
 * Uploads: stamp each file with its folder when queued.
 * ------------------------------------------------------------------------- */

// plupload reads dropped files asynchronously, so FilesAdded can fire after
// the user has already clicked another folder. Take the folder at drop/pick time.
let pickedFolder = null;

/**
 * The folder uploads go to now. A modal that opened on "Upload files" has no
 * view yet; its library will open in the last folder, so file them there.
 *
 * @return {number} Folder ID, 0 for none.
 */
function uploadFolder() {
	const view = getActiveView();
	const folder = view ? view.uploadFolder() : getLastFolder();

	return typeof folder === 'number' ? folder : 0;
}

function pickFolder( event ) {
	const isFileDrop =
		event.type === 'drop' && event.dataTransfer?.types?.includes( 'Files' );
	const isFilePick = event.type === 'change' && event.target?.type === 'file';

	if ( isFileDrop || isFilePick ) {
		pickedFolder = uploadFolder();
	}
}

document.addEventListener( 'drop', pickFolder, true );
document.addEventListener( 'change', pickFolder, true );

const uploaderInit = window.wp.Uploader.prototype.init;

window.wp.Uploader.prototype.init = function () {
	uploaderInit.apply( this, arguments );

	const uploader = this.uploader;

	stampUploads( uploader, config.folderVar, () => {
		const folder = pickedFolder ?? uploadFolder();
		pickedFolder = null;
		return folder;
	} );

	uploader.bind( 'UploadComplete', refresh );
};

// Uploads that skip plupload (a file dropped on an Image block, featured image)
// go through REST and never reach UploadComplete, so the tree counts went stale.
window.wp.apiFetch?.use( ( options, next ) => {
	const result = next( options );
	const target = options.path || options.url || '';

	if (
		( options.method === 'POST' &&
			/\/wp\/v2\/media\/?(\?|$)/.test( target ) ) ||
		( options.method === 'DELETE' && /\/wp\/v2\/media\/\d+/.test( target ) )
	) {
		result.then( refresh, () => {} );
	}

	return result;
} );

// Opening a folder while files still upload into it loads the finished ones from
// the server next to their upload tiles; core then gives both the same ID.
window.wp.Uploader.queue.on( 'reset', () =>
	browsers.forEach( ( browser ) => {
		const ids = browser.collection.pluck( 'id' ).filter( Boolean );

		if ( new Set( ids ).size < ids.length ) {
			browser.imdView.reload();
		}
	} )
);

// Files deleted, trashed or restored with core's own buttons (bulk delete, the
// details modal) change the folder counts too.
const attachmentSync = media.model.Attachment.prototype.sync;

media.model.Attachment.prototype.sync = function ( method, model ) {
	const changesCounts =
		method === 'delete' ||
		( method === 'update' && model?.hasChanged?.( 'status' ) );
	const result = attachmentSync.apply( this, arguments );

	if ( changesCounts ) {
		result?.then?.( refresh, () => {} );
	}

	return result;
};

// Core's Query observes wp.Uploader.queue only for a fixed list of args, so a
// folder query never shows new uploads until reload. Observe it, filtered by folder.
const QUERY_OBSERVED_ARGS = [
	's',
	'order',
	'orderby',
	'posts_per_page',
	'post_mime_type',
	'post_parent',
	'author',
];
const queryInit = media.model.Query.prototype.initialize;

media.model.Query.prototype.initialize = function () {
	queryInit.apply( this, arguments );

	const args = this.args || {};
	const folder = normalizeFolder( args[ config.folderVar ] );
	const allowed = [
		...QUERY_OBSERVED_ARGS,
		config.folderVar,
		config.nestedVar,
	];

	if (
		folder === ALL ||
		! window.wp.Uploader ||
		Object.keys( args ).some( ( key ) => ! allowed.includes( key ) )
	) {
		return;
	}

	const nested = !! Number( args[ config.nestedVar ] );

	this.filters.imdFolder = ( attachment ) => {
		const saved = attachment.get( 'imdFolders' );
		const picked = attachment.get( 'file' )?.imdFolder;
		const folders = saved
			? saved.map( Number )
			: [ picked ].filter( Boolean );

		return isVisibleIn( folders, folder, nested );
	};
	this.observe( window.wp.Uploader.queue );
};
