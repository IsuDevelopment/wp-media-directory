/**
 * "Move to folder": the way to file things without dragging — for touch,
 * keyboards, long trees and anyone who does not guess that tiles can be dragged.
 */
import { Button, Modal, SearchControl } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __, _n, sprintf } from '@wordpress/i18n';
import { plus } from '@wordpress/icons';
import clsx from 'clsx';

import {
	can,
	createFolder,
	fileItems,
	getChildren,
	getFolder,
	getState,
	moveFolder,
} from '../store';
import {
	FolderIcon,
	NameInput,
	allFilesIcon,
	folderIcon,
	unfiledIcon,
} from './common';
import { matchFolders } from '../match-folders';

/**
 * Every folder in tree order with its depth, without a folder being moved.
 *
 * @param {number}   parent  Parent ID.
 * @param {number}   depth   Depth.
 * @param {number}   exclude Folder being moved, 0 for none.
 * @param {Set|null} visible Search result, null for all.
 * @return {Object[]} { folder, depth }.
 */
function flatten( parent, depth, exclude, visible ) {
	return getChildren( parent )
		.filter(
			( folder ) =>
				folder.id !== exclude &&
				( ! visible || visible.has( folder.id ) )
		)
		.flatMap( ( folder ) => [
			{ folder, depth },
			...flatten( folder.id, depth + 1, exclude, visible ),
		] );
}

function Choice( { value, selected, onSelect, icon, label, depth, disabled } ) {
	return (
		// eslint-disable-next-line jsx-a11y/label-has-associated-control -- Wraps its radio; the rule misses the name inside a span.
		<label
			className={ clsx( 'imd-pick__row', {
				'is-selected': selected === value,
				'is-disabled': disabled,
			} ) }
			style={ { '--imd-depth': depth || 0 } }
		>
			<input
				type="radio"
				name="imd-pick"
				value={ value }
				checked={ selected === value }
				disabled={ disabled }
				onChange={ () => onSelect( value ) }
			/>
			<span className="imd-row__icon">{ icon }</span>
			<span className="imd-row__name">{ label }</span>
		</label>
	);
}

/**
 * @param {Object}   props
 * @param {Object}   props.moving  { ids, from, onDone? } for files or { folder } for a folder.
 * @param {Function} props.onClose Close the dialog.
 */
export default function MoveModal( { moving, onClose } ) {
	const [ target, setTarget ] = useState( null );
	const [ search, setSearch ] = useState( '' );
	const [ naming, setNaming ] = useState( false );
	const [ busy, setBusy ] = useState( false );

	const { ids, from } = moving;
	const folder = moving.folder ? getFolder( moving.folder ) : null;
	const { folders } = getState().tree;
	const rows = flatten(
		0,
		0,
		folder?.id || 0,
		matchFolders( folders, search )
	);

	// Where the folder, or the files, already are.
	const here = folder ? folder.parent : from;

	function submit( event ) {
		event.preventDefault();

		if ( target === null || busy ) {
			return;
		}

		setBusy( true );

		const done = folder
			? moveFolder( folder.id, target )
			: fileItems( {
					ids,
					folder: target,
					mode: target ? 'move' : 'remove',
					from: target ? from : null,
			  } );

		done.then(
			() => {
				onClose();
				moving.onDone?.();
			},
			() => setBusy( false )
		);
	}

	function create( name ) {
		setNaming( false );
		createFolder( name, target || 0 ).then(
			( id ) => {
				setSearch( '' );
				setTarget( id );
			},
			() => {}
		);
	}

	const title = folder
		? sprintf(
				/* translators: %s: folder name. */
				__( 'Move “%s”', 'isudev-media-directory' ),
				folder.name
		  )
		: sprintf(
				/* translators: %d: number of files. */
				_n(
					'Move %d file',
					'Move %d files',
					ids.length,
					'isudev-media-directory'
				),
				ids.length
		  );

	return (
		<Modal
			title={ title }
			onRequestClose={ busy ? () => {} : onClose }
			size="medium"
			className="imd-move-modal"
			overlayClassName="imd-delete-overlay"
		>
			<form onSubmit={ submit }>
				{ folders.length > 6 && (
					<SearchControl
						__nextHasNoMarginBottom
						label={ __(
							'Search folders',
							'isudev-media-directory'
						) }
						placeholder={ __(
							'Search folders',
							'isudev-media-directory'
						) }
						value={ search }
						onChange={ setSearch }
					/>
				) }

				<div
					className="imd-pick"
					role="radiogroup"
					aria-label={ __( 'Folder', 'isudev-media-directory' ) }
				>
					{ ! search && (
						<Choice
							value={ 0 }
							selected={ target }
							onSelect={ setTarget }
							icon={ folder ? allFilesIcon : unfiledIcon }
							label={
								folder
									? __(
											'Top level',
											'isudev-media-directory'
									  )
									: __(
											'Not in a folder',
											'isudev-media-directory'
									  )
							}
							disabled={
								folder ? here === 0 : here === 'unassigned'
							}
						/>
					) }
					{ rows.map( ( { folder: item, depth } ) => (
						<Choice
							key={ item.id }
							value={ item.id }
							selected={ target }
							onSelect={ setTarget }
							icon={ <FolderIcon color={ item.color } /> }
							label={ item.name }
							depth={ depth }
							disabled={ !! folder && item.id === here }
						/>
					) ) }
					{ search && ! rows.length && (
						<p className="imd-pick__empty">
							{ __(
								'No folders found.',
								'isudev-media-directory'
							) }
						</p>
					) }
				</div>

				{ can.manage && ! folder && (
					<div className="imd-pick__new">
						{ naming ? (
							<>
								<span className="imd-row__icon">
									{ folderIcon }
								</span>
								<NameInput
									label={ __(
										'New folder name',
										'isudev-media-directory'
									) }
									onSubmit={ create }
									onCancel={ () => setNaming( false ) }
								/>
							</>
						) : (
							<Button
								icon={ plus }
								size="compact"
								variant="tertiary"
								onClick={ () => setNaming( true ) }
							>
								{ target
									? sprintf(
											/* translators: %s: folder name. */
											__(
												'New folder in “%s”',
												'isudev-media-directory'
											),
											getFolder( target )?.name
									  )
									: __(
											'New folder',
											'isudev-media-directory'
									  ) }
							</Button>
						) }
					</div>
				) }

				<div className="imd-delete-modal__actions">
					<Button
						__next40pxDefaultSize
						variant="tertiary"
						onClick={ onClose }
						disabled={ busy }
					>
						{ __( 'Cancel', 'isudev-media-directory' ) }
					</Button>
					<Button
						__next40pxDefaultSize
						type="submit"
						variant="primary"
						isBusy={ busy }
						disabled={ busy || target === null }
					>
						{ __( 'Move', 'isudev-media-directory' ) }
					</Button>
				</div>
			</form>
		</Modal>
	);
}
