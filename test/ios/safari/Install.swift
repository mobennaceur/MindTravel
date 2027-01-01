import XCTest

/// Ce que fait une personne : elle ouvre la page dans Safari, tourne la roue, tire la barque, pose le jeu sur l'écran d'accueil, l'ouvre par son icône, le ferme, le rouvre
/// sans réseau. Et celle qui avait déjà l'ancien jeu : son icône doit ouvrir le nouveau.
final class Install: XCTestCase {
  let safari = XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")
  let home = XCUIApplication(bundleIdentifier: "com.apple.springboard")
  let web = XCUIApplication(bundleIdentifier: "com.apple.webapp")
  let page = ProcessInfo.processInfo.environment["PAGE"] ?? "https://mobennaceur.github.io/MindTravel/"
  /// Le nom sous l'icône : celui d'avant la version 7, puis le nouveau.
  var title = "MindTravel"
  /// Sur une machine sans puce graphique, le jeu dessine peu : l'essai regarde le doigt et les écrans, pas la vitesse.
  let calme = (ProcessInfo.processInfo.environment["JOURNAL"] ?? "").contains("calme") ? "&calme" : ""
  let phone = ["Share", "Add to Home Screen", "Add"]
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
  /// Touche le milieu d'un élément dès qu'il ne bouge plus.
  @discardableResult func touch(_ app: XCUIApplication, _ e: XCUIElement, _ seconds: Double = 20) -> Bool {
    let all = app.frame
    var f: CGPoint?, avant: CGRect?
    _ = within(seconds) {
      let r = place(e)
      // un bouton qui respire change de taille sans changer de place : on compare les milieux
      if let r, let a = avant, abs(r.midX - a.midX) < 2, abs(r.midY - a.midY) < 2, all.contains(CGPoint(x: r.midX, y: r.midY)) { f = CGPoint(x: r.midX, y: r.midY); return true }
      avant = r
      return false
    }
    guard let r = f else { return false }
    app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: r.x, dy: r.y)).tap()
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

  /// Le jeu va-t-il jusqu'au bas de l'écran ? La dernière ligne de points ne doit être ni blanche ni d'une couleur unie sur plus de deux points
  /// de haut : une bande de la couleur de la page, ou l'écran d'une application qui s'ouvre, est plate.
  func fillsScreen() -> Bool {
    guard let img = XCUIScreen.main.screenshot().image.cgImage else { return false }
    let w = 80, h = 420
    var px = [UInt8](repeating: 0, count: w * h * 4)
    let drawn = px.withUnsafeMutableBytes { b -> Bool in
      guard let c = CGContext(data: b.baseAddress, width: w, height: h, bitsPerComponent: 8, bytesPerRow: w * 4,
                              space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue) else { return false }
      c.draw(img, in: CGRect(x: 0, y: 0, width: w, height: h))
      return true
    }
    var tons = Set<Int>()
    for y in (h - 22)..<(h - 8) { for x in 0..<w { let p = (y * w + x) * 4; tons.insert((Int(px[p]) >> 3) << 10 | (Int(px[p + 1]) >> 3) << 5 | Int(px[p + 2]) >> 3) } }
    say("bas de l'écran : \(tons.count) teintes")
    return drawn && tons.count > 5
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
    guard let f = got.last else {
      say("trois points cherchés à leur place habituelle")
      return safari.coordinate(withNormalizedOffset: CGVector(dx: 0.854, dy: 0.933))
    }
    return safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY))
  }
  /// Sur iOS 27, Partager est dans le menu de la page, à gauche de l'adresse, et les trois points ont disparu.
  func menu() -> XCUICoordinate? {
    guard ProcessInfo.processInfo.operatingSystemVersion.majorVersion >= 27 else { return dots() }
    let h = safari.frame.height
    for q in ["menu", "page"] {
      for b in safari.buttons.matching(NSPredicate(format: "label CONTAINS[c] %@", q)).allElementsBoundByIndex {
        guard let f = place(b), f.midY > h * 0.8, f.midX < safari.frame.width * 0.5 else { continue }
        say("menu de la page : « \(b.label) » en \(Int(f.midX)),\(Int(f.midY))")
        return safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY))
      }
    }
    say("menu de la page cherché à sa place habituelle")
    return safari.coordinate(withNormalizedOffset: CGVector(dx: 0.284, dy: 0.933))
  }
  func steps(_ w: [String], _ tag: String) -> (XCUIElement?, String) {
    guard let d = menu() else { return (nil, "pas de bouton à trois points") }
    d.tap()
    rest(1.5)
    shot(tag + "-points")
    // hors de la page, qui porte les mêmes mots
    let vu = NSPredicate(format: "label == %@", w[0])
    let ou = [safari.buttons, safari.menuItems, safari.cells, safari.collectionViews.buttons].map { $0.matching(vu).firstMatch }
    guard within(10, { ou.contains { $0.exists } }), let share = ou.first(where: { $0.exists }) else {
      tree(safari, "menu")
      return (nil, "pas de « \(w[0]) » dans le menu")
    }
    share.tap()
    rest(4)
    shot(tag + "-partager")
    let row = safari.cells.matching(NSPredicate(format: "label == %@ OR label == %@", w[1], straight(w[1]))).firstMatch
    _ = row.waitForExistence(timeout: 20)
    // la liste est parfois repliée derrière un bouton « View More »
    let plus = safari.buttons.matching(NSPredicate(format: "label CONTAINS[c] 'view more' OR label CONTAINS[c] 'show more' OR label CONTAINS[c] 'voir plus' OR label CONTAINS[c] 'afficher plus'")).allElementsBoundByIndex.last
    if !(row.exists && row.isHittable), let plus, let f = place(plus) {
      say("bouton « \(plus.label) » en \(Int(f.midX)),\(Int(f.midY))")
      safari.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: f.midX, dy: f.midY)).tap()
      rest(2)
      shot(tag + "-plus")
    }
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
  // MARK: le jeu, tel qu'il se décrit avec « ?journal »

  /// L'état du jeu : l'écran, l'étape, la place de chaque chose en points de page.
  func etat(_ app: XCUIApplication) -> [String: Any]? {
    let e = app.webViews.descendants(matching: .any).matching(NSPredicate(format: "label BEGINSWITH %@", "etat|")).firstMatch
    guard let s = try? e.snapshot(), let d = s.label.dropFirst(5).data(using: .utf8) else { return nil }
    coin = s.frame.origin // le coin de la page : dans Safari, elle commence sous la barre d'état
    return (try? JSONSerialization.jsonObject(with: d)) as? [String: Any]
  }
  var coin = CGPoint.zero
  func mot(_ app: XCUIApplication, _ k: String) -> String { etat(app)?[k] as? String ?? "?" }
  func nombres(_ app: XCUIApplication, _ k: String) -> [Double] { (etat(app)?[k] as? [Any])?.compactMap { ($0 as? NSNumber)?.doubleValue } ?? [] }
  /// D'un point de la page à un point de l'écran.
  func point(_ app: XCUIApplication, _ x: Double, _ y: Double) -> XCUICoordinate {
    app.coordinate(withNormalizedOffset: .zero).withOffset(CGVector(dx: coin.x + x - app.frame.minX, dy: coin.y + y - app.frame.minY))
  }
  func attend(_ app: XCUIApplication, _ k: String, _ v: [String], _ s: Double = 120) -> Bool { within(s) { v.contains(self.mot(app, k)) } }

  /// L'ouverture, toute la nuit et le premier champ, avec un vrai doigt.
  func joue(_ app: XCUIApplication, _ tag: String) {
    XCTAssertTrue(attend(app, "etape", ["roue", "bloque"], 200), "\(tag) : la roue n'attend pas le doigt ; \(etat(app) ?? [:])")
    rest(1.5) // la caméra s'approche de la roue
    shot(tag + "-roue")
    say("\(tag) : puce \(etat(app)?["puce"] ?? "?"), coin de la page \(coin)")
    let r = nombres(app, "roue")
    if mot(app, "etape") == "roue", r.count == 3 {
      point(app, r[0] - r[2] * 1.5, r[1] - r[2] * 0.9).press(forDuration: 0.1, thenDragTo: point(app, r[0] + r[2] * 1.7, r[1] - r[2] * 0.7), withVelocity: .slow, thenHoldForDuration: 0.2)
      say("\(tag) : la roue a cédé \(etat(app)?["coups"] ?? "?") fois")
      XCTAssertEqual((etat(app)?["coups"] as? NSNumber)?.intValue, 1, "\(tag) : la roue ne se bloque pas sous le doigt")
    }
    XCTAssertTrue(button(app, "Join them").waitForExistence(timeout: 60), "\(tag) : on ne peut pas partir")
    shot(tag + "-depart")
    touch(app, button(app, "Join them"))
    XCTAssertTrue(attend(app, "nom", ["marques"]), "\(tag) : la nuit ne commence pas")
    XCTAssertTrue(attend(app, "etape", ["rame"]), "\(tag) : la barque n'attend pas le doigt")
    rest(3)
    shot(tag + "-toits")
    for v in 0..<3 {
      voyage(app, tag, v)
      XCTAssertTrue(attend(app, "etape", ["prevoit", "aube"], 90), "\(tag) : la barque ne rentre pas au quai ; \(etat(app) ?? [:])")
      if mot(app, "etape") == "aube" { break }
      rest(2)
      if let m = (etat(app)?["marque"] as? [[NSNumber]]), m.count == 2 {
        point(app, m[0][0].doubleValue, m[0][1].doubleValue).press(forDuration: 0.1, thenDragTo: point(app, m[1][0].doubleValue, m[1][1].doubleValue), withVelocity: .slow, thenHoldForDuration: 0.2)
      }
      rest(1)
      let p = (etat(app)?["prevu"] as? NSNumber)?.doubleValue ?? -1, L = (etat(app)?["L"] as? NSNumber)?.doubleValue ?? 0
      XCTAssertTrue(p > L + 0.2 && p < L + 1.8, "\(tag) : le jalon ne suit pas le doigt : \(p) pour une eau à \(L)")
      if v == 0 { shot(tag + "-jalon") }
      touch(app, button(app, "Go"))
      XCTAssertTrue(attend(app, "etape", ["rame"], 40), "\(tag) : le voyage suivant ne commence pas")
      rest(2)
      if v == 0 { shot(tag + "-ligne") }
    }
    say("\(tag) : \(etat(app)?["sauves"] ?? "?") personnes au quai, \(etat(app)?["trempes"] ?? "?") trempées, images par seconde \(etat(app)?["ips"] ?? "?")")
    XCTAssertEqual((etat(app)?["sauves"] as? NSNumber)?.intValue, 9, "\(tag) : tout le monde n'est pas rentré")
    rest(5)
    shot(tag + "-aube")
    touch(app, button(app, "Continue"), 90)
    XCTAssertTrue(attend(app, "nom", ["bassins"]), "\(tag) : la deuxième mission ne s'ouvre pas")
    XCTAssertTrue(attend(app, "etape", ["joue"], 60), "\(tag) : le champ n'attend pas le doigt")
    rest(1)
    shot(tag + "-champ")
    for _ in 0..<3 where !((etat(app)?["ouvert"] as? [NSNumber])?.first?.boolValue ?? true) && mot(app, "etape") == "joue" {
      guard let d = (etat(app)?["digues"] as? [[NSNumber]])?.first, d.count == 2 else { break }
      point(app, d[0].doubleValue, d[1].doubleValue).tap()
      rest(2)
    }
    shot(tag + "-coule")
    XCTAssertTrue(attend(app, "etape", ["fini"], 120), "\(tag) : le champ ne se vide pas ; \(etat(app) ?? [:])")
    rest(4)
    shot(tag + "-seme")
    say("\(tag) : premier champ semé en \(etat(app)?["jours"] ?? "?") jours")
  }
  func vrai(_ app: XCUIApplication, _ k: String) -> Bool { (etat(app)?[k] as? NSNumber)?.boolValue ?? false }
  /// Un voyage : toucher un toit, la barque y va ; quand elle est pleine, toucher le quai, elle rentre.
  func voyage(_ app: XCUIApplication, _ tag: String, _ toit: Int) {
    for _ in 0..<4 where !vrai(app, "plein") {
      guard let T = etat(app)?["toits"] as? [[String: Any]], T.count > toit, let t = T[toit]["p"] as? [NSNumber], t.count == 2 else { break }
      point(app, t[0].doubleValue, t[1].doubleValue).tap()
      _ = within(30) { self.vrai(app, "plein") }
    }
    XCTAssertTrue(vrai(app, "plein"), "\(tag) : personne ne monte à bord ; \(etat(app) ?? [:])")
    if toit == 0 { shot(tag + "-a-bord") }
    for _ in 0..<4 where mot(app, "etape") == "rame" {
      let q = nombres(app, "quai")
      guard q.count == 2 else { break }
      point(app, q[0], q[1]).tap()
      _ = within(30) { self.mot(app, "etape") != "rame" }
    }
  }

  // MARK: essais

  /// Dans Safari, deux ouvertures de suite : le jeu démarre, puis on joue.
  func testDemarrage() throws {
    continueAfterFailure = true
    open("?journal" + calme)
    XCTAssertTrue(within(300) { self.etat(self.safari) != nil }, "le jeu ne démarre pas dans Safari")
    closeTip()
    joue(safari, "safari")
    safari.terminate()
    rest(4)
    open("?journal" + calme)
    XCTAssertTrue(attend(safari, "etape", ["accueil"], 200), "la deuxième ouverture ne donne pas l'accueil ; \(etat(safari) ?? [:])")
    rest(3)
    shot("accueil")
  }

  /// Posé depuis Safari, ouvert par son icône, joué, fermé, rouvert sans réseau.
  func testInstall() throws {
    continueAfterFailure = true
    open("?journal" + calme)
    XCTAssertTrue(within(300) { self.etat(self.safari) != nil }, "le jeu ne démarre pas dans Safari")
    rest(8)
    closeTip()
    let (add, why) = steps(phone, "pose")
    guard let add else { tree(safari, "pose"); XCTFail(why); return }
    add.tap()
    rest(6)
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(within(420) { self.etat(self.web) != nil }, "la version installée ne démarre pas")
    joue(web, "icone")
    XCTAssertTrue(fillsScreen(), "le jeu s'arrête avant le bas de l'écran")
    rest(25) // le temps que la copie hors ligne soit complète
    web.terminate()
    safari.open(URL(string: page.replacingOccurrences(of: "MindTravel/", with: "coupe"))!)
    rest(5)
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    XCTAssertTrue(attend(web, "etape", ["accueil"], 200), "sans réseau, le jeu ne se rouvre pas")
    rest(4)
    shot("sans-reseau")
    touch(web, button(web, "Settings"))
    touch(web, button(web, "Français"))
    XCTAssertTrue(text(web, "Réglages").waitForExistence(timeout: 20), "la langue ne change pas")
    rest(1)
    shot("reglages")
    say("posé, joué, fermé, rouvert sans réseau")
  }

  /// L'icône posée avec la version 6, comme sur le téléphone de qui a déjà le jeu : elle doit ouvrir la version 7.
  func testIcone() throws {
    continueAfterFailure = true
    title = "Mind Travel"
    open("")
    rest(50)
    closeTip()
    shot("ancien-safari")
    let (add, why) = steps(phone, "ancien")
    guard let add else { tree(safari, "ancien"); XCTFail(why); return }
    add.tap()
    rest(6)
    XCTAssertTrue(openIcon(), "l'icône ne se laisse pas toucher")
    rest(70) // l'application garde sa propre copie, à part de celle de Safari
    shot("ancien-installe")
    web.terminate()
    safari.open(URL(string: page.replacingOccurrences(of: "MindTravel/", with: "bascule"))!)
    rest(6)
    var venu = 0
    for passe in 1...3 where venu == 0 {
      guard openIcon() else { XCTFail("l'icône ne se laisse pas toucher"); return }
      let la = within(90) { self.button(self.web, "Join them").exists }
      XCTAssertFalse(text(web, "could not start").exists, "l'échange des versions affiche une panne")
      say("ouverture \(passe) : nouveau jeu \(la)")
      shot("ouverture-\(passe)")
      if la { venu = passe } else { web.terminate(); rest(4) }
    }
    XCTAssertTrue(venu > 0, "l'icône ouvre toujours l'ancien jeu")
    XCTAssertTrue(fillsScreen(), "le jeu s'arrête avant le bas de l'écran")
  }
}
