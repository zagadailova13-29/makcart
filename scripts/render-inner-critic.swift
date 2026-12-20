import AppKit
import Foundation

struct Card: Decodable {
    let title: String
    let filename: String
}
let root = URL(fileURLWithPath: FileManager.default.currentDirectoryPath)
let manifest = root.appendingPathComponent("design/inner-critic-prompts.json")
let cards = try JSONDecoder().decode([Card].self, from: Data(contentsOf: manifest))
let output = root.appendingPathComponent("public/cards/library")
try FileManager.default.createDirectory(at: output, withIntermediateDirectories: true)
let width = 840
let height = 1120
let footer = 88
let limit = Int(ProcessInfo.processInfo.environment["CARD_LIMIT"] ?? "") ?? cards.count
for card in cards.prefix(limit) {
    let source = root.appendingPathComponent("artwork/inner-critic/\(card.filename).png")
    guard let image = NSImage(contentsOf: source) else {
        fatalError("Missing image: \(source.path)")
    }
    guard let bitmap = NSBitmapImageRep(bitmapDataPlanes: nil, pixelsWide: width, pixelsHigh: height,
        bitsPerSample: 8, samplesPerPixel: 4, hasAlpha: true, isPlanar: false, colorSpaceName: .deviceRGB,
        bytesPerRow: 0, bitsPerPixel: 0),
        let context = NSGraphicsContext(bitmapImageRep: bitmap) else {
        fatalError("Cannot create bitmap")
    }
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current = context
    NSColor(calibratedRed: 1.0, green: 0.96, blue: 0.87, alpha: 1).setFill()
    NSBezierPath(rect: NSRect(x: 0, y: 0, width: width, height: height)).fill()
    NSGraphicsContext.saveGraphicsState()
    let artRect = NSRect(x: 0, y: footer, width: width, height: height-footer)
    NSBezierPath(rect: artRect).addClip()
    let scale = max(artRect.width/image.size.width, artRect.height/image.size.height)
    let w = image.size.width * scale
    let h = image.size.height * scale
    let drawRect = NSRect(x: (CGFloat(width)-w)/2, y: CGFloat(footer)+(artRect.height-h)/2, width: w, height: h)
    image.draw(in: drawRect, from: .zero, operation: .sourceOver, fraction: 1, respectFlipped: false, hints: nil)
    NSGraphicsContext.restoreGraphicsState()
    NSColor(calibratedRed: 0.8, green: 0.12, blue: 0.12, alpha: 1).setFill()
    NSBezierPath(rect: NSRect(x: 0, y: footer-3, width: width, height: 3)).fill()
    let paragraph = NSMutableParagraphStyle()
    paragraph.alignment = .center
    var fontSize: CGFloat = 38
    var font = NSFont(name: "HelveticaNeue-Bold", size: fontSize) ?? NSFont.boldSystemFont(ofSize: fontSize)
    while (card.title as NSString).size(withAttributes: [.font: font]).width > CGFloat(width-48) && fontSize > 20 {
        fontSize -= 1
        font = NSFont(name: "HelveticaNeue-Bold", size: fontSize) ?? NSFont.boldSystemFont(ofSize: fontSize)
    }
    let attributes: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: NSColor.black, .paragraphStyle: paragraph]
    let text = NSAttributedString(string: card.title, attributes: attributes)
    let textHeight = text.size().height
    text.draw(in: NSRect(x: 20, y: (CGFloat(footer)-textHeight)/2-2, width: CGFloat(width-40), height: textHeight+4))
    context.flushGraphics()
    NSGraphicsContext.restoreGraphicsState()
    guard let data = bitmap.representation(using: .jpeg, properties: [.compressionFactor: 0.88]) else {
        fatalError("Cannot encode image")
    }
    try data.write(to: output.appendingPathComponent("\(card.filename).jpg"), options: .atomic)
}
print("Rendered \(cards.count) named cards")
