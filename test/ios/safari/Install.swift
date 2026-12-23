import XCTest

/// Ce que fait une personne : elle ouvre la page dans Safari, suit les étapes que la page affiche, ouvre le jeu depuis son icône,
/// crée son personnage, ferme le jeu et le retrouve. Le même téléphone est ensuite privé de réseau, puis passé en français.
final class Install: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let web = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let page = ProcessInfo.processInfo.environment["PAGE"] ?? "https://mobennaceur.github.io/MindTravel/"
  let name = "Mind Travel"

  /// Les mots de la page, puis ceux des menus du téléphone, dans une langue.
  struct Words { let begin, install, steps: String; let phone: [String] }
  let en = Words(begin: "Begin", install: "Install on iPhone", steps: "On your Home Screen", phone: ["Share", "Add to Home Screen", "Add"])
  let fr = Words(begin: "Commencer", install: "Installer sur l’iPhone", steps: "Sur l’écran d’accueil", phone: ["Partager", "Sur l’écran d’accueil", "Ajouter"])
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
  func button(_ app: XCUIApplication, _ s: String) -> XCUIElement {
    app.webViews.buttons.matching(NSPredicate(format: "label == %@ OR label == %@", s, straight(s))).firstMatch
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
    let x = safari.buttons["xmark.circle.fill"].firstMatch
    if x.waitForExistence(timeout: 3), x.isHittable { x.tap(); rest(1) }
  }
  func open(_ query: String) { safari.launch(); safari.open(URL(string: page + query)!) }
  func openIcon() -> Bool {
    let i = home.icons[name].firstMatch
    for k in 0..<6 {
      XCUIDevice.shared.press(.home)
      rest(1.5)
      if k > 1 { home.swipeLeft(); rest(1.5) }
      if i.exists && i.isHittable { i.tap(); return true }
    }
    tree(home, "sans-icone")
    return false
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
      guard button(safari, w.install).waitForExistence(timeout: 180) else {
        shot("\(tag)-sans-titre")
        tree(safari, "titre")
        XCTFail("\(tag) : la page ne propose pas l'installation")
        return nil
      }
      rest(2)
      closeTip()
      if k == 0 { shot(tag + "-safari") }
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

  func testInstall() throws {
    continueAfterFailure = true
    open("")
    guard let add = follow(en, "en", "") else { return }
    add.tap()
    rest(4)
    let icon = home.icons[name]
    if !icon.waitForExistence(timeout: 6) { XCUIDevice.shared.press(.home); rest(2); home.swipeLeft(); rest(1) }
    guard icon.waitForExistence(timeout: 8) else { shot("sans-icone"); XCTFail("pas d'icône sur l'écran d'accueil"); return }
    shot("icone")
    icon.tap()
    XCTAssertTrue(button(web, en.begin).waitForExistence(timeout: 150), "la version installée ne démarre pas")
    rest(2)
    shot("installe")
    XCTAssertFalse(button(web, en.install).exists, "la version installée propose encore de s'installer")
    say("ouvert depuis son icône, page \(web.webViews.firstMatch.frame), écran \(web.frame)")

    // une partie commence
    let field = web.webViews.textFields.firstMatch
    XCTAssertTrue(reach(web, "Begin", button(web, "Skip")), "l'ouverture ne se lance pas")
    rest(6)
    shot("ouverture")
    XCTAssertTrue(reach(web, "Skip", field, 40), "la création du personnage ne s'ouvre pas")
    rest(2)
    shot("creation")
    for _ in 0..<3 where !((try? field.snapshot())?.value as? String ?? "").contains("Sami") {
      touch(web, field)
      rest(1.5)
      web.typeText("Sami")
      rest(0.8)
    }
    shot("clavier")
    for k in ["Done", "selected", "checkmark", "Return", "return"] {
      let b = web.buttons[k].firstMatch.exists ? web.buttons[k].firstMatch : web.keyboards.buttons[k].firstMatch
      if b.exists && b.isHittable { b.tap(); rest(1); break }
    }
    XCTAssertTrue(reach(web, "Set off", text(web, "The Keeper"), 60), "la bibliothèque ne s'ouvre pas")
    rest(3)
    shot("gardienne")
    for _ in 0..<12 where text(web, "The Keeper").exists { touch(web, button(web, "Next"), 4); rest(1) }
    rest(1)
    shot("bibliotheque")
    let from = web.coordinate(withNormalizedOffset: CGVector(dx: 0.24, dy: 0.82)), to = web.coordinate(withNormalizedOffset: CGVector(dx: 0.24, dy: 0.72))
    from.press(forDuration: 0.1, thenDragTo: to, withVelocity: .slow, thenHoldForDuration: 2)
    rest(1)
    shot("marche")
    say("une partie est commencée dans la version installée")
    rest(25) // le temps que la copie hors ligne soit complète

    // fermer, rouvrir
    web.terminate()
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(button(web, "Resume the journey").waitForExistence(timeout: 120), "la partie n'est pas retrouvée")
    rest(2)
    shot("retour")
    say("fermé puis rouvert : la partie est là")
  }

  /// Le script coupe d'abord l'accès au site : tout doit venir de la copie gardée par le téléphone.
  func testOffline() throws {
    continueAfterFailure = true
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(button(web, "Resume the journey").waitForExistence(timeout: 120), "le jeu ne s'ouvre pas sans réseau")
    rest(1)
    shot("sans-reseau")
    XCTAssertTrue(reach(web, "Resume the journey", button(web, "Notebook"), 60), "la partie ne reprend pas sans réseau")
    rest(3)
    shot("sans-reseau-partie")
    say("sans réseau, le jeu s'ouvre et la partie reprend")
  }

  func testWords() throws { open("?mots"); _ = follow(fr, "fr", "?mots") }
}
