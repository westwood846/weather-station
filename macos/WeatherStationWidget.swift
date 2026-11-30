// Desktop widget for macOS: shows the web app (bundled in Resources/web) in a
// borderless, transparent window that sits on the desktop behind all other
// windows, on every Space, and lets clicks pass through. Settings live in the
// menu bar item.

import AppKit
import CoreLocation
import ServiceManagement
import UniformTypeIdentifiers
import WebKit

// MARK: - Settings

enum Corner: String, CaseIterable {
    case topLeft, topRight, bottomLeft, bottomRight

    var title: String {
        switch self {
        case .topLeft: "Top Left"
        case .topRight: "Top Right"
        case .bottomLeft: "Bottom Left"
        case .bottomRight: "Bottom Right"
        }
    }
}

enum WidgetSize: Int, CaseIterable {
    case small = 420, medium = 560, large = 720

    var title: String {
        switch self {
        case .small: "Small"
        case .medium: "Medium"
        case .large: "Large"
        }
    }
}

/// The station implementations of the web app (see src/app/station.ts).
let stations: [(id: String, title: String)] = [("classic", "Classic"), ("advanced", "Advanced")]

struct Settings {
    private static let defaults = UserDefaults.standard

    static var station: String {
        get { defaults.string(forKey: "station") ?? "advanced" }
        set { defaults.set(newValue, forKey: "station") }
    }

    static var corner: Corner {
        get { defaults.string(forKey: "corner").flatMap(Corner.init(rawValue:)) ?? .topRight }
        set { defaults.set(newValue.rawValue, forKey: "corner") }
    }

    static var size: WidgetSize {
        get { WidgetSize(rawValue: defaults.integer(forKey: "size")) ?? .small }
        set { defaults.set(newValue.rawValue, forKey: "size") }
    }

    /// Last known location, so the widget starts without waiting for CoreLocation.
    static var coordinate: CLLocationCoordinate2D? {
        get {
            guard defaults.object(forKey: "latitude") != nil else { return nil }
            return CLLocationCoordinate2D(
                latitude: defaults.double(forKey: "latitude"),
                longitude: defaults.double(forKey: "longitude"))
        }
        set {
            defaults.set(newValue?.latitude, forKey: "latitude")
            defaults.set(newValue?.longitude, forKey: "longitude")
        }
    }
}

// MARK: - Serving the bundled web app

/// Serves Resources/web under station://app/. A custom scheme instead of
/// file:// URLs, because WebKit refuses ES module scripts from file:// pages.
final class BundleSchemeHandler: NSObject, WKURLSchemeHandler {
    static let scheme = "station"
    private let root = Bundle.main.resourceURL!.appendingPathComponent("web", isDirectory: true)

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = url.path.isEmpty || url.path == "/" ? "index.html" : String(url.path.dropFirst())
        let file = root.appendingPathComponent(path).standardizedFileURL
        guard file.path.hasPrefix(root.standardizedFileURL.path), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let mime = UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
        // Vite loads its module script with `crossorigin`; the CORS header keeps
        // that working regardless of how WebKit treats custom-scheme origins.
        let headers = ["Content-Type": mime, "Content-Length": String(data.count), "Access-Control-Allow-Origin": "*"]
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}

// MARK: - App

