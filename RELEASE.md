# Publishing a release (author's checklist)

Private files, never committed (in `.gitignore`):

- `%USERPROFILE%\.tauri\lazypoe2-updater.key`: signs the installers. **Back it up**: without it, installed copies can't be updated any more.
- `src-tauri\supporter.key`: the donor code key. **Back it up** too: a new key would invalidate every code already sent.

Fork release workflow: a `vX.Y.Z` tag push or the **Build Windows installer** manual workflow creates or updates a draft release. It builds the existing signed updater installer and `latest.json`, then adds `LazyPoe2.DE_X.Y.Z_x64-portable.zip` to the same draft. The ZIP contains the executable, `portable.txt` marker and portable README; it does not contain user data. Check both downloads on Windows, including portable state and manual update, before publishing. The updater signature is not Windows Authenticode signing. Published releases are rejected by the workflow; do not rerun it against a published tag.

The local upstream-style installer-only procedure below does not create the portable ZIP:

Steps:

1. Bump the version in `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` and `package.json`.
2. Update `CHANGELOG.md` and `RELEASE-NOTES.md` (the notes are shown in the app's update banner).
3. Run `scripts\release.ps1`: refreshes the mod data, runs the tests, builds and signs the installer, and writes `latest.json`.
4. On GitHub, create a release with the tag `vX.Y.Z`, the notes from `RELEASE-NOTES.md`, and upload the two files from `src-tauri\target\release\bundle\nsis`: `LazyPoe2_X.Y.Z_x64-setup.exe` and `latest.json`.

Installed copies check `https://github.com/xtraxion/LazyPoe2/releases/latest/download/latest.json` once a day.

Donor codes are generated with a private tool of the author, which is not part of this repository.
