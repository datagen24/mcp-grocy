# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- feat: implement MVP smart workflow tools for inventory management

### Changed
- refactor: update HomeAssistant add-on to use official base images (Alpine 3.23)
- refactor: update image reference to follow official HA naming convention

### Fixed
- fix: add GHCR authentication to test workflow
- fix: improve test build isolation and commit-specific tagging
- fix: update tool name references to prioritize inventory_stock_entry_ tools
- fix: add missing newline at end of Dockerfile

## [2.1.0] - 2025-09-20

### Added
- feat: integrate Docker build with semantic-release workflow

### Changed
- docs: update YAML example with complete tool coverage and proper formatting
- refactor: optimize GitHub Actions workflows for security and performance
- refactor: integrate validation into existing module system

### Fixed
- fix: remove invalid shell parameter from composite action
- fix: update docker/login-action from v4 to v3
- fix: trigger Docker builds on tag creation instead of workflow outputs
- fix: ensure acknowledgment tokens appear first in tool responses
- fix: restore acknowledgment token functionality in tool responses
- fix: improve getMealPlan date filtering and response structure

## [2.0.4] - 2025-09-20

### Fixed
- Minor bug fixes and improvements

## [2.0.3] - 2025-09-20

### Fixed
- Minor bug fixes and improvements

## [2.0.2] - 2025-09-20

### Fixed
- Minor bug fixes and improvements

## [2.0.1] - 2025-09-20

### Fixed
- Minor bug fixes and improvements

## [2.0.0] - 2025-09-20

### Added
- feat: implement complete Grocy printing functionality
- feat: implement comprehensive environment variable overrides for configuration

### Changed
- refactor: standardize API key environment variable naming
- refactor: remove test-specific code from production codebase

### Breaking Changes
- BREAKING: Renamed environment variable from `GROCY_API_KEY` to standardized format
- BREAKING: Removed test-specific endpoints from production build

## [1.11.0] - 2025-09-20

### Added
- Major feature additions (see git history for details)

## [1.10.1] - 2025-09-13

### Fixed
- Bug fixes and stability improvements

## [1.10.0] - 2025-09-12

### Added
- New features and enhancements

## [1.9.0] - 2025-09-12

### Added
- Feature enhancements

## [1.8.0] - 2025-09-10

### Added
- Additional functionality

## [1.7.0] - 2025-09-09

### Added
- New capabilities

## [1.6.0] - 2025-09-09

### Added
- Extended features

## [1.5.0] - 2025-09-09

### Added
- Feature additions

## [1.4.0] - 2025-09-09

### Added
- Initial major features

## [1.3.0] - 2025-09-09

### Added
- Core functionality

## [1.2.1] - 2025-09-09

### Fixed
- Bug fixes

## [1.2.0] - 2025-09-09

### Added
- Initial release features

---

## Notes

This CHANGELOG was created on 2026-01-19. Detailed commit history is available via `git log`.

For versions prior to 2.0.0, refer to the git commit history for specific changes:
```bash
git log --oneline --decorate --all
```

### Automated Changelog Generation

To enable automatic CHANGELOG updates in future releases, consider adding the `@semantic-release/changelog` plugin to `.releaserc.json`:

```json
{
  "plugins": [
    "@semantic-release/commit-analyzer",
    "@semantic-release/release-notes-generator",
    [
      "@semantic-release/changelog",
      {
        "changelogFile": "CHANGELOG.md"
      }
    ],
    // ... other plugins
    [
      "@semantic-release/git",
      {
        "assets": ["package.json", "config.yaml", "src/version.ts", "build/version.js", "CHANGELOG.md"]
      }
    ]
  ]
}
```
