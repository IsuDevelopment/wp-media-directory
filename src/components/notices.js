/**
 * Page-wide UI: snackbars with Undo, the delete and move dialogs, above the media modal.
 */
import { SnackbarList } from '@wordpress/components';

import { dismiss, getFolder, requestDelete, requestMove } from '../store';
import { useStore } from './common';
import DeleteFolderModal from './delete-folder-modal';
import MoveModal from './move-modal';

export default function Notices() {
	const { notices, deleting, moving } = useStore();
	const folder = deleting ? getFolder( deleting ) : null;

	return (
		<>
			<SnackbarList
				className="imd-notices"
				notices={ notices }
				onRemove={ dismiss }
			/>
			{ folder && (
				<DeleteFolderModal
					key={ folder.id }
					folder={ folder }
					onClose={ () => requestDelete( null ) }
				/>
			) }
			{ moving && (
				<MoveModal
					moving={ moving }
					onClose={ () => requestMove( null ) }
				/>
			) }
		</>
	);
}
