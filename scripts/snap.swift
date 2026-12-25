// 用系统的 WebKit（和 Safari 同一个引擎）截图：snap 宽 高 地址 输出.png [先跑的脚本] [等几秒] [手机UA=1]
import AppKit
import WebKit
let a = CommandLine.arguments, w = Double(a[1])!, h = Double(a[2])!
final class D: NSObject, WKNavigationDelegate {
  func webView(_ v: WKWebView, didFinish n: WKNavigation!) {
    let js = a.count > 5 && !a[5].isEmpty ? a[5] : "1"
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
      v.evaluateJavaScript(js) { r, e in
        if let e = e { print("脚本出错", e) } else if js != "1" { print(r ?? "nil") }
        DispatchQueue.main.asyncAfter(deadline: .now() + (a.count > 6 ? Double(a[6])! : 1.0)) {
          let c = WKSnapshotConfiguration(); c.rect = CGRect(x: 0, y: 0, width: w, height: h)
          v.takeSnapshot(with: c) { img, err in
            guard let img = img, let t = img.tiffRepresentation, let b = NSBitmapImageRep(data: t), let p = b.representation(using: .png, properties: [:]) else { print("没截到", err as Any); exit(1) }
            try! p.write(to: URL(fileURLWithPath: a[4])); exit(0)
          }
        }
      }
    }
  }
  func webView(_ v: WKWebView, didFail n: WKNavigation!, withError e: Error) { print("打不开", e); exit(1) }
  func webView(_ v: WKWebView, didFailProvisionalNavigation n: WKNavigation!, withError e: Error) { print("打不开", e); exit(1) }
}
let app = NSApplication.shared; app.setActivationPolicy(.prohibited)
let cfg = WKWebViewConfiguration(); cfg.websiteDataStore = .nonPersistent()
let v = WKWebView(frame: CGRect(x: 0, y: 0, width: w, height: h), configuration: cfg), d = D(); v.navigationDelegate = d
let sel = NSSelectorFromString("_setWindowOcclusionDetectionEnabled:")
if v.responds(to: sel) { typealias F = @convention(c) (AnyObject, Selector, Bool) -> Void; unsafeBitCast(v.method(for: sel), to: F.self)(v, sel, false) }
let win = NSWindow(contentRect: CGRect(x: -5000, y: -5000, width: w, height: h), styleMask: [.borderless], backing: .buffered, defer: false); win.contentView = v; win.orderBack(nil)
v.load(URLRequest(url: URL(string: a[3])!))
DispatchQueue.main.asyncAfter(deadline: .now() + 20) { print("超时"); exit(2) }
app.run()
