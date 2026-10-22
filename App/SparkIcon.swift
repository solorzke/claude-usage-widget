import AppKit

/// Original radial "spark" glyph for the menu bar. Drawn as vector strokes so it stays crisp on
/// any display, and marked as a template so macOS tints it for light/dark menu bars.
enum SparkIcon {
    static let menuBar: NSImage = {
        let image = NSImage(size: NSSize(width: 16, height: 16), flipped: false) { rect in
            let center = NSPoint(x: rect.midX, y: rect.midY)
            let outer = rect.width / 2 - 1.2
            let rays = 10
            let path = NSBezierPath()
            for i in 0..<rays {
                let angle = CGFloat(i) / CGFloat(rays) * 2 * .pi + .pi / 2
                let length = i.isMultiple(of: 2) ? outer : outer * 0.7
                path.move(to: center)
                path.line(to: NSPoint(x: center.x + cos(angle) * length, y: center.y + sin(angle) * length))
            }
            path.lineWidth = 1.5
            path.lineCapStyle = .round
            NSColor.black.setStroke()
            path.stroke()
            return true
        }
        image.isTemplate = true
        return image
    }()
}
