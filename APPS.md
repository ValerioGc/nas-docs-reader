# Contract of nas-docs-reader with the NAS launcher

The contract every application shares with the launcher (package, manifest, permissions, frame
protocol, launcher socket and providers) is `docs/development/external_apps/APPS.md` in the
nas-launcher repository, and the bridge is the one of `@valeriogc/nas-base-app`. This file keeps
only what is specific to nas-docs-reader, which builds and releases on its own.

## Identity

- id `nas-docs-reader`, category `storage`
- no permission on the disks and no capability

## Specific to this application

Another application opens a document with `openApp('nas-docs-reader', '?path=/disk-id/Docs/guide.pdf')`. The path is the logical one of the disk registry, absolute, at most 2048 characters long and with the extension `pdf`. nas-file-manager uses it for the double click on a PDF.

The documents are read through File Manager, at `/apps/nas-file-manager/api/downloads`, so nas-file-manager must be installed. Its answers to requests for a part of a file (`Range`) let a large document open without being read whole.

The application does not ask to stay running in the background.

The commands that check the repository are in [DEVELOPMENT.md](DEVELOPMENT.md).
