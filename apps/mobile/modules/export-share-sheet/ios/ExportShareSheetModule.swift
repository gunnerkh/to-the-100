import ExpoModulesCore
import UIKit

internal final class ShareSheetAlreadyOpenException: Exception, @unchecked Sendable {
  override var reason: String {
    "The share sheet is already open"
  }
}

internal final class ShareFileNotReadableException: Exception, @unchecked Sendable {
  override var reason: String {
    "The file to share can't be read"
  }
}

internal final class ShareSheetNoScreenException: Exception, @unchecked Sendable {
  override var reason: String {
    "There is no screen to open the share sheet on"
  }
}

// The share sheet for "Export my data" (RF-138). expo-sharing can neither close its sheet nor hide the file's preview.
// All functions run on the main queue, in the order JavaScript called them.
public final class ExportShareSheetModule: Module {
  // Only touched on the main queue.
  private var session: ExportShareSession?

  public func definition() -> ModuleDefinition {
    Name("ExportShareSheet")

    // Resolves once, when the sheet has closed or `dismiss` was called, whatever the person chose.
    AsyncFunction("share") { (url: URL, title: String, promise: Promise) in
      try MainActor.assumeIsolated {
        try self.open(url: url, title: title, promise: promise)
      }
    }
    .runOnQueue(.main)

    // Closes the sheet and anything opened from it. Does nothing when no sheet is open.
    AsyncFunction("dismiss") {
      MainActor.assumeIsolated {
        self.closeSession()
      }
    }
    .runOnQueue(.main)

    // Ends a waiting `share` whose sheet is gone without a report. False when there is none, or its sheet may still be used.
    AsyncFunction("endAbandoned") { () -> Bool in
      MainActor.assumeIsolated {
        self.session?.endIfAbandoned() ?? false
      }
    }
    .runOnQueue(.main)
  }

  @MainActor
  private func closeSession() {
    session?.close()
  }

  @MainActor
  private func open(url: URL, title: String, promise: Promise) throws {
    if let session, !session.isOver {
      throw ShareSheetAlreadyOpenException()
    }
    guard FileSystemUtilities.isReadableFile(appContext, url) else {
      throw ShareFileNotReadableException()
    }
    // UIKit silently ignores a sheet on a screen that is itself still opening, or that still has
    // another sheet closing over it: the export would wait for good.
    guard let presenter = appContext?.utilities?.currentViewController(),
      presenter.viewIfLoaded?.window != nil,
      presenter.presentedViewController == nil,
      !presenter.isBeingPresented
    else {
      throw ShareSheetNoScreenException()
    }
    let session = ExportShareSession(url: url, title: title, presenter: presenter, promise: promise)
    self.session = session
    session.open()
  }
}
