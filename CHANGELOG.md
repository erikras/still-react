# Changelog

All notable changes to Still will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Added

- Added `still doctor` environment checks.
- Added a clean-machine quickstart.
- Added consumer installation documentation, package READMEs, and this changelog.
- Added GitHub Actions CI that typechecks, tests, and packs the four `@still` packages without a registry upload.

### Changed

- Renamed the framework to Still, with `@still/core`, `@still/react`, `@still/trmnl`, `@still/cli`, and the `still` executable.
- Made the four packages packable without a registry upload through package metadata, package LICENSE copies, publish-time `dist` exports, and consumer-clean `dist` output.
