# Changelog

## 0.5.0 — 2026-12-31

- New: move without dragging. “Move to folder” in Bulk select (grid) and in
  Bulk actions (list), “Move” in a file's details, “Move to…” in a folder's
  menu. The dialog has a search and can create a folder on the spot; Undo works
  as for dragging. This also makes moving files possible on a phone.
- New: a “Folder” column in the list view, and the folder in a file's details.
- New: import from CatFolders.
- The folder panel has a labelled “New folder” button; expand and collapse all
  are one button, and switches about subfolders appear only when there are any.
- First run: the empty panel says what to do and links to the import when
  another plugin left folders behind. An empty folder says how to fill it.
- Settings → Import offers to delete the other plugin's folder data only after
  its folders were imported.
- Fixed: imported folder names showed `&amp;` instead of `&` (FileBird).
- Fixed: “Delete permanently” stayed enabled with nothing selected after moving
  the selected files or opening another folder.
- Fixed: the dot marking a folder in the tree covered the folder icon.
- Updates: a release without the plugin's zip attached is skipped instead of
  installing GitHub's source archive.

## 0.4.5 — 2026-12-29

- Fixed on WordPress 7.2: images uploaded in Chrome into an open folder (Media
  Library, media dialogs, Add Media File) landed in “Not in a folder”. Files
  uploaded on the “Upload files” tab of a fresh media dialog now go to the
  folder its library opens in.
- Fixed: after moving files out of a folder with more than one page of files,
  some of the remaining files never showed up, and moving everything on screen
  left the grid or the list empty although the folder still had files.
- Fixed: a moved file could jump back into the folder it had left.
- Fixed: Undo in a notice reverts the change that notice is about, not simply
  the last one; quick repeated Ctrl+Z always reverts in order.
- Fixed: in the Media Library, files selected before opening another folder
  stayed selected out of sight and could be deleted with “Delete permanently”.
  In a media dialog, dragging moves only the selected files you can see.
- Fixed: searching while a folder was still loading showed the unfiltered
  folder.
- Fixed: folder counts are right after deleting files with WordPress' own
  buttons.
- Fixed: in the list view, sorting by a column and bulk actions keep the open
  folder, and the item count follows moved files.
- Fixed: folder names keep characters such as `<`, `"`, `&` and `%`.
- Fixed: folder labels on “All files” after deleting a folder.
- Drop files on “Not in a folder” to take them out of all folders.
- Moving files you may not edit now says how many stayed where they were;
  dropping files on the folder they are already in no longer reports a move.

## 0.4.4 — 2026-11-20

- Fixed: editing a block-editor gallery (“Add to gallery”, then back to “Edit
  gallery”) no longer shows the folder panel there and no longer drops files
  from the gallery — it kept only the files that were also in the open folder,
  or none.

## 0.4.3 — 2026-11-18

- Fixed: on sites with a persistent object cache (Redis, LiteSpeed) a folder
  could keep showing the files it had before a move — e.g. empty with “Show
  files from subfolders” on, while “Not in a folder” still listed the moved
  files.

## 0.4.2 — 2026-11-02

- Updates for installs from the GitHub zip now come from the public
  releases repository (`IsuDevelopment/wp-media-directory-releases`); the
  source repository is private.
- Ready for wordpress.org: a separate build without the self-updater, plus
  `readme.txt`.

## 0.4.1 — 2026-10-30

- Media → Add Media File has an “Upload to folder” field; it starts at the
  folder you used last.
- Folder counts in the media dialog are right after a file is uploaded
  straight onto an Image block (or as a featured image); before, they stayed
  at the old numbers until the page was reloaded.

## 0.4.0 — 2026-10-26

- Download a folder: right-click a folder (or ⋮) → Download gives a ZIP named
  after the folder with its original files; subfolders become folders in the
  ZIP.
- Folder colors: right-click a folder (or ⋮) → Change color. Pick a preset,
  any custom color or Clear; Undo works as usual. HappyFiles and FileBird
  imports bring their folder colors along.
- Hide the folder panel with the button at the right of its toolbar; “Show
  folders” before the breadcrumb brings it back. Remembered in the browser,
  applies to the Media Library, list view and media dialogs.
- Files uploaded or dropped while a folder is open now appear in it right
  away, with upload progress, instead of only after a page reload.

## 0.3.0 — 2026-10-21

- List view: switching folders or the subfolder switch no longer reloads and
  flashes the page; only the rows and pagination change. (0.2.0 tried this but
  an invalid selector made it fall back to a full reload every time.)
- Folder settings: every tab uses the same white dashboard panels.
- List view: even 12px spacing between breadcrumb, subfolder tiles and the
  filter bar.
- Folder panel header: the title on its own line, under it a compact toolbar
  with expand all, collapse all, "Show files from subfolders" as a pressed
  icon button, New folder and ⚙.
- Grid: "Subfolders (n)" and "Files from subfolders" toggles (same pressed
  look) and a "New folder" button at the right of the breadcrumb.
- Infinite scrolling in the grid and media modals on WordPress 7.0 too (core
  only defaults to it from 7.1, where a user's profile opt-out is respected).

## 0.2.0 — 2026-10-21

- Permissions: a role × action matrix (see, organize files, create and rename,
  delete folders) in Media → Folder settings → Permissions, enforced on the
  server; the folder UI hides what a user may not do.
- Import from FileBird, Real Media Library, Folders (Premio), Enhanced Media
  Library, WP Media Folder and Wicked Folders, next to HappyFiles.
- Import preview, merge-or-separate mode, HappyFiles folder access → Permissions,
  and deleting the old plugin's folder data afterwards.
- Notice while another folder plugin is active, with import and deactivate buttons.
- WP-CLI: `sources`, `import <source>`, `cleanup <source>`, `permissions`.
- ⚙ View options per user (site defaults in Folder settings → General): show
  subfolders above the files, open the current folder in the tree, remember the
  last folder per content type (opt-in).
- Subfolder tiles: a "New folder" tile, right-click to rename or delete; no
  tiles on "All files".
- German and Norwegian (Bokmål) translations.

## 0.1.0 — 2026-10-19

First version.

- Folder tree in the Media Library (grid and list) and in every media modal.
- Files from subfolders visible in parent folders (per-user switch, site default
  in Media → Folder settings), with a folder badge on each file.
- Breadcrumb, subfolder tiles and a "files in subfolders" hint above the files.
- Drag and drop for files (move, ⌥/Alt to add) and folders; context menu on
  right-click; keyboard: arrows, F2, Delete.
- Undo (⌘Z / Ctrl+Z and snackbar) for every reversible change.
- Shift / Cmd-click range selection in the grid.
- Uploads filed into the open folder, stamped at drop time.
- Delete-folder dialog: move files up, to another folder, or delete them.
- No flicker when switching folders: the next page loads before it replaces
  the current one.
- HappyFiles import (settings button and WP-CLI), safe to repeat.
- Polish translation.
- Self-updates from GitHub releases on sites installed from the release zip.
