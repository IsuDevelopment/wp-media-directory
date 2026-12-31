# Code map

Where everything lives and how a click turns into SQL. Read with
[`AGENTS.md`](../AGENTS.md), which holds the rules. `npm run test:docs` keeps
this file honest: every file, REST route and WordPress hook must appear here.

## Big picture

```
 Browser (wp-admin)                                         Server
 ─────────────────────────────────────────────              ─────────────────────────────
 core media views (Backbone)                                admin-ajax query-attachments
   AttachmentsBrowser ── patched by src/media.js ──props──►   └ includes/query.php  ─┐
     ├ .imd-sidebar        React <Sidebar>                                          │
     ├ .imd-content-header React <ContentHeader>                                    ├► includes/folders.php
     └ Attachment tiles    folder badge                                             │   (only DB access)
 list table (upload.php?mode=list) ── src/list.js                                   │        │
                                                                                    │   {prefix}imd_folders
 src/store.js  (one shared state + undo stack) ── apiFetch ──► REST isudev-media-directory/v1   {prefix}imd_folder_items
                                                                 └ includes/rest.php ┘
 wp.Uploader (plupload) ── multipart imd_folder ─────────────► async-upload.php
                                                                 └ includes/admin.php file_upload()
```

## PHP (`includes/`)

| File | Namespace | Role |
| --- | --- | --- |
| `isudev-media-directory.php` | `IsuDevMediaDirectory` | Bootstrap: `VERSION`, `PATH`, `URL`, requires, every module's `boot()`, activation hook, WP-CLI registration, textdomain. |
| `schema.php` | `…\Schema` | Table names (`folders_table()`, `items_table()`), `install()` via `dbDelta`, `maybe_upgrade()` on `plugins_loaded` when `DB_VERSION` changes. |
| `folders.php` | `…\Folders` | **Repository — the only code that touches the tables.** Tree reads, CRUD, `subtree()`, `scope()`, `of()`, `set()`, `insert_items()`, `attachments_in()`, `delete()` → snapshot, `restore()`, `tree()` with counts. |
| `query.php` | `…\Query` | Narrows attachment queries: `ajax_query_attachments_args` (grid + modals), `pre_get_posts` (list view), `posts_where` (the SQL), `the_posts` (primes folder IDs), `folders_of()` cache. |
| `rest.php` | `…\REST` | All routes. Every write returns the fresh `tree` plus what the client needs to undo. |
| `admin.php` | `…\Admin` | Enqueue on `wp_enqueue_media` + `upload.php`, `window.isudevMediaDirectory` config, `imdFolders` in attachment JSON, filing uploads (`add_attachment`), "Upload to folder" field on `media-new.php`, "Folder" column in the list view, `importFrom`/`importUrl` for the first-run hint, cleanup on `delete_attachment`. |
| `download.php` | `…\Download` | Folder → ZIP: `build()` (originals via `wp_get_original_image_path`, subfolders as directories, files the user cannot `read_post` skipped, `CM_STORE`, duplicate names get ` (2)`), `handle()` streams it on `admin-post.php?action=isudev_media_directory_download&folder=` (nonce + `upload_files` + `imd_view_folders`). `base_url()` → `config.download` (empty without the zip extension, which hides the menu item). |
| `settings.php` | `…\Settings` | Every tab is white core `.postbox` panels (`panel_open()` / `panel_close()`, small inline CSS in `enqueue_styles()`). Preferences: `preference_defs()` (nested, tiles, reveal, per_post_type), site defaults `get()`, per-user `prefs_for_user()` / `save_prefs_for_user()` / `prefs_for_js()`. Media → Folder settings (admins only) with tabs General (preference defaults), Permissions (matrix form), Import (per-source preview, merge/separate, HappyFiles permissions, cleanup with confirmation). Results via a per-user transient notice. |
| `permissions.php` | `…\Permissions` | Role × action matrix (option `isudev_media_directory_permissions`) granted as capabilities `imd_view_folders`, `imd_organize_files`, `imd_manage_folders`, `imd_delete_folders` via `user_has_cap`. `can_delete()` = delete cap, or manage cap on an empty folder. `for_js()` → `config.can`. |
| `import.php` | `…\Import` | Import engine: `sources()` registry (filter `isudev_media_directory/import_sources`), `preview()`, `run( $source, merge\|separate )`, `first_with_folders()`, `happyfiles_permissions()`, `cleanup()` (refused while the source plugin is active), conflict notice. Idempotent via `import_ref = <source>:<source id>` (`<source>:root` for the separate-mode folder). |
| `import/class-source.php` | `…\Import\Source` | Abstract source: `slug()`, `name()`, `folders()` (`[id => {name, parent}]`, parent `''` = root), `items()` (`[[folder id, attachment id]]`), `cleanup()`, `active_plugin()` (matches active plugins' "Plugin Name" against `plugin_patterns()`). |
| `import/class-taxonomy-source.php` | `…\Import\Taxonomy_Source` | Taxonomy-based plugins: HappyFiles (`happyfiles_category`, colours from term meta `happyfiles_folder_color`), Folders by Premio (`media_folder`), Enhanced Media Library (`media_category`), WP Media Folder (`wpmf-category`, skips its `wp-media-folder-root` term), Wicked Folders (`wf_attachment_folders`). SQL only, works with the plugin off; items via `term_taxonomy_id`. Cleanup deletes terms, relationships, meta. |
| `import/class-table-source.php` | `…\Import\Table_Source` | Table-based plugins: FileBird (`fbv`, `fbv_attachment_folder`, colours from option `fbv_folder_colors`, deleted by cleanup), Real Media Library (`realmedialibrary`, `realmedialibrary_posts`; parent `-1` = root), CatFolders (`catfolders`, `catfolders_posts`). Names are HTML-decoded (FileBird stores `&amp;`). Cleanup drops their tables. |
| `updater.php` | `…\Updater` | Plugin Update Checker against the public releases repository; boots only from a release zip. `configure()` accepts only the built zip attached to a release: no zip = no update, never GitHub's source archive. The main file loads it only if present: the wordpress.org build drops it (see `docs/RELEASE.md`). |
| `class-command.php` | `…\CLI\Command` | `wp media-directory list`, `sources`, `import <source> [--mode=merge\|separate] [--permissions]`, `cleanup <source> [--yes]`, `permissions`; `import-happyfiles` kept as an alias. |
| `uninstall.php` | — | Drops both tables, options and user meta. Only on delete, never on deactivate. |

### WordPress hooks we use

| Hook | Type | Module → function | Why |
| --- | --- | --- | --- |
| `plugins_loaded` | action | `Schema\maybe_upgrade` | Create/upgrade tables when `DB_VERSION` changes. |
| `init` (priority 1) | action | `load_textdomain` (bootstrap) | Translations before anything renders. |
| `rest_api_init` | action | `REST\register_routes` | All routes. |
| `wp_enqueue_media` | action | `Admin\enqueue` | Load the UI wherever a media modal can open. |
| `admin_enqueue_scripts` | action | `Admin\enqueue_library` | List view and `media-new.php` never call `wp_enqueue_media()`. |
| `pre-upload-ui` | action | `Admin\upload_folder_field` | "Upload to folder" select on `media-new.php`. |
| `wp_prepare_attachment_for_js` | filter | `Admin\attachment_json` | `imdFolders` on every attachment model. |
| `manage_media_columns` | filter | `Admin\add_folder_column` | "Folder" column after the file name (list view). |
| `manage_media_custom_column` | action | `Admin\folder_column` | Folder links in that column. |
| `add_attachment` | action | `Admin\file_upload` | File an upload into its stamped folder. |
| `delete_attachment` | action | `Admin\forget_attachment` | Drop deleted files from folders. |
| `media_library_infinite_scrolling` | filter | `Admin\infinite_scrolling` | Force infinite scrolling on WP 7.0; from 7.1 core's value (with the user's profile opt-out) passes through. |
| `ajax_query_attachments_args` | filter | `Query\ajax_args` | Folder for grid and modal queries. |
| `pre_get_posts` | action | `Query\list_view` | Folder for the list view main query. |
| `posts_where` | filter | `Query\where` | The folder SQL. |
| `the_posts` | filter | `Query\prime` | One query for a page's folder IDs. |
| `admin_menu` | action | `Settings\add_page` | Media → Folder settings. |
| `admin_init` | action | `Settings\register` | Settings API option. |
| `admin_post_isudev_media_directory_import` | action | `Settings\handle_import` | Import button (any source). |
| `admin_post_isudev_media_directory_download` | action | `Download\handle` | Stream a folder as a ZIP. |
| `admin_post_isudev_media_directory_cleanup` | action | `Settings\handle_cleanup` | Delete a source's folder data. |
| `user_has_cap` | filter | `Permissions\grant` | Grant our capabilities from the matrix; explicit grants/denials (role editors) win. |
| `admin_notices` | action | `Import\conflict_notice` | Another folder plugin active (Media, Plugins, our settings screens). |

