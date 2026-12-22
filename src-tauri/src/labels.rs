//! Price labels drawn over the game, beside the lines a screen read found (the Runeshape
//! tome's runes…): a transparent window the mouse goes through, kept while the player stays
//! on that page. Nothing is sent to the game, and the screen is never read again by itself:
//! the labels go when the player touches the game, when the game loses the focus, or when
//! they have been up for a while.

use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter, Manager, PhysicalPosition, PhysicalSize, WebviewWindow};
use windows::Win32::Foundation::HWND;
use windows::Win32::UI::WindowsAndMessaging::{
    GWL_EXSTYLE, GetWindowLongPtrW, HWND_TOPMOST, SW_HIDE, SW_SHOWNOACTIVATE, SWP_NOACTIVATE, SWP_NOMOVE, SWP_NOSIZE,
    SetWindowLongPtrW, SetWindowPos, ShowWindow, WS_EX_LAYERED, WS_EX_NOACTIVATE, WS_EX_TRANSPARENT,
};

use crate::{ocr, win};

pub const LABELS: &str = "labels";

/// How long the labels stay: the price of another page is worse than no price.
const SHOWN_FOR: Duration = Duration::from_secs(60);
/// How often they are checked: the game in front, the player, the time.
const CHECKED_EVERY: Duration = Duration::from_millis(250);

static SESSION: AtomicU64 = AtomicU64::new(0);
/// The player touched the game: the lines under the labels may be gone.
static INPUT: AtomicBool = AtomicBool::new(false);

/// A new screen read: the labels of the previous one (and its session) are over.
pub fn begin_session() -> u64 {
    INPUT.store(false, Ordering::SeqCst);
    SESSION.fetch_add(1, Ordering::SeqCst) + 1
}
pub fn session_current(session: u64) -> bool { SESSION.load(Ordering::SeqCst) == session }
/// The player pressed a key or clicked in the game: the page may have changed, so the
/// labels of the old one go.
pub fn note_input() { INPUT.store(true, Ordering::SeqCst); }

/// One label: its text at the right of a line read, in screen pixels.
#[derive(Clone, Debug, Deserialize, Serialize)]
pub struct Label {
    pub x: i32,
    pub y: i32,
    pub height: i32,
    pub text: String,
    /// Greyed: a reward without a price ("no price").
    #[serde(default)]
    pub muted: bool,
    /// The note of a list read again by itself: a green "OCR ON" dot shows it's running.
    #[serde(default)]
    pub live: bool,
    /// The most expensive line of the list: drawn in the chosen colour.
    #[serde(default)]
    pub best: bool,
}

/// The screen area to read again, in screen pixels.
#[derive(Clone, Copy, Debug, Deserialize, Serialize)]
pub struct Area {
    pub x: i32,
    pub y: i32,
    pub width: i32,
    pub height: i32,
}

#[derive(Clone, Serialize)]
struct LabelsEvent {
    /// Positions relative to the labels window (the game's client area).
    labels: Vec<Label>,
    /// The lines' area, for the window to check they're still there; screen pixels.
    watch: Option<Area>,
    /// The names read, to find them again.
    names: Vec<String>,
}

fn hwnd(window: &WebviewWindow) -> Option<HWND> {
    window.hwnd().ok().map(|h| HWND(h.0 as _))
}

/// Whether the labels must go: the game is not in front, the player touched it, or they
/// have been up for longer than they may.
fn must_hide(focused: bool, touched: bool, shown_for: Duration) -> bool {
    !focused || touched || shown_for >= SHOWN_FOR
}

