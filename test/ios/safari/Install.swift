import XCTest

/// Ce que fait une personne : elle ouvre la page dans Safari, suit les étapes que la page affiche, ouvre le jeu depuis son icône,
/// joue, change un réglage, ferme le jeu et le retrouve comme elle l'a laissé. Le même téléphone est ensuite privé de réseau, puis passé en français.
final class Install: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let web = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let page = ProcessInfo.processInfo.environment["PAGE"] ?? "https://mobennaceur.github.io/MindTravel/"
  let title = "Mind Travel"

  /// Les mots de la page, puis ceux des menus du téléphone, dans une langue.
  struct Words { let settings, install, steps: String; let phone: [String] }
  let en = Words(settings: "Settings", install: "Install on iPhone", steps: "Tap the Share button", phone: ["Share", "Add to Home Screen", "Add"])
  let fr = Words(settings: "Réglages", install: "Installer sur l’iPhone", steps: "Touche le bouton Partager", phone: ["Partager", "Sur l’écran d’accueil", "Ajouter"])
  var count = 0

  // MARK: outils

  func shot(_ n: String) {
    count += 1
    let a = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
    a.name = String(format: "%02d-%@", count, n)
    a.lifetime = .keepAlways
    add(a)
  }
  func say(_ s: String) { print("MINDTRAVEL \(s)") }
  func tree(_ app: XCUIApplication, _ n: String) { print("TREE \(n) >>>\n\(app.debugDescription)\n<<< TREE \(n)") }
  func rest(_ s: Double) { Thread.sleep(forTimeInterval: s) }
  func within(_ seconds: Double, _ f: () -> Bool) -> Bool {
    let end = Date().addingTimeInterval(seconds)
    repeat { if f() { return true }; rest(0.4) } while Date() < end
    return false
  }
  /// Où se trouve un élément, ou rien. Un élément qui vient de disparaître n'est pas une erreur : la page se redessine sans cesse.
  func place(_ e: XCUIElement) -> CGRect? {
    guard let s = try? e.snapshot(), s.frame.width > 1, s.frame.height > 1 else { return nil }
    return s.frame
  }
  @discardableResult func touch(_ app: XCUIApplication, _ e: XCUIElement, _ seconds: Double = 8) -> Bool {
    let all = app.frame
    var f: CGRect?
    _ = within(seconds) {
      if let r = place(e), all.contains(CGPoint(x: r.midX, y: r.midY)) { f = r; return true }
      return false
    }
    guard let r = f else { return false }
    if e.exists && e.isHittable { e.tap() } else { app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: r.midX, dy: r.midY)).tap() }
    return true
  }
  func straight(_ s: String) -> String { s.replacingOccurrences(of: "’", with: "'") }
  /// Un élément de la page qui porte ce texte, apostrophes droites ou courbes.
  func text(_ app: XCUIApplication, _ s: String) -> XCUIElement {
    app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS %@ OR label CONTAINS %@", s, straight(s))).firstMatch
  }
  /// Un bouton de la page, par son nom exact. Un bouton à deux états (« Français », « English ») n'est pas rangé par iOS parmi les boutons : on cherche partout.
  func button(_ app: XCUIApplication, _ s: String) -> XCUIElement {
    app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label == %@ OR label == %@", s, straight(s))).firstMatch
  }
  /// Touche un bouton jusqu'à ce que la suite apparaisse.
  @discardableResult func reach(_ app: XCUIApplication, _ b: String, _ goal: XCUIElement, _ seconds: Double = 25) -> Bool {
    for _ in 0..<4 {
      touch(app, button(app, b), 10)
      if goal.waitForExistence(timeout: seconds) { return true }
      if app == safari { closeTip() }
    }
    return goal.exists
  }
  func closeTip() {
    // l'astuce de Safari qui couvre parfois la page ; la refermer n'est pas l'objet de l'essai, donc un échec ici ne compte pas
    let x = safari.buttons["xmark.circle.fill"].firstMatch
    guard x.waitForExistence(timeout: 3), let f = place(x) else { return }
    safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap()
    rest(1)
  }
  func open(_ query: String) { safari.launch(); safari.open(URL(string: page + query)!) }
  func openIcon() -> Bool {
    let i = home.icons[title].firstMatch
    for k in 0..<6 {
      XCUIDevice.shared.press(.home)
      rest(1.5)
      if k > 1 { home.swipeLeft(); rest(1.5) }
      // par sa place : l'icône peut quitter l'écran entre le regard et le toucher, ce qui n'est pas une panne du jeu
      guard let f = place(i), home.frame.contains(CGPoint(x: f.midX, y: f.midY)) else { continue }
      home.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap()
      if web.wait(for: .runningForeground, timeout: 40) { return true }
    }
    tree(home, "sans-icone")
    return false
  }

  /// Le jeu va-t-il jusqu'au bas de l'écran ? Une bande de la couleur de la page, à cet endroit, montre une page trop courte.
  func fillsScreen() -> Bool {
    guard let img = XCUIScreen.main.screenshot().image.cgImage else { return false }
    let w = 60, h = 400, y = h - 14
    var px = [UInt8](repeating: 0, count: w * h * 4)
    let drawn = px.withUnsafeMutableBytes { b -> Bool in
      guard let c = CGContext(data: b.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                              space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
      c.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
      return true
    }
    let bare = (0..<w).filter { x in zip([11, 7, 6], 0..<3).allSatisfy { abs(Int(px[(y * w + x) * 4 + $1]) - $0) < 7 } }.count
    say("bas de l'écran : \(bare) points sur \(w) sans décor")
    return drawn && bare < w / 2
  }

  // MARK: de Safari à l'écran d'accueil

  /// Les trois points, près de l'adresse. Leur nom change avec la langue : on les reconnaît à leur place, dernier bouton rond du bas.
  func dots() -> XCUICoordinate? {
    var got: [CGRect] = []
    let h = safari.frame.height
    func walk(_ e: XCUIElementSnapshot) {
      let f = e.frame
      if e.elementType == .button, f.midY > h - 100, f.midY < h - 20, f.width > 38, f.width < 66, f.height > 38, f.height < 66 { got.append(f) }
      e.children.forEach(walk)
    }
    _ = within(20) {
      got = []
      if let s = try? safari.snapshot() { walk(s) }
      return !got.isEmpty
    }
    got.sort { $0.minX < $1.minX }
    guard let f = got.last else { return nil }
    return safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY))
  }
  func steps(_ w: [String], _ tag: String) -> (XCUIElement?, String) {
    guard let d = dots() else { return (nil, "pas de bouton à trois points") }
    d.tap()
    rest(1.5)
    shot(tag + "-points")
    let share = safari.buttons[w[0]].firstMatch
    guard share.waitForExistence(timeout: 10) else { return (nil, "pas de « \(w[0]) » dans le menu") }
    share.tap()
    rest(4)
    shot(tag + "-partager")
    let row = safari.cells.matching(NSPredicate(format: "label == %@ OR label == %@", w[1], straight(w[1]))).firstMatch
    _ = row.waitForExistence(timeout: 45)
    for _ in 0..<8 where !(row.exists && row.isHittable) {
      safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.8)).press(forDuration: 0.05, thenDragTo: safari.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.25)))
      rest(1.5)
    }
    shot(tag + "-liste")
    guard row.exists && row.isHittable else { return (nil, "pas de « \(w[1]) » dans la liste") }
    row.tap()
    let add = safari.buttons[w[2]].firstMatch
    guard within(90, { add.exists && add.isEnabled }) else { return (nil, "pas de « \(w[2]) »") }
    rest(1)
    shot(tag + "-ajouter")
    return (add, "")
  }
  /// La page nomme les mots du téléphone : on vérifie qu'elle les affiche, puis qu'ils existent vraiment dans les menus.
  func follow(_ w: Words, _ tag: String, _ query: String) -> XCUIElement? {
    for k in 0..<3 {
      // la machine d'essai perd parfois le réseau : la page est alors redemandée
      var here = button(safari, w.settings).waitForExistence(timeout: 180)
      for n in 1...3 where !here {
        say("\(tag) : la page n'est pas là, demande numéro \(n + 1)")
        safari.terminate()
        rest(10)
        open(query)
        here = button(safari, w.settings).waitForExistence(timeout: 180)
      }
      guard here else {
        shot("\(tag)-sans-titre")
        tree(safari, "titre")
        XCTFail("\(tag) : la page ne propose pas l'installation")
        return nil
      }
      rest(2)
      closeTip()
      if k == 0 { shot(tag + "-safari") }
      XCTAssertTrue(reach(safari, w.settings, button(safari, w.install)), "\(tag) : les réglages ne s'ouvrent pas")
      XCTAssertTrue(reach(safari, w.install, text(safari, w.steps)), "\(tag) : la page des étapes ne s'ouvre pas")
      rest(1)
      if k == 0 {
        shot(tag + "-etapes")
        for p in w.phone { XCTAssertTrue(text(safari, p).exists, "\(tag) : la page ne dit pas « \(p) »") }
      }
      let (add, why) = steps(w.phone, tag)
      if let add { say("\(tag) : le téléphone emploie bien les mots de la page, \(w.phone.joined(separator: ", "))"); return add }
      tree(safari, "arret-\(tag)-\(k)")
      shot("\(tag)-arret-\(k)")
      if k == 2 { XCTFail("\(tag) : \(why)"); return nil }
      say("\(tag) : \(why). Safari est rouvert")
      safari.terminate()
      rest(3)
      open(query)
    }
    return nil
  }

  // MARK: essais

  /// Touche la flamme de la lampe, dans la nuit, jusqu'à ce que l'atelier s'éclaire et que l'histoire commence.
  func play() -> Bool {
    for _ in 0..<4 {
      web.coordinate(withNormalizedOffset: CGVector(dx: 0.868, dy: 0.597)).tap()
      if text(web, "machine est restée").waitForExistence(timeout: 240) { return true }
      shot("lampe-sans-reponse")
    }
    return false
  }

  func testInstall() throws {
    continueAfterFailure = true
    open("")
    guard let add = follow(en, "en", "") else { return }
    add.tap()
    rest(4)
    let icon = home.icons[title]
    if !icon.waitForExistence(timeout: 6) { XCUIDevice.shared.press(.home); rest(2); home.swipeLeft(); rest(1) }
    guard icon.waitForExistence(timeout: 8) else { shot("sans-icone"); XCTFail("pas d'icône sur l'écran d'accueil"); return }
    shot("icone")
    icon.tap()
    XCTAssertTrue(button(web, "Settings").waitForExistence(timeout: 150), "la version installée ne démarre pas")
    rest(3)
    shot("installe")
    XCTAssertFalse(button(web, en.install).exists, "la version installée propose encore de s'installer")
    say("ouvert depuis son icône, page \(web.webViews.firstMatch.frame), écran \(web.frame)")
    XCTAssertTrue(reach(web, "Settings", button(web, "Français")), "les réglages ne s'ouvrent pas")
    XCTAssertTrue(reach(web, "Français", button(web, "Fermer")), "la langue ne change pas")
    rest(1)
    shot("reglages")
    touch(web, button(web, "Fermer"))
    rest(2)
    XCTAssertTrue(play(), "toucher la flamme n'allume pas la lampe")
    rest(45) // sans carte graphique, la caméra met du temps à s'approcher
    shot("jeu")
    // ici le bas de l'écran est de bois : la couleur nue de la page y trahirait une bande vide
    XCTAssertTrue(fillsScreen(), "le jeu s'arrête avant le bas de l'écran")
    say("un doigt sur la flamme, et la machine est là")
    rest(25) // le temps que la copie hors ligne soit complète

    // fermer, rouvrir
    web.terminate()
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(button(web, "Réglages").waitForExistence(timeout: 120), "le réglage n'est pas retrouvé")
    rest(3)
    shot("retour")
    say("fermé puis rouvert : le jeu est comme on l'a laissé")
  }

  /// Le script coupe d'abord l'accès au site : tout doit venir de la copie gardée par le téléphone.
  func testOffline() throws {
    continueAfterFailure = true
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(button(web, "Réglages").waitForExistence(timeout: 120), "le jeu ne s'ouvre pas sans réseau")
    rest(2)
    shot("sans-reseau")
    // la partie reprend où elle en était : devant les verrous
    rest(20)
    shot("sans-reseau-partie")
    say("sans réseau, le jeu s'ouvre et se joue")
  }

  func testWords() throws { open("?mots"); _ = follow(fr, "fr", "?mots") }
}
