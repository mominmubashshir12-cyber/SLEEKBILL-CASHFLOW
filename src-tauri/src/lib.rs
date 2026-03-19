use tauri_plugin_shell::ShellExt;
use tauri_plugin_shell::process::CommandChild;
use tauri::{Manager, Emitter, AppHandle};
use std::sync::Mutex;

// Holds the sidecar child process so we can kill it on exit
struct SidecarChild(Mutex<Option<CommandChild>>);

#[tauri::command]
async fn check_server_health() -> Result<String, String> {
    // Try to connect to the server
    match reqwest::get("http://localhost:3456/api/health-check").await {
        Ok(response) => {
            match response.text().await {
                Ok(body) => Ok(format!("✅ Server is reachable! Response: {}", body)),
                Err(e) => Err(format!("❌ Server responded but couldn't read body: {}", e))
            }
        },
        Err(e) => Err(format!("❌ Cannot reach server: {}", e))
    }
}

#[tauri::command]
async fn api_request(method: String, url: String, body: Option<String>) -> Result<String, String> {
    let client = reqwest::Client::new();
    let full_url = format!("http://localhost:3456{}", url);
    
    let request = match method.as_str() {
        "GET" => client.get(&full_url),
        "POST" => {
            let req = client.post(&full_url);
            if let Some(b) = body {
                req.header("Content-Type", "application/json").body(b)
            } else {
                req
            }
        },
        "PUT" => {
            let req = client.put(&full_url);
            if let Some(b) = body {
                req.header("Content-Type", "application/json").body(b)
            } else {
                req
            }
        },
        "DELETE" => client.delete(&full_url),
        _ => return Err(format!("Unsupported method: {}", method))
    };
    
    match request.send().await {
        Ok(response) => {
            match response.text().await {
                Ok(text) => Ok(text),
                Err(e) => Err(format!("Failed to read response: {}", e))
            }
        },
        Err(e) => Err(format!("Request failed: {}", e))
    }
}

/// Helper to kill the sidecar child process stored in app state
fn kill_sidecar(app: &AppHandle) {
    if let Some(state) = app.try_state::<SidecarChild>() {
        if let Ok(mut guard) = state.0.lock() {
            if let Some(child) = guard.take() {
                eprintln!("Killing API server sidecar process...");
                let _ = child.kill();
                eprintln!("API server sidecar killed.");
            }
        }
    }
}

