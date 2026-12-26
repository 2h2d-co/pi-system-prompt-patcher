# Changelog

## [Unreleased]

## [0.0.25] - 2026-12-26

### Changed

- Require Pi `>=1.12.0 <1.13.0`.

## [0.0.24] - 2026-12-22

### Changed

- Require Pi `>=1.11.0 <1.12.0`.

## [0.0.23] - 2026-12-12

### Changed

- Require Pi `>=1.10.0 <1.11.0`.

## [0.0.22] - 2026-12-11

### Changed

- Require Pi `>=1.9.1 <1.10.0`.

## [0.0.21] - 2026-12-10

### Changed

- Require Pi `>=1.9.0 <1.10.0`.

## [0.0.20] - 2026-12-05

### Changed

- Require Pi `>=1.8.0 <1.9.0`.

## [0.0.19] - 2026-11-28

### Changed

- Require Pi `>=1.7.0 <1.8.0`.

## [0.0.18] - 2026-11-26

### Changed

- Require Pi `>=1.6.1 <1.7.0`.

## [0.0.17] - 2026-11-20

### Changed

- Require Pi `>=1.6.0 <1.7.0`.

## [0.0.16] - 2026-11-10

### Changed

- Require Pi `>=1.5.2 <1.6.0`.

## [0.0.15] - 2026-11-10

### Changed

- Require Pi `>=1.5.1 <1.6.0`. Restart Pi after upgrading its runtime.

## [0.0.14] - 2026-11-04

### Added

- Replacement rules accept `"optional": true`. An optional rule applies where its target occurs and
  is skipped where it does not, so one replacement file can cover the prompts of two Pi versions
  and of sessions resumed across an upgrade. Older versions ignore the field and require the rule.

### Changed

- Require Pi `>=1.5.0 <1.6.0`. Restart Pi after upgrading its runtime.
- Pi 1.5.0 rewords its default system prompt. Replacement targets copied from the Pi 1.4.0 prompt,
  such as its opening sentence, no longer match, so the extension reports them and aborts the
  turn. Update such targets, or mark them optional, before upgrading Pi.

## [0.0.13] - 2026-10-22

### Changed

- Require Pi `>=1.4.0 <1.5.0`. Restart Pi after upgrading its runtime.
  System prompt replacement behavior is unchanged.

## [0.0.12] - 2026-10-17

### Changed

- Require Pi `>=1.3.0 <1.4.0`. Restart Pi after upgrading its runtime.
  System prompt replacement behavior is unchanged.

## [0.0.11] - 2026-10-15

### Changed

- Require Pi `>=1.2.0 <1.3.0`. Restart Pi after upgrading its runtime.
  System prompt replacement behavior is unchanged.

## [0.0.10] - 2026-10-08

### Changed

- Require Pi `>=1.1.0 <1.2.0`. Restart Pi after upgrading its runtime.
  System prompt replacement behavior is unchanged.

## [0.0.9] - 2026-10-04

### Added

- Fill in `{piPackageDir}` and `{piVersion}` placeholders in replacement targets and
  replacements with the running Pi's package directory and version. One rule can now match the
  documentation paths of any Pi installation instead of a single install path.

### Changed

- Require Pi `>=1.0.1 <1.1.0`. The extension refuses to load on older runtimes.

## [0.0.8] - 2026-10-02

### Changed

- Require Pi `>=1.0.0 <1.1.0`. The extension refuses to load on older runtimes.
  System prompt replacement behavior is unchanged. After upgrading Pi, restart it
  and recheck exact-match targets against its revised prompt text and documentation paths.

## [0.0.7] - 2026-09-30

### Changed

- Require Pi 0.99.1 or newer. The extension refuses to load on an older Pi.

## [0.0.6] - 2026-09-30

### Changed

- Support Pi 0.99.x in addition to Pi 0.87.x. Releases are validated against Pi 0.99.1.

## [0.0.5] - 2026-09-23

### Changed

- Clarify Pi runtime selection and configuration isolation in the packaged documentation.
  System prompt replacement behavior is unchanged.

## [0.0.4] - 2026-09-22

### Changed

- Support Pi 0.87.x. Upgrade Pi to 0.87.0 or later within 0.87.x before using this release.

## [0.0.3] - 2026-09-20

### Fixed

- Patch Pi 0.86's mid-conversation system instructions as well as the leading system prompt.
- Match each replacement across all system instruction fragments while preserving ordered, atomic replacement and leaving conversation text and tool metadata unchanged.

### Changed

- Require Pi 0.86.x and update the development dependency and lockfile to Pi 0.86.0.
- Adopt the shared 2h2d Oxlint policy, including the blanket ban on non-const type assertions.

### Security

- Require npm releases to match a locally built SHA-256 recorded in an SSH-signed release commit before trusted publishing can stage the package.
- Require code-owner review for release policy, protect `main` and `v*` refs, and gate npm OIDC behind a reviewed tag-only environment.
- Update transitive HTTP and glob dependencies to patched versions.

## [0.0.2] - 2026-08-07

### Fixed

- Avoid repeating the extension name in Pi's startup display.

## [0.0.1] - 2026-08-07

### Added

- Replacement file routing by provider and model with atomic system prompt patching.
