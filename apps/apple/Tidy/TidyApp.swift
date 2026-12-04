import SwiftUI
import WebKit
import UIKit

@main
struct TidyApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .ignoresSafeArea(.container, edges: .bottom)
                .preferredColorScheme(.light)
        }
    }
}

struct ContentView: View {
    var body: some View {
        TidyWebView()
            .ignoresSafeArea(edges: .bottom)
            .background(Color(red: 0.929, green: 0.941, blue: 0.910))
    }
}

/// Hosts the bundled web UI (dist/ copied into the app bundle under "web/").
struct TidyWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = .all
        config.websiteDataStore = .default()

        let controller = WKUserContentController()
        controller.add(context.coordinator, name: "tidy")

        let bridge = """
        window.TidyNative = {
          readDevice: function () {
            return JSON.stringify({
              source: "apple-native",
              platform: "\(UIDevice.current.userInterfaceIdiom == .pad ? "iPad" : "iPhone")",
              model: "\(UIDevice.current.model)",
              osVersion: "\(UIDevice.current.systemName) \(UIDevice.current.systemVersion)",
              screenWidth: \(Int(UIScreen.main.bounds.width)),
              screenHeight: \(Int(UIScreen.main.bounds.height)),
              screenScale: \(UIScreen.main.scale),
              totalBytes: \(Int64(ProcessInfo.processInfo.physicalMemory)),
              freeBytes: \(Self.freeDiskSpace()),
              installed: \(Bundle.main.bundleIdentifier != nil ? "true" : "false")
            });
          },
          openStorageSettings: function () {
            window.webkit.messageHandlers.tidy.postMessage({ action: "storage" });
          },
          openAppListSettings: function () {
            window.webkit.messageHandlers.tidy.postMessage({ action: "apps" });
          },
          openBatterySettings: function () {
            window.webkit.messageHandlers.tidy.postMessage({ action: "storage" });
          },
          openDataUsageSettings: function () {
            window.webkit.messageHandlers.tidy.postMessage({ action: "storage" });
          },
          showToast: function (message) {
            window.webkit.messageHandlers.tidy.postMessage({ action: "toast", message: String(message) });
          }
        };
        """

        let script = WKUserScript(source: bridge, injectionTime: .atDocumentStart, forMainFrameOnly: true)
        controller.addUserScript(script)
        config.userContentController = controller

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.isOpaque = false
        webView.backgroundColor = UIColor(red: 0.929, green: 0.941, blue: 0.910, alpha: 1)
        webView.scrollView.backgroundColor = webView.backgroundColor
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.navigationDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true

        if let url = Bundle.main.url(forResource: "index", withExtension: "html", subdirectory: "web") {
            webView.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
        } else {
            let fallback = URL(string: "https://tidy.example.com")!
            webView.load(URLRequest(url: fallback))
        }
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    static func freeDiskSpace() -> Int64 {
        let url = URL(fileURLWithPath: NSHomeDirectory())
        do {
            let values = try url.resourceValues(forKeys: [.volumeAvailableCapacityForImportantUsageKey])
            return Int64(values.volumeAvailableCapacityForImportantUsage ?? 0)
        } catch {
            return 0
        }
    }

    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        func userContentController(_ controller: WKUserContentController,
                                   didReceive message: WKScriptMessage) {
            guard let body = message.body as? [String: Any],
                  let action = body["action"] as? String else { return }

            switch action {
            case "storage":
                open(UIApplication.openSettingsURLString)
            case "apps":
                // iOS has no public URL for the per-app storage list.
                open(UIApplication.openSettingsURLString)
            case "toast":
                print("Tidy toast:", body["message"] ?? "")
            default:
                break
            }
        }

        private func open(_ string: String) {
            guard let url = URL(string: string), UIApplication.shared.canOpenURL(url) else { return }
            UIApplication.shared.open(url)
        }

        func webView(_ webView: WKWebView,
                     decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url else {
                decisionHandler(.allow)
                return
            }
            // Keep the bundled UI local; send real web links to Safari.
            if url.isFileURL || url.scheme == "about" {
                decisionHandler(.allow)
                return
            }
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
        }
    }
}
