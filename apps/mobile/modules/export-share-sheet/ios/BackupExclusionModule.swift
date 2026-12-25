import ExpoModulesCore

// Leaves a folder out of iCloud and computer backups (RF-191). Expo's file system can't. In this pod because it is the
// app's only one.
public final class BackupExclusionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BackupExclusion")

    // Covers everything in the folder, also files made later, such as the database's -wal and -shm. Rejects when the mark
    // can't be set. It isn't read back: on a Mac the system answers "not excluded" for a folder that is marked.
    AsyncFunction("excludeFolder") { (url: URL) in
      try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
      var folder = URL(fileURLWithPath: url.path, isDirectory: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      try folder.setResourceValues(values)
    }
  }
}
