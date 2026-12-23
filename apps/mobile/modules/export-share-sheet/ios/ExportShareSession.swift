import ExpoModulesCore
import UIKit

// One share sheet, from opening until nothing of it is left on screen.
@MainActor
internal final class ExportShareSession {
  private static let retryNanoseconds: UInt64 = 100_000_000
  private static let maxTries = 50

  private(set) var isOver = false
  private var isClosing = false
  private var promise: Promise?
  private weak var presenter: UIViewController?
  private let item: ExportShareItem
  private let sheet: UIActivityViewController

  init(url: URL, title: String, presenter: UIViewController, promise: Promise) {
    let item = ExportShareItem(url: url, title: title)
    self.item = item
    self.sheet = UIActivityViewController(activityItems: [item], applicationActivities: nil)
    self.presenter = presenter
    self.promise = promise
  }

  func open() {
    guard let presenter else {
      finishPromise()
      isOver = true
      return
    }
    sheet.completionWithItemsHandler = { [weak self] _, _, _, _ in
      self?.sheetDidClose()
    }
    // In a wide window the sheet is a popover, which throws without an anchor.
    SceneGeometry.anchorPopover(of: sheet, to: presenter.view)
    presenter.present(sheet, animated: true)
  }

  // The waiting export ends at once; the sheet may need a moment more.
  func close() {
    guard !isOver, !isClosing else {
      return
    }
    isClosing = true
    item.withdraw()
    finishPromise()
    closeWhatIsLeft(triesLeft: Self.maxTries)
  }

  private func sheetDidClose() {
    finishPromise()
    if !isClosing {
      isOver = true
    }
  }

  private func finishPromise() {
    promise?.resolve(nil)
    promise = nil
  }

  // UIKit ignores a dismissal while a screen is still opening or closing, and an app chosen in the sheet can open its
  // own screen a moment later. So this looks again until nothing of the sheet is left. Dismissing from the presenter
  // takes the sheet and everything above it in one go.
  private func closeWhatIsLeft(triesLeft: Int) {
    guard let presenter, let first = presenter.presentedViewController,
      first === sheet || Self.isSystemScreen(first)
    else {
      isOver = true
      return
    }
    guard triesLeft > 0 else {
      presenter.dismiss(animated: false)
      isOver = true
      return
    }
    if !isMoving(from: first) {
      presenter.dismiss(animated: false)
    }
    Task { @MainActor [weak self] in
      try? await Task.sleep(nanoseconds: Self.retryNanoseconds)
      self?.closeWhatIsLeft(triesLeft: triesLeft - 1)
    }
  }

  // A screen of iOS, such as "Save to Files", never one of ours: those come from inside the app.
  private static func isSystemScreen(_ controller: UIViewController) -> Bool {
    !Bundle(for: type(of: controller)).bundlePath.hasPrefix(Bundle.main.bundlePath)
  }

  private func isMoving(from first: UIViewController) -> Bool {
    var controller: UIViewController? = first
    while let current = controller {
      if current.isBeingPresented || current.isBeingDismissed {
        return true
      }
      controller = current.presentedViewController
    }
    return false
  }
}