Plus PUC's `vcs_update_detection_strategies` (added through `$checker->addFilter()`) →
`Updater\only_releases`, `register_activation_hook` → `Schema\install`, `WP_CLI::add_command( 'media-directory' )`,
and Plugin Update Checker's own hooks (slug `isudev-media-directory`).

### Extension points (public API)

| Hook | Type | Arguments | Use |
| --- | --- | --- | --- |
| `isudev_media_directory/import_sources` | filter | `Source[] $list` | Add an import source: an instance of a `Import\Source` subclass (or a configured `Taxonomy_Source` / `Table_Source`). |

Capabilities `imd_view_folders`, `imd_organize_files`, `imd_manage_folders`,
`imd_delete_folders` are public too: role editor plugins can grant or deny them
per user, and that wins over the matrix.

When adding an extension point:

- name hooks `isudev_media_directory/<name>` (slash-namespaced; `phpcs.xml.dist`
  allows it), JS filters through `@wordpress/hooks` as `isudevMediaDirectory.<name>`;
- list it here with its arguments and when it fires, and in `CHANGELOG.md` —
  from then on it is a public contract.

### Data

```
{prefix}imd_folders        id, parent_id (0 = root), name, color (#rrggbb or ''), import_ref, created_at
{prefix}imd_folder_items   folder_id, attachment_id   PK (folder_id, attachment_id), KEY attachment_id
```

