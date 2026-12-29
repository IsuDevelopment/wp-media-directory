/**
 * Small pieces shared by the sidebar and the content header.
 */
import {
	useEffect,
	useRef,
	useState,
	useSyncExternalStore,
} from '@wordpress/element';
import { SVG, Path } from '@wordpress/primitives';

import { can, getState, subscribe, fileItems, moveFolder } from '../store';
import { getPayload, isOurDrag, end } from '../drag';

export function useStore() {
	return useSyncExternalStore( subscribe, getState );
}

export function useViewFolder( view ) {
	return useSyncExternalStore( view.subscribe, view.getFolder );
}

const FOLDER_OUTLINE =
	'M4.5 5.5h4.4l1.6 2h9a.5.5 0 0 1 .5.5v10a.5.5 0 0 1-.5.5h-15A.5.5 0 0 1 4 18V6a.5.5 0 0 1 .5-.5ZM3 6v12a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 18V8a1.5 1.5 0 0 0-1.5-1.5h-8.3l-1.6-2H4.5A1.5 1.5 0 0 0 3 6Z';

export const folderIcon = (
	<SVG xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<Path d={ FOLDER_OUTLINE } />
	</SVG>
);

/**
 * A folder's icon: the outline in the text colour (dark, white when the row
 * is selected), filled with the folder's colour when it has one.
 *
 * @param {Object} props
 * @param {string} [props.color] Folder colour.
 */
export function FolderIcon( { color } ) {
	if ( ! color ) {
		return folderIcon;
	}

	return (
		<SVG xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
			<Path
				d="M4 6a.5.5 0 0 1 .5-.5h4.4l1.6 2h9a.5.5 0 0 1 .5.5v10a.5.5 0 0 1-.5.5h-15A.5.5 0 0 1 4 18V6Z"
				style={ { fill: color } }
			/>
			<Path d={ FOLDER_OUTLINE } />
		</SVG>
	);
}

export const allFilesIcon = (
	<SVG xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<Path d="M5 5.5h4v4H5v-4Zm-1.5 0A1.5 1.5 0 0 1 5 4h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 9 11H5a1.5 1.5 0 0 1-1.5-1.5v-4ZM15 5.5h4v4h-4v-4Zm-1.5 0A1.5 1.5 0 0 1 15 4h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 19 11h-4a1.5 1.5 0 0 1-1.5-1.5v-4ZM5 14.5h4v4H5v-4Zm-1.5 0A1.5 1.5 0 0 1 5 13h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 9 20H5a1.5 1.5 0 0 1-1.5-1.5v-4Zm11.5 0h4v4h-4v-4Zm-1.5 0A1.5 1.5 0 0 1 15 13h4a1.5 1.5 0 0 1 1.5 1.5v4A1.5 1.5 0 0 1 19 20h-4a1.5 1.5 0 0 1-1.5-1.5v-4Z" />
	</SVG>
);

// Folder with a folder inside: "show files from subfolders".
export const nestedIcon = (
	<SVG xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<Path d="M3.5 4h4.2l1.4 1.75H15a1 1 0 0 1 1 1V8h-1.5v-.75H8.4L7 5.5H4.5v9H6V16H3.5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm5 5h4.2l1.4 1.75H20a1 1 0 0 1 1 1V19a1 1 0 0 1-1 1H8.5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1Zm.5 1.5v8h10.5v-6.25h-6.1L11.9 10.5H9Z" />
	</SVG>
);

// Two chevrons pointing inwards: collapse every folder.
export const collapseAllIcon = (
	<SVG xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<Path d="m8.1 4 3.9 3.9L15.9 4l1.1 1.1-5 5-5-5L8.1 4Zm7.8 16L12 16.1 8.1 20 7 18.9l5-5 5 5-1.1 1.1Z" />
	</SVG>
);

export const unfiledIcon = (
	<SVG xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		<Path d="M4.5 5.5h4.4l1.6 2h9a.5.5 0 0 1 .5.5v10a.5.5 0 0 1-.5.5h-15A.5.5 0 0 1 4 18V6a.5.5 0 0 1 .5-.5ZM3 6v12a1.5 1.5 0 0 0 1.5 1.5h15A1.5 1.5 0 0 0 21 18V8a1.5 1.5 0 0 0-1.5-1.5h-8.3l-1.6-2H4.5A1.5 1.5 0 0 0 3 6Zm6.2 4.6 1.8 1.8-1.8 1.8 1 1 1.8-1.8 1.8 1.8 1-1-1.8-1.8 1.8-1.8-1-1-1.8 1.8-1.8-1.8-1 1Z" />
	</SVG>
);

