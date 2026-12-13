use std::path::PathBuf;

/// 把工作台状态导出为 JSON 备份文件。
/// macOS 上优先写入 ~/Downloads，找不到时退回用户主目录。
#[tauri::command]
fn save_backup(contents: String, file_name: Option<String>) -> Result<String, String> {
    let home = std::env::var("HOME").map_err(|_| "无法读取 HOME 目录".to_string())?;
    let downloads = PathBuf::from(&home).join("Downloads");
    let dir = if downloads.is_dir() {
        downloads
    } else {
        PathBuf::from(&home)
    };

    let name = file_name
        .filter(|n| !n.trim().is_empty())
        .unwrap_or_else(|| "hamster-planner-backup.json".to_string());
    // 只取文件名，避免路径穿越
    let name = PathBuf::from(name)
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "hamster-planner-backup.json".to_string());

    let path = dir.join(name);
    std::fs::write(&path, contents).map_err(|e| format!("写入备份失败: {e}"))?;
    Ok(path.to_string_lossy().to_string())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![save_backup])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
