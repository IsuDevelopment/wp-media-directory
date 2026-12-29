/**
 * Swap the list table's rows, pagination and sort links from a fetched copy of the page.
 *
 * Pure DOM, no WordPress imports, so it is unit-tested (src/test/list-swap.test.js).
 * Only standard CSS selectors here: jQuery's `:checkbox` throws in
 * querySelectorAll, which once turned every folder switch into a full reload.
 */

const SORT_LINKS = '#posts-filter thead th a, #posts-filter tfoot th a';
const REFERER = 'input[name="_wp_http_referer"]';

/**
 * Swap rows and pagination from a freshly fetched copy of the page.
 *
 * @param {HTMLFormElement} form List form.
 * @param {Document}        next Fetched page.
 * @return {boolean} Whether the fetched page had a list to swap in.
 */
export function swapTable( form, next ) {
	const rows = next.getElementById( 'the-list' );
	const list = form.querySelector( '#the-list' );

	if ( ! rows || ! list ) {
		return false;
	}

	list.innerHTML = rows.innerHTML;

	const pages = form.querySelectorAll( '.tablenav .tablenav-pages' );
	const nextPages = next.querySelectorAll(
		'#posts-filter .tablenav .tablenav-pages'
	);

	pages.forEach( ( element, index ) => {
		if ( nextPages[ index ] ) {
			element.replaceWith(
				document.importNode( nextPages[ index ], true )
			);
		} else {
			element.remove();
		}
	} );

	// Sort links are built from the page URL, so they hold the open folder.
	const nextLinks = next.querySelectorAll( SORT_LINKS );

	form.querySelectorAll( SORT_LINKS ).forEach( ( link, index ) => {
		const href = nextLinks[ index ]?.getAttribute( 'href' );

		if ( href ) {
			link.setAttribute( 'href', href );
		}
	} );

	// Where core returns to after a bulk action.
	const referer = next.querySelector( `#posts-filter ${ REFERER }` );
	const ownReferer = form.querySelector( REFERER );

	if ( referer && ownReferer ) {
		ownReferer.value = referer.getAttribute( 'value' );
	}

	form.querySelectorAll(
		'thead .check-column input[type="checkbox"], tfoot .check-column input[type="checkbox"]'
	).forEach( ( checkbox ) => ( checkbox.checked = false ) );

	return true;
}