/// Shows the labels over the game window, the mouse going through them.
#[tauri::command]
pub fn show_labels(app: AppHandle, labels: Vec<Label>, watch: Area, names: Vec<String>, session: u64) -> Result<(), String> {
    if !session_current(session) || INPUT.load(Ordering::SeqCst) || !win::is_game_focused() { return Err("expired screen read".into()); }
    let count = labels.len();
    let window = app.get_webview_window(LABELS).ok_or("labels window missing")?;
    let game = win::game_client_rect().ok_or("no game window")?;
    window.set_size(PhysicalSize::new(game.width, game.height)).map_err(|e| e.to_string())?;
    window.set_position(PhysicalPosition::new(game.left, game.top)).map_err(|e| e.to_string())?;
    let relative = labels.into_iter().map(|l| Label { x: l.x - game.left, y: l.y - game.top, ..l }).collect();
    let _ = app.emit_to(LABELS, "labels", LabelsEvent { labels: relative, watch: Some(watch), names });
    let hwnd = hwnd(&window).ok_or("no labels window handle")?;
    // SAFETY: a live window handle of this app. Click-through (transparent to the mouse) and
    // never activated: the game keeps the focus and every click.
    unsafe {
        let style = GetWindowLongPtrW(hwnd, GWL_EXSTYLE);
        let wanted = (WS_EX_NOACTIVATE.0 | WS_EX_TRANSPARENT.0 | WS_EX_LAYERED.0) as isize;
        if style & wanted != wanted {
            SetWindowLongPtrW(hwnd, GWL_EXSTYLE, style | wanted);
        }
        let _ = ShowWindow(hwnd, SW_SHOWNOACTIVATE);
        let _ = SetWindowPos(hwnd, Some(HWND_TOPMOST), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    }
    let watcher = app.clone();
    std::thread::spawn(move || {
        let shown_at = Instant::now();
        while session_current(session) {
            std::thread::sleep(CHECKED_EVERY);
            if !session_current(session) { return; }
            let touched = INPUT.load(Ordering::SeqCst);
            if must_hide(win::is_game_focused(), touched, shown_at.elapsed()) {
                hide_labels(watcher);
                return;
            }
        }
    });
    crate::debug::line(&format!("[labels] shown ({} lines, area {}x{})", count, watch.width, watch.height));
    Ok(())
}

#[tauri::command]
pub fn hide_labels(app: AppHandle) {
    begin_session();
    let _ = app.emit("ocr-cancelled", ());
    if let Some(window) = app.get_webview_window(LABELS) {
        if let Some(hwnd) = hwnd(&window) {
            // SAFETY: a live window handle of this app.
            let _ = unsafe { ShowWindow(hwnd, SW_HIDE) };
        }
        let _ = app.emit_to(LABELS, "labels", LabelsEvent { labels: Vec::new(), watch: None, names: Vec::new() });
        crate::debug::line("[labels] hidden");
    }
}

#[derive(Serialize)]
pub struct RegionRead {
    /// The game is in front: when it isn't, nothing is read.
    focused: bool,
    lines: Vec<ocr::Line>,
}

/// Legacy tracking commands cannot capture the screen without a manual key press.
#[tauri::command]
pub async fn region_signature(area: Area) -> Result<Vec<u8>, String> {
    let _ = area;
    Ok(Vec::new())
}

#[tauri::command]
pub async fn read_region(area: Area) -> Result<RegionRead, String> {
    let _ = area;
    Ok(RegionRead { focused: false, lines: Vec::new() })
}

#[cfg(test)]
mod lifecycle_tests {
    use super::*;
    #[test]
    fn the_labels_go_when_the_game_is_left_the_player_touches_it_or_they_are_too_old() {
        assert!(!must_hide(true, false, Duration::from_secs(1)));
        assert!(must_hide(false, false, Duration::from_secs(1)));
        assert!(must_hide(true, true, Duration::from_secs(1)));
        assert!(must_hide(true, false, SHOWN_FOR));
    }
    #[test]
    fn a_closed_session_cannot_publish_late_results() {
        let old = begin_session();
        begin_session();
        assert!(!session_current(old));
    }
    #[test]
    fn a_new_session_forgets_the_touch_of_the_previous_one() {
        let old = begin_session();
        note_input();
        assert!(INPUT.load(Ordering::SeqCst));
        let new = begin_session();
        assert!(!session_current(old));
        assert!(session_current(new));
        assert!(!INPUT.load(Ordering::SeqCst));
    }
}