A file may sit in several folders (Alt/Option-drag adds). "Not in a folder" = no
row in `imd_folder_items`. Trash is excluded from counts.

Options and meta:

| Key | Where | What |
| --- | --- | --- |
| `isudev_media_directory_db_version` | option | Schema version, compared to `Schema\DB_VERSION`. |
| `isudev_media_directory_settings` | option | Site defaults `{ nested, tiles, reveal, per_post_type }` (bools). |
| `isudev_media_directory_prefs` | user meta | The user's own preferences `{nested, tiles, reveal, per_post_type}`; missing keys use the site defaults. |
| `isudev_media_directory_nested` | user meta | 0.1.0 subfolder toggle (`'1'`/`'0'`); still read when `prefs` has no `nested`. |
| `isudev_media_directory_permissions` | option | `[role][cap] => bool`; missing roles get `role_defaults()` (admin/editor all, author no delete, others see + organize). |
| `isudev_media_directory_notice_<user id>` | transient | One-off settings page result message. |

Query vars (raw request keys, constants in `Query`): `imd_folder` (`<id>` or
`unassigned`; absent = all files) and `imd_nested` (`1`/`0`).

### REST — `isudev-media-directory/v1`

All routes require `upload_files` plus a matrix capability: read and
`/preferences` → `imd_view_folders`; `/items*` → `imd_organize_files`; create,
rename, move → `imd_manage_folders`; `DELETE` and `/folders/restore` →
`imd_manage_folders` or `imd_delete_folders`, then `Permissions\can_delete()`
per folder (403 otherwise). File writes also check `edit_post` per attachment;
deleting files checks `delete_post`. The UI reads the same rules from
`config.can` (`store.js` `can`, `canDeleteFolder()`) and only hides what the
server would refuse.