final class AppDelegate: NSObject, NSApplicationDelegate, WKScriptMessageHandler, WKNavigationDelegate,
    CLLocationManagerDelegate
{
    private var window: NSWindow!
    private var webView: WKWebView!
    private var statusItem: NSStatusItem!
    private let locationManager = CLLocationManager()
    /// Device height for the current width, as reported by the page.
    private var aspect: CGFloat = 1

    func applicationDidFinishLaunching(_ notification: Notification) {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundleSchemeHandler(), forURLScheme: BundleSchemeHandler.scheme)
        config.userContentController.add(self, name: "widgetSize")
        // Page errors end up in the system log (Console.app, process WeatherStation).
        config.userContentController.add(self, name: "log")
        config.userContentController.addUserScript(WKUserScript(
            source: """
                const log = (m) => window.webkit.messageHandlers.log.postMessage(String(m));
                addEventListener('error', (e) => log(`${e.message} (${e.filename}:${e.lineno})`));
                addEventListener('unhandledrejection', (e) => log(`Unhandled rejection: ${e.reason}`));
                """,
            injectionTime: .atDocumentStart, forMainFrameOnly: true))

        webView = WKWebView(frame: .zero, configuration: config)
        webView.setValue(false, forKey: "drawsBackground")
        webView.navigationDelegate = self
        // Debug with Safari: Develop menu > this Mac > Weather Station.
        webView.isInspectable = true

        window = NSWindow(contentRect: .zero, styleMask: .borderless, backing: .buffered, defer: false)
        window.isOpaque = false
        window.backgroundColor = .clear
        window.hasShadow = false
        // Above the desktop icons, below every normal window.
        window.level = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.desktopIconWindow)) + 1)
        window.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle, .fullScreenNone]
        window.ignoresMouseEvents = true
        window.contentView = webView
        layoutWindow()
        window.orderFront(nil)

        // `open -a "Weather Station" --args --open-at-login` sets it up from a script.
        if CommandLine.arguments.contains("--open-at-login"), SMAppService.mainApp.status != .enabled {
            do {
                try SMAppService.mainApp.register()
            } catch {
                NSLog("Open at Login failed: \(error.localizedDescription)")
            }
        }

        setUpStatusItem()
        loadPage()

        locationManager.delegate = self
        locationManager.desiredAccuracy = kCLLocationAccuracyKilometer
        locationManager.requestWhenInUseAuthorization()
        locationManager.requestLocation()

        NotificationCenter.default.addObserver(
            self, selector: #selector(screensChanged),
            name: NSApplication.didChangeScreenParametersNotification, object: nil)
    }

    private func loadPage() {
        var components = URLComponents()
        components.scheme = BundleSchemeHandler.scheme
        components.host = "app"
        components.path = "/index.html"
        var query = [URLQueryItem(name: "widget", value: nil), URLQueryItem(name: "station", value: Settings.station)]
        if let c = Settings.coordinate {
            query.append(URLQueryItem(name: "lat", value: String(format: "%.3f", c.latitude)))
            query.append(URLQueryItem(name: "lon", value: String(format: "%.3f", c.longitude)))
        }
        components.queryItems = query
        webView.load(URLRequest(url: components.url!))
    }

    /// Sizes the window to the chosen width and places it in the chosen corner.
    private func layoutWindow() {
        guard let screen = NSScreen.main else { return }
        let area = screen.visibleFrame
        let margin: CGFloat = 24
        let width = CGFloat(Settings.size.rawValue)
        let height = (width * aspect).rounded()
        let x = [.topLeft, .bottomLeft].contains(Settings.corner) ? area.minX + margin : area.maxX - margin - width
        let y = [.bottomLeft, .bottomRight].contains(Settings.corner) ? area.minY + margin : area.maxY - margin - height
        window.setFrame(NSRect(x: x, y: y, width: width, height: height), display: true)
    }

    @objc private func screensChanged() {
        layoutWindow()
    }

    // The page reports the device's size whenever it changes (e.g. another station).
    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        if message.name == "log" {
            NSLog("Page: \(message.body)")
            return
        }
        guard let size = message.body as? [String: Double], let w = size["width"], let h = size["height"], w > 0 else { return }
        aspect = h / w
        layoutWindow()
    }

    func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        NSLog("Page failed: \(error.localizedDescription)")
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        NSLog("Page failed to load: \(error.localizedDescription)")
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        NSLog("Page loaded: \(webView.url?.absoluteString ?? "-")")
    }

    // MARK: Location

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let new = locations.last?.coordinate else { return }
        let old = Settings.coordinate
        Settings.coordinate = new
        // Reload only when the weather would differ noticeably.
        if old == nil || abs(old!.latitude - new.latitude) > 0.05 || abs(old!.longitude - new.longitude) > 0.05 {
            loadPage()
        }
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        // Keep the cached location, or the web app's fallback (Berlin).
        NSLog("Location unavailable: \(error.localizedDescription)")
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        if manager.authorizationStatus == .authorized || manager.authorizationStatus == .authorizedAlways {
            manager.requestLocation()
        }
    }

    // MARK: Menu bar

    private func setUpStatusItem() {
        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        statusItem.button?.image = NSImage(systemSymbolName: "thermometer.sun", accessibilityDescription: "Weather Station")
        rebuildMenu()
    }

    private func rebuildMenu() {
        let menu = NSMenu()

        func submenu(_ title: String, _ items: [(String, Bool, Selector, Any)]) {
            let parent = NSMenuItem(title: title, action: nil, keyEquivalent: "")
            let sub = NSMenu()
            for (itemTitle, checked, action, value) in items {
                let item = NSMenuItem(title: itemTitle, action: action, keyEquivalent: "")
                item.target = self
                item.state = checked ? .on : .off
                item.representedObject = value
                sub.addItem(item)
            }
            parent.submenu = sub
            menu.addItem(parent)
        }

        submenu("Station", stations.map { ($0.title, $0.id == Settings.station, #selector(selectStation(_:)), $0.id) })
        submenu("Size", WidgetSize.allCases.map { ($0.title, $0 == Settings.size, #selector(selectSize(_:)), $0.rawValue) })
        submenu("Position", Corner.allCases.map { ($0.title, $0 == Settings.corner, #selector(selectCorner(_:)), $0.rawValue) })
        menu.addItem(.separator())

        let login = NSMenuItem(title: "Open at Login", action: #selector(toggleLogin), keyEquivalent: "")
        login.target = self
        login.state = SMAppService.mainApp.status == .enabled ? .on : .off
        menu.addItem(login)

        let reload = NSMenuItem(title: "Reload", action: #selector(reload), keyEquivalent: "r")
        reload.target = self
        menu.addItem(reload)
        menu.addItem(.separator())
        menu.addItem(NSMenuItem(title: "Quit Weather Station", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q"))

        statusItem.menu = menu
    }

    @objc private func selectStation(_ sender: NSMenuItem) {
        guard let id = sender.representedObject as? String else { return }
        Settings.station = id
        // Switch in place, keeping the current readings.
        webView.evaluateJavaScript("window.weatherStation?.select(\(String(reflecting: id)))")
        rebuildMenu()
    }

    @objc private func selectSize(_ sender: NSMenuItem) {
        guard let raw = sender.representedObject as? Int, let size = WidgetSize(rawValue: raw) else { return }
        Settings.size = size
        layoutWindow()
        rebuildMenu()
    }

    @objc private func selectCorner(_ sender: NSMenuItem) {
        guard let raw = sender.representedObject as? String, let corner = Corner(rawValue: raw) else { return }
        Settings.corner = corner
        layoutWindow()
        rebuildMenu()
    }

    @objc private func toggleLogin() {
        do {
            if SMAppService.mainApp.status == .enabled {
                try SMAppService.mainApp.unregister()
            } else {
                try SMAppService.mainApp.register()
            }
        } catch {
            NSLog("Open at Login failed: \(error.localizedDescription)")
        }
        rebuildMenu()
    }

    @objc private func reload() {
        loadPage()
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
