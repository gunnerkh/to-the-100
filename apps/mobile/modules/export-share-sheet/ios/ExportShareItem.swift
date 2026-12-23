import LinkPresentation
import UIKit

// The file as the sheet sees it: a plain title and icon in place of the file's name and a picture of its text.
internal final class ExportShareItem: NSObject, UIActivityItemSource {
  private let url: URL
  private let title: String
  private var isWithdrawn = false
  // An app was chosen in the sheet. UIKit reports when it has finished.
  private(set) var isChosen = false

  init(url: URL, title: String) {
    self.url = url
    self.title = title
    super.init()
  }

  // The sheet is closing for another account or a wipe: a choice made in that moment gets nothing.
  func withdraw() {
    isWithdrawn = true
  }

  // UIKit reported that the chosen app is done, or was cancelled.
  func choiceEnded() {
    isChosen = false
  }

  // The file's own address, so the sheet offers the apps that take a .json file.
  func activityViewControllerPlaceholderItem(_ activityViewController: UIActivityViewController) -> Any {
    return url
  }

  func activityViewController(
    _ activityViewController: UIActivityViewController,
    itemForActivityType activityType: UIActivity.ActivityType?
  ) -> Any? {
    if activityType != nil {
      isChosen = true
    }
    return isWithdrawn ? nil : url
  }

  func activityViewController(
    _ activityViewController: UIActivityViewController,
    subjectForActivityType activityType: UIActivity.ActivityType?
  ) -> String {
    return title
  }

  func activityViewController(
    _ activityViewController: UIActivityViewController,
    thumbnailImageForActivityType activityType: UIActivity.ActivityType?,
    suggestedSize size: CGSize
  ) -> UIImage? {
    return Self.plainIcon()
  }

  // Without `originalURL` or `url`: with them the system can show the file's name or make its own preview.
  func activityViewControllerLinkMetadata(_ activityViewController: UIActivityViewController) -> LPLinkMetadata? {
    let metadata = LPLinkMetadata()
    metadata.title = title
    metadata.iconProvider = NSItemProvider(object: Self.plainIcon())
    return metadata
  }

  // A grey document on white, the same in light and dark.
  private static func plainIcon() -> UIImage {
    let size = CGSize(width: 120, height: 120)
    return UIGraphicsImageRenderer(size: size).image { context in
      UIColor.white.setFill()
      context.fill(CGRect(origin: .zero, size: size))
      let symbol = UIImage(systemName: "doc", withConfiguration: UIImage.SymbolConfiguration(pointSize: 60))?
        .withTintColor(.darkGray, renderingMode: .alwaysOriginal)
      guard let symbol else {
        return
      }
      symbol.draw(at: CGPoint(x: (size.width - symbol.size.width) / 2, y: (size.height - symbol.size.height) / 2))
    }
  }
}
