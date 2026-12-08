use tauri::{
    menu::{MenuBuilder, MenuItemBuilder},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager,
};

use tauri_plugin_autostart::{MacosLauncher, ManagerExt};

fn get_storage_dir(app: &tauri::AppHandle) -> std::path::PathBuf {
    if let Ok(dir) = app.path().app_data_dir() {
        let _ = std::fs::create_dir_all(&dir);
        return dir;
    }
    if let Ok(appdata) = std::env::var("APPDATA") {
        let dir = std::path::PathBuf::from(appdata).join("com.madhavendra.taskmanagerwidget");
        let _ = std::fs::create_dir_all(&dir);
        return dir;
    }
    std::path::PathBuf::from(".")
}

#[tauri::command]
fn save_disk_file(app: tauri::AppHandle, filename: String, content: String) -> Result<(), String> {
    let dir = get_storage_dir(&app);
    let path = dir.join(&filename);
    let temp_path = dir.join(format!("{}.tmp", &filename));
    std::fs::write(&temp_path, content.as_bytes()).map_err(|e| e.to_string())?;
    std::fs::rename(&temp_path, &path).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_disk_file(app: tauri::AppHandle, filename: String) -> Result<String, String> {
    let dir = get_storage_dir(&app);
    let path = dir.join(&filename);
    if !path.exists() {
        return Err("File does not exist".to_string());
    }
    std::fs::read_to_string(&path).map_err(|e| e.to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![save_disk_file, load_disk_file])
        // Ensure only a single active process runs; focus existing window on duplicate launch
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.show();
                let _ = window.set_always_on_bottom(true);
            }
        }))
        .setup(|app| {
            // ---------------------------------------------------------
            // AUTOSTART
            // ---------------------------------------------------------
            #[cfg(desktop)]
            {
                app.handle().plugin(tauri_plugin_autostart::init(
                    MacosLauncher::LaunchAgent,
                    Some(vec!["--autostart"]),
                ))?;

                let autostart = app.autolaunch();

#[cfg(not(debug_assertions))]
{
    autostart.enable()?;
}

println!(
    "Autostart enabled: {}",
    autostart.is_enabled().unwrap_or(false)
);
            }

            // ---------------------------------------------------------
            // DEBUG LOGGING
            // ---------------------------------------------------------
            if cfg!(debug_assertions) {
                app.handle().plugin(
                    tauri_plugin_log::Builder::default()
                        .level(log::LevelFilter::Info)
                        .build(),
                )?;
            }

            // ---------------------------------------------------------
            // HIDE FROM WINDOWS TASKBAR & STAY AT BACK (DESKTOP WIDGET)
            // ---------------------------------------------------------
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_skip_taskbar(true);
                let _ = window.set_always_on_bottom(true);
            }

            // ---------------------------------------------------------
            // SYSTEM TRAY
            // ---------------------------------------------------------
            let toggle_item =
                MenuItemBuilder::with_id("toggle", "Show / Hide Widget").build(app)?;

            let quit_item =
                MenuItemBuilder::with_id("quit", "Quit").build(app)?;

            let menu = MenuBuilder::new(app)
                .item(&toggle_item)
                .separator()
                .item(&quit_item)
                .build()?;

            if let Some(icon) = app.default_window_icon().cloned() {
                let _tray = TrayIconBuilder::new()
                    .icon(icon)
                    .tooltip("Task Tracker")
                    .menu(&menu)
                    .show_menu_on_left_click(false)

                    // Right/left tray menu actions
                    .on_menu_event(|app, event| {
                        match event.id.as_ref() {
                            "toggle" => {
                                if let Some(window) =
                                    app.get_webview_window("main")
                                {
                                    if let Ok(is_visible) =
                                        window.is_visible()
                                    {
                                        if is_visible {
                                            let _ = window.hide();
                                        } else {
                                            let _ = window.show();
                                            let _ = window.set_always_on_bottom(true);
                                        }
                                    }
                                }
                            }

                            "quit" => {
                                app.exit(0);
                            }

                            _ => {}
                        }
                    })

                    // Left-click tray icon = show/hide widget
                    .on_tray_icon_event(|tray, event| {
                        if let TrayIconEvent::Click {
                            button: MouseButton::Left,
                            button_state: MouseButtonState::Up,
                            ..
                        } = event
                        {
                            let app = tray.app_handle();

                            if let Some(window) =
                                app.get_webview_window("main")
                            {
                                if let Ok(is_visible) =
                                    window.is_visible()
                                {
                                    if is_visible {
                                        let _ = window.hide();
                                    } else {
                                        let _ = window.show();
                                        let _ = window.set_always_on_bottom(true);
                                    }
                                }
                            }
                        }
                    })
                    .build(app)?;
            }

            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while building tauri application");
}