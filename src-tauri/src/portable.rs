//! Portable copies: a `portable.txt` file beside the executable keeps every file the
//! app writes in a `data` folder next to it, so the whole folder moves as one.
//! Installed copies have no marker and keep using the profile folders.
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};

use tauri::utils::config::{AppDirectoriesOverride, AppDirectoryOverrides};

/// The marker file beside the executable that selects portable mode.
pub const MARKER: &str = "portable.txt";
/// The folder a portable copy keeps its data in, beside the executable.
pub const DATA_DIR: &str = "data";

/// Whether this copy runs portable, decided once at startup. A marker that can't be
/// used (folder not writable) keeps the app on its profile folders instead.
static PORTABLE: AtomicBool = AtomicBool::new(false);

fn data_dir_for_exe(exe: &Path) -> Option<PathBuf> {
    let dir = exe.parent()?;
    dir.join(MARKER).is_file().then(|| dir.join(DATA_DIR))
}

/// The data folder of the running executable, when it is a portable copy.
pub fn data_dir() -> Option<PathBuf> {
    std::env::current_exe().ok().and_then(|exe| data_dir_for_exe(&exe))
}

/// Applies portable mode to the app configuration before the app is built: it directs
/// every place the app reads and writes (settings, trade login, log, crash report and
/// the webview data) into the `data` folder. Returns whether the copy runs portable;
/// installed copies are left as they were.
pub fn apply(config: &mut tauri::utils::config::AppConfig) -> bool {
    let Some(dir) = data_dir() else {
        return false;
    };
    // Create it now: no later writer has to care for a missing folder.
    if std::fs::create_dir_all(&dir).is_err() {
        return false;
    }
    PORTABLE.store(true, Ordering::Relaxed);
    config.app_directories_override = Some(AppDirectoriesOverride::Directories(
        AppDirectoryOverrides {
            config: Some(dir.clone()),
            data: Some(dir.clone()),
            local_data: Some(dir.join("webview")),
            cache: Some(dir.join("cache")),
            log: Some(dir.join("logs")),
        },
    ));
    true
}

/// Answers the interface, which skips the in-app updater for a portable copy.
#[tauri::command]
pub fn portable_mode() -> bool {
    PORTABLE.load(Ordering::Relaxed)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn marker_selects_data_beside_executable_not_working_directory() {
        let dir = std::env::temp_dir().join(format!("lazypoe-portable-{}", std::process::id()));
        std::fs::create_dir_all(&dir).unwrap();
        let exe = dir.join("LazyPoe2.exe");
        assert_eq!(data_dir_for_exe(&exe), None);
        std::fs::create_dir(dir.join(MARKER)).unwrap();
        assert_eq!(data_dir_for_exe(&exe), None);
        std::fs::remove_dir(dir.join(MARKER)).unwrap();
        std::fs::write(dir.join(MARKER), "").unwrap();
        assert_eq!(data_dir_for_exe(&exe), Some(dir.join(DATA_DIR)));
        std::fs::remove_dir_all(dir).unwrap();
    }
}