function dropMode( folder, altKey ) {
	if ( ! folder ) {
		return 'remove';
	}

	return altKey ? 'add' : 'move';
}

/**
 * Make an element accept dragged files (and optionally folders).
 *
 * @param {Object}      args
 * @param {number|null} args.folder     Folder files land in, 0 takes them out of every folder; null rejects files.
 * @param {number|null} args.folderDrop Parent for dropped folders; null rejects folders.
 * @param {Function}    [args.onHover]  Called after hovering a while.
 * @return {Array} [ isOver, props ]
 */
export function useDropTarget( { folder, folderDrop, onHover } ) {
	const [ isOver, setIsOver ] = useState( false );
	const depth = useRef( 0 );
	const timer = useRef( null );

	useEffect( () => () => window.clearTimeout( timer.current ), [] );

	function accepts( event ) {
		const payload = getPayload();

		if ( ! payload || ! isOurDrag( event ) ) {
			return false;
		}

		if ( payload.type === 'files' ) {
			return can.organize && folder !== null && folder !== undefined;
		}

		return (
			can.manage &&
			folderDrop !== null &&
			folderDrop !== undefined &&
			payload.id !== folderDrop
		);
	}

	function reset() {
		depth.current = 0;
		setIsOver( false );
		window.clearTimeout( timer.current );
	}

	const props = {
		onDragEnter( event ) {
			if ( ! accepts( event ) ) {
				return;
			}

			event.preventDefault();
			depth.current += 1;
			setIsOver( true );

			if ( onHover && depth.current === 1 ) {
				timer.current = window.setTimeout( onHover, 700 );
			}
		},
		onDragOver( event ) {
			if ( ! accepts( event ) ) {
				return;
			}

			event.preventDefault();
			event.stopPropagation();
			event.dataTransfer.dropEffect =
				getPayload().type === 'files' && folder && event.altKey
					? 'copy'
					: 'move';
		},
		onDragLeave() {
			depth.current = Math.max( 0, depth.current - 1 );

			if ( depth.current === 0 ) {
				reset();
			}
		},
		onDrop( event ) {
			if ( ! accepts( event ) ) {
				return;
			}

			event.preventDefault();
			event.stopPropagation();
			reset();

			const payload = getPayload();
			end();

			if ( payload.type === 'files' ) {
				fileItems( {
					ids: payload.ids,
					folder,
					mode: dropMode( folder, event.altKey ),
					from: folder ? payload.from : null,
				} ).catch( () => {} );
			} else {
				moveFolder( payload.id, folderDrop ).catch( () => {} );
			}
		},
	};

	return [ isOver, props ];
}

/**
 * Inline text field for naming a folder.
 *
 * @param {Object}   props
 * @param {string}   props.value    Starting value.
 * @param {string}   props.label    Accessible label.
 * @param {Function} props.onSubmit Called with the trimmed name.
 * @param {Function} props.onCancel Called on Escape or an empty name.
 */
export function NameInput( { value = '', label, onSubmit, onCancel } ) {
	const ref = useRef();
	const done = useRef( false );

	useEffect( () => {
		ref.current?.focus();
		ref.current?.select();
	}, [] );

	function finish( save ) {
		if ( done.current ) {
			return;
		}

		done.current = true;

		const name = ref.current.value.trim();

		if ( save && name && name !== value ) {
			onSubmit( name );
		} else {
			onCancel();
		}
	}

	return (
		<input
			ref={ ref }
			type="text"
			className="imd-name-input components-text-control__input"
			defaultValue={ value }
			aria-label={ label }
			maxLength={ 200 }
			onKeyDown={ ( event ) => {
				event.stopPropagation();

				if ( event.key === 'Enter' ) {
					event.preventDefault();
					finish( true );
				}

				if ( event.key === 'Escape' ) {
					event.preventDefault();
					finish( false );
				}
			} }
			onBlur={ () => finish( true ) }
			onClick={ ( event ) => event.stopPropagation() }
		/>
	);
}