#[tauri::command]
async fn force_quit(app: AppHandle) {
    kill_sidecar(&app);
    app.exit(0);
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .plugin(tauri_plugin_shell::init())
    .plugin(tauri_plugin_fs::init())
    .setup(|app| {
      use std::fs::OpenOptions;
      use std::io::Write;
      
      // Write to log file
      let log_path = std::env::temp_dir().join("tauri_setup_log.txt");
      let mut log_file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
        .expect("Failed to open log file");
      
      writeln!(log_file, "\n=== TAURI SETUP CALLED at {} ===", chrono::Local::now()).ok();
      writeln!(log_file, "Log file location: {:?}", log_path).ok();
      
      // Enable logging
      app.handle().plugin(
        tauri_plugin_log::Builder::default()
          .level(log::LevelFilter::Info)
          .build(),
      )?;

      
      // Recursive file listing helper
      fn list_files(path: &std::path::Path, log_file: &mut std::fs::File, depth: usize) {
        if depth > 3 { return; }
        if let Ok(entries) = std::fs::read_dir(path) {
          for entry in entries {
            if let Ok(entry) = entry {
              let path = entry.path();
              let name = path.file_name().unwrap_or_default().to_string_lossy();
              let indent = "  ".repeat(depth);
              writeln!(log_file, "{}|- {}", indent, name).ok();
              if path.is_dir() {
                list_files(&path, log_file, depth + 1);
              }
            }
          }
        }
      }

      writeln!(log_file, "=== STARTING API SERVER SIDECAR ===").ok();
      
      let resource_dir = app.path().resource_dir().expect("failed to get resource directory");
      writeln!(log_file, "Resource directory: {:?}", resource_dir).ok();
      
      writeln!(log_file, "Listing resources:").ok();
      list_files(&resource_dir, &mut log_file, 0);

      // Find server.js - try multiple locations
      let candidates = vec![
        resource_dir.join("api-server").join("server.js"),
        resource_dir.join("server.js"),
        resource_dir.join("_up_").join("api-server").join("server.js"),
      ];

      let mut server_script = std::path::PathBuf::new();
      for path in candidates {
        writeln!(log_file, "Checking: {:?}", path).ok();
        if path.exists() {
           server_script = path;
           writeln!(log_file, "FOUND server.js at {:?}", server_script).ok();
           break;
        }
      }

      if !server_script.exists() {
         writeln!(log_file, "ERROR: server.js NOT FOUND in any candidate path").ok();
      }

      let server_script_str = server_script.to_string_lossy().to_string();

      // Find database
      let db_path = resource_dir.join("data").join("cashflow_new.db");
      let db_url = format!("file:{}", db_path.to_string_lossy());
      writeln!(log_file, "Database URL: {}", db_url).ok();
      
      // Define Prisma query engine path
      let engine_path = resource_dir.join("query_engine-windows.dll.node");
      let engine_path_str = engine_path.to_string_lossy().to_string();
      writeln!(log_file, "Prisma Engine Path: {}", engine_path_str).ok();
      
      // Forcefully kill any existing sidecar to free port 3456
      writeln!(log_file, "Killing any existing api-server.exe processes...").ok();
      let _ = std::process::Command::new("taskkill")
          .args(["/F", "/IM", "api-server.exe"])
          .output();
      let _ = std::process::Command::new("taskkill")
          .args(["/F", "/IM", "api-server-x86_64-pc-windows-msvc.exe"])
          .output();
      let _ = std::process::Command::new("taskkill")
          .args(["/F", "/IM", "api-server-v2-x86_64-pc-windows-msvc.exe"])
          .output();
          
      // Spawn API server sidecar
      match app.shell().sidecar("api-server-v2") {
        Ok(sidecar_cmd) => {
          writeln!(log_file, "Sidecar command created successfully").ok();
          
          // Add arguments and environment variables
          let cmd = sidecar_cmd
            .args(&[server_script_str])
            .env("DATABASE_URL", &db_url)
            .env("PRISMA_QUERY_ENGINE_LIBRARY", &engine_path_str)
            .env("TAURI_PARENT_PID", std::process::id().to_string())
            .env("PORT", "3456");

          // Spawn the API server
          match cmd.spawn() {
            Ok((mut rx, child)) => {
              writeln!(log_file, "API server sidecar spawned successfully!").ok();
              
              // Store the child handle so we can kill it on app exit
              app.manage(SidecarChild(Mutex::new(Some(child))));
              
              tauri::async_runtime::spawn(async move {
                use std::fs::OpenOptions;
                use std::io::Write;
                
                let log_path = std::env::temp_dir().join("tauri_setup_log.txt");
                
                while let Some(event) = rx.recv().await {
                   let mut log_file = OpenOptions::new()
                        .create(true)
                        .append(true)
                        .open(&log_path)
                        .unwrap_or_else(|_| panic!("Failed to open log file in thread"));

                  match event {
                    tauri_plugin_shell::process::CommandEvent::Stdout(line) => {
                      let msg = format!("API STDOUT: {}", String::from_utf8_lossy(&line));
                      println!("{}", msg);
                      writeln!(log_file, "{}", msg).ok();
                    }
                    tauri_plugin_shell::process::CommandEvent::Stderr(line) => {
                      let msg = format!("API STDERR: {}", String::from_utf8_lossy(&line));
                      eprintln!("{}", msg);
                      writeln!(log_file, "{}", msg).ok();
                    }
                    tauri_plugin_shell::process::CommandEvent::Error(err) => {
                      let msg = format!("API ERROR: {}", err);
                      eprintln!("{}", msg);
                      writeln!(log_file, "{}", msg).ok();
                    }
                    tauri_plugin_shell::process::CommandEvent::Terminated(payload) => {
                      let msg = format!("API TERMINATED: {:?}", payload);
                      eprintln!("{}", msg);
                      writeln!(log_file, "{}", msg).ok();
                    }
                    _ => {}
                  }
                }
              });
            }
            Err(e) => {
              writeln!(log_file, "ERROR: Failed to spawn API server sidecar: {}", e).ok();
              eprintln!("ERROR: Failed to spawn API server sidecar: {}", e);
            }
          }
        }
        Err(e) => {
          writeln!(log_file, "ERROR: Failed to create API server sidecar command: {}", e).ok();
          eprintln!("ERROR: Failed to create API server sidecar command: {}", e);
        }
      }
      
      writeln!(log_file, "=== SETUP FUNCTION COMPLETE ✓ ===").ok();
      Ok(())
    })
    .on_window_event(|window, event| match event {
        tauri::WindowEvent::CloseRequested { api, .. } => {
            // Prevent the default close behavior
            api.prevent_close();
            // Emit a custom event to the frontend
            window.emit("request-close", ()).unwrap_or(());
        }
        _ => {}
    })
    .invoke_handler(tauri::generate_handler![check_server_health, api_request, force_quit])
    .run(tauri::generate_context!())
    .expect("error while running tauri application");
}
