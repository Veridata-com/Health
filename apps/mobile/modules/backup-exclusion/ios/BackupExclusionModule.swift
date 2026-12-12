import ExpoModulesCore
import Foundation

/// Marks a folder as excluded from iCloud and device backups (App Store
/// guideline 5.1.3: no personal health data in iCloud).
public class BackupExclusionModule: Module {
  public func definition() -> ModuleDefinition {
    Name("BackupExclusion")

    /// Excludes the folder at `path` (created if missing). Returns true when the flag is set.
    Function("exclude") { (path: String) -> Bool in
      var url = URL(fileURLWithPath: path, isDirectory: true)
      try? FileManager.default.createDirectory(at: url, withIntermediateDirectories: true)
      var values = URLResourceValues()
      values.isExcludedFromBackup = true
      do {
        try url.setResourceValues(values)
      } catch {
        return false
      }
      let check = try? url.resourceValues(forKeys: [.isExcludedFromBackupKey])
      return check?.isExcludedFromBackup == true
    }
  }
}