| Method + path | Body | Returns |
| --- | --- | --- |
| `GET /folders` | — | `tree` |
| `POST /folders` | `name`, `parent` | `id`, `tree` |
| `POST /folders/{id}` | `name?`, `parent?`, `color?` (`#rrggbb`/`#rgb`, `''` clears) | `previous {name,parent,color}`, `tree` — refuses a parent inside its own subtree and invalid colours |
| `DELETE /folders/{id}` | `files` = `move`\|`delete`, `target` = `-1` parent / `0` none / `<id>` | `snapshot`, `previous` (file → folders), `target`, `moved`, `deleted[]`, `tree` |
| `POST /folders/restore` | `snapshot` | `tree` — re-inserts folders under their old IDs |
| `POST /items` | `ids[]`, `folder`, `mode` = `move`\|`add`\|`remove`, `from`, `nested` | `previous`, `current`, `tree` |
| `POST /items/set` | `map {attachmentId: folderIds[]}` | `current`, `tree` — used by undo |
| `POST /preferences` | any of `nested`, `tiles`, `reveal`, `perPostType` | all four (the user's effective preferences) |

`tree` = `{ folders: [{id, parent, name, color, count, total}], all, unassigned }`.
`count` = files directly in the folder, `total` = distinct files in its whole subtree.

`move` semantics: files leave every folder of the view they were dragged out of
(`from`, plus its subtree when `nested`), keep folders outside that view, and
join `folder`. From "All files"/"Not in a folder" (`from` = 0) it replaces all.

## JS (`src/`, built to `build/index.js` + `build/style-index.css`)

| File | Role |
| --- | --- |
| `index.js` | Entry. Global Cmd/Ctrl+Z, grid↔list switch keeps the folder, mounts `Notices` root, boots list view. |
| `store.js` | Shared state (`tree`, `nested`, `prefs`, `expanded`, `notices`, `deleting`, `moving`); `requestMove()` (opens the move dialog); `can` / `canDeleteFolder()` (permissions); `setPref()`; `removeFolder()` (ask or delete); `expandAll()` / `collapseAll()`; `downloadFolder()` (navigates to `config.download`); `setPanelHidden()` (localStorage `imd:panel-hidden`, body class `imd-panel-hidden` that hides the panel in every view; "Show folders" then sits in `ContentHeader`, also on "All files"); last-folder memory in localStorage (`imd:last-folder`, or `imd:last-folder:<typenow>` with per-content-type on) via `subscribe`/`getState`; tree helpers (`getChildren`, `getPath`, `isWithin`, `isVisibleIn`); server actions (`createFolder`, `renameFolder`, `setFolderColor`, `moveFolder`, `deleteFolder`, `fileItems`, `setNested`, `refresh`); undo stack; snackbars. Notifies views through `registerView` handlers. |
| `view.js` | `createView()` — one per place that shows files (grid, each modal browser, list). Holds the *selected* folder and the *shown* folder (lags while loading); expands the tree to the opened folder when `prefs.reveal`. `getActiveView()` decides where uploads go. `folderProps()` builds query props. |
| `media.js` | Backbone patches: `AttachmentsBrowser.initialize/dispose` (mount sidebar + header, initial props, modal scroll fix), `load()` (prefetch-then-swap, no flicker), `Attachment.render` (folder badge), `Attachment.Details.render` ("Folder: … Move" line), `addMoveButton()` ("Move to folder" in bulk select), tile drag start, shift/cmd-click → bulk select, `wp.Uploader` folder stamping. |
| `list.js` | List view: builds the layout around `#posts-filter`; `load()` fetches the page for the new folder URL and swaps `#the-list` + `.tablenav-pages` (no reload, `history.replaceState`, full navigation only as fallback); row dragging; "Move to folder" in both Bulk actions menus (opens the dialog instead of submitting); reloads the rows after every move (Folder column); hidden inputs that keep the folder through filter submits. |
| `upload-page.js` | `media-new.php`: preselects the last folder in `#imd-upload-folder`, remembers changes, stamps core's global plupload `window.uploader` (`FilesAdded`/`BeforeUpload`) with the picked folder. |
| `upload-stamp.js` | `stampUploads()`: puts the folder on every file and into plupload's `multipart_params`, before core's 7.2 REST upload pipeline copies them. Used by `media.js` and `upload-page.js`; unit-tested in `src/test/upload-stamp.test.js`. |
| `list-swap.js` | Pure-DOM swap of `#the-list` + `.tablenav-pages`, sort links and the bulk-action referer from a fetched page; unit-tested in `src/test/list-swap.test.js`. Standard CSS selectors only (jQuery's `:checkbox` throws). |
| `match-folders.js` | Folder search (matches plus their ancestors), shared by the tree and the move dialog; unit-tested in `src/test/match-folders.test.js`. |
| `file-folder.js` | The "Folder: … Move" line in a file's details; updates in place so its button keeps the focus; unit-tested in `src/test/file-folder.test.js`. |
| `drag.js` | Current drag payload (`files` or `folder`), custom drag image, `imd-is-dragging` body class. |
| `fit-panel.js` | Keeps the sidebar panel in the viewport and full height (replaces CSS sticky, see AGENTS.md). |
| `components/sidebar.js` | Header: title and labelled "New folder"; below it the "files from subfolders" pressed-icon switch, one expand/collapse all toggle (both only when subfolders exist), ⚙ `ViewOptions` menu, hide panel. No folders yet: a short explanation, "New folder" and, when another plugin left folders, a link to the import. Tree: special rows, `FolderRow` (expand, inline rename, drag, context menu, keyboard), new-folder row, folder search, scroll to the open folder. |
| `components/content-header.js` | Breadcrumb, "N more files in subfolders" hint, subfolder tiles (drop targets, right-click `TileMenu` rename/move/delete, F2) and a `NewFolderTile`. Nothing on "All files"; tiles only with `prefs.tiles`. Experiment, grid only: `HeaderActions` (pressed toggles for tiles and files from subfolders, new folder) right of the breadcrumb; the new-folder tile is then hidden. Follows the *shown* folder. |
| `components/folder-color.js` | "Change color" popover: core `ColorPalette` with the preset `folderColors()`, custom colour and Clear; saves debounced through `store.setFolderColor()` (undoable). |
| `components/move-modal.js` | "Move to folder" dialog for files or a folder: searchable radio list, "Not in a folder" / "Top level", new folder in place. The way to move without dragging (phone, keyboard, long trees). |
| `components/delete-folder-modal.js` | "What happens to the files?" dialog. |
| `components/notices.js` | Snackbars + the delete and move dialogs, rendered once per page above the media modal. |
| `components/common.js` | `useStore`, `useViewFolder`, `useDropTarget`, `NameInput`, `FolderIcon` (outline, or filled in the folder's colour), icons (folder, all files, unfiled, nested, collapse all). |
| `style.scss` | All styles; sections per area (panel/tree, grid, modal, list, header, tiles, snackbars, delete dialog). |

### Main flows

**Open folder (grid/modal).** `Sidebar` → `view.setFolder(id)` → `media.js`
`onChange` → `load(browser, folderProps)` builds a new `wp.media.model.Query`,
fetches page 1, then `props.set(…, {silent})` + `collection.mirror(query)` →
`view.setShown()` → `ContentHeader` re-renders with the files. Grid also
`history.replaceState`s `?imd_folder=`.

**Drag files onto a folder.** `dragstart` on `li.attachment` (or a list row) →
`drag.startFiles(ids, from)` → `useDropTarget` on a row/tile/crumb `onDrop` →
`store.fileItems()` → `POST /items` → `setState({tree})` + `eachView('onFiled')`
→ models get `imdFolders`, files no longer visible are removed from the
collection → snackbar with Undo → undo entry `POST /items/set previous`.

**Move without dragging.** Bulk select button, Bulk actions menu, the details
line or a folder's "Move to…" → `store.requestMove( { ids, from, onDone } | { folder } )`
→ `MoveModal` → the same `fileItems()` / `moveFolder()` as a drop, so undo and
view updates are shared.

**Upload.** `drop`/file-input `change` (capture) stamps `pickedFolder` from the
active view (last folder when a modal has no library yet) → `stampUploads()` on
plupload `FilesAdded` (priority 1000) copies it onto each file and into
`multipart_params.imd_folder`. Then either plupload posts to `async-upload.php`
(`BeforeUpload` sets each file's own folder again), or, on WordPress 7.2 in
Chrome over https, core's `wp.mediaUploadPipeline` posts images to
`/wp/v2/media` with the same params. Both reach `Admin\file_upload()` on
`add_attachment` through `$_POST` → `store.refresh()`. On `media-new.php` `upload-page.js` stamps from the "Upload to folder"
select instead (the no-JS uploader posts the same field). Files dropped straight onto a block
(`POST /wp/v2/media` without the field) are not filed; an
`apiFetch` middleware in `media.js` only calls `store.refresh()` after them.

**Download folder.** Row/tile menu "Download" (only when `config.download` and
the folder has files) → `store.downloadFolder()` → `admin-post.php` →
`Download\handle()` builds the ZIP in a temp file, streams it as
`<folder name>.zip` and deletes it. The page stays where it is.

**Delete folder.** Row menu / Delete key → `requestDelete(id)` (empty folders
skip straight to `deleteFolder`) → `DeleteFolderModal` → `DELETE /folders/{id}`
→ undo = `/folders/restore` + `/items/set previous` (not for deleted files).

## Tooling

| Path | What |
| --- | --- |
| `src/test/*.test.js` | `npm run test:js` — Jest + jsdom unit tests for WordPress-free modules. |
| `tools/smoke.php` | `npm run test:smoke` — WP-CLI end-to-end against the real DB. |
| `tools/check-translations.php` | `npm run test:i18n` — every locale in `languages/` complete, plural counts right, compiled files fresh. |
| `tools/check-version.php` | `npm run test:version` — version agrees in all places (incl. `readme.txt` Stable tag + changelog entry); prints it for CI. |
| `tools/check-docs.php` | `npm run test:docs` — this map covers every file, route and hook; agent pointer files point at `AGENTS.md`; doc links resolve. |
| `docs/VERIFY.md` | Agent-neutral verification recipes (checks + browser console snippets). |
| `CLAUDE.md`, `GEMINI.md` | Pointers to `AGENTS.md`, nothing else. |
| `.github/workflows/release.yml` | Release on version bump (tag with `build/`, zip with `vendor/`, release here and in the releases repository, wp.org build + Plugin Check + optional SVN deploy). |
| `.github/workflows/wporg-check.yml` | Pull requests: wp.org build + Plugin Check. |
| `tools/build-wporg.sh` | wordpress.org copy in `dist/wporg/` + zip: no updater, no `Update URI`, `src/` kept, dev files asserted out. |
| `readme.txt` | wordpress.org readme (description, FAQ, changelog, `Stable tag`). |
| `.wordpress-org/` | wordpress.org banners, icon and screenshots (SVN `assets/`); not in any zip. |
| `.distignore` | The one exclude list for packaging (`vendor/` re-added only for the GitHub zip). |
| `.gitattributes` | `export-ignore` for Composer/GitHub source archives. |
| `.claude/` | Claude Code only: `skills/` (thin pointers to `docs/VERIFY.md` and AGENTS.md "Translations"), `settings.json` (allowed commands), `launch.json` (browser pane). |

## Dependencies

| Package | Kind | Why |
| --- | --- | --- |
| `yahnis-elsts/plugin-update-checker` | composer, runtime | Self-updates from GitHub releases (`includes/updater.php`). Shipped only in the GitHub zip, never in the wp.org build. |
| `squizlabs/php_codesniffer`, `wp-coding-standards/wpcs`, `phpcompatibility/phpcompatibility-wp`, `dealerdirect/phpcodesniffer-composer-installer` | composer, dev | `npm run lint:php`. |
| `@wordpress/scripts` | npm, dev | Build, ESLint, Stylelint, Prettier. |
| `@wordpress/element`, `components`, `i18n`, `api-fetch`, `dom-ready`, `primitives`, `compose` | npm, externals | Provided by WordPress at runtime (`build/index.asset.php`); installed for lint/resolve. |
| `@wordpress/icons`, `clsx` | npm, bundled | Icons in the tree/menus; class names. |
| `typescript@5` | npm, dev | Only so `@wordpress/eslint-plugin`'s TS rules load (ESLint crashed without it). |

## How to

**Add a REST route.** Register in `REST\register_routes()` with
`permission_callback` (`can_manage` + per-attachment caps for file writes),
call only `Folders\…`, return `tree` and undo data. Add a store action in
`src/store.js` that `setState({ tree })`, notifies views, and `pushUndo`s.
Add a case to `tools/smoke.php` and a row to the REST table above.

**Change the database.** Edit the `CREATE TABLE` in `Schema\install()` (dbDelta
syntax: two spaces after `PRIMARY KEY`, one column per line), bump
`Schema\DB_VERSION`; `maybe_upgrade()` applies it on the next load. Update the
Data section and `uninstall.php` if a table is added.

**Add a setting.** Default in `Settings\get()`, sanitize in `register()`,
field in `render()`; per-user state as user meta (and delete it in
`uninstall.php`). README "Settings" + CHANGELOG.

**React to a data change in every view.** Call `eachView( 'onSomething', … )`
from the store action and implement `onSomething` in all three view types:
`src/media.js` (grid + modal), `src/list.js` (list). Add the name to the list in
AGENTS.md "Code rules".

**Add an import source.** For a taxonomy- or table-based plugin, add a
configured `Taxonomy_Source` / `Table_Source` to `Import\sources()` (or from
outside through the `isudev_media_directory/import_sources` filter); anything
else subclasses `Import\Source`. Never test against a real plugin's data —
`tools/smoke.php` uses a fake taxonomy and fake tables.

**Change permissions.** New action: a constant + label in
`Permissions\actions()`, a default in `role_defaults()`, the REST permission
callback, `for_js()` and the UI check through `can`.

**Add UI text.** Follow AGENTS.md "Translations" in the same change.

**After a WordPress update.** Walk the "Core couplings" table below in the real
admin (`docs/VERIFY.md`), plus `npm run check`.

## Core couplings (what a WordPress update can break)

| We rely on | Used in | Symptom when it breaks |
| --- | --- | --- |
| `wp.media.view.AttachmentsBrowser` (`initialize`, `dispose`, `collection.props`, `attachmentsWrapper`, `attachments.options.scrollElement`, `toolbar.get('spinner')`) | `media.js` | No sidebar, or sidebar in gallery-edit grids |
| Edit-gallery/playlist grids are a `wp.media.model.Selection` with `post__in` (block editor `MediaUpload`), library grids are plain queries | `media.js isLibrary()` | Folder panel in “Edit gallery”; gallery shrinks to files in the open folder or empties |
| `wp.media.model.Query.get`, `Attachments.mirror`, `Query.more` | `media.js load()` | Folder clicks do nothing or show stale files |
| `wp.media.view.Attachment` `initialize`/`render`, `li.attachment[data-id]`, `.attachment-preview` | `media.js` | No folder badges, tiles not draggable |
| Manage frame modes `grid`/`edit`/`select`, `activateMode`/`deactivateMode` | `media.js` shift-click | Shift-click opens the details modal |
| `wp.Uploader.prototype.init`, plupload `FilesAdded`/`BeforeUpload`/`UploadComplete`, `setOption('multipart_params')` | `media.js` | Uploads land outside the folder |
| `wp.media.model.Query.prototype.initialize`, `this.args`, `filters`, `observe( wp.Uploader.queue )` (core's allowed-args list) | `media.js` | Files uploaded into a folder appear only after a reload |
| `wp.mediaUploadPipeline.routeBatch()` (7.2+) runs in `FilesAdded` at priority 100 and forwards `multipart_params` as REST fields | `upload-stamp.js` | On Chrome, images uploaded into a folder land in “Not in a folder” |
| `Attachments.mirroring` / `Query.hasMore()`; `Query.get()` changes the props it is given | `media.js load()`, `removeFromGrid()` | Files missing after a move and scroll, moved files jump back, grid never stops loading |
| `wp.media.model.Attachment.prototype.sync` (`delete`, `update` of `status`), `wp.Uploader.queue` `reset` | `media.js` | Folder counts stale after core's delete; double tiles after uploading |
| List table `thead`/`tfoot` sort links and `_wp_http_referer` | `list-swap.js` | Sorting or a bulk action leaves the open folder |
| `pre-upload-ui` inside `#file-form`, global `window.uploader` from `plupload/handlers.js` | `admin.php`, `upload-page.js` | "Upload to folder" missing or ignored on Add Media File |
| `wp.apiFetch.use` middleware, editor uploads via `POST /wp/v2/media` | `media.js` | Folder counts stale after uploading onto a block until reload |
| `ajax_query_attachments_args` + raw `$_REQUEST['query']` (core whitelists keys) | `query.php` | Every folder shows all files |
| Modal CSS: `.attachments-browser .attachments` absolute at `top: 72px`, `right: 300px`; 900px breakpoint `top: 131px`, `right: 262px` | `style.scss` modal section | Header hidden behind files, overlap |
| Grid toolbar `.wp-filter` `margin: 12px 0`; `.media-frame` / browser `overflow: hidden` | `style.scss`, `fit-panel.js` | Sidebar misaligned, cut off |
| List table `#posts-filter`, `#the-list tr#post-<id>`, `.tablenav .tablenav-pages`, `input[name="media[]"]`, `.view-switch a`; core's check-column handlers delegated on `body` | `list.js`, `index.js` | List view without sidebar, rows not draggable, folder switch shows stale rows/pagination, "select all" dead after a switch |
| Core `.postbox` / `.postbox-header` / `.inside` markup and styles | `settings.php` | Settings tabs lose their white panels |
| `WP_Query` result cache (6.1+) keyed on `wp_cache_get_last_changed( 'posts' )`; `Folders\items_changed()` bumps it | `folders.php` | With a persistent object cache a folder shows stale files after a move until the toggle/args change |
| `common.css` `[role="treeitem"] span[aria-hidden]` (absolute position), outweighed by `.imd-row__dot` tripled | `style.scss` | "Another file is in this folder too" dot sits on top of the folder icon |
| Grid bulk select: `browser.toolbar`, controller events `selection:toggle`, `selection:action:done`, `select:activate`/`select:deactivate` | `media.js addMoveButton()` | "Move to folder" missing, or "Delete permanently" enabled with nothing selected |
| `wp.media.view.Attachment.Details.prototype.render`, `.attachment-info .details` markup | `media.js`, `file-folder.js` | No "Folder:" line in file details |
| `#bulk-action-selector-top/bottom`, `#doaction`, `#doaction2` | `list.js addBulkMove()` | "Move to folder" missing from Bulk actions, or it submits the form |
| Media modal z-index 160000 | `style.scss` (`.imd-delete-overlay` 170000, snackbars 200000) | Dialog/snackbars behind the modal |
