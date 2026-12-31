<?php
/**
 * Self-updates from GitHub releases (Plugin Update Checker).
 *
 * Releases are published to a public releases-only repository; the source
 * repository is private. The wordpress.org build does not ship this file.
 *
 * Only release-zip installs update themselves: they bundle vendor/. Composer
 * installs have none (Composer owns the version), and a git checkout must
 * never be overwritten by an update — see docs/RELEASE.md.
 *
 * @package IsuDevMediaDirectory
 */

declare( strict_types = 1 );

namespace IsuDevMediaDirectory\Updater;

use YahnisElsts\PluginUpdateChecker\v5\PucFactory;

use const IsuDevMediaDirectory\PATH;

defined( 'ABSPATH' ) || exit;

const REPOSITORY = 'https://github.com/IsuDevelopment/wp-media-directory-releases/';
const SLUG       = 'isudev-media-directory';

// The zip release.yml attaches to every release.
const ASSET_PATTERN = '/^isudev-media-directory-[\d.]+\.zip$/';

/**
 * Start the update checker when this install should self-update.
 *
 * @param string $plugin_file Main plugin file.
 * @return void
 */
function boot( string $plugin_file ): void {
	$autoload = PATH . 'vendor/autoload.php';

	// Front end never needs it; a git checkout (local development) must not be replaced.
	if ( ! ( is_admin() || wp_doing_cron() ) || ! is_readable( $autoload ) || is_dir( PATH . '.git' ) ) {
		return;
	}

	require_once $autoload;

	if ( ! class_exists( PucFactory::class ) ) {
		return;
	}

	configure( PucFactory::buildUpdateChecker( REPOSITORY, $plugin_file, SLUG ) );
}

/**
 * Only ever install the built zip attached to a release, never GitHub's source
 * archive: the releases repository holds only a README, so that archive would
 * wipe the plugin. A release without the zip means "no update".
 *
 * @param object $checker Plugin update checker.
 * @return void
 */
function configure( object $checker ): void {
	$api = $checker->getVcsApi();

	// Checked by method: PUC exposes its API classes under a version-specific namespace.
	if ( method_exists( $api, 'enableReleaseAssets' ) ) {
		$api->enableReleaseAssets( ASSET_PATTERN, $api::REQUIRE_RELEASE_ASSETS );
	}

	$checker->addFilter( 'vcs_update_detection_strategies', __NAMESPACE__ . '\\only_releases' );
}

/**
 * Look for updates in releases only. Without this PUC falls back from a release
 * with no zip to the tag's source archive.
 *
 * @param array<string, callable> $strategies PUC strategies, by name.
 * @return array<string, callable>
 */
function only_releases( array $strategies ): array {
	return array_intersect_key( $strategies, array( 'latest_release' => true ) );
}
