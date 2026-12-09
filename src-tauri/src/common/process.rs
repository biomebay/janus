/// Windows GUI helper: keep child processes from flashing a console window.
pub fn no_console(command: &mut std::process::Command) {
  #[cfg(target_os = "windows")]
  {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
  }

  #[cfg(not(target_os = "windows"))]
  {
    let _ = command;
  }
}

