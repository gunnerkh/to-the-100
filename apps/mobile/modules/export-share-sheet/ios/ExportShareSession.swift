import ExpoModulesCore
import UIKit

// One share sheet, from opening until nothing of it is left on screen.
@MainActor
internal final class ExportShareSession {
  private static let retryNanoseconds: UInt64 = 100_000_000
  // Five seconds, and once more from the moment a late sheet does open.
  private static let maxLooks = 50
  // Half a second with nothing left: an app chosen in the sheet can open its own screen a moment after the sheet is gone.
  private static let quietLooksNeeded = 5
  // Ten seconds with nothing on screen and the app in front end the export whatever else says it is still going on.
  private static let abandonedLooksNeeded = 100
  private static let openingLimitNanoseconds: UInt64 = 10_000_000_000

  private(set) var isOver = false
  private var isClosing = false
  // UIKit can put this sheet on screen well after `present`: 0.4 s on the simulator. Until then "no sheet" means "not yet".
  private var hasOpened = false
  // UIKit reports the end also when "Save to Files" is cancelled and the sheet stays open.
  private var hasReported = false
  private var isWatching = false
  private var isLooking = false
  private var looksLeft = 0
  private var quietLooks = 0
  private var abandonedLooks = 0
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
    listenForReport()
    // In a wide window the sheet is a popover, which throws without an anchor.
    SceneGeometry.anchorPopover(of: sheet, to: presenter.view)
    // Holds the session on purpose: a sheet that opens after everyone stopped waiting for it is still closed.
    presenter.present(sheet, animated: true) {
      self.sheetDidOpen()
    }
    Task { @MainActor [weak self] in
      try? await Task.sleep(nanoseconds: Self.openingLimitNanoseconds)
      self?.giveUpIfNeverOpened()
    }
  }

  // The waiting export ends at once; the sheet may need a moment more.
  func close() {
    guard !isOver, !isClosing else {
      return
    }
    isClosing = true
    item.withdraw()
    finishPromise()
    startLooking()
  }

  // A new tap on Export, half a second or more after the sheet and all its screens are gone.
  func endIfAbandoned() -> Bool {
    guard !isOver, !isClosing, isNothingOnScreen(), abandonedLooks >= Self.quietLooksNeeded else {
      return false
    }
    end()
    return true
  }

  private func sheetDidOpen() {
    hasOpened = true
    if isClosing {
      startLooking()
    } else {
      startWatching()
    }
  }

  private func listenForReport() {
    sheet.completionWithItemsHandler = { [weak self] _, _, _, _ in
      self?.sheetDidReport()
    }
  }

  private func startWatching() {
    guard !isWatching else {
      return
    }
    isWatching = true
    watchOpenSheet()
  }

  // Ends the export once nothing of the sheet is left, also without a report: the navigation library takes the sheet away
  // when a Need help link opens, and UIKit may not report that. While the sheet or anything from it is there, nothing
  // ends. A chosen app gets ten seconds more: iOS may ask for the file without a choice, and then no report ever comes.
  private func watchOpenSheet() {
    guard !isOver, !isClosing else {
      isWatching = false
      return
    }
    // In case UIKit lets go of it after the first report: a second choice in the same sheet needs one too.
    if sheet.completionWithItemsHandler == nil {
      listenForReport()
    }
    // The sheet stayed open after a report, such as a cancelled "Save to Files": wait the full half second again.
    if let first = whatIsLeft(), !isMoving(from: first) {
      hasReported = false
    }
    quietLooks = isSheetGone() && !item.isChosen ? quietLooks + 1 : 0
    abandonedLooks = isNothingOnScreen() ? abandonedLooks + (isAppInFront() ? 1 : 0) : 0
    // After a report one look is enough, or "cancel and at once export again" would be ignored.
    if quietLooks >= (hasReported ? 1 : Self.quietLooksNeeded) || abandonedLooks >= Self.abandonedLooksNeeded {
      isWatching = false
      end()
      return
    }
    Task { @MainActor [weak self] in
      try? await Task.sleep(nanoseconds: Self.retryNanoseconds)
      self?.watchOpenSheet()
    }
  }

  // Without this an export whose sheet UIKit refused would wait for good, and block every later one.
  private func giveUpIfNeverOpened() {
    guard !hasOpened, !isOver, !isClosing else {
      return
    }
    // It is there, only UIKit never said so.
    guard isNothingOnScreen() else {
      sheetDidOpen()
      return
    }
    promise?.reject(ShareSheetNoScreenException())
    promise = nil
    close()
  }

  // The export ends only when the sheet is gone: its file is deleted then, and an open sheet still offers it.
  private func sheetDidReport() {
    hasOpened = true
    hasReported = true
    item.choiceEnded()
    if isClosing {
      finishPromise()
    } else if isSheetGone() {
      end()
    } else {
      startWatching()
    }
  }

  private func end() {
    finishPromise()
    isOver = true
  }

  private func isSheetGone() -> Bool {
    whatIsLeft() == nil && sheet.presentingViewController == nil
  }

  // Asks the screen itself: `presentingViewController` and a choice in the sheet can outlive a sheet that was taken away.
  private func isNothingOnScreen() -> Bool {
    whatIsLeft() == nil && sheet.viewIfLoaded?.window == nil
  }

  // Behind another app, which may be the chosen one still reading the file, the time doesn't count.
  private func isAppInFront() -> Bool {
    UIApplication.shared.applicationState == .active
  }

  private func finishPromise() {
    promise?.resolve(nil)
    promise = nil
  }

  private func startLooking() {
    isOver = false
    looksLeft = Self.maxLooks
    quietLooks = 0
    guard !isLooking else {
      return
    }
    isLooking = true
    closeWhatIsLeft()
  }

  // UIKit ignores a dismissal while a screen is still opening or closing, so this looks again until the sheet has been
  // on screen and nothing of it is left. Dismissing from the presenter takes the sheet and everything above it in one go.
  private func closeWhatIsLeft() {
    looksLeft -= 1
    let isLastLook = looksLeft <= 0
    if let first = whatIsLeft() {
      quietLooks = 0
      if isLastLook || !isMoving(from: first) {
        presenter?.dismiss(animated: false)
      }
    } else {
      quietLooks += 1
    }
    if isLastLook || (hasOpened && quietLooks >= Self.quietLooksNeeded) {
      isLooking = false
      isOver = true
      return
    }
    // Holds the session: for a sheet that opened very late, nothing else may. The looking always ends.
    Task { @MainActor in
      try? await Task.sleep(nanoseconds: Self.retryNanoseconds)
      self.closeWhatIsLeft()
    }
  }

  // The sheet, or a screen of iOS that came from it; nil for one of our own screens and for a newer export's sheet.
  // Before the sheet has opened, a screen of iOS can't have come from it.
  private func whatIsLeft() -> UIViewController? {
    guard let first = presenter?.presentedViewController else {
      return nil
    }
    if first === sheet {
      return first
    }
    return hasOpened && Self.isSystemScreen(first) && !(first is UIActivityViewController) ? first : nil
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
