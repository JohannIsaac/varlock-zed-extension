use std::{env, fs};
use zed_extension_api::{
    self as zed, DownloadedFileType, LanguageServerId, LanguageServerInstallationStatus, Result,
};

/// GitHub repo and branch that hold the committed language-server bundle.
const GITHUB_REPO: &str = "JohannIsaac/varlock-zed-extension";
const GITHUB_BRANCH: &str = "main";
/// Path of the committed bundle (a single, dependency-free CJS file) in the repo.
/// Rebuild it with `npm run dist` in `server/` and commit it.
const BUNDLE_PATH: &str = "server/dist/env-spec-language-server.js";
/// Cache key for the downloaded bundle. Bump the extension version whenever the
/// bundle changes so existing installs download the new one.
const SERVER_VERSION: &str = env!("CARGO_PKG_VERSION");
/// Local development build, used when this folder is installed as a dev extension.
const LOCAL_SERVER_PATH: &str = "server/out/server.js";

struct EnvSpecExtension {
    cached_server_path: Option<String>,
}

impl EnvSpecExtension {
    fn server_script_path(&mut self, language_server_id: &LanguageServerId) -> Result<String> {
        if fs::metadata(LOCAL_SERVER_PATH).map_or(false, |stat| stat.is_file()) {
            return Ok(LOCAL_SERVER_PATH.to_string());
        }

        if let Some(path) = &self.cached_server_path {
            if fs::metadata(path).map_or(false, |stat| stat.is_file()) {
                return Ok(path.clone());
            }
        }

        let download_url =
            format!("https://raw.githubusercontent.com/{GITHUB_REPO}/{GITHUB_BRANCH}/{BUNDLE_PATH}");
        let version_dir = format!("env-spec-language-server-v{SERVER_VERSION}");
        let server_path = format!("{version_dir}/server.js");

        if !fs::metadata(&server_path).map_or(false, |stat| stat.is_file()) {
            zed::set_language_server_installation_status(
                language_server_id,
                &LanguageServerInstallationStatus::Downloading,
            );

            fs::create_dir_all(&version_dir)
                .map_err(|err| format!("failed to create directory '{version_dir}': {err}"))?;

            zed::download_file(&download_url, &server_path, DownloadedFileType::Uncompressed)
                .map_err(|err| format!("failed to download {download_url}: {err}"))?;

            if !fs::metadata(&server_path).map_or(false, |stat| stat.is_file()) {
                return Err(format!(
                    "downloaded {download_url} but '{server_path}' is missing"
                ));
            }

            // Prune older versioned server directories.
            if let Ok(entries) = fs::read_dir(".") {
                for entry in entries.flatten() {
                    let name = entry.file_name();
                    let name = name.to_string_lossy();
                    if name.starts_with("env-spec-language-server-")
                        && name.as_ref() != version_dir.as_str()
                    {
                        fs::remove_dir_all(entry.path()).ok();
                    }
                }
            }
        }

        self.cached_server_path = Some(server_path.clone());
        Ok(server_path)
    }
}

impl zed::Extension for EnvSpecExtension {
    fn new() -> Self {
        Self {
            cached_server_path: None,
        }
    }

    fn language_server_command(
        &mut self,
        language_server_id: &LanguageServerId,
        _worktree: &zed::Worktree,
    ) -> Result<zed::Command> {
        let server_path = self.server_script_path(language_server_id)?;
        let absolute_server_path = env::current_dir()
            .map_err(|err| format!("failed to resolve extension working dir: {err}"))?
            .join(&server_path)
            .to_string_lossy()
            .to_string();

        Ok(zed::Command {
            command: zed::node_binary_path()?,
            args: vec![absolute_server_path, "--stdio".to_string()],
            env: Default::default(),
        })
    }
}

zed::register_extension!(EnvSpecExtension);
